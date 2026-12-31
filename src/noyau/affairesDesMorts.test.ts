/** Ce que les vivants d'une compagnie prennent à leurs morts (`prisesSurLesMorts`, MyEdO/game#7616 ; `legsDesPossessions`, MyEdO/game#6407), et ce que le vainqueur se partage du
 *  butin (`repartirLeButin`, MyEdO/game#7875). */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Possession } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { legsDesPossessions, prisesSurLesMorts, repartirLeButin } from './affairesDesMorts';
import type { LootGear } from './pendings/butin';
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

describe('repartirLeButin', () => {
  const depouille = (uid: string, label: string, reste: Partial<ItemInstance> = {}): LootGear =>
    ({ uid, label: fixtureText(label), transfert: { porteur: 'vaincu', lot: [objet(`o-${uid}`, { label: fixtureText(label), ...reste })] } }) as LootGear;
  const don = (uid: string, label: string): LootGear => ({ uid, label: fixtureText(label), effect: { type: 'giveTrapping', custom: label } }) as LootGear;
  /** Un membre de charge maximale `max` (LDB 61 l.5), qui porte déjà `porte`. */
  const porteur = (id: string, max: number, porte = 0): Combatant =>
    membre(id, porte ? [objet(`sac-${id}`, { enc: porte })] : [], { characteristics: { force: 10 * (max - 3), endurance: 30 } } as Partial<Combatant>);
  const repartir = (lignes: readonly LootGear[], receveurs: readonly Combatant[]) => repartirLeButin({ catalogue, campaignNarratif: null }, lignes, receveurs);

  it('ce qui sert à l’un lui va, plutôt qu’à qui a le plus de place', () => {
    const casquee = porteur('casquee', 9), nue = porteur('nue', 6);
    recomputeLoadout(Object.assign(casquee, { items: [casque('sien', 2, { equipped: true })] }), catalogue);
    expect(repartir([depouille('l', 'Calotte', { kind: 'armor', pa: 1, locs: ['tete'] })], [casquee, nue])).toEqual({ l: 'nue' });
  });
  it('les objets pareils vont ensemble à qui a le plus de place, le lot suivant à qui en a alors le plus', () => {
    const lignes = [depouille('c1', 'Corde', { enc: 1 }), depouille('p', 'Pelle', { enc: 1 }), depouille('c2', 'Corde', { enc: 1 }), depouille('c3', 'Corde', { enc: 1 })];
    expect(repartir(lignes, [porteur('a', 7), porteur('b', 6)])).toEqual({ c1: 'a', c2: 'a', c3: 'a', p: 'b' });
  });
  it('un lot que nul ne porte entier se partage, sans que personne passe sa charge maximale, et le reste demeure sur place', () => {
    const lignes = ['c1', 'c2', 'c3', 'c4'].map((uid) => depouille(uid, 'Coffre', { enc: 2 }));
    const donnes = repartir(lignes, [porteur('a', 6, 2), porteur('b', 6, 4)]);
    expect([Object.values(donnes).filter((h) => h === 'a').length, Object.values(donnes).filter((h) => h === 'b').length, Object.keys(donnes).length]).toEqual([2, 1, 3]);
  });
  it('un don va toujours à quelqu’un ; sans receveur, rien ne se donne', () => {
    const plein = porteur('plein', 6, 9), lourd = porteur('lourd', 6, 12);
    expect(repartir([don('d', 'Relique')], [lourd, plein])).toEqual({ d: expect.any(String) });
    expect(repartir([depouille('x', 'Enclume', { enc: 5 })], [lourd, plein])).toEqual({});
    expect(repartir([don('d', 'Relique')], [])).toEqual({});
  });
});

describe('legsDesPossessions (MyEdO/game#6407)', () => {
  const cheval = (uid: string, ownerId: string, reste: Partial<Possession> = {}): Possession =>
    ({ uid, ownerId, nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [], ...reste } as Possession);
  const belier = (uid: string, ownerId: string): Possession => ({ uid, ownerId, nature: 'engin', exemplaire: objet(`piece-${uid}`, { trappingId: 'belier-ade2' }), location: { kind: 'avec-son-proprietaire' }, items: [] });
  const homme = (id: string, dead = false) => membre(id, [], { dead });
  const legs = (membres: readonly Combatant[], possessions: Possession[]) =>
    Object.fromEntries(legsDesPossessions({ catalogue, party: [], compagnies: [], detenus: [], compagnieDuGroupe: 'g' as never, possessions } as never, membres).map((p) => [p.uid, p.ownerId]));

  it('le cheval d’un mort va au vivant qui marche, puis au premier vivant', () => {
    expect(legs([homme('m', true), homme('a'), homme('b')], [cheval('cm', 'm'), cheval('ca', 'a')])).toEqual({ cm: 'b' });
    expect(legs([homme('m', true), homme('a'), homme('b')], [cheval('cm', 'm'), cheval('ca', 'a'), cheval('cb', 'b')])).toEqual({ cm: 'a' });
  });
  it('le nouveau venu à pied reçoit la monture qu’un autre garde en plus de la sienne, jamais sa seule monture', () => {
    expect(legs([homme('a'), homme('neuf')], [cheval('c1', 'a'), cheval('c2', 'a')])).toEqual({ c1: 'neuf' });
    expect(legs([homme('a'), homme('neuf')], [cheval('c1', 'a')])).toEqual({});
  });
  it('la compagnie ne garde pas plus de bêtes dételées qu’elle n’a de membres', () => {
    const deux = [homme('m', true), homme('a')];
    expect(legs(deux, [cheval('c1', 'a'), cheval('cm', 'm')])).toEqual({ cm: 'a' });
    expect(legs(deux, [cheval('c1', 'a'), cheval('c2', 'a'), cheval('cm', 'm')])).toEqual({});
  });
  it('l’engin du chef mort passe à son premier survivant ; tous morts, rien ne bouge', () => {
    expect(legs([homme('chef', true), homme('a'), homme('b')], [belier('k', 'chef')])).toEqual({ k: 'a' });
    expect(legs([homme('chef', true)], [belier('k', 'chef'), cheval('c', 'chef')])).toEqual({});
  });
});
