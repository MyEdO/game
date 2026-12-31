import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { testScene } from '../scenes/scene.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { loadRegister, weaponLoaded } from '../engine/weaponLoad';
import type { Combatant, ItemInstance } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

/** #6095 : à l'ouverture d'une rencontre, toute arme à distance d'un combattant, tenue ou rangée dans un de ses
 *  sets, entre chargée, quel que soit son camp. */

const arme = (uid: string, label: string, subType: string, recharge: number): ItemInstance => ({
  uid, label, kind: 'distance', subType, damage: { plusBF: false, flat: 8 }, range: 30,
  qualities: [{ id: 'recharge', value: recharge }], enc: 1, equipped: false,
} as ItemInstance);
const EPEE = { uid: 'w-epee', label: 'Épée', kind: 'melee', subType: 'base', damage: { plusBF: true, flat: 4 }, qualities: [], enc: 1, equipped: false } as ItemInstance;
const CARREAUX = { uid: 'am-carreaux', label: 'Carreau', kind: 'ammo', subType: 'Arbalète', qty: 6, qualities: [], enc: 0, equipped: false } as ItemInstance;
const BALLES = { uid: 'am-balles', label: 'Balles et poudre', kind: 'ammo', subType: 'Poudre noire', qty: 6, qualities: [], enc: 0, equipped: false } as ItemInstance;

/** Un héros à l'épée en main, une arbalète et un pistolet rangés dans son second set, tous deux vides. */
function herosAuxArmesRangees(): Combatant {
  return combattantDeTest({
    id: 'h', label: 'Tireur', camp: 'groupe',
    items: [EPEE, arme('w-arb', 'Arbalète', 'Arbalète', 1), arme('w-pist', 'Pistolet', 'Poudre noire', 1), CARREAUX, BALLES],
    loadouts: [{ id: 'lame', main: 'w-epee' }, { id: 'tir', main: 'w-arb', secondaire: 'w-pist' }] as never,
    activeLoadoutId: 'lame',
  });
}

const objetCharge = (c: Combatant, uid: string): boolean =>
  weaponLoaded(c, weaponFromItem(c.items!.find((i) => i.uid === uid)!));

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('armes chargées en rencontre (#6095)', () => {
  it('le héros entre en rencontre avec les armes rangées de ses sets chargées, chacune sur sa munition', () => {
    banc.setState({ party: [herosAuxArmesRangees()] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.abandonner();
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(objetCharge(h, 'w-arb')).toBe(true);
    expect(objetCharge(h, 'w-pist')).toBe(true);
    expect(loadRegister(h, weaponFromItem(h.items!.find((i) => i.uid === 'w-arb')!)).loadedAmmoUid).toBe('am-carreaux');
    expect(loadRegister(h, weaponFromItem(h.items!.find((i) => i.uid === 'w-pist')!)).loadedAmmoUid).toBe('am-balles');
  });

  it('un adversaire de la scène à la fiche gardée entre avec son arme tenue et son arme rangée chargées', () => {
    banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })] });
    banc.getState().lancerLaScene(testScene());
    const ent = banc.getState().scene!.entities.find((e) => e.kind === 'personnage')!;
    const fiche = structuredClone(ficheDuPnjDeScene(banc.getState(), ent.id, null)!);
    // Ses deux armes ont tiré à la rencontre précédente : la fiche gardée les porte vides.
    poserLInventaire(fiche, [...(fiche.items ?? []), { ...arme('w-arb', 'Arbalète', 'Arbalète', 1), loaded: false }, { ...arme('w-pist', 'Pistolet', 'Poudre noire', 1), loaded: false }, CARREAUX, BALLES]);
    fiche.loadouts = [{ id: 'arb', main: 'w-arb' }, { id: 'pist', main: 'w-pist' }] as never;
    fiche.activeLoadoutId = 'arb';
    recomputeLoadout(fiche);
    banc.setState({ fichesDesPnj: [{ sceneId: banc.getState().scene!.id, fiche }] });
    banc.getState().lancerLeCombat('enc-mutants');
    banc.abandonner();
    const e = banc.getState().battle!.combatants.find((c) => c.id === ent.id)!;
    expect(objetCharge(e, 'w-arb')).toBe(true);
    expect(objetCharge(e, 'w-pist')).toBe(true);
  });
});
