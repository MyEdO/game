import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { CLES_ENVELOPPE } from '../../data/schemas/grammaire/document';
import { file as FICHIER_DES_PRESETS, meta as metaDesPresets, schema as schemaDesPresets } from '../../data/schemas/defs/personnages/presets-de-personnage';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { RACINE_D_APPARENCE } from '../../data/schemas/grammaire/sousListes';
import { CAP_IDENTITE_PROP } from '../../data/schemas/props.types';
import { noeudDuChamp } from '../../data/schemas/validate';
import { tableTotale } from '../../lib/tableTotale';
import { serializeDataset } from '../../data/schemas/serialize';
import { BUILD_NEUTRE } from '../../lib/corpulence';
import { ecartsDeCleDElement, libelleDeCleDElement } from './cleDElement';
import {
  cataloguesDeComposition,
  compositionDuPreset,
  emplacementsDeRangement,
  lireComposition,
  porteeDeComposition,
  presetDeComposition,
  type Axe,
  type Composition,
} from './composition';

const RACE = 'composition-race' as Id<'raceAppearance'>;
const GABARIT = 'composition-gabarit' as Id<'gabarit'>;
const TETE = 'composition-tete' as Id<'gardeRobe', 'tete'>;
const COIFFURE = 'composition-coiffure' as Id<'gardeRobe', 'coiffure'>;
const TENUE = 'composition-tenue' as Id<'gardeRobe', 'tenue'>;
const COIFFURE_DE_TENUE = 'composition-coiffure-de-tenue' as Id<'gardeRobe', 'coiffure'>;
const CHEMISE = 'composition-chemise' as Id<'gardeRobe', 'piece'>;
const CEINTURE = 'composition-ceinture' as Id<'gardeRobe', 'piece'>;
const GANTS = 'composition-gants' as Id<'gardeRobe', 'piece'>;
const PLASTRON = 'composition-plastron' as Id<'gardeRobe', 'piece'>;
const VARIANTE = 'composition-ceinture-brodee' as Id<'gardeRobe', 'variante'>;
const DOS = 'composition-dos' as Id<'gardeRobe', 'emplacement'>;
const FLANC = 'composition-flanc' as Id<'gardeRobe', 'emplacement'>;
const EMBLEME = 'composition-embleme' as Id<'gardeRobe', 'embleme'>;
const FORME = 'composition-forme' as Id<'apparence', typeof RACINE_D_APPARENCE>;
const LAME = 'composition-lame' as Id<'trapping'>;
const DAGUE = 'composition-dague' as Id<'trapping'>;
const OBJET_VETU = 'composition-objet-vetu' as Id<'trapping'>;
const ARMURE = 'composition-armure' as Id<'trapping'>;
const SERVICE = 'composition-service';
const PEAU = 'composition-peau' as Id<'material', 'couleur'>;
const YEUX = 'composition-yeux' as Id<'material', 'couleur'>;
const YEUX_VERTS = 'composition-yeux-verts' as Id<'material', 'couleur'>;
const LIVRE = 'composition-livre';
const SOURCE = { book: LIVRE, page: 1 };
const COQUE = 'composition-coque';
const AMELIORATION = 'composition-amelioration';
const DECOR = 'composition-decor';
const MATIERE_DE_DECOR = 'composition-matiere-de-decor' as Id<'material', 'prop'>;

const composition: Composition = {
  race: { id: RACE }, sex: 'M', tete: { id: TETE }, coiffure: { id: COIFFURE },
  tenue: { id: TENUE }, pieces: [CEINTURE], prises: { main: { id: LAME } },
  objets: [DAGUE], rangementsObjets: { [DAGUE]: { id: DOS } }, embleme: { id: EMBLEME },
};

