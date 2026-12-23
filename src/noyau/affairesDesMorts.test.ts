/** Ce que les vivants d'une compagnie prennent à leurs morts (`prisesSurLesMorts`). MyEdO/game#7616 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items';
import type { Combatant, ItemInstance } from '../engine/types';
import { prisesSurLesMorts } from './affairesDesMorts';
import type { Preparatif } from './preparatifs';

const catalogue = catalogueDuProcessus();
const objet = (uid: string, reste: Partial<ItemInstance>): ItemInstance => ({ uid, label: uid, kind: 'misc', qualities: [], enc: 0, equipped: false, ...reste } as ItemInstance);
const casque = (uid: string, pa: number, reste: Partial<ItemInstance> = {}) => objet(uid, { kind: 'armor', pa, locs: ['tete'], ...reste });
const lame = (uid: string, flat: number, reste: Partial<ItemInstance> = {}) => objet(uid, { kind: 'melee', subType: 'base', hands: 1, damage: { plusBF: true, flat }, ...reste });
const membre = (id: string, items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
  const h = combattantDeTest({ id, label: id, items, ...reste });
  recomputeLoadout(h, catalogue);
  return h;
};
const mort = (...items: ItemInstance[]) => membre('mort', items, { dead: true });
const prises = (membres: readonly Combatant[], preparatifs: readonly Preparatif[] = []) => prisesSurLesMorts({ catalogue, campaignNarratif: null }, membres, () => preparatifs);

describe('prisesSurLesMorts', () => {
  it('l’armure va à qui elle protège le plus, et nul ne prend celle qui ne le protège pas mieux', () => {
    const coiffe = membre('coiffe', [casque('sien', 1, { equipped: true })]);
    const nu = membre('nu', []);
    expect(prises([mort(casque('bon', 2)), coiffe, nu])).toEqual([{ uid: 'bon', vers: 'nu' }]);
    expect(prises([mort(casque('pareil', 1)), coiffe])).toEqual([]);
  });
  it('l’arme va aux mains de qui frappe plus fort avec elle', () => {
    const arme = membre('arme', [lame('longue', 4)]);
    const mal = membre('mal', [lame('courte', 1)]);
    const [prise, ...autres] = prises([mort(lame('epee', 4)), arme, mal]);
    expect(autres).toEqual([]);
    expect(prise).toMatchObject({ uid: 'epee', vers: 'mal', main: { slot: 'main' } });
  });
  it('une arme à deux mains ne prend pas la place d’un bouclier', () => {
    const porteur = membre('porteur', [lame('courte', 1), lame('ecu', 0, { shield: true })]);
    expect(porteur.loadouts?.some((l) => l.secondaire === 'ecu'), 'témoin : le bouclier est tenu').toBe(true);
    expect(prises([mort(lame('espadon', 6, { hands: 2 })), porteur])).toEqual([]);
  });
  it('nul ne prend ce qui l’alourdit d’un palier', () => {
    expect(prises([mort(casque('enclume', 2, { enc: 500 })), membre('a', [])])).toEqual([]);
  });
  it('le matériel que la route demande et que nul vivant ne porte change de sac, le reste demeure', () => {
    const boussole = objet('b', { trappingId: 'outil' });
    const carte = objet('c', { trappingId: 'plan', spec: 'ailleurs' });
    const demande = (id: string, sujets?: string[], present = 0): Preparatif => ({ sorte: 'orientation', voies: [[{ id, ...(sujets && { sujets }) }]], requis: 1, present, duGroupe: true, manques: {} });
    expect(prises([mort(boussole, carte), membre('a', [])], [demande('outil'), demande('plan', ['ici'])])).toEqual([{ uid: 'b', vers: 'a' }]);
    expect(prises([mort(boussole), membre('a', [])], [demande('outil', undefined, 1)])).toEqual([]);
  });
  it('un vêtement va à chacun de ceux qui en manquent', () => {
    const capes = [objet('k1', { trappingId: 'cape' }), objet('k2', { trappingId: 'cape' })];
    const vetement: Preparatif = { sorte: 'vetement', voies: [[{ id: 'cape' }]], requis: 3, present: 1, duGroupe: false, manques: { a: 1, b: 1 } };
    expect(prises([mort(...capes), membre('a', []), membre('b', []), membre('d', [])], [vetement])).toEqual([{ uid: 'k1', vers: 'a' }, { uid: 'k2', vers: 'b' }]);
  });
  it('tous morts, ou sans mort, rien ne bouge', () => {
    expect(prises([mort(casque('bon', 2))])).toEqual([]);
    expect(prises([membre('a', [casque('bon', 2)]), membre('b', [])])).toEqual([]);
  });
});
