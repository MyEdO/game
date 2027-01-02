/** Le pavois planté en couvert, et le pavois tenu comme un bouclier. AA 52 l.11-17 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { MELEE, donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { modesDeDefenseDus } from './combat/defense';
import { bouclierQuiCouvreEnJeu } from './combat/surnombre';
import type { Combatant, Weapon } from '../engine/types';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 48, qualities: [], uid: 'arc', loaded: true };
const PAVOIS = 'pavois';
const GESTE = `trappings/${PAVOIS}`;

describe('le pavois planté (AA 52 l.13-17)', () => {
  const ouvrir = () => {
    const banc = ouvrirLeBanc();
    const cat = banc.getState().catalogue;
    const objet = (id: string) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), uid: id, equipped: true });
    const porteur = combattantDeTest({ id: 'porteur', camp: 'groupe', pos: { x: 5, y: 5 }, items: [objet(PAVOIS)] });
    recomputeLoadout(porteur, cat);
    const pion = (id: string, x: number, y: number) => combattantDeTest({ id, camp: 'ennemis', pos: { x, y }, weapons: [ARC, MELEE] });
    poser(banc, [porteur, pion('devant', 5, 1), pion('flanc', 1, 5), pion('biais', 8, 2)], 'porteur');
    const lu = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const planter = () => { donnerUnTourNeuf(banc, 'porteur'); banc.actions.jouerLeGesteOffert('porteur', GESTE, 'devant'); };
    const couvert = (de: string, arme: Weapon) => bouclierQuiCouvreEnJeu(banc.getState(), lu('porteur'), lu(de), arme, cat)?.qualities.find((q) => q.id === 'protectrice')?.value;
    return { banc, cat, lu, planter, couvert };
  };

  it('tenu, il vaut un grand bouclier épuisant et lent', () => {
    const { lu } = ouvrir();
    expect(lu('porteur').weapons.find((w) => w.uid === PAVOIS)?.qualities).toEqual(expect.arrayContaining([{ id: 'protectrice', value: 3 }, { id: 'epuisante' }, { id: 'lente' }, { id: 'inoffensive' }]));
  });

  it('deux Actions le plantent et libèrent la main ; il couvre alors des tirs de la direction indiquée', () => {
    const { banc, lu, planter, couvert } = ouvrir();
    planter();
    expect([banc.getState().battle!.acted, lu('porteur').weapons.some((w) => w.uid === PAVOIS), couvert('devant', ARC)]).toEqual([true, true, undefined]);
    planter();
    expect(lu('porteur').weapons.some((w) => w.uid === PAVOIS)).toBe(false);
    expect([couvert('devant', ARC), couvert('biais', ARC), couvert('flanc', ARC)]).toEqual([5, 5, undefined]);
    expect(modesDeDefenseDus(banc.getState(), lu('devant'), lu('porteur'), ARC)).toContain('parade');
    expect(modesDeDefenseDus(banc.getState(), lu('flanc'), lu('porteur'), ARC)).toEqual([]);
  });

  it('au corps à corps, il ne couvre qu’au premier Round de l’engagement', () => {
    const { lu, planter, couvert } = ouvrir();
    planter(); planter();
    expect(couvert('devant', MELEE)).toBe(5);
    lu('porteur').engagesDuRoundPasse = ['devant'];
    expect([couvert('devant', MELEE), couvert('devant', ARC)]).toEqual([undefined, 5]);
  });

  it('il n’abrite que qui reste derrière lui, et plus personne une fois repris en main', () => {
    const { cat, lu, planter, couvert } = ouvrir();
    planter(); planter();
    const porteur = lu('porteur');
    porteur.pos = { x: 6, y: 5 };
    expect(couvert('devant', ARC)).toBeUndefined();
    porteur.pos = { x: 5, y: 5 };
    expect(couvert('devant', ARC)).toBe(5);
    porteur.items![0].equipped = true;
    recomputeLoadout(porteur, cat);
    expect(couvert('devant', ARC)).toBeUndefined();
  });
});
