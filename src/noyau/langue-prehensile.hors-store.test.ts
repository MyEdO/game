/**
 * La Langue préhensile : sa Portée et sa Ligne de Vue, la proie entraînée (Engagée au 5e), puis les suites de la touche :
 * laisser partir la cible, l'Attaque gratuite de l'arme du Trait Arme sur la cible encore Empêtrée, ou la garder enroulée
 * en Empoignade ; la créature choisit, l'IA frappe si elle le peut.
 * LDB 85 l.213 ; LDB 85 l.33 ; LDB 16 l.66 ; CRB 115 l.328
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { seedBattleRng } from './battleRng';
import { tablesPosees } from './tablesPosees';
import { draineCascade } from './cascade.testkit';
import { areGrappling } from '../engine/grapple';
import { armesDuProfil } from '../engine/creatureEquip';
import { poserLEtat } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { isEngagedWith } from '../engine/engagement';
import { creatureAttacks } from '../engine/creatureAttacks';
import { availableAttacks } from './effetsDeManoeuvre';
import { refusDeCibleDeManoeuvre, resolveManeuver } from './combatManeuvers';
import { refusDAttaque } from './targetingModes';
import { distanceDeContact } from './monde/footprint';
import type { Combatant } from '../engine/types';
import type { ManeuverDef } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const LANGUE: ManeuverDef = {
  id: 'langue-de-test', type: 'maneuvers', label: 'Langue de test', kind: 'langue', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-tir',
  defense: 'esquive', ciblage: 'distance', entraine: 'proie', source: SOURCE, rendu: null,
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, escapeStrength: { charOf: 'force' } }] } } }],
} as unknown as ManeuverDef;
const ARME = 'arme-de-test';
const TRAIT_ARME = { id: ARME, type: 'traits', label: 'Arme de test', desc: 'Texte.', source: SOURCE, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', specsOpen: true, attaque: true };
const MORT = { id: 'mort-de-test', type: 'traits', label: 'Mort de test', desc: 'Texte.', source: SOURCE, capabilities: { undead: true } };
const TRAIT_LANGUE = { id: 'trait-langue-de-test', type: 'traits', label: 'Langue de test', desc: 'Texte.', source: SOURCE, indice: { label: 'Indice' }, range: true, grantsManeuvers: [{ id: LANGUE.id }], attaque: true };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'traits.json': [TRAIT_ARME, TRAIT_LANGUE, MORT] as never, 'maneuvers.json': [LANGUE] as never }) }); });

const CARS = { 'capacite-de-combat': 95, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const combattant = (id: string, camp: 'groupe' | 'ennemis', x: number, over: Partial<Combatant> = {}): Combatant =>
  blessuresSurLeProfil({
    id, label: id, camp, pos: { x, y: 5 }, size: 'moyenne', characteristics: CARS, wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], traits: [], fortune: 0, resilience: 0, movement: 4, ...over,
  }) as Combatant;

/** Pose `porteur` et `cible` en bataille sur une scène vide. */
function poser(porteur: Combatant, cible: Combatant): void {
  const order = [porteur.id, cible.id];
  seedBattleRng(1);
  banc.setState({
    mode: 'battle', party: [porteur, cible].filter((c) => c.camp === 'groupe'), scene: emptyScene('langue', 20, 10), pendingCascade: null,
    battle: { combatants: [porteur, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], zones: [], over: null } as never,
  });
}

/** `porteur` vient de toucher `cible` de sa Langue `def` : le pion Empêtré est posé, la suite se joue. */
function toucher(porteur: Combatant, cible: Combatant, avecArme: boolean, def: ManeuverDef = LANGUE): void {
  if (avecArme) {
    porteur.traits = [{ id: ARME, value: 5 }];
    porteur.weapons = armesDuProfil(porteur.traits, undefined, banc.getState().catalogue);
  }
  poser(porteur, cible);
  poserLEtat(vif(cible.id), 'empetre', 1, banc.getState().catalogue);
  tablesPosees().apresToucheDeManoeuvre(banc.getState, banc.setState, vif(porteur.id), def, vif(cible.id), 0);
}

/** Ce qui écarte `cible` de la Langue `def` de `porteur`. */
const refus = (porteur: string, cible: string, def: ManeuverDef) =>
  refusDeCibleDeManoeuvre(banc.getState().scene, banc.getState().battle!, voileDuLieu(banc.getState(), vif(porteur)), banc.getState().possessions, vif(porteur), def, vif(cible), banc.getState().catalogue);

