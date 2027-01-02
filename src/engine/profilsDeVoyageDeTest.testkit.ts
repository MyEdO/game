/**
 * Les profils de voyage d'une fixture (MyEdO/game#6498), posés par le seam du catalogue (`catalogueDeTest`), leurs ids
 * frappés par `idDeFixtureSousCatalogue`, chacun tirant la météo d'Étape des quatre saisons du calendrier hors les deux
 * saisons :
 * - l'Empire, par défaut : groupe lent (Mouvement ≤ 3) + la règle `voyage-etapes-groupe-lent`, puis tous en selle à
 *   Mouvement ≥ 6 : moitié (EDOC 050 l.7) ; le décalage de latitude de la région (EDOC 052 l.17) ;
 * - la jungle : groupe lent + 1, puis Mouvement ≥ 6 : − 1 (la forme de Lustria 83 l.15) ;
 * - l'ajout d'abord et la moitié d'abord : en selle, + 1 et moitié, dans un ordre puis dans l'autre ;
 * - l'orientation intermédiaire et l'orientation difficile : sans modificateur, le Test d'Orientation au départ, qui retire
 *   une Étape à sa réussite, à la Difficulté d'EDOC 050 l.9 puis à celle de Lustria 83 l.17 ;
 * - le Test avancé au départ : le même Test sur une Compétence avancée, le Pistage, que nul ne tente sans l'avoir apprise ;
 * - l'orientation refusée : au départ, des ops sur le navire de campagne, que leur refus d'ouverture ferme sans navire ;
 * - à part (`LIVRE_DES_DEUX_SAISONS`), les deux saisons : sans modificateur, la météo d'Étape tirée de deux saisons de
 *   fixture bornées au jour, la forme de Lustria 83 l.21, et ces saisons ;
 * - à part (`CALENDRIER_DE_FIXTURE`), les quatre saisons du calendrier, leurs débuts et leur froid déclarés ;
 * - à part (`LIVRE_DE_LA_CARTE`), l'orientation à la carte : le Test au départ, Accessible quand le groupe porte la carte de
 *   fixture du trajet (EDOC 053 l.37), et cette carte.
 * Chacun tire les trois tables d'Étape de la fixture, une par catégorie (`tablesDEtapeDeFixture`).
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { Coeur, LieuDuJour } from './modeleDeProgression';
import { garanti } from '../lib/garanti';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import type { ProfilDeVoyage, SaisonDeMeteo } from './travelStages';
import type { Season } from './saisons';
import type { DiceSpec } from './dice';

const VIDE = catalogueDeTest({});

/** L'id de profil de voyage `id` d'une fixture. */
const profilDeTest = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);

export const EMPIRE = profilDeTest('empire-de-fixture');
export const JUNGLE = profilDeTest('jungle-de-fixture');
export const AJOUT_D_ABORD = profilDeTest('ajout-d-abord-de-fixture');
export const MOITIE_D_ABORD = profilDeTest('moitie-d-abord-de-fixture');
export const ORIENTATION_INTERMEDIAIRE = profilDeTest('orientation-intermediaire-de-fixture');
export const ORIENTATION_DIFFICILE = profilDeTest('orientation-difficile-de-fixture');
export const TEST_AVANCE_AU_DEPART = profilDeTest('test-avance-au-depart-de-fixture');
export const ORIENTATION_REFUSEE = profilDeTest('orientation-refusee-de-fixture');
export const ORIENTATION_A_LA_CARTE = profilDeTest('orientation-a-la-carte-de-fixture');
export const DEUX_SAISONS = profilDeTest('deux-saisons-de-fixture');
/** Les deux saisons de fixture du profil `DEUX_SAISONS`. */
export const SAISON_SECHE = idDeFixtureSousCatalogue('saisonDeMeteo', 'seche-de-fixture', undefined, VIDE);
export const SAISON_INONDEE = idDeFixtureSousCatalogue('saisonDeMeteo', 'inondee-de-fixture', undefined, VIDE);
/** La carte de fixture, dont le sujet est un lieu de la carte du monde (`lieuxDeLaCarte`). */
export const CARTE_DE_FIXTURE = idDeFixtureSousCatalogue('trapping', 'carte-de-fixture', undefined, VIDE);

