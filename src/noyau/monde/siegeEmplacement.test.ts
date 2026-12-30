import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { idDe } from '../../data/schemas/grammaire/ref';
import { siegeEmplacementEntity, type SiegeEmplacementOpts } from './siegeEmplacement';

const PIECE = 'piece-du-test-de-projection';
const SOURCE = { book: 'livre-du-catalogue-de-test', page: 1 };
const ficheDuGroupe = {
  id: 'groupe-du-test-de-projection', type: 'weaponGroups', label: 'Groupe de siège',
  kind: 'weapon', siege: true, source: SOURCE,
} as const;
const catalogueDuGroupe = catalogueDeTest({ 'weaponGroups.json': [ficheDuGroupe] });
const GROUPE = jugerSousCatalogue(catalogueDuGroupe, () => idDe('weaponGroup').parse(ficheDuGroupe.id));

function catalogueAvecPiece(label: string) {
  return catalogueDeTest({
    ...livreDe(catalogueDuGroupe),
    'siege-engines.json': [{
      id: PIECE,
      type: 'siege-engines', carcasse: { id: 'charrette' },
      label,
      categorie: 'distance',
      subType: { id: GROUPE },
      qualities: [],
      availability: 'commune',
      price: { gold: 0, silver: 0, brass: 0 },
      source: SOURCE,
    }],
  });
}

describe('projection d’un emplacement de siège', () => {
  it('lit une même pièce dans deux catalogues et la refuse quand elle n’y figure pas', () => {
    const a = catalogueAvecPiece('Pièce A');
    const b = catalogueAvecPiece('Pièce B');
    const vide = catalogueDeTest({});
    const opts = { crewIds: ['chef', 'servant'], side: 'tribord', facing: 'SO' } satisfies SiegeEmplacementOpts;
    const projeter = (cat: typeof a) =>
      siegeEmplacementEntity('emplacement', PIECE, { x: 5, y: 3 }, opts, cat);
    const emplacement = {
      id: 'emplacement',
      kind: 'personnage',
      pos: { x: 5, y: 3 },
      engin: { id: PIECE },
      postes: [{ engin: { id: PIECE }, crewIds: ['chef', 'servant'], side: 'tribord' }],
      facing: 'SO',
    };

    expect(projeter(a)).toEqual({ ...emplacement, label: 'Pièce A' });
    expect(projeter(b)).toEqual({ ...emplacement, label: 'Pièce B' });
    expect(projeter(a)).toEqual({ ...emplacement, label: 'Pièce A' });
    expect(projeter(vide)).toBeNull();
  });
});
