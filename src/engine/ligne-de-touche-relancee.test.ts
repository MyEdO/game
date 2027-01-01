import { hitLocationByShape } from './localisationDuCoup';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { resolveMelee, coupAuJet } from './toucheResolue';
import { reverseRoll } from './tests';
import type { Combatant, Weapon } from './types';
import type { RNG } from './dice';
import { desEnSuite, desDe } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/** L'entrée du coup au jet porte la Localisation relancée : LDB 18 l.53, l.55 ; AA 45 l.11. */

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const combattant = (id: string): Combatant => (blessuresSurLeProfil({
  id, label: id, camp: 'groupe',
  characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [], traits: [], weapons: [], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4,
  bodyShape: 'humanoide', size: 'moyenne', pos: { x: 0, y: 0 },
})) as unknown as Combatant;
const des = (...d: number[]): RNG => desEnSuite(d);

describe('l’entrée du coup au jet (`coupAuJet`)', () => {
  it('double 22 : le lieu est à tirer, puis celui du dé, jamais le Bras gauche de l’inversion', () => {
    const a = combattant('A'), d = combattant('D');
    const res = resolveMelee(a, d, epee, desDe(des(22)), { defense: 'aucune' });
    expect(hitLocationByShape(reverseRoll(22))).toBe('brasG');
    const { entree } = coupAuJet(d, res, epee, a);
    expect(entree).toMatchObject({ sorte: 'coup', issue: { genre: 'touche' }, chiffres: { relance: 'aTirer' } });
    expect(entree).not.toHaveProperty('chiffres.lieu');
    const tire = coupAuJet(d, { ...res, critLocation: hitLocationByShape(5) }, epee, a).entree;
    expect(tire).toMatchObject({ sorte: 'coup', issue: { genre: 'touche' }, chiffres: { lieu: 'tete', relance: true } });
  });
});