const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };
const saisons = saisonSchema.options;

/** Les catégories des tables d'Étape. EDOC 054 l.7 */
const CATEGORIES = ['positives', 'fortuites', 'dangereuses'] as const;
/** Les tables d'Étape que tirent les profils de la fixture, une par catégorie. */
export const TABLES_D_ETAPE = CATEGORIES.map((categorie) => idDeFixtureSousCatalogue('table', `rencontres-${categorie}-de-fixture`, 'rencontre', VIDE));
/** Le rythme et les tables d'Étape que partagent les profils de la fixture. EDOC 050 l.5, l.22, EDOC 054 l.7 */
const COMMUN = {
  kmParEtape: { rule: 'voyage-etapes-km-par-etape' as const }, etapesMax: 4, tablesDEtape: TABLES_D_ETAPE,
  agresseurs: { id: 'agresseurs-des-routes' as const }, milieuxDesRoutes: ['route' as const],
};

type DocumentDeTable = NonNullable<LivreDeTest['tables.json']>[number];
type RangeeDeTable = DocumentDeTable['entries'][number];
/** Une rangée de table d'Étape de la fixture, sans op par défaut. */
export type RangeeDEtape = Omit<RangeeDeTable, 'ops'> & { ops?: RangeeDeTable['ops'] };
/** Les documents des tables d'Étape de la fixture (`tables.json`), au dé `die`, chacune de ses rangées `rangees`. */
export const tablesDEtapeDeFixture = (die: NonNullable<DocumentDeTable['die']>, rangees: (categorie: (typeof CATEGORIES)[number]) => RangeeDEtape[]): DocumentDeTable[] =>
  CATEGORIES.map((categorie, i) => ({
    type: 'tables', kind: 'tiree', id: TABLES_D_ETAPE[i], label: `Rencontres ${categorie}`, source, die, nature: 'rencontre', categorie,
    stake: { key: { dataset: 'voyage', kind: 'etape-rencontre' } }, entries: rangees(categorie).map((rangee) => ({ ops: [], ...rangee })),
  }));
/** Les documents `tables` de `tables.json`, leurs tables d'Étape de fixture remplacées par celles au dé `die` et aux rangées
 *  `rangees` (`tablesDEtapeDeFixture`). */
export const avecLesTablesDEtape = (tables: readonly DocumentDeTable[], die: NonNullable<DocumentDeTable['die']>, rangees: Parameters<typeof tablesDEtapeDeFixture>[1]): DocumentDeTable[] =>
  [...tables.filter((d) => !TABLES_D_ETAPE.some((id) => id === d.id)), ...tablesDEtapeDeFixture(die, rangees)];

/** Les ops de la guérison complète d'une rangée : toutes les Blessures, tous les Exténué. LDB 51 l.212 ; EDOC 054 l.19 */
export const GUERISON: RangeeDEtape['ops'] = [{ op: 'guerisonComplete' }, { op: 'removeCondition', id: { id: 'extenue' }, all: true }];
/** Une rangée de fixture sans effet, sur toute la table. */
export const rangeeDeFixture = (id: string): RangeeDEtape => ({ id, label: id, min: 1, max: 100, ops: [] });
/** Les péripéties de la fixture, à la forme de LDB 51 l.212, l.215 et l.221. */
export const PERIPETIE_REPOSANTE: RangeeDEtape = { ...rangeeDeFixture('peripetie-reposante'), ops: GUERISON };
export const PERIPETIE_EREINTANTE: RangeeDEtape = {
  ...rangeeDeFixture('peripetie-ereintante'),
  consequence: {
    kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible', stake: { key: { dataset: 'voyage', kind: 'route-peripetie-survie' } } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'jourDeRetard' }] } },
  },
};
export const PERIPETIE_ATTAQUE: RangeeDEtape = {
  ...rangeeDeFixture('peripetie-attaque'),
  consequence: {
    kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible', stake: { key: { dataset: 'voyage', kind: 'route-peripetie-perception' } } },
    reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: false }] } },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } },
  },
};
/** Une table du jour d'un modèle de progression (`ModeleDeProgression.voyage.tablesDuJour`), posée en fixture sous son id :
 *  sa seule rangée `rangee`, sur tout son d10, à son lieu `lieu`. */
