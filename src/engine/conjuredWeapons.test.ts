import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { conjureFormOptions } from './conjuredWeapons';
import type { Combatant } from './types';

describe('Formes d’arme invoquée', () => {
  // LDB 47 l.321
  it('propose la forme d’une arme et la Spé d’une compétence du catalogue passé', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const lanceur = {
      skills: [{ id: 'escrime-du-banc', spec: 'escrime', characteristic: 'capacite-de-combat', advances: 10 }],
    } satisfies Pick<Combatant, 'skills'>;
    const cat = catalogueDeTest({
      'skills.json': [{
        id: 'escrime-du-banc', type: 'skills', label: 'Escrime du banc', source,
        specsSource: 'weaponGroupsMelee', characteristic: 'capacite-de-combat', acces: 'base',
      }],
      'trappings.json': [{
        id: 'rapiere-du-banc', type: 'trappings', label: 'Rapière du banc', source,
        categorie: 'melee', subType: { id: 'escrime' }, availability: null, price: null, qualities: [],
      }],
    });

    expect(conjureFormOptions(lanceur, catalogueDeTest({ 'trappings.json': [] })))
      .toEqual([{ weapon: 'arme-simple', group: 'base' }]);
    expect(conjureFormOptions(lanceur, cat)).toEqual([{ weapon: 'rapiere-du-banc', group: 'escrime' }]);
  });
});
