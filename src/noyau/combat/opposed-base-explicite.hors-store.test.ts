import { elanFixe } from '../../engine/elan.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { fireTriggers } from '../declenchement';
import { createHero } from '../../engine/character';
import { makeRNG } from '../../engine/dice';
import { seedBattleRng } from '../battleRng';
import { testScene } from '../../scenes/scene.testkit';
import { hasCondition, projeterLesEtats } from '../../engine/conditions';
import { REPLIS_DEUX_CIBLES, resolveOpposed } from '../../engine/testOppose';
import { evaluateTest, bumpSL, type TestResult, cibleDuTest } from '../../engine/tests';
import { jete, drFixe } from '../../engine/tests.testkit';
import { testValue, skillBaseValue } from '../../engine/skills';
import {
  frozenOpposedBatchStep,
  type TestAEnjeu,
  rollFrozenOpposedAttacker,
  simpleTriggeredTestStep,
  simpleBatchTestStep,
  withDerivedStake,
} from './jetDuTestDeclenche';
import { resolveFlowTest } from './triggeredTest';
import { heroFaceAUnEnnemi } from '../combatDeTest.testkit';
import { combatConditionCtx } from './flowEval';
import { resolveRecoverTest } from './recover';
import { rollBatchParticipant } from '../jetDeLEtape';
import { EMPTY_FLOW, type FlowTest } from '../../engine/flowCore';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * DÉPARTAGE À DR ÉGAL du canal `testDeclenche` (#1153 L3) — `LDB 12 l.160` : « Si les deux participants
 * obtiennent le même DR, c'est le groupe avec la Compétence ou la Caractéristique la plus élevée qui
 * l'emporte. » La grandeur comparée est donc la valeur NUE, et elle l'est POUR LES DEUX CAMPS : opposer
 * la nue de l'un à la cible de l'autre comparerait deux grandeurs différentes.
 *
 * Ce que ces gardes mesurent sur le chemin RÉEL (pas sur un `TestResult` forgé) :
 *  - le vainqueur suit la NUE là où les CIBLES donneraient l'inverse ;
 *  - la sonde `REPLIS_DEUX_CIBLES` ne bouge pas — aucun de ces chemins ne retombe sur les cibles ;
 *  - un jet d'attaquant fourni de l'EXTÉRIEUR sans nue fait retomber les DEUX camps (fail-closed).
 */

const assommante = (): Weapon => ({ label: 'Marteau de guerre', type: 'melee', damage: { plusBF: true, flat: 6 }, qualities: [{ id: 'assommante' }] } as Weapon);

const FT_OPP: TestAEnjeu = { skill: { id: 'resistance' }, label: 'Résister', stake: { authored: 'Le Test.' }, opposed: { attacker: 'force' } };
const SANS_CONDITION = () => false;
const BRANCHES = { onSuccess: EMPTY_FLOW, onFail: EMPTY_FLOW };

function combatant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe',
    characteristics: {
      'capacite-de-combat': 35, 'capacite-de-tir': 40, force: 50, endurance: 40, initiative: 30,
      agilite: 30, dexterite: 32, intelligence: 40, 'force-mentale': 35, sociabilite: 30,
    },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'resistance', advances: 20, characteristic: 'endurance' }],
    talents: [], fortune: 0, resilience: 0, pos: { x: 1, y: 1 }, ...p,
  }) as unknown as Combatant;
}

function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'),
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    },
    pendingCascade: null, pendingLogQueue: [],
  } as never);
}

describe('TÉMOIN — la sonde `REPLIS_DEUX_CIBLES` est vivante dans ce runtime', () => {
  it('deux jets SANS nue la font compter (sans quoi les preuves ci-dessous ne vaudraient rien)', () => {
    const avant = REPLIS_DEUX_CIBLES.count;
    resolveOpposed(evaluateTest(30, cibleDuTest(50)), evaluateTest(40, cibleDuTest(50)));
    expect(REPLIS_DEUX_CIBLES.count).toBe(avant + 1);
  });
});

