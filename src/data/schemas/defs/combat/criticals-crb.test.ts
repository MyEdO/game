/** Contrat des bandes et de la cellule de texte de CRB 038 l.100-198, sans emprunter une entrée de livre. */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { validateDataset } from '../../validate';
import { file, schema } from './criticals';
import { parserSousCatalogue } from '../../catalogue/references';

const book = 'livre-de-test';
const source = { book, page: 1 };
const cat = catalogueDeTest({
  'books.json': [{ id: book, type: 'books', label: 'Livre de test', abbr: 'LT', dir: 'Livre du test', language: null, folder: null }],
});
const cellule = (row: string) => ({
  book, ch: '01', parts: [{ kind: 'cellule', sec: 'table', secOcc: 1, row, col: 'Effet', sum: '0000000000000000' }],
});
const doc = { id: 'critique-du-test', type: 'criticals', jeu: 'crb', label: 'Table de test', localisation: 'bras', die: { n: 1, sides: 100 }, source };
const premiere = { id: 'debut', min: null, max: 30, source, label: 'Début' };
const derniere = { id: 'fin', min: 31, max: null, source, label: 'Fin' };
const fin = { ...derniere, descRef: cellule('Fin') };
const debut = { ...premiere, descRef: cellule('Début') };
const verifier = (...entries: unknown[]) => validateDataset(file, [{ ...doc, entries }], cat);

describe('Critiques — la table choisit les bornes, la rangée porte la prose', () => {
  it('le CRB admet les deux bouts ouverts dans les deux ordres, sans trou ni chevauchement', () => {
    expect(verifier(debut, fin)).toBeNull();
    expect(verifier(fin, debut)).toBeNull();
    expect(verifier({ ...debut, min: 1 }, fin)).toMatch(/borne basse/);
    expect(verifier(debut, { ...fin, max: 100 })).toMatch(/borne haute/);
    expect(verifier(debut, { ...fin, min: 32 })).toMatch(/au lieu de 31/);
    expect(verifier(debut, { ...fin, min: 30 })).toMatch(/chevauche/);
  });

  it('une seule cellule du livre cité, sans recopie', () => {
    expect(verifier(premiere, fin)).toMatch(/texte obligatoire/);
    expect(verifier({ ...premiere, desc: 'Recopie' }, fin)).toMatch(/cellule/);
    expect(verifier({ ...debut, desc: 'Recopie' }, fin)).toMatch(/texte en double/);
    expect(verifier({ ...debut, descRef: { ...debut.descRef, parts: [...debut.descRef.parts, ...fin.descRef.parts] } }, fin)).toMatch(/cellule/);
    expect(verifier({ ...debut, descRef: { ...debut.descRef, book: 'autre-livre' } }, fin)).not.toBeNull();
  });

  it.each(['ldb', 'aa'])('le jeu %s garde son plancher numérique et sa prose inline', (jeu) => {
    const table = (min: number | null) => [{ ...doc, jeu, entries: [
      { ...premiere, min, desc: 'Premier texte' },
      { ...derniere, max: jeu === 'aa' ? null : 100, desc: 'Dernier texte' },
    ] }];
    expect(parserSousCatalogue(schema, table(1), cat).success).toBe(true);
    expect(validateDataset(file, table(null), cat)).toMatch(/borne basse requise/);
  });
});
