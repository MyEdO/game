/**
 * LECTURES de l'ENJEU d'une clé de dataset sous un catalogue (#5070) : ses catégories d'entrée à pool, le texte que
 * `resolveStake` (`src/data/index.ts`) rendrait et ses trous.
 */
import { sansRenvoiDePage } from '../../../lib/sansRenvoiDePage';
import { collectionDuCatalogue, entreeDe, type Catalogue, type CleDeListe, type EntreeDuDataset } from './catalogue';
import { findArcanePhenomenonById } from './arcanePhenomena';
import { rangeesNommees } from './effectTables';
import { rangeesDeCritiqueDeCoque } from './shipCriticals';
import { CLES_CODEX, DATASET_DE_LA_CATEGORIE, type CleCodex } from '../_cles-de-dataset.generated';
import type { z } from 'zod';
import type { authoredStakeSchema } from '../grammaire/mecanique/tests';
import type * as criticalsDef from '../defs/combat/criticals';
import type * as structureCriticalsDef from '../defs/combat/structure-criticals';
import type * as artilleryMisfireDef from '../defs/combat/artillery-misfire';
import type * as crewTestTypesDef from '../defs/mer/crew-test-types';
import { interpolate } from '../../../i18n/index';

/** CASCADE d'un enjeu de `stakes.json` : la famille de jets qu'il sert — ses valeurs sont celles de
 *  `StakeKey.dataset` (`schemas/defs/regles/stakes.ts`). */
export type StakeCascade = 'nuit' | 'voyage' | 'flux' | 'combat';

/** DATASET d'enjeux servant une famille de jets (#1117). Union FERMÉE : une cascade de plus est une
 *  valeur de `StakeCascade` et ses entrées dans `stakes.json` ; les trois autres familles portent leur
 *  enjeu sur l'ENTITÉ (météo, Activité, État) et ont chacune leur branche dans `texteDeLEnjeu`. */
export type StakeDataset = StakeCascade | 'meteo' | 'activite' | 'etat';

/** CLÉ d'enjeu — la coordonnée de la DONNÉE, jamais son texte. `entryId` fait DESCENDRE la résolution
 *  à l'ENTRÉE jouée quand elle existe (le symptôme d'une étape de maladie, la psychologie affrontée)
 *  ; sans lui, la résolution reste au `kind`. C'est la clé
 *  `{dataset, kind, entryId?}` du design #1117 — le repli sur `kind` est déclaré, jamais silencieux.
 *
 *  `entryCategory` couvre le cas UN KIND → N CATÉGORIES, que la déclaration statique du dataset ne
 *  peut pas trancher : une Blessure critique se joue sur la table de SA localisation
 *  (`criticalsTete`/`Bras`/`Corps`/`Jambe`), connue seulement au tirage. Le producteur la fournit
 *  alors avec l'`entryId` ; le catalogue déclaratif reste la SOURCE par défaut (le dynamique ne
 *  s'applique qu'aux kinds qui n'en déclarent aucune). */
export interface StakeKey {
  dataset: StakeDataset;
  /** L'id de l'entrée dans son dataset : l'enjeu d'une cascade, la météo, l'Activité, l'État. */
  kind: string;
  entryId?: string;
  entryCategory?: string;
}

/** CLÉ d'enjeu qu'un DOCUMENT vise (`catalogStakeSchema`) : la récupération d'un État n'en est pas une. */
export type CleDEnjeuSaisie = StakeKey & { dataset: Exclude<StakeDataset, 'etat'> };

/** Catégories d'entrée à pool NOMMÉES une à une, à côté de celles des tables tirées (`estDansLePool`). */
const CATEGORIES_NOMMEES_A_POOL = [
  'symptoms', 'seaShanties', 'petitsProdiges', 'maladies', 'psychologies', 'maneuvers', 'spells', 'mutations', 'mutationTables', 'arcanePhenomena',
  'tavernGames', 'talents', 'traits', 'trappings', 'qualities', 'etats', 'creatures', 'especes', 'careers', 'stars', 'regles', 'activities', 'skills', 'effectTableRows', 'rangeesDeCritiqueDeCoque', 'imparfaiteRows', 'actions', 'domains', 'gods', 'motivations', 'sortesDAmbition', 'jauges', 'optionsDeCreation', 'voiesDeDeplacement', 'plansDeCarriere', 'pregens',
  'profilsDeVoyage', 'weatherConditions', 'reglesOptionnelles', 'stations', 'lieuxServices', 'methodesDIntrigue', 'navalTraits',
] as const satisfies readonly CleCodex[];

