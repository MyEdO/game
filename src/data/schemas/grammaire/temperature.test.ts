/**
 * L'équipement qui protège d'une température (`equipement`) : chaque capacité d'objet n'y compte qu'une fois, et une
 * entrée qui ne dispense ni ne coûte de cran est refusée. EDOC 052 l.43
 */
import { describe, expect, it } from 'vitest';
import { temperatureSchema } from './temperature';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';

const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-6655'), page: 1 };
const CAT = catalogueAvec({
  'books.json': [{ id: SOURCE.book, type: 'books', label: 'Livre de la fixture', abbr: 'F.+', langue: 'VF', folder: null }],
} as never);

/** Les chemins refusés d'une température de froid à l'équipement `equipement`. */
const refus = (equipement: object): string[] => {
  const r = parserSousCatalogue(temperatureSchema, { id: 'fixture-temperature-6655', label: 'Température de la fixture', exposure: 'froid', equipement, source: SOURCE }, CAT);
  return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
};

describe('l’équipement qui protège d’une température', () => {
  it('le manteau et l’abri, la dispense quand rien ne manque : admis', () => {
    expect(refus({ capabilities: ['weatherProtection'], abri: true, dispenseSiComplet: true, cransParPieceManquante: 0 })).toEqual([]);
  });

  it('une capacité répétée : refusée', () => {
    expect(refus({ capabilities: ['weatherProtection', 'weatherProtection'], abri: true, dispenseSiComplet: false, cransParPieceManquante: 1 })).toEqual(['equipement.capabilities']);
  });

  it('ni dispense ni cran : refusé', () => {
    expect(refus({ capabilities: ['weatherProtection'], abri: true, dispenseSiComplet: false, cransParPieceManquante: 0 })).toEqual(['equipement.dispenseSiComplet']);
  });

  it('ni capacité ni abri : refusé', () => {
    expect(refus({ capabilities: [], abri: false, dispenseSiComplet: true, cransParPieceManquante: 0 })).toEqual(['equipement.capabilities']);
  });
});

it.each([[-1, false], [0, false], [1 / 120, false], [1 / 60, true], [2, true], [4, true]] as const)(
  'une périodicité de %s heure doit faire avancer l’horloge d’au moins une minute', (testEveryHours, admis) => {
    const r = parserSousCatalogue(temperatureSchema, {
      id: 'attente', label: 'Attente', exposure: 'froid', testEveryHours, source: SOURCE,
    }, CAT);
    expect(r.success).toBe(admis);
  },
);