/** Défenseur dont la NUE est HAUTE et la valeur testée BASSE (2 Exténué, −20) : les deux grandeurs
 *  s'inversent face à un attaquant sain, et un départage sur les cibles donnerait l'autre vainqueur. */
function bandeInversee() {
  const def = combatant({ id: 'def', conditions: [{ id: 'extenue', value: 2 }] as never });
  const att = combatant({ id: 'att', camp: 'ennemis', characteristics: { ...combatant({ id: 'x' }).characteristics, force: 45 } as never });
  setBattle([def, att], 'att');
  return { def, att };
}

describe('G4 — BANDE OPPOSÉE : le départage suit la NUE sur le résolveur de production', () => {
  it('nues inversées par rapport aux cibles : c’est la NUE qui désigne le vainqueur, sans repli', () => {
    const { def, att } = bandeInversee();
    const nueDef = skillBaseValue(def, { skill: { id: 'resistance' } });
    const nueAtt = skillBaseValue(att, { characteristic: 'force' });
    expect(nueDef, 'sonde inerte : sans nues distinctes, aucun départage ne se joue').toBeGreaterThan(nueAtt);
    expect(testValue(def, { skill: { id: 'resistance' } }), 'les CIBLES doivent s’inverser, sinon le test ne discrimine rien')
      .toBeLessThan(testValue(att, { characteristic: 'force' }));

    const avant = REPLIS_DEUX_CIBLES.count;
    let joue = false;
    for (let seed = 1; seed <= 300 && !joue; seed += 1) {
      seedBattleRng(seed);
      const aT = rollFrozenOpposedAttacker(att, { characteristic: 'force' }, 'intermediaire', SANS_CONDITION);
      const row = frozenOpposedBatchStep([def], FT_OPP, BRANCHES, EMPTY_FLOW, att, aT, SANS_CONDITION)!.participants![0];
      const roll = rollBatchParticipant(row, makeRNG(seed), { aT });
      const verdict = resolveOpposed(aT, { roll: roll.roll, target: roll.target, success: roll.success, sl: roll.sl, isDouble: false, base: row.base });
      if (verdict.decidedBy !== 'valeur') continue;
      joue = true;
      expect(verdict.winner, 'nue du défenseur > nue de l’attaquant').toBe('defenseur');
      expect(roll.success, 'le résolveur de production applique le MÊME verdict (le défenseur résiste)').toBe(true);
    }
    expect(joue, 'aucun DR égal en 300 germes : le départage n’a pas été atteint').toBe(true);
    expect(REPLIS_DEUX_CIBLES.count, 'un départage de la bande est retombé sur les cibles').toBe(avant);
  });

  it('un `aT` EXTERNE sans nue est fail-closed : les DEUX camps retombent sur leurs cibles, jamais un mixte', () => {
    const { def, att } = bandeInversee();
    const avant = REPLIS_DEUX_CIBLES.count;
    // Freeze fabriqué HORS `rollFrozenOpposedAttacker` (producteur tiers, sauvegarde d'une version
    // antérieure) : il ne porte aucune nue.
    const externe: TestResult = evaluateTest(41, cibleDuTest(testValue(att, { characteristic: 'force' })));
    expect(externe.base).toBeUndefined();
    const row = frozenOpposedBatchStep([def], FT_OPP, BRANCHES, EMPTY_FLOW, att, externe, SANS_CONDITION)!.participants![0];
    const roll = rollBatchParticipant(row, makeRNG(9), { aT: externe });
    const verdict = resolveOpposed(externe, { roll: roll.roll, target: roll.target, success: roll.success, sl: roll.sl, isDouble: false, base: row.base });
    if (verdict.decidedBy === 'valeur') {
      // Le tout-ou-rien a bien joué : les grandeurs comparées sont les CIBLES des deux camps.
      expect(REPLIS_DEUX_CIBLES.count, 'le repli doit se JOURNALISER, jamais passer pour un verdict').toBeGreaterThan(avant);
    }
  });
});

