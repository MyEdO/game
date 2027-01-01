/**
 * Porte-bouclier, variante « Avantage de groupe » (AA 86 l.77, l.79 ; AA 84 l.69). La frappe EST le Test
 * opposé de défense : gagné, il inflige les Dégâts du bouclier + le DR opposé par l'applicateur de la
 * touche (LDB 13 l.151, l.183 ; LDB 18 l.17, l.46) ; perdu, rien (LDB 13 l.123). #1595 c.6234104573 ; #1093.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { shieldReactionCost } from '../engine/combatFeatures/dispatch';
import { seedBattleRng } from './battleRng';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { AttackResult } from '../engine/modeDeCombat';
import type { ReactionDeBouclier } from './pendings/test';
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const chars = { 'capacite-de-combat': 50, 'capacite-de-tir': 30, force: 45, endurance: 40, initiative: 40, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const SHIELD: Weapon = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest)!), name: 'Bouclier', label: 'Bouclier', uid: 'sh1', trappingId: 'bouclier', type: 'melee', damage: { plusBF: true, flat: 2, bare: false }, qualities: [] } as never;
const SWORD: Weapon = { name: 'Épée', label: 'Épée', uid: 'sw1', type: 'melee', damage: { plusBF: true, flat: 4, bare: false }, qualities: [] } as never;
const ARM0 = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const BELIER: Weapon = { uid: 'ram-w', trappingId: 'belier-de-la-fixture', name: 'Bélier', label: 'Bélier', type: 'melee', damage: { plusBF: true, flat: 10, bare: false }, reach: 'Moyenne', qualities: [{ id: 'equipe', value: 6 }], weaponGroup: 'machine-de-guerre' } as never;
const POSTE = { item: { uid: 'ram-w', trappingId: 'belier-de-la-fixture', name: 'Bélier', kind: 'melee', damage: { plusBF: true, flat: 10 }, qualities: [{ id: 'equipe', value: 6 }], weaponGroup: 'machine-de-guerre' }, crewIds: ['a1'] } as unknown as ShipPoste;

function setup(o: { talents?: { talentId: string; times: number }[]; reserve: number; pbAttaquant?: number; important?: boolean; traitsAttaquant?: { id: string; value?: number }[]; pnj?: boolean; monte?: boolean; chef?: boolean }): void {
  seedBattleRng(7);
  const defender = blessuresSurLeProfil({
    id: 'd1', name: 'Défenseur', label: 'Défenseur', camp: o.pnj ? 'ennemis' : 'groupe', ...(o.pnj ? { porteurDeFiche: FICHE_DE_TEST } : {}), important: true, characteristics: chars, wounds: blessuresDeBase(30),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: o.talents ?? [{ talentId: 'porte-bouclier', times: 1 }], traits: [], engagedWith: ['a1'], pos: { x: 5, y: 5 },
    size: 'moyenne', weapons: [SWORD, SHIELD], armour: ARM0, items: [], fate: 0, criticalWounds: 0, traumas: [],
  }) as unknown as Combatant;
  const attacker = blessuresSurLeProfil({
    id: 'a1', name: 'Attaquant', label: 'Attaquant', camp: o.pnj ? 'groupe' : 'ennemis', ...(o.pnj ? {} : { porteurDeFiche: FICHE_DE_TEST }), important: o.important ?? true, characteristics: chars, wounds: blessuresDeBase(20, o.pbAttaquant ?? 20),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: o.traitsAttaquant ?? [], engagedWith: ['d1'], pos: { x: 4, y: 5 },
    size: 'moyenne', weapons: [SWORD], items: [], criticalWounds: 0, traumas: [], armour: ARM0, ...(o.monte ? { mountId: 'm1' } : {}),
    ...(o.chef ? { mannedPoste: POSTE, weapons: [SWORD, BELIER] } : {}),
  }) as unknown as Combatant;
  const coque = blessuresSurLeProfil({
    id: 'coque', name: 'Coque', label: 'Coque', kind: attacker.camp, important: false, characteristics: chars, wounds: blessuresDeBase(40),
    advantage: elanFixe(0), conditions: [], movement: 0, skills: [], talents: [], traits: [], engagedWith: [], pos: { x: 12, y: 2 },
    size: 'grande', weapons: [], items: [], criticalWounds: 0, traumas: [], armour: ARM0, postes: [POSTE], bodyShape: 'engin', inert: true,
  }) as unknown as Combatant;
  const monture = blessuresSurLeProfil({
    id: 'm1', name: 'Monture', label: 'Monture', kind: attacker.camp, important: false, characteristics: chars, wounds: blessuresDeBase(20),
    advantage: elanFixe(0), conditions: [], movement: 8, skills: [], talents: [], traits: [], engagedWith: [], pos: { x: 4, y: 5 },
    size: 'moyenne', weapons: [], items: [], criticalWounds: 0, traumas: [], armour: ARM0, riderId: 'a1',
  }) as unknown as Combatant;
  const battle = {
    combatants: [defender, attacker, ...(o.monte ? [monture] : []), ...(o.chef ? [coque] : [])], order: [attacker.id, defender.id], baseOrder: [attacker.id, defender.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    advantagePools: o.pnj ? { groupe: 0, ennemis: o.reserve } : { groupe: o.reserve, ennemis: 0 },
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: [o.pnj ? attacker : defender], pendingCascade: null,
    suspendedCascades: [], pendingLogQueue: [], journal: [], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} },
  } as never);
}

/** Parade au Bouclier, Test opposé GAGNÉ par la défense au jet `roll`, DR opposé 3. */
const defenseGagnee = (roll = 24): AttackResult => ({
  hit: false, attackerRoll: 64, defenderRoll: roll, netSL: 3, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
  parryWeapon: SHIELD,
  defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 50, target: 50, roll, success: true, sl: 2, mods: [], mode: 'parade' },
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 50, target: 50, roll: 64, success: false, sl: -1, mods: [] },
} as unknown as AttackResult);

