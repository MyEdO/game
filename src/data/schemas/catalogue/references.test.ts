import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { parserSousCatalogue, porteurDeLaManoeuvre } from './references';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from './catalogueDeTest.testkit';
import { idDe, type PorteeLocale, recordDIds, ref, refOuSpec, refs, reperesDuParse } from '../grammaire/ref';
import { refMorte, refMorteLocale, sousLeCatalogue } from '../grammaire/lectures-d-ids';
import { catalogueSpecs, idsDe, idsDeLEspaceSous, refusDeLEntree, refusDeSpec } from './ids';
import { traitInstanceSchema } from '../grammaire/reference';
import { listeCle, ouvrirPortees } from '../grammaire/collection-cle';
import { CIBLE_D_APPARTENANCE } from '../grammaire/sousListes';
import { schema as schemaDesGroupes } from '../defs/creatures/groups';
import { schema as schemaDesNiveaux } from '../defs/personnages/careerLevels';
import { licencesDeGuildeSchema } from '../defs/commerce/merchants';

const CAT_VIDE = catalogueDeTest({});
const LIVRE = idDeFixtureSousCatalogue('book', 'livre-de-test', undefined, CAT_VIDE);
const GROUPE = 'groupe-du-livre-de-test';
const GROUPE_RELATIF = 'groupe-relatif-du-livre-de-test';
const ARME = 'arme-du-livre-de-test';
const INVENTAIRE = 'inventaire-du-livre-de-test';
const ID_MORT = 'id-mort-du-livre-de-test';

const GROUPES: LivreDeTest['groups.json'] = [
  { id: GROUPE, type: 'groups', label: 'Groupe du livre de test' },
  { id: GROUPE_RELATIF, type: 'groups', label: 'Groupe relatif du livre de test', relatif: 'engagesAvecPorteur' },
];

const GROUPES_D_ARMES: LivreDeTest['weaponGroups.json'] = [
  { id: ARME, type: 'weaponGroups', label: 'Arme du livre de test', kind: 'weapon', combat: 'melee', rendu: { id: idDeFixtureSousCatalogue('rendu', 'arme-blanche', undefined, CAT_VIDE) }, source: { book: LIVRE, page: 1 } },
  { id: INVENTAIRE, type: 'weaponGroups', label: 'Inventaire du livre de test', kind: 'inventory', source: { book: LIVRE, page: 1 } },
];

const CAT = catalogueDeTest({ 'groups.json': GROUPES, 'weaponGroups.json': GROUPES_D_ARMES });

/** La levée d'une lecture d'ids hors de la fenêtre d'un catalogue (`grammaire/ref.ts`). */
const HORS_FENETRE = /Lecture d’ids hors de la fenêtre d’un catalogue/;

/** Les fautes d'un parse refusé, en `{ path, message }`. */
function fautes(r: z.ZodSafeParseResult<unknown>) {
  expect(r.success).toBe(false);
  return r.error!.issues.map(({ path, message }) => ({ path, message }));
}

