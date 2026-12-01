import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { describeQuality } from './describe';

const source = { book: 'livre-de-base', page: 299 } as const;
const cat = catalogueDeTest({
  'qualities.json': [
    { id: 'recharge', type: 'qualities', label: 'Recharge', polarite: 'defaut', subType: 'arme', desc: 'Description de la recharge.', source },
    { id: 'defensive', type: 'qualities', label: 'Défensive', polarite: 'atout', subType: 'arme', desc: 'Description de la défense.', source },
  ],
});

describe('describeQuality', () => {
  it('rend la clé, l’Indice, le libellé et la description de la définition', () => {
    expect(describeQuality({ id: 'recharge', value: 2 }, cat)).toEqual({
      key: 'Recharge',
      indice: 2,
      label: 'Recharge 2',
      desc: 'Description de la recharge.',
      polarite: 'defaut',
    });
  });

  it('rend la polarité et le libellé d’une qualité sans Indice', () => {
    expect(describeQuality({ id: 'defensive' }, cat)).toMatchObject({
      key: 'Défensive',
      label: 'Défensive',
      polarite: 'atout',
    });
    expect(describeQuality({ id: 'defensive' }, cat)?.indice).toBeUndefined();
  });

  it('renvoie null si l’id est absent du catalogue', () => {
    expect(describeQuality({ id: 'precise' }, cat)).toBeNull();
  });
});
