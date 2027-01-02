import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesLivres } from '../../data/schemas/defs/regles/books';
import { file as fichierDesCompetences } from '../../data/schemas/defs/personnages/skills';
import { categoriesIn, categoryByKey, codexLookupById } from './registry';

const ID_DU_LIVRE = 'atlas-registre-de-test';
const ID_DE_LA_COMPETENCE = 'competence-registre-de-test';

const atlasA = {
  [fichierDesLivres]: [{ id: ID_DU_LIVRE, type: 'books', label: 'Atlas A', abbr: 'ATA', langue: 'VF', folder: 'Atlas' }],
} satisfies LivreDeTest;
const catalogueA = catalogueDeTest(atlasA);
const atlasB = {
  [fichierDesLivres]: [{ id: ID_DU_LIVRE, type: 'books', label: 'Atlas B', abbr: 'ATB', langue: 'VF', folder: 'Atlas' }],
} satisfies LivreDeTest;
const catalogueB = catalogueDeTest(atlasB);

function bibliothequeDeTest(label: string) {
  return {
    [fichierDesCompetences]: [{
      id: ID_DE_LA_COMPETENCE,
      type: 'skills',
      label,
      desc: '',
      acces: 'base',
      characteristic: 'force',
      source: { book: ID_DU_LIVRE, page: 1 },
    }],
  } satisfies LivreDeTest;
}

function referenceAuteur(label: string) {
  return [{ layout: 'chips', rows: [{ t: 'ref', category: 'skills', id: ID_DE_LA_COMPETENCE, label, show: label }] }];
}