const preset = { id: 'composition-preset' as EntreeDuDataset<'presetsDePersonnage'>['id'], type: 'presets-de-personnage', label: 'Porteur de test', source: SOURCE, ...composition } as const;
const trappings = { type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE } satisfies Omit<NonNullable<LivreDeTest['trappings.json']>[number], 'id' | 'label'>;
const gardeRobe = { type: 'garde-robe' } as const;
const couleur = { type: 'materials', domain: 'couleur' } as const;
const cat = catalogueDeTest({
  'books.json': [{ id: LIVRE, type: 'books', label: 'Livre de test', abbr: 'TST', langue: 'VF', folder: null }],
  'gabarits.json': [{ id: GABARIT, type: 'gabarits', label: 'Gabarit de test', sl: 1.2, st: 1.1, legs: 0.9 }],
  'raceAppearance.json': [{ id: RACE, type: 'raceAppearance', label: 'Race de test', gabarit: { id: GABARIT } }],
  'garde-robe.json': [
    { ...gardeRobe, id: TETE, kind: 'tete', label: 'Tête de test', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
    { ...gardeRobe, id: COIFFURE, kind: 'coiffure', label: 'Coiffure de test' },
    { ...gardeRobe, id: COIFFURE_DE_TENUE, kind: 'coiffure', label: 'Coiffure de tenue' },
    { ...gardeRobe, id: TENUE, kind: 'tenue', label: 'Tenue de test', coiffure: { id: COIFFURE_DE_TENUE } },
    { ...gardeRobe, id: CHEMISE, kind: 'piece', label: 'Chemise de test', categorie: 'vetement', rang: 10 },
    { ...gardeRobe, id: CEINTURE, kind: 'piece', label: 'Ceinture de test', categorie: 'accessoire', rang: 10, emplacement: { id: FLANC } },
    { ...gardeRobe, id: GANTS, kind: 'piece', label: 'Gants de test', categorie: 'vetement', rang: 10 },
    { ...gardeRobe, id: PLASTRON, kind: 'piece', label: 'Plastron de test', categorie: 'armure', rang: 10, localisations: ['corps'] },
    { ...gardeRobe, id: VARIANTE, kind: 'variante', label: 'Ceinture brodée', piece: { id: CEINTURE } },
    { ...gardeRobe, id: 'composition-uniforme', kind: 'ensemble', label: 'Uniforme de test', habille: { type: 'tenue', id: TENUE }, pieces: [CHEMISE] },
    { ...gardeRobe, id: 'composition-ensemble', kind: 'ensemble', label: 'Ensemble de test', habille: { type: 'trapping', id: OBJET_VETU }, pieces: [GANTS] },
    { ...gardeRobe, id: DOS, kind: 'emplacement', label: 'Dos' },
    { ...gardeRobe, id: FLANC, kind: 'emplacement', label: 'Flanc' },
    { ...gardeRobe, id: EMBLEME, kind: 'embleme', label: 'Sceau de test', svg: '<svg viewBox="0 0 1 1"></svg>' },
  ],
  'trappings.json': [
    { ...trappings, accord: 'feminin', id: LAME, label: 'Lame de test', shape: { id: FORME } },
    { ...trappings, accord: 'feminin', id: DAGUE, label: 'Dague de test', shape: { id: FORME }, rangement: { id: FLANC } },
    { ...trappings, id: OBJET_VETU, label: 'Objet d’ensemble', shape: { id: FORME } },
    { ...trappings, accord: 'feminin', id: ARMURE, label: 'Armure de test', categorie: 'armor', localisation: 'Corps' },
    { ...trappings, id: SERVICE, label: 'Service de test', service: true, shape: { id: FORME }, rangement: { id: DOS } },
  ],
  'apparences.json': [{ id: FORME, type: 'apparences', label: 'Forme de test' }],
  'materials.json': [
    { ...couleur, id: PEAU, label: 'Peau de test', couleur: '#eed4ac' },
    { ...couleur, id: YEUX, label: 'Yeux de test', couleur: '#aa8988' },
    { ...couleur, id: YEUX_VERTS, label: 'Yeux verts de test', couleur: '#22bb44' },
    { id: 'composition-teinte', type: 'materials', domain: 'objet', label: 'Teinte d’objet de test', palette: {} },
    { id: MATIERE_DE_DECOR, type: 'materials', domain: 'prop', label: 'Matière de décor de test', couleur: '#998866', roughness: 0.8, metalness: 0 },
  ],
  'presets-de-personnage.json': [preset],
  'props.json': [{
    id: DECOR, type: 'props', label: 'Décor de test',
    volume: {
      capIdentite: CAP_IDENTITE_PROP,
      primitives: [{
        kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: MATIERE_DE_DECOR,
      }],
    },
  }],
  'vehicles.json': [{
    id: COQUE, type: 'vehicles', label: 'Coque de test', source: SOURCE,
    hull: { char: { endurance: 40, B: 40 }, bodyShape: 'vehicule' }, voies: [{ voie: { id: 'maritime' } }],
  }],
  'naval-traits.json': [{ id: AMELIORATION, type: 'naval-traits', label: 'Amélioration de test', kind: 'amelioration', desc: 'Amélioration de test.' }],
});

describe('porteeDeComposition', () => {
  it('un objet habillé par un ensemble apporte ses pièces à la place de sa forme', () => {
    const { portees } = porteeDeComposition({ ...composition, objets: [OBJET_VETU] }, cat);
    expect(portees.filter((p) => p.par?.id === OBJET_VETU)).toEqual([
      { cle: { champ: 'piece', id: GANTS }, label: 'Gants de test', par: { type: 'trapping', id: OBJET_VETU, label: 'Ensemble de test' } },
    ]);
  });

  it('une armure sans ensemble apporte les pièces qui couvrent ses localisations (#3456)', () => {
    const { portees } = porteeDeComposition({ ...composition, objets: [ARMURE] }, cat);
    expect(portees.filter((p) => p.par?.id === ARMURE).map((p) => p.cle)).toEqual([{ champ: 'piece', id: PLASTRON }]);
  });

  it('résout la tête, la coiffure, le gabarit et l’emblème dans la composition active', () => {
    expect(porteeDeComposition(composition, cat)).toMatchObject({ embleme: { id: EMBLEME }, facteurs: { sl: 1.2, st: 1.1, legs: 0.9 } });
    expect(porteeDeComposition(composition, cat).portees.slice(0, 2)).toEqual([
      { cle: { champ: 'tete', id: TETE }, label: 'Tête de test' },
      { cle: { champ: 'coiffure', id: COIFFURE }, label: 'Coiffure de test' },
    ]);
  });

  it('résout en palette les couleurs de sa race, chacune recouverte par celle de la composition, sous le catalogue reçu (#4379, #5411)', () => {
    const race = { ...entreeDe('raceAppearance', RACE, cat)!, couleurs: { peau: { id: PEAU }, yeux: { id: YEUX } } };
    const autre = catalogueDeTest({ ...livreDe(cat), 'raceAppearance.json': [race] });
    expect(porteeDeComposition(composition, cat)).not.toHaveProperty('palette');
    expect(porteeDeComposition(composition, autre).palette).toEqual({ peau: '#eed4ac', yeux: '#aa8988' });
    expect(porteeDeComposition({ ...composition, couleurs: { yeux: { id: YEUX_VERTS } } }, autre).palette).toEqual({ peau: '#eed4ac', yeux: '#22bb44' });
    expect(porteeDeComposition(composition, cat)).not.toHaveProperty('palette');
  });

  it('revêt les pièces de la tenue sous ses variantes, chacune recouverte par celle de la composition (#6434)', () => {
    const BRODEE = 'composition-chemise-brodee' as Id<'gardeRobe', 'variante'>;
    const RAPIECEE = 'composition-chemise-rapiecee' as Id<'gardeRobe', 'variante'>;
    const gardeRobe = [
      ...cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, variantesPieces: { [CHEMISE]: { id: BRODEE } } } : e)),
      { type: 'garde-robe', id: BRODEE, kind: 'variante', label: 'Chemise brodée', piece: { id: CHEMISE } },
      { type: 'garde-robe', id: RAPIECEE, kind: 'variante', label: 'Chemise rapiécée', piece: { id: CHEMISE } },
    ] as const;
    const catalogue = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': gardeRobe });
    const chemise = (c: Composition) => porteeDeComposition(c, catalogue).portees.find((p) => p.par?.id === TENUE)?.cle;
    expect(chemise(composition)).toEqual({ champ: 'piece', id: BRODEE, racine: CHEMISE });
    expect(chemise({ ...composition, variantesPieces: { [CHEMISE]: { id: RAPIECEE } } })).toEqual({ champ: 'piece', id: RAPIECEE, racine: CHEMISE });
  });

  it('porte chaque pièce, de sa tenue, de ses pièces ou d’un objet, sous la variante de sa composition, jamais sous celle de la tenue de sa race (#6485)', () => {
    const TENUE_DE_RACE = 'composition-tenue-de-race' as Id<'gardeRobe', 'tenue'>;
    const variante = (piece: Id<'gardeRobe', 'piece'>, de: string) => ({ type: 'garde-robe', id: `${piece}-${de}` as Id<'gardeRobe', 'variante'>, kind: 'variante', label: `Variante ${de}`, piece: { id: piece } }) as const;
    const variantes = (de: string) => tableTotale([CHEMISE, CEINTURE, GANTS], (piece) => ({ id: variante(piece, de).id }));
    const catalogue = catalogueDeTest({ ...livreDe(cat),
      'raceAppearance.json': cat['raceAppearance.json'].map((e) => (e.id === RACE ? { ...e, tenue: { id: TENUE_DE_RACE } } : e)),
      'garde-robe.json': [
        ...cat['garde-robe.json'],
        { type: 'garde-robe', id: TENUE_DE_RACE, kind: 'tenue', label: 'Tenue de race de test', variantesPieces: variantes('de-race') },
        ...[CHEMISE, CEINTURE, GANTS].flatMap((piece) => [variante(piece, 'de-race'), variante(piece, 'de-composition')]),
      ] });
    const { portees } = porteeDeComposition({ ...composition, objets: [OBJET_VETU], variantesPieces: variantes('de-composition') }, catalogue);
    const racines = new Set<string>([CHEMISE, CEINTURE, GANTS]);
    expect(portees.flatMap(({ cle }) => (cle.champ === 'piece' && cle.racine && racines.has(cle.racine) ? [cle.id] : [])))
      .toEqual([`${CHEMISE}-de-composition`, `${CEINTURE}-de-composition`, `${GANTS}-de-composition`]);
  });

  it('ne porte pas la pièce d’un objet que masque sa tenue, et porte les autres (#6455)', () => {
    const masquee = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, masque: [PLASTRON] } : e)) });
    const { portees } = porteeDeComposition({ ...composition, objets: [ARMURE, OBJET_VETU] }, masquee);
    expect(portees.filter((p) => p.cle.champ === 'piece' && p.par?.type === 'trapping').map((p) => [p.cle.id, p.par?.id])).toEqual([[GANTS, OBJET_VETU]]);
  });

  it('lit la coiffure et les couleurs de la tenue entre les valeurs de la race et celles de la composition', () => {
    const race = { ...entreeDe('raceAppearance', RACE, cat)!, couleurs: { yeux: { id: YEUX } } };
    const gardeRobe = cat['garde-robe.json'].map((e) => e.kind === 'tenue' && e.id === TENUE
      ? { ...e, couleurs: { yeux: { id: YEUX_VERTS } } }
      : e);
    const catalogue = catalogueDeTest({ ...livreDe(cat), 'raceAppearance.json': [race], 'garde-robe.json': gardeRobe });
    const defaut = porteeDeComposition({ ...composition, coiffure: undefined }, catalogue);
    expect(defaut.portees.find((p) => p.cle.champ === 'coiffure')?.cle.id).toBe(COIFFURE_DE_TENUE);
    expect(defaut.palette).toEqual({ yeux: '#22bb44' });
    const surcharges = porteeDeComposition({ ...composition, couleurs: { yeux: { id: YEUX } } }, catalogue);
    expect(surcharges.portees.find((p) => p.cle.champ === 'coiffure')?.cle.id).toBe(COIFFURE);
    expect(surcharges.palette).toEqual({ yeux: '#aa8988' });
  });

  it('porte un objet tenu à sa prise, et range le reste au choix du porteur puis au point du trapping', () => {
    const lue = porteeDeComposition(composition, cat);
    expect(lue.portees).toContainEqual(expect.objectContaining({ cle: { champ: 'apparence', id: FORME }, label: 'Forme de test', point: 'main' }));
    expect(lue.portees.find((p) => p.par?.id === DAGUE)?.point).toBe(DOS);
    expect(porteeDeComposition({ ...composition, rangementsObjets: {} }, cat).portees.find((p) => p.par?.id === DAGUE)?.point).toBe(FLANC);
  });

  it('parse, projette et range la variante d’un objet sous le catalogue qui la déclare', () => {
    const variante = { id: 'composition-dague-damas', type: 'apparences', label: 'Dague damassée', shape: { id: FORME } } as const;
    const porteur: Composition = { ...composition, apparencesObjets: { [DAGUE]: { id: variante.id } } };
    const prive = catalogueDeTest({
      ...livreDe(cat),
      'apparences.json': [...cat['apparences.json'], variante],
      'presets-de-personnage.json': [{ ...preset, ...porteur }],
    });
    const lue = lireComposition(porteur, prive);
    expect(lue).toEqual({ ok: true, valeur: porteur });
    expect(lireComposition(porteur, cat)).toMatchObject({ ok: false });
    expect(porteeDeComposition(porteur, prive).portees.find((p) => p.par?.id === DAGUE)).toMatchObject({
      cle: { champ: 'apparence', id: variante.id, racine: FORME }, label: variante.label, point: DOS,
    });
    expect(emplacementsDeRangement(variante.id, prive)).toEqual([DOS]);
    expect(emplacementsDeRangement(FORME, prive)).toEqual([FLANC]);
  });

  it('un objet porté sans ensemble, ni prise, ni rangement va au rapport sous son id, sans portée', () => {
    const lue = porteeDeComposition({ ...composition, prises: {}, objets: [LAME] }, cat);
    expect(lue.rapport).toEqual([`objet « ${LAME} » : ni prise, ni ensemble, ni rangement`]);
    expect(lue.portees.filter((p) => p.par?.id === LAME)).toEqual([]);
  });

  it('garde la catégorie, le point et la racine de la pièce dont la variante apporte son libellé (#3446)', () => {
    const lue = porteeDeComposition({ ...composition, variantesPieces: { [CEINTURE]: { id: VARIANTE } } }, cat);
    expect(lue.portees).toContainEqual({ cle: { champ: 'piece', id: VARIANTE, racine: CEINTURE }, label: 'Ceinture brodée', point: FLANC });
    expect(lue.portees).toContainEqual({
      cle: { champ: 'piece', id: CHEMISE }, label: 'Chemise de test', par: { type: 'tenue', id: TENUE, label: 'Uniforme de test' },
    });
    expect(lue.portees.map((p) => p.cle.id)).not.toContain(CEINTURE);
  });

  it('offre les rangements du trapping instanciable puis ceux de ses presets', () => {
    expect(emplacementsDeRangement(FORME, cat)).toEqual([FLANC, DOS]);
    const { 'presets-de-personnage.json': _presets, ...sansPresets } = livreDe(cat);
    expect(emplacementsDeRangement(FORME, catalogueDeTest(sansPresets))).toEqual([FLANC]);
  });
});

