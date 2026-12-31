import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { FLOWS } from './rollFlowSpecs';
import { applyOps } from '../engine/ops';
import { evaluateTest, reverseRoll, cibleDuTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { cascadeDuTest, idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque } from './attaque.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Inversion de Test (LDB 23 l.207 « Entraînement au Combat » / l.216 « Observer une cible » — « vous
 * POUVEZ inverser » ; LDB 10, Talents Sociable/Studieux/… — même formule) : un CHOIX du joueur, offert
 * par la rangée d'influence de la modale de jet — JAMAIS automatique (#558). Couvre les 3 flux
 * `test`/`attack`/`defense` (LDB 23 l.207 : Corps à corps OU Projectiles).
 */
beforeEach(() => {
  banc.setState({ pendingCascade: null, battle: null, party: [] });
});

describe('flux `test` (LDB 23 l.216 « Observer une cible » — jeton sans `skill` = tout Test)', () => {
  function setup(over: Partial<any> = {}, withToken = true) {
    const actor = combattantDeTest({ id: 'h1', label: 'Héros', camp: 'groupe', fortune: 0, resilience: 0 });
    if (withToken) applyOps(actor, [{ op: 'grantReverseToken', skill: { id: 'ragot' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Observer une cible' });
    banc.setState({
      party: [actor],
      pendingCascade: cascadeDuTest({
        actorId: 'h1', label: 'Ragot', sujet: { skill: { id: 'ragot' } }, skillValue: 40, difficulty: 'intermediaire',
        requireSL: 0, target: 40, roll: 82, success: false, sl: -4,
        ...over,
      } as any),
    });
  }

  it('jet raté + jeton applicable : `reverseAvailable` OFFRE le verbe (aucune auto-application à la pose du pending)', () => {
    setup();
    expect(testOuvert(banc.getState())!.roll).toBe(82); // pas de flip silencieux
    expect(testOuvert(banc.getState())!.success).toBe(false);
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))).toBe(true);
  });

  it('accepter (`jetInverser@test`) : permute le dé, consomme le jeton, transforme l’échec en réussite', () => {
    setup();
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    const pt = testOuvert(banc.getState())!;
    const expected = evaluateTest(reverseRoll(82), cibleDuTest(40));
    expect(pt.roll).toBe(reverseRoll(82));
    expect(pt.success).toBe(true);
    expect(pt.sl).toBe(expected.sl);
    expect(banc.getState().party[0].activeEffects).toHaveLength(0); // jeton consommé
  });

  it('un d100 INVERSÉ qui RATE encore reste un échec (l’issue tient au dé, LDB 12 l.90-94)', () => {
    setup({ roll: 54, success: false, sl: -1 }); // cible 40
    expect(reverseRoll(54)).toBe(45); // 45 > 40 : le dé renversé rate aussi
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    const pt = testOuvert(banc.getState())!;
    expect(pt.roll).toBe(45);
    expect(pt.sl).toBe(evaluateTest(45, cibleDuTest(40)).sl); // DR 0 — un DR nul n'est pas une réussite
    expect(pt.success).toBe(false);
  });

  it('refuser (ne pas appeler `jetInverser@test`) : le jet raté ET le jeton restent intacts', () => {
    setup();
    expect(testOuvert(banc.getState())!.success).toBe(false);
    expect(banc.getState().party[0].activeEffects).toHaveLength(1); // jeton non dépensé
  });

  it('sans jeton/Talent applicable pour cette Compétence : non disponible, `jetInverser@test` no-op', () => {
    setup({ sujet: { skill: { id: 'commerage' } } }, false); // pas de jeton du tout
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))).toBe(false);
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.roll).toBe(82); // inchangé
  });
});

const HERO = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'X', name: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [],
    weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
    activeEffects: [],
    ...over,
  })) as unknown as Combatant;

