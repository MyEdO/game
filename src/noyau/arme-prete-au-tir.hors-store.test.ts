/** Sans arme désignée, le tir part de la première arme prête, où qu'elle soit rangée (#5143). LDB 62 l.335 */
import { beforeEach, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, poser } from './combatDeTest.testkit';
import { lancerLAttaque } from './attaque.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { firedAttackBlock } from './combat/environnement';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';

const PISTOLET: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 40, reload: 1, qualities: [] };
const vide: Weapon = { ...PISTOLET, uid: 'vide', loaded: false }, pret: Weapon = { ...PISTOLET, uid: 'pret', loaded: true };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const duel = (weapons: Weapon[]): { heros: Combatant; cible: Combatant } => {
  const heros = combattantDeTest({ id: 'heros', camp: 'groupe', pos: { x: 1, y: 5 }, weapons: weapons.map((w) => ({ ...w })) });
  const cible = combattantDeTest({ id: 'cible', camp: 'ennemis', pos: { x: 6, y: 5 }, weapons: [MELEE] });
  poser(banc, [heros, cible], 'heros');
  return { heros, cible };
};

it.each([['vide', 'pret', [vide, pret]], ['pret', 'vide', [pret, vide]]] as const)('au clic du joueur, les armes rangées %s puis %s : l’arme prête tire', (_, __, armes) => {
  duel([...armes]);
  banc.getState().cliquerLeCombattant('cible', { confirm: true });
  lancerLAttaque(banc.getState());
  expect(attaqueEnCours(banc.getState())?.weapon?.uid).toBe('pret');
});

it('aucune prête : la porte demande de recharger la première', () => {
  const { heros, cible } = duel([vide, { ...vide, uid: 'autre' }]);
  expect(firedAttackBlock(banc.getState, heros, cible)).toMatchObject({ motif: 'armeARecharger' });
});

it('l’arme désignée reste celle du joueur, même vide', () => {
  const { heros, cible } = duel([vide, pret]);
  expect(firedAttackBlock(banc.getState, heros, cible, 'vide')).toMatchObject({ motif: 'armeARecharger' });
});
