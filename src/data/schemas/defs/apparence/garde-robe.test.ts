/**
 * #3114, #3113, #3111 — ce que le SCHÉMA de `garde-robe.json` tient au parse : une pièce d'accessoire nomme son
 * emplacement de montage, un ensemble habille UNE chose qu'aucun autre n'habille, toute référence
 * interne (emplacement, pièces) résout dans sa sous-liste, l'id d'une tête est celui d'une race de rendu et
 * aucune autre ligne ne porte un id de race, une tête ou une coiffure ne porte aucune clé de charge, les
 * espèces jouables ont chacune leur tête, un emblème porte un document SVG complet à `viewBox` carré, un corps son dessin
 * au repère de la figurine, son point de tête et son sommet (#6433), seule une pièce
 * d'armure couvre des localisations, une tenue habille une carrière et un culte de manière unique (#3456, #5408).
 */
import { describe, expect, it } from 'vitest';
import { cleDHabille, schema, type HabilleDEnsemble, type TenueId } from './garde-robe';
import { schema as schemaDesRaces } from './raceAppearance';
import gardeRobeJson from '../../../garde-robe.json';
import raceAppearanceJson from '../../../raceAppearance.json';
import speciesJson from '../../../species.json';
import { findCoiffureById, findEnsembleParHabille, findPieceById, findTeteById, gardeRobe } from '../../../index';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { idDeFixture } from '../../../idDeFixture.testkit';

type Entree = { id: string; [k: string]: unknown };

const TETE = '<svg viewBox="-20 -30 40 40"></svg>', COIFFURE = '<svg viewBox="-20 -30 40 60"></svg>', FIGURINE = '<svg viewBox="-50 -130 100 150"></svg>';
const SOURCE = { book: 'livre-de-test', page: 1 };
const piece = (id: string) => idDeFixture('gardeRobe', id, 'piece');
const CARRIERE = idDeFixture('career', 'carriere-de-test'), DIEU = idDeFixture('god', 'dieu-de-test');
const objet = (id: string): NonNullable<LivreDeTest['trappings.json']>[number] =>
  ({ id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE });

/** La garde-robe de la suite : une ligne valide de chaque nature qu'un cas retouche. */
const GARDE_ROBE: NonNullable<LivreDeTest['garde-robe.json']> = [
  { id: 'race-de-test', type: 'garde-robe', label: 'Tête', kind: 'tete', svg: TETE, sommet: -10 },
  { id: 'autre-race-de-test', type: 'garde-robe', label: 'Autre tête', kind: 'tete', svg: TETE, sommet: -10 },
  { id: 'crane-rase-de-test', type: 'garde-robe', label: 'Crâne rasé', kind: 'coiffure' },
  { id: 'crete-de-test', type: 'garde-robe', label: 'Crête', kind: 'coiffure', svg: COIFFURE, sommet: -12 },
  { id: 'moustache-de-test', type: 'garde-robe', label: 'Moustache', kind: 'coiffure', svg: COIFFURE, sommet: -2 },
  { id: 'emplacement-de-test', type: 'garde-robe', label: 'Emplacement', kind: 'emplacement' },
  { id: 'insigne-de-test', type: 'garde-robe', label: 'Insigne', kind: 'piece', categorie: 'accessoire', emplacement: { id: idDeFixture('gardeRobe', 'emplacement-de-test', 'emplacement') }, rang: 70 },
  { id: 'chemise-de-test', type: 'garde-robe', label: 'Chemise', kind: 'piece', categorie: 'vetement', rang: 20, dessins: { torse: FIGURINE } },
  { id: 'casque-de-test', type: 'garde-robe', label: 'Casque', kind: 'piece', categorie: 'armure', rang: 20, localisations: ['tete'] },
  { id: 'bonnet-de-test', type: 'garde-robe', label: 'Bonnet', kind: 'piece', categorie: 'vetement', rang: 10, dessins: { tete: COIFFURE }, sommet: -13 },
  { id: 'bottes-de-test', type: 'garde-robe', label: 'Bottes', kind: 'piece', categorie: 'vetement', rang: 20 },
  { id: 'gants-de-test', type: 'garde-robe', label: 'Gants', kind: 'piece', categorie: 'vetement', rang: 20 },
  { id: 'ceinture-de-test', type: 'garde-robe', label: 'Ceinture', kind: 'piece', categorie: 'vetement', rang: 40 },
  { id: 'bottines-de-test', type: 'garde-robe', label: 'Bottines', kind: 'variante', piece: { id: piece('bottes-de-test') } },
  { id: 'autres-bottines-de-test', type: 'garde-robe', label: 'Autres bottines', kind: 'variante', piece: { id: piece('bottes-de-test') }, dessins: { jambes: FIGURINE } },
  { id: 'cordeliere-de-test', type: 'garde-robe', label: 'Cordelière', kind: 'variante', piece: { id: piece('ceinture-de-test') } },
  { id: 'tenue-par-defaut-de-test', type: 'garde-robe', label: 'Tenue par défaut', kind: 'tenue', parDefaut: true },
  { id: 'uniforme-de-test', type: 'garde-robe', label: 'Uniforme', kind: 'tenue', carrieres: [CARRIERE] },
  { id: 'ensemble-par-defaut-de-test', type: 'garde-robe', label: 'Ensemble par défaut', kind: 'ensemble', habille: { type: 'tenue', id: 'tenue-par-defaut-de-test' }, pieces: [piece('chemise-de-test')] },
  { id: 'ensemble-de-l-uniforme', type: 'garde-robe', label: 'Ensemble de l’uniforme', kind: 'ensemble', habille: { type: 'tenue', id: 'uniforme-de-test' }, pieces: [piece('chemise-de-test')] },
  { id: 'ensemble-des-bottes', type: 'garde-robe', label: 'Ensemble des bottes', kind: 'ensemble', habille: { type: 'trapping', id: 'objet-bottes' }, pieces: [piece('bottes-de-test')] },
  { id: 'ensemble-des-gants', type: 'garde-robe', label: 'Ensemble des gants', kind: 'ensemble', habille: { type: 'trapping', id: 'objet-gants' }, pieces: [piece('gants-de-test')] },
  { id: 'embleme-de-test', type: 'garde-robe', label: 'Emblème', kind: 'embleme', svg: '<svg viewBox="0 0 8 8"></svg>' },
];

