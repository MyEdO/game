/**
 * LA FRAPPE PASSIVE (Riposte LDB 10 l.1033, Champion LDB 85 l.71) passe par l'applicateur de la touche, au
 * temps `reaction` de l'après-coup du coup qui la provoque (#1595 c.6234104573) : dépassement des PB et Mort
 * subite (LDB 18 l.17, l.46), arme de la défense, plafond du Round, déclaration, Coup Critique (LDB 13 l.183),
 * Avantage (LDB 14 l.206-207), suspension puis reprise de la suite.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { seedBattleRng } from './battleRng';
import { type AttackResult } from '../engine/modeDeCombat';
import { isOutOfAction } from '../engine/poseDesEtats';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { weaponFromItem } from '../engine/items/lots';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { resetRule, setRule } from '../engine/policy';
import { weaponsFromTraits } from '../engine/creatureEquip';
import { findCritEntrySuffered } from '../engine/critical';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { resolveMeleePassive } from '../engine/attaqueSansOpposition';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();
const CH = { 'capacite-de-combat': 60, 'capacite-de-tir': 30, force: 60, endurance: 20, initiative: 40, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const arme = (uid: string, flat: number, qualities: { id: string }[]): Weapon =>
  ({ uid, name: uid, label: uid, type: 'melee', damage: { plusBF: true, flat, bare: false }, qualities }) as unknown as Weapon;
const RAPIERE = arme('rapiere', 4, [{ id: 'rapide' }]);
const HACHE = arme('hache', 9, []);
const EPEE = arme('epee', 4, []);
const ARM0 = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

/** `d` (Riposte, niveau `niveau`) s'est défendu contre `a`, qui frappait à l'Épée. */
function monte(o: { pbAttaquant: number; important?: boolean; armes?: Weapon[]; niveau?: number; traitsAttaquant?: { id: string; value?: number }[]; champion?: boolean; riposte?: boolean; traitsDefenseur?: { id: string; value?: number }[] }): void {
  seedBattleRng(5);
  const d = blessuresSurLeProfil({
    id: 'd', name: 'd', label: 'Défenseur', camp: 'ennemis', important: true, characteristics: { ...CH }, wounds: blessuresDeBase(30),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: o.champion && !o.riposte ? [] : [{ talentId: 'riposte', times: o.niveau ?? 1 }], traits: [...(o.champion ? [{ id: 'champion' }] : []), ...(o.traitsDefenseur ?? [])],
    engagedWith: ['a'], pos: { x: 1, y: 0 }, size: 'moyenne', weapons: o.armes ?? [RAPIERE], armour: ARM0, items: [], criticalWounds: 0, traumas: [],
  }) as unknown as Combatant;
  const a = blessuresSurLeProfil({
    id: 'a', name: 'a', label: 'Attaquant', camp: 'ennemis', important: o.important ?? true, characteristics: { ...CH },
    wounds: blessuresDeBase(30, o.pbAttaquant), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: o.traitsAttaquant ?? [],
    engagedWith: ['d'], pos: { x: 0, y: 0 }, size: 'moyenne', weapons: [EPEE], armour: ARM0, items: [], criticalWounds: 0, traumas: [],
  }) as unknown as Combatant;
  const h = blessuresSurLeProfil({ ...a, id: 'h', name: 'h', label: 'Témoin', camp: 'groupe', important: true, wounds: blessuresDeBase(30), engagedWith: [], pos: { x: 6, y: 6 }, traits: [] }) as unknown as Combatant;
  const battle = {
    combatants: [a, d, h], order: ['a', 'd', 'h'], baseOrder: ['a', 'd', 'h'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null,
    suspendedCascades: [], pendingLogQueue: [], journal: [], net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} },
  } as never);
}

/** Test opposé GAGNÉ par la défense, au jet `roll` (réussi sauf `success: false`), parade à `parade`. */
const defenseGagnee = (parade: Weapon, roll = 12, success = true): AttackResult => ({
  hit: false, attackerRoll: 64, defenderRoll: roll, netSL: 4, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
  parryWeapon: parade,
  defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll, success, sl: success ? 5 : -1, mods: [], mode: 'parade' },
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: -1, mods: [] },
} as unknown as AttackResult);