describe('étape d’attaque (LDB 23 l.207 — Corps à corps/Projectiles, jusqu’ici NON couvert #558)', () => {
  function setup() {
    const attacker = HERO({ id: 'A', label: 'Att' });
    applyOps(attacker, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, label: 'Entraînement au Combat' });
    const target = HERO({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 }, activeEffects: [] });
    banc.setState({
      battle: { combatants: [attacker, target], log: [] } as never,
      ...attaquePosee({
        attackerId: 'A', targetId: 'B', location: null,
        result: {
          hit: false, attackerRoll: 82, netSL: -4, critical: false, advantageTo: 'defenseur',
          defenderDefeated: false, issue: MANQUE_DE_TEST,
          attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 45, modifier: 0, target: 45, roll: 82, success: false, sl: -4 },
        } as never,
      }),
    });
  }

  it('jet raté + jeton `corps-a-corps` applicable : `reverseAvailable` OFFRE le verbe', () => {
    setup();
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDeLAttaque(banc.getState()))).toBe(true);
  });

  it('PREUVE échoue sans la couture — sans appeler `jetInverser`, l’attaque reste ratée et le jeton intact (aucun automatisme)', () => {
    setup();
    expect(attaqueEnCours(banc.getState())!.result!.hit).toBe(false);
    expect(attaqueEnCours(banc.getState())!.result!.attackerDetail!.success).toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'A')!.activeEffects).toHaveLength(1);
  });

  it('accepter (`jetInverser`) : permute le dé attaquant, consomme le jeton, transforme le raté en touche', () => {
    setup();
    banc.getState().jetInverser('cascade', idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.attackerDetail!.roll).toBe(reverseRoll(82));
    expect(res.attackerDetail!.success).toBe(true);
    expect(res.hit).toBe(true);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'A')!.activeEffects).toHaveLength(0);
  });

  it('sans jeton (compétence non couverte) : non disponible, `jetInverser` no-op', () => {
    const attacker = HERO({ id: 'A', label: 'Att' }); // aucun jeton
    const target = HERO({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 }, activeEffects: [] });
    banc.setState({
      battle: { combatants: [attacker, target], log: [] } as never,
      ...attaquePosee({
        attackerId: 'A', targetId: 'B', location: null,
        result: {
          hit: false, attackerRoll: 82, netSL: -4, critical: false, advantageTo: 'defenseur',
          defenderDefeated: false, issue: MANQUE_DE_TEST,
          attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 45, modifier: 0, target: 45, roll: 82, success: false, sl: -4 },
        } as never,
      }),
    });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDeLAttaque(banc.getState()))).toBe(false);
    banc.getState().jetInverser('cascade', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.attackerDetail!.roll).toBe(82);
  });
});

describe('défense (LDB 23 l.207 — Parade = Corps à corps)', () => {
  function setup() {
    const attacker = HERO({ id: 'E', label: 'Orque', camp: 'ennemis' });
    const defender = HERO({ id: 'H', label: 'Héros', pos: { x: 1, y: 0 } });
    applyOps(defender, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, label: 'Entraînement au Combat' });
    const atk = { roll: 30, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(1), isDouble: false };
    banc.setState({
      battle: { combatants: [attacker, defender], log: [] } as never,
      ...defensePosee({
        attackerId: 'E', defenderId: 'H', weapon: { name: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as never,
        location: null, atk, mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
      }, { roll: 82, target: 45, success: verdictFixe(false), sl: drFixe(-4) }),
    });
  }

  it('jet raté + jeton `corps-a-corps` applicable : `reverseAvailable` OFFRE le verbe', () => {
    setup();
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDeLaDefense(banc.getState()))).toBe(true);
  });

  it('accepter (`jetInverser@cascade`) : permute le dé du défenseur, consomme le jeton, pare le coup', () => {
    setup();
    banc.getState().jetInverser('cascade', idDeLaDefense(banc.getState()));
    const pd = defenseEnCours(banc.getState())!;
    expect(pd.def!.roll).toBe(reverseRoll(82));
    expect(pd.def!.success).toBe(true);
    expect(pd.result!.hit).toBe(false); // la Parade a réussi → pas de touche
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'H')!.activeEffects).toHaveLength(0);
  });

  it('refuser (ne pas appeler `jetInverser@cascade`) : le jet raté ET le jeton restent intacts', () => {
    setup();
    expect(defenseEnCours(banc.getState())!.def!.success).toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'H')!.activeEffects).toHaveLength(1);
  });
});

/**
 * Talent ET jeton simultanément applicables sur la MÊME Compétence (#508 réfutation, point 4) :
 * `applyReverse` (engine/reverseToken.ts) tente le Talent EN PREMIER — gratuit, illimité — le jeton
 * n'est consommé QUE si le Talent ne s'applique pas. Sociable (LDB 11 l.25 → Ragot) + jeton
 * « Observer une cible » (LDB 23 l.216, sans `skill` — couvre tout Test) sur le MÊME jet raté.
 */