/** Parade au Bouclier, Test opposé PERDU : l'attaquant touche. */
const defensePerdue = (): AttackResult => ({
  hit: true, attackerRoll: 24, defenderRoll: 64, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, location: 'corps', damage: 6, woundsLost: 2,
  issue: TOUCHE_DE_TEST, parryWeapon: SHIELD,
  defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 50, target: 50, roll: 64, success: false, sl: -1, mods: [], mode: 'parade' },
  attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 50, target: 50, roll: 24, success: true, sl: 2, mods: [] },
} as unknown as AttackResult);

const G = () => banc.getState();
const S: Banc['setState'] = (e) => banc.setState(e);
const reserveDuGroupe = (): number => G().battle!.advantagePools!.groupe!;
const cur = (id: string): Combatant => G().battle!.combatants.find((c) => c.id === id)!;
const draine = (): void => { for (let k = 0; k < 20 && G().pendingCascade; k++) avanceEtapeCascade(G, poseSurDeNonTombe(1), () => 'subir'); };
const coup = (res: AttackResult, reaction: ReactionDeBouclier, suite: Record<string, unknown> = {}) =>
  applyAttackResult(G, S, cur('a1'), cur('d1'), SWORD, res, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, reaction, ...suite } });

describe('Porte-bouclier — réaction à coût d’Avantages (AA 86 l.79)', () => {
  beforeEach(() => { reglerLaPartie('combat-aa-avantage-groupe', true); });

  it('offre la réaction (coût 2) au Bouclier + talent ; ni à l’Épée, ni sans le talent', () => {
    setup({ reserve: 3 });
    expect(shieldReactionCost(cur('d1'), SHIELD)).toBe(2);
    expect(shieldReactionCost(cur('d1'), SWORD)).toBe(0);
    setup({ reserve: 3, talents: [] });
    expect(shieldReactionCost(cur('d1'), SHIELD)).toBe(0);
  });

  it('B1 — défense gagnée : Dégâts du bouclier + DR opposé, par la touche (BF 4 + 2 + DR 3 − BE 4 = 5)', () => {
    setup({ reserve: 3 });
    const avant = reserveDuGroupe();
    coup(defenseGagnee(), 'degats'); draine();
    expect(cur('a1').wounds.current).toBe(15);
    expect(reserveDuGroupe(), '−2 de la réaction ; la défense gagnée n’en rapporte pas (AA 84 l.24)').toBe(avant - 2);
    expect(cur('d1').usedShieldReactionRound).toBe(true);
  });

  it('B2 — dépassement des PB : Blessure critique (LDB 18 l.17)', () => {
    setup({ reserve: 3, pbAttaquant: 2 });
    coup(defenseGagnee(), 'degats'); draine();
    expect(cur('a1').wounds.current).toBe(0);
    expect(cur('a1').criticalWounds ?? 0).toBeGreaterThan(0);
  });

  it('B2 — dépassement d’un PNJ mineur : Mort subite, hors de combat (LDB 18 l.46)', () => {
    setup({ reserve: 3, pbAttaquant: 2, important: false });
    coup(defenseGagnee(), 'degats'); draine();
    expect(isOutOfAction(cur('a1'))).toBe(true);
  });

  it('B3 — défense perdue : aucune frappe, aucun débit (LDB 13 l.123)', () => {
    setup({ reserve: 3 });
    coup(defensePerdue(), 'degats'); draine();
    expect(cur('a1').wounds.current).toBe(20);
    expect(reserveDuGroupe()).toBe(3);
    expect(cur('d1').usedShieldReactionRound).toBeFalsy();
  });

  it('B4 — une fois par Round : la 2ᵉ défense gagnée ne frappe ni ne débite', () => {
    setup({ reserve: 4 });
    coup(defenseGagnee(), 'degats'); draine();
    const pb = cur('a1').wounds.current;
    const pool = reserveDuGroupe();
    expect(pb).toBeLessThan(20);
    coup(defenseGagnee(), 'degats'); draine();
    expect(cur('a1').wounds.current).toBe(pb);
    expect(reserveDuGroupe()).toBe(pool);
  });

  it('B5 — mode Livre de base : réaction absente, aucune frappe', () => {
    retablirLaPartie('combat-aa-avantage-groupe');
    setup({ reserve: 3 });
    expect(shieldReactionCost(cur('d1'), SHIELD)).toBe(0);
    coup(defenseGagnee(), 'degats'); draine();
    expect(cur('a1').wounds.current).toBe(20);
  });

  it('B6 — « Repousser » : débite 2, repousse l’attaquant de 2 m et rompt l’Engagement', () => {
    setup({ reserve: 3 });
    coup(defenseGagnee(), 'repousser'); draine();
    expect(reserveDuGroupe()).toBe(3 - 2);
    expect(cur('a1').pos).toEqual({ x: 3, y: 5 });
    expect(cur('d1').engagedWith).not.toContain('a1');
    expect(cur('a1').engagedWith).not.toContain('d1');
    expect(cur('a1').wounds.current).toBe(20);
  });

  it('B6 — « Repousser » un cavalier : sa monture recule avec lui (LDB 14 l.177 ; #6793)', () => {
    setup({ reserve: 3, monte: true });
    coup(defenseGagnee(), 'repousser'); draine();
    expect([cur('a1').pos, cur('m1').pos]).toEqual([{ x: 3, y: 5 }, { x: 3, y: 5 }]);
  });

  it('B6 — « Repousser » un chef de bélier : il recule de sa propre case, pas de la coque qu’il sert (#210 ; #6793)', () => {
    setup({ reserve: 3, chef: true });
    coup(defenseGagnee(), 'repousser'); draine();
    expect([cur('a1').pos, cur('coque').pos]).toEqual([{ x: 3, y: 5 }, { x: 12, y: 2 }]);
  });

  it('B6 — réserve insuffisante : réaction inerte', () => {
    setup({ reserve: 0 });
    coup(defenseGagnee(), 'repousser'); draine();
    expect(cur('d1').usedShieldReactionRound).toBeFalsy();
    expect(cur('a1').pos).toEqual({ x: 4, y: 5 });
  });

  it('B7 — une sauvegarde suspend la frappe, puis la reprise la termine et rend l’Action', () => {
    setup({ reserve: 3, traitsAttaquant: [{ id: 'demoniaque', value: 9 }] });
    coup(defenseGagnee(), 'degats', { restitution: { prevActed: false } });
    expect(G().pendingCascade, 'la sauvegarde de l’attaquant tient la main').not.toBeNull();
    expect(G().battle!.acted, 'la suite du coup attend la reprise').toBe(true);
    draine();
    expect(cur('a1').wounds.current).toBeLessThan(20);
    expect(G().battle!.acted, 'la suite du coup a rendu l’Action').toBe(false);
  });

  it('B8 — PNJ Porte-bouclier, défense gagnée : l’IA déclare les Dégâts, la frappe part (AA 86 l.79)', () => {
    setup({ reserve: 3, pnj: true });
    applyAttackResult(G, S, cur('a1'), cur('d1'), SWORD, defenseGagnee(), { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); draine();
    expect(cur('a1').wounds.current).toBe(15);
    expect(cur('d1').usedShieldReactionRound).toBe(true);
  });

  it('B9 — Renversement : l’Avantage pris ne paie pas les Dégâts du bouclier, la prise les exclut (AA 86 l.93)', () => {
    for (const pnj of [false, true]) {
      setup({ reserve: 1, pnj, talents: ['porte-bouclier', 'renversement'].map((talentId) => ({ talentId, times: 1 })) });
      const [siens, adverses] = pnj ? ['ennemis', 'groupe'] as const : ['groupe', 'ennemis'] as const;
      G().battle!.advantagePools![adverses] = 3;
      if (pnj) applyAttackResult(G, S, cur('a1'), cur('d1'), SWORD, defenseGagnee(), { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
      else coup(defenseGagnee(), 'degats');
      draine();
      expect([cur('a1').wounds.current, G().battle!.advantagePools![adverses]]).toEqual([20, 2]);
      if (!pnj) expect(G().battle!.advantagePools![siens]).toBe(2);
    }
  });

  it('B8 — héros surfacé, réaction non déclarée : aucune frappe', () => {
    setup({ reserve: 3 });
    applyAttackResult(G, S, cur('a1'), cur('d1'), SWORD, defenseGagnee(), { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); draine();
    expect(cur('a1').wounds.current).toBe(20);
  });
});