const cur = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
/** Joue chaque fenêtre du coup (Blessure critique, sauvegarde) au dé 1, Critique subi. */
const draine = (): void => { for (let k = 0; k < 20 && g().pendingCascade; k++) avanceEtapeCascade(g, poseSurDeNonTombe(1), () => 'subir'); };
const coup = (res: AttackResult, suite: Record<string, unknown> = {}) =>
  applyAttackResult(g, banc.setState, cur('a'), cur('d'), EPEE, res, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, ...suite } });

describe('frappe passive — Riposte par l’applicateur de la touche', () => {
  it('R1 — dépassement des PB : Blessure critique appliquée, PB à 0 (LDB 18 l.17)', () => {
    monte({ pbAttaquant: 2 });
    coup(defenseGagnee(RAPIERE)); draine();
    expect(cur('a').wounds.current).toBe(0);
    expect(cur('a').criticalWounds ?? 0).toBeGreaterThan(0);
  });

  it('R2 — dépassement d’un PNJ mineur, Mort subite active : hors de combat (LDB 18 l.46)', () => {
    monte({ pbAttaquant: 2, important: false });
    coup(defenseGagnee(RAPIERE)); draine();
    expect(isOutOfAction(cur('a'))).toBe(true);
  });

  it('R3 — frappe avec l’arme de PARADE Rapide, jamais `weapons[0]` (LDB 10 l.1033)', () => {
    monte({ pbAttaquant: 30, armes: [HACHE, RAPIERE] });
    const attendu = resolveMeleePassive(cur('d'), cur('a'), RAPIERE, { roll: 12, target: 60, success: verdictFixe(true), sl: drFixe(4), isDouble: false }, {}).woundsLost!;
    const hache = resolveMeleePassive(cur('d'), cur('a'), HACHE, { roll: 12, target: 60, success: verdictFixe(true), sl: drFixe(4), isDouble: false }, {}).woundsLost!;
    expect(attendu).not.toBe(hache);
    coup(defenseGagnee(RAPIERE)); draine();
    expect(30 - cur('a').wounds.current).toBe(attendu);
  });

  it('R3 bis — l’arme de la frappe gagne ses Dégâts contre le Groupe de celui qu’elle frappe (EER 093 l.33)', () => {
    const sainte: Weapon = { ...RAPIERE, contre: { onlyGroups: ['mort-vivant'], damageBonus: 1 } };
    const perte = (traitsAttaquant: { id: string }[]): number => {
      monte({ pbAttaquant: 30, armes: [sainte], traitsAttaquant });
      coup(defenseGagnee(sainte)); draine();
      return 30 - cur('a').wounds.current;
    };
    expect(perte([{ id: 'mort-vivant' }])).toBe(perte([]) + 1);
  });

  it('R4 — Niveau 1 : deux défenses gagnées dans le Round, une seule Riposte', () => {
    monte({ pbAttaquant: 30 });
    coup(defenseGagnee(RAPIERE)); draine();
    const apres1 = cur('a').wounds.current;
    expect(apres1).toBeLessThan(30);
    coup(defenseGagnee(RAPIERE)); draine();
    expect(cur('a').wounds.current).toBe(apres1);
  });

  it('R5 — Riposte refusée (`riposte: false`) : aucune frappe', () => {
    monte({ pbAttaquant: 30 });
    coup(defenseGagnee(RAPIERE), { riposte: false });
    expect(cur('a').wounds.current).toBe(30);
  });

  it('R6 — Empaleuse, jet de défense réussi sur un multiple de 10 : Coup Critique de la frappe (LDB 62 l.246)', () => {
    const empaleuse = arme('estoc', 3, [{ id: 'rapide' }, { id: 'empaleuse' }]);
    monte({ pbAttaquant: 30, armes: [empaleuse] });
    coup(defenseGagnee(empaleuse, 30)); draine();
    expect(cur('a').criticalWounds ?? 0).toBeGreaterThan(0);
  });

  it('R7 — aucun Avantage en plus de celui de la défense gagnée (LDB 14 l.206-207)', () => {
    monte({ pbAttaquant: 30 });
    coup(defenseGagnee(RAPIERE)); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(cur('d').advantage).toBe(1);
  });

  it('R8 — frappe suspendue par une sauvegarde, puis reprise : la suite du coup reprend une fois', () => {
    monte({ pbAttaquant: 30, traitsAttaquant: [{ id: 'demoniaque', value: 9 }] });
    coup(defenseGagnee(RAPIERE), { enchainement: { mode: 'aucun' }, restitution: { prevActed: false } });
    expect(g().pendingCascade, 'la sauvegarde de l’attaquant tient la main').not.toBeNull();
    expect(g().battle!.acted, 'la suite du coup attend la reprise').toBe(true);
    draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(g().battle!.acted, 'la suite du coup a rendu l’Action').toBe(false);
  });

  it('R9 — double RÉUSSI au Test de défense : UN Critique, celui de la défense, la frappe n’en ajoute pas (LDB 13 l.183 ; LDB 14 l.3)', () => {
    monte({ pbAttaquant: 30 });
    coup(defenseGagnee(RAPIERE, 11)); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(cur('a').criticalWounds).toBe(1);
  });

  it('R10 — Empaleuse, défense RATÉE sur un multiple de 10 mais gagnée : frappe sans Critique (LDB 13 l.183 ; LDB 62 l.246)', () => {
    const empaleuse = arme('estoc', 3, [{ id: 'rapide' }, { id: 'empaleuse' }]);
    monte({ pbAttaquant: 30, armes: [empaleuse] });
    coup(defenseGagnee(empaleuse, 70, false)); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(cur('a').criticalWounds ?? 0).toBe(0);
  });

  // LDB 14 l.3 ; LDB 85 l.71 ; #1595 c.6240485441 Q4.
  it('R12 — double de l’attaquant qui PERD : son Critique met le défenseur hors de combat, aucune frappe passive', () => {
    monte({ pbAttaquant: 30 });
    seedBattleRng(37);
    const res = defenseGagnee(RAPIERE);
    coup({ ...res, attackerDetail: { ...res.attackerDetail!, roll: 33, success: verdictFixe(true), sl: drFixe(2) } }); draine();
    const [ligne] = cur('d').critEntriesSuffered ?? [];
    expect(findCritEntrySuffered(ligne)?.entry.lethal, `la graine 37 tire une ligne létale (${ligne})`).toBe(true);
    expect(isOutOfAction(cur('d'))).toBe(true);
    expect(cur('a').wounds.current).toBe(30);
    expect(cur('d').ripostesThisRound ?? 0).toBe(0);
  });

  it('R11 — Champion (trait) : la frappe part sans déclaration, à l’arme non Rapide (LDB 85 l.71)', () => {
    monte({ pbAttaquant: 30, champion: true, armes: [EPEE] });
    coup(defenseGagnee(EPEE), { riposte: false }); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
  });
});

