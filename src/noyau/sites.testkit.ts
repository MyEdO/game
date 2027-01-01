/**
 * LA TABLE DES SITES DE FIXTURE, posée par le seam des datasets (`poserLeDataset`) pour chaque test d'un fichier : ses
 * rangées, les Activités qui les fouillent et les objets qu'elles donnent, chacun avec ses conséquences ; et la carte de
 * l'expédition d'une compagnie de l'IA (`carteAuSite`, MyEdO/game#7014, MyEdO/game#7015) : le comptoir de la guilde et
 * les ruines à site, à 4 km à pied.
 * Lustria 84 l.9-51 ; Lustria 85 l.27.
 */
import { doffice, EXTENUE, resolution, si } from '../engine/resolution.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { adresseDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { rangeesDesSites, type RangeeDeSite } from '../data/schemas/catalogue/sites';
import { rangee } from '../data/schemas/defs/lieux/sites';
import type { ActivityDef } from '../engine/equipageDEtape';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { GUILDE } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { COMBAT_DE_ROUTE } from './tourDeCampagne.testkit';
import type { MapPlace, WorldMap } from './worldMap';

/** La table de sites de fixture. */
export const TABLE_DES_RUINES = idDeFixture('tableDeSites', 'table-fixture-ruines');
/** Les rangées de fixture : le dé de leur table (d100) les tire, la dernière ouverte. */
export const RANGEES = {
  /** Une fouille sans Test ni jour. */
  profanee: 'site-fixture-profanee',
  /** Une fouille à Test, d'un jour, avec une bande au 01. */
  ensevelie: 'site-fixture-ensevelie',
  /** Une fouille à Test, répétable derrière sa défense, rangée ouverte du haut. */
  vivante: 'site-fixture-vivante',
  /** Une fouille de piste qui rapporte de l'argent. */
  piste: 'site-fixture-piste',
} as const;

export const FOUILLES = {
  sansTest: 'fouille-fixture-sans-test',
  defense: 'fouille-fixture-defense',
  poursuite: 'fouille-fixture-poursuite',
  expedition: 'fouille-fixture-expedition',
  assaut: 'fouille-fixture-assaut',
  aTest: 'fouille-fixture-a-test',
  aTestRepetable: 'fouille-fixture-repetable',
  dePiste: 'fouille-fixture-de-piste',
} as const;

/** La gravure de la rangée profanée. */
export const GRAVURE = 'fouille-filon';
export const OBJETS = { or: 'objet-fixture-or', stele: 'objet-fixture-stele', plaque: 'objet-fixture-plaque' };
export const CONSEQUENCES = { or: 'regle-fixture-or', stele: 'regle-fixture-stele', plaque: 'regle-fixture-plaque' } as const;
/** La règle des défenses et du butin que chaque fouille désigne. */
export const REGLE_DU_SITE = 'regle-fixture-defenses';

const SOURCE = { book: 'lustria', page: 208 } as const;
const ADRESSE = adresseDeTest(SOURCE.book);
const PERCEPTION = { skill: { id: 'perception' }, difficulty: 'complexe' } as const;
const ENJEU = { stake: 'Une trouvaille.', stakeForm: 'descripteur' } as const;
const donne = (...ids: string[]): GameOp[] => ids.map((id) => ({ op: 'giveTrapping', objet: { id } }) as GameOp);
/** Ce que donne la fouille sans Test. */
const TROUVAILLES = donne(OBJETS.or, OBJETS.stele, OBJETS.plaque);

const activite = (id: string, champs: Partial<ActivityDef>): ActivityDef => ({
  id, type: 'activities', label: id, icon: 'interface/rechercher', contexts: [], source: SOURCE, rule: { id: REGLE_DU_SITE, type: 'regle' }, ...champs,
} as ActivityDef);

const ACTIVITES: ActivityDef[] = [
  activite(FOUILLES.defense, { ...ENJEU, resolution: resolution(PERCEPTION, [], [[EXTENUE]]), defense: 1 }),
  activite(FOUILLES.poursuite, { ...ENJEU, resolution: resolution(PERCEPTION, [], [[EXTENUE]]), poursuite: { prises: [OBJETS.or] } } as Partial<ActivityDef>),
  activite(FOUILLES.expedition, { ...ENJEU, resolution: resolution(PERCEPTION), poursuite: { prises: [OBJETS.plaque], expedition: true } } as Partial<ActivityDef>),
  activite(FOUILLES.assaut, { ...ENJEU, resolution: resolution(PERCEPTION), poursuite: { prises: [OBJETS.stele], croissance: { id: 'colonie' } } } as Partial<ActivityDef>),
  activite(FOUILLES.sansTest, { resolution: doffice(TROUVAILLES) }),
  activite(FOUILLES.aTest, { ...ENJEU, jours: 1, resolution: resolution(PERCEPTION, [donne(OBJETS.or), si({ kind: 'deDuTest', value: 1 }, donne(OBJETS.stele))]) } as Partial<ActivityDef>),
  activite(FOUILLES.aTestRepetable, { ...ENJEU, jours: 1, resolution: resolution(PERCEPTION, [donne(OBJETS.or)]) } as Partial<ActivityDef>),
  activite(FOUILLES.dePiste, { ...ENJEU, resolution: resolution(PERCEPTION, [[{ op: 'money', montant: { brass: 12 } }]]) } as Partial<ActivityDef>),
];

