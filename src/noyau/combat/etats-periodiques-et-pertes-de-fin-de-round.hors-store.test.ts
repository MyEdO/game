/**
 * Les effets d'État de fin de Round : la période comptée depuis la pose (`tousLes`), et, entre Conditions, la seule plus forte
 * perte de Blessures ; la portée d'attaque qu'un État interdit, refusée à la porte du tir.
 * CRB 042 l.11, l.13, l.61, l.73 ; LDB 16 l.13
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { poserLEtat } from '../../engine/conditions';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../../engine/types';
import { fireConditionEffects } from '../triggeredEffects';
import { makeRNG } from '../../engine/dice';
import { firedAttackBlock } from '../combatFlow';
import { nomDe } from '../../engine/nom';
import { dataLabel } from '../../data/schemas/dataLabel';

const perte = (n: number, champs: object = {}) => ({
  trigger: 'onRoundEnd', on: 'soi', ...champs,
  flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: n, ignoreTB: true, ignoreAP: true }] } },
});
const etat = (id: string, champs: object, coeur: Coeur = '5e') => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', source: sourceDuCoeur(coeur), ...champs });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function porteur(cat: Catalogue, ...etats: string[]): Combatant {
  banc.recomposer(cat);
  const c = combattantDeTest({ id: 'porteur', kind: 'heros', wounds: blessuresDeBase(30) });
  for (const id of etats) poserLEtat(c, id, 1, cat, { auteur: null });
  return c;
}

describe('un effet de fin de Round tous les 6 Rounds', () => {
  const cat = catalogueAvec({ 'etats.json': [etat('sourd', { effects: [perte(1, { tousLes: 6 })] })] } as never, { regles: {}, coeur: '5e' });
  it('joue aux Rounds 6 et 12 après la pose, et à eux seuls', () => {
    const c = porteur(cat, 'sourd');
    banc.setState({ party: [c], battle: null });
    const perdues: number[] = [];
    for (let round = 1; round <= 12; round++) {
      banc.getState().avancerLeTemps(1);
      perdues.push(30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current);
    }
    expect(perdues).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2]);
  });
});

describe.each([
  ['5e', true, 3],
  ['4e', false, 5],
] as const)('deux pertes de fin de Round, 2 et 3, au cœur %s', (coeur: Coeur, condition: boolean, attendu: number) => {
  const marque = condition ? { condition: true } : {};
  const cat = catalogueAvec({ 'etats.json': [
    etat('brulant', { ...marque, effects: [perte(2)] }, coeur),
    etat('saignant', { ...marque, effects: [perte(3)] }, coeur),
  ] } as never, { regles: {}, coeur });
  it(`en combat, le porteur perd ${attendu} Blessures`, () => {
    const c = porteur(cat, 'brulant', 'saignant');
    fireConditionEffects(banc.getState, c, 'onRoundEnd', { rng: makeRNG(1), set: banc.setState });
    expect(30 - c.wounds.current).toBe(attendu);
  });
  it(`hors combat, le porteur perd ${attendu} Blessures par Round`, () => {
    const c = porteur(cat, 'brulant', 'saignant');
    banc.setState({ party: [c], battle: null });
    banc.getState().avancerLeTemps(1);
    expect(30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current).toBe(attendu);
  });
});

describe('une attaque d’une portée qu’un État interdit', () => {
  const cat = catalogueAvec({ 'etats.json': [
    etat('aveugle-melee', { gating: { interdit: ['melee'] } }),
    etat('aveugle-tir', { gating: { interdit: ['distance'] } }),
  ] } as never, { regles: {}, coeur: '5e' });
  const epee = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
  it('est refusée à la porte du tir, et seulement à sa portée', () => {
    const frappe = (id: string) => {
      const c = porteur(cat, id);
      c.weapons = [epee];
      return firedAttackBlock(banc.getState, c, combattantDeTest({ id: 'cible' }), 'epee');
    };
    expect(frappe('aveugle-melee')).toEqual({ motif: 'refusAttaqueInterdite', qui: nomDe(porteur(cat)), arme: dataLabel(epee.label) });
    expect(frappe('aveugle-tir')).toBeNull();
  });
});