/** Test opposé GAGNÉ par une ESQUIVE au jet `roll`, DR opposé `dr`. */
const esquiveGagnee = (roll = 12, dr = 4): AttackResult => ({
  hit: false, attackerRoll: 64, defenderRoll: roll, netSL: dr, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
  defenderDetail: { label: 'Esquive', difficulty: 'intermediaire', base: 60, target: 60, roll, success: true, sl: 5, mods: [], mode: 'esquive' },
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: -1, mods: [] },
} as unknown as AttackResult);
/** Blessures de la frappe de `d` à l'arme `w`, au jet `roll` et au DR `dr`. */
const blessures = (w: Weapon, dr = 4, roll = 12): number =>
  resolveMeleePassive(cur('d'), cur('a'), w, { roll, target: 60, success: verdictFixe(true), sl: drFixe(dr), isDouble: false }, {}).woundsLost!;

describe('frappe passive — Champion (LDB 85 l.71), arbitre c.6237601266', () => {
  it('Hache d’armes : la frappe passive prend Taille par défaut et ne déclenche pas Assommante (AA 48 l.59-67, AA 57 l.33)', () => {
    setRule('combat-aa-armement', true);
    onTestFinished(() => resetRule('combat-aa-armement'));
    const hache = weaponFromItem(itemFromTrappingById('hache-d-armes', idsDeTest)!, 'main');
    monte({ pbAttaquant: 80, champion: true, armes: [hache] });
    cur('d').characteristics.force = 80;
    const victime = cur('a');
    victime.characteristics.endurance = 10;
    poserLesBlessures(victime, blessuresDeBase(80, 80, victime));

    coup(defenseGagnee(hache, 30)); draine();

    expect(cur('a').wounds.current).toBe(65);
    expect(cur('a').conditions).not.toContainEqual(expect.objectContaining({ id: 'sonne' }));
  });

  it('C1 — Esquive gagnée sur un double : frappe à l’arme de main principale, sans Critique (LDB 13 l.183 ; LDB 10 l.498)', () => {
    const secondaire = { ...HACHE, hand: 'secondaire' } as Weapon;
    monte({ pbAttaquant: 30, champion: true, armes: [secondaire, EPEE] });
    expect(blessures(EPEE)).not.toBe(blessures(HACHE));
    coup(esquiveGagnee(11)); draine();
    expect(30 - cur('a').wounds.current).toBe(blessures(EPEE));
    expect(cur('a').criticalWounds ?? 0).toBe(0);
  });

  it('C2 — mains vides, Esquive gagnée : frappe à Mains nues (LDB 14 l.137)', () => {
    monte({ pbAttaquant: 30, champion: true, armes: [] });
    coup(esquiveGagnee()); draine();
    expect(30 - cur('a').wounds.current).toBe(blessures(unarmedWeapon()));
  });

  it('C3 — trait Arme +8, Esquive gagnée à DR égal : Dégâts = l’Indice (LDB 85 l.35)', () => {
    const traits = [{ id: 'arme', value: 8 }];
    monte({ pbAttaquant: 30, champion: true, armes: weaponsFromTraits(traits, undefined), traitsDefenseur: traits });
    coup(esquiveGagnee(12, 0)); draine();
    expect(30 - cur('a').wounds.current).toBe(8 - 2);
  });

  it('C4 — Champion et Riposte, Parade gagnée : une seule frappe, la Riposte ne décompte rien', () => {
    monte({ pbAttaquant: 30, champion: true, riposte: true });
    coup(defenseGagnee(RAPIERE)); draine();
    expect(30 - cur('a').wounds.current).toBe(blessures(RAPIERE));
    expect(cur('d').ripostesThisRound ?? 0).toBe(0);
  });

  it('C5 — défense gagnée à DR égal, départagée par la Compétence : la Riposte frappe aux Dégâts d’Arme (LDB 12 l.160)', () => {
    monte({ pbAttaquant: 30 });
    coup({ ...defenseGagnee(RAPIERE), netSL: 0 }); draine();
    expect(30 - cur('a').wounds.current).toBe(blessures(RAPIERE, 0));
  });

  it('C5 — défense gagnée à DR égal : le Champion frappe aux Dégâts d’Arme (LDB 12 l.160 ; LDB 13 l.123)', () => {
    monte({ pbAttaquant: 30, champion: true, armes: [EPEE] });
    coup({ ...defenseGagnee(EPEE), netSL: 0 }); draine();
    expect(30 - cur('a').wounds.current).toBe(blessures(EPEE, 0));
  });

  it('C6 — Riposte, Esquive gagnée : aucune frappe (LDB 10 l.1028)', () => {
    monte({ pbAttaquant: 30 });
    coup(esquiveGagnee()); draine();
    expect(cur('a').wounds.current).toBe(30);
  });

  it('C7 — défense gagnée contre un tir : aucune frappe du Champion (LDB 85 l.71)', () => {
    const ARC = { ...EPEE, uid: 'arc', type: 'distance', range: 60 } as Weapon;
    monte({ pbAttaquant: 30, champion: true, armes: [EPEE] });
    applyAttackResult(g, banc.setState, cur('a'), cur('d'), ARC, esquiveGagnee(), { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); draine();
    expect(cur('a').wounds.current).toBe(30);
  });

  it('C1 — Empaleuse, Esquive réussie sur un multiple de 10 : frappe sans Critique (LDB 13 l.183 ; LDB 62 l.246)', () => {
    const empaleuse = arme('estoc', 3, [{ id: 'empaleuse' }]);
    monte({ pbAttaquant: 30, champion: true, armes: [empaleuse] });
    coup(esquiveGagnee(30)); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(cur('a').criticalWounds ?? 0).toBe(0);
  });

  it('Empaleuse, défense sociale réussie sur un multiple de 10 : frappe sans Critique (LDB 13 l.161-167, l.183 ; LDB 62 l.246)', () => {
    const empaleuse = arme('estoc', 3, [{ id: 'empaleuse' }]);
    monte({ pbAttaquant: 30, champion: true, armes: [empaleuse] });
    const sociale = esquiveGagnee(30);
    coup({ ...sociale, defenderDetail: { ...sociale.defenderDetail!, label: 'Intimidation', mode: 'substituee', competenceSubstituee: { id: 'intimidation' } } }); draine();
    expect(cur('a').wounds.current).toBeLessThan(30);
    expect(cur('a').criticalWounds ?? 0).toBe(0);
  });
});

describe('Disarm : seule la frappe de l’attaquant désarme (CRB 021 l.195 ; CRB 021 l.524-526)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() }); });
  const tient = (id: string, uid: string): boolean => cur(id).weapons.some((w) => w.uid === uid);
  const toucheADR4: AttackResult = {
    hit: true, attackerRoll: 12, defenderRoll: 64, netSL: 4, location: 'corps', damage: 9, woundsLost: 5, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: 5, mods: [] },
    defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: -1, mods: [], mode: 'parade' },
  } as unknown as AttackResult;

  it('la Riposte à 4 DR du défenseur armé du Désarmement blesse sans désarmer', () => {
    monte({ pbAttaquant: 30 });
    cur('d').talents = [...(cur('d').talents ?? []), { talentId: 'desarmer', times: 1 }];
    cur('d').modeDeTouche = 'desarmement';
    coup(defenseGagnee(RAPIERE));
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    expect([cur('a').wounds.current < 30, tient('a', 'epee')]).toEqual([true, true]);
  });

  it('le mode armé survit à la Riposte et joue à l’attaque suivante (LDB 10 l.1033)', () => {
    monte({ pbAttaquant: 30 });
    cur('d').talents = [...(cur('d').talents ?? []), { talentId: 'desarmer', times: 1 }];
    cur('d').modeDeTouche = 'desarmement';
    coup(defenseGagnee(RAPIERE));
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    expect([cur('a').wounds.current < 30, cur('d').modeDeTouche], 'la Riposte blesse, le mode reste armé').toEqual([true, 'desarmement']);
    applyAttackResult(g, banc.setState, cur('d'), cur('a'), RAPIERE, toucheADR4, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    expect([tient('a', 'epee'), cur('d').modeDeTouche]).toEqual([false, undefined]);
  });

  it('la même touche à 4 DR, portée par l’attaquant, désarme', () => {
    monte({ pbAttaquant: 30 });
    cur('d').talents = [...(cur('d').talents ?? []), { talentId: 'desarmer', times: 1 }];
    cur('d').modeDeTouche = 'desarmement';
    applyAttackResult(g, banc.setState, cur('d'), cur('a'), RAPIERE, toucheADR4, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    expect([cur('a').wounds.current, tient('a', 'epee')]).toEqual([30, false]);
  });
});

