import { beforeEach, describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { toucheAuJetPose, type JetDePiece } from '../engine/combat';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { evaluateMissile } from '../engine/magic';
import type { SpellData } from '../data';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { victimeEnVue } from './combat/resolution';
import { applyCast } from './combat/resolutionDuSort';
import type { BattleState } from './etat';
import { PASSE } from './laissezPasser.testkit';
import type { CombattantDeRencontreOuTrajet } from './monde/coqueDeCampagne';
import { emptyScene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';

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

function poser(marins: Combatant[], vehicule = 'cogue'): { att: Combatant; nav: CombattantDeRencontreOuTrajet } {
  const att = mk('att', { camp: 'ennemis', pos: { x: 5, y: 5 } });
  const nav: CombattantDeRencontreOuTrajet = spawnEnemy({ vehicule }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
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

describe('Bateau non ponté : la Cargaison tient lieu d’un marin (MDG 68 l.20 ; MSRC 29 l.27)', () => {
  const MARINS = ['m1', 'm2'];
  /** Ceux que peut frapper un tir à l’Équipage de `vehicule`, son navire de campagne portant `cargo`. */
  function parmi(vehicule: string, cargo: object[], marins = MARINS) {
    const { att, nav } = poser(marins.map((id) => mk(id)), vehicule);
    nav.navireDeCampagneUid = 'navire-de-test';
    banc.setState({ vessel: { uid: 'navire-de-test', vehicleId: vehicule, cargo } } as never);
    const res = toucheAuJetPose(att, nav, canon, jet(EQUIPAGE), 2, { deFace: false });
    const vue = (victimeId?: string) => victimeEnVue(banc.getState(), att, nav, canon, {}, res, victimeId);
    const tirage = vue();
    return { att, nav, vue, noms: tirage.eligibles ? tirage.eligibles.map((c) => c.id) : [tirage.victime.id] };
  }
  const LOT = { uid: 'lot-1', cargoId: 'bois', enc: 10 };

  it('une cargaison à bord, elle a une chance sur deux au dé qui désigne le marin', () => {
    expect(parmi('barque-fluviale', [LOT]).noms).toEqual(['m1', 'm2', 'nav', 'nav']);
    expect(parmi('barque-fluviale', [LOT], ['m1']).noms).toEqual(['m1', 'nav']);
  });
  it('sans cargaison, sans marin exposé ou sur un bateau ponté, rien ne change', () => {
    expect(parmi('barque-fluviale', []).noms).toEqual(MARINS);
    expect(parmi('barque-fluviale', [LOT], []).noms).toEqual(['nav']);
    expect(parmi('barge-fluviale', [LOT]).noms).toEqual(MARINS);
  });
  it('désignée, la coque encaisse le coup à sa Cargaison', () => {
    const { victime, lance } = parmi('barque-fluviale', [LOT]).vue('nav') as { victime: Combatant; lance: { emplacement?: object } };
    expect([victime.id, lance.emplacement]).toEqual(['nav', { id: 'cargaison' }]);
  });
  it.each([[1, ['m1']], [2, ['nav']]])('le dé à %i, le tir de bordée touche %j', (face, touches) => {
    const { nav } = parmi('barque-fluviale', [LOT], ['m1']);
    const avant = [nav.id, 'm1'].map(pb);
    const { sl, success } = jet(EQUIPAGE);
    jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'nav', actedAvant: false, tirs: [{ tireurId: 'att', weapon: canon, issue: { sl, success }, de: EQUIPAGE }] });
    const pc = banc.getState().pendingCascade;
    expect(pc?.participants[pc.cursor].label).toMatch(/1 : m1, 2 : cargaison/);
    draineCascade(banc.getState, 50, (e) => (e.kind === 'victimeDuTir' ? face : undefined));
    expect([nav.id, 'm1'].filter((id, i) => pb(id) < avant[i])).toEqual(touches);
  });
});

describe('Projectile magique à l’Équipage d’un navire (MDG 68 l.20)', () => {
  const dard = (damage = 60, effects?: object): SpellData => ({
    id: 'dard', label: 'Dard', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: { kind: 'distance', value: 100, unite: 'm' }, target: { kind: 'count', n: 1 },
    duration: null, desc: '', source: { book: 'LDB', page: 0 }, missile: true, damage, ...(effects ? { effects } : {}),
  } as unknown as SpellData);
  const EMIS = sortDeTest('dard-emis', {
    cn: 2, range: { kind: 'distance', value: 100, unite: 'm' }, target: { kind: 'count', n: 1 },
    effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 60, ignoreTB: false, ignoreAP: false, projectile: true }] } },
  } as Partial<SpellData>) as SpellData;
  poserLesSorts(EMIS);
  const REBOND = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'chain', when: { kind: 'always' }, maxBounces: 2, hopM: 20 }] } };
  /** Le Projectile `sort` lancé sur la coque au d100 `roll`, le dé de la victime sur la face `face` ; rend les étapes et les Blessures perdues. */
  function lancer(marins: Combatant[], roll: number, face = 1, sort = dard()) {
    const { att, nav } = poser(marins);
    const avant = [nav, ...marins].map((c) => c.wounds.current);
    const jeu = banc.getState();
    const mres = evaluateMissile(att, nav, sort, { cast: true, roll, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }, undefined, 0, jeu.catalogue);
    applyCast(banc.getState, banc.setState, PASSE, att, [nav], sort, mres, !!sort.missile, undefined, undefined);
    const etapes = draineCascade(banc.getState, 50, (e) => (e.kind === 'victimeDuTir' ? face : undefined));
    return { etapes: etapes.filter((k) => k === 'victimeDuTir'), touches: [nav, ...marins].filter((c, i) => pb(c.id) < avant[i]).map((c) => c.id) };
  }

  it('frappe le marin exposé, la coque n’a rien', () => expect(lancer([mk('m1')], EQUIPAGE)).toEqual({ etapes: [], touches: ['m1'] }));
  it('le dé du tir désigne le marin parmi plusieurs exposés', () => {
    expect(lancer([mk('m1'), mk('m2')], EQUIPAGE, 2)).toEqual({ etapes: ['victimeDuTir'], touches: ['m2'] });
    expect(lancer([mk('m1'), mk('m2')], EQUIPAGE, 1)).toEqual({ etapes: ['victimeDuTir'], touches: ['m1'] });
  });
  it('lu ailleurs, ou sans marin exposé, il touche la coque', () => {
    expect(lancer([mk('m1')], COQUE).touches).toEqual(['nav']);
    expect(lancer([], EQUIPAGE).touches).toEqual(['nav']);
  });
  it('un Projectile émis par l’effet du Sort lit le jet d’Incantation de même', () => {
    expect(lancer([mk('m1'), mk('m2')], EQUIPAGE, 2, EMIS)).toEqual({ etapes: ['victimeDuTir'], touches: ['m2'] });
    expect(lancer([mk('m1')], COQUE, 1, EMIS).touches).toEqual(['nav']);
  });
  it('sur un bateau non ponté chargé, le dé peut désigner sa Cargaison : la coque l’encaisse', () => {
    const { att, nav } = poser([mk('m1')], 'barque-fluviale');
    nav.navireDeCampagneUid = 'navire-de-test';
    banc.setState({ vessel: { uid: 'navire-de-test', vehicleId: 'barque-fluviale', cargo: [{ uid: 'lot-1', cargoId: 'bois', enc: 10 }] } } as never);
    const avant = ['nav', 'm1'].map(pb);
    const mres = evaluateMissile(att, nav, dard(), { cast: true, roll: EQUIPAGE, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }, undefined, 0, banc.getState().catalogue);
    applyCast(banc.getState, banc.setState, PASSE, att, [nav], dard(), mres, true, undefined, undefined);
    draineCascade(banc.getState, 50, (e) => (e.kind === 'victimeDuTir' ? 2 : undefined));
    expect(['nav', 'm1'].filter((id, i) => pb(id) < avant[i])).toEqual(['nav']);
  });
  it('les rebonds partent du marin frappé et ne reviennent pas à lui', () => {
    const marins = [mk('m1'), mk('m2', { pos: { x: 12, y: 5 } }), mk('m3', { pos: { x: 17, y: 5 } })];
    expect(lancer(marins, EQUIPAGE, 1, dard(10, REBOND))).toEqual({ etapes: ['victimeDuTir'], touches: ['m1', 'm2', 'm3'] });
  });
});