describe('parserSousCatalogue — le parse, chaque id jugé contre le catalogue passé', () => {
  it('accepte une référence vivante du catalogue, absente de l’index des ids', () => {
    const r = parserSousCatalogue(ref('groupe'), { id: GROUPE }, CAT);
    expect(r).toEqual({ success: true, data: { id: GROUPE } });
  });

  it('refuse un id mort, à son path, avec le message de sa feuille', () => {
    expect(fautes(parserSousCatalogue(z.strictObject({ cible: ref('groupe') }), { cible: { id: ID_MORT } }, CAT))).toEqual([
      { path: ['cible', 'id'], message: refMorte('groupe', ID_MORT) },
    ]);
  });

  it('refuse une clé de record morte, au path de la clé', () => {
    expect(fautes(parserSousCatalogue(recordDIds('groupe', z.number()), { [GROUPE]: 1, [ID_MORT]: 2 }, CAT))).toEqual([
      { path: [ID_MORT], message: refMorte('groupe', ID_MORT) },
    ]);
  });

  it('refuse un id hors de sa sous-liste MARQUÉE', () => {
    expect(fautes(parserSousCatalogue(refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }), [GROUPE, GROUPE_RELATIF], CAT))).toEqual([
      { path: [1], message: refusDeLEntree('groupe', CIBLE_D_APPARTENANCE, GROUPES[1], CAT) },
    ]);
  });

  it('refuse un id hors de sa sous-liste DISCRIMINÉE', () => {
    expect(parserSousCatalogue(idDe('weaponGroup', 'weapon'), ARME, CAT).success).toBe(true);
    expect(fautes(parserSousCatalogue(idDe('weaponGroup', 'weapon'), INVENTAIRE, CAT))).toEqual([
      { path: [], message: refusDeLEntree('weaponGroup', 'weapon', { id: INVENTAIRE }, CAT) },
    ]);
  });

  it('un VOCABULAIRE du moteur se lit au code, et refuse un id inconnu', () => {
    expect(parserSousCatalogue(idDe('son'), 'arc', catalogueDeTest({})).success).toBe(true);
    expect(fautes(parserSousCatalogue(idDe('son'), ID_MORT, catalogueDeTest({})))).toEqual([{ path: [], message: refMorte('son', ID_MORT) }]);
  });

  it('UNION : la branche qui vaut sous le catalogue est celle que le parse choisit', () => {
    const union = z.union([z.strictObject({ x: idDe('groupe') }), z.strictObject({ x: idDe('weaponGroup') })]);
    expect(parserSousCatalogue(union, { x: GROUPE }, CAT)).toEqual({ success: true, data: { x: GROUPE } });
    expect(parserSousCatalogue(union, { x: ARME }, CAT)).toEqual({ success: true, data: { x: ARME } });
    expect(parserSousCatalogue(union, { x: ID_MORT }, CAT).success).toBe(false);
  });

  it('le lecteur est BORNÉ à l’appel : hors de lui le parse ordinaire LÈVE, après un parse, une imbrication et une levée', () => {
    const feuille = idDe('groupe');
    expect(parserSousCatalogue(feuille, GROUPE, CAT).success).toBe(true);
    expect(() => feuille.safeParse(GROUPE)).toThrow(HORS_FENETRE);
    const vide = catalogueDeTest({ 'groups.json': [] });
    expect(sousLeCatalogue(() => new Set([GROUPE]), CAT, () => [parserSousCatalogue(feuille, GROUPE, vide).success, feuille.safeParse(GROUPE).success])).toEqual([false, true]);
    expect(() => feuille.safeParse(GROUPE)).toThrow(HORS_FENETRE);
    expect(() => sousLeCatalogue(() => new Set(), CAT, () => { throw new Error('levée du livre de test'); })).toThrow('levée du livre de test');
    expect(() => feuille.safeParse(GROUPE), 'hors fenêtre après la levée').toThrow(HORS_FENETRE);
  });

  it('une faute de FORME reste refusée, à son path', () => {
    expect(fautes(parserSousCatalogue(ref('groupe'), { id: 3 }, CAT)).map((f) => f.path)).toEqual([['id']]);
  });

  it('une entrée et une seconde qui la référence, créées sur une bibliothèque candidate, sont acceptées sans `npm run gen`', () => {
    const candidate: LivreDeTest['groups.json'] = [...GROUPES, { id: 'groupe-composite-du-livre-de-test', type: 'groups', label: 'Composite', inclut: [idDeFixtureSousCatalogue('groupe', GROUPE, undefined, CAT_VIDE)] }];
    expect(parserSousCatalogue(schemaDesGroupes, candidate, CAT_VIDE).success, 'le catalogue vide ne déclare pas le groupe inclus').toBe(false);
    expect(parserSousCatalogue(schemaDesGroupes, candidate, catalogueDeTest({ 'groups.json': candidate })).success).toBe(true);
  });
});