export interface TableDuJourDeFixture { id: IdsParEspace['tables.json']; lieu?: LieuDuJour; rangee: RangeeDEtape }

/** Le catalogue `cat` sous le cœur `coeur`, les tables du jour `tables` posées en fixture à la place des siennes.
 *  LDB 51 l.208 ; CRB 076 l.183 */
export function avecLesTablesDuJour(cat: Catalogue, tables: readonly TableDuJourDeFixture[], coeur: Coeur): Catalogue {
  const poses: DocumentDeTable[] = tables.map(({ id, lieu, rangee }) => ({
    type: 'tables', kind: 'tiree', id, label: id, source: { book: 'livre-de-base', page: 263 }, die: { n: 1, sides: 10 }, nature: 'rencontre',
    stake: { key: { dataset: 'voyage', kind: 'route-peripetie-table' } }, ...(lieu ? { lieu: { id: lieu } } : {}), entries: [{ ops: [], ...rangee, min: 1, max: 10 }],
  }));
  const { regles, ...fond } = livreDe(cat);
  return composer({ ...fond, 'tables.json': [...(fond['tables.json'] ?? []).filter((d) => !tables.some((t) => t.id === d.id)), ...poses] }, { regles: regles ?? {}, coeur });
}

type Modificateur = ProfilDeVoyage['modificateurs'][number];
const lent: Modificateur['when'] = { kind: 'mouvementDuGroupe', op: '<=', value: 3 };
const ajoutDuGroupeLent: Modificateur = { when: lent, effet: { ajoute: { rule: 'voyage-etapes-groupe-lent' } } };
const moitie: Modificateur = { when: { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'mouvementDuGroupe', op: '>=', value: 6 }] }, effet: { divise: 2 } };
const unEnSelle: Modificateur = { when: { kind: 'groupeEnSelle' }, effet: { ajoute: 1 } };
const moitieEnSelle: Modificateur = { when: { kind: 'groupeEnSelle' }, effet: { divise: 2 } };
/** Le Test au départ de la Compétence `skill` à la Difficulté `difficulty` : une Étape de moins à sa réussite, rien à son
 *  échec. */
const orientation = (difficulty: 'intermediaire' | 'difficile', skill = 'orientation'): NonNullable<ProfilDeVoyage['orientation']> => ({
  kind: 'test', test: { skill: { id: skill }, difficulty },
  reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n: -1 }] } },
  echec: { kind: 'sequence', etapes: [] },
});

/** Le document des profils de la fixture ; l'Empire est le profil par défaut. */
export const LIVRE_DES_PROFILS = {
  'profils-de-voyage.json': [
    { type: 'profils-de-voyage', id: EMPIRE, label: 'Empire', source, parDefaut: true, modificateurs: [ajoutDuGroupeLent, moitie], saisons, decalageDeLatitude: true, ...COMMUN },
    { type: 'profils-de-voyage', id: JUNGLE, label: 'Jungle', source, saisons, modificateurs: [
      { when: lent, effet: { ajoute: 1 } },
      { when: { kind: 'mouvementDuGroupe', op: '>=', value: 6 }, effet: { ajoute: -1 } },
    ], ...COMMUN },
    { type: 'profils-de-voyage', id: AJOUT_D_ABORD, label: 'Ajout d’abord', source, saisons, modificateurs: [unEnSelle, moitieEnSelle], ...COMMUN },
    { type: 'profils-de-voyage', id: MOITIE_D_ABORD, label: 'Moitié d’abord', source, saisons, modificateurs: [moitieEnSelle, unEnSelle], ...COMMUN },
    { type: 'profils-de-voyage', id: ORIENTATION_INTERMEDIAIRE, label: 'Orientation intermédiaire', source, saisons, modificateurs: [], orientation: orientation('intermediaire'), ...COMMUN },
    { type: 'profils-de-voyage', id: ORIENTATION_DIFFICILE, label: 'Orientation difficile', source, saisons, modificateurs: [], orientation: orientation('difficile'), ...COMMUN },
    { type: 'profils-de-voyage', id: TEST_AVANCE_AU_DEPART, label: 'Test avancé au départ', source, saisons, modificateurs: [], orientation: orientation('intermediaire', 'pistage'), ...COMMUN },
    { type: 'profils-de-voyage', id: ORIENTATION_REFUSEE, label: 'Orientation refusée', source, saisons, modificateurs: [], orientation: { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: 1 }] } }, ...COMMUN },
  ],
} satisfies LivreDeTest;

