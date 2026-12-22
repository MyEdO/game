/**
 * `resolveQualities`, point unique de lecture : une Qualité ne compte qu'une fois sauf `repetable`, et les Qualités conférées
 * (`confere`) sont dépliées. LDB 60 l.26 ; ADE II 04 l.216, l.239
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { QualityInstance } from '../types';
import { qualitySum, resolveQualities } from './dispatch';

const q = (id: string, champs: object = {}) => ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: { book: 'livre-de-base', page: 1 }, ...champs }) as const;
const cat = catalogueDeTest({
  'qualities.json': [
    q('solide-738', { indice: { label: 'Indice' } }), q('impact-738'), q('defaut-738', { polarite: 'defaut' }),
    q('plaies-738', { confere: [{ id: 'impact-738' }, { id: 'solide-738', value: 2 }] }),
    q('juste-738', { passive: [{ op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }] }), q('repetee-738', { capabilities: { repetable: true } }),
    q('fracas-738', { confere: [{ id: 'impact-738' }, { id: 'defaut-738' }] }),
  ] as never,
});
const lues = (qualities: QualityInstance[], retraits: { removedQualities?: string[]; removedTypes?: ('atout' | 'defaut')[] } = {}) =>
  resolveQualities({ qualities, ...retraits }, cat).map((r) => [r.id, r.indice]);

describe('resolveQualities — Qualités conférées (ADE II 04 l.216)', () => {
  it('une Qualité donne celles qu’elle confère, Indice compris', () => {
    expect(lues([{ id: 'plaies-738' }])).toEqual([['plaies-738', undefined], ['impact-738', undefined], ['solide-738', 2]]);
  });
  it('conférée deux fois, une Qualité ne compte qu’une fois', () => {
    expect(lues([{ id: 'plaies-738' }, { id: 'fracas-738' }]).filter(([id]) => id === 'impact-738')).toHaveLength(1);
  });
  it('celle que l’objet porte l’emporte sur la conférée', () => {
    expect(lues([{ id: 'plaies-738' }, { id: 'solide-738', value: 4 }]).filter(([id]) => id === 'solide-738')).toEqual([['solide-738', 4]]);
  });
  it('une Qualité retirée ne confère rien, et une conférée se retire', () => {
    expect(lues([{ id: 'plaies-738' }], { removedQualities: ['plaies-738'] })).toEqual([]);
    expect(lues([{ id: 'fracas-738' }], { removedTypes: ['defaut'] }).map(([id]) => id)).toEqual(['fracas-738', 'impact-738']);
  });
});

describe('resolveQualities — une Qualité, une fois (LDB 60 l.26 ; ADE II 04 l.216)', () => {
  it('imprimée et attachée, une Qualité non répétable ne donne qu’une fois son bonus', () => {
    expect(qualitySum({ qualities: [{ id: 'juste-738' }, { id: 'juste-738' }] }, 'attackMod', cat)).toBe(10);
  });
  it('une Qualité répétable compte à chaque prise', () => {
    expect(lues([{ id: 'repetee-738' }, { id: 'repetee-738' }])).toHaveLength(2);
  });
});
