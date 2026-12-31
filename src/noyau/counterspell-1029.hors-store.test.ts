import { verdictDeDefenseReactive } from './combat/defense';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { castSpell, ouvrirLIncantation } from './combat/incantation';
import { isDispellableCast, refusDeSUnir } from './combat/dissipation';
import { contreSortAttendu, counterspellCandidates } from './combat/contreSort';
import { cannotDefend } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { effectivelyHostile } from '../engine/relations';
import type { SpellLike } from '../engine/canauxDeMagie';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { reluDans } from './combatDeTest.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { nomDe } from '../engine/nom';
import { composer } from '../data/schemas/catalogue/catalogue';
import type { GatingDeStatut as Gating } from '../data/schemas/grammaire/valeurs/enums';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #1029 / #1031 / #1040 — Contre-sort (`LDB 46 l.159`) :
 *  - MOMENT : le Contre-sort s'oppose au Test d'Incantation jeté, à la cession de l'hôte ; quand le lanceur doit
 *    encore trancher son Incantation Critique, il attend ce choix (`l.32`) ;
 *  - VERROUS : seuls la Prière et « Force inéluctable » avec DR suffisant (`l.32`) ferment la
 *    dissipation — « Puissance totale » (`l.31`) est explicitement dissipable ;
 *  - HOSTILITÉ : on ne contre que le Sort d'un lanceur actuellement hostile (cf. `effectivelyHostile`,
 *    `engine/relations.ts`) ;
 *  - PLUSIEURS contre-lanceurs par incantation, chacun consommant SON essai du Round (#1040) ;
 *  - #1031 : après le jet, renoncer à l'incantation est REFUSÉ (`LDB 46 l.24`, verrou de
 *    `jetAnnuler('incantation')`).
 */

const CRIT = { roll: 11, target: 60, sl: 1, isCritical: true, isFumble: false };

function setup() {
  const mk = (label: string, seed: number) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label, careerTalent: { id: 'magie-mineure' }, seed });
    h.spells = ['flechette'];
    return h;
  };
  banc.setState({ party: [mk('W1', 707), mk('W2', 101)] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const heroes = b.combatants.filter((c) => c.camp === 'groupe');
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(2).forEach((e) => (e.dead = true));
  const [E, E2] = enemies;
  for (const e of [E, E2]) {
    if (!e) continue;
    e.characteristics.intelligence = 48; e.characteristics['force-mentale'] = 53;
    e.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
    e.spells = ['carreau'];
  }
  heroes.forEach((h, i) => { h.pos = { x: 10, y: 10 + i }; poserLesBlessures(h, blessuresDeBase(99, 99, h)); });
  E.pos = { x: 12, y: 10 };
  if (E2) E2.pos = { x: 12, y: 11 };
  banc.setState({ battle: { ...b }, pendingCascade: null });
  return { heroes: (heroes as Combatant[]).map((c) => reluDans(banc.getState, c)), E: reluDans(banc.getState, E), E2: reluDans(banc.getState, E2) };
}

/** Incantation FIGÉE de `caster` sur `target` (aucun aléa : le sujet est l'aiguillage). */
function freeze(caster: Combatant, target: Combatant, result: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  banc.setState({ pendingCascade: null });
  ouvrirLIncantation(banc.getState, banc.setState, caster, { casterId: caster.id, targetId: target.id, spellId: 'carreau', missile: true, result, ...extra } as never);
}

/** Les ids des candidats au Contre-sort de l'incantation figée. */
const attendus = (): string[] => contreSortAttendu(banc.getState(), incantationEnCours(banc.getState())!).map((c) => c.id);

/** L'étape au curseur de la séquence. */
const auCurseur = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };

/** Déclare `choix` pour le candidat au curseur. */
function declarer(choix: string): void {
  avanceEtapeCascade(banc.getState, undefined, () => choix);
}

