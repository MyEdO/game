import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { parseQualityInstance } from '../../data/refFormatLivre';
import { isUnarmed } from '../../engine/items/arme';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { proposerLePiegeALame } from './defense';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { imposerLesD100 } from '../battleRng.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { resolveOpposed } from '../../engine/testOppose';
import { jete } from '../../engine/tests.testkit';
import { skillBaseValue } from '../../engine/skills';

import { testScene } from '../../scenes/test-fixture';
import type { PendingBladeTrap } from '../pendings/incident';
import type { Combatant, Weapon } from '../../engine/types';
import { setCadence } from '../../engine/cadence';
import { faitsDe } from '../../engine/faits';
import type { RecapLine } from '../recapLine';
import { redigerLEntree } from '../../hote/journal';
import { t } from '../../i18n';
import { nomDe } from '../../engine/nom';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { qualiteDeFixture } from '../../engine/bouclierDuCrb.testkit';

/** La Qualité Piège-lame de la fixture, au Test opposé de Force. LDB 62 l.278 */
const PIEGE = 'piege-lame-de-fixture';
const CAT = catalogueAvec({ 'qualities.json': [qualiteDeFixture(PIEGE, { piegeALame: 'opposeDeForce' })] as never });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

// Piège-lame en Test opposé cadencé : le héros défenseur peut influencer le Test (l'étape `testDeclenche`), la conséquence
// suit le Test résolu (op `breakBlade`), dite par ses faits d'objet. LDB 62 l.276, l.278

/** Les issues des faits d'objet de l'issue du Piège-lame. */
const issues = (outcome: readonly RecapLine[]) =>
  faitsDe(outcome.map((l) => l.entree)).flatMap((f) => (f.genre === 'objet' ? [f.issue] : []));
const bladedWeapon = (uid: string, qualities: string[] = []): Weapon => ({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: qualities.map((s) => parseQualityInstance(s)!), uid });

