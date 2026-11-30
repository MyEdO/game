/**
 * Les champs optionnels du def des livres s'affichent sous leur libellé et se vident par le schéma d'enregistrement. #1825
 */
import { describe, it, expect } from 'vitest';
import { inferFields } from './editFields';
import { metaPourFichier, noeudObjet, schemaForFile, validateDataset } from '../../data/schemas/validate';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

const FILE = 'books.json';
const entrees = [
  {
    id: 'livre-de-la-suite', type: 'books', label: 'Livre de la suite', abbr: 'LS',
    language: 'VF', folder: 'Bibliothèque de test', desc: 'Présentation du livre.',
    dir: 'Livre de test', pdf: null, coeur: 'test', teneur: 'mixte', niveauDeSection: 3,
  },
  { id: 'annexe-de-la-suite', type: 'books', label: 'Annexe de la suite', abbr: 'AS', language: null, folder: null },
] satisfies NonNullable<LivreDeTest['books.json']>;
const CAT = catalogueDeTest({ 'books.json': entrees });
/** MÊME régime que l'atelier du Codex (`AtelierDEntree`) — le banc lit le formulaire que l'écran construit. */
const REGIME = { meta: metaPourFichier(FILE), noeud: noeudObjet(schemaForFile(FILE)) };
const CHAMPS = inferFields(entrees, REGIME, CAT);
/**
 * Les champs que l'atelier offre au VIDE : ceux du DEF (`meta`) qu'au moins une entrée ne porte pas.
 * Les clés d'ENVELOPPE en sont EXCLUES, et l'exclusion se MESURE plus bas plutôt que de se croire :
 * leur vide relève de la grammaire de document, pas de ce def — #1830.
 */
const VIDABLES = CHAMPS.filter((c) => c.nullable && REGIME.meta?.[c.key]).map((c) => c.key);
/** Les champs vidables à l'écran que ce banc LAISSE hors de son verdict — nommés, jamais tus. */
const HORS_VERDICT = CHAMPS.filter((c) => c.nullable && !REGIME.meta?.[c.key]).map((c) => c.key);

/** Remplace la valeur de `cle` sur la première entrée qui déclare cette clé. */
const datasetAvec = (cle: string, valeur: unknown): unknown[] => {
  const i = entrees.findIndex((e) => Object.prototype.hasOwnProperty.call(e, cle));
  return entrees.map((e, k) => (k === i ? { ...e, [cle]: valeur } : e));
};

describe('atelier — tout champ optionnel d’un livre se vide par le geste (#1825)', () => {
  it('les livres de la suite sont valides et un nom de fichier PDF sans extension est refusé', () => {
    expect(validateDataset(FILE, entrees, CAT)).toBeNull();
    const [livre, annexe] = entrees;
    expect(validateDataset(FILE, [{ ...livre, pdf: 'livre-de-test' }, annexe], CAT)).not.toBeNull();
  });

  it('le formulaire offre le PDF parmi les champs vidables, et chacun porte un libellé FR (jamais sa clé technique)', () => {
    const champPdf = CHAMPS.find((c) => c.label === REGIME.meta?.pdf?.label);
    expect(champPdf?.nullable).toBe(true);
    for (const cle of VIDABLES) {
      const champ = CHAMPS.find((c) => c.key === cle)!;
      expect(champ.label, `${cle} n’a pas de libellé FR`).not.toBe(cle);
    }
  });

  for (const cle of VIDABLES) {
    it(`VIDER « ${cle} » (\`null\`) est ACCEPTÉ par la porte d’enregistrement`, () => {
      expect(validateDataset(FILE, datasetAvec(cle, null), CAT)).toBeNull();
    });
  }

  it('la TENEUR est un enum NOMMÉ : l’atelier en rend une LISTE, jamais un texte libre', () => {
    const champ = CHAMPS.find((c) => c.key === 'teneur');
    expect(champ?.kind).toBe('select');
    expect(Object.keys(champ?.valeurs ?? {}).length).toBeGreaterThan(1);
    expect(validateDataset(FILE, datasetAvec('teneur', 'valeur-hors-univers'), CAT)).not.toBeNull();
  });

  it('le NIVEAU DE SECTION se saisit en NOMBRE, et l’atelier ne connait AUCUNE propriété de chapitre', () => {
    expect(CHAMPS.find((c) => c.key === 'niveauDeSection')?.kind).toBe('number');
    // Ce qu'on sait des CHAPITRES d'un livre est de l'OUTILLAGE Atlas (`scripts/raw/chapitres.json`) :
    // il n'entre pas dans la donnée de jeu, et n'a donc aucun champ à l'atelier du Compendium.
    expect(CHAMPS.map((c) => c.key).filter((k) => /^chapitres/.test(k))).toEqual([]);
  });

  it('les clés d’ENVELOPPE laissées hors verdict sont NOMMÉES, et leur vide est un ticket (#1830)', () => {
    expect(HORS_VERDICT).toEqual(['desc']);
    expect(validateDataset(FILE, datasetAvec('desc', null), CAT)).not.toBeNull();
  });

  it('une graphie de cœur NON normalisée reste REFUSÉE, et le message nomme la règle', () => {
    const erreur = validateDataset(FILE, datasetAvec('coeur', '5E '), CAT);
    expect(erreur).not.toBeNull();
    expect(erreur).toMatch(/graphie normalisée/);
  });

  it('la chaîne VIDE reste REFUSÉE sur un cœur — vider se dit `null`, pas `""`', () => {
    expect(validateDataset(FILE, datasetAvec('coeur', ''), CAT)).not.toBeNull();
  });
});