const objet = (id: string, consequence: string) => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: { id: 'possessions-diverses' }, enc: 1, availability: null,
  reach: null, localisation: null, pa: null, damage: null, qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source: SOURCE,
  consequences: [consequence],
});

/** Les rangées `rangees`, chacune entrée par le parse du schéma des sites sous le catalogue du processus, où les
 *  Activités de fixture sont déjà posées ; une rangée refusée lève. */
export const rangeesDeFixture = (rangees: readonly unknown[]) => rangees.map((r) => {
  const lu = parserSousCatalogue(rangee, r, catalogueDuProcessus());
  if (!lu.success) throw lu.error;
  return lu.data;
});

/** Pose la table de sites de fixture aux rangées que `suivant` tire de celles qu'elle porte, pour les tests du fichier. */
export function poserLesRangees(suivant: (rangees: RangeeDeSite[]) => readonly unknown[]): void {
  poserLeDataset('tablesDeSites', () => [{
    id: TABLE_DES_RUINES, type: 'sites', label: 'Ruines de fixture', source: SOURCE, borneHauteOuverte: true, die: { n: 1, sides: 100 },
    entries: rangeesDeFixture(suivant(rangeesDesSites(catalogueDuProcessus()).map((r) => r.rangee))),
  }]);
}

/** Pose, sur la fouille sans Test, une trouvaille qui expose en plus à la Corruption, pour les tests du fichier. */
export function poserLaTrouvailleQuiCorrompt(): void {
  poserLeDataset('activities', (livre) => livre.map((a) => ((a.id as string) === FOUILLES.sansTest
    ? { ...a, ...ENJEU, resolution: doffice(TROUVAILLES, [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }]) } as typeof a : a)));
}

/** Pose les règles que désignent les Activités de la table des sites de fixture, ses Activités, ses objets et leurs
 *  conséquences, puis la table, pour les tests du fichier. */
export function poserLaTableDesSites(gardes = false): void {
  const obstacles = gardes ? [FOUILLES.defense, FOUILLES.poursuite, FOUILLES.expedition, FOUILLES.assaut] : [];
  poserLeDataset('regles', (livre) => [...livre, ...[REGLE_DU_SITE, ...Object.values(CONSEQUENCES)].map((id) => ({ id, type: 'regles', label: id, descRef: ADRESSE, source: SOURCE }))] as typeof livre);
  poserLeDataset('activities', (livre) => [...livre, ...ACTIVITES]);
  poserLeDataset('trappings', (livre) => [...livre, objet(OBJETS.or, CONSEQUENCES.or), objet(OBJETS.stele, CONSEQUENCES.stele), objet(OBJETS.plaque, CONSEQUENCES.plaque)] as typeof livre);
  poserLesRangees(() => [
    { id: RANGEES.profanee, min: 1, max: 25, label: 'Profanée', gravure: GRAVURE, descRef: ADRESSE, fouilles: [FOUILLES.sansTest, ...obstacles] },
    { id: RANGEES.ensevelie, min: 26, max: 50, label: 'Ensevelie', descRef: ADRESSE, fouilles: [FOUILLES.aTest] },
    { id: RANGEES.piste, min: 51, max: 75, label: 'Piste', descRef: ADRESSE, fouilles: [FOUILLES.dePiste], surPiste: true },
    { id: RANGEES.vivante, min: 76, max: null, label: 'Vivante', descRef: ADRESSE, fouilles: [FOUILLES.defense, FOUILLES.aTestRepetable], repetable: true },
  ]);
}

/** Le comptoir de la guilde et les ruines à site, à 4 km à pied. */
export const [COMPTOIR, RUINES] = ['comptoir', 'ruines'].map((id) => lieuDeTest(`expedition-${id}`));
export const ROUTE = 'route-des-ruines';

/** La carte du comptoir et des ruines, au site `site`, tiré de la table de fixture sans rangée connue, la route fixant `etapes` Étapes si elles sont données. */
export const carteAuSite = (site: NonNullable<MapPlace['site']> = {}, etapes?: number): WorldMap => ({
  id: 'carte-de-l-expedition', label: 'Carte de l’expédition',
  places: [
    { id: COMPTOIR, label: 'Comptoir', pos: { x: 0, y: 0 }, scene: { id: `scene-${COMPTOIR}` }, tenant: { faction: { id: GUILDE } } },
    { id: RUINES, label: 'Ruines', pos: { x: 10, y: 0 }, scene: { id: `scene-${RUINES}` }, site: site.rangee || site.table ? site : { ...site, table: { id: TABLE_DES_RUINES } } },
  ],
  routes: [{ id: ROUTE, a: { id: COMPTOIR }, b: { id: RUINES }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE, ...(etapes === undefined ? {} : { etapes, provenances: { etapes: { maison: 'Route de fixture.' } } }) }],
});
