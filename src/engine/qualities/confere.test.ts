/**
 * `resolveQualities`, point unique de lecture : une Qualité ne compte qu'une fois sauf `repetable`, et les Qualités conférées
 * (`confere`) sont dépliées ; deux arguments font deux Qualités. LDB 60 l.26 ; ADE II 04 l.118-133, l.216, l.239
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { QualityInstance } from '../types';
import { combattantDeTest } from '../combattantDeTest.testkit';
import { passiveMods } from '../trauma';
import { describeQuality } from './describe';
import { lignesDAttaqueDeLObjet, resolveQualities } from './dispatch';

const q = (id: string, champs: object = {}) => ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: { book: 'livre-de-base', page: 1 }, ...champs }) as const;
const cat = catalogueDeTest({
  'qualities.json': [
    q('solide-738', { indice: { label: 'Indice' } }), q('impact-738'), q('defaut-738', { polarite: 'defaut' }),
    q('plaies-738', { confere: [{ id: 'impact-738' }, { id: 'solide-738', value: 2 }] }),
    q('juste-738', { passive: [{ op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }] }), q('repetee-738', { capabilities: { repetable: true } }),
    q('remede-738', { specsSource: 'remedes', passive: [{ op: 'suppressSymptom', symptom: { id: '$arg' } }] }), q('relique-738', { confere: [{ id: 'remede-738', arg: 'toux-738' }] }),
    q('fracas-738', { confere: [{ id: 'impact-738' }, { id: 'defaut-738' }] }),
  ] as never,
  'symptoms.json': ['toux-738', 'fievre-738'].map((id) => ({ id, type: 'symptoms', label: id, desc: '', groupeDeRemede: true, source: { book: 'livre-de-base', page: 1 } })) as never,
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
    expect(lignesDAttaqueDeLObjet({ label: 'Arme', qualities: [{ id: 'juste-738' }, { id: 'juste-738' }] }, { attaquant: undefined, cible: null }, cat).map((l) => l.value)).toEqual([10]);
  });
  it('une Qualité répétable compte à chaque prise', () => {
    expect(lues([{ id: 'repetee-738' }, { id: 'repetee-738' }])).toHaveLength(2);
  });
});

describe('resolveQualities — l’argument d’une Qualité (ADE II 04 l.118-133)', () => {
  const deux: QualityInstance[] = [{ id: 'remede-738', arg: 'toux-738' }, { id: 'remede-738', arg: 'fievre-738' }];
  const soignes = (qualities: QualityInstance[]) => resolveQualities({ qualities }, cat).flatMap((r) => r.data?.passive ?? []);
  const soigne = (id: string) => ({ op: 'suppressSymptom', symptom: { id } });
  it('deux arguments comptent chacun, le même une fois', () => {
    expect(resolveQualities({ qualities: [...deux, deux[0]] }, cat).map((r) => r.instance.arg)).toEqual(['toux-738', 'fievre-738']);
  });
  it('l’argument paramètre les passifs de chaque instance, et la fiche du catalogue garde son gabarit', () => {
    expect(soignes(deux)).toEqual([soigne('toux-738'), soigne('fievre-738')]);
    expect(entreeDe('qualities', 'remede-738', cat)!.passive).toEqual([soigne('$arg')]);
  });
  it('une Qualité conférée garde le sien', () => {
    expect(soignes([{ id: 'relique-738' }])).toEqual([soigne('toux-738')]);
    expect(soignes([{ id: 'relique-738' }, deux[1]])).toEqual([soigne('fievre-738'), soigne('toux-738')]);
  });
  it('portées par deux objets, les deux agissent sur le porteur', () => {
    const c = combattantDeTest({ items: deux.map((q, i) => ({ uid: `relique-${i}`, label: 'Relique', kind: 'misc', qualities: [q], enc: 0, equipped: true })) });
    expect(passiveMods(c, cat).map((m) => m.op)).toEqual([soigne('toux-738'), soigne('fievre-738')]);
  });
  it('le libellé affiche l’argument, comme celui d’un Trait', () => {
    expect(describeQuality(deux[0], cat)!.label).toBe('remede-738 (toux-738)');
  });
});
