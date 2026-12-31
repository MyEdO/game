import { beforeEach, describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { toucheAuJetPose, type JetDePiece } from '../engine/combat';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { victimeEnVue } from './combat/resolution';
import type { BattleState } from './etat';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';

/** Un coup ordinaire sur un navire : le même d100, inversé, dit s'il frappe un marin exposé ou la coque. MDG 68 l.7-20, l.47 ;
 *  MSRC 29 l.7-27 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, p: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, name: id, label: id, camp: 'groupe', characteristics: { ...CHARS }, wounds: blessuresDeBase(30), advantage: elanFixe(0),
  conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: [], pos: { x: 9, y: 5 }, size: 'moyenne', weapons: [], items: [],
  fate: 0, activeEffects: [], liveTraits: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...p,
} as unknown as Combatant);
const canon = { uid: 'canon', label: 'Canon', type: 'distance', subType: 'artillerie', damage: { plusBF: false, flat: 30 }, qualities: [] } as unknown as Weapon;
/** Une arme portée, qui n'entame pas la coque. MDG 68 l.41 */
const mousquet = { uid: 'mousquet', label: 'Mousquet', type: 'distance', damage: { plusBF: false, flat: 30 }, qualities: [] } as unknown as Weapon;
const hache = { ...canon, uid: 'hache', label: 'Hache', type: 'melee' } as Weapon;
const jet = (roll: number): JetDePiece => ({ piece: true, label: 'Tir', base: 0, modifier: 0, target: 0, roll, success: verdictFixe(true), sl: drFixe(2) });
/** 20 inversé : 02, l'Équipage d'une cogue ; 14 inversé : 41, sa coque ; 72 inversé : 27, sa coque en mer, l'Équipage d'un bateau fluvial. */
const [EQUIPAGE, COQUE, FLUVIAL] = [20, 14, 72];

function poser(marins: Combatant[], vehicule = 'cogue'): { att: Combatant; nav: Combatant } {
  const att = mk('att', { camp: 'ennemis', pos: { x: 5, y: 5 } });
  const nav = spawnEnemy({ vehicule }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
  nav.crewIds = marins.map((m) => m.id);
  const combatants = [att, nav, ...marins];
  banc.setState({
    battle: {
      combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState,
    mode: 'battle', scene: emptyScene('scene-test', 20, 20), party: marins, facing: {}, vessel: null, journal: [], pendingCascade: null, suspendedCascades: [],
  } as never);
  seedBattleRng(7);
  return { att, nav };
}
const pb = (id: string): number => banc.getState().battle!.combatants.find((c) => c.id === id)!.wounds.current;
/** Un tir de bordée au d100 `roll`, le dé de la victime sur la face `face` ; rend les étapes jouées et les Blessures perdues. */
function tirer(marins: Combatant[], roll: number, face = 1, vehicule?: string, arme = canon) {
  const { nav } = poser(marins, vehicule);
  const avant = [nav, ...marins].map((c) => c.wounds.current);
  const { sl, success } = jet(roll);
  jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'nav', actedAvant: false, tirs: [{ tireurId: 'att', weapon: arme, issue: { sl, success }, de: roll }] });
  const etapes = draineCascade(banc.getState, 50, (e) => (e.kind === 'victimeDuTir' ? face : undefined));
  return { etapes, touches: [nav, ...marins].filter((c, i) => pb(c.id) < avant[i]).map((c) => c.id) };
}
/** Celui qu'une attaque à l'arme `arme`, au d100 `roll`, frappe. */
function frappe(marins: Combatant[], roll: number, arme: Weapon, emplacement?: { id: string }) {
  const { att, nav } = poser(marins);
  const res = { ...toucheAuJetPose(att, nav, arme, jet(roll), 2, { deFace: false }), ...(emplacement ? { emplacement } : {}) } as Parameters<typeof victimeEnVue>[5];
  const vue = victimeEnVue(banc.getState(), att, nav, arme, {}, res);
  return vue.eligibles ? vue.eligibles.map((c) => c.id) : vue.victime.id;
}

describe('Coup ordinaire à l’Équipage d’un navire (MDG 68 l.20 ; MSRC 29 l.27)', () => {
  it('frappe le marin exposé, la coque n’a rien', () => expect(tirer([mk('m1')], EQUIPAGE)).toMatchObject({ touches: ['m1'] }));
  it('une arme portée blesse le marin, jamais la coque (MDG 68 l.41)', () => {
    expect(tirer([mk('m1')], EQUIPAGE, 1, undefined, mousquet).touches).toEqual(['m1']);
    expect(tirer([mk('m1')], COQUE, 1, undefined, mousquet).touches).toEqual([]);
  });
  it('un dé désigne le marin parmi plusieurs exposés', () =>
    expect(tirer([mk('m1'), mk('m2')], EQUIPAGE, 2)).toEqual({ etapes: ['victimeDuTir'], touches: ['m2'] }));
  it('aucun marin exposé : la coque l’encaisse', () => {
    expect(tirer([], EQUIPAGE).touches).toEqual(['nav']);
    expect(tirer([mk('m1', { wounds: blessuresDeBase(30, 0) })], EQUIPAGE).touches).toEqual(['nav']);
  });
  it('lu ailleurs, il touche la coque', () => expect(tirer([mk('m1')], COQUE).touches).toEqual(['nav']));
  it('la table du navire fait foi : le même dé touche la coque en mer, l’équipage sur le fleuve', () => {
    expect(tirer([mk('m1')], FLUVIAL).touches).toEqual(['nav']);
    expect(tirer([mk('m1')], FLUVIAL, 1, 'barge-fluviale').touches).toEqual(['m1']);
  });
  it('le tir piloté suit la même lecture ; visé à la coque, il l’atteint', () => {
    expect(frappe([mk('m1'), mk('m2')], EQUIPAGE, canon)).toEqual(['m1', 'm2']);
    expect(frappe([mk('m1')], EQUIPAGE, canon, { id: 'coque' })).toBe('nav');
  });
  it('au corps à corps, le navire est touché ailleurs, jamais à l’Équipage (MDG 68 l.47)', () => expect(frappe([mk('m1')], EQUIPAGE, hache)).toBe('nav'));
});