describe('cataloguesDeComposition', () => {
  it('offre les références par sous-liste et le nuancier par domaine, depuis le seul catalogue donné', () => {
    const catalogues = cataloguesDeComposition(cat);
    expect(catalogues.tete).toEqual([{ id: TETE, label: 'Tête de test' }]);
    expect(catalogues.pieces.map((c) => c.id)).toEqual([CHEMISE, CEINTURE, GANTS, PLASTRON]);
    expect(catalogues.objets.map((c) => c.id)).toEqual([LAME, DAGUE, OBJET_VETU, ARMURE]);
    expect(catalogues.nuancier).toEqual(collectionDuCatalogue('materials', cat).flatMap((m) => m.domain === 'couleur' ? [{ id: m.id, label: m.label, couleur: m.couleur }] : []));
    expect(catalogues.presets).toEqual([{ id: preset.id, label: preset.label, composition }]);
    expect(cataloguesDeComposition(catalogueDeTest({}))).toMatchObject({ tete: [], objets: [], presets: [], nuancier: [] });
  });

  it('publie les enums nommés, puis dérive les axes, leurs bornes, leurs libellés et le neutre du schéma', () => {
    const catalogues = cataloguesDeComposition(cat);
    expect(catalogues.sex.map((c) => c.id)).toEqual(['M', 'F']);
    expect(catalogues.prises).toEqual([{ id: 'main', label: 'Main directrice' }, { id: 'secondaire', label: 'Main secondaire' }]);
    expect(catalogues.axes.map(({ champ, forme }) => [champ, forme])).toEqual([
      ['race', 'ref'], ['gabarit', 'ref'], ['sex', 'valeur'], ['build', 'plage'], ['tete', 'ref'], ['coiffure', 'ref'], ['tenue', 'ref'],
    ]);
    for (const axe of catalogues.axes) {
      expect(axe.label).toBe(metaDesPresets[axe.champ].label);
      if (axe.forme !== 'plage') expect(axe.liste).toBe(axe.champ);
    }
    const build = (noeudDuChamp(FICHIER_DES_PRESETS, 'build') as { unwrap: () => { minValue: number; maxValue: number } }).unwrap();
    expect(catalogues.axes.find((a) => a.champ === 'build')).toEqual({
      champ: 'build', label: metaDesPresets.build.label, forme: 'plage', min: build.minValue, max: build.maxValue, neutre: BUILD_NEUTRE,
    });
  });

  it('un axe plage exige un neutre', () => {
    // @ts-expect-error
    const sansNeutre: Axe = { champ: 'build', label: metaDesPresets.build.label, forme: 'plage', min: 0, max: 1 };
    expect(cataloguesDeComposition(cat).axes).not.toContainEqual(sansNeutre);
  });
});

