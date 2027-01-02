import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { openRoundEndCascade } from './passageDuTour';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { endOfRound, pendingPlusExtensions } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { applyActiveEffect } from '../../engine/effetsActifs';
import type { ActiveEffect } from '../../engine/types';
import { testScene } from '../../scenes/scene.testkit';
import { avanceEtapeCascade, type ChoisitCle, type PoseDe } from '../cascade.testkit';
import { etapesDesProlongations, TABLES } from './prolongations';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLesSorts, sortDeTest } from '../sortDeTest.testkit';
import { jetsEnVue } from '../jetsEnVue';
import { COND } from '../../engine/etatsNommes';

/** Un sort de fixture à Durée « + » en Rounds. LDB 47 l.309 */
const ARME = sortDeTest('arme-prolongeable', { label: 'Arme prolongeable', duration: { kind: 'rounds', value: 1, plus: true } });
poserLesSorts(ARME);

/** Le lanceur `id`, du groupe. */
const mage = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { 'force-mentale': 95 }, wounds: blessuresDeBase(10) });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Durée « + » de fin de Round (LDB 47 l.309, #543), voie HÉROS manuel : offre opt-in (« vous pouvez »)
 * → étape de CHOIX `sortProlongeChoix` (Oui/Renoncer) ; Oui pousse le Test de Force Mentale
 * (`sortProlongeTest`) dans la MÊME cascade. Jumeau structurel de `round-upkeep-cascade.hors-store.test.ts`.
 */
describe('Durée « + » — offre de prolongation en cascade héros (#543)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero, mage('mage-a'), mage('mage-b')] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true)); // aucun ennemi actif
    H.activeEffects = [{ label: ARME.label, bonus: 0, duration: { scale: 'rounds', left: 1 }, sourceSpellId: ARME.id }];
    endOfRound(H, idsDeTest, undefined, banc.getState().catalogue); // simule le décompte de fin de Round → effet GELÉ (awaitingExtension)
    expect(pendingPlusExtensions(H)).toHaveLength(1);
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return { H };
  }

  it('ouvre une étape de CHOIX (Oui/Renoncer) — jamais un jet automatique', () => {
    const { H } = setup();
    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade!;
    const step = c.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);
    expect(step.options?.map((o) => o.key)).toEqual(['oui', 'non']);
    expect(step.defaultChoice).toBe('non');
  });

  it('Renoncer → expiration NORMALE immédiate, aucun Test poussé', () => {
    setup();
    openRoundEndCascade(banc.getState, banc.setState);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'non', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.camp === 'groupe')!;
    expect(h.activeEffects ?? []).toHaveLength(0);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'sortProlongeTest')).toBeFalsy();
  });

  it('Oui → pousse le Test de Force Mentale (sortProlongeTest) DANS la même cascade', () => {
    setup();
    openRoundEndCascade(banc.getState, banc.setState);
    const choice = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'oui', choice.id);
    banc.getState().jetValider('cascade');
    const test = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeTest');
    expect(test).toBeTruthy();
    expect(test!.rollLabel).toBe('Force Mentale');
  });

  /**
   * Le Test poussé par l'applier est MINTÉ (`pushMono`) : sa base est la Caractéristique NUE, et l'État comme l'aura
   * sortent en lignes nommées. Le porteur a 2 Exténué (−10 par pion) et subit l'aura −20 du voisin : deux pools, sommés.
   * LDB 14 l.93 ; LDB 85 l.262
   */
  it('le Test poussé part de la Force Mentale NUE, l’État et l’aura en lignes nommées', () => {
    const { H } = setup();
    H.characteristics['force-mentale'] = 60;
    poserLEtat(H, COND.extenue, 2, catalogueDuProcessus());
    const b = banc.getState().battle!;
    const voisin = { ...H, id: 'voisin-perturbant', label: 'P', traits: [{ id: 'perturbant' }], activeEffects: [], conditions: [], pos: { x: H.pos!.x + 1, y: H.pos!.y } };
    banc.setState({ battle: { ...b, combatants: [...b.combatants, voisin] } }); // l'aura du voisin se projette sur H (LDB 85 l.262)
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.passifsProjetes?.length, 'prémisse : H est dans l’aura').toBe(1);
    openRoundEndCascade(banc.getState, banc.setState);
    const choice = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'oui', choice.id);
    banc.getState().jetValider('cascade');

    const test = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeTest')!;
    expect(test, 'le Test est bien poussé dans la MÊME cascade').toBeTruthy();
    expect(test.base).toBe(H.characteristics['force-mentale']);
    expect(test.mods?.filter((m) => m.value === -20).map((m) => m.ref?.id).sort()).toEqual(['extenue', 'perturbant']);
    expect((test.base ?? 0) + (test.mods ?? []).reduce((t, m) => t + m.value, 0), 'base + Σ mods = cible').toBe(test.target);
    expect(test.difficulty, 'aucune Difficulté n’est indiquée (LDB 47 l.309) → Intermédiaire').toBe('intermediaire');
    expect({ actorId: test.actorId, stake: !!test.stake })
      .toEqual({ actorId: H.id, stake: true });
  });

  it('Test réussi → +1 Round (effet dégelé, toujours actif)', () => {
    seedBattleRng(5); // graine donnant un jet bas → réussite avec une FM haute
    const { H } = setup();
    H.characteristics['force-mentale'] = 95;
    banc.setState({ battle: { ...banc.getState().battle! } });
    openRoundEndCascade(banc.getState, banc.setState);
    const choice = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'oui', choice.id);
    banc.getState().jetValider('cascade');
    const test = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeTest')!;
    banc.getState().jetLancer('cascade', test.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(h.activeEffects).toHaveLength(1);
    expect(h.activeEffects![0].awaitingExtension).toBeUndefined();
    expect(h.activeEffects![0].duration).toEqual({ scale: 'rounds', left: 1 });
  });

  it('C3v : Test réussi → la rangée du jet publie la prolongation de chaque effet du Sort (#6926)', () => {
    seedBattleRng(5);
    const { H } = setup();
    const SRC = { kind: 'sort', id: ARME.id } as const;
    const effet = (characteristic: ActiveEffect['characteristic'], casterId: string): ActiveEffect => ({
      label: ARME.label, source: SRC, characteristic, bonus: 5, duration: { scale: 'rounds', left: 1 }, sourceSpellId: ARME.id, spell: { spellId: ARME.id, ni: 1, casterId, label: ARME.label },
    });
    // Le Sort d'un second lanceur garde la cascade ouverte sur son offre, la rangée validée reste lisible.
    H.activeEffects = [effet('agilite', 'mage-a'), effet('dexterite', 'mage-a'), effet('force-mentale', 'mage-b')];
    endOfRound(H, idsDeTest, undefined, banc.getState().catalogue);
    banc.setState({ battle: { ...banc.getState().battle! } });
    openRoundEndCascade(banc.getState, banc.setState);
    const choice = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'oui', choice.id);
    banc.getState().jetValider('cascade');
    const test = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeTest')!;
    banc.getState().jetLancer('cascade', test.id);
    banc.getState().jetValider('cascade');
    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor]?.kind, 'prémisse : l’offre du second lanceur attend, la rangée validée reste dans la pile').toBe('sortProlongeChoix');
    const pile = jetsEnVue({ ...banc.getState(), pendingCascade: { ...p, cursor: p.participants.length } });
    const P = { genre: 'effet', valeur: 0, qui: H.id, ton: 'neutre', detail: { effetActif: { entite: SRC, libelle: ARME.label }, duree: { rounds: 1 } } };
    expect(pile.flatMap((j) => j.lignes).flatMap((l) => l.consequences ?? [])).toEqual([P, P]);
  });

  it('Test raté → expiration NORMALE (retrait effectif)', () => {
    seedBattleRng(1); // graine donnant un jet élevé
    const { H } = setup();
    H.characteristics['force-mentale'] = 5; // FM très basse → Test raté quasi garanti
    banc.setState({ battle: { ...banc.getState().battle! } });
    openRoundEndCascade(banc.getState, banc.setState);
    const choice = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeChoix')!;
    banc.getState().jetRegler('cascade', 'choix', 'oui', choice.id);
    banc.getState().jetValider('cascade');
    const test = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'sortProlongeTest')!;
    banc.getState().jetLancer('cascade', test.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(h.activeEffects ?? []).toHaveLength(0);
  });
});