describe('Talent + jeton simultanément applicables (LDB 10 Sociable + LDB 23 l.216) : le Talent gratuit prime, le jeton reste intact', () => {
  it('`jetInverser@test` consomme le Talent (illimité), préserve le jeton', () => {
    const actor = combattantDeTest({ id: 'h1', label: 'Héros', camp: 'groupe', fortune: 0, resilience: 0, talents: [{ talentId: 'sociable', times: 1 }] });
    applyOps(actor, [{ op: 'grantReverseToken' }], { auteurId: null, idNeuf: idsDeTest, label: 'Observer une cible' }); // sans `skill` = tout Test
    banc.setState({
      party: [actor],
      pendingCascade: cascadeDuTest({
        actorId: 'h1', label: 'Ragot', sujet: { skill: { id: 'ragot' } }, skillValue: 40, difficulty: 'intermediaire',
        requireSL: 0, target: 40, roll: 82, success: false, sl: -4,
      } as any),
    });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))).toBe(true);
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    const pt = testOuvert(banc.getState())!;
    const expected = evaluateTest(reverseRoll(82), cibleDuTest(40));
    expect(pt.roll).toBe(reverseRoll(82));
    expect(pt.success).toBe(true);
    expect(pt.sl).toBe(expected.sl);
    // Le Talent est GRATUIT et ILLIMITÉ : le jeton — consommable — reste intact, non dépensé.
    expect(banc.getState().party[0].activeEffects).toHaveLength(1);
  });
});

/**
 * Jeton sur un Test DÉJÀ RÉUSSI (LDB 23 l.207/216 « vous pouvez inverser un Test », sans restriction
 * d'échec ni de conversion — #508 réfutation, point 1) : la permutation reste au choix du joueur et
 * PEUT améliorer le DR sans faire perdre la réussite. Contraste avec le Talent (`talentReverseAvailable`),
 * qui n'est JAMAIS offert sur un Test déjà réussi.
 */
describe('Jeton sur un Test DÉJÀ réussi (LDB 23 l.207/216 — libre) : améliore le DR, reste réussi', () => {
  it('`reverseAvailable` OFFRE le verbe sur un succès (jeton seul, aucun Talent)', () => {
    const actor = combattantDeTest({ id: 'h1', label: 'Héros', camp: 'groupe', fortune: 0, resilience: 0 });
    applyOps(actor, [{ op: 'grantReverseToken', skill: { id: 'ragot' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Observer une cible' });
    const roll = 32; const target = 40;
    const before = evaluateTest(roll, cibleDuTest(target));
    expect(before.success).toBe(true); // jet DÉJÀ réussi — le Talent ne l'offrirait JAMAIS
    banc.setState({
      party: [actor],
      pendingCascade: cascadeDuTest({
        actorId: 'h1', label: 'Ragot', sujet: { skill: { id: 'ragot' } }, skillValue: 40, difficulty: 'intermediaire',
        requireSL: 0, target, roll, success: true, sl: before.sl,
      } as any),
    });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))).toBe(true);
  });

  it('accepter (`jetInverser@test`) : permute le dé, améliore le DR, le Test reste réussi', () => {
    const actor = combattantDeTest({ id: 'h1', label: 'Héros', camp: 'groupe', fortune: 0, resilience: 0 });
    applyOps(actor, [{ op: 'grantReverseToken', skill: { id: 'ragot' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Observer une cible' });
    const roll = 32; const target = 40;
    const before = evaluateTest(roll, cibleDuTest(target));
    const expected = evaluateTest(reverseRoll(roll), cibleDuTest(target));
    expect(expected.sl).toBeGreaterThan(before.sl); // 23 → DR meilleur que 32 (dizaines plus basses)
    banc.setState({
      party: [actor],
      pendingCascade: cascadeDuTest({
        actorId: 'h1', label: 'Ragot', sujet: { skill: { id: 'ragot' } }, skillValue: 40, difficulty: 'intermediaire',
        requireSL: 0, target, roll, success: true, sl: before.sl,
      } as any),
    });
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    const pt = testOuvert(banc.getState())!;
    expect(pt.roll).toBe(reverseRoll(roll));
    expect(pt.success).toBe(true); // reste réussi
    expect(pt.sl).toBe(expected.sl);
    expect(banc.getState().party[0].activeEffects).toHaveLength(0); // jeton consommé
  });
});