type RangeesDeSaison = readonly SaisonDeMeteo['entries'][number][];

/** Une saison de fixture qui s'ouvre au jour `debut`, froide si `froide`, et tire `entries` à son dé `die`. */
const saisonDeFixture = (id: string, debut: SaisonDeMeteo['debut'], entries: RangeesDeSaison, die: DiceSpec = { n: 1, sides: 10 }, froide?: true): SaisonDeMeteo => ({
  id, label: `Saison ${id}`, debut, provenanceDuDebut: { maison: 'Saison de fixture.' }, ...(froide ? { froide } : {}), die, entries: [...entries],
});

/** Le profil à deux saisons, et ses saisons de fixture à ajouter à celles de `weather.json` : la sèche s'ouvre le 17
 *  Sommerzeit (index 4) et tire le Temps sec, l'inondée le 17 Ulriczeit (index 10) et tire la Pluie. Lustria 83 l.21 */
export const LIVRE_DES_DEUX_SAISONS = {
  profil: { type: 'profils-de-voyage', id: DEUX_SAISONS, label: 'Deux saisons', source, saisons: [SAISON_SECHE, SAISON_INONDEE], modificateurs: [], ...COMMUN },
  saisons: [
    saisonDeFixture(SAISON_SECHE, { mois: 'sommerzeit', jour: 17 }, [{ min: 1, max: null, temps: { id: 'sec' } }]),
    saisonDeFixture(SAISON_INONDEE, { mois: 'ulriczeit', jour: 17 }, [{ min: 1, max: null, temps: { id: 'pluie' } }]),
  ],
} as const satisfies { profil: NonNullable<LivreDeTest['profils-de-voyage.json']>[number]; saisons: readonly SaisonDeMeteo[] };

/** Le début et le froid de chaque saison du calendrier d'une fixture (`saisonSchema`), déclarés par la fixture et jamais
 *  lus à `weather.json` : le printemps, froid, s'ouvre le 20 Vorhexen, l'été le 1er Pflugzeit, au
 *  lendemain de Mitterfruhl, l'automne le 5 Vorgeheim et l'hiver, froid, le 12 Brauzeit. Un jour intercalaire
 *  tombe dans la saison de la veille (`periodeALaDate`) : Mitterfruhl reste au printemps, et l'époque (Hexenstag,
 *  minute 0) y tombe. */
export const CALENDRIER_DE_FIXTURE = {
  printemps: { debut: { mois: 'vorhexen', jour: 20 }, froide: true },
  ete: { debut: { mois: 'pflugzeit', jour: 1 } },
  automne: { debut: { mois: 'vorgeheim', jour: 5 } },
  hiver: { debut: { mois: 'brauzeit', jour: 12 }, froide: true },
} as const satisfies Record<Season, { debut: SaisonDeMeteo['debut']; froide?: true }>;

/** Les quatre saisons du calendrier de fixture (`CALENDRIER_DE_FIXTURE`), chacune tirant `entries` au dé `die`. */
export const saisonsDuCalendrierDeFixture = (entries: RangeesDeSaison, die?: DiceSpec): SaisonDeMeteo[] =>
  saisonSchema.options.map((id) => {
    const { debut, ...froid } = CALENDRIER_DE_FIXTURE[id];
    return saisonDeFixture(id, debut, entries, die, 'froide' in froid ? froid.froide : undefined);
  });

/** La météo `meteo` au calendrier de fixture : ses saisons datées remplacées par celles qui tirent `entries` au dé `die`, ses tables
 *  de lieu gardées. */
export const meteoAuCalendrierDeFixture = (meteo: Catalogue['weather.json'], entries: RangeesDeSaison, die?: DiceSpec): Catalogue['weather.json'] =>
  ({ ...meteo, saisons: [...saisonsDuCalendrierDeFixture(entries, die), ...meteo.saisons.filter((s) => !s.debut)] });

