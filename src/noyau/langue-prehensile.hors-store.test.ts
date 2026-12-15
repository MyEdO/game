/**
 * Les suites d'une touche de la Langue préhensile : laisser partir la cible, l'Attaque gratuite de l'arme du Trait Arme
 * sur la cible encore Empêtrée, ou la garder enroulée en Empoignade ; la créature choisit, l'IA frappe si elle le peut.
 * LDB 85 l.213 ; LDB 85 l.33 ; LDB 16 l.66 ; CRB 115 l.328
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { emptyScene } from './monde/scene';
import { seedBattleRng } from './battleRng';
import { tablesPosees } from './tablesPosees';
import { draineCascade } from './cascade.testkit';
import { areGrappling } from '../engine/grapple';
import { armesDuProfil } from '../engine/creatureEquip';
import { poserLEtat, projeterLesEtats } from '../engine/conditions';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { Combatant } from '../engine/types';
import type { ManeuverDef } from '../data';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const LANGUE: ManeuverDef = {
  id: 'langue-de-test', type: 'maneuvers', label: 'Langue de test', kind: 'langue', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-tir',
  defense: 'esquive', ciblage: 'distance', source: SOURCE, rendu: null,
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, escapeStrength: { charOf: 'force' } }] } } }],
} as unknown as ManeuverDef;
const ARME = 'arme-de-test';
const TRAIT_ARME = { id: ARME, type: 'traits', label: 'Arme de test', desc: 'Texte.', source: SOURCE, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', specsOpen: true, attaque: true };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'traits.json': [TRAIT_ARME] as never }) }); });

const CARS = { 'capacite-de-combat': 95, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const combattant = (id: string, kind: 'heros' | 'ennemi', x: number, over: Partial<Combatant> = {}): Combatant =>
  blessuresSurLeProfil({
    id, label: id, kind, pos: { x, y: 5 }, size: 'moyenne', characteristics: CARS, wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], traits: [], fortune: 0, resilience: 0, movement: 4, ...over,
  }) as Combatant;

/** `porteur` vient de toucher `cible` de sa Langue : le pion Empêtré est posé, la suite se joue. */
function toucher(porteur: Combatant, cible: Combatant, avecArme: boolean): void {
  if (avecArme) {
    porteur.traits = [{ id: ARME, value: 5 }];
    porteur.weapons = armesDuProfil(porteur.traits, banc.getState().catalogue);
  }
  const order = [porteur.id, cible.id];
  seedBattleRng(1);
  banc.setState({
    mode: 'battle', party: [porteur, cible].filter((c) => c.kind === 'heros'), scene: emptyScene('langue', 20, 10), pendingCascade: null,
    battle: { combatants: [porteur, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], zones: [], over: null } as never,
  });
  poserLEtat(vif(cible.id), 'empetre', 1, banc.getState().catalogue);
  tablesPosees().apresToucheDeManoeuvre(banc.getState, banc.setState, vif(porteur.id), LANGUE, vif(cible.id), 0);
}

const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const empetre = (id: string) => vif(id).conditions.find((c) => c.id === 'empetre')?.value ?? 0;
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'suiteDeLaLangue');

describe('Langue préhensile : la suite que la créature choisit après la touche (LDB 85 l.213 ; CRB 115 l.328)', () => {
  it('le héros porteur choisit : frapper (au contact, Trait Arme), garder, laisser partir ; frapper par défaut', () => {
    toucher(combattant('h', 'heros', 4), combattant('e', 'ennemi', 5), true);
    expect([etape()?.options?.map((o) => o.key), etape()?.defaultChoice]).toEqual([['frapper', 'garder', 'relacher'], 'frapper']);
  });

  it('sans Trait Arme, ou hors de portée de corps à corps, la frappe n’est pas offerte', () => {
    toucher(combattant('h', 'heros', 4), combattant('e', 'ennemi', 5), false);
    expect(etape()?.options?.map((o) => o.key)).toEqual(['garder', 'relacher']);
    toucher(combattant('h', 'heros', 1), combattant('e', 'ennemi', 9), true);
    expect(etape()?.options?.map((o) => o.key)).toEqual(['garder', 'relacher']);
  });

  it('garder : la cible reste Empêtrée et l’Empoignade est posée', () => {
    toucher(combattant('h', 'heros', 4), combattant('e', 'ennemi', 5), false);
    draineCascade(banc.getState, 5, undefined, () => 'garder');
    expect([empetre('e'), areGrappling(vif('h'), vif('e'))]).toEqual([1, true]);
  });

  it('laisser partir : le pion Empêtré de la langue est retiré, sans Empoignade', () => {
    toucher(combattant('h', 'heros', 4), combattant('e', 'ennemi', 5), false);
    draineCascade(banc.getState, 5, undefined, () => 'relacher');
    expect([empetre('e'), areGrappling(vif('h'), vif('e'))]).toEqual([0, false]);
  });

  it('l’IA sans Trait Arme garde la cible', () => {
    toucher(combattant('e', 'ennemi', 4), combattant('h', 'heros', 5), false);
    expect([etape(), empetre('h'), areGrappling(vif('e'), vif('h'))]).toEqual([undefined, 1, true]);
  });

  it('l’IA au contact frappe de son Arme la cible encore Empêtrée, puis la langue la relâche', () => {
    const cible = combattant('h', 'heros', 5);
    projeterLesEtats(cible, [{ id: 'surpris', value: 1 }]);
    toucher(combattant('e', 'ennemi', 4), cible, true);
    draineCascade(banc.getState);
    expect([vif('h').wounds.current < 30, empetre('h'), areGrappling(vif('e'), vif('h'))]).toEqual([true, 0, false]);
  });
});
