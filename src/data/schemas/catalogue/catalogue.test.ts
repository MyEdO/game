import { describe, it, expect } from 'vitest';
import { collectionDuCatalogue, composer, entreeDuCoeurDe, entreeDe, ouvertParSaRegle, regle, type CleDeListe } from './catalogue';
import { idDObjet } from './objets';
import { DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from './catalogueDeTest.testkit';

const CATALOGUE_VIDE = catalogueDeTest({});
const LIVRE = idDeFixtureSousCatalogue('book', 'livre-de-test', undefined, CATALOGUE_VIDE);
const REGLE = idDeFixtureSousCatalogue('regleOptionnelle', 'regle-du-livre-de-test', undefined, CATALOGUE_VIDE);
const GROUPE = 'groupe-du-livre-de-test';

const REGISTRE: LivreDeTest['reglesOptionnelles.json'] = [
  { id: REGLE, type: 'reglesOptionnelles', label: 'Règle du livre de test', citation: 'LDB 12 l.127', source: { book: LIVRE, page: 1 }, group: 'Test', kind: 'flag', default: false },
];

const GROUPES: LivreDeTest['weaponGroups.json'] = [
  {
    id: GROUPE,
    type: 'weaponGroups',
    label: 'Groupe du livre de test',
    kind: 'inventory',
    source: { book: LIVRE, page: 1 },
    variants: [{ when: { rule: REGLE }, source: { book: LIVRE, page: 2 } }],
  },
];

const LIVRE_DE_TEST: LivreDeTest = { 'reglesOptionnelles.json': REGISTRE, 'weaponGroups.json': GROUPES };

describe('entreeDe — lecture par id dans le catalogue passé', () => {
  it('rend l’entrée déclarée, `undefined` pour un id absent ou nul', () => {
    const cat = catalogueDeTest(LIVRE_DE_TEST);
    expect(entreeDe('reglesOptionnelles', REGLE, cat)?.label).toBe('Règle du livre de test');
    expect(entreeDe('reglesOptionnelles', 'absente', cat)).toBeUndefined();
    expect(entreeDe('reglesOptionnelles', undefined, cat)).toBeUndefined();
  });

  it('un catalogue sans document rend une collection vide à chaque clé', () => {
    const vide = catalogueDeTest({});
    // Chaque rangée de l'espace nomme une collection-liste : c'est la table que lit `collectionDuCatalogue` ; les règles portent le banc.
    const cles = Object.values(DATASET_DE_L_ESPACE).map((d) => d.cle as CleDeListe).filter((cle) => cle !== 'regles');
    expect(cles.length, 'les clés de dataset du catalogue').toBeGreaterThan(0);
    expect(cles.filter((cle) => collectionDuCatalogue(cle, vide).length > 0)).toEqual([]);
    expect(entreeDe('trappings', 'quelconque', vide)).toBeUndefined();
  });
});

describe('regle — le choix de la composition, sinon le défaut du registre', () => {
  it('rend le défaut, puis le choix posé', () => {
    expect(regle(REGLE, catalogueDeTest(LIVRE_DE_TEST))).toBe(false);
    expect(regle(REGLE, catalogueDeTest({ ...LIVRE_DE_TEST, regles: { [REGLE]: true } }))).toBe(true);
  });

  it('un id hors du registre du catalogue LÈVE', () => {
    expect(() => regle(REGLE, catalogueDeTest({ regles: { [REGLE]: true } }))).toThrow(/regle-du-livre-de-test/);
  });
});

describe('ouvertParSaRegle — le filtre d’offre lit la règle du catalogue', () => {
  it('ouverte sans `gatedByRule`, fermée puis ouverte selon sa règle', () => {
    const gatee = { gatedByRule: { id: REGLE } };
    expect(ouvertParSaRegle({}, catalogueDeTest({}))).toBe(true);
    expect(ouvertParSaRegle(gatee, catalogueDeTest(LIVRE_DE_TEST))).toBe(false);
    expect(ouvertParSaRegle(gatee, catalogueDeTest({ ...LIVRE_DE_TEST, regles: { [REGLE]: true } }))).toBe(true);
  });
});

describe('composer — les entrées effectives sous les règles de la composition', () => {
  it('la variante réglée est résolue quand sa règle est choisie, et l’entrée reste', () => {
    expect(entreeDe('weaponGroups', GROUPE, catalogueDeTest(LIVRE_DE_TEST))?.source?.page).toBe(1);
    expect(entreeDe('weaponGroups', GROUPE, catalogueDeTest({ ...LIVRE_DE_TEST, regles: { [REGLE]: true } }))?.source?.page).toBe(2);
  });

  it('recomposer rend une valeur neuve, et sa lecture suit la composition neuve sur la même collection', () => {
    const documents = { 'reglesOptionnelles.json': REGISTRE };
    const avant = catalogueDeTest(documents);
    const apres = catalogueDeTest({ ...documents, regles: { [REGLE]: true } });
    expect(apres).not.toBe(avant);
    expect(regle(REGLE, avant)).toBe(false);
    expect(regle(REGLE, apres)).toBe(true);
  });
});

describe('composer — les variantes du cœur de la partie (#1816)', () => {
  const TRAIT = 'trait-du-coeur-de-test';
  const MANOEUVRE = 'manoeuvre-du-coeur-de-test';
  const OCTROYEE = idDeFixtureSousCatalogue('maneuver', 'manoeuvre-octroyee-de-test', undefined, CATALOGUE_VIDE);
  const source = { book: LIVRE, page: 1 };
  const source5e = { book: LIVRE, page: 9 };
  const bibliotheque = {
    'traits.json': [{
      id: TRAIT, type: 'traits', label: 'Trait du cœur de test', desc: 'Forme de base.', source,
      grantsManeuvers: [{ id: OCTROYEE }],
      variants: [{ when: { coeur: '5e' }, desc: 'Forme du cœur 5e.', source: source5e, grantsManeuvers: [] }],
    }],
    'maneuvers.json': [{
      id: MANOEUVRE, type: 'maneuvers', label: 'Manœuvre du cœur de test', rendu: null, kind: 'souffle',
      activation: 'free', coutEnAvantage: 2, ciblage: 'zone', effects: [], source,
      variants: [{ when: { coeur: '5e' }, activation: 'action', coutEnAvantage: 0, source: source5e }],
    }],
  } satisfies LivreDeTest;
  const sous = (coeur?: '4e' | '5e') => composer(bibliotheque, { regles: {}, ...(coeur ? { coeur } : {}) });

  it('sous le cœur 5e, la variante `{ coeur: "5e" }` d’un trait et d’une manœuvre est l’entrée effective et celle du cœur', () => {
    const cat = sous('5e');
    expect(entreeDe('traits', TRAIT, cat)).toMatchObject({ desc: 'Forme du cœur 5e.', source: source5e, grantsManeuvers: [] });
    expect(entreeDe('maneuvers', MANOEUVRE, cat)).toMatchObject({ activation: 'action', coutEnAvantage: 0, source: source5e, ciblage: 'zone' });
    expect(entreeDuCoeurDe('traits', TRAIT, cat)).toEqual(entreeDe('traits', TRAIT, cat));
    expect(entreeDuCoeurDe('maneuvers', MANOEUVRE, cat)).toEqual(entreeDe('maneuvers', MANOEUVRE, cat));
  });

  it('sous le cœur 4e, et sans cœur, l’entrée est rendue telle quelle', () => {
    for (const cat of [sous('4e'), sous()]) {
      expect(entreeDe('traits', TRAIT, cat)).toBe(bibliotheque['traits.json'][0]);
      expect(entreeDe('maneuvers', MANOEUVRE, cat)).toBe(bibliotheque['maneuvers.json'][0]);
    }
  });
});

describe('profils d’objet sous le catalogue reçu', () => {
  const OBJET = 'objet-prive-de-la-composition';
  const fiche = (page: number, pageRevisee: number): NonNullable<LivreDeTest['trappings.json']>[number] => ({
    id: OBJET, type: 'trappings', label: 'Objet privé de test', accord: 'masculin', categorie: 'trapping',
    subType: null, availability: null, qualities: [], price: null,
    source: { book: LIVRE, page },
    variants: [{ when: { rule: REGLE }, source: { book: LIVRE, page: pageRevisee } }],
  });

  it('retrouve l’origine de chaque profil effectif malgré un id commun', () => {
    const origineA = fiche(1, 2);
    const origineB = fiche(3, 4);
    const a = catalogueDeTest({ ...LIVRE_DE_TEST, 'trappings.json': [origineA], regles: { [REGLE]: true } });
    const b = catalogueDeTest({ ...LIVRE_DE_TEST, 'trappings.json': [origineB], regles: { [REGLE]: true } });
    const effectiveA = entreeDe('trappings', OBJET, a);
    const effectiveB = entreeDe('trappings', OBJET, b);

    expect(effectiveA?.source.page).toBe(2);
    expect(effectiveB?.source.page).toBe(4);
    expect(effectiveA).not.toBe(origineA);
    expect(effectiveB).not.toBe(origineB);
    expect(entreeDuCoeurDe('trappings', OBJET, a)).toBe(origineA);
    expect(entreeDuCoeurDe('trappings', OBJET, b)).toBe(origineB);
    expect(entreeDuCoeurDe('trappings', OBJET, a)).toBe(origineA);
    expect(entreeDuCoeurDe('trappings', OBJET, { ...a })).toBe(origineA);

    const sansVarianteActive = catalogueDeTest({ ...LIVRE_DE_TEST, 'trappings.json': [origineA] });
    expect(entreeDuCoeurDe('trappings', OBJET, sansVarianteActive)).toBe(entreeDe('trappings', OBJET, sansVarianteActive));
    expect(entreeDuCoeurDe('trappings', OBJET, sansVarianteActive)).toBe(origineA);
    expect(entreeDuCoeurDe('trappings', 'objet-inconnu', a)).toBeUndefined();
  });

  it('valide un id privé seulement dans le catalogue qui le déclare', () => {
    const present = catalogueDeTest({ ...LIVRE_DE_TEST, 'trappings.json': [fiche(1, 2)] });
    const absent = catalogueDeTest(LIVRE_DE_TEST);
    expect(idDObjet(OBJET, present)).toBe(OBJET);
    expect(idDObjet(OBJET, absent)).toBeUndefined();
    expect(idDObjet(undefined, present)).toBeUndefined();
    expect(idDObjet(OBJET, present)).toBe(OBJET);
  });
});
