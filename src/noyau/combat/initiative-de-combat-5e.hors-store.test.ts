/**
 * L'Initiative de combat du cœur 5e (#6968, LA1) : un d10 + Bonus d'Initiative par combattant, par la porte, à
 * l'ouverture ; égalité → Initiative, puis Test d'Initiative opposé dont le vainqueur choisit qui agit avant ; Combat
 * Reflexes lance deux fois et garde l'un ; Fast ajoute 2 pour l'arme de la main principale, hors paire ; Riposte frappe
 * sur toute défense de mêlée gagnée. CRB 033 l.29, l.31-33 ; CRB 021 l.141, l.526 ; CRB 086 l.224 ; CRB 024 l.83 ;
 * M2, M3, M4, M5 de #6968
 *
 * Talents et qualités DÉCLARÉS par la suite ; la fidélité des variantes 5e du catalogue se sonde au rendu.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { draineEtapes } from '../cascade.testkit';
import { battleRng, poserBattleRng, seedBattleRng } from '../battleRng';
import { deDeLaPartie, desEnSuite } from '../../engine/dice.testkit';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { elanFixe } from '../../engine/elan.testkit';
import { emptyScene } from '../monde/scene';
import { testScene } from '../../scenes/test-fixture';
import { ouvrirLaPhaseDInitiative } from './initiativeDeCombat';
import { ordreDuRoundSuivant, applyAttackResult } from '../combatFlow';
import { resolveOpposed, type TestResult } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { MANQUE_DE_TEST } from '../../engine/journal.testkit';
import type { BattleState } from '../etat';
import type { CascadeStep } from '../pendings';
import type { AttackResult } from '../../engine/combat';
import type { Combatant, Weapon } from '../../engine/types';
import { PASSE } from '../laissezPasser.testkit';

const REFLEXES = 'talent-reflexes-de-fixture';
const VIF = 'talent-vif-de-fixture';
const RIPOSTE = 'talent-riposte-de-fixture';
const RAPIDE = 'qualite-rapide-de-fixture';
const talent = (id: string, combat: object) => ({ id, type: 'talents', label: id, max: null, test: null, specs: [], desc: 'Talent de fixture.', source: sourceDuCoeur('5e'), combat });
const CAT = catalogueAvec({
  'talents.json': [talent(REFLEXES, { deuxJets: ['initiative'] }), talent(RIPOSTE, { counterOnDefenseWin: true }), { ...talent(VIF, {}), passive: [{ op: 'charMod', characteristic: 'initiative', mod: 5 }] }],
  'qualities.json': [{ id: RAPIDE, type: 'qualities', label: RAPIDE, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('5e'), passive: [{ op: 'weaponRollMod', phase: 'initiative', flatMod: 2 }] }],
} as never, { regles: SANS_DEROUTE, coeur: '5e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)

let banc: Banc;
const g = () => banc.getState();
const rngAvant = battleRng();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
afterEach(() => poserBattleRng(rngAvant));

const arme = (uid: string, over: Partial<Weapon> = {}): Weapon =>
  ({ uid, label: uid, type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hands: 1, ...over }) as Weapon;

/** Un ennemi sans siège d'Initiative `initiative` (Agilité 30). */
const pnj = (id: string, initiative: number, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, label: id, kind: 'ennemi', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: [],
  pos: { x: 1, y: 1 }, size: 'moyenne', weapons: [], items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  ...over,
}) as unknown as Combatant;

/** Le combat de `combatants`, ses héros au groupe, posé sans ordre, comme l'ouverture le pose au cœur 5e, puis sa phase
 *  d'Initiative ouverte sous les dés `faces` (dans l'ordre des tirages). */