describe('G4 — VOIE MONO : cascade opposée influençable et jet INLINE', () => {
  function scene() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    const wielder = enemies[0];
    const prey = enemies[1];
    enemies.slice(2).forEach((e) => (e.dead = true));
    poserLesBlessures(H, blessuresDeBase(200, 200, H));
    poserLesBlessures(prey, blessuresDeBase(200, 200, prey));
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { H, wielder, prey };
  }

  it('HÉROS MANUEL : nue haute + États lourds — le défenseur l’emporte au départage que ses CIBLES perdraient', () => {
    const { H, wielder } = scene();
    wielder.characteristics.force = 45;
    // Résistance NUE du héros portée au-dessus de la Force nue de l'attaquant, puis 2 Exténué (−20)
    // qui fondent sa valeur TESTÉE en dessous : les deux grandeurs s'inversent.
    H.characteristics.endurance += 55 - skillBaseValue(H, { skill: { id: 'resistance' } });
    projeterLesEtats(H, [...H.conditions, { id: 'extenue', value: 2 } as never]);
    expect(skillBaseValue(H, { skill: { id: 'resistance' } })).toBe(55);
    expect(testValue(H, { skill: { id: 'resistance' } })).toBeLessThan(testValue(wielder, { characteristic: 'force' }));

    const avant = REPLIS_DEUX_CIBLES.count;
    let joue = false;
    for (let seed = 1; seed <= 300 && !joue; seed += 1) {
      banc.setState({ pendingCascade: null, pendingLogQueue: [] });
      seedBattleRng(seed);
      fireTriggers(banc.getState, wielder, 'onHit', { victim: H, weapon: assommante(), location: 'tete', set: banc.setState });
      const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
      const aT = step.meta!.opposed!.aT;
      expect(aT.base, 'le pré-jet de l’attaquant porte sa Force NUE').toBe(skillBaseValue(wielder, { characteristic: 'force' }));
      expect(step.base, 'l’étape du défenseur porte sa Résistance NUE').toBe(55);
      banc.getState().jetLancer('cascade', step.id);
      const r = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
      const verdict = resolveOpposed(aT, { roll: r.roll, target: r.target, success: r.success, sl: r.sl, isDouble: false, base: step.base });
      if (verdict.decidedBy !== 'valeur') continue;
      joue = true;
      expect(verdict.winner, 'nue 55 > nue de l’attaquant').toBe('defenseur');
      expect(r.success, 'l’étape conclut « résiste » — l’issue suit la NUE').toBe(true);
    }
    expect(joue, 'aucun DR égal en 300 germes : le départage n’a pas été atteint').toBe(true);
    expect(REPLIS_DEUX_CIBLES.count, 'un départage de la voie cascade est retombé sur les cibles').toBe(avant);
  });

  it('JET INLINE (victime ennemie) : le Test opposé se résout sans AUCUN repli deux-cibles', () => {
    const { wielder, prey } = scene();
    wielder.characteristics.force = 60;
    prey.characteristics.endurance = 30;
    const avant = REPLIS_DEUX_CIBLES.count;
    for (let seed = 1; seed <= 40; seed += 1) {
      seedBattleRng(seed);
      banc.setState({ pendingLogQueue: [] });
      fireTriggers(banc.getState, wielder, 'onHit', { victim: prey, weapon: assommante(), location: 'tete', set: banc.setState });
      const live = banc.getState().battle!.combatants.find((c) => c.id === prey.id)!;
      projeterLesEtats(live, live.conditions.filter((x) => x.id !== 'sonne'));
      expect(hasCondition(live, 'sonne'), 'la conséquence est bien rejouable germe après germe').toBe(false);
    }
    expect(REPLIS_DEUX_CIBLES.count, 'la branche inline oppose deux jets dont l’un n’a pas de nue').toBe(avant);
  });
});