/** Les VUES à pool : des catégories dont les entrées sont nichées dans un document. */
const VUES_A_POOL = {
  // L'effet d'un lieu sur le dé d'une incantation (`chiffres`, source `phenomene`). EDOC 101 l.13
  arcanePhenomena: { fichier: 'arcane-phenomena.json', a: (id, cat) => findArcanePhenomenonById(id, cat) !== undefined },
  // Le foyer du Test qu'une rangée tirée d'une table d'effets exige (`consequence`).
  effectTableRows: { fichier: 'tables.json', a: (id, cat) => rangeesNommees(cat).some(({ rangee }) => rangee.id === id) },
  // Le foyer du coup à l'équipage (`crewHit.test`). MSRC 29 l.35
  rangeesDeCritiqueDeCoque: { fichier: 'critiques-de-coque.json', a: (id, cat) => rangeesDeCritiqueDeCoque(cat).some(({ rangee }) => rangee.id === id) },
  imparfaiteRows: { fichier: 'miscast.json', a: (id, cat) => cat['miscast.json'].some((table) => table.entries.some((r) => r.id === id)) },
} as const satisfies Partial<Record<CleCodex, { fichier: keyof Catalogue; a: (id: string, cat: Catalogue) => boolean }>>;

const estVueAPool = (categorie: string): categorie is keyof typeof VUES_A_POOL => categorie in VUES_A_POOL;

/** Fichiers à TABLES TIRÉES dont CHAQUE catégorie Codex (`DATASET_DE_LA_CATEGORIE`) est un pool d'entrées : le nom
 *  est lié par le type au `file` de son def (#3923). */
const FICHIERS_DES_TABLES_TIREES: readonly string[] = [
  'criticals.json' satisfies typeof criticalsDef.file,
  'structure-criticals.json' satisfies typeof structureCriticalsDef.file,
  'artillery-misfire.json' satisfies typeof artilleryMisfireDef.file,
  'crew-test-types.json' satisfies typeof crewTestTypesDef.file,
];

/** Catégories à pool d'un fichier dont les autres catégories n'en sont pas, liées par le type aux clés Codex (#3923). */
const CATEGORIES_DES_TABLES_TIREES: readonly CleCodex[] = ['massBattleHazards'];

/** Catégories à pool des TABLES TIRÉES : leurs entrées sont les lignes de la table. */
const CATEGORIES_A_POOL_DES_TABLES_TIREES: ReadonlySet<string> = new Set(CLES_CODEX.filter((c) =>
  (c in DATASET_DE_LA_CATEGORIE && FICHIERS_DES_TABLES_TIREES.includes(DATASET_DE_LA_CATEGORIE[c].fichier)) || CATEGORIES_DES_TABLES_TIREES.includes(c)));

const NOMMEES: ReadonlySet<string> = new Set(CATEGORIES_NOMMEES_A_POOL);

/** La catégorie d'entrée `categorie` a-t-elle un pool ? */
export const categorieAPool = (categorie: string): boolean =>
  NOMMEES.has(categorie) || CATEGORIES_A_POOL_DES_TABLES_TIREES.has(categorie);

/** L'id `id` est-il une entrée du pool de la catégorie `categorie` sous `cat` ? */
export function estDansLePool(categorie: string, id: string, cat: Catalogue): boolean {
  if (!categorieAPool(categorie)) return false;
  if (estVueAPool(categorie)) return VUES_A_POOL[categorie].a(id, cat);
  return collectionDuCatalogue(DATASET_DE_LA_CATEGORIE[categorie].cle as CleDeListe, cat).some((e) => e.id === id);
}

/** Les documents dont les pools se lisent ; une génération à froid lit une table de catégories encore vide. */
export const DOCUMENTS_DES_POOLS = [...new Set([
  ...Object.values(VUES_A_POOL).map((v) => v.fichier),
  ...[...NOMMEES, ...CATEGORIES_A_POOL_DES_TABLES_TIREES].flatMap((c) => (c in DATASET_DE_LA_CATEGORIE ? [DATASET_DE_LA_CATEGORIE[c].fichier] : [])),
] as Extract<keyof Catalogue, `${string}.json`>[])];

/** Catégorie de l'ENTRÉE jouée d'une clé : celle que déclare l'enjeu `kind` de `stakes` (toutes cascades
 *  confondues), sinon `key.entryCategory` s'il a un pool. */
export function categorieDeLEntreeDeLEnjeu(key: StakeKey, cat: Catalogue): string | undefined {
  let declaree: string | undefined;
  for (const e of collectionDuCatalogue('stakes', cat)) if (e.id === key.kind && e.entryCategory) declaree = e.entryCategory;
  if (declaree) return declaree;
  return key.entryCategory !== undefined && categorieAPool(key.entryCategory) ? key.entryCategory : undefined;
}

