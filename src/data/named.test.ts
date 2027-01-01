import { isNamed } from './schemas/catalogue/porteurs';
import { describe, it, expect } from 'vitest';
import { type CreatureData } from './index';
import { idDeFixture } from './idDeFixture.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { planDeLEspece } from './schemas/catalogue/planDeBestiaire';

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

describe('creatures.json : le sexe d’un individu nommé (#1895)', () => {
  it('est écrit sur la fiche de chaque nommé que dessine une race de rendu', () => {
    const cat = catalogueDuProcessus();
    const dessines = collectionDuCatalogue('creatures', cat)
      .filter((c) => isNamed(c) && (c.appearance?.rendu ?? planDeLEspece(c.appearance?.species, cat)?.race) !== undefined);
    expect(dessines).not.toEqual([]);
    expect(dessines.filter((c) => c.appearance?.sex === undefined).map((c) => c.id)).toEqual([]);
  });
});