describe('lireComposition et presetDeComposition', () => {
  it('retire l’enveloppe, puis valide la composition seulement sous son catalogue', () => {
    expect(Object.keys(compositionDuPreset(preset))).toEqual(Object.keys(preset).filter((k) => !(CLES_ENVELOPPE as readonly string[]).includes(k)));
    expect(lireComposition(composition, cat)).toEqual({ ok: true, valeur: composition });
    expect(lireComposition(composition, catalogueDeTest({}))).toMatchObject({ ok: false });
    expect(lireComposition(undefined, cat)).toMatchObject({ ok: false, fautes: [{ chemin: [] }] });
    expect(lireComposition(preset, cat)).toMatchObject({ ok: false });
  });

  it('adresse chaque faute au champ qui la porte', () => {
    expect(lireComposition({ ...composition, prises: { main: { id: LAME }, secondaire: { id: LAME } } }, cat)).toEqual({
      ok: false, fautes: [{ chemin: ['prises', 'secondaire'], message: expect.stringContaining('porté deux fois') }],
    });
    expect(lireComposition({ ...composition, rangementsObjets: { [LAME]: { id: DOS } } }, cat)).toEqual({
      ok: false, fautes: [{ chemin: ['rangementsObjets', LAME], message: expect.stringContaining(LAME) }],
    });
    expect(lireComposition({ ...composition, pieces: [], variantesPieces: { [CEINTURE]: { id: VARIANTE } } }, cat)).toEqual({
      ok: false, fautes: [{ chemin: ['variantesPieces', CEINTURE], message: expect.stringContaining('sans être une des pièces portées') }],
    });
    expect(lireComposition({ ...composition, variantesPieces: { [CHEMISE]: { id: VARIANTE } } }, cat)).toEqual({
      ok: false, fautes: [{ chemin: ['variantesPieces', CHEMISE], message: expect.stringContaining(`variante de « ${CEINTURE} »`) }],
    });
    expect(lireComposition({ ...composition, pieces: [CEINTURE, CHEMISE] }, cat)).toEqual({
      ok: false, fautes: [{ chemin: ['pieces', 1], message: expect.stringContaining(CHEMISE) }],
    });
  });

  it('reprend toute l’enveloppe du preset, dans l’ordre du schéma, et reparse sans faute', () => {
    const vetu = { ...preset, labelF: 'Porteuse de test', maison: 'Arbitrage de fixture' };
    const autre = catalogueDeTest({ ...livreDe(cat), 'presets-de-personnage.json': [vetu] });
    const inverse = Object.fromEntries(Object.entries(composition).reverse()) as Composition;
    const rendu = presetDeComposition(inverse, preset.id, autre);
    const modele = parserSousCatalogue(schemaDesPresets, [vetu], autre);
    if (!modele.success) throw modele.error;
    expect(rendu).toMatchObject({ ok: true, verdict: [], entree: serializeDataset(modele.data[0]) });
    if (!rendu.ok) throw new Error('Preset de test absent');
    expect(JSON.parse(rendu.entree)).toEqual(vetu);
  });

  it('nomme l’enveloppe manquante et les presets connus', () => {
    const rendu = presetDeComposition(composition, undefined, cat);
    if (!rendu.ok) throw new Error('Composition de test absente');
    expect(JSON.parse(rendu.entree)).toEqual({ type: preset.type, ...composition });
    expect(rendu.verdict.map((f) => f.chemin)).toEqual([['id'], ['label'], ['source']]);
    expect(presetDeComposition(composition, 'inconnu', cat)).toEqual({ ok: false, presets: [preset.id] });
  });
});