const CARRIERE = 'carriere-du-livre-de-test';
const OBJET = 'objet-du-livre-de-test';
const COMPETENCE = 'competence-du-livre-de-test';
const COMPETENCE_OUVERTE = 'competence-ouverte-du-livre-de-test';
const SPECIALISATION = 'specialisation-du-livre-de-test';
const TRAIT_A_INDICE = 'trait-a-indice-du-livre-de-test';
/** Les éléments d'une portée locale du livre de test. */
const ELEMENTS: PorteeLocale = { collection: 'elements', catalogue: 'éléments du livre de test' };

describe('parserSousCatalogue — les lectures d’ids des defs et les décisions de portée suivent le catalogue passé', () => {
  it('`lire.catalogue(…).ids()` d’un def voit une carrière présente SEULEMENT au catalogue', () => {
    const cat = catalogueDeTest({ 'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière du livre de test', class: { id: idDeFixtureSousCatalogue('classe', 'classe-du-livre-de-test', undefined, CAT_VIDE) }, source: { book: LIVRE, page: 1 } }] });
    const fautesDeLaCarriere = (r: z.ZodSafeParseResult<unknown>) => (r.success ? [] : r.error.issues.filter((i) => i.message.includes(`« ${CARRIERE} »`)));
    expect(fautesDeLaCarriere(parserSousCatalogue(schemaDesNiveaux, [], cat))).toHaveLength(1);
    expect(fautesDeLaCarriere(parserSousCatalogue(schemaDesNiveaux, [], CAT_VIDE)), 'le catalogue vide ne déclare aucune carrière').toEqual([]);
  });

  it('`lire.catalogue(…).ids()` d’un marchand voit un objet présent SEULEMENT au catalogue', () => {
    const cat = catalogueDeTest({ 'trappings.json': [{ id: OBJET, type: 'trappings', label: 'Objet du livre de test', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: { book: LIVRE, page: 1 } }] });
    expect(fautes(parserSousCatalogue(licencesDeGuildeSchema, [{ id: OBJET }], cat))).toEqual([
      { path: [0, 'id'], message: `« ${OBJET} » ne désigne pas une licence de Guilde identifiée.` },
    ]);
  });

  it('`idsDe` trouve le groupe uniquement dans le catalogue qui le déclare', () => {
    expect(idsDe('groupe', CAT).has(GROUPE)).toBe(true);
    expect(idsDe('groupe', CAT_VIDE).has(GROUPE)).toBe(false);
  });

  it('une spécialisation et une capacité de Trait se jugent sur les entrées du catalogue passé, absentes de l’index', () => {
    const cat = catalogueDeTest({
      'skills.json': [
        { id: COMPETENCE, type: 'skills', label: 'Compétence du livre de test', characteristic: 'dexterite', acces: 'base', specs: [{ id: SPECIALISATION, label: 'Spécialisation du livre de test' }], source: { book: LIVRE, page: 1 } },
        { id: COMPETENCE_OUVERTE, type: 'skills', label: 'Compétence ouverte du livre de test', characteristic: 'dexterite', acces: 'base', specsOpen: true, source: { book: LIVRE, page: 1 } },
      ],
      'traits.json': [{ id: TRAIT_A_INDICE, type: 'traits', label: 'Trait à Indice du livre de test', indice: { label: 'Indice' }, source: { book: LIVRE, page: 1 } }],
    });
    expect(parserSousCatalogue(refOuSpec('skill'), { id: COMPETENCE, spec: SPECIALISATION }, cat).error?.issues, 'spécialisation du catalogue').toBeUndefined();
    expect(parserSousCatalogue(refOuSpec('skill'), { id: COMPETENCE_OUVERTE, spec: 'texte libre du livre de test' }, cat).error?.issues, 'entrée ouverte').toBeUndefined();
    expect(parserSousCatalogue(traitInstanceSchema, { id: TRAIT_A_INDICE, plage: { min: 1, max: 3 } }, cat).error?.issues, 'capacité `indice`').toBeUndefined();
  });

  it('une feuille à `{ portee }` JUGE un id absent de l’index, présent au catalogue : il n’est pas pris pour local', () => {
    const feuille = idDe('groupe', CIBLE_D_APPARTENANCE, { portee: ELEMENTS });
    expect(fautes(parserSousCatalogue(feuille, GROUPE_RELATIF, CAT))).toEqual([{ path: [], message: refusDeLEntree('groupe', CIBLE_D_APPARTENANCE, GROUPES[1], CAT) }]);
  });

  it('l’ouvreur d’une portée laisse au catalogue un id absent de l’index, présent au catalogue', () => {
    const element = z.strictObject({ id: z.string() });
    const ouvert = ouvrirPortees(z.strictObject({ elements: listeCle(element, 'id'), cible: idDe('groupe', undefined, { portee: ELEMENTS }) }), [ELEMENTS]);
    expect(parserSousCatalogue(ouvert, { elements: [], cible: GROUPE }, CAT).success).toBe(true);
    expect(fautes(parserSousCatalogue(ouvert, { elements: [], cible: ID_MORT }, CAT))).toEqual([{ path: ['cible'], message: refMorteLocale(ELEMENTS, ID_MORT) }]);
  });

  it('`recordDIds(…, { portee })` pose le repère d’une clé absente de l’index, présente au lecteur', () => {
    const record = recordDIds('groupe', z.number(), undefined, { portee: ELEMENTS });
    expect(sousLeCatalogue(() => new Set([GROUPE]), CAT, () => reperesDuParse(record, { [GROUPE]: 1 }))).toEqual([{ path: [GROUPE], type: 'groupe', parCle: true }]);
  });
});