describe('#1029/#1040 — le Contre-sort au RAW : moment, verrous, hostilité, N contre-lanceurs', () => {
  it('la composition de la partie décide si une Force inéluctable au DR insuffisant ouvre le Contre-sort', () => {
    const { heroes: [h1], E } = setup();
    const ldb = banc.getState().catalogue;
    const livre = livreDe(ldb);
    banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': true } }));
    freeze(E, h1, { ...CRIT, cast: false }, { missile: false, critChoice: 'ineluctable' });
    expect(attendus()).toEqual([]);

    banc.recomposer(ldb);
    expect(attendus()).toContain(h1.id);
  });

  it('un Contre-sort lancé puis fixé lit le plafond et les bandes du catalogue de la partie', () => {
    const { heroes: [h1], E } = setup();
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'test-plus-de-100': true, 'test-bandes-auto': 'off' },
    }));
    const chanteur = reluDans(banc.getState, h1);
    chanteur.characteristics.intelligence = 115;
    chanteur.characteristics['force-mentale'] = 115;
    freeze(E, chanteur, { cast: true, roll: 50, target: 50, sl: 0, isCritical: false, isFumble: false });
    banc.getState().jetValider('cascade');
    for (const choix of ['solo', 'passer']) declarer(choix);
    const resultat = () => {
      const r = auCurseur().participants!.find((p) => p.id === chanteur.id)!.result!;
      return 'success' in r ? r : null;
    };
    banc.getState().jetLancer('cascadeEnBande', chanteur.id);
    expect(resultat()!.target).toBeGreaterThan(99);

    banc.getState().jetImposerLeResultat('cascadeEnBande', 96, chanteur.id);
    expect(resultat()).toMatchObject({ roll: 96, success: true });
    expect(resultat()!.target).toBeGreaterThan(99);
  });

  it('« Puissance totale » (LDB 46 l.31) est DISSIPABLE : la fenêtre s’ouvre malgré un DR insuffisant', () => {
    const { heroes, E } = setup();
    freeze(E, heroes[0], { ...CRIT, cast: false, missile: false }, { missile: false, critChoice: 'puissance' });
    expect(attendus()).toContain(heroes[0].id);
  });

  it('« Force inéluctable » (LDB 46 l.32) avec DR suffisant : AUCUNE fenêtre, aucun jet de Dissipation', () => {
    const { heroes, E } = setup();
    freeze(E, heroes[0], { ...CRIT, cast: true }, { missile: false, critChoice: 'ineluctable' });
    expect(attendus()).toEqual([]);
    // Le MÊME choix sans le DR (« si vous obtenez suffisamment de DR ») ne verrouille rien.
    const SORT: SpellLike = { label: 'Carreau', ecole: 'Sort', famille: 'arcane', cn: 4, duration: null };
    freeze(E, heroes[0], { ...CRIT, cast: false }, { missile: false, critChoice: 'ineluctable' });
    expect(isDispellableCast(incantationEnCours(banc.getState())!, SORT, banc.getState().catalogue)).toBe(true);
    // Et SANS choix enregistré, rien n'est « inéluctable » : LDB 46 l.28 — sans choix, l'effet est le
    // lancer sur les Imparfaites Mineures, PAS un des trois. La garde ne lit QUE `pc.critChoice`.
    freeze(E, heroes[0], { ...CRIT, cast: true }, { missile: false });
    expect(isDispellableCast(incantationEnCours(banc.getState())!, SORT, banc.getState().catalogue),
      'un Critique non tranché n’est pas une Force inéluctable implicite').toBe(true);
  });

  it('« Incantation Critique » (LDB 46 l.30) reste dissipable : la fenêtre s’ouvre', () => {
    const { heroes, E } = setup();
    freeze(E, heroes[0], { ...CRIT, cast: true }, { critChoice: 'critique' });
    expect(attendus()).toContain(heroes[0].id);
  });

  it('MOMENT : lanceur SURFACÉ à Critique — le Contre-sort suit le choix d’effet (jetValider@cascade)', () => {
    banc.getState().ensemencerLeTirage(9);
    const { heroes, E } = setup();
    const [H] = heroes;
    freeze(H, E, { ...CRIT, cast: true }); // le héros manuel tient sa modale : le choix de Critique est DÛ
    expect(attendus(), 'les candidats sont dus dès le jet, l’effet choisi ou non : le jet leur reste caché').toContain(E.id);
    // AUCUN clic : « Appliquer » n'applique RIEN (LDB 46 l.28 — sans choix, l'effet retenu n'est aucun
    // des trois) ; la situation reste ouverte au lieu d'avancer sur un défaut lu en douce.
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState()), 'l’incantation attend le choix').toBeTruthy();
    expect(incantationEnCours(banc.getState())!.critChoice).toBeUndefined();
    expect(E.dispelledThisRound, 'aucune Dissipation tant que le choix n’est pas écrit').toBeFalsy();
    banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState())); // choix tranché → dissipable (l.31)
    banc.getState().jetValider('cascade');
    // Contre-lanceur ENNEMI sans siège MJ : déclaré d'office, sa rangée née roulée, après le choix.
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.dispelledThisRound,
      'la Dissipation s’est jouée une fois le choix d’effet tranché').toBe(true);
    expect(banc.getState().battle!.log.some((e) => e.entree.sorte === 'jet' && e.entree.contexte?.id === 'contreSort')).toBe(true);
  });

  it('HOSTILITÉ (arbitrage 2026-08-03) : un ennemi ne contre pas le Sort d’un ennemi ; le héros, si', () => {
    const { heroes, E, E2 } = setup();
    expect(E2, 'la rencontre fournit un second ennemi').toBeTruthy();
    expect(effectivelyHostile(E2, E)).toBe(false);
    expect(effectivelyHostile(heroes[0], E)).toBe(true);
    const ids = counterspellCandidates(banc.getState().battle, banc.getState().scene, (c) => voileDuLieu(banc.getState(), c), E, heroes[0], banc.getState().catalogue).map((c) => c.id);
    expect(ids, 'un lanceur du même camp que le lanceur n’est pas candidat').not.toContain(E2.id);
    expect(ids).toContain(heroes[0].id);
  });

  /** Deux États de fixture : l'un ferme les défenses par Langue (Magick), sa variante 5e aucune ; l'autre toute défense. */
  const etat = (id: string, cannotDefend: NonNullable<Gating['cannotDefend']>) =>
    ({ id, type: 'etats' as const, label: `État ${id}`, marqueCouleur: '#6a6a90', source: { book: 'livre-de-base', page: 1 } as const, gating: { cannotDefend } });
  const LANGUE_LIEE = {
    ...etat('langue-liee-de-test', [{ id: 'langue', spec: 'magick' }]),
    variants: [{ when: { coeur: '5e' as const }, source: { book: 'core-rulebook-5e', page: 1 } as const, gating: { movement: 'half' as const } }],
  };
  const SANS_DEFENSE = etat('sans-defense-de-test', true);
  /** La mise en scène de `setup`, le Sort de E figé sur le héros H1, qui porte ensuite `id`. */
  function frappe(id: string) {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, 'etats.json': [...livre['etats.json']!, LANGUE_LIEE, SANS_DEFENSE] }));
    const { heroes: [h1, h2], E } = setup();
    freeze(E, h1, { ...CRIT, cast: true }, { critChoice: 'critique' });
    expect(attendus()).toEqual(expect.arrayContaining([h1.id, h2.id]));
    poserLEtat(h1, id, 1, banc.getState().catalogue, { auteur: null });
    return { h1, h2, E };
  }

  it('un État qui ferme les défenses par Langue (Magick) (LDB 16 l.125) : non candidat, refusé avec sa raison, il se défend encore d’une arme ; sa variante 5e (CRB 042 l.115), candidat', () => {
    const { h1, h2, E } = frappe(LANGUE_LIEE.id);
    expect(attendus()).toEqual([h2.id]);
    expect(refusDeSUnir(banc.getState(), [{ id: h1.id }], h1.id)).not.toBeNull();
    expect(cannotDefend(h1, banc.getState().catalogue)).toBe(false);
    expect(verdictDeDefenseReactive(banc.getState(), { ...E, pos: { x: 11, y: 10 } }, h1, unarmedWeapon(undefined, banc.getState().catalogue)).refus).not.toBe('ne-peut-se-defendre');
    banc.recomposer(composer(livreDe(banc.getState().catalogue), { coeur: '5e', regles: {} }));
    expect(attendus()).toEqual(expect.arrayContaining([h1.id, h2.id]));
  });

  it('un État qui ferme toute défense (LDB 16 l.113, l.135) : non candidat au Contre-sort', () => {
    const { h2 } = frappe(SANS_DEFENSE.id);
    expect(attendus()).toEqual([h2.id]);
  });

  it('PLUSIEURS candidats d’un Sort d’IA : chacun déclare avant tout dé, seul le déclaré « Contrer seul » jette et engage son essai', () => {
    banc.getState().ensemencerLeTirage(9);
    const { heroes, E } = setup();
    const [h1, h2] = heroes;
    castSpell(banc.getState, banc.setState, E, h1, 'carreau', null); // lanceur IA : jet figé, « Valider » à la table
    expect(attendus()).toEqual(expect.arrayContaining([h1.id, h2.id]));
    banc.getState().jetValider('cascade');
    const cur = () => banc.getState().battle!.combatants;
    const declarants: string[] = [];
    for (const choix of ['solo', 'passer']) {
      expect(auCurseur().kind, 'aucun dé tant que la composition n’est pas arrêtée').toBe('declaration-de-contre-sort');
      declarants.push(auCurseur().actorId!);
      declarer(choix);
    }
    expect([...declarants].sort()).toEqual([h1.id, h2.id].sort());
    const chanteur = cur().find((c) => c.id === declarants[0])!;
    const passeur = cur().find((c) => c.id === declarants[1])!;
    expect(auCurseur().participants!.map((p) => p.id), 'la bande ne porte que le déclaré').toEqual([chanteur.id]);
    expect(chanteur.dispelledThisRound, 'l’essai du chanteur est engagé').toBe(true);
    expect(passeur.dispelledThisRound, 'celui qui a passé garde le sien').toBeFalsy();
  });

  it('lanceur CONDUIT PAR LE MOTEUR + Critique : son choix d’effet est ÉCRIT dans `pc.critChoice`', () => {
    const { heroes, E } = setup();
    const [h1] = heroes;
    let critique = false;
    let ecrit: string | undefined;
    // Recherche BORNÉE et déterministe d'un jet d'IA critique (double réussi) : le sujet est l'ÉCRITURE
    // du choix, pas la probabilité du Critique.
    for (let seed = 1; seed <= 60 && !critique; seed++) {
      banc.getState().ensemencerLeTirage(seed);
      banc.setState({ pendingCascade: null });
      for (const c of banc.getState().battle!.combatants) c.dispelledThisRound = undefined;
      castSpell(banc.getState, banc.setState, E, h1, 'carreau', null); // lanceur IA : jet figé + aiguillage
      const pc = incantationEnCours(banc.getState());
      if (pc?.result?.isCritical) { critique = true; ecrit = pc.critChoice; }
    }
    expect(critique, 'la fenêtre de seeds produit bien une Incantation Critique de l’IA').toBe(true);
    expect(ecrit, 'l’IA a ÉCRIT son choix au jet (plus de défaut lu en douce par les gardes)').toBeTruthy();
  });

  it('dé FIXÉ double : le Contre-sort suit le choix d’effet, la bande s’oppose au VRAI résultat', () => {
    banc.getState().ensemencerLeTirage(4);
    const { heroes, E } = setup();
    const [H] = heroes;
    H.characteristics.intelligence = 99; // le dé 33 PASSE et fait un double (Critique) ; 99 serait un échec (LDB 12 l.25-28)
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 33, idDeLIncantation(banc.getState()));
    const pc = incantationEnCours(banc.getState())!;
    expect(pc.result!.roll, 'le jet retenu est la valeur SAISIE, pas le naturel').toBe(33);
    expect(pc.result!.isCritical, 'un double saisi EST un Critique').toBe(true);
    expect(attendus(), 'les candidats sont dus avant le choix d’effet').toContain(E.id);
    banc.getState().jetValider('cascade');
    expect(reluDans(banc.getState, E).dispelledThisRound, 'la cession attend le choix d’effet').toBeFalsy();
    banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(auCurseur().meta?.opposed?.aT.roll, 'la bande s’oppose au jet fixé').toBe(33);
    expect(reluDans(banc.getState, E).dispelledThisRound).toBe(true);
  });

  it('dé FIXÉ non-double : la bande s’oppose à la valeur fixée', () => {
    banc.getState().ensemencerLeTirage(4);
    const { heroes, E } = setup();
    const [H] = heroes;
    H.characteristics.intelligence = 99;
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 23, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result).toMatchObject({ roll: 23, isCritical: false });
    banc.getState().jetValider('cascade');
    expect(auCurseur().meta?.opposed?.aT.roll).toBe(23);
    expect(reluDans(banc.getState, E).dispelledThisRound).toBe(true);
  });

  it('Résilience : la bande s’oppose au résultat FORCÉ, jamais au jet naturel', () => {
    banc.getState().ensemencerLeTirage(4);
    const { heroes, E } = setup();
    const [H] = heroes;
    H.characteristics.intelligence = 99;
    H.resilience = 1;
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null);
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState())); // avant le jet : le geste lance puis force (`auJetDu`)
    const pc = incantationEnCours(banc.getState())!;
    expect(pc.forcee, 'la réussite est achetée par la Résilience').toBe(true);
    if (pc.result!.isCritical) banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(auCurseur().meta?.opposed?.aT.roll).toBe(pc.result!.roll);
    expect(reluDans(banc.getState, E).dispelledThisRound).toBe(true);
  });

});

describe('#1031 — renoncer à une incantation LANCÉE est refusé', () => {
  it('POST-JET (chemin d’un intent réseau) : jetAnnuler@cascade est inerte, le journal le dit', () => {
    const { heroes, E } = setup();
    const [H] = heroes;
    freeze(H, E, { cast: true, roll: 30, target: 60, sl: 3, isCritical: false, isFumble: false });
    banc.getState().jetAnnuler('cascade');
    expect(incantationEnCours(banc.getState()), 'l’incantation lancée reste en place').toBeTruthy();
    expect(banc.getState().refus?.raison, 'le refus est DIT au joueur, jamais silencieux').toEqual({ motif: 'castCancelLocked', qui: nomDe(H) });
  });

  it('PRÉ-JET : jetAnnuler@cascade passe', () => {
    const { heroes, E } = setup();
    const [H] = heroes;
    castSpell(banc.getState, banc.setState, H, E, 'flechette', null); // pas de jet : résultat null
    banc.getState().jetAnnuler('cascade');
    expect(incantationEnCours(banc.getState())).toBeNull();
  });
});