describe('Piège-lame — Test opposé de Force CADENCE-AWARE (op breakBlade, désarme/bris procédural)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!; // le héros piégeur (défenseur)
    const A = b.combatants.find((c) => c.camp === 'ennemis')!; // l'attaquant dont la lame est visée
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { H, A };
  }

  /** Pousse l'étape de CHOIX « piège-lame » (créée en production au Critique défensif) puis tranche `trap`
   *  et avance → l'applier route le Test opposé cadence-aware (héros manuel → étape `testDeclenche`). */
  function openTrapChoice(H: Combatant, A: Combatant, weapon: Weapon, defSL: number) {
    const parade = bladedWeapon('parry-uid', [PIEGE]);
    const pbt: PendingBladeTrap = { defenderId: H.id, attackerId: A.id, weapon, parryWeaponUid: parade.uid!, defSL, roll: 33 };
    proposerLePiegeALame(banc.getState, banc.setState, pbt, H, A, parade);
    banc.getState().jetRegler('cascade', 'choix', 'piege', `cons-piege-a-lame-${H.id}`);
    banc.getState().jetValider('cascade'); // commit du choix → l'applier append l'étape `testDeclenche`
  }

  /** Résout l'étape `testDeclenche` du Piège-lame (jet + validation) et rend l'`outcome` de l'étape d'affichage
   *  `issueDuPiegeALame` que la conséquence empile. */
  function resolveTestOutcome(stepId: string): RecapLine[] {
    banc.getState().jetLancer('cascade', stepId);
    banc.getState().jetValider('cascade'); // valide le Test → applier → empile l'étape `issueDuPiegeALame`
    const res = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'issueDuPiegeALame');
    return res?.outcome ?? [];
  }

  it('héros MANUEL : « Piéger » ouvre un Test opposé de Force INFLUENÇABLE (attaquant figé + bonus defSL)', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 2);

    const casc = banc.getState().pendingCascade!;
    expect(casc).toBeTruthy();
    const step = casc.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);          // le DÉFENSEUR jette
    expect(step.result).toBeFalsy();          // pas encore lancé → Chance/Résilience possibles
    expect(step.rollLabel).toBe('Force');     // Test de Force opposée
    // L'attaquant est PRÉ-JETÉ et FIGÉ + le bonus de DR de la défense voyage dans le meta (sérialisable, coop).
    expect(step.meta?.opposed).toBeTruthy();
    expect(step.meta?.opposed?.bonusSL).toBe(2);
    expect(typeof step.meta?.opposed?.aT.sl).toBe('number');
    // Contexte de la conséquence : la lame visée.
    expect(step.meta?.piegeALame?.attackerId).toBe(A.id);
    expect(step.meta?.piegeALame?.weaponUid).toBe('atk-blade');
  });

  it('héros gagne (Force écrasante) : l’adversaire est désarmé ; BRISÉE ssi marge nette ≥ 6 (Stupéfiant)', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 90;  // Force écrasante → le défenseur l’emporte
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 0); // pas de bonus de défense → seule la marge du jet décide du Stupéfiant
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT;

    banc.getState().jetLancer('cascade', step.id);
    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    const o = resolveOpposed(aT, { roll: rolled.roll, target: rolled.target, success: rolled.success, sl: rolled.sl, isDouble: false });
    expect(o.winner).not.toBe('attaquant'); // le défenseur l’emporte (Force écrasante)
    banc.getState().jetValider('cascade');
    const outcome = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'issueDuPiegeALame')?.outcome ?? [];

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeUndefined(); // désarmé dans tous les cas de victoire
    expect(a.weapons.map(isUnarmed), 'arrachée ou brisée, la lame a quitté les mains : les Mains nues la remplacent').toEqual([true]);
    // Bris SSI Succès Stupéfiant (marge nette ≥ 6) — preuve que la conséquence lit la marge nette (LDB 62 l.278).
    // La conséquence est EMPILÉE comme étape d'affichage propre (paradigme cascade : « l'un sous l'autre »).
    expect(issues(outcome)).toEqual(o.netSL >= 6 ? ['brisee', 'lachee'] : ['lachee']);
  });

  it('Succès Stupéfiant (marge nette ≥ 6 via gros bonus defSL) : la lame est BRISÉE', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 90;
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 8); // +8 DR de défense → marge nette ≥ 6 garantie sur une victoire
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT;
    const outcome = resolveTestOutcome(step.id);

    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    const net = rolled.sl + 8 - aT.sl; // marge nette recomposée comme la conséquence
    expect(net).toBeGreaterThanOrEqual(6);

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeUndefined(); // retirée du loadout
    expect(a.weapons.map(isUnarmed), 'BRISÉE : les Mains nues la remplacent').toEqual([true]);
    expect(issues(outcome), 'brisée, puis tombée des mains').toEqual(['brisee', 'lachee']);
  });

  // `force` des deux camps ; `sien` et `autre` : les dés du piégeur et de l'attaquant. LDB 12 l.164 ; LDB 62 l.278
  describe.each([['à la fenêtre', 'manuel'], ['sans fenêtre', 'auto']] as const)('la brisure se lit au DR net seul, %s', (_voie, cadence) => {
    it.each<[string, number, number, number, number, string[]]>([
      ['net 5 : arrachée', 60, 30, 50, 3, ['lachee']],
      ['net 6 : brisée', 60, 30, 50, 4, ['brisee', 'lachee']],
      ['propre −6, parade +1, attaquant −6 : net 1, arrachée', 35, 95, 95, 1, ['lachee']],
    ])('%s', (_, force, sien, autre, parade, attendues) => {
      const { H, A } = setup();
      setCadence(cadence);
      for (const c of [H, A]) c.characteristics.force = force;
      const weapon = bladedWeapon('atk-blade');
      A.weapons = [weapon];
      imposerLesD100(autre, sien);
      openTrapChoice(H, A, weapon, parade);
      if (cadence === 'manuel') avanceEtapeCascade(banc.getState, () => sien);
      vi.restoreAllMocks();
      const issue = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'issueDuPiegeALame');
      expect(issues(issue?.outcome ?? [])).toEqual(attendues);
    });
  });

  it('Succès Stupéfiant sur une lame INCASSABLE : NON brisée (arrachée seulement)', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 90;
    const weapon = bladedWeapon('atk-blade', ['incassable']);
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 8);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const outcome = resolveTestOutcome(step.id);

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeUndefined(); // arrachée des mains
    expect(issues(outcome), 'intacte, puis tombée des mains').toEqual(['intacte', 'lachee']);
    expect(outcome.map((l) => redigerLEntree(l.entree)).filter((x) => x != null), 'l’arme Incassable le dit, puis sa chute').toEqual([
      t('journal.objet.intacte', { name: nomDe(a), objet: 'Épée' }), t('journal.objet.lachee', { name: nomDe(a), objet: 'Épée' }),
    ]);
  });

  /**
   * ÉGALITÉ PARFAITE (même DR ET même valeur NUE) — `LDB 12 l.160` : « Dans le cas improbable où il y ait
   * une égalité, le MJ choisit l'une de ces deux solutions : 1) statu quo, rien ne se passe ; 2) les deux
   * groupes refont le Test ». Le jeu retient la première (arbitrage `opposedBranchSuccess`). Ici « vous »
   * (LDB 62 l.278 « Si vous l'emportez ») est le PIÉGEUR, qui JETTE ce Test : une égalité n'est pas une
   * victoire — la lame n'est PAS arrachée. Elle n'est pas « libérée » non plus (l.278 attache cela à
   * l'ÉCHEC) : rien ne se passe, l'état courant persiste, et aucune conséquence n'est empilée.
   */
  it('ÉGALITÉ parfaite : STATU QUO — la lame n’est NI arrachée NI brisée, et le Test n’est pas un échec', () => {
    const { H, A } = setup();
    // Mêmes valeurs NUES des deux camps → le départage à DR égal (LDB 12 l.160) ne tranche pas non plus.
    A.characteristics.force = 50;
    const fNue = skillBaseValue(A, { characteristic: 'force' });
    H.characteristics.force += fNue - skillBaseValue(H, { characteristic: 'force' });
    expect(skillBaseValue(H, { characteristic: 'force' })).toBe(fNue);
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];

    // seed POSÉ après le spawn : 1ʳᵉ consommation = pré-jet de l'ATTAQUANT, 2ᵉ = jet du piégeur. `defSL: 0`
    // (un bonus de défense romprait l'égalité avant l'opposition).
    seedBattleRng(7);
    openTrapChoice(H, A, weapon, 0);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT;
    // Le camp que le RAW nomme « vous » est DÉCLARÉ sur l'opposition figée, il ne se devine pas au kind.
    expect(step.meta?.opposed?.defenderMustWin, 'Piège-lame : le jeteur doit REMPORTER').toBe(true);

    banc.getState().jetLancer('cascade', step.id);
    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    expect(resolveOpposed(aT, { roll: rolled.roll, target: rolled.target, success: rolled.success, sl: rolled.sl, isDouble: false, base: step.base }).winner).toBe('egalite');
    expect(rolled.success, 'égalité ≠ victoire du piégeur : la branche `breakBlade` n’est pas prise').toBe(false);
    expect(rolled.statuQuo, 'statu quo étampé : ce n’est pas un Test raté (aucun `onOwnTestFailed`)').toBe(true);
    banc.getState().jetValider('cascade');

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade'), 'la lame reste en main').toBeTruthy();
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'issueDuPiegeALame'), 'rien ne se passe : aucune conséquence empilée').not.toBe(true);
  });

  it('héros perd (Force minime) : RIEN (l’adversaire garde sa lame)', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 1; // Force minime → le défenseur perd
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];
    A.characteristics.force = 80;

    openTrapChoice(H, A, weapon, 0);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT;
    banc.getState().jetLancer('cascade', step.id);
    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    expect(resolveOpposed(aT, { roll: rolled.roll, target: rolled.target, success: rolled.success, sl: rolled.sl, isDouble: false }).winner).toBe('attaquant');
    banc.getState().jetValider('cascade');

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeTruthy(); // garde sa lame
  });

  it('#2689 — lame Solide : la Sauvegarde part à la porte, la suite confiée garde le PIÉGEUR pour cible, et la lame ne se brise qu’une fois', () => {
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 90;
    const weapon: Weapon = { ...bladedWeapon('atk-blade'), qualities: [{ id: 'solide', value: 1 }] };
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 8);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    // Le dé de l'attaquant (sans siège) est tiré d'office dans le même geste : la suite confiée s'OBSERVE
    // sur l'état du banc pendant qu'il attend.
    const suites: unknown[] = [];
    const desabonne = banc.subscribe((st) => {
      for (const p of st.pendingCascade?.participants ?? []) {
        if (!p.committed && p.meta?.apresSuite?.length) suites.push({ porteur: p.actorId, suite: p.meta.apresSuite.map((c) => (c.verbe === 'reprendreFlowDeCombat' ? { cible: c.cibleId, lanceur: c.ctx.casterId } : c.verbe)) });
      }
    });
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    desabonne();
    expect(suites[0], 'le dé de Sauvegarde de l’attaquant porte la suite, qui garde le PIÉGEUR pour cible')
      .toEqual({ porteur: A.id, suite: [{ cible: H.id, lanceur: A.id }] });

    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeUndefined();
    expect(banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'issueDuPiegeALame')).toHaveLength(1);
  });

  it('héros en cadence AUTO : Test opposé résolu INLINE (jet non influençable), désarme si le défenseur l’emporte', () => {
    setCadence('auto');
    seedBattleRng(7);
    const { H, A } = setup();
    H.characteristics.force = 90;
    const weapon = bladedWeapon('atk-blade');
    A.weapons = [weapon];

    openTrapChoice(H, A, weapon, 0);
    // Cadence auto : le Test opposé est résolu INLINE (aucune étape `testDeclenche` influençable).
    const casc = banc.getState().pendingCascade;
    expect(casc?.participants.some((s) => s.kind === 'testDeclenche')).not.toBe(true);
    const a = banc.getState().battle!.combatants.find((x) => x.id === A.id)!;
    expect(a.weapons.find((w) => w.uid === 'atk-blade')).toBeUndefined(); // désarmé inline
    // L'entrée d'opposition part dans la file différée ; la conséquence est l'étape d'affichage empilée.
    expect(banc.getState().pendingLogQueue.map((q) => q.entree)).toContainEqual(expect.objectContaining({
      sorte: 'opposition', defenseur: expect.objectContaining({ sujet: expect.objectContaining({ teste: { characteristic: 'force' } }) }),
    }));
    const result = casc?.participants.find((s) => s.kind === 'issueDuPiegeALame');
    expect(issues(result?.outcome ?? []).slice(-1), 'brisée ou non, la lame tombe').toEqual(['lachee']);
  });
});