describe('clés d’élément', () => {
  it('lit les libellés et les catégories de la garde-robe, de la forme, de la coque et de son livre', () => {
    expect(libelleDeCleDElement({ tete: TETE }, cat)).toBe('Tête de test');
    expect(libelleDeCleDElement({ coiffure: COIFFURE }, cat)).toBe('Coiffure de test');
    expect(libelleDeCleDElement({ piece: VARIANTE }, cat)).toBe('Ceinture brodée');
    expect(libelleDeCleDElement({ apparence: FORME }, cat)).toBe('Forme de test');
    expect(libelleDeCleDElement({ definition: COQUE }, cat)).toBe('Coque de test (TST)');
    expect(libelleDeCleDElement({ amelioration: AMELIORATION }, cat)).toBe('Amélioration de test');
    expect(libelleDeCleDElement({ prop: DECOR }, cat)).toBe('Décor de test');
    expect(ecartsDeCleDElement('accessoire', { piece: VARIANTE }, cat)).toEqual([]);
    expect(ecartsDeCleDElement('armure', { piece: VARIANTE }, cat)).toMatchObject([{ code: 'piece-hors-categorie', champ: 'piece' }]);
    expect(ecartsDeCleDElement('vehicule', { definition: COQUE }, catalogueDeTest({}))).toMatchObject([{ code: 'cle-inconnue', champ: 'definition' }]);
  });
});