const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const empetre = (id: string) => vif(id).conditions.find((c) => c.id === 'empetre')?.value ?? 0;
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'suiteDeLaLangue');

describe('Langue préhensile : la suite que la créature choisit après la touche (LDB 85 l.213 ; CRB 115 l.328)', () => {
  it('le héros porteur choisit : frapper (au contact, Trait Arme), garder, laisser partir ; frapper par défaut', () => {
    toucher(combattant('h', 'groupe', 4), combattant('e', 'ennemis', 5), true);
    expect([etape()?.options?.map((o) => o.key), etape()?.defaultChoice]).toEqual([['frapper', 'garder', 'relacher'], 'frapper']);
  });

  it('sans Trait Arme, ou hors de portée de corps à corps, la frappe n’est pas offerte', () => {
    toucher(combattant('h', 'groupe', 4), combattant('e', 'ennemis', 5), false);
    expect(etape()?.options?.map((o) => o.key)).toEqual(['garder', 'relacher']);
    toucher(combattant('h', 'groupe', 1), combattant('e', 'ennemis', 9), true);
    expect(etape()?.options?.map((o) => o.key)).toEqual(['garder', 'relacher']);
  });

  it('garder : la cible reste Empêtrée et l’Empoignade est posée', () => {
    toucher(combattant('h', 'groupe', 4), combattant('e', 'ennemis', 5), false);
    draineCascade(banc.getState, 5, undefined, () => 'garder');
    expect([empetre('e'), areGrappling(vif('h'), vif('e'))]).toEqual([1, true]);
  });

  it('laisser partir : le pion Empêtré de la langue est retiré, sans Empoignade', () => {
    toucher(combattant('h', 'groupe', 4), combattant('e', 'ennemis', 5), false);
    draineCascade(banc.getState, 5, undefined, () => 'relacher');
    expect([empetre('e'), areGrappling(vif('h'), vif('e'))]).toEqual([0, false]);
  });

  it('l’IA sans Trait Arme garde la cible', () => {
    toucher(combattant('e', 'ennemis', 4), combattant('h', 'groupe', 5), false);
    expect([etape(), empetre('h'), areGrappling(vif('e'), vif('h'))]).toEqual([undefined, 1, true]);
  });

  it.each([[['nain'], [30, 1, true]], [['humain'], [expect.any(Number), 0, false]]])('l’IA prêtre de Sigmar, devant %j : elle garde la cible que son dieu protège, sans la frapper (LDB 40 l.25-31)', (groups, attendu) => {
    const cible = combattant('h', 'groupe', 5, { groups } as never);
    projeterLesEtats(cible, [{ id: 'surpris', value: 1 }]);
    toucher(combattant('e', 'ennemis', 4, { talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }] as never }), cible, true);
    draineCascade(banc.getState);
    expect([vif('h').wounds.current, empetre('h'), areGrappling(vif('e'), vif('h'))]).toEqual(attendu);
  });

  it('l’IA au contact frappe de son Arme la cible encore Empêtrée, puis la langue la relâche', () => {
    const cible = combattant('h', 'groupe', 5);
    projeterLesEtats(cible, [{ id: 'surpris', value: 1 }]);
    toucher(combattant('e', 'ennemis', 4), cible, true);
    draineCascade(banc.getState);
    expect([vif('h').wounds.current < 30, empetre('h'), areGrappling(vif('e'), vif('h'))]).toEqual([true, 0, false]);
  });
});