describe('G4 — producteurs de Tests SIMPLES : leur base est la NUE, aucun départage à alimenter', () => {
  it('mono et bande simples posent `skillBaseValue`, jamais une valeur fondue', () => {
    const c = combatant({ id: 'simple', conditions: [{ id: 'sonne', value: 1 }] as never });
    const ft = withDerivedStake({ skill: { id: 'resistance' }, label: 'Résister' }, { kind: 'etat', id: 'empoisonne' });
    const nue = skillBaseValue(c, { skill: { id: 'resistance' } });
    expect(nue, 'sonde inerte : sans État, nue et valeur testée se confondraient').not.toBe(testValue(c, { skill: { id: 'resistance' } }));
    expect(simpleTriggeredTestStep(c, ft, combatConditionCtx(c, {}), BRANCHES, EMPTY_FLOW, SANS_CONDITION)!.base).toBe(nue);
    expect(simpleBatchTestStep([c], ft, BRANCHES, EMPTY_FLOW, 'bande', SANS_CONDITION)!.participants![0].base).toBe(nue);
  });
});

describe('ATTAQUE DU JUGE — le bonus de DR joue AVANT le départage, jamais à sa place', () => {
  it('la nue ne tranche que sur des DR STRICTEMENT égaux APRÈS bonus', () => {
    const aT: TestResult = { ...evaluateTest(45, cibleDuTest(50), 50), sl: drFixe(1) };
    const def: TestResult = { ...evaluateTest(45, cibleDuTest(50), 60), sl: drFixe(0) };
    // Sans bonus : les DR diffèrent → c'est le DR qui tranche, la nue ne sert pas.
    const sansBonus = resolveOpposed(aT, def);
    expect(sansBonus.decidedBy).toBe('dr');
    expect(sansBonus.winner).toBe('attaquant');
    // +1 DR au défenseur (Piège-lame, LDB 62 l.278) : les DR s'égalisent → la nue tranche, et pour lui.
    const avecBonus = resolveOpposed(aT, bumpSL(def, 1));
    expect(avecBonus.decidedBy).toBe('valeur');
    expect(avecBonus.winner).toBe('defenseur');
  });
});

describe('G9 — « se libérer » d’Empêtré (`escapeStrength` FIGÉE) : nu des DEUX camps', () => {
  it('la résolution pose la nue de l’entrave figée', () => {
    const pris = combatant({ id: 'pris', conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 55 } }] }] as never });
    setBattle([pris], 'pris');
    const rt = resolveRecoverTest(pris, 'empetre', banc.getState().battle!)!;
    expect(rt.opposition).toBeDefined();
    expect(rt.opposition?.base, 'l’entrave FIGÉE est sa propre nue — aucun porteur à décomposer').toBe(55);
    expect(rt.opposition?.value).toBe(55);
  });

  it('le flux joueur roule ce Test sans AUCUN repli deux-cibles', () => {
    const avant = REPLIS_DEUX_CIBLES.count;
    for (let seed = 1; seed <= 30; seed += 1) {
      seedBattleRng(seed);
      const pris = combatant({ id: 'pris', conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { escapeStrength: 55 } }] }] as never });
      setBattle([pris], 'pris');
      banc.getState().seRemettre('pris', 'empetre');
      banc.getState().jetLancer('cascade');
    }
    expect(REPLIS_DEUX_CIBLES.count).toBe(avant);
  });
});

describe('le pré-jet de l’attaquant jette la Caractéristique EXPLICITE de sa Compétence (`FlowTest.opposed.attacker`)', () => {
  it('Force + Athlétisme, jamais l’Agilité que l’Athlétisme lirait seul', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    E.characteristics.force = 60;
    E.characteristics.agilite = 25;
    E.skills = [{ id: 'athletisme', advances: 10 }] as never;
    const test: FlowTest = { skill: { id: 'resistance' }, label: 'Résister', stake: { from: { kind: 'etat', id: 'extenue' } }, opposed: { attacker: 'force', attackerSkill: { id: 'athletisme' } } };
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: E, label: 'Résister' }, { kind: 'test', test, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, EMPTY_FLOW);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(etape.meta!.opposed!.aT.base, 'Force 60 + 10 avances d’Athlétisme').toBe(70);
  });
});