function ouvrirLaPhase(combatants: Combatant[], faces: readonly number[]): { d100: () => number } {
  const battle = {
    combatants, order: [], baseOrder: [], turn: -1, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test', 20, 15, CAT), party: combatants.filter((c) => c.kind === 'heros'), pendingCascade: null });
  const des = desEnSuite(faces, { ensuite: 50 });
  let d100 = 0;
  poserBattleRng(deDeLaPartie({ int: (min, max) => { if (max === 100) d100 += 1; return des.int(min, max); } }));
  ouvrirLaPhaseDInitiative(g, banc.setState, {});
  return { d100: () => d100 };
}

const genres = (etapes: readonly CascadeStep[]) => etapes.map((e) => e.kind);
const initiatives = () => Object.fromEntries(g().battle!.combatants.map((c) => [c.id, c.initiative]));

describe('La phase d’Initiative s’ouvre avant le premier tour (CRB 033 l.29 ; M4)', () => {
  it('lancerLeCombat au cœur 5e : un d10 par combattant avant tout ordre, puis l’ordre posé et la pause de début de Round', () => {
    seedBattleRng(11);
    banc.setState({ party: [combattantDeTest({ id: 'h', kind: 'heros', pos: { x: 6, y: 10 } })] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    const b = g().battle!;
    const etapes = g().pendingCascade!.participants;
    expect({ ordre: b.order, pause: g().pendingRoundStart, porteurs: etapes.map((e) => [e.kind, e.actorId]) })
      .toEqual({ ordre: [], pause: null, porteurs: b.combatants.map((c) => ['initiativeDeCombat', c.id]) });
    draineEtapes(g);
    const apres = g().battle!;
    expect(apres.order.length, 'l’ordre est posé à la clôture de la phase').toBe(apres.combatants.length);
    expect(apres.order.map((id) => apres.combatants.find((c) => c.id === id)!.initiative), 'Initiative de combat décroissante')
      .toEqual(apres.combatants.map((c) => c.initiative).sort((a, b2) => b2! - a!));
    expect(g().pendingRoundStart, 'la pause de début de Round suit la phase').toEqual({ round: 1 });
    expect(ordreDuRoundSuivant(apres, CAT), 'aucun re-tirage par Round').toEqual(apres.baseOrder);
  });

  it('le Bonus d’Initiative et le départage comptent le +5 d’un Talent (CRB 021 l.584)', () => {
    // 35 stocké + 5 : Bonus 4 ; à d10 égaux, il passe devant l'Initiative 38 de l'autre, au Bonus 3 + 1.
    ouvrirLaPhase([pnj('autre', 38), pnj('vif', 35, { talents: [{ talentId: VIF, times: 1 }] })], [6, 5]);
    draineEtapes(g);
    expect({ initiatives: initiatives(), ordre: g().battle!.order }).toEqual({ initiatives: { autre: 9, vif: 9 }, ordre: ['vif', 'autre'] });
  });

  it('une monture et un objet inanimé reçoivent leur d10 comme tout combattant de la rencontre', () => {
    const cavalier = pnj('cavalier', 30, { mountId: 'monture' });
    const monture = pnj('monture', 30, { riderId: 'cavalier' });
    const objet = pnj('objet', 30, { inert: true });
    ouvrirLaPhase([cavalier, monture, objet], [1, 2, 3]);
    expect(g().pendingCascade!.participants.map((e) => e.actorId)).toEqual(['cavalier', 'monture', 'objet']);
  });
});

describe('Exemple du livre : Tollich, Perdita et les cultistes (CRB 033 l.31-33)', () => {
  it('Perdita 10, Tollich 8 et le cultiste 8 : Tollich passe devant le cultiste par sa plus haute Initiative', () => {
    // Le cultiste entre AVANT Tollich : l'ordre d'entrée ne départage pas.
    ouvrirLaPhase([pnj('cultiste', 35), pnj('tollich', 38), pnj('perdita', 43)], [5, 5, 6]);
    draineEtapes(g);
    expect({ initiatives: initiatives(), ordre: g().battle!.order })
      .toEqual({ initiatives: { cultiste: 8, tollich: 8, perdita: 10 }, ordre: ['perdita', 'tollich', 'cultiste'] });
  });
});

describe('Combat Reflexes : deux jets, le porteur garde l’un (CRB 021 l.141)', () => {
  it('le d10 est doublé : deux jets tirés par la porte, offerts en choix, le plus haut par défaut', () => {
    ouvrirLaPhase([pnj('vif', 40, { talents: [{ talentId: REFLEXES, times: 1 }] })], [3, 9]);
    const garde = g().pendingCascade!.participants[0];
    expect({ genre: garde.kind, jets: garde.deuxJets?.jets.map((j) => j.roll), defaut: garde.defaultChoice, porteur: garde.actorId })
      .toEqual({ genre: 'deuxJets', jets: [3, 9], defaut: '1', porteur: 'vif' });
    const jouees = draineEtapes(g);
    expect({ genres: genres(jouees), initiative: initiatives().vif }).toEqual({ genres: ['deuxJets', 'initiativeDeCombat'], initiative: 13 });
  });

  it('le porteur qui garde le plus bas joue le plus bas', () => {
    ouvrirLaPhase([pnj('vif', 40, { kind: 'heros', talents: [{ talentId: REFLEXES, times: 1 }] })], [3, 9]);
    draineEtapes(g, 20, undefined, (e) => (e.kind === 'deuxJets' ? '0' : undefined));
    expect(initiatives().vif).toBe(7);
  });

  it('sans le talent : un seul d10, sans garde', () => {
    ouvrirLaPhase([pnj('lent', 40)], [3, 9]);
    expect(genres(draineEtapes(g))).toEqual(['initiativeDeCombat']);
    expect(initiatives().lent).toBe(7);
  });
});

describe('Fast : +2 à l’Initiative de combat pour l’arme de la main principale, hors paire (CRB 086 l.224 ; M3)', () => {
  const rapiere = arme('rapiere', { hand: 'main', qualities: [{ id: RAPIDE }] } as Partial<Weapon>);
  it('arme Rapide en main principale : +2', () => {
    ouvrirLaPhase([pnj('escrimeur', 40, { weapons: [rapiere] })], [5]);
    draineEtapes(g);
    expect(initiatives().escrimeur).toBe(11);
  });
  it('arme Rapide tenue en paire : 0', () => {
    ouvrirLaPhase([pnj('escrimeur', 40, { weapons: [rapiere, arme('dague', { hand: 'secondaire' })] })], [5]);
    draineEtapes(g);
    expect(initiatives().escrimeur).toBe(9);
  });
});

describe('Égalité exacte : Test d’Initiative opposé, le vainqueur choisit qui agit avant (CRB 033 l.29)', () => {
  it('deux à égalité : le Test opposé, puis le choix du vainqueur, qui décide de l’ordre', () => {
    // d10 : 5, 5 ; Test : jet figé du premier entré (a) 90, raté ; jet de b 10, réussi → b l'emporte.
    const des = ouvrirLaPhase([pnj('a', 40), pnj('b', 40, { kind: 'heros' })], [5, 5, 90, 10]);
    const jouees = draineEtapes(g, 20, undefined, (e) => (e.kind === 'initiativeAvantApres' ? 'apres' : undefined));
    const choix = jouees.find((e) => e.kind === 'initiativeAvantApres')!;
    expect({ jetsDuTest: des.d100(), vainqueur: choix.actorId, ordre: g().battle!.order }).toEqual({ jetsDuTest: 2, vainqueur: 'b', ordre: ['a', 'b'] });
  });

  it('un vainqueur que personne ne tient agit avant, sans que la séquence du joueur le demande', () => {
    // d10 : 1 (h, 10), 5, 5 ; Test : jet figé de a 90, raté ; jet de b 10, réussi → b l'emporte.
    ouvrirLaPhase([pnj('h', 90, { kind: 'heros' }), pnj('a', 40), pnj('b', 40)], [1, 5, 5, 90, 10]);
    const jouees = draineEtapes(g, 20, undefined, (e) => (e.kind === 'initiativeAvantApres' ? 'apres' : undefined));
    expect({ demande: genres(jouees).includes('initiativeAvantApres'), ordre: g().battle!.order }).toEqual({ demande: false, ordre: ['h', 'b', 'a'] });
  });

  it('une égalité entre deux adversaires se départage sans ouvrir de fenêtre au joueur (MyEdO/game#7540)', () => {
    ouvrirLaPhase([pnj('h', 90, { kind: 'heros' }), pnj('a', 40), pnj('b', 40)], [1, 5, 5, 90, 10]);
    const jouees = draineEtapes(g);
    expect({ jouees: genres(jouees), ordre: g().battle!.order }).toEqual({ jouees: ['initiativeDeCombat'], ordre: ['h', 'b', 'a'] });
  });

  it('M2 — trois à égalité : chaque entrant affronte les membres placés, du premier au dernier', () => {
    // d10 : 5 ×3. b contre a : a 10, b 90 → a gagne, agit avant → b affronte… personne d'autre : b après a.
    // c contre a : a 10, c 90 → a gagne, avant ; c contre b : b 90, c 10 → c gagne, avant → c devant b.
    // Un héros d'Initiative 90 (d10 : 1 → 10) mène, pour que le combat survive à la phase.
    const h = pnj('h', 90, { kind: 'heros' });
    const des = ouvrirLaPhase([pnj('a', 40), pnj('b', 40), pnj('c', 40), h], [5, 5, 5, 1, 10, 90, 10, 90, 90, 10]);
    draineEtapes(g, 40);
    expect({ tests: des.d100() / 2, ordre: g().battle!.order })
      .toEqual({ tests: 3, ordre: ['h', 'a', 'c', 'b'] });
    expect(g().pendingRoundStart, 'la pause de début de Round suit le départage').toEqual({ round: 1 });
  });

  it('M5 — même DR et même issue : le Test se rejoue ; issues différentes : celui qui réussit l’emporte', () => {
    const des = ouvrirLaPhase([pnj('a', 40), pnj('b', 40)], [5, 5, 33, 33, 90, 10]);
    draineEtapes(g, 20);
    expect(des.d100() / 2, 'le Test à égalité de DR et d’issue se rejoue une fois').toBe(2);
    expect(g().battle!.order, 'b réussit au second Test, choisit d’agir avant').toEqual(['b', 'a']);
  });

  it('M5 — sans initiateur, `resolveOpposed` rend l’égalité à DR et issue égaux, et « +0 bat −0 » sinon (CRB 024 l.83)', () => {
    const jet = (success: boolean): TestResult => ({ roll: success ? 40 : 41, target: 40, sl: 0, success }) as TestResult;
    const policy = getTestPolicy(CAT);
    expect([
      resolveOpposed(jet(true), jet(true), policy, null).winner,
      resolveOpposed(jet(true), jet(false), policy, null).winner,
      resolveOpposed(jet(true), jet(true), policy).winner,
    ]).toEqual(['egalite', 'attaquant', 'attaquant']);
  });
});

describe('Riposte : toute défense de mêlée gagnée frappe, sans déclaration ni arme Rapide (CRB 021 l.526)', () => {
  it('une ESQUIVE gagnée frappe l’attaquant', () => {
    seedBattleRng(7);
    const defenseur = pnj('defenseur', 40, { talents: [{ talentId: RIPOSTE, times: 1 }], weapons: [arme('epee', { hand: 'main' })], pos: { x: 1, y: 0 } });
    const attaquant = pnj('attaquant', 40, { kind: 'heros', weapons: [arme('dague', { hand: 'main' })], pos: { x: 0, y: 0 } });
    const battle = {
      combatants: [defenseur, attaquant], order: ['defenseur', 'attaquant'], baseOrder: ['defenseur', 'attaquant'], turn: 1, round: 1, action: null,
      selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test', 20, 15, CAT) });
    const esquiveGagnee: AttackResult = {
      hit: false, attackerRoll: 70, defenderRoll: 25, netSL: 2, location: 'corps', damage: 0, woundsLost: 0,
      critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
      defenderDetail: { target: 50, roll: 25, dr: 2 } as never,
    };
    const avant = attaquant.wounds.current;
    applyAttackResult(g, banc.setState, attaquant, defenseur, attaquant.weapons[0], esquiveGagnee, { suite: { passe: PASSE } });
    expect(g().battle!.combatants.find((c) => c.id === 'attaquant')!.wounds.current).toBeLessThan(avant);
  });
});
