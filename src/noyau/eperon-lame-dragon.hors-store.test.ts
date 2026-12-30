import { expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc } from './banc.testkit';

const COQUE = 900;
const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const coque = (id: string, vehicule: string, x: number): Combatant => combattantDeTest({
  id, label: id, camp: 'neutre', bodyShape: 'vehicule', creatureId: vehicule, characteristics: CHARS, wounds: blessuresDeBase(COQUE), pos: { x, y: 2 },
});

/** Ce que perdent un navire-dragon et le `vise` qu'il percute de plein fouet, son éperon à `ram` au catalogue. */
function percuter(vise: string, ram?: { ic: number; ap: number }) {
  const banc = ouvrirLeBanc();
  const cat = banc.getState().catalogue;
  banc.recomposer(catalogueDeTest({
    ...livreDe(cat), regles: cat.composition.regles,
    'naval-traits.json': cat['naval-traits.json'].map((t) => (t.id === 'eperon-lame-dragon' && ram ? { ...t, ram } : t)),
  }));
  const [dragon, cible] = [coque('dragon', 'navire-dragon', 2), coque('cible', vise, 10)];
  banc.setState({
    battle: { combatants: [dragon, cible], order: ['dragon', 'cible'], turn: 0, round: 1, acted: false, log: [] } as never,
    party: [], scene: null as never, travelPlan: null, facing: { dragon: 'E', cible: 'O' }, vessel: null, journal: [],
  });
  banc.getState().avancerLeNavire('dragon', 20);
  return { dragon: COQUE - dragon.wounds.current, cible: COQUE - cible.wounds.current };
}

it('l’éperon à lame-dragon ajoute 20 à l’Indice de Collision de plein fouet et couvre la proue de 15 PA (HEPG 11 l.62)', () => {
  const sans = percuter('cogue', { ic: 0, ap: 0 });
  const avec = percuter('cogue');
  expect(sans.cible).toBeGreaterThan(0);
  expect(avec.cible - sans.cible).toBe(20);
  expect(sans.dragon - avec.dragon).toBe(Math.min(15, sans.dragon));
});
