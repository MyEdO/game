/** L'arme tirée d'un objet porté est cet objet en main, à la main qu'elle remplace ; l'arme à deux mains lâchée quitte le set
 *  avec sa case secondaire. LDB 60 l.50 ; LDB 73 l.19 ; LDB 18 l.261 ; #2056 ; #2064 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { lacherLArme } from './items/lacher';
import type { Combatant, HitLocation, ItemInstance, Trauma } from './types';

const cat = catalogueDuProcessus();
const objet = (uid: string, over: Partial<ItemInstance>): ItemInstance => ({ uid, label: uid, kind: 'melee', enc: 1, qualities: [], damage: { plusBF: true, flat: 4 }, ...over }) as ItemInstance;
const croc = (uid: string, over: Partial<ItemInstance> = {}): ItemInstance => objet(uid, {
  kind: 'misc', damage: undefined, equipped: true, prosthesisTraining: [],
  derivedWeapon: { label: 'Croc de fixture', type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: [{ id: 'pointue' }], hands: 1 }, ...over,
});
const mainPerdue = (location: HitLocation): Trauma => ({ uid: `perte-${location}`, label: 'Main', location, atteinte: 'main', ops: [{ op: 'maxWeaponHands', hands: 1 }] }) as Trauma;
const porteur = (over: Partial<Combatant>): Combatant => {
  const c = combattantDeTest({ traits: [], ...over });
  recomputeLoadout(c, cat);
  return c;
};
const crocs = (c: Combatant) => c.weapons.filter((w) => w.label === 'Croc de fixture');

describe('l’arme dérivée d’un objet porté', () => {
  it('porte les qualités, les enchantements et l’usure de son objet', () => {
    const [arme] = crocs(porteur({ items: [croc('croc', { qualities: [{ id: 'bacle' }], damageTaken: 1, enchants: [{ id: 'e', addQualities: ['magique'], damageBonus: 2 }] })] }));
    expect(arme.qualities.map((q) => q.id).sort()).toEqual(['bacle', 'magique', 'pointue']);
    expect(arme).toMatchObject({ damageTaken: 1, damage: { flat: 4 }, derivedFromItem: 'croc', type: 'melee' });
  });

  it('se tient à la main que la prothèse remplace, chacune la sienne', () => {
    expect(crocs(porteur({ items: [croc('a')], traumas: [mainPerdue('brasG')] })).map((w) => w.hand)).toEqual(['secondaire']);
    expect(crocs(porteur({ items: [croc('a')], traumas: [mainPerdue('brasD')] })).map((w) => w.hand)).toEqual(['main']);
    expect(crocs(porteur({ items: [croc('a'), croc('b')], traumas: [mainPerdue('brasG'), mainPerdue('brasD')] })).map((w) => w.hand)).toEqual(['main', 'secondaire']);
  });
});

describe('les armes du profil devant celles des objets', () => {
  it('le bouclier du set cède la main principale à l’arme du profil', () => {
    const c = porteur({ items: [objet('ecu', { shield: true })], traits: [{ id: 'arme', arg: 'Gourdin de fixture', value: 7 }] });
    expect(c.weapons.map((w) => [w.label, w.hand])).toEqual([['ecu', 'secondaire'], ['Gourdin de fixture', undefined]]);
  });

  it('une main perdue retire au recalcul l’arme à deux mains du profil (LDB 18 l.261)', () => {
    const traits = () => [{ id: 'arme', arg: 'hallebarde', value: 8 }];
    const tient = (c: Combatant) => c.weapons.some((w) => w.hands === 2);
    expect(tient(porteur({ traits: traits() })), 'prémisse').toBe(true);
    const c = porteur({ traits: traits(), traumas: [mainPerdue('brasG')] });
    expect(tient(c)).toBe(false);
    expect(c.weapons.map((w) => !!w.unarmed)).toEqual([true]);
  });
});

describe('l’arme à deux mains lâchée', () => {
  const arme = (monte: boolean) => porteur({
    ...(monte ? { mountId: 'cheval' } : {}),
    items: [objet('grande', { hands: 2, weaponGroup: 'cavalerie' }), objet('ecu', { shield: true })],
    loadouts: [{ id: 'actif', main: 'grande', secondaire: 'ecu' }, { id: 'autre', main: 'grande', secondaire: 'ecu' }], activeLoadoutId: 'actif',
  });

  it('ne rend pas le bouclier en main ; les autres sets gardent le leur', () => {
    const c = arme(false);
    lacherLArme(c, c.weapons.find((w) => w.uid === 'grande')!, cat);
    expect(c.weapons.map((w) => w.uid)).not.toContain('ecu');
    expect(c.loadouts!.map((lo) => lo.secondaire)).toEqual([undefined, 'ecu']);
  });

  it('tenue à une main en selle, elle laisse le bouclier (LDB 62 l.141)', () => {
    const c = arme(true);
    const tenue = c.weapons.find((w) => w.uid === 'grande')!;
    expect(tenue.hands, 'prémisse').toBe(1);
    lacherLArme(c, tenue, cat);
    expect(c.weapons.map((w) => w.uid)).toContain('ecu');
  });
});