/** Le catalogue de la suite, sa garde-robe suivie des lignes `ajouts`. */
const catalogueAvecPieces = (ajouts: NonNullable<LivreDeTest['garde-robe.json']>) => catalogueDeTest({
  'garde-robe.json': [...GARDE_ROBE, ...ajouts],
  'raceAppearance.json': ['race-de-test', 'autre-race-de-test'].map((id) => ({ id, type: 'raceAppearance', label: id, gabarit: { id: idDeFixture('gabarit', 'gabarit-de-test') } })),
  'gabarits.json': [{ id: 'gabarit-de-test', type: 'gabarits', label: 'Gabarit', sl: 1.2, st: 1.1, legs: 0.9 }],
  'trappings.json': [objet('objet-bottes'), objet('objet-gants')],
  'careers.json': [{ id: 'carriere-de-test', type: 'careers', label: 'Carrière', desc: 'Carrière de test.', class: { id: idDeFixture('classe', 'classe-de-test') }, source: SOURCE }],
  'gods.json': [{ id: 'dieu-de-test', type: 'gods', label: 'Dieu', blessings: [], miracles: [], associatedSkills: [], grantGroups: [], source: SOURCE }],
});
const CAT = catalogueAvecPieces([]);

const avec = (id: string, champs: Record<string, unknown>): Entree[] => {
  const doc: Entree[] = [...structuredClone(GARDE_ROBE)];
  Object.assign(doc.find((e) => e.id === id)!, champs);
  return doc;
};
const refus = (doc: unknown, cat = CAT): string => {
  const r = parserSousCatalogue(schema, doc, cat);
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

describe('garde-robe.json — têtes, coiffures, emplacements, pièces, ensembles, emblèmes, corps (#3114, #3113, #3111, #6433)', () => {
  it('le document réel parse', () => {
    const r = parserSousCatalogue(schema, gardeRobeJson, catalogueDuProcessus());
    expect(r.success, r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join('\n')).toBe(true);
  });

  it('la garde-robe de la suite parse', () => {
    const r = parserSousCatalogue(schema, GARDE_ROBE, CAT);
    expect(r.success, r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join('\n')).toBe(true);
  });

  it('une pièce d’accessoire sans emplacement est refusée', () => {
    expect(refus(avec('insigne-de-test', { emplacement: undefined }))).toMatch(/pièce d’accessoire « insigne-de-test » EXIGE son emplacement/);
  });

  it('un vêtement peut habiller un emplacement, alors qu’une armure couvre des localisations', () => {
    const cat = CAT;
    expect(parserSousCatalogue(schema, avec('chemise-de-test', { emplacement: { id: 'emplacement-de-test' } }), cat).success).toBe(true);
    expect(refus(avec('casque-de-test', { emplacement: { id: 'emplacement-de-test' } }))).toMatch(/« casque-de-test » ne porte aucun emplacement/);
  });

  it('un emplacement inconnu est refusé', () => {
    expect(refus(avec('insigne-de-test', { emplacement: { id: 'nombril' } }))).toMatch(/« nombril » est hors de la sous-liste « emplacement »/);
  });

  it('un emplacement qui vise une pièce est refusé', () => {
    expect(refus(avec('insigne-de-test', { emplacement: { id: 'casque-de-test' } }))).toMatch(/« casque-de-test » est hors de la sous-liste « emplacement »/);
  });

  it('un `habille` d’un type hors objet/tenue, ou à clé en trop, est refusé', () => {
    for (const type of ['prop', 'apparence']) expect(refus(avec('ensemble-des-bottes', { habille: { id: 'objet-bottes', type } }))).toMatch(/type de référence absent ou inconnu/);
    refus(avec('ensemble-des-bottes', { habille: { id: 'objet-bottes', type: 'trapping', appearance: 'objet-bottes' } }));
  });

  it('un `habille` de tenue résout dans la sous-liste `tenue` de la garde-robe, et elle seule', () => {
    expect(refus(avec('ensemble-de-l-uniforme', { habille: { id: 'ensemble-des-gants', type: 'tenue' } }))).toMatch(/« ensemble-des-gants » est hors de la sous-liste « tenue »/);
    expect(refus(avec('ensemble-de-l-uniforme', { habille: { id: 'casque-de-test', type: 'tenue' } }))).toMatch(/« casque-de-test » est hors de la sous-liste « tenue »/);
  });

  it('un `habille` qui ne résout pas dans l’espace de son type est refusé', () => {
    expect(refus(avec('ensemble-des-bottes', { habille: { id: 'objet-absent', type: 'trapping' } }))).toMatch(/« objet-absent » est absent du catalogue des objets/);
  });

  it('deux ensembles qui habillent la même chose sont refusés, quels que soient leurs ids', () => {
    expect(refus(avec('ensemble-des-bottes', { habille: { id: 'objet-gants', type: 'trapping' } }))).toMatch(/les ensembles « ensemble-des-bottes » et « ensemble-des-gants » habillent tous deux \{ id: « objet-gants », type: « trapping » \}/);
    const r = parserSousCatalogue(schema, avec('ensemble-des-bottes', { id: 'autre-ensemble-de-test' }), CAT);
    expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
  });

  it('le doublon de `habille` se localise sur le `habille` du second ensemble', () => {
    const doc = avec('ensemble-des-bottes', { habille: { id: 'objet-gants', type: 'trapping' } });
    const second = Math.max(...['ensemble-des-bottes', 'ensemble-des-gants'].map((id) => doc.findIndex((e) => e.id === id)));
    const r = parserSousCatalogue(schema, doc, CAT);
    const issue = r.success ? undefined : r.error.issues.find((i) => i.message.includes('habillent tous deux'));
    expect(issue?.path).toEqual([second, 'habille']);
  });

  it('`cleDHabille` distingue deux couples `{ type, id }` distincts, et eux seuls', () => {
    const objet = idDeFixture('trapping', 'objet-de-test'), homonyme = 'id-partage-de-test';
    const couples: HabilleDEnsemble[] = [
      { id: objet, type: 'trapping' },
      { id: idDeFixture('trapping', homonyme), type: 'trapping' },
      { id: idDeFixture('trapping', 'autre-objet-de-test'), type: 'trapping' },
      { id: idDeFixture('gardeRobe', homonyme, 'tenue'), type: 'tenue' },
    ];
    expect(new Set(couples.map(cleDHabille)).size).toBe(couples.length);
    expect(cleDHabille({ id: objet, type: 'trapping' })).toBe(cleDHabille(couples[0]));
  });

  it('`findEnsembleParHabille` résout tout ensemble par son `habille`, et rien d’un autre type au même id', () => {
    for (const e of gardeRobe) {
      if (e.kind !== 'ensemble') continue;
      expect(findEnsembleParHabille(e.habille), e.id).toBe(e);
      const autreType = { id: e.habille.id, type: e.habille.type === 'tenue' ? 'trapping' : 'tenue' } as HabilleDEnsemble;
      const autre = findEnsembleParHabille(autreType);
      expect(autre && cleDHabille(autre.habille), e.id).toBe(autre && cleDHabille(autreType));
      expect(autre, e.id).not.toBe(e);
    }
  });

  it('seule une pièce d’armure couvre des localisations, sans en répéter aucune (#3456)', () => {
    expect(refus(avec('chemise-de-test', { localisations: ['corps'] }))).toMatch(/« chemise-de-test » n’est pas une armure/);
    expect(refus(avec('casque-de-test', { localisations: ['tete', 'tete'] }))).toMatch(/« casque-de-test » répète tete/);
    expect(refus(avec('casque-de-test', { localisations: ['nuque'] }))).toBeTruthy();
  });

  it('une carrière et son culte désignent au plus une tenue', () => {
    const id = 'uniforme-de-test';
    expect(refus(avec(id, { carrieres: ['astronaute'] }))).toBeTruthy();
    const tenue = 'uniforme-bis' as TenueId;
    const ajouts = [
      { id: tenue, type: 'garde-robe', label: 'Uniforme bis', kind: 'tenue', carrieres: [CARRIERE], dieux: [DIEU] },
      { id: 'ensemble-de-test', type: 'garde-robe', label: 'Ensemble de test', kind: 'ensemble',
        habille: { type: 'tenue', id: tenue }, pieces: [piece('chemise-de-test')] },
    ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
    const cat = catalogueAvecPieces(ajouts);
    const avecCulte = [...GARDE_ROBE, ...ajouts];
    const r = parserSousCatalogue(schema, avecCulte, cat);
    expect(r.success, r.success ? '' : r.error.message).toBe(true);
    const duplique = [...avec(id, { dieux: ['dieu-de-test'] }), ...ajouts];
    expect(refus(duplique, cat)).toMatch(/la carrière « carriere-de-test » au culte « dieu-de-test » a deux tenues, « uniforme-de-test » et « uniforme-bis »/);
  });

  it('une tenue varie toute pièce, de son ensemble ou d’une armure, chacune par une de ses variantes (#6434)', () => {
    const tenue = 'tenue-variee' as TenueId;
    const lignes = (variantesPieces: Record<string, { id: string }>) => [
      { id: tenue, type: 'garde-robe', label: 'Tenue variée', kind: 'tenue', variantesPieces },
      { id: 'ensemble-de-la-tenue-variee', type: 'garde-robe', label: 'Tenue variée', kind: 'ensemble', habille: { type: 'tenue', id: tenue }, pieces: [piece('bottes-de-test')] },
    ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
    const cat = catalogueAvecPieces(lignes({}));
    const r = parserSousCatalogue(schema, [...GARDE_ROBE, ...lignes({ 'bottes-de-test': { id: 'bottines-de-test' }, 'ceinture-de-test': { id: 'cordeliere-de-test' } })], cat);
    expect(r.success, r.success ? '' : r.error.message).toBe(true);
    expect(refus([...GARDE_ROBE, ...lignes({ 'bottines-de-test': { id: 'autres-bottines-de-test' } })], cat)).toMatch(/« bottines-de-test » est hors de la sous-liste « piece »/);
    expect(refus([...GARDE_ROBE, ...lignes({ 'bottes-de-test': { id: 'cordeliere-de-test' } })], cat)).toMatch(/« cordeliere-de-test » est une variante de « ceinture-de-test », pas de « bottes-de-test »/);
  });

  it('une tenue de culte exige sa carrière, un dieu du catalogue et un ensemble', () => {
    expect(refus(avec('uniforme-de-test', { carrieres: undefined, dieux: ['dieu-de-test'] }))).toMatch(/porte un culte sans carrière/);
    expect(refus(avec('uniforme-de-test', { dieux: ['culte-inconnu'] }))).toMatch(/« culte-inconnu » est absent du catalogue des dieux/);
    expect(refus(GARDE_ROBE.filter((e) => e.id !== 'ensemble-de-l-uniforme'))).toMatch(/aucun ensemble n’habille la tenue « uniforme-de-test »/);
  });

  it('une pièce inconnue dans un ensemble est refusée', () => {
    expect(refus(avec('ensemble-des-gants', { pieces: ['moufles'] }))).toMatch(/« moufles » est hors de la sous-liste « piece »/);
  });

  it('un ensemble qui répète une pièce est refusé', () => {
    expect(refus(avec('ensemble-des-gants', { pieces: ['gants-de-test', 'gants-de-test'] }))).toMatch(/répète gants-de-test/);
  });

  it('une pièce sans catégorie est refusée', () => {
    expect(refus(avec('casque-de-test', { categorie: undefined }))).toMatch(/« casque-de-test » \(kind « piece »\) exige « categorie »/);
  });

  it('une tête à l’id d’une race de rendu, dessinée, et une coiffure sans dessin parsent', () => {
    const doc = [
      { id: 'race-de-test', type: 'garde-robe', label: 'Tête de test', kind: 'tete', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
      { id: 'coiffure-test', type: 'garde-robe', label: 'Coiffure de test', kind: 'coiffure' },
    ];
    const cat = catalogueDeTest({ 'raceAppearance.json': [
      { id: 'race-de-test', label: 'Race de test', type: 'raceAppearance', gabarit: { id: idDeFixture('gabarit', 'gabarit-de-test') } },
    ] });
    const r = parserSousCatalogue(schema, doc, cat);
    expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
  });

  it('chaque race de rendu livrée a sa tête dans la garde-robe', () => {
    const tetes = new Set(gardeRobeJson.filter((e) => e.kind === 'tete').map((e) => e.id));
    expect(raceAppearanceJson.filter((race) => !tetes.has(race.id)).map((race) => race.id)).toEqual([]);
  });

  it('une tête dont l’id n’est aucune race de `raceAppearance.json` est refusée', () => {
    expect(refus(avec('race-de-test', { id: 'triton' }))).toMatch(/la tête « triton » porte l’id de sa race de rendu — « triton » est absent du catalogue des races de rendu \(raceAppearance\.json\)/);
  });

  it('une ligne autre qu’une tête à l’id d’une race de `raceAppearance.json` est refusée', () => {
    expect(refus(GARDE_ROBE.filter((e) => e.id !== 'autre-race-de-test').map((e) =>
      e.id === 'crane-rase-de-test' ? { ...e, id: 'autre-race-de-test' } : e))).toMatch(/« autre-race-de-test » \(kind « coiffure »\) porte l’id d’une race de rendu \(raceAppearance\.json\), que seule une tête porte/);
  });

  it('chaque espèce jouable a sa tête, une par colonne d’apparence (`species.json › refChar`)', () => {
    const tetes = new Set<string>(gardeRobe.filter((e) => e.kind === 'tete').map((e) => e.id));
    expect([...new Set(speciesJson.filter((s) => !s.horsDeLaCreation).map((s) => s.refChar.id))].filter((race) => !tetes.has(race))).toEqual([]);
  });

  it('une clé de charge sur une tête ou une coiffure est refusée', () => {
    expect(refus(avec('race-de-test', { categorie: 'vetement' }))).toMatch(/« categorie » n’appartient qu’au\(x\) cas kind « piece » — refusée sur « race-de-test » \(kind « tete »\)/);
    expect(refus(avec('crane-rase-de-test', { emplacement: { id: 'emplacement-de-test' } }))).toMatch(/« emplacement » n’appartient qu’au\(x\) cas kind « piece » — refusée sur « crane-rase-de-test » \(kind « coiffure »\)/);
  });

  it.each([
    ['tete', findTeteById],
    ['coiffure', findCoiffureById],
  ] as const)('`find` de la nature « %s » résout toute ligne de sa nature sur elle-même et aucune autre ligne', (kind, find) => {
    for (const e of gardeRobe) {
      if (e.kind === kind) expect(find(e.id), e.id).toBe(e);
      else expect(find(e.id), e.id).toBeUndefined();
    }
  });

  it('un emblème sans dessin est refusé, comme un dessin sur une autre ligne', () => {
    expect(refus(avec('embleme-de-test', { svg: undefined }))).toMatch(/« embleme-de-test » \(kind « embleme »\) exige « svg »/);
    refus(avec('casque-de-test', { svg: '<svg viewBox="0 0 8 8"></svg>' }));
  });

  it('un dessin d’emblème qui n’est pas un document SVG est refusé', () => {
    expect(refus(avec('embleme-de-test', { svg: '<g fill="#b01c1c"></g>' }))).toMatch(/l’emblème « embleme-de-test » n’est pas un document « <svg …>…<\/svg> »/);
  });

  it('un dessin d’emblème à viewBox non carré, ou sans viewBox, est refusé', () => {
    expect(refus(avec('embleme-de-test', { svg: '<svg viewBox="0 0 256 128"></svg>' }))).toMatch(/l’emblème « embleme-de-test » porte le viewBox « 0 0 256 128 », carré attendu/);
    expect(refus(avec('embleme-de-test', { svg: '<svg width="256" height="256"></svg>' }))).toMatch(/l’emblème « embleme-de-test » n’a pas de viewBox, carré attendu/);
  });

  it('un dessin d’emblème à prologue XML, commentaire ou doctype en tête, ou à viewBox entre apostrophes, est accepté', () => {
    for (const svg of [
      '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"></svg>\n',
      '<!-- Créé avec Inkscape -->\n<svg viewBox="0 0 8 8"></svg>',
      '<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg viewBox="0 0 8 8"></svg>',
      "<svg viewBox='0 0 8 8'></svg>",
      '<svg viewBox = "0,0,8,8"></svg>',
    ]) {
      const r = parserSousCatalogue(schema, avec('embleme-de-test', { svg }), CAT);
      expect(r.success, `${svg} : ${r.success ? '' : r.error.issues.map((i) => i.message).join(' ')}`).toBe(true);
    }
  });

  it('un dessin d’emblème dont width et height, côté du viewBox à défaut, ne font pas un carré est refusé', () => {
    for (const [attributs, taille] of [
      ['width="300" height="100"', '300 × 100'],
      ['width="300"', '300 × 256'],
      ["height='10cm'", '256 × 10cm'],
      ['width="100" height="100mm"', '100 × 100mm'],
      ['width="auto" height="auto"', 'auto × auto'],
    ]) {
      expect(refus(avec('embleme-de-test', { svg: `<svg viewBox="0 0 256 256" ${attributs}></svg>` }))).toContain(
        `l’emblème « embleme-de-test » a pour taille intrinsèque « ${taille} » (width et height, côté du viewBox à défaut), carrée attendue`,
      );
    }
  });

  it('un dessin d’emblème à width et height carrés, unités comprises, est accepté', () => {
    for (const attributs of ['width="64" height="64"', 'width="512px" height="512"', "width='10cm' height=' 10cm '", 'width="256"', 'height="256px"']) {
      const svg = `<svg viewBox="0 0 256 256" ${attributs}></svg>`;
      const r = parserSousCatalogue(schema, avec('embleme-de-test', { svg }), CAT);
      expect(r.success, `${svg} : ${r.success ? '' : r.error.issues.map((i) => i.message).join(' ')}`).toBe(true);
    }
  });

  it('un dessin d’emblème au viewBox qui n’a pas quatre nombres est refusé pour cette raison', () => {
    expect(refus(avec('embleme-de-test', { svg: "<svg viewBox='0 0 8'></svg>" }))).toMatch(/l’emblème « embleme-de-test » porte le viewBox « 0 0 8 », quatre nombres attendus/);
  });

  describe('les corps et emblèmes dessinés, sur des lignes témoins (#6433)', () => {
    const CORPS = { id: 'corps-temoin', type: 'garde-robe', label: 'Corps témoin', kind: 'corps', svg: '<svg viewBox="-50 -130 100 150"></svg>', pointDeTete: { x: 10, y: -40 }, sommet: -60 };
    const EMBLEME = { id: 'embleme-temoin', type: 'garde-robe', label: 'Emblème témoin', kind: 'embleme', svg: '<svg viewBox="0 0 8 8"></svg>' };
    const avecTemoin = (ligne: Entree, champs: Record<string, unknown>): Entree[] => [...structuredClone(GARDE_ROBE), { ...ligne, ...champs }];
    const parse = (ligne: Entree, champs: Record<string, unknown>) => {
      const r = parserSousCatalogue(schema, avecTemoin(ligne, champs), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    };

    it('un corps exige son dessin, son point de tête et son sommet', () => {
      for (const cle of ['svg', 'pointDeTete', 'sommet']) expect(refus(avecTemoin(CORPS, { [cle]: undefined }))).toContain(`« corps-temoin » (kind « corps ») exige « ${cle} »`);
    });

    it('un corps place sa tête en abscisse et ordonnée nommées', () => {
      expect(refus(avecTemoin(CORPS, { pointDeTete: [10, -40] }))).toBeTruthy();
      parse(CORPS, { pointDeTete: { x: -3.5, y: -12 }, sommet: -12 });
    });

    it('le sommet d’un corps tient entre le haut de son repère et son point de tête, bornes comprises', () => {
      expect(refus(avecTemoin(CORPS, { sommet: -131 }))).toContain('le corps « corps-temoin » porte le sommet -131, entre -130 et son point de tête (-40) attendu');
      expect(refus(avecTemoin(CORPS, { sommet: -39 }))).toContain('le corps « corps-temoin » porte le sommet -39, entre -130 et son point de tête (-40) attendu');
      for (const sommet of [-130, -40]) parse(CORPS, { sommet });
    });

    it('un dessin de corps hors de son repère est refusé, à son repère il est accepté', () => {
      expect(refus(avecTemoin(CORPS, { svg: '<svg viewBox="0 0 100 150"></svg>' }))).toContain('le corps « corps-temoin » porte le viewBox « 0 0 100 150 », « -50 -130 100 150 » attendu');
      expect(refus(avecTemoin(CORPS, { svg: '<svg width="100" height="150"></svg>' }))).toContain('le corps « corps-temoin » n’a pas de viewBox, « -50 -130 100 150 » attendu');
      parse(CORPS, { svg: '<svg viewBox="-50,-130,100,150"></svg>' });
    });

    it('un corps qu’on monte porte ses trois couches de face et tournées, chacune à son repère', () => {
      const couche = CORPS.svg, point = { x: 0, y: -40 }, vue = { fond: couche, tronc: couche, devant: couche, mors: [point, point], garrot: point }, montee = { selle: 50, ecart: 18, face: vue, tournee: vue };
      parse(CORPS, { montee });
      expect(refus(avecTemoin(CORPS, { montee: { ...montee, tournee: { ...vue, devant: '<svg viewBox="0 0 8 8"></svg>' } } }))).toContain('la monture « corps-temoin » porte le viewBox « 0 0 8 8 », « -50 -130 100 150 » attendu');
      expect(refus(avecTemoin(CORPS, { montee: { ...montee, face: { ...vue, mors: [point] } } }))).toBeTruthy();
    });

    it.each([
      ['l’emblème', EMBLEME, '0 0 8 8'],
      ['le corps', CORPS, '-50 -130 100 150'],
    ])('%s refuse un dessin qui n’est pas nu : métadonnées, attributs id et class, espace de noms préfixé', (nature, ligne, viewBox) => {
      const dessin = (dedans: string, racine = '') => `<svg viewBox="${viewBox}"${racine}>${dedans}</svg>`;
      expect(refus(avecTemoin(ligne, { svg: dessin('<metadata><x/></metadata>') }))).toContain(`${nature} « ${ligne.id} » porte un bloc <metadata>, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<path id="p" d="M0 0"/>') }))).toContain(`${nature} « ${ligne.id} » porte un attribut id, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<path class="anime" d="M0 0"/>') }))).toContain(`${nature} « ${ligne.id} » porte un attribut class, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('', ' xmlns:c2pa="http://c2pa.org/manifest"') }))).toContain(`${nature} « ${ligne.id} » déclare l’espace de noms « c2pa », document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<g><path d="M0 0"/>') }))).toContain('ferme un <svg> qui n’est pas le dernier ouvert');
      parse(ligne, { svg: dessin('<path d="M0 0"/>') });
    });
  });

  describe('les corps de race (#6464)', () => {
    const FIGURINE = '<svg viewBox="-50 -130 100 150"></svg>', COIFFURE = '<svg viewBox="-20 -30 40 60"></svg>';
    const CORPS = { id: 'corps-de-race-temoin', type: 'garde-robe', label: 'Corps de race témoin', kind: 'corps-de-race', dessins: { torse: FIGURINE }, flancs: { torse: { min: -12, max: 12 }, jambes: { min: -10, max: 10 } }, manches: 'peau', mains: 'peau', griffes: true };
    const avecCorps = (champs: Record<string, unknown>): Entree[] => [...structuredClone(GARDE_ROBE), { ...CORPS, ...champs }];

    it('un corps de race porte ses flancs, l’arrière en négatif avant l’avant (#6485)', () => {
      expect(refus(avecCorps({ flancs: undefined }))).not.toBe('');
      expect(refus(avecCorps({ flancs: { torse: { min: 12, max: -12 }, jambes: { min: -10, max: 10 } } }))).not.toBe('');
      expect(refus(avecCorps({ flancs: { torse: { min: -12, max: -14 }, jambes: { min: -10, max: 10 } } }))).toContain('l’arrière est négatif et précède l’avant');
    });

    it('chaque dessin d’un corps de race tient au repère de la figurine, et aucun ne dessine la tête', () => {
      expect(refus(avecCorps({ dessins: { jambes: COIFFURE } }))).toContain('le dessin « jambes » de « corps-de-race-temoin » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avecCorps({ dessins: { torse: FIGURINE, tete: COIFFURE } }))).toContain('le corps de race « corps-de-race-temoin » ne dessine pas la tête');
      expect(refus(avecCorps({ dessins: { torse: FIGURINE, monture: FIGURINE } }))).toContain('le corps de race « corps-de-race-temoin » ne dessine pas de monture');
      const r = parserSousCatalogue(schema, avecCorps({ dessins: { dos: FIGURINE, torse: FIGURINE, jambes: FIGURINE } }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('la race nomme en `corps` un corps de race, et rien d’autre', () => {
      const ajouts = [
        { id: 'corps-de-race-temoin', type: 'garde-robe', label: 'Corps de race témoin', kind: 'corps-de-race', dessins: { torse: FIGURINE }, flancs: { torse: { min: -12, max: 12 }, jambes: { min: -10, max: 10 } } },
        { id: 'tenue-temoin-du-corps' as TenueId, type: 'garde-robe', label: 'Tenue témoin', kind: 'tenue' },
      ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
      const cat = catalogueAvecPieces(ajouts);
      const races = (corps: string) => [{ id: 'race-temoin-du-corps', type: 'raceAppearance', label: 'Race témoin', gabarit: { id: 'gabarit-de-test' }, corps: { id: corps } }];
      const refusee = parserSousCatalogue(schemaDesRaces, races('tenue-temoin-du-corps'), cat);
      expect(refusee.success ? '' : refusee.error.issues.map((i) => i.message).join(' ')).toContain('« tenue-temoin-du-corps » est hors de la sous-liste « corps-de-race »');
      const r = parserSousCatalogue(schemaDesRaces, races('corps-de-race-temoin'), cat);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });
  });

  describe('les pièces dessinées sur le pion (#6455)', () => {
    const TENUE = { id: 'tenue-temoin', type: 'garde-robe', label: 'Tenue témoin', kind: 'tenue', parDefaut: true };
    const ENSEMBLE = { id: 'ensemble-temoin', type: 'garde-robe', label: 'Ensemble témoin', kind: 'ensemble', habille: { id: 'tenue-temoin', type: 'tenue' }, pieces: [piece('chemise-de-test')] };

    it('chaque dessin d’une pièce tient au repère de sa partie : la figurine pour le torse, la coiffure pour la tête', () => {
      expect(refus(avec('chemise-de-test', { dessins: { torse: '<svg viewBox="-20 -30 40 60"></svg>' } }))).toContain('le dessin « torse » de « chemise-de-test » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avec('bonnet-de-test', { dessins: { tete: '<svg viewBox="-50 -130 100 150"></svg>' }, sommet: -10 }))).toContain('le dessin « tete » de « bonnet-de-test » porte le viewBox « -50 -130 100 150 », « -20 -30 40 60 » attendu');
      const r = parserSousCatalogue(schema, avec('bonnet-de-test', { dessins: { tete: '<svg viewBox="-20 -30 40 60"></svg>', torse: '<svg viewBox="-50 -130 100 150"></svg>' }, sommet: -10 }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une pièce porte le sommet de son dessin de tête avec lui, et l’un sans l’autre jamais', () => {
      expect(refus(avec('bonnet-de-test', { dessins: { tete: '<svg viewBox="-20 -30 40 60"></svg>' }, sommet: undefined }))).toContain('« bonnet-de-test » porte son sommet avec son dessin de tête');
      expect(refus(avec('bonnet-de-test', { dessins: undefined, sommet: -10 }))).toContain('« bonnet-de-test » porte son sommet avec son dessin de tête');
    });

    it('une coupe d’allure tient chaque dessin au repère de sa partie, et porte la taille de l’emblème avec son point emblème (#6485)', () => {
      const FIG = '<svg viewBox="-50 -130 100 150"></svg>';
      expect(refus(avec('chemise-de-test', { allures: { voute: { dessins: { torse: '<svg viewBox="-20 -30 40 60"></svg>' } } } }))).toContain('le dessin « voute torse » de « chemise-de-test » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avec('chemise-de-test', { allures: { brute: { dessins: { torse: FIG }, points: { embleme: { x: 0, y: -46 } } } } }))).toContain('« chemise-de-test » porte la taille de l’emblème avec son point emblème');
      expect(refus(avec('chemise-de-test', { allures: { brute: { dessins: { tete: FIG } } } }))).not.toBe('');
      const r = parserSousCatalogue(schema, avec('chemise-de-test', { allures: { os: { dessins: { torse: FIG }, points: { embleme: { x: 0, y: -46 } }, tailleDeLEmbleme: 6 } } }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une variante ne porte de coupe d’allure qu’avec ses dessins (#6485)', () => {
      const COUPE = { voute: { dessins: { torse: '<svg viewBox="-50 -130 100 150"></svg>' } } };
      const variante = GARDE_ROBE.find((e) => e.kind === 'variante' && !('dessins' in e))!.id;
      expect(refus(avec(variante, { allures: COUPE }))).toContain(`la variante « ${variante} » sans dessins montre ceux de sa pièce, et ne porte aucune coupe d’allure`);
      const dessinee = GARDE_ROBE.find((e) => e.kind === 'variante' && 'dessins' in e && !('sommet' in e))!.id;
      const r = parserSousCatalogue(schema, avec(dessinee, { allures: COUPE }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une pièce porte la taille de l’emblème avec son point emblème, et l’un sans l’autre jamais', () => {
      expect(refus(avec('chemise-de-test', { points: { embleme: { x: 0, y: -46 } } }))).toContain('« chemise-de-test » porte la taille de l’emblème avec son point emblème');
      expect(refus(avec('chemise-de-test', { tailleDeLEmbleme: 6 }))).toContain('« chemise-de-test » porte la taille de l’emblème avec son point emblème');
      const r = parserSousCatalogue(schema, avec('chemise-de-test', { points: { embleme: { x: 0, y: -46 } }, tailleDeLEmbleme: 6 }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une variante porte les points qu’elle offre, au schéma de ceux d’une pièce', () => {
      const variante = (points: unknown) => [...structuredClone(GARDE_ROBE), { id: 'variante-temoin', type: 'garde-robe', label: 'Variante témoin', kind: 'variante', piece: { id: 'bonnet-de-test' }, points }];
      const r = parserSousCatalogue(schema, variante({ cimier: { x: 0, y: -13 } }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
      expect(parserSousCatalogue(schema, variante({ cimier: { x: 0 } }), CAT).success).toBe(false);
    });

    it('une pièce exige son rang', () => {
      expect(refus(avec('chemise-de-test', { rang: undefined }))).toContain('« chemise-de-test » (kind « piece ») exige « rang »');
    });

    it('une seule tenue est par défaut', () => {
      const doc = [...structuredClone(GARDE_ROBE), TENUE, ENSEMBLE];
      expect(refus(doc)).toMatch(/une seule tenue est par défaut, pas « [^»]+ », « tenue-temoin »/);
    });
  });

  describe('les têtes et coiffures dessinées (#6432)', () => {
    it('une tête exige son dessin et son sommet', () => {
      for (const cle of ['svg', 'sommet']) expect(refus(avec('race-de-test', { [cle]: undefined }))).toContain(`« race-de-test » (kind « tete ») exige « ${cle} »`);
    });

    it('une coiffure porte son sommet avec son dessin, et l’un sans l’autre jamais', () => {
      for (const champs of [{ sommet: undefined }, { svg: undefined }]) expect(refus(avec('crete-de-test', champs))).toContain('la coiffure « crete-de-test » porte son sommet avec son dessin, et l’un sans l’autre jamais');
    });

    it('le sommet d’une tête ou d’une coiffure tient entre le haut de son repère et le centre du visage, bornes comprises', () => {
      expect(refus(avec('race-de-test', { sommet: -31 }))).toContain('la tête « race-de-test » porte le sommet -31, entre -30 et le centre du visage (0) attendu');
      expect(refus(avec('crete-de-test', { sommet: 1 }))).toContain('la coiffure « crete-de-test » porte le sommet 1, entre -30 et le centre du visage (0) attendu');
      for (const [id, sommet] of [['race-de-test', -30], ['crete-de-test', 0]] as const) {
        const r = parserSousCatalogue(schema, avec(id, { sommet }), CAT);
        expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
      }
    });

    it('un dessin de tête ou de coiffure hors de son repère est refusé, une coiffure peut ne rien dessiner', () => {
      expect(refus(avec('race-de-test', { svg: '<svg viewBox="-20 -30 40 60"></svg>' }))).toContain('la tête « race-de-test » porte le viewBox « -20 -30 40 60 », « -20 -30 40 40 » attendu');
      expect(refus(avec('crete-de-test', { svg: '<svg viewBox="-20 -30 40 40"></svg>' }))).toContain('la coiffure « crete-de-test » porte le viewBox « -20 -30 40 40 », « -20 -30 40 60 » attendu');
      expect(refus(avec('moustache-de-test', { svg: '<svg viewBox="-20 -30 40 60"><metadata/></svg>' }))).toContain('la coiffure « moustache-de-test » porte un bloc <metadata>, document nu attendu');
      const r = parserSousCatalogue(schema, avec('moustache-de-test', { svg: undefined, sommet: undefined, rase: true }), CAT);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('seule une coiffure rase la tête', () => {
      expect(refus(avec('race-de-test', { rase: true }))).toMatch(/« rase » n’appartient qu’au\(x\) cas kind « coiffure » — refusée sur « race-de-test » \(kind « tete »\)/);
    });
  });

  describe('les armes et boucliers dessinés, sur des lignes témoins (#6442)', () => {
    const svg = (repere: string) => `<svg viewBox="${repere}"></svg>`;
    const [D_ARME, DE_BOUCLIER] = ['-40 -90 80 135', '-20 -24 40 48'].map(svg) as [string, string];
    const ARME = { id: 'arme-temoin', type: 'garde-robe', label: 'Arme témoin', kind: 'arme', svg: D_ARME, port: 'lame', longueur: 40 };
    const BOUCLIER = { id: 'bouclier-temoin', type: 'garde-robe', label: 'Bouclier témoin', kind: 'bouclier', svg: DE_BOUCLIER, umbo: DE_BOUCLIER, points: { embleme: { x: 0, y: 0 } }, tailleDeLEmbleme: 12 };
    const avecTemoin = (ligne: Entree, champs: Record<string, unknown> = {}): Entree[] => [...structuredClone(gardeRobeJson), { ...ligne, ...champs }];

    it('chacun parse, et exige ce que la figurine en lit', () => {
      for (const ligne of [ARME, BOUCLIER]) expect(parserSousCatalogue(schema, avecTemoin(ligne), catalogueDuProcessus()).success).toBe(true);
      for (const cle of ['svg', 'port', 'longueur']) expect(refus(avecTemoin(ARME, { [cle]: undefined }))).toContain(`« arme-temoin » (kind « arme ») exige « ${cle} »`);
      for (const cle of ['svg', 'umbo', 'points', 'tailleDeLEmbleme']) expect(refus(avecTemoin(BOUCLIER, { [cle]: undefined }))).toContain(`« bouclier-temoin » (kind « bouclier ») exige « ${cle} »`);
    });

    it.each([
      ['l’arme', ARME, 'svgAuFourreau', '-40 -90 80 135'],
      ['le bouclier', BOUCLIER, 'umbo', '-20 -24 40 48'],
    ])('%s refuse tout dessin hors de son repère', (nature, ligne, champ, repere) => {
      for (const cle of ['svg', champ]) expect(refus(avecTemoin(ligne, { [cle]: svg('0 0 9 9') }))).toContain(`${nature} « ${ligne.id} » porte le viewBox « 0 0 9 9 », « ${repere} » attendu`);
    });

    it('le dessin d’une facture se tient au repère de l’arme', () => {
      expect(refus(avecTemoin(ARME, { factures: { brutale: { svg: svg('0 0 9 9') } } }))).toContain('l’arme « arme-temoin » porte le viewBox « 0 0 9 9 »');
      expect(parserSousCatalogue(schema, avecTemoin(ARME, { factures: { brutale: { svg: D_ARME } } }), catalogueDuProcessus()).success).toBe(true);
    });
  });

  it('`findPieceById` résout toute pièce sur elle-même et aucune autre ligne', () => {
    for (const e of gardeRobe) {
      if (e.kind === 'piece') expect(findPieceById(e.id), e.id).toBe(e);
      else expect(findPieceById(e.id), e.id).toBeUndefined();
    }
  });
});