/** Texte porté par l'ENTRÉE jouée, par catégorie : patron `ActivityDef.stake`. */
function texteDeLEntree(key: StakeKey, cat: Catalogue): string | undefined {
  if (!key.entryId) return undefined;
  switch (categorieDeLEntreeDeLEnjeu(key, cat)) {
    case 'psychologies': {
      const enjeu = entreeDe('psychologies', key.entryId, cat)?.stake;
      return enjeu && texteDesIssues(enjeu);
    }
    case 'maneuvers': return entreeDe('maneuvers', key.entryId, cat)?.stake;
    default: return undefined;
  }
}

/** Le foyer de règle qu'une entrée d'enjeu déclare (`rule`). */
type FoyerDeclare = EntreeDuDataset<'stakes'>['rule'] | EntreeDuDataset<'activities'>['rule'];

type EnjeuParIssue = z.output<typeof import('../grammaire/valeurs/enjeu').enjeuParIssueSchema>;
export type IssuesDuJet = Exclude<EnjeuParIssue, string>;

// Les lecteurs de texte et le Codex conservent aussi les paliers dans leur ordre d’origine.
export function texteDesIssues(enjeu: EnjeuParIssue): string {
  return typeof enjeu === 'string' ? enjeu : enjeu.map(({ titre, effet }) => titre ? titre + ' : ' + effet : effet).join('\n');
}

/** L'ENTRÉE d'enjeu de la clé sous `cat` : le texte qu'elle rend et le foyer qu'elle déclare ; `undefined` quand la
 *  clé ne nomme aucune entrée d'enjeu. */
export function texteDeLEnjeu(key: StakeKey, cat: Catalogue): { texte?: string; foyer?: FoyerDeclare } | undefined {
  if (key.dataset === 'meteo') {
    const enjeu = entreeDe('weatherConditions', key.kind, cat)?.stake;
    return enjeu ? { texte: enjeu } : undefined;
  }
  if (key.dataset === 'etat') {
    const recover = entreeDe('etats', key.kind, cat)?.recover;
    return recover ? { texte: recover.stake } : undefined;
  }
  if (key.dataset === 'activite') {
    const e = entreeDe('activities', key.kind, cat);
    return e?.stake ? { texte: texteDesIssues(e.stake), ...(e.rule ? { foyer: e.rule } : {}) } : undefined;
  }
  const e = collectionDuCatalogue('stakes', cat).find((x) => x.cascade === key.dataset && x.id === key.kind);
  if (!e) return undefined;
  const texte = texteDeLEntree(key, cat) ?? e.template;
  return { ...(texte ? { texte } : {}), ...(e.rule ? { foyer: e.rule } : {}) };
}

/** Un TROU du gabarit d'enjeu : `{nom}`, ou `{nom:singulier|pluriel}`, rempli par la valeur que le flux calcule (`CatalogStake.values`). */
const TROU_D_ENJEU = /\{(\w+)(?::[^|}]*\|[^}]*)?\}/g;
const trousDuGabarit = (texte: string): string[] => [...texte.matchAll(TROU_D_ENJEU)].map((m) => m[1]);

/** Le texte d'une référence d'enjeu de catalogue, avec les valeurs calculées par le flux. */
export function interpolerLEnjeu(
  ref: { key: StakeKey; values?: Record<string, string | number> }, texte: string | undefined,
): string | undefined {
  if (texte === undefined) return undefined;
  const manquant = trousDuGabarit(texte).find((nom) => ref.values?.[nom] == null);
  if (manquant) throw new Error(`resolveStake('${ref.key.dataset}/${ref.key.kind}') : valeur manquante pour « ${manquant} »`);
  return interpolate(sansRenvoiDePage(texte), ref.values);
}

/** Les TROUS du texte d'enjeu de la clé sous `cat` ; `undefined` quand la clé ne nomme aucune entrée d'enjeu. */
export function trousDeLEnjeu(key: CleDEnjeuSaisie, cat: Catalogue): string[] | undefined {
  const lu = texteDeLEnjeu(key, cat);
  return lu && trousDuGabarit(lu.texte ?? '');
}

/** L'enjeu authoré ou de catalogue parle-t-il ? Critère d'`enjeuParleSousCatalogue` hors enjeu dérivé. #1117 */
export function enjeuParle(stake: z.output<typeof authoredStakeSchema> | { readonly key: StakeKey } | undefined): boolean {
  if (!stake) return false;
  return 'authored' in stake ? !!stake.authored.trim() : true;
}