describe('témoin 4e : le mode de touche armé vise l’attaque de l’Action, la Riposte ne le joue ni ne le consomme', () => {
  const MARTEAU = arme('marteau', 4, [{ id: 'rapide' }, { id: 'perturbante' }]);
  const toucheADR2: AttackResult = {
    hit: true, attackerRoll: 12, defenderRoll: 64, netSL: 2, location: 'corps', damage: 9, woundsLost: 5, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: 3, mods: [] },
    defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: -1, mods: [], mode: 'parade' },
  } as unknown as AttackResult;

  it('Riposte à l’arme Perturbante, Repousse armée : la Riposte blesse, le mode reste armé et joue à l’attaque suivante (LDB 10 l.1033 ; LDB 62 l.270-272)', () => {
    monte({ pbAttaquant: 30, armes: [MARTEAU] });
    cur('a').pos = { x: 3, y: 3 };
    cur('d').pos = { x: 4, y: 3 };
    cur('d').modeDeTouche = 'repousse';
    coup(defenseGagnee(MARTEAU));
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    const apresRiposte = cur('a').wounds.current;
    expect([apresRiposte < 30, cur('d').modeDeTouche], 'la Riposte blesse, le mode reste armé').toEqual([true, 'repousse']);
    applyAttackResult(g, banc.setState, cur('d'), cur('a'), MARTEAU, toucheADR2, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
    draineEtapes(g, 20, poseSurDeNonTombe(1), () => 'laisser');
    expect([cur('a').wounds.current, cur('a').pos, cur('d').modeDeTouche], 'repoussé sans Dégâts, mode consommé').toEqual([apresRiposte, { x: 2, y: 3 }, undefined]);
  });
});