describe('Langue préhensile : Portée, Ligne de Vue et proie entraînée (LDB 85 l.213 ; CRB 115 l.328)', () => {
  const contact = () => distanceDeContact(banc.getState().scene, vif('e'), vif('h'), banc.getState().catalogue);
  const MESUREE = { ...LANGUE, range: { plus: 3, parTaille: { enorme: 12 } } } as ManeuverDef;

  it('la Portée se mesure depuis le porteur, l’ajout pris à sa Taille', () => {
    poser(combattant('e', 'ennemis', 1), combattant('h', 'groupe', 2));
    expect(refus('e', 'h', MESUREE)).toBeNull();
    poser(combattant('e', 'ennemis', 1), combattant('h', 'groupe', 3));
    expect(refus('e', 'h', MESUREE)).toBe('range');
    poser(combattant('e', 'ennemis', 1, { size: 'enorme' }), combattant('h', 'groupe', 7));
    expect(refus('e', 'h', MESUREE)).toBeNull();
  });

  it('la fumée qui coupe la Ligne de Vue écarte la cible', () => {
    poser(combattant('e', 'ennemis', 1), combattant('h', 'groupe', 5));
    banc.setState({ battle: { ...banc.getState().battle!, zones: [{ label: 'Fumée', tiles: [{ x: 3, y: 4 }, { x: 3, y: 5 }, { x: 3, y: 6 }], duration: { scale: 'rounds', left: 2 }, blocksLoS: true }] } as never });
    expect(refus('e', 'h', LANGUE)).toBe('los');
  });

  it('le geste du joueur sur une cible hors de Portée est refusé', () => {
    poser(combattant('h', 'groupe', 1, { traits: [{ id: TRAIT_LANGUE.id, value: 3, range: 3 }], advantage: elanFixe(1) }), combattant('e', 'ennemis', 3));
    const offre = availableAttacks(banc.getState().scene, vif('h'), banc.getState().battle!, banc.getState().catalogue).find((o) => o.def?.id === LANGUE.id);
    expect(refusDAttaque(banc.getState, vif('h'), vif('e'), offre!, null, { approche: false })?.reason).toBe('range');
  });

  it('la Portée entre parenthèses de l’instance remplace la mesure de la manœuvre', () => {
    const [attaque] = creatureAttacks([{ id: TRAIT_LANGUE.id, value: 3, range: 12 }], banc.getState().catalogue);
    expect(attaque?.def.range).toEqual({ plus: 12 });
  });

  it('la proie plus petite est entraînée au contact ; Engagée sous `proieEngagee` seulement', () => {
    toucher(combattant('e', 'ennemis', 1, { size: 'grande' }), combattant('h', 'groupe', 6), false);
    expect([contact(), isEngagedWith(vif('e'), vif('h'))]).toEqual([1, false]);
    toucher(combattant('e', 'ennemis', 1, { size: 'grande' }), combattant('h', 'groupe', 6), false, { ...LANGUE, entraine: 'proieEngagee' } as ManeuverDef);
    expect([contact(), isEngagedWith(vif('e'), vif('h'))]).toEqual([1, true]);
  });
});

describe('Cibles d’une manœuvre : vivantes seulement, rayon mesuré sur une caractéristique (LDB 85 l.170 ; CRB 115 l.118 ; CRB 115 l.198)', () => {
  const HURLEMENT = {
    ...LANGUE, id: 'hurlement-de-test', kind: 'hurlement', ciblage: 'toutAutour', range: { charOf: 'initiative' }, cibleVivante: true, stat: undefined, defense: undefined, entraine: undefined,
    effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'assourdi' } }] } } }],
  } as unknown as ManeuverDef;
  const assourdi = (id: string) => vif(id).conditions.some((c) => c.id === 'assourdi');

  it('une manœuvre qui ne vise que des vivantes écarte le Mort-vivant', () => {
    poser(combattant('e', 'ennemis', 1), combattant('h', 'groupe', 2, { traits: [{ id: MORT.id }] }));
    expect([refus('e', 'h', { ...LANGUE, cibleVivante: true } as ManeuverDef), refus('e', 'h', LANGUE)]).toEqual(['interdite', null]);
  });

  it('le rayon est la valeur de la caractéristique du porteur, en mètres ; le Mort-vivant n’est pas touché', () => {
    const porteur = combattant('e', 'ennemis', 1, { characteristics: { ...CARS, initiative: 10 } });
    const dedans = combattant('h', 'groupe', 6), dehors = combattant('l', 'groupe', 9), mort = combattant('m', 'groupe', 3, { traits: [{ id: MORT.id }] });
    const order = [porteur.id, dedans.id, dehors.id, mort.id];
    banc.setState({
      mode: 'battle', party: [dedans, dehors, mort], scene: emptyScene('hurlement', 20, 10), pendingCascade: null,
      battle: { combatants: [porteur, dedans, dehors, mort], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], zones: [], over: null } as never,
    });
    resolveManeuver(banc.getState, banc.setState, PASSE, vif('e'), HURLEMENT, 0, null, 0);
    expect([assourdi('h'), assourdi('l'), assourdi('m')]).toEqual([true, false, false]);
  });
});