describe('registre du Codex sous le couple bibliothèque et catalogue', () => {
  it('partage les catégories et les fiches par couple lors des allers et retours', () => {
    const bibliothequeA = bibliothequeDeTest('Calibrage');
    const bibliothequeB = bibliothequeDeTest('Arrimage');

    const categorieA = categoryByKey('books', bibliothequeA, catalogueA)!;
    const [livreA] = categorieA.items;
    expect(categoriesIn('monde', bibliothequeA, catalogueA).find((categorie) => categorie.key === 'books')).toBe(categorieA);
    expect(codexLookupById('books', ID_DU_LIVRE, bibliothequeA, catalogueA)).toBe(livreA);
    expect(livreA).toMatchObject({ id: ID_DU_LIVRE, label: 'Atlas A', sections: referenceAuteur('Calibrage') });

    const categorieB = categoryByKey('books', bibliothequeB, catalogueA)!;
    const [livreB] = categorieB.items;
    expect(categorieB).not.toBe(categorieA);
    expect(livreB).not.toBe(livreA);
    expect(codexLookupById('books', ID_DU_LIVRE, bibliothequeB, catalogueA)).toBe(livreB);
    expect(livreB).toMatchObject({ label: 'Atlas A', sections: referenceAuteur('Arrimage') });

    const autreCatalogue = categoryByKey('books', bibliothequeA, catalogueB)!;
    expect(autreCatalogue).not.toBe(categorieA);
    expect(autreCatalogue.items[0]).not.toBe(livreA);
    expect(autreCatalogue.items[0]).toMatchObject({ label: 'Atlas B', sections: referenceAuteur('Calibrage') });

    expect(categoryByKey('books', bibliothequeA, catalogueA)).toBe(categorieA);
    expect(categorieA.items[0]).toBe(livreA);
    expect(codexLookupById('books', ID_DU_LIVRE, bibliothequeA, catalogueA)).toBe(livreA);
  });

  it('projette le nom, le livre et la spécialisation de la compétence du catalogue courant', () => {
    const bibliotheque = bibliothequeDeTest('Libellé auteur');
    const competence = bibliotheque[fichierDesCompetences][0];
    const sousLeLivre = (atlas: LivreDeTest, label: string, specialisation: string) => catalogueDeTest({
      ...atlas,
      [fichierDesCompetences]: [{
        ...competence, label, specs: [{ id: 'specialisation-commune', label: specialisation }],
      }],
    });
    const a = sousLeLivre(atlasA, 'Navigation', 'Côtière');
    const b = sousLeLivre(atlasB, 'Pilotage', 'Fluvial');

    for (const [catalogue, label, book, specialisation] of [
      [a, 'Navigation', 'ATA', 'Côtière'],
      [b, 'Pilotage', 'ATB', 'Fluvial'],
      [a, 'Navigation', 'ATA', 'Côtière'],
    ] as const) {
      const fiche = codexLookupById('skills', ID_DE_LA_COMPETENCE, bibliotheque, catalogue);
      expect(fiche).toMatchObject({ id: ID_DE_LA_COMPETENCE, label, source: { book, page: 1 } });
      expect(fiche?.meta).toContainEqual({ cle: 'codex.fiche.specialisations', label: 'Spécialisations', value: specialisation });
    }
  });

  it('lit la bande du site et la référence de fouille dans le catalogue de la paire', () => {
    const idSite = 'site-temoin';
    const idFouille = 'restes-d-expedition';
    const bibliotheque = bibliothequeDeTest('Calibrage');
    const catalogueDesSites = (site: string, fouille: string, sides: number) => catalogueDeTest({
      'sites.json': [{
        id: 'table-temoin', type: 'sites', label: 'Sites témoins', die: { n: 1, sides },
        entries: [{ id: idSite, label: site, min: 1, max: sides, fouilles: [idFouille] }],
      }],
      'activities.json': [{
        id: idFouille, label: fouille, type: 'activities', icon: 'interface/rechercher', contexts: [],
        source: { book: 'lustria', page: 208 },
      }],
    });
    const a = catalogueDesSites('Site A', 'Fouille A', 10);
    const b = catalogueDesSites('Site B', 'Fouille B', 100);

    for (const [catalogue, label, fouille, sub] of [
      [a, 'Site A', 'Fouille A', '1d10 1–10'],
      [b, 'Site B', 'Fouille B', '1d100 01–00'],
      [a, 'Site A', 'Fouille A', '1d10 1–10'],
    ] as const) {
      expect(codexLookupById('rangeesDeSite', idSite, bibliotheque, catalogue)).toMatchObject({
        id: idSite, label, sub,
        sections: [{ layout: 'chips', rows: [{ t: 'ref', category: 'activities', id: idFouille, label: fouille, show: fouille }] }],
      });
    }
  });

  it('projette les rangées nommées, leur source et leur opération sous le catalogue reçu', () => {
    const bibliotheque = bibliothequeDeTest('Calibrage');
    const vide = catalogueDeTest({});
    const idTalent = idDeFixtureSousCatalogue('talent', 'talent-de-la-rangee', undefined, vide);
    const idRangee = 'rangee-du-registre';
    const source = { book: ID_DU_LIVRE, page: 7 };

    function lecture(atlas: LivreDeTest, table: string, rangee: string, talent: string, sides: number, min: number) {
      return catalogueDeTest({
        ...atlas,
        'talents.json': [{ id: idTalent, type: 'talents', label: talent, max: null, source }],
        'tables.json': [{
          id: 'table-du-registre', type: 'tables', kind: 'tiree', label: table, die: { n: 1, sides }, source,
          entries: [
            ...(min > 1 ? [{ min: 1, max: min - 1, label: 'Rangée sans id', ops: [] }] : []),
            { id: idRangee, label: rangee, min, max: sides, ops: [{ op: 'grantTalent', talent: { id: idTalent } }] },
          ],
        }],
      });
    }

    const a = lecture(atlasA, 'Table régionale', 'Crue', 'Nage', 10, 2);
    const b = lecture(atlasB, 'Table personnelle', 'Rencontre', 'Éloquence', 100, 1);

    for (const [cat, group, label, talent, book, sub] of [
      [a, 'Table régionale', 'Crue', 'Nage', 'ATA', '2–10'],
      [b, 'Table personnelle', 'Rencontre', 'Éloquence', 'ATB', '01–00'],
      [a, 'Table régionale', 'Crue', 'Nage', 'ATA', '2–10'],
    ] as const) {
      expect(codexLookupById('effectTableRows', idRangee, bibliotheque, cat)).toMatchObject({
        id: idRangee, group, label, sub, source: { book, page: 7 },
        sections: [{ layout: 'list', rows: [{ t: 'ref', category: 'talents', id: idTalent, label: talent, show: talent }] }],
      });
      expect(categoryByKey('effectTableRows', bibliotheque, cat)?.items.map(({ id }) => id)).toEqual([idRangee]);
    }

    expect(codexLookupById('effectTableRows', idRangee, bibliotheque, vide)).toBeUndefined();
  });

  it('réserve aux catégories déclarées le lookup sous une paire explicite', () => {
    const categorie = categoryByKey('books', atlasB, catalogueB)!;
    expect(categorie.items.map(({ id, label }) => ({ id, label }))).toEqual([{ id: ID_DU_LIVRE, label: 'Atlas B' }]);
    expect(codexLookupById('books', ID_DU_LIVRE, atlasB, catalogueB)).toBe(categorie.items[0]);
    expect(categoryByKey('inconnue', atlasB, catalogueB)).toBeUndefined();
    expect(categoryByKey('constructor', atlasB, catalogueB)).toBeUndefined();
    expect(codexLookupById('__proto__', ID_DU_LIVRE, atlasB, catalogueB)).toBeUndefined();
  });
});