/** Les douze mois impériaux, de 30 jours chacun, sous lesquels se jugent les débuts de `CALENDRIER_DE_FIXTURE`
 *  (`jourDuCalendrierSchema`). */
export const MOIS_DE_FIXTURE: NonNullable<LivreDeTest['calendarMonths.json']> = [
  'nachhexen', 'jahrdrung', 'pflugzeit', 'sigmarzeit', 'sommerzeit', 'vorgeheim', 'nachgeheim', 'erntezeit', 'brauzeit', 'kaldezeit', 'ulriczeit', 'vorhexen',
].map((id) => ({ id, type: 'calendarMonths', label: `Mois ${id}`, jours: 30, source }));

/** Le calendrier de fixture que date `toDate` : ses mois et un jour de semaine. */
export const LIVRE_DU_CALENDRIER: LivreDeTest = {
  'calendarMonths.json': MOIS_DE_FIXTURE,
  'calendarWeekdays.json': [{ id: 'jour-de-fixture', type: 'calendarWeekdays', label: 'Jour de fixture', source }],
};

/** Le catalogue `cat`, les saisons de sa météo remplacées par celles du calendrier de fixture, qui tirent le Beau temps :
 *  la saison d'une date se lit au calendrier de la fixture. */
export const avecLeCalendrierDeFixture = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, 'weather.json': meteoAuCalendrierDeFixture(cat['weather.json'], [{ min: 1, max: null, temps: { id: 'beau' } }]) }, { regles: regles ?? {} });
};

/** Le profil à la carte : le Test d'Orientation ou de Savoir du lieu au départ, Intermédiaire, Accessible quand le groupe
 *  porte la carte de fixture du trajet ; et la carte, à poser au catalogue avec lui. EDOC 050 l.9, EDOC 053 l.37 */
export const LIVRE_DE_LA_CARTE = {
  profil: {
    type: 'profils-de-voyage', id: ORIENTATION_A_LA_CARTE, label: 'Orientation à la carte', source, saisons, modificateurs: [],
    orientation: {
      kind: 'test', test: { skill: { id: 'orientation' }, ou: [{ skill: { id: 'savoir' }, duLieu: true }], difficulty: 'intermediaire', difficultyBy: [{ when: { kind: 'hasItem', objet: { id: CARTE_DE_FIXTURE }, duTrajet: true }, difficulty: 'accessible' }] },
      reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'etapes', n: -1 }] } },
      echec: { kind: 'sequence', etapes: [] },
    },
    ...COMMUN,
  },
  carte: { id: CARTE_DE_FIXTURE, type: 'trappings', label: 'Carte de fixture', accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, specsSource: 'lieuxDeLaCarte' },
} as const satisfies { profil: NonNullable<LivreDeTest['profils-de-voyage.json']>[number]; carte: NonNullable<LivreDeTest['trappings.json']>[number] };

/** Le catalogue `cat`, ses profils de voyage remplacés par ceux de la fixture et les tables d'Étape qu'ils tirent posées,
 *  chacune à la seule rangée `rencontre-<catégorie>`. */
export const avecLesProfils = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  const tables = avecLesTablesDEtape(documents['tables.json'] ?? [], { n: 1, sides: 100 }, (c) => [rangeeDeFixture(`rencontre-${c}`)]);
  return composer({ ...documents, ...LIVRE_DES_PROFILS, 'tables.json': tables }, { regles: regles ?? {} });
};

/** Le catalogue `cat`, chacun de ses profils de voyage portant la Phase d'arrivée `arrivee`. EDOC 055 l.15 */
export const avecLArrivee = (cat: Catalogue, arrivee: ProfilDeVoyage['arrivee']): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, 'profils-de-voyage.json': (documents['profils-de-voyage.json'] ?? []).map((p) => ({ ...p, arrivee })) }, { regles: regles ?? {} });
};

/** Le profil `id` de la fixture, lu sous `cat` (`avecLesProfils`). */
export const profilDe = (id: string, cat: Catalogue): ProfilDeVoyage => garanti(entreeDe('profilsDeVoyage', id, cat), id, 'profil de voyage de fixture');