/** Effet posé par l'incantation d'`ARME` par `casterId`, marqué `spell` (sort, lanceur). */
const sortDe = (casterId: string, characteristic: ActiveEffect['characteristic']): ActiveEffect => ({
  label: ARME.label, characteristic, bonus: 5, duration: { scale: 'rounds', left: 1 },
  sourceSpellId: ARME.id, spell: { spellId: ARME.id, ni: 4, casterId, label: ARME.label },
});

/** Un Sort = (sort, lanceur), l'identité de `isFromSpell` (LDB 47 l.309 : « lorsque le Sort doit prendre fin »). */
describe('Durée « + » — une offre par (sort, lanceur) en cascade héros', () => {
  function setup(effets: ActiveEffect[]) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero, mage('mage-a'), mage('mage-b')] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true));
    H.activeEffects = [];
    for (const e of effets) applyActiveEffect(H, e, [], banc.getState().catalogue);
    endOfRound(H, idsDeTest, undefined, banc.getState().catalogue); // effets GELÉS (awaitingExtension)
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return { H };
  }
  const porteur = (id: string) => banc.getState().battle!.combatants.find((x) => x.id === id)!;
  /** Ouvre la cascade de fin de Round et la JOUE étape par étape (pilote canonique) ; rend les étapes jouées. */
  function jouer(choisir?: ChoisitCle, poser?: PoseDe): { kind: string; id: string; casterId: unknown }[] {
    openRoundEndCascade(banc.getState, banc.setState);
    const jouees: { kind: string; id: string; casterId: unknown }[] = [];
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) {
      const p = banc.getState().pendingCascade!;
      const cur = p.participants[p.cursor];
      if (cur) jouees.push({ kind: cur.kind, id: cur.id, casterId: cur.meta?.casterId });
      avanceEtapeCascade(banc.getState, poser, choisir);
    }
    return jouees;
  }
  const deDuLanceur = (sorts: Record<string, string>): ChoisitCle => (s) => sorts[String(s.meta?.casterId)];

  it('deux lanceurs, même sort, même porteur → deux étapes ; Renoncer au second n’emporte pas le premier', () => {
    const { H } = setup([sortDe('mage-a', 'force'), sortDe('mage-b', 'force')]);
    const jouees = jouer(deDuLanceur({ 'mage-a': 'oui', 'mage-b': 'non' }), () => 5); // dé posé à 05 → Test réussi
    expect(jouees.filter((s) => s.kind === 'sortProlongeChoix').map((s) => s.casterId)).toEqual(['mage-a', 'mage-b']);
    expect(jouees.filter((s) => s.kind === 'sortProlongeTest').map((s) => s.casterId)).toEqual(['mage-a']);
    expect(porteur(H.id).activeEffects!.map((e) => [e.spell!.casterId, e.awaitingExtension, e.duration]), 'mage-a prolongé, mage-b expiré')
      .toEqual([['mage-a', undefined, { scale: 'rounds', left: 1 }]]);
  });

  it('l’étape du second lanceur retrouve SON Sort tant que celui du premier attend encore', () => {
    const { H } = setup([sortDe('mage-a', 'force'), sortDe('mage-b', 'force')]);
    const deB = etapesDesProlongations(banc.getState, banc.setState, banc.getState().gameTime).etapes[1]!;
    TABLES.appliers.sortProlongeChoix(banc.getState, banc.setState, { ...deB, chosen: 'non' }, porteur('mage-b'));
    expect(H.activeEffects!.map((e) => [e.spell!.casterId, e.awaitingExtension]), 'seul le Sort de mage-b expire').toEqual([['mage-a', true]]);
  });

  it('deux lanceurs, Oui aux deux → deux Tests de Force Mentale distincts', () => {
    setup([sortDe('mage-a', 'force'), sortDe('mage-b', 'force')]);
    const tests = jouer(() => 'oui').filter((s) => s.kind === 'sortProlongeTest');
    expect(tests.map((s) => s.casterId)).toEqual(['mage-a', 'mage-b']);
    expect(new Set(tests.map((s) => s.id)).size).toBe(2);
  });

  it('deux effets d’un même (sort, lanceur) → une seule étape, qui règle les deux', () => {
    const { H } = setup([sortDe('mage-a', 'force'), sortDe('mage-a', 'agilite')]);
    expect(H.activeEffects, 'prémisse : deux effets gelés').toHaveLength(2);
    expect(jouer(() => 'non').filter((s) => s.kind === 'sortProlongeChoix')).toHaveLength(1);
    expect(porteur(H.id).activeEffects ?? []).toEqual([]);
  });
});