it('porteurDeLaManoeuvre retrouve le trait et sa prose dans chaque catalogue', () => {
  const id = idDeFixtureSousCatalogue('maneuver', 'manoeuvre-du-livre-de-test', undefined, CAT_VIDE);
  const source = { book: LIVRE, page: 1 };
  const manoeuvres: LivreDeTest['maneuvers.json'] = [
    { id, type: 'maneuvers', rendu: null, label: 'Manœuvre du livre', kind: 'arme', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], stake: 'Enjeu de la manœuvre.', source },
  ];
  const catalogueAvecTrait = (idTrait: string, desc: string) => catalogueDeTest({
    'maneuvers.json': manoeuvres,
    'traits.json': [{ id: idTrait, type: 'traits', label: 'Trait du livre', desc, grantsManeuvers: [{ id }], source }],
  });
  const a = catalogueAvecTrait('trait-du-livre-a', 'Prose du livre A.');
  const b = catalogueAvecTrait('trait-du-livre-b', 'Prose du livre B.');
  expect(porteurDeLaManoeuvre(id, a)).toMatchObject({ id: 'trait-du-livre-a', desc: 'Prose du livre A.' });
  expect(porteurDeLaManoeuvre(id, b)).toMatchObject({ id: 'trait-du-livre-b', desc: 'Prose du livre B.' });
  expect(porteurDeLaManoeuvre(id, a)).toMatchObject({ id: 'trait-du-livre-a', desc: 'Prose du livre A.' });
  expect(porteurDeLaManoeuvre(id, catalogueDeTest({ 'maneuvers.json': manoeuvres }))).toBeUndefined();
});

describe('lecteurDe — une suite nichée d’un vocabulaire n’est aucun espace (#5256)', () => {
  const SON = idDeFixtureSousCatalogue('son', 'son-de-la-fixture-5256', undefined, CAT_VIDE);
  it('les `specs` d’un id d’un vocabulaire se lisent `undefined`, sans lever', () => {
    expect(idsDeLEspaceSous(`vocabulaire:sons#[${SON}].specs`, CAT)).toBeUndefined();
  });
  it('chaque id d’un type à espace-vocabulaire n’a aucune spécialisation, et refuse toute spécialisation', () => {
    for (const son of idsDe('son', CAT)) {
      expect(catalogueSpecs('son', son, CAT), son).toEqual([]);
      expect(refusDeSpec('son', son, 'spec-de-la-fixture-5256', CAT), son).toBe('nonSpecialisable');
    }
  });
});
