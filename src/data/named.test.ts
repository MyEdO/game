import { isNamed } from './schemas/catalogue/porteurs';
import { describe, it, expect } from 'vitest';
import { type CreatureData } from './index';
import { idDeFixture } from './idDeFixture.testkit';

/** Fabrique un `CreatureData` synthétique minimal — seul `named` est lu par `isNamed`,
 *  le reste est rempli avec des valeurs neutres puis surchargé par `over`. */
const creature = (over: Partial<CreatureData>): CreatureData =>
  ({
    id: idDeFixture('creature', 'x'), type: 'creatures', label: 'X', titre: null, folder: null, char: {},
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
    source: { book: 'LDB', page: 0 }, appearance: { species: 'humains-reiklander' },
    ...over,
  });

describe('isNamed — source UNIQUE de la nommé-ité (jamais via `title`)', () => {
  it('`named: true` → true', () => {
    expect(isNamed(creature({ named: true }))).toBe(true);
  });
  it('`named: false` → false', () => {
    expect(isNamed(creature({ named: false }))).toBe(false);
  });
  it('champ `named` absent → false (générique par défaut)', () => {
    expect(isNamed(creature({}))).toBe(false);
  });
});
