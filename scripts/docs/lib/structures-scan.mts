import { analyserCorpus } from '../../guards/lib/dialecte.mjs';
import { estModule } from '../../guards/lib/importGraph.mjs';
import { estSuiteVitest } from '../../guards/lib/fichierVitest.mjs';
// SONDE des structures OBSERVÉES dans la donnée — moteur de mesure partagé par le générateur
// `scripts/docs/build-structures.mts` et la garde `src/data/structures-contrat.test.ts`.
// Uniquement des mesures : l'affichage vit dans le générateur, le stock dans `scripts/guards/lib/structuresStock.mjs`.
//
// Deux RACINES de documents : `src/data`, déclarée UNE fois (`RACINE_DES_DONNEES`), et les paquets de scène, le corpus que
// l'appelant passe, le contenu du commun par défaut (`paquetsDuCommun`), rangés sous `RACINE_DES_PAQUETS`.
// Les JSON sont lus UNE fois par run ; toutes les passes ci-dessous travaillent en mémoire.
//
// LE CŒUR EST L'INDEX DES IDS, SCOPÉ PAR DATASET (`id → Set<dataset>`) : la résolution se mesure
// PAR SITE `(dataset, champ, clé)`, jamais par chaîne globale. Cinq passes, dans cet ordre
// (l'ordre est un angle mort déclaré) :
//   1. INDEX RACINE   — l'identité de chaque entrée de racine (`id`/`key`/`nom`, ou la clé du record) : `id → Set<dataset>`.
//   2. SITES          — pour chaque site `(dataset, champ, clé)`, combien de ses valeurs résolvent
//      et vers QUELS datasets. Cible(s) MAJORITAIRE(S) = celles qui couvrent ≥ 50 % des valeurs
//      résolvantes du site ; une valeur qui ne résout que hors d'elles est AMBIGUË.
//   3. DOCUMENTS EMBARQUÉS — objet à clé d'identité, hors des sites GameOp et Condition et des porteurs d'op.
//      Le scan distingue le document de la référence par les TELLS et par la résolution majoritaire du SITE.
//      Leurs ids complètent l'index. C'est le SITE qui tranche, jamais la seule valeur : un id de
//      spécialisation qui collisionne avec l'id d'une carrière ne fait pas d'un `{id,label}` une
//      référence — et les tells (`label` + `source`, ou `label` + charge utile) passent avant lui.
//   4. SITES, RE-MESURÉS sur l'index complété par la passe 3 (les pions de scène sont indexés
//      AVANT que `members {entityId}` ne soit résolu).
//   5. MESURE — occurrences de référence, formes de valeur, ops, enveloppe, orphelines, ambiguës.
import { readFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { z } from 'zod';
import { parUnitesDeCode, listerArbre } from '../../guards/lib/lister.mjs';
import { paquetsDuCommun } from '../../guards/lib/paquetsDuCommun.mjs';
import { typeDuDocument } from '../../guards/lib/proseInline.mjs';
import { REGISTRIES } from './cibles-registres.mjs';
import { defsDeDocument } from './slots-registre.mjs';
import { choixDeclares, choixDesPayloadsDOp, introspecterDefs } from './zod-introspect.mjs';
import { famillesConstruites } from '../../../src/data/schemas/grammaire/mecanique/familles';
import { OP_DEFS } from '../../../src/data/schemas/grammaire/mecanique/opsRecursives';
import { IDS_PAR_ESPACE } from '../../../src/data/_ids.generated';
import { collectionsDesDocuments } from '../../../src/data/schemas/grammaire/collection-cle';
import { carteDuRecord, lireCleDEspace } from '../../../src/data/schemas/grammaire/cle-d-espace';
import { conceptDe } from '../../../src/data/schemas/grammaire/concepts';
import { classeDeProduit } from '../../../src/data/schemas/grammaire/produits';
import {
  auPlusProcheAncetre,
  coDescendre,
  declarationDEnfants,
  defDe,
  descendre,
  enfantsDe,
  valeursAdmises,
} from '../../../src/data/schemas/grammaire/descente';
import { documentDeLEntreePartielle } from '../../../src/data/schemas/grammaire/document';
import { declarationProseNommee, sourceHeritee } from '../../../src/data/schemas/grammaire/prose';
import type { RacineDocument, SchemaDef } from '../../../src/data/schemas/types';
import { TYPES, declarationDeRefTypee, espaceDe, type TypeEntite } from '../../../src/data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import * as ts from 'typescript/ast';
import {
  CLES_DE_SPECIALISATION,
  CLES_IDENTITE,
  CLES_PROSE_SANS_REFERENCE,
  estCleScopee,
  CLES_RESERVEES,
  CONCEPTS,
  CONCEPT_DE_LA_POSE,
  CONCEPT_REFERENCE,
  entreeDeLaPose,
  GRAPHIE_REFERENCE,
  GRAPHIES_ENVELOPPANTES,
  ROLES_ENVELOPPE,
  RX_CLE_REFERENCE,
  CLES_DE_VALEUR,
  signature,
  type Concept,
  type IdConceptPose,
  type Strate,
} from './structures-lexique.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';

export type Racine = {
  id: string;
  dir: string;
  motif: string;
  suffixe: string;
  recursif: boolean;
};

export const RACINE_DES_DONNEES: Racine = { id: 'src/data', dir: 'src/data', motif: '*.json', suffixe: '.json', recursif: false };

/** La racine documentaire des paquets de scène (`RacineDocument`, `src/data/schemas/types.ts`), où leurs defs vivent. */
export const RACINE_DES_PAQUETS: RacineDocument = 'src/scenes';

export type Document = { racine: string; chemin: string; nom: string };

/**
 * NOM d'un document tel que le scan le key : son BASENAME. Les defs de `src/scenes` déclarent un
 * CHEMIN RELATIF à leur racine (`<x>/<x>-projet.json`) là où `listerDocuments` rend un basename
 * (`<x>-projet.json`) : toute jointure DÉCLARÉ × OBSERVÉ passe par ici, jamais par `file` brut.
 */
export const nomDeDocument = (file: string): string => file.split(/[\\/]/).pop() ?? file;

/** Classe de type d'une valeur JSON (jamais `typeof` nu : `null` et les tableaux comptent à part). */
const classeDeType = (v: unknown): string =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'object' ? 'object' : typeof v;

/**
 * CHARGE d'un document de famille `record` : un record porte son
 * ENVELOPPE (`id`/`type`/`label`) et sa carte clé→valeur sous `entries`. Le régime `valeurs` descend
 * donc dans `entries` quand elle est présente — sans quoi il prendrait `id`/`type`/`label`/`entries`
 * pour les clés de premier niveau du record, et les VRAIES clés sortiraient de l'index des ids.
 * Un record NU (racine plate, sans `entries`) est rendu tel quel. #1467
 */
const chargeRecord = (brut: unknown): unknown => {
  const entries = estObjet(brut) ? (brut as Record<string, unknown>).entries : undefined;
  return estObjet(entries) ? entries : brut;
};

/**
 * RÉGIME D'ENTRÉES d'un document : d'où viennent ses entrées, donc de qui sont les « clés de
 * premier niveau ». La famille DÉCLARÉE (introspection zod, `zod-introspect.mts`) tranche :
 *   `liste`  → `elements` : une entrée par élément du tableau racine ;
 *   `record` → `valeurs`  : une entrée par valeur de l'objet racine ;
 *   sinon    → `racine`   : le document EST son entrée (famille `config`), ses clés de premier
 *                           niveau sont celles de sa racine.
 * Hors registre (les documents de scène), la racine JSON tranche seule, même règle.
 */
const regimeEntrees = (brut: unknown, familleDeclaree?: string): 'elements' | 'valeurs' | 'racine' => {
  if (familleDeclaree?.startsWith('liste')) return 'elements';
  if (familleDeclaree?.startsWith('record')) return 'valeurs';
  if (familleDeclaree) return 'racine';
  return Array.isArray(brut) ? 'elements' : 'racine';
};

/** Liste les documents de `RACINE_DES_DONNEES` puis les paquets `paquets` (chemins POSIX relatifs à `root`), chemins
 *  POSIX relatifs à la racine du dépôt. */
export function listerDocuments(root: string, paquets: readonly string[] = paquetsDuCommun(root)): Document[] {
  const racine = RACINE_DES_DONNEES;
  const base = join(root, racine.dir);
  const donnees = listerArbre(base, {
    descendre: () => racine.recursif,
    filtre: (r) => r.endsWith(racine.suffixe) && !basename(r).startsWith('_'),
  }).map((rel) => ({ racine: racine.id, chemin: relative(root, join(base, rel)).split('\\').join('/'), nom: basename(rel) }));
  return [...donnees, ...paquets.map((chemin) => ({ racine: RACINE_DES_PAQUETS, chemin, nom: basename(chemin) }))];
}

export function lireDocuments(root: string, paquets?: readonly string[]) {
  const docs = listerDocuments(root, paquets);
  const brutParDocument = new Map<string, unknown>(
    docs.map((d) => [d.chemin, JSON.parse(readFileSync(join(root, d.chemin), 'utf8')) as unknown]),
  );
  const brutParNom: ReadonlyMap<string, unknown> = new Map(docs.map((d) => [d.nom, brutParDocument.get(d.chemin)]));
  return { docs, brutParDocument, brutParNom };
}

const inc = <K,>(m: Map<K, number>, k: K, n = 1) => m.set(k, (m.get(k) ?? 0) + n);

/** Régime d'une valeur de `price` (la colonne Prix du RAW n'a pas UNE forme, elle en a plusieurs). */
const regimePrix = (v: unknown): string =>
  v === null
    ? 'absent (null)'
    : Array.isArray(v)
      ? 'tableau'
      : typeof v === 'object'
        ? `objet {${signature(Object.keys(v as object))}}`
        : typeof v === 'string'
          ? v === 'ND'
            ? "littéral « ND »"
            : 'chaîne libre'
          : typeof v === 'number'
            ? 'nombre'
            : typeof v === 'boolean'
              ? 'booléen'
              : 'autre';

/**
 * Texte normalisé pour la résolution d'un `{texte}` vers un libellé d'entité : casse, accents,
 * PONCTUATION (repliée en espace) et espaces multiples.
 */
const normaliserLibelle = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** NATURE devinée d'une valeur d'`arg` — dénominateur A11 de #1466 (motif, jamais un verdict). */
const natureParametre = (v: string): string => {
  if (/^-?\d+(\.\d+)?$/.test(v)) return 'nombre';
  if (/^\d+\+$/.test(v)) return 'seuil `N+`';
  if (/^(tres-petit|petit|moyen|grand|enorme|monstrueux)$/i.test(v)) return 'taille';
  if (/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(v)) return 'id d’entité';
  if (/\s/.test(v.trim()) && v.trim().split(/\s+/).length > 3) return 'prose';
  return 'enum-libellé';
};

export type Contexte = {
  /** Dataset PORTEUR de l'objet (`''` = aucun — un littéral de schéma n'a pas de dataset). */
  dataset: string;
  /** Nom de la clé sous laquelle l'objet pend (`''` = racine du document). */
  champ: string;
  /** Concepts dont le SITE d'appel a mesuré la candidature structurelle (cf. `plage`). */
  candidats?: readonly string[];
  /** Les POSES de grammaire de l'objet (`posesDesObjets`) : absentes, seuls le noyau et les entrées nues
   *  du lexique répondent — un littéral de schéma n'en a pas. */
  poses?: ReadonlySet<IdConceptPose>;
  /**
   * Lève la clause `horsDesignation` du lexique le temps d'un appel : le classement rend alors le
   * concept qui AURAIT revendiqué l'objet sans elle. Sert à MESURER ce que la clause écarte (§1 du
   * doc), jamais à classer — le scan ne pose jamais de forme sur ce retour.
   */
  malgreDesignation?: boolean;
};

export type Classement = {
  concept: string;
  strate: Strate;
  statut: 'cible' | 'historique' | 'declaree' | 'divergente';
  note: string;
  signature: string;
};

/**
 * Concepts CLASSABLES par leur forme propre : tous ceux que l'index des ids ne décide pas (ni
 * référence, ni liste d'ids nus). Le filtre porte sur la RÉSOLUTION, jamais sur la STRATE — un
 * concept d'ENVELOPPE (strate `Document`) se classe par son noyau exactement comme une valeur, en UNE
 * entrée de tableau au lexique. À ne pas confondre avec `CLES_DE_VALEUR` (`structures-lexique.mts`),
 * qui dérive de la STRATE parce qu'elle sert un autre usage (la charge utile de `tellsDeDocument`).
 */
const CONCEPTS_CLASSABLES = CONCEPTS.filter((c) => !c.resolvables && !c.listeIdsNus);
const CONCEPT_PROSE_NOMMEE = CONCEPTS_CLASSABLES.find((c) => c.reconnaitProseNommee);

/** Concepts que seul le SITE peut proposer (`exigeCandidatureStructurelle`) — la liste se DÉDUIT du
 *  lexique, elle ne se nomme pas au call-site : ajouter un concept structurel au lexique suffit. */
const CONCEPTS_STRUCTURELS = CONCEPTS_CLASSABLES.filter((c) => c.exigeCandidatureStructurelle && c.noyau?.length);

/**
 * Ids des concepts structurels dont l'objet `o` porte TOUT le noyau en BORNE — un nombre, ou `null`
 * d'une bande OUVERTE (`plageOuverteSchema`, `src/data/schemas/grammaire/valeurs/plages.ts`), au moins une
 * borne écrite. `dansTableau` dit
 * la POSITION du porteur : un concept qui déclare `candidatureHorsTableau` est candidat des deux
 * côtés, les autres restent bornés à l'élément de tableau. La liste vient du LEXIQUE (#842) — aucun
 * concept n'est nommé ici.
 */
const candidatsStructurels = (o: Record<string, unknown>, dansTableau: boolean): string[] =>
  CONCEPTS_STRUCTURELS.filter(
    (c) => (dansTableau || c.candidatureHorsTableau) && porteSesBornes(o, c.noyau!),
  ).map((c) => c.id);

/** Le noyau `ks` est tout entier en BORNE (nombre, ou `null` d'une bande ouverte), au moins une écrite. */
const porteSesBornes = (o: Record<string, unknown>, ks: readonly string[]): boolean =>
  ks.every((k) => typeof o[k] === 'number' || o[k] === null) && ks.some((k) => typeof o[k] === 'number');

/** Statut d'une signature pour un objet qui porte `poses`, lu sur son entrée de lexique (`entreeDeLaPose`). */
const statutDe = (c: Concept, sig: string, poses?: ReadonlySet<IdConceptPose>): Classement => {
  const hit = entreeDeLaPose(c, sig, poses);
  return { concept: c.id, strate: c.strate, statut: hit?.statut ?? 'divergente', note: hit?.note ?? '', signature: sig };
};

/** L'objet DÉSIGNE une entité : il porte une clé d'IDENTITÉ, ou une clé dont le NOM annonce une
 *  référence. Source unique de la clause `horsDesignation` et de sa mesure. */
export const designeUneEntite = (cles: readonly string[]): boolean =>
  cles.some((k) => (CLES_IDENTITE as readonly string[]).includes(k) || RX_CLE_REFERENCE.test(k));

/** Le concept CLASSABLE que nomment les poses de l'objet (`CONCEPT_DE_LA_POSE`) ; deux concepts lèvent. */
const conceptDesPoses = (poses: ReadonlySet<IdConceptPose> | undefined): Concept | undefined => {
  const ids = new Set([...(poses ?? [])].map((p) => CONCEPT_DE_LA_POSE[p]));
  if (ids.size > 1) throw new Error(`un objet porte les poses de deux concepts : ${[...poses!].join(', ')}.`);
  return CONCEPTS_CLASSABLES.find((c) => ids.has(c.id));
};

/**
 * Classement d'un objet dans un concept de VALEUR — par sa POSE de grammaire d'abord
 * (`CONCEPT_DE_LA_POSE`), sinon par le NOM de la clé qui le porte quand le concept en déclare un
 * (`price` → `prix`), sinon par son NOYAU de clés. Aucun seuil, aucun vocabulaire : un concept de
 * valeur est reconnu à son nœud ou à ses clés propres, pas à la fréquence de ses voisins. `null` = ce
 * n'est pas une valeur du lexique.
 */
export function classerValeur(sig: string, cles: readonly string[], contexte: Contexte = { dataset: '', champ: '' }): Classement | null {
  const pose = conceptDesPoses(contexte.poses);
  if (pose) return statutDe(pose, projeteValeur(pose.id, cles) || sig, contexte.poses);
  const set = new Set(cles);
  for (const c of CONCEPTS_CLASSABLES) {
    if (c.exigeCandidatureStructurelle && !contexte.candidats?.includes(c.id)) continue;
    if (c.datasets && !c.datasets.includes(contexte.dataset)) continue;
    const parChamp = c.champs?.includes(contexte.champ) ?? false;
    const parNoyau = c.noyau ? c.noyau.filter((k) => set.has(k)).length >= (c.noyauMin ?? c.noyau.length) : false;
    // `coPresence` DÉCLARÉE : le concept n'est retenu que si l'objet porte au moins une de ces clés,
    // sinon on continue vers le concept suivant (`bornes` avant `plage`, même noyau), ou vers aucun
    // (porteur hors concept : `plusBF` des `grantNaturalWeapon` sans `flat`, écarté de `degats-arme`).
    if (c.coPresence && !c.coPresence.some((k) => set.has(k))) continue;
    // `horsDesignation` DÉCLARÉE : un objet qui DÉSIGNE une entité n'est pas la valeur du concept
    // (`test` cède ainsi les objets qui portent `difficulty` en champ d'une entité ou d'une
    // référence, partition mesurée au lexique). Le concept suivant, puis la résolution vers l'index, en décident.
    if (c.horsDesignation && !contexte.malgreDesignation && designeUneEntite(cles)) continue;
    if (parChamp || parNoyau) return statutDe(c, projeteValeur(c.id, cles) || sig, contexte.poses);
  }
  return null;
}

/**
 * SIGNATURE PROJETÉE d'un objet de référence : on garde les clés de la GRAPHIE du lexique et les
 * clés qui RÉSOLVENT, la charge utile est repliée en `+…`. Sans cette projection, une même graphie
 * produirait autant de lignes de stock que le porteur a de variantes de charge utile.
 */
const signatureProjetee = (cles: readonly string[], resolvantes: ReadonlySet<string>): string => {
  const projete = cles.filter((k) => resolvantes.has(k) || GRAPHIE_REFERENCE.has(k));
  return signature(projete) + (cles.length > projete.length ? '+…' : '');
};

/** Vocabulaire propre d'un concept de VALEUR : les clés que ses signatures et son noyau nomment. */
const VOCABULAIRE_VALEUR = new Map(
  CONCEPTS.map((c) => [c.id, new Set([...c.signatures.flatMap((s) => s.sig.split(',')), ...(c.noyau ?? [])])]),
);

/**
 * Une valeur mesurée AILLEURS que sous sa forme propre (une plage aplatie dans une rangée de table)
 * est enregistrée sous sa PROJECTION sur le vocabulaire du concept : sans quoi une même divergence
 * produirait autant de lignes de stock que la table a de variantes de charge utile.
 */
const projeteValeur = (concept: string, cles: readonly string[]): string => {
  const vocab = VOCABULAIRE_VALEUR.get(concept)!;
  const projete = cles.filter((k) => vocab.has(k));
  return signature(projete) + (cles.length > projete.length ? '+…' : '');
};

export type CleNiveau1 = { cle: string; n: number; parClasse: Array<{ classe: string; n: number }> };
export type GroupeEnveloppe = {
  document: string;
  chemin: string;
  /** `racine` = les entrées du document ; `embarqué` = un document plus bas dans l'arbre. */
  portee: 'racine' | 'embarqué';
  /** Famille du document porteur (`entité`, `table`, `config`, `record`). */
  famille: string;
  /** Record : l'identité est portée par la CLÉ de l'entrée, pas par une clé de l'objet. */
  identiteParCle?: boolean;
  /** `type` du document de RACINE (`typeDuDocument`) : il ouvre les régimes déclarés par type
   *  (`requiseSelon` d'un rôle). Sans lui, aucun régime d'exemption ne s'applique. */
  type?: string;
  nbEntrees: number;
  cles: CleNiveau1[];
};
export type DivergenceEnveloppe = {
  role: string;
  cle: string;
  motif: 'clé divergente' | 'type divergent' | 'clé absente' | 'cible partielle';
  detail: string;
  document: string;
  chemin: string;
  entrees: number;
};
export type FormeObservee = {
  concept: string;
  strate: Strate;
  famille: string;
  dataset: string;
  champ: string;
  signature: string;
  statut: 'cible' | 'historique' | 'declaree' | 'divergente';
  note: string;
  occurrences: number;
  /** Occurrences dont un `{texte}` narratif résout vers le `label` d'une entité (références seules). */
  resolvables: number;
  /** Datasets vers lesquels les valeurs de cette forme résolvent (références seulement). */
  cibles: string[];
  /** Les poses de grammaire de ses objets (`posesDesObjets`) : elles lisent ses cibles (`ciblesDesPoses`). */
  poses: IdConceptPose[];
};
/**
 * UNE occurrence de référence comptée par le scan, avec le COUPLE `(dataset, champ)` qu'il lui
 * attribue et le `statut` de sa forme — une instance par occurrence, l'unité du champ `occurrences`
 * des formes de la strate `Référence` (#3021).
 */
export type OccurrenceDeReference = { readonly dataset: string; readonly champ: string; readonly statut: FormeObservee['statut'] };
/**
 * Occurrences de référence keyées par leur PORTEUR (l'objet ou la liste PARSÉS du document, par
 * identité) puis par la CLÉ ou l'INDICE qui y pose la valeur : c'est la case où une valeur lue à un
 * path déclaré tombe.
 */
export type ReferencesParPorteur = ReadonlyMap<object, ReadonlyMap<string | number, OccurrenceDeReference>>;
export type SignatureOrpheline = {
  dataset: string;
  champ: string;
  signature: string;
  motif: 'clé de référence non résolue' | 'clé réservée' | 'identité non résolue';
  occurrences: number;
};
export type OpObservee = { op: string; signature: string; dataset: string; occurrences: number };

type RefusDOp = 'op inconnue' | 'charge refusée';
type MecaniqueDuSite = 'op' | RefusDOp | 'condition' | 'condition refusée';
type AutrePorteurDOp = {
  motif: RefusDOp | 'hors site GameOp';
  op: string | undefined;
  kind: string;
  signature: string;
  dataset: string;
  champ: string;
  occurrences: number;
};
/** Valeur qui résout, mais SEULEMENT vers un dataset hors des cibles majoritaires de son site. */
export type ResolutionAmbigue = {
  dataset: string;
  champ: string;
  cle: string;
  valeur: string;
  parasites: string[];
  majoritaires: string[];
  occurrences: number;
};
export type DocumentObserve = Document & {
  racineJson: string;
  familleDeclaree: string;
  famille: string;
  regime: 'elements' | 'valeurs' | 'racine';
  nbEntrees: number;
  clesNiveau1: CleNiveau1[];
};
export type Homonyme = {
  cle: string;
  classes: string[];
  total: number;
  parClasse: Array<{ classe: string; datasets: string[] }>;
};
export type Parametre = { valeur: string; occurrences: number; racines: string[]; datasets: string[]; nature: string };
export type Collision = { id: string; datasets: string[] };

const ajouteCle = (cles: Map<string, CleNiveau1>, k: string, v: unknown) => {
  if (!cles.has(k)) cles.set(k, { cle: k, n: 0, parClasse: [] });
  const e = cles.get(k)!;
  e.n += 1;
  const classe = classeDeType(v);
  const vue = e.parClasse.find((c) => c.classe === classe);
  if (vue) vue.n += 1;
  else e.parClasse.push({ classe, n: 1 });
};
const trieCles = (cles: Map<string, CleNiveau1>): CleNiveau1[] =>
  [...cles.values()]
    .sort((a, b) => parUnitesDeCode(a.cle, b.cle))
    .map((c) => ({ ...c, parClasse: [...c.parClasse].sort((a, b) => parUnitesDeCode(a.classe, b.classe)) }));

/**
 * Graphies dont la valeur n'est PAS un id (objet enveloppé, texte narratif) : un objet dont la
 * signature n'est faite QUE de celles-là est une forme de référence même quand rien ne résout —
 * `{wildcard:{…}}`, `{texte:"…"}` (#1463).
 */
const GRAPHIES_SANS_ID: ReadonlySet<string> = new Set<string>([...GRAPHIES_ENVELOPPANTES, 'texte']);

/** Clés d'ENVELOPPE d'un document : elles ne comptent pas comme charge utile dans les tells. */
const CLES_HORS_CHARGE: ReadonlySet<string> = new Set<string>([
  ...CLES_IDENTITE,
  ...CLES_PROSE_SANS_REFERENCE,
  'desc',
  'source',
  'texte',
]);

type Obj = Record<string, unknown>;

/** Valeur d'identité d'un objet (première clé d'identité portant une chaîne non vide). */
const identiteDe = (o: Obj): { cle: string; valeur: string } | null => {
  for (const k of CLES_IDENTITE) {
    const v = o[k];
    if (typeof v === 'string' && v.trim()) return { cle: k, valeur: v };
  }
  return null;
};

/**
 * Parcours de tout objet sous `racine`, avec le CHAMP porteur (clé du parent) et son chemin. Un objet
 * que `saute` retient n'est ni visité ni descendu — sauf `racine` elle-même. Le `of` d'un choix
 * `{pick, of}` (`parmi`, `grammaire/ref.ts`) est transparent : ses options gardent le champ du choix.
 */
function parcourir(
  racine: unknown,
  visite: (o: Obj, champ: string, chemin: string, dansTableau: boolean) => void,
  saute: (o: Obj) => boolean = () => false,
) {
  const marche = (n: unknown, champ: string, chemin: string, dansTableau: boolean): void => {
    if (Array.isArray(n)) return void n.forEach((x) => marche(x, champ, chemin, true));
    if (!estObjet(n) || (n !== racine && saute(n))) return;
    visite(n, champ, chemin, dansTableau);
    for (const [k, v] of Object.entries(n)) marche(v, k === 'of' && 'pick' in n ? champ : k, chemin ? `${chemin}.${k}` : k, false);
  };
  marche(racine, '', '', false);
}

/** Fiche d'une ENTRÉE PARTIELLE embarquée (`entreesPartiellesEmbarquees`). */
export type EntreePartielleEmbarquee = {
  /** Nom du document dont l'objet est l'entrée partielle (`documentDeLEntreePartielle`). */
  readonly document: string;
  /** Nom du document hôte. */
  readonly hote: string;
  /** Plus proche ANCÊTRE (l'objet exclu) portant un `id` chaîne (`auPlusProcheAncetre`,
   *  `grammaire/descente.ts`), resp. la `source` héritée (`sourceHeritee`, `grammaire/prose.ts`). */
  readonly id?: string;
  readonly source?: Readonly<Record<string, unknown>>;
};

/**
 * ENTRÉES PARTIELLES EMBARQUÉES : chaque objet d'un document du corpus qui est une entrée PARTIELLE
 * d'un document D, → sa fiche (`EntreePartielleEmbarquee`). Repéré par la co-descente (`coDescendre`) :
 * un point dont un nœud porte la marque `documentDeLEntreePartielle` (`grammaire/document.ts`) ET dont
 * la valeur en est une INSTANCE (le nœud la parse : `ouverts` garde toutes les branches d'une union
 * simple, `grammaire/descente.ts`), D retrouvé par l'identité de `schema`. Seuls les documents dont le
 * schéma atteint une entrée partielle (`descendre`) sont co-descendus.
 */
export function entreesPartiellesEmbarquees(
  bruts: ReadonlyMap<string, unknown>,
  defs: readonly { readonly file: string; readonly schema: unknown }[],
): Map<object, EntreePartielleEmbarquee> {
  const reperes = new Map<object, EntreePartielleEmbarquee>();
  const fichierDuSchema = new Map<unknown, string>(defs.map((d) => [d.schema, d.file]));
  const embarqueUneEntreePartielle = (schema: unknown): boolean => {
    let oui = false;
    descendre([schema], ({ noeud }) => {
      if (!documentDeLEntreePartielle(noeud)) return;
      oui = true;
      return 'arreter';
    });
    return oui;
  };
  for (const d of defs) {
    if (!bruts.has(d.file) || !embarqueUneEntreePartielle(d.schema)) continue;
    coDescendre(d.schema, bruts.get(d.file), (p) => {
      if (!estObjet(p.valeur)) return;
      for (const n of p.noeuds) {
        const schemaCible = documentDeLEntreePartielle(n);
        if (!schemaCible || !parserSousCatalogue(n as z.ZodType, p.valeur, catalogueDuProcessus()).success) continue;
        const cible = fichierDuSchema.get(schemaCible);
        const lieu = `${d.file} › ${p.chemin.join('.')}`;
        if (cible === undefined) throw new Error(`${lieu} — entrée partielle d'un document absent des defs.`);
        const deja = reperes.get(p.valeur)?.document;
        if (deja !== undefined && deja !== cible) throw new Error(`${lieu} — entrée partielle de DEUX documents : ${deja}, ${cible}.`);
        const id = auPlusProcheAncetre(p, (o) => (typeof o.id === 'string' ? o.id : undefined));
        const source = sourceHeritee(p);
        reperes.set(p.valeur, { document: cible, hote: d.file, ...(id !== undefined ? { id } : {}), ...(source !== undefined ? { source } : {}) });
      }
    });
  }
  return reperes;
}

/**
 * Le TYPE que nomme chaque valeur de `type` d'une référence TYPÉE déclarée par un schéma des defs (`branches` de
 * `declarationDeRefTypee`, `grammaire/ref.ts`) : une valeur hors `TYPES` y nomme le type de sa sous-liste. Une valeur qui
 * nommerait deux types LÈVE.
 */
export function typesDesRefsTypees(defs: readonly { readonly file: string; readonly schema: unknown }[]): Map<string, TypeEntite> {
  const types = new Map<string, TypeEntite>();
  for (const d of defs)
    descendre([d.schema], ({ noeud }) => {
      for (const [valeur, { type }] of Object.entries(declarationDeRefTypee(noeud)?.branches ?? {})) {
        const deja = types.get(valeur);
        if (deja !== undefined && deja !== type) throw new Error(`${d.file} — la valeur de type « ${valeur} » nomme deux types : ${deja}, ${type}.`);
        types.set(valeur, type);
      }
    });
  return types;
}

/**
 * Clés de niveau 1 PORTÉES par la donnée de chaque document, keyées par nom : celles de ses entrées de
 * racine (`clesNiveau1`) et celles de ses entrées partielles embarquées (`entreesPartiellesEmbarquees`).
 */
export function clesPortees(
  documents: readonly { readonly nom: string; readonly clesNiveau1: readonly { readonly cle: string }[] }[],
  reperes: ReadonlyMap<object, EntreePartielleEmbarquee>,
): Map<string, Set<string>> {
  const portees = new Map(documents.map((d) => [d.nom, new Set(d.clesNiveau1.map((k) => k.cle))]));
  for (const [objet, { document: cible }] of reperes) {
    if (!portees.has(cible)) portees.set(cible, new Set());
    for (const k of Object.keys(objet)) portees.get(cible)!.add(k);
  }
  return portees;
}

/** Les types de nœud dont l'enfant est une clé FACULTATIVE d'un objet. */
const CLES_FACULTATIVES: ReadonlySet<string> = new Set(['optional', 'default']);

/**
 * La valeur `valeur` tient-elle dans les CLÉS du nœud objet `noeud` : clés de la valeur ⊆ clés
 * déclarées, et clés requises ⊆ clés de la valeur. `ouverts` garde toutes les branches d'une union
 * non discriminée (`coDescendre`) : sans ce filtre, `{bonusOf}` recevrait les poses de `formule`.
 */
const clesCompatibles = (noeud: unknown, valeur: Obj): boolean => {
  if (defDe(noeud)?.type !== 'object') return true;
  const declarees = enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [{ cle: e.cle, noeud: e.noeud }]));
  const noms = new Set(declarees.map((e) => e.cle));
  return Object.keys(valeur).every((k) => noms.has(k)) && declarees.every((e) => CLES_FACULTATIVES.has(defDe(e.noeud)?.type ?? '') || e.cle in valeur);
};

/**
 * Les POSES de grammaire de chaque objet de la donnée (`conceptDe`), lues sur les nœuds que la
 * co-descente de son document lui ouvre et dont il tient les clés (`clesCompatibles`). L'entrée
 * partielle embarquée est co-descendue par son hôte.
 */
export function posesDesObjets(defs: readonly SchemaDef[], brutParNom: ReadonlyMap<string, unknown>): WeakMap<object, Set<IdConceptPose>> {
  const poses = new WeakMap<object, Set<IdConceptPose>>();
  for (const d of defs) {
    if (!brutParNom.has(d.file)) continue;
    coDescendre(d.schema, brutParNom.get(d.file), ({ noeuds, valeur }) => {
      if (!estObjet(valeur)) return;
      const siennes = poses.get(valeur) ?? new Set<IdConceptPose>();
      for (const n of noeuds) {
        const id = conceptDe(n);
        if (id && clesCompatibles(n, valeur)) siennes.add(id);
      }
      poses.set(valeur, siennes);
    });
  }
  return poses;
}

/** Le nœud local ouvert par coDescendre porte la famille et juge son propre régime. */
function mecaniquesDesObjets(defs: readonly SchemaDef[], brutParNom: ReadonlyMap<string, unknown>) {
  const mecaniques = new WeakMap<object, MecaniqueDuSite>();
  const corpsDesConditions = new Set(
    famillesConstruites().flatMap(({ condition }) => enfantsDe(condition).map(({ noeud }) => noeud)),
  );
  for (const { file, schema } of defs) {
    if (!brutParNom.has(file)) continue;
    coDescendre(schema, brutParNom.get(file), ({ noeuds, valeur }) => {
      if (!estObjet(valeur)) return;
      let refus: RefusDOp | undefined;
      let condition: 'condition' | 'condition refusée' | undefined;
      for (const noeud of noeuds) {
        if (!(noeud instanceof z.ZodType)) continue;
        const declaration = declarationDEnfants(noeud);
        if (declaration?.nature === 'payloads-op') {
          if (parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) {
            mecaniques.set(valeur, 'op');
            return;
          }
          if (typeof valeur.op !== 'string' || declaration.choisir(valeur).length) refus = 'charge refusée';
          else refus ??= 'op inconnue';
        } else if (defDe(noeud)?.type === 'lazy' && enfantsDe(noeud).some((enfant) => corpsDesConditions.has(enfant.noeud))) {
          if (parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) condition = 'condition';
          else condition ??= 'condition refusée';
        }
      }
      const mecanique = condition === 'condition' ? condition : refus ?? condition;
      if (mecanique) mecaniques.set(valeur, mecanique);
    });
  }
  return mecaniques;
}

/**
 * Mesure OBSERVÉE sur les deux racines.
 * @param root racine absolue du dépôt
 * @param defs les defs des documents, keyés par BASENAME (`defsDeDocument`) : leur famille déclarée
 *   (`introspecterDefs`) donne le RÉGIME D'ENTRÉES, et la co-descente de leur schéma
 *   (`collectionsDesDocuments`) les COLLECTIONS À CLÉ déclarées. Un document sans def est classé par
 *   sa racine JSON.
 * @param choixDeclares nom de document → clé → littéraux d'enum déclarés par son schéma zod
 *   (`choixDeclares`) : une clé dont la valeur est l'un d'eux est un DISCRIMINANT, jamais une
 *   référence. Absente = aucune fermeture d'enum — repli sans population depuis #1466 L1a.
 * @param choixDesOps op → champ du payload → littéraux d'enum que ce champ déclare
 *   (`choixDesPayloadsDOp`, #2818) : sur un objet qui porte `op: X`, la clé `k` dont la valeur est l'un
 *   d'eux n'ouvre pas de référence. Absente = aucun payload fermé.
 * @param paquets les paquets de scène mesurés, chemins relatifs à `root` (`listerDocuments`).
 */
export function scannerDonnees(
  root: string,
  defs: readonly SchemaDef[],
  choixDeclares: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>> = new Map(),
  choixDesOps: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>> = new Map(),
  paquets?: readonly string[],
) {
  const { docs, brutParDocument, brutParNom } = lireDocuments(root, paquets);
  const famillesDeclarees = new Map(introspecterDefs(defs).map((d) => [d.file, d.famille]));
  /** Les COLLECTIONS À CLÉ déclarées au schéma, par la co-descente des objets PARSÉS ci-dessus. */
  const collections = collectionsDesDocuments(defs, brutParNom);
  const poses = posesDesObjets(defs, brutParNom);
  const mecaniques = mecaniquesDesObjets(defs, brutParNom);
  // La co-descente rapproche la déclaration PROSES_NOMMEES du même objet que parcourirDocument, sur tout document dont
  // un def déclare le schéma (clé racine + fichier).
  const prosesNommees = new WeakSet<object>();
  if (CONCEPT_PROSE_NOMMEE) {
    const cleDuSchema = (racine: string, fichier: string) => `${racine}/${fichier}`;
    const schemasDeclares = new Map(defs.map((d) => [cleDuSchema(d.root, d.file), d.schema]));
    for (const d of docs) {
      const schema = schemasDeclares.get(cleDuSchema(d.racine, d.nom));
      if (!schema) continue;
      coDescendre(schema, brutParDocument.get(d.chemin), ({ noeuds, valeur }) => {
        if (!estObjet(valeur)) return;
        for (const noeud of noeuds) {
          const declaration = declarationProseNommee(noeud);
          if (!declaration || !(noeud instanceof z.ZodType)) continue;
          if (declaration.presence === 'optionnel' && !Object.prototype.hasOwnProperty.call(valeur, declaration.champ)) continue;
          if (!parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) continue;
          prosesNommees.add(valeur);
          break;
        }
      });
    }
  }
  /** Cartes des collections `record` : un objet que le schéma DÉCLARE collection à clé n'est jamais hors
   *  strate — exclu des orphelines et des invisibles APRÈS le classement, qui reste entier. */
  const cartesDeRecord = new Set<object>(
    collections.flatMap((c) => {
      const carte = c.marque.forme === 'record' ? carteDuRecord(c.marque, c.valeur) : undefined;
      return estObjet(carte) ? [carte] : [];
    }),
  );
  /** Objets qui sont une entrée PARTIELLE d'un document D → leur fiche : mesurés comme entrées de D. */
  const reperes = entreesPartiellesEmbarquees(brutParNom, defs) as ReadonlyMap<Obj, EntreePartielleEmbarquee>;
  /** Le type que nomme chaque valeur de `type` d'une référence typée déclarée (`typesDesRefsTypees`). */
  const typesNommes = typesDesRefsTypees(defs);
  const partiellesParNom = new Map<string, Obj[]>();
  for (const [o, { document: nom }] of reperes) partiellesParNom.set(nom, [...(partiellesParNom.get(nom) ?? []), o]);

  // --- passe 1 : régime, entrées de racine, INDEX DES IDS -------------------
  type Prepare = Document & {
    brut: unknown;
    racineJson: string;
    familleDeclaree: string;
    regime: 'elements' | 'valeurs' | 'racine';
    entrees: Obj[];
    /** Ses entrées PARTIELLES embarquées dans d'autres documents (`entreesPartiellesEmbarquees`) : des
     *  entrées pour le classement (`racineEntrees`), hors des comptes d'entrées et de l'enveloppe. */
    partielles: Obj[];
    racineEntrees: Set<Obj>;
    famille: string;
  };
  const index = new Map<string, Set<string>>();
  const ajouteIndex = (id: string, dataset: string) => {
    if (!index.has(id)) index.set(id, new Set());
    index.get(id)!.add(dataset);
  };
  const prepares: Prepare[] = docs.map((doc) => {
    const brut = brutParDocument.get(doc.chemin);
    const racineJson = Array.isArray(brut) ? 'array' : estObjet(brut) ? 'object' : classeDeType(brut);
    const familleDeclaree = famillesDeclarees.get(doc.nom) ?? '';
    const regime = regimeEntrees(brut, familleDeclaree || undefined);
    /** En régime `valeurs`, la carte clé→valeur vit sous `entries` dès que le record est enveloppé. */
    const charge = regime === 'valeurs' ? chargeRecord(brut) : brut;
    const brutes: unknown[] =
      regime === 'elements'
        ? Array.isArray(brut)
          ? brut
          : []
        : regime === 'valeurs'
          ? Object.values((charge ?? {}) as object)
          : estObjet(brut)
            ? [brut]
            : [];
    const entrees = brutes.filter(estObjet);
    if (regime === 'valeurs') for (const k of Object.keys((charge ?? {}) as object)) ajouteIndex(k, doc.nom);
    else for (const e of entrees) { const ident = identiteDe(e); if (ident) ajouteIndex(ident.valeur, doc.nom); }
    const portePlage = entrees.filter((e) => {
      const r = e.range;
      return (estObjet(r) && porteSesBornes(r, ['min', 'max'])) || porteSesBornes(e, ['min', 'max']);
    }).length;
    const famille =
      regime === 'valeurs' ? 'record' : regime === 'racine' ? 'config' : portePlage * 2 >= entrees.length && entrees.length ? 'table' : 'entité';
    const partielles = partiellesParNom.get(doc.nom) ?? [];
    return { ...doc, brut, racineJson, familleDeclaree, regime, entrees, partielles, racineEntrees: new Set([...entrees, ...partielles]), famille };
  });
  const nomsPrepares = new Set(prepares.map((p) => p.nom));
  for (const nom of partiellesParNom.keys())
    if (!nomsPrepares.has(nom)) throw new Error(`entrées partielles embarquées de ${nom}, document absent du corpus scanné.`);

  /**
   * Parcours d'un document : son JSON, puis ses entrées partielles embarquées ailleurs ; un objet
   * repéré (`reperes`) n'est jamais parcouru par son hôte, seulement par le document dont il est une
   * entrée.
   */
  const parcourirDocument = (p: Prepare, visite: (o: Obj, champ: string, chemin: string, dansTableau: boolean) => void) => {
    const saute = (o: Obj) => reperes.has(o);
    parcourir(p.brut, visite, saute);
    for (const e of p.partielles) parcourir(e, visite, saute);
  };

  /**
   * Libellés d'entité, normalisés, SCOPÉS PAR DATASET (`libellé → Set<dataset>`) : c'est ce qui
   * permet de dire vers QUEL dataset un `{texte}` résout, donc de le confronter aux cibles
   * majoritaires de son site (#1463 L0, forme `texte (résolvable)`).
   */
  const libelles = new Map<string, Set<string>>();
  for (const p of prepares)
    parcourirDocument(p, (o) => {
      if (typeof o.label !== 'string' || !o.label.trim()) return;
      const k = normaliserLibelle(o.label);
      if (!libelles.has(k)) libelles.set(k, new Set());
      libelles.get(k)!.add(p.nom);
    });

  /**
   * La clé OUVRE-T-ELLE une référence ? Non pour une clé de PROSE, non pour une clé de
   * `CLES_DE_SPECIALISATION` (même règle que les cases de `inscrireReference` ; #1904), non quand la
   * valeur est un LITTÉRAL D'ENUM du schéma du document (un discriminant `kind`/`type`/`op`… n'est pas
   * une FK), ni pour le discriminant `op` d’une GameOp validée sur le schéma de son site (#1902),
   * ni quand le payload d’une op déclare cette valeur à cette clé (`choixDesOps`, #2818).
   */
  const ouvreReference = (dataset: string, porteur: Obj, k: string, v: string): boolean =>
    !(CLES_PROSE_SANS_REFERENCE as readonly string[]).includes(k) &&
    !CLES_DE_SPECIALISATION.has(k) &&
    !estCleScopee(k) &&
    !choixDeclares.get(dataset)?.get(k)?.has(v) &&
    !(k === 'op' && mecaniques.get(porteur) === 'op') &&
    !(typeof porteur.op === 'string' && choixDesOps.get(porteur.op)?.get(k)?.has(v));

  /** L'espace que NOMME le `type` d'une référence TYPÉE (`{ id, type }`, `refTypee` de
   *  `grammaire/ref.ts`) — un type de `TYPES`, ou la sous-liste qu'une référence déclarée nomme
   *  (`typesNommes`) —, au fichier de son espace, quand l'`id` `v` y est indexé — `undefined` sinon. Un id présent dans
   *  plusieurs espaces n'y est donc jamais ambigu. */
  const espaceNomme = (o: Obj, k: string, v: string): string | undefined => {
    const valeur = o.type;
    if (k !== 'id' || typeof valeur !== 'string') return undefined;
    const type = typesNommes.get(valeur) ?? (Object.prototype.hasOwnProperty.call(TYPES, valeur) ? (valeur as TypeEntite) : undefined);
    if (type === undefined) return undefined;
    // L'index est au FICHIER : l'espace d'une collection nichée (`fichier#chemin`) s'y lit par son fichier.
    const fichier = lireCleDEspace(espaceDe(type)).fichier;
    return index.get(v)?.has(fichier) ? fichier : undefined;
  };
  /** Datasets vers lesquels la valeur `v` de la clé `k` de `o` résout : l'espace NOMMÉ d'une référence
   *  typée, sinon tous ceux où l'id est indexé. */
  const ciblesDe = (o: Obj, k: string, v: string): ReadonlySet<string> | undefined => {
    const espace = espaceNomme(o, k, v);
    return espace ? new Set([espace]) : index.get(v);
  };

  /** Résolution BRUTE (l'id est indexé quelque part, ou le `{texte}` égale un libellé). */
  const resoutIndex = (dataset: string, porteur: Obj, k: string, v: unknown): boolean =>
    typeof v === 'string' &&
    ouvreReference(dataset, porteur, k, v) &&
    (index.has(v) || (k === 'texte' && libelles.has(normaliserLibelle(v))));

  // --- passe 2 : SITES ------------------------------------------------------
  // `sitesDeCle` mesure, pour chaque SITE (dataset, champ, clé), la part des valeurs qui résolvent
  // ET vers quels datasets : c'est ce qui distingue une RÉFÉRENCE CASSÉE d'un DOCUMENT embarqué, et
  // c'est ce qui scope la résolution. Sous `creatures.json|skills`, la clé `id` résout partout vers
  // `skills.json` — un `{id:"zzz", value:10}` y est une référence orpheline, jamais un document, et
  // un `id` qui ne résout QUE vers `careers.json` y est AMBIGU. Sous `<x>-projet.json|entities`,
  // c'est `ref` qui résout et jamais `id` — un pion de scène EST un document.
  type Site = { resolvent: number; total: number; cibles: Map<string, number> };
  /** Le champ sous lequel un objet est MESURÉ : `(racine)` pour une entrée de racine. */
  const champDeSite = (p: Prepare, o: Obj, champ: string) => (p.racineEntrees.has(o) ? '(racine)' : champ);
  const mesurerSites = (embarque: ReadonlySet<Obj>): Map<string, Site> => {
    const sites = new Map<string, Site>();
    for (const p of prepares)
      parcourirDocument(p, (o, champ) => {
        const champSite = champDeSite(p, o, champ);
        if (!champSite) return;
        // La clé d'IDENTITÉ d'un document ne se résout pas elle-même : sans cette exclusion, un
        // document embarqué indexé en passe 3 ferait de son propre site un site de RÉFÉRENCE.
        const identite = p.racineEntrees.has(o) || embarque.has(o) ? identiteDe(o)?.cle : undefined;
        for (const [k, v] of Object.entries(o)) {
          if (typeof v !== 'string' || k === identite) continue;
          const k2 = `${p.nom}|${champSite}|${k}`;
          if (!sites.has(k2)) sites.set(k2, { resolvent: 0, total: 0, cibles: new Map() });
          const s = sites.get(k2)!;
          s.total += 1;
          if (!resoutIndex(p.nom, o, k, v)) continue;
          s.resolvent += 1;
          for (const d of ciblesDe(o, k, v) ?? []) inc(s.cibles, d);
        }
      });
    return sites;
  };
  let sitesDeCle = mesurerSites(new Set<Obj>());
  /** Cibles MAJORITAIRES d'un site : les datasets qui couvrent ≥ 50 % de ses valeurs résolvantes. */
  const ciblesMajoritaires = (s: Site | undefined): string[] =>
    s && s.resolvent ? [...s.cibles].filter(([, n]) => n * 2 >= s.resolvent).map(([d]) => d).sort() : [];

  /**
   * Un SITE porte-t-il des références ? Mesuré : la MAJORITÉ STRICTE de ses valeurs y résout
   * (l'égalité tranche pour le DOCUMENT). Un site à UNE seule valeur ne tranche rien : c'est un
   * document, sauf si le NOM de la clé annonce une FK (`…Id`/`…Ids`/`…Ref`).
   */
  const siteDeReference = (dataset: string, champ: string, cle: string) => {
    const s = sitesDeCle.get(`${dataset}|${champ}|${cle}`);
    if (!s || s.resolvent === 0) return false;
    if (s.total === 1) return RX_CLE_REFERENCE.test(cle);
    return s.resolvent * 2 > s.total;
  };

  /**
   * TELLS d'un DOCUMENT, qui passent AVANT le ratio du site : un `label` ET (une `source` OU au
   * moins deux clés de CHARGE UTILE — hors graphie de référence, hors vocabulaire de valeur, hors
   * enveloppe). Un `{id,label,price,crew,…,source}` de `mass-battle.json` est un document RAW, même
   * quand ses ids collisionnent avec ceux de `trappings.json`.
   */
  const tellsDeDocument = (o: Obj): boolean => {
    if (typeof o.label !== 'string' || !o.label.trim()) return false;
    if ('source' in o) return true;
    return (
      Object.keys(o).filter((k) => !GRAPHIE_REFERENCE.has(k) && !CLES_DE_VALEUR.has(k) && !CLES_HORS_CHARGE.has(k)).length >= 2
    );
  };

  // --- passe 3 : DOCUMENTS EMBARQUÉS ---------------------------------------
  const documentsEmbarques = new Set<Obj>();
  for (const p of prepares)
    parcourirDocument(p, (o, champ) => {
      if (p.racineEntrees.has(o)) return;
      // La politique de l'index d'identités est indépendante de la validation des opérations.
      if (mecaniques.has(o) || typeof o.op === 'string') return;
      const ident = identiteDe(o);
      if (!ident) return;
      if (!tellsDeDocument(o) && siteDeReference(p.nom, champ, ident.cle)) return;
      documentsEmbarques.add(o);
      ajouteIndex(ident.valeur, p.nom);
    });

  // --- passe 4 : SITES RE-MESURÉS sur l'index complété ----------------------
  sitesDeCle = mesurerSites(documentsEmbarques);

  /**
   * Résolution SCOPÉE au SITE. La valeur résout comme avant ; ce qui est nouveau, c'est qu'une
   * valeur qui ne résout QUE vers un dataset HORS des cibles majoritaires de son site est COMPTÉE
   * ambiguë (§1bis) : c'est le seul endroit où une collision d'ids se voit ligne à ligne, et c'est
   * ce compte qui bouge quand un id collisionné meurt dans l'un de ses datasets.
   */
  const ambigues = new Map<string, ResolutionAmbigue>();

  /**
   * Cibles majoritaires d'un SITE, TOUTES CLÉS DE RÉFÉRENCE CONFONDUES (#1463 L-ref-0) : c'est le
   * site — `careerLevels.json | trappings` — qui a un référent, pas la clé `text`. La clé `text` est
   * exclue de l'agrégat : elle est l'objet MESURÉ, et elle ne résout que vers des LIBELLÉS, jamais
   * vers l'index des ids — son `resolvent` n'apporte aucune cible et ne peut donc pas fonder la
   * sienne. Mesurer sur la seule clé `text` rendait un agrégat SANS cible, donc « n'importe quel
   * dataset » : `Assistant`→`careerLevels`, `Bureau`→`props`, `Munitions`→`weaponGroups`.
   */
  const ciblesDuSite = new Map<string, string[]>();
  const ciblesMajoritairesDuSite = (dataset: string, champ: string): string[] => {
    const memo = ciblesDuSite.get(`${dataset}|${champ}`);
    if (memo) return memo;
    const cumul: Site = { resolvent: 0, total: 0, cibles: new Map() };
    for (const [k2, s] of sitesDeCle) {
      const [d, c, k] = k2.split('|');
      if (d !== dataset || c !== champ || k === 'texte' || !siteDeReference(d, c, k)) continue;
      cumul.resolvent += s.resolvent;
      cumul.total += s.total;
      for (const [cible, n] of s.cibles) inc(cumul.cibles, cible, n);
    }
    const majoritaires = ciblesMajoritaires(cumul.resolvent ? cumul : undefined);
    ciblesDuSite.set(`${dataset}|${champ}`, majoritaires);
    return majoritaires;
  };

  /**
   * Datasets vers lesquels un `{texte}` RÉSOUT : ceux où son texte normalisé est le `label` d'une
   * entité, RESTREINTS aux cibles majoritaires du site quand le site en a une. Un site sans cible
   * (aucune de ses valeurs ne résout vers un id indexé) accepte n'importe quel dataset. Liste vide
   * = le texte est du narratif irréductible, forme `texte` `declaree` (#1463 L0, #624).
   */
  const datasetsDuTexte = (p: Prepare, o: Obj, champ: string, v: string): string[] => {
    const trouves = libelles.get(normaliserLibelle(v));
    if (!trouves) return [];
    const maj = ciblesMajoritairesDuSite(p.nom, champDeSite(p, o, champ));
    return (maj.length ? [...trouves].filter((d) => maj.includes(d)) : [...trouves]).sort();
  };

  const resoutSite = (p: Prepare, o: Obj, champ: string, k: string, v: unknown): boolean => {
    if (!resoutIndex(p.nom, o, k, v)) return false;
    if (k === 'texte') return datasetsDuTexte(p, o, champ, v as string).length > 0;
    if (espaceNomme(o, k, v as string)) return true;
    const datasets = index.get(v as string);
    if (!datasets) return false;
    const champSite = champDeSite(p, o, champ);
    const maj = ciblesMajoritaires(sitesDeCle.get(`${p.nom}|${champSite}|${k}`));
    if (maj.length && !maj.some((d) => datasets.has(d))) {
      const cle = `${p.nom} | ${champSite} | ${k} | ${v as string}`;
      if (!ambigues.has(cle))
        ambigues.set(cle, {
          dataset: p.nom,
          champ: champSite,
          cle: k,
          valeur: v as string,
          parasites: [...datasets].sort(),
          majoritaires: maj,
          occurrences: 0,
        });
      ambigues.get(cle)!.occurrences += 1;
    }
    return true;
  };

  // --- passe 5 : MESURE -----------------------------------------------------
  /** CHAMPS PORTEURS de référence, MESURÉS : les clés de parent dont au moins un site (quel que
   *  soit le dataset) porte majoritairement des références. C'est sous eux qu'une GRAPHIE compte
   *  comme forme même sans résoudre — ailleurs, un `{texte}` est de la prose. */
  const champsPorteurs = new Set<string>();
  for (const [k2] of sitesDeCle) {
    const [dataset, champ, cle] = k2.split('|');
    if (champ !== '(racine)' && siteDeReference(dataset, champ, cle)) champsPorteurs.add(champ);
  }
  /** clé `concept | dataset | champ | signature` → ligne de forme observée. */
  const formes = new Map<string, FormeObservee & { ciblesSet: Set<string>; posesSet: Set<IdConceptPose> }>();
  const orphelines = new Map<string, SignatureOrpheline>();
  /** Sites `dataset › champ` dont la déclaration de schéma reconnaît la prose nommée (co-descente `PROSES_NOMMEES`). */
  const sitesDeProseNommee = new Set<string>();
  const reservees = new Map(CLES_RESERVEES.map((k) => [k as string, new Map<string, Map<string, number>>()]));
  const clesEnveloppe = new Map<string, number>();
  const groupes = new Map<string, { groupe: GroupeEnveloppe; cles: Map<string, CleNiveau1> }>();
  const ops = new Map<string, number>();
  /** Documents portant au moins une clé `source` à une profondeur quelconque (T3). */
  const docsAvecSource = new Set<string>();
  const conditionsAvecOp = new Map<string, number>();
  const conditionsSansOp = new Map<string, number>();
  const autresPorteursDOp = new Map<string, AutrePorteurDOp>();
  const parametres = new Map<string, { occurrences: number; racines: Set<string>; datasets: Set<string> }>();
  const regimesPrix = new Map<string, number>();
  const clesParDocument = new Map<string, string[]>();
  /** signature d'objet à `text` → { occurrences, resolvables } (T6 : 622 purs + 33 {count,text}). */
  const textes = new Map<string, { occurrences: number; resolvables: number }>();
  const documents: DocumentObserve[] = [];
  let totalOps = 0;
  let objetsVus = 0;
  let objetsClasses = 0;
  let documentsEmbarquesAvecForme = 0;
  /** GameOps validées à leur site qui portent aussi une forme (la prose déclarée d'une op `narrative`). */
  let opsAvecForme = 0;
  /** Objets sans document, forme, orpheline, collection à clé ou GameOp validée à son site. */
  let objetsInvisibles = 0;
  /** Cartes de record que le schéma déclare collection à clé (`TERMES_COLLECTION_A_CLE`). */
  let objetsCollectionsACle = 0;
  /** Entrées de RACINE qu'aucun concept de valeur du lexique ne reconnaît — imprimé à la synthèse du
   *  doc (§1) : un document n'entre ni aux orphelines ni au hors-strate, rien d'autre ne les compterait. */
  let racinesSansValeur = 0;
  /** Document → entrées de racine qu’un concept de valeur revendiquerait SANS la clause `horsDesignation`. */
  const racinesDisqualifiees = new Map<string, number>();
  /** Clé-graphie enveloppante → occurrences BRUTES de la clé dans la donnée (tout classement confondu). */
  const graphiesBrutes = new Map<string, number>();

  /**
   * Classement d'une occurrence de référence : la signature PROJETÉE telle quelle, sauf sous une
   * graphie ENVELOPPANTE (`ref`, `wildcard`, `random`), où l'intérieur porte le CHEMIN
   * de graphie (`ref>id`, `wildcard>id`) et HÉRITE du statut de l'enveloppe : `{ref:{id}}` se lit
   * `ref>id / historique`, jamais `id / cible`. Le statut se lit aux poses de l'objet `o`.
   */
  const classementDeGraphie = (o: Obj, champ: string, sig: string) =>
    (GRAPHIES_ENVELOPPANTES as readonly string[]).includes(champ)
      ? { ...statutDe(CONCEPT_REFERENCE, champ, poses.get(o)), signature: `${champ}>${sig}` }
      : statutDe(CONCEPT_REFERENCE, sig, poses.get(o));

  /**
   * Une signature dont le `texte` RÉSOUT porte le suffixe ` (résolvable)` : le lexique ne la connaît
   * pas, elle sort donc `divergente` — la forme `texte` `declaree` ne couvre QUE l'irréductible
   * narratif (#1463 design v2, #624).
   */
  const resolvableTexte = (cl: Classement, resolvantes: ReadonlySet<string>): Classement =>
    resolvantes.has('texte') ? statutDe(CONCEPT_REFERENCE, `${cl.signature} (résolvable)`) : cl;

  /**
   * La valeur `v` de la clé `k` est-elle une RÉF CANONIQUE qui résout : un objet que le classement
   * lira `cible` sous le champ `k` (signature du lexique), dont une clé résout vers l'index des ids ?
   * Elle compte alors, dans la signature de son porteur, comme une clé qui résout (#2972).
   */
  const estRefCanonique = (p: Prepare, k: string, v: unknown): boolean =>
    estObjet(v) &&
    classementDeGraphie(v, k, signature(Object.keys(v))).statut === 'cible' &&
    Object.entries(v).some(([kv, vv]) => resoutIndex(p.nom, v, kv, vv));

  /** La ligne de forme d'un objet `porteur` classé `cl` : elle garde l'ensemble des poses de ses objets, et
   *  une ligne qui recevrait deux statuts lève. */
  const ligneForme = (
    concept: Concept,
    p: Prepare,
    champ: string,
    cl: { statut: FormeObservee['statut']; note: string; signature: string },
    porteur: object,
  ) => {
    const k = [concept.id, p.nom, champ || '(racine)', cl.signature].join(' | ');
    const deja = formes.get(k);
    if (deja && deja.statut !== cl.statut) throw new Error(`la ligne de forme « ${k} » reçoit deux statuts : ${deja.statut}, ${cl.statut}.`);
    if (!formes.has(k))
      formes.set(k, {
        concept: concept.id,
        strate: concept.strate,
        famille: p.famille,
        dataset: p.nom,
        champ: champ || '(racine)',
        signature: cl.signature,
        statut: cl.statut,
        note: cl.note,
        occurrences: 0,
        resolvables: 0,
        cibles: [],
        poses: [],
        ciblesSet: new Set<string>(),
        posesSet: new Set<IdConceptPose>(),
      });
    const ligne = formes.get(k)!;
    for (const pose of poses.get(porteur) ?? []) ligne.posesSet.add(pose);
    return ligne;
  };

  const referencesParPorteur = new Map<object, Map<string | number, OccurrenceDeReference>>();
  const occurrencesDeReference: OccurrenceDeReference[] = [];
  /**
   * Compte UNE occurrence de référence à sa forme ET l'inscrit à ses cases `(porteur, clé)` : l'unique
   * site où la strate `Référence` compte, pour que le couple attribué soit celui de la forme.
   * Ses cases sont ses cases de RÉFÉRENCE : une clé dont la valeur est une chaîne, hors `CLES_DE_SPECIALISATION`
   * (#3021) ; un nombre (`{random:N}`) ou un tableau d'objets (`{pick:N,of:[…]}`) n'en ouvre aucune.
   */
  const inscrireReference = (
    concept: Concept,
    p: Prepare,
    champ: string,
    cl: { statut: FormeObservee['statut']; note: string; signature: string },
    porteur: object,
    cles: Iterable<string | number>,
  ) => {
    const ligne = ligneForme(concept, p, champ, cl, porteur);
    ligne.occurrences += 1;
    const occurrence: OccurrenceDeReference = { dataset: ligne.dataset, champ: ligne.champ, statut: ligne.statut };
    occurrencesDeReference.push(occurrence);
    if (!referencesParPorteur.has(porteur)) referencesParPorteur.set(porteur, new Map());
    for (const k of cles)
      if (!CLES_DE_SPECIALISATION.has(String(k)) && typeof (porteur as Record<string | number, unknown>)[k] === 'string')
        referencesParPorteur.get(porteur)!.set(k, occurrence);
    return ligne;
  };

  for (const p of prepares) {
    const clesNiveau1 = new Map<string, CleNiveau1>();
    for (const e of p.entrees) {
      for (const [k, v] of Object.entries(e)) ajouteCle(clesNiveau1, k, v);
      inc(clesEnveloppe, signature(Object.keys(e)));
    }

    const noteGroupe = (chemin: string, o: Obj) => {
      const k = `${p.nom} | ${chemin}`;
      if (!groupes.has(k))
        groupes.set(k, {
          groupe: { document: p.nom, chemin, portee: 'embarqué', famille: p.famille, nbEntrees: 0, cles: [] },
          cles: new Map(),
        });
      const g = groupes.get(k)!;
      g.groupe.nbEntrees += 1;
      for (const [ck, cv] of Object.entries(o)) ajouteCle(g.cles, ck, cv);
    };

    parcourirDocument(p, (o, champ, chemin, dansTableau) => {
      objetsVus += 1;
      const cles = Object.keys(o);
      // Compte BRUT des clés-graphies enveloppantes, indépendant de tout classement : il borne par
      // le haut ce que les formes du concept `reference` en portent.
      for (const g of GRAPHIES_ENVELOPPANTES) if (g in o) inc(graphiesBrutes, g);
      const sig = signature(cles);
      const estRacine = p.racineEntrees.has(o);
      const estEmbarque = documentsEmbarques.has(o);
      const estDocument = estRacine || estEmbarque;
      const estCollectionACle = cartesDeRecord.has(o);
      if (estCollectionACle) objetsCollectionsACle += 1;

      // ---- Ops et Conditions
      const kind = typeof o.kind === 'string' ? o.kind : '—';
      const mecanique = mecaniques.get(o);
      const estOp = mecanique === 'op';
      const porteOp = Object.prototype.hasOwnProperty.call(o, 'op');
      if (estOp) {
        totalOps += 1;
        inc(ops, `${o.op} | ${sig} | ${p.nom}`);
      } else if (mecanique === 'condition') {
        inc(porteOp ? conditionsAvecOp : conditionsSansOp, kind);
      } else if (porteOp || mecanique === 'charge refusée') {
        const motif = mecanique === 'charge refusée' || mecanique === 'op inconnue' ? mecanique : 'hors site GameOp';
        const op = porteOp ? (typeof o.op === 'string' ? o.op : '(non textuel)') : undefined;
        const ligne = { motif, op, kind, signature: sig, dataset: p.nom, champ: champ || '(racine)' } as const;
        const cle = JSON.stringify(ligne);
        const entree = autresPorteursDOp.get(cle) ?? { ...ligne, occurrences: 0 };
        entree.occurrences += 1;
        autresPorteursDOp.set(cle, entree);
      }

      // ---- Résolution vers l'index
      const identite = estDocument ? identiteDe(o)?.cle : undefined;
      const resolvantes = new Set<string>();
      /** Clés portant une réf canonique qui résout : de la signature, jamais des cases de l'objet. */
      const refsCanoniques = new Set<string>();
      const cibles = new Set<string>();
      for (const [k, v] of Object.entries(o)) {
        if (k !== identite && estRefCanonique(p, k, v)) refsCanoniques.add(k);
        if (k === identite || !resoutSite(p, o, champ, k, v)) continue;
        resolvantes.add(k);
        if (typeof v !== 'string') continue;
        for (const d of k === 'texte' ? datasetsDuTexte(p, o, champ, v) : ciblesDe(o, k, v) ?? []) cibles.add(d);
      }

      // ---- `{texte}` : mesuré même quand il ne résout pas (T6)
      if (typeof o.texte === 'string') {
        if (!textes.has(sig)) textes.set(sig, { occurrences: 0, resolvables: 0 });
        const t = textes.get(sig)!;
        t.occurrences += 1;
        if (datasetsDuTexte(p, o, champ, o.texte).length) t.resolvables += 1;
      }

      // ---- VALEUR d'abord (pose, sinon noyau propre), RÉFÉRENCE ensuite (index des ids)
      const candidats = candidatsStructurels(o, dansTableau);
      const valeur = classerValeur(sig, cles, { dataset: p.nom, champ, candidats, poses: poses.get(o) });
      // Une ENTRÉE DE RACINE qu'aucun concept de valeur ne reconnaît ne peut être ni orpheline ni hors
      // strate (un document n'est sommé de rien, cf. la garde plus bas) : sans ce compte, elle sortirait
      // du dénominateur sans un mot le jour où un concept cesse de la revendiquer (#1657).
      if (estRacine && !valeur) {
        racinesSansValeur += 1;
        // Ce qu’AURAIT classé le lexique sans la clause : le compte brut ci-dessus noie 50 entrées
        // déclassées dans les 98 % de documents normaux — celui-ci les NOMME par document.
        if (designeUneEntite(cles) && classerValeur(sig, cles, { dataset: p.nom, champ, candidats, malgreDesignation: true }))
          inc(racinesDisqualifiees, p.nom);
      }
      let classe = false;
      if (valeur) {
        const c = CONCEPTS.find((x) => x.id === valeur.concept)!;
        ligneForme(c, p, champ, valeur, o).occurrences += 1;
        classe = true;
      } else if (resolvantes.size && !estDocument) {
        // Un `{texte}` qui RÉSOUT est une forme à part entière : `texte (résolvable)`, divergente, à
        // migrer en `{id}` (#624). Seul le `{texte}` NON résolvable reste la forme `declaree`.
        const ligne = inscrireReference(CONCEPT_REFERENCE, p, champ, resolvableTexte(classementDeGraphie(o, champ, signatureProjetee(cles, new Set([...resolvantes, ...refsCanoniques]))), resolvantes), o, resolvantes);
        for (const d of cibles) ligne.ciblesSet.add(d);
        if (resolvantes.has('texte')) ligne.resolvables += 1;
        classe = true;
      } else if (!estDocument && cles.length && cles.every((k) => GRAPHIES_SANS_ID.has(k)) && champsPorteurs.has(champ)) {
        // GRAPHIE de référence sous un champ porteur MESURÉ, qu'elle résolve ou non : l'enveloppe
        // `{ref:{…}}` et la dotation `{texte:"…"}` sont des FORMES, pas des objets hors strate.
        inscrireReference(CONCEPT_REFERENCE, p, champ, classementDeGraphie(o, champ, sig), o, cles);
        classe = true;
      } else if (resolvantes.size && estDocument) {
        // Référence portée par un CHAMP SCALAIRE d'un document (`species: "humain"`).
        for (const k of resolvantes) {
          const ligne = inscrireReference(CONCEPT_REFERENCE, p, k, statutDe(CONCEPT_REFERENCE, 'id-nu'), o, [k]);
          for (const d of index.get(String(o[k])) ?? []) ligne.ciblesSet.add(d);
        }
        classe = true;
      }

      // ---- Listes d'ids nus (concept `refs`)
      const conceptRefs = CONCEPTS.find((c) => c.listeIdsNus)!;
      for (const [k, v] of Object.entries(o)) {
        if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === 'string')) continue;
        // Une clé de la GRAPHIE de référence n'ouvre pas un champ porteur À ELLE SEULE : elle fait
        // PARTIE du nœud de référence déjà classé ci-dessus. `choix: [ids]` énumère des
        // SPÉCIALISATIONS, bornées par le catalogue de l'entrée VISÉE (`noeudASpecialisation`,
        // `grammaire/ref.ts`) — pas une FK vers un dataset (DESIGN v2 S2 : la spéc est « déclarée au
        // registre du type, JAMAIS une FK »). Sans ce filtre, un id de spéc qui COLLISIONNE avec un
        // document indexé ouvrirait un couple (dataset, champ) fantôme au registre des slots.
        if (GRAPHIE_REFERENCE.has(k)) continue;
        if (!(v as string[]).some((x) => index.has(x) && ouvreReference(p.nom, o, k, x))) continue;
        const ligne = inscrireReference(conceptRefs, p, k, statutDe(conceptRefs, 'ids-nus'), v, v.keys());
        for (const x of v as string[]) for (const d of index.get(x) ?? []) ligne.ciblesSet.add(d);
        classe = true;
      }

      if (prosesNommees.has(o)) sitesDeProseNommee.add(`${p.nom} › ${champ}`);
      // La prose déclarée prend les porteurs sans forme après les concepts et les références.
      if (!classe && CONCEPT_PROSE_NOMMEE && prosesNommees.has(o)) {
        const forme = statutDe(CONCEPT_PROSE_NOMMEE, cles.length === 1 ? 'texte' : 'texte+…');
        ligneForme(CONCEPT_PROSE_NOMMEE, p, champ, forme, o).occurrences += 1;
        classe = true;
      }

      if (classe) {
        objetsClasses += 1;
        if (estEmbarque) documentsEmbarquesAvecForme += 1;
        if (estOp) opsAvecForme += 1;
      }

      // ---- ORPHELINES : ce qui annonce une référence et ne résout pas
      let orpheline = false;
      if (!estDocument && !estCollectionACle && !classe && !estOp) {
        const cleRef = cles.find((k) => RX_CLE_REFERENCE.test(k) && !estCleScopee(k));
        const cleReservee = cles.find((k) => (CLES_RESERVEES as readonly string[]).includes(k));
        const cleIdentite = cles.find((k) => (CLES_IDENTITE as readonly string[]).includes(k));
        const motif: SignatureOrpheline['motif'] | null = cleRef
          ? 'clé de référence non résolue'
          : cleIdentite
            ? 'identité non résolue'
            : cleReservee
              ? 'clé réservée'
              : null;
        if (motif) {
          const k = [p.nom, champ || '(racine)', sig].join(' | ');
          if (!orphelines.has(k))
            orphelines.set(k, { dataset: p.nom, champ: champ || '(racine)', signature: sig, motif, occurrences: 0 });
          orphelines.get(k)!.occurrences += 1;
          orpheline = true;
        }
      }
      if (!estDocument && !estCollectionACle && !classe && !estOp && !orpheline) objetsInvisibles += 1;

      if (estEmbarque) noteGroupe(chemin || '(racine)', o);

      if ('arg' in o && 'id' in o) {
        const v = String(o.arg);
        if (!parametres.has(v)) parametres.set(v, { occurrences: 0, racines: new Set(), datasets: new Set() });
        const par = parametres.get(v)!;
        par.occurrences += 1;
        par.racines.add(p.racine);
        par.datasets.add(p.nom);
      }
      if ('price' in o) inc(regimesPrix, regimePrix(o.price));
      if ('source' in o) docsAvecSource.add(p.nom);
      for (const k of CLES_RESERVEES) {
        if (!(k in o)) continue;
        const classes = reservees.get(k)!;
        const cls = classeDeType(o[k]);
        if (!classes.has(cls)) classes.set(cls, new Map());
        inc(classes.get(cls)!, p.nom);
      }
    });

    const clesTriees = trieCles(clesNiveau1);
    for (const k of clesTriees) {
      if (!clesParDocument.has(k.cle)) clesParDocument.set(k.cle, []);
      clesParDocument.get(k.cle)!.push(`${p.nom}(${k.n})`);
    }
    documents.push({
      racine: p.racine,
      chemin: p.chemin,
      nom: p.nom,
      racineJson: p.racineJson,
      familleDeclaree: p.familleDeclaree,
      famille: p.famille,
      regime: p.regime,
      nbEntrees: p.entrees.length,
      clesNiveau1: clesTriees,
    });
  }

  const groupesEnveloppe: GroupeEnveloppe[] = [
    ...prepares.map((p): GroupeEnveloppe => ({
      document: p.nom,
      chemin: '(entrées)',
      portee: 'racine',
      famille: p.famille,
      identiteParCle: p.regime === 'valeurs',
      type: typeDuDocument(p.brut, p.chemin),
      nbEntrees: p.entrees.length,
      cles: documents.find((d) => d.chemin === p.chemin)!.clesNiveau1,
    })),
    ...[...groupes.values()].map(({ groupe, cles }) => ({ ...groupe, cles: trieCles(cles) })),
  ].sort((a, b) => parUnitesDeCode(a.document, b.document) || parUnitesDeCode(a.chemin, b.chemin));

  const homonymes: Homonyme[] = CLES_RESERVEES.map((cle) => {
    const classes = reservees.get(cle)!;
    return {
      cle,
      classes: [...classes.keys()].sort(),
      total: [...classes.values()].reduce((a, m) => a + [...m.values()].reduce((x, y) => x + y, 0), 0),
      parClasse: [...classes]
        .sort((a, b) => parUnitesDeCode(a[0], b[0]))
        .map(([c, m]) => ({ classe: c, datasets: [...m].sort((a, b) => b[1] - a[1]).map(([d, n]) => `${d}:${n}`) })),
    };
  }).filter((h) => h.classes.length >= 2);

  const enveloppe = mesurerEnveloppe(groupesEnveloppe);
  const enveloppeParMotif = new Map<string, number>();
  for (const e of enveloppe) inc(enveloppeParMotif, `${e.role} | ${e.motif}`);

  const collisions: Collision[] = [...index]
    .filter(([, ds]) => ds.size >= 2)
    .map(([id, ds]) => ({ id, datasets: [...ds].sort() }))
    .sort((a, b) => b.datasets.length - a.datasets.length || parUnitesDeCode(a.id, b.id));

  /** Angle mort MESURÉ : un `label` qui est aussi un id indexé rend la résolution `{texte}` ambiguë. */
  const labelsQuiSontDesIds = [...index.keys()].filter((id) => libelles.has(normaliserLibelle(id))).sort();

  return {
    documents,
    /** Clés de niveau 1 PORTÉES par la donnée de chaque document, entrées partielles embarquées comprises (`clesPortees`). */
    clesPortees: clesPortees(documents, reperes) as ReadonlyMap<string, ReadonlySet<string>>,
    /** Les entrées PARTIELLES embarquées du corpus, objet → fiche (`entreesPartiellesEmbarquees`). */
    entreesPartielles: reperes as ReadonlyMap<object, EntreePartielleEmbarquee>,
    /** Le JSON PARSÉ de chaque document, keyé par nom : celui dont les objets portent les
     *  occurrences de `referencesParPorteur`. */
    brutParNom,
    /** Les collections à clé DÉCLARÉES présentes dans les documents (`collectionsDesDocuments`). */
    collections,
    referencesParPorteur: referencesParPorteur as ReferencesParPorteur,
    /** TOUTES les occurrences de la strate `Référence`, y compris celles sans case de référence. */
    occurrencesDeReference: occurrencesDeReference as readonly OccurrenceDeReference[],
    index: { ids: index.size, libelles: libelles.size, collisions, labelsQuiSontDesIds },
    /** Valeurs qui ne résolvent QUE vers un dataset hors des cibles majoritaires de leur site. */
    ambigues: [...ambigues.values()].sort(
      (a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.valeur, b.valeur),
    ),
    groupesEnveloppe,
    enveloppe,
    enveloppeParMotif: [...enveloppeParMotif].sort().map(([k, n]) => ({ role: k.split(' | ')[0], motif: k.split(' | ')[1], documents: n })),
    clesParDocument: [...clesParDocument].sort((a, b) => parUnitesDeCode(a[0], b[0])),
    formes: [...formes.values()]
      .map(({ ciblesSet, posesSet, ...f }) => ({ ...f, cibles: [...ciblesSet].sort(), poses: [...posesSet].sort() }))
      .sort(
        (a, b) =>
          parUnitesDeCode(a.concept, b.concept) ||
          parUnitesDeCode(a.dataset, b.dataset) ||
          parUnitesDeCode(a.champ, b.champ) ||
          parUnitesDeCode(a.signature, b.signature),
      ),
    /** Champs porteurs de référence MESURÉS : les clés de parent dont au moins un SITE porte
     *  majoritairement des références — jamais une déclaration du lexique, jamais un seuil. */
    champsDeReference: [...champsPorteurs].sort(),
    /** Sites `dataset › champ` dont la déclaration de schéma reconnaît la prose nommée (`PROSES_NOMMEES`). */
    sitesDeProseNommee: [...sitesDeProseNommee].sort(parUnitesDeCode),
    orphelines: [...orphelines.values()].sort(
      (a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.dataset, b.dataset) || parUnitesDeCode(a.signature, b.signature),
    ),
    homonymes,
    clesEnveloppe: [...clesEnveloppe].sort((a, b) => b[1] - a[1]),
    ops: [...ops]
      .map(([k, occurrences]): OpObservee => {
        const [op, sig, dataset] = k.split(' | ');
        return { op, signature: sig, dataset, occurrences };
      })
      .sort(
        (a, b) =>
          parUnitesDeCode(a.op, b.op) || b.occurrences - a.occurrences || parUnitesDeCode(a.signature, b.signature) || parUnitesDeCode(a.dataset, b.dataset),
      ),
    documentsSansSource: documents.filter((d) => !docsAvecSource.has(d.nom)).map((d) => d.nom).sort(),
    totalOps,
    conditions: [...new Set([...conditionsAvecOp.keys(), ...conditionsSansOp.keys()])]
      .map((kind) => ({ kind, avecOp: conditionsAvecOp.get(kind) ?? 0, sansOp: conditionsSansOp.get(kind) ?? 0 }))
      .sort((a, b) => b.avecOp + b.sansOp - (a.avecOp + a.sansOp) || parUnitesDeCode(a.kind, b.kind)),
    totalConditionsAvecOp: [...conditionsAvecOp.values()].reduce((a, b) => a + b, 0),
    totalConditionsSansOp: [...conditionsSansOp.values()].reduce((a, b) => a + b, 0),
    autresPorteursDOp: [...autresPorteursDOp.values()].sort(
      (a, b) =>
        parUnitesDeCode(a.motif, b.motif) || parUnitesDeCode(a.dataset, b.dataset) ||
        parUnitesDeCode(a.champ, b.champ) || parUnitesDeCode(a.op ?? '', b.op ?? '') ||
        parUnitesDeCode(a.signature, b.signature) || parUnitesDeCode(a.kind, b.kind),
    ),
    textes: [...textes]
      .map(([sig, t]) => ({ signature: sig, ...t }))
      .sort((a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.signature, b.signature)),
    parametres: [...parametres]
      .map(([valeur, p]): Parametre => ({
        valeur,
        occurrences: p.occurrences,
        racines: [...p.racines].sort(),
        datasets: [...p.datasets].sort(),
        nature: natureParametre(valeur),
      }))
      .sort((a, b) => b.occurrences - a.occurrences || parUnitesDeCode(a.valeur, b.valeur)),
    regimesPrix: [...regimesPrix].sort((a, b) => b[1] - a[1]),
    objets: {
      vus: objetsVus,
      classes: objetsClasses,
      invisibles: objetsInvisibles,
      collectionsACle: objetsCollectionsACle,
      racinesSansValeur,
      racinesDisqualifiees: [...racinesDisqualifiees].map(([dataset, entrees]) => ({ dataset, entrees })).sort((a, b) => b.entrees - a.entrees || parUnitesDeCode(a.dataset, b.dataset)),
      documentsEmbarques: documentsEmbarques.size,
      documentsEmbarquesAvecForme,
      opsAvecForme,
      entreesDeRacine: prepares.reduce((a, p) => a + p.entrees.length, 0),
    },
    graphiesBrutes: Object.fromEntries(graphiesBrutes),
  };
}

/**
 * LE scan du corpus : l'UNIQUE composition `defs du registre + enums DÉCLARÉS → `scannerDonnees``.
 * Ses trois consommateurs — la garde `src/data/structures-contrat.test.ts`, le générateur
 * `scripts/docs/build-structures.mts` et l'inventaire de dette `scripts/guards/lib/inventaireDeDette.mts` — la lisent
 * ICI : une composition recopiée ferait mesurer à l'un ce que l'autre ne mesure pas (sans `choix`,
 * aucun enum n'est fermé et des discriminants comptent comme références), et aucune garde ne verrait
 * la divergence.
 * Tout est rendu — `defs`, `declares`, `choix`, `choixOps`, `scan` — parce que chaque consommateur
 * en lit une part différente et qu'aucun ne doit refabriquer la sienne. `paquets` : les paquets de scène mesurés
 * (`listerDocuments`).
 */
export function scanDuCorpus(root: string, paquets?: readonly string[]) {
  const defs = defsDeDocument(paquets);
  const declares = introspecterDefs(defs);
  const choix = choixDeclares(defs);
  const choixOps = choixDesPayloadsDOp(OP_DEFS, IDS_PAR_ESPACE);
  return { defs, declares, choix, choixOps, scan: scannerDonnees(root, defs, choix, choixOps, paquets) };
}

/**
 * Divergences d'ENVELOPPE, une ligne par (rôle, clé, motif, document, chemin) — le dénominateur de
 * #1467. Quatre motifs :
 *   `clé divergente`  — le rôle est porté sous un autre nom que sa cible (`key`/`nom` pour l'identité) ;
 *   `type divergent`  — la clé cible est là, sa classe de type ne l'est pas (`source` en chaîne) ;
 *   `clé absente`     — une ENTRÉE DE RACINE ne porte nulle part la clé cible d'un rôle requis
 *                       (`id` et `type` partout, `label` sur les familles `entité`/`table`, `source`
 *                       sur tout type dont la provenance se mesure, `requiseSelon`), ni
 *                       l'`alternative` déclarée par le rôle (`maison` pour `source`) ;
 *   `cible partielle` — un rôle `entiere` (le `type` du document) est porté par une PARTIE des
 *                       entrées du groupe, de racine ou EMBARQUÉ.
 * Hors rôle `entiere`, un document EMBARQUÉ ne compte que ses clés DIVERGENTES : il n'est jamais
 * sommé de porter un `id`.
 */
export function mesurerEnveloppe(groupes: readonly GroupeEnveloppe[]): DivergenceEnveloppe[] {
  const out: DivergenceEnveloppe[] = [];
  for (const g of groupes) {
    const parCle = new Map(g.cles.map((k) => [k.cle, k]));
    for (const [role, def] of Object.entries(ROLES_ENVELOPPE)) {
      for (const cle of def.divergentes) {
        const vue = parCle.get(cle);
        if (vue)
          out.push({ role, cle, motif: 'clé divergente', detail: '', document: g.document, chemin: g.chemin, entrees: vue.n });
      }
      if (!def.cible) continue;
      const cible = parCle.get(def.cible);
      if (!cible) {
        const requise =
          (def.requise || (def.requiseSurFamilles?.includes(g.famille) ?? false)) &&
          (def.requiseSelon === undefined || g.type === undefined || def.requiseSelon(g.type));
        const porteeParCle = role === 'identité' && g.identiteParCle;
        const satisfaitAutrement = def.alternative !== undefined && parCle.has(def.alternative);
        if (requise && !porteeParCle && !satisfaitAutrement && g.portee === 'racine' && g.nbEntrees > 0)
          out.push({ role, cle: def.cible, motif: 'clé absente', detail: '', document: g.document, chemin: g.chemin, entrees: g.nbEntrees });
        continue;
      }
      if (def.entiere && cible.n < g.nbEntrees)
        out.push({
          role,
          cle: def.cible,
          motif: 'cible partielle',
          detail: `${cible.n}/${g.nbEntrees}`,
          document: g.document,
          chemin: g.chemin,
          entrees: g.nbEntrees - cible.n,
        });
      if (!def.typeAttendu) continue;
      for (const { classe, n } of cible.parClasse)
        if (classe !== def.typeAttendu)
          out.push({ role, cle: def.cible, motif: 'type divergent', detail: classe, document: g.document, chemin: g.chemin, entrees: n });
    }
  }
  return out.sort(
    (a, b) =>
      parUnitesDeCode(a.role, b.role) ||
      parUnitesDeCode(a.cle, b.cle) ||
      parUnitesDeCode(a.motif, b.motif) ||
      parUnitesDeCode(a.detail, b.detail) ||
      parUnitesDeCode(a.document, b.document) ||
      parUnitesDeCode(a.chemin, b.chemin),
  );
}

// ---------------------------------------------------------------------------
// Redéclarations LOCALES : AST des modules de schéma des documents (`DOSSIERS_DE_DEFS`), littéraux d'objet
// passés à z.object/strictObject/looseObject dont la signature recoupe le lexique ou un schéma de la grammaire
// partagée.
// ---------------------------------------------------------------------------

/** Les fichiers de la GRAMMAIRE partagée (`src/data/schemas/grammaire/`) — un schéma commun y vit,
 *  jamais dans un def. LUS AU DOSSIER : un module de grammaire ajouté est couvert sans liste à tenir. */
const fichiersGrammaire = (root: string) =>
  listerArbre(join(root, 'src/data/schemas/grammaire'), { filtre: (f) => estModule(f) && !f.includes('.test.') });
const sourcesGrammaire = (root: string) =>
  [...analyserCorpus(fichiersGrammaire(root).map((nom) => {
    const fichier = join(root, 'src/data/schemas/grammaire', nom);
    return { rel: fichier, text: readFileSync(fichier, 'utf8') };
  }))].map(({ sourceFile }) => sourceFile!);

/**
 * Schémas COMMUNS candidats, par signature de clés (lus dans la grammaire par AST). Le schéma dont la
 * signature est celle de son littéral RACINE l'emporte sur celui qui ne la porte qu'en sous-objet
 * (un schéma écrit en racine plutôt que le même littéral niché dans un autre) — sinon le gagnant dépendrait de
 * l'ordre de lecture des fichiers de la grammaire.
 * Les littéraux s'apparient par leur FORME (`formeDuLitteral`) et par compatibilité du `kind` littéral.
 */
function schemasCommuns(grammaire: readonly ts.SourceFile[], resoudre: Resolveur) {
  type Candidat = { nom: string; kind: string | undefined };
  const parForme = new Map<string, { racines: Candidat[]; niches: Candidat[] }>();
  const visite = (node: ts.Node, sf: ts.SourceFile) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      for (const lit of litterauxZod(node.initializer, sf, resoudre)) {
        if (!lit.resolu.forme || lit.resolu.partiel) continue;
        const candidats = parForme.get(lit.resolu.forme) ?? { racines: [], niches: [] };
        (lit.champ === '' ? candidats.racines : candidats.niches).push({ nom: node.name.text, kind: lit.kindLitteral });
        parForme.set(lit.resolu.forme, candidats);
      }
    }
    node.forEachChild((n) => visite(n, sf));
  };
  for (const sf of grammaire) visite(sf, sf);
  return (lit: LitteralZod): string | undefined => {
    const candidats = parForme.get(lit.forme);
    if (!candidats) return undefined;
    const compatible = ({ kind }: Candidat) => kind === undefined || lit.kindLitteral === undefined || kind === lit.kindLitteral;
    return (candidats.racines.find(compatible) ?? candidats.niches.find(compatible))?.nom;
  };
}

/** Nom de la propriété qui PORTE ce littéral (le champ, quand il y en a un). */
const champDuLitteral = (lit: ts.Node): string => {
  for (let n: ts.Node | undefined = lit.parent; n; n = n.parent) {
    if (ts.isPropertyAssignment(n) && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name))) return n.name.text;
    if (ts.isVariableDeclaration(n)) return '';
  }
  return '';
};

/** Les ÉTIQUETTES d'un littéral : ses clés `clé: z.literal(v)`, avec leur valeur. Une étiquette NOMME une variante. */
const etiquettesDuLitteral = (lit: ts.ObjectLiteralExpression, sf: ts.SourceFile) => {
  const etiquettes = new Map<string, string>();
  let kindLitteral: string | undefined;
  for (const p of lit.properties) {
    const nom = 'name' in p ? p.name : undefined;
    if (ts.isSpreadAssignment(p) || (nom && ts.isComputedPropertyName(nom))) {
      kindLitteral = undefined;
      continue;
    }
    if (!nom || !(ts.isIdentifier(nom) || ts.isStringLiteral(nom))) continue;
    if (nom.text === 'kind') kindLitteral = undefined;
    if (!ts.isPropertyAssignment(p)) continue;
    const v = p.initializer;
    if (!ts.isCallExpression(v) || !ts.isPropertyAccessExpression(v.expression) || v.expression.name.text !== 'literal') continue;
    const arg = v.arguments[0];
    if (!arg) continue;
    const texte = ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg) ? arg.text : undefined;
    etiquettes.set(nom.text, texte ?? arg.getText(sf));
    if (nom.text === 'kind') kindLitteral = texte;
  }
  return { etiquettes, kindLitteral };
};

/**
 * FORME d'un littéral, clé d'appariement aux schémas communs : sa signature, sauf quand TOUTES ses
 * clés sont des étiquettes — la forme est alors l'étiquette avec sa valeur (`kind=always`,
 * `poste=true`). Deux branches d'unions sans autre clé que leur discriminant ne se confondent pas ; un
 * même littéral retapé, si.
 */
const formeDuLitteral = (cles: readonly string[], etiquettes: ReadonlyMap<string, string>): string =>
  cles.length && cles.every((k) => etiquettes.has(k))
    ? [...cles].sort().map((k) => `${k}=${etiquettes.get(k)}`).join(',')
    : signature(cles);

/** Une déclaration `const` de tête : son initialiseur et son fichier. */
type Declaration = { init: ts.Expression; sf: ts.SourceFile };
/** Résout un identifiant LU dans `sf` : une `const` de tête de `sf` d'abord, sinon un nom UNIQUE de la grammaire. */
type Resolveur = (nom: string, sf: ts.SourceFile) => Declaration | undefined;

const constsDeTete = (sf: ts.SourceFile): Map<string, Declaration> => {
  const out = new Map<string, Declaration>();
  for (const st of sf.statements)
    if (ts.isVariableStatement(st))
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) out.set(d.name.text, { init: d.initializer, sf });
  return out;
};

/** Le résolveur des spreads, adossé aux fichiers de la grammaire : un nom déclaré dans deux modules n'y résout pas. */
function resolveurDe(grammaire: readonly ts.SourceFile[]): Resolveur {
  const parNom = new Map<string, Declaration | null>();
  for (const sf of grammaire) for (const [nom, d] of constsDeTete(sf)) parNom.set(nom, parNom.has(nom) ? null : d);
  const locales = new WeakMap<ts.SourceFile, Map<string, Declaration>>();
  return (nom, sf) => {
    const ici = locales.get(sf) ?? constsDeTete(sf);
    locales.set(sf, ici);
    return ici.get(nom) ?? parNom.get(nom) ?? undefined;
  };
}

const estFabriqueDObjet = (n: ts.Node): n is ts.CallExpression =>
  ts.isCallExpression(n) &&
  ts.isPropertyAccessExpression(n.expression) &&
  ['object', 'strictObject', 'looseObject'].includes(n.expression.name.text) &&
  n.arguments.length > 0 &&
  ts.isObjectLiteralExpression(n.arguments[0]);

/** Les clés d'un littéral, ses SPREADS résolus (`...X.shape` d'un schéma, `...X` d'un objet de shapes), récursivement.
 *  `partiel` : un spread que le scan ne sait pas résoudre — les clés rendues sont alors un sous-ensemble. */
function clesDuLitteral(lit: ts.ObjectLiteralExpression, sf: ts.SourceFile, resoudre: Resolveur, vus: ReadonlySet<ts.Node> = new Set()): { cles: string[]; partiel: boolean } {
  const cles: string[] = [];
  let partiel = false;
  const dedans = new Set([...vus, lit]);
  for (const p of lit.properties) {
    if (!ts.isSpreadAssignment(p)) {
      if ('name' in p && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) cles.push(p.name.text);
      continue;
    }
    const e = p.expression;
    const schema = ts.isPropertyAccessExpression(e) && e.name.text === 'shape' && ts.isIdentifier(e.expression) ? e.expression.text : undefined;
    const nom = schema ?? (ts.isIdentifier(e) ? e.text : undefined);
    const d = nom === undefined ? undefined : resoudre(nom, sf);
    const r = d && (schema === undefined ? objetDeShapes(d, resoudre, dedans) : clesDuSchema(d, resoudre, dedans));
    if (!r) { partiel = true; continue; }
    cles.push(...r.cles);
    partiel ||= r.partiel;
  }
  return { cles, partiel };
}

/** `...X` : `X` est un littéral d'objet de shapes. */
const objetDeShapes = (d: Declaration, resoudre: Resolveur, vus: ReadonlySet<ts.Node>) =>
  ts.isObjectLiteralExpression(d.init) && !vus.has(d.init) ? clesDuLitteral(d.init, d.sf, resoudre, vus) : undefined;

/** `...X.shape` : `X` est un schéma d'objet, au littéral RACINE UNIQUE (`z.object|strictObject|looseObject`). */
function clesDuSchema(d: Declaration, resoudre: Resolveur, vus: ReadonlySet<ts.Node>) {
  const racines: ts.ObjectLiteralExpression[] = [];
  const visite = (n: ts.Node) => {
    if (estFabriqueDObjet(n) && champDuLitteral(n) === '') racines.push(n.arguments[0] as ts.ObjectLiteralExpression);
    n.forEachChild(visite);
  };
  visite(d.init);
  return racines.length === 1 && !vus.has(racines[0]!) ? clesDuLitteral(racines[0]!, d.sf, resoudre, vus) : undefined;
}

/**
 * Un littéral d'objet zod LU. `cles`/`forme` : ses clés PROPRES, seules à apparier et classer un littéral de def —
 * une clé venue d'un spread est COMPOSÉE, jamais re-tapée. `resolu` : ses clés, spreads résolus (`clesDuLitteral`),
 * signature d'un schéma COMMUN de la grammaire ; `partiel` quand un spread n'a pas pu l'être.
 */
type LitteralZod = {
  ligne: number;
  champ: string;
  cles: string[];
  aSpread: boolean;
  forme: string;
  etiquettes: ReadonlyMap<string, string>;
  kindLitteral: string | undefined;
  resolu: { cles: string[]; partiel: boolean; forme: string };
};

/**
 * Tous les littéraux d'objet argument d'un `z.object|strictObject|looseObject` sous `node`, PLUS
 * l'argument `champs` (3ᵉ) de la fabrique `document()` (#1467) — même plan de forme, sans fabrique
 * zod autour. Sans cette porte, l'adoption de la fabrique par un def FAISAIT DISPARAÎTRE ses
 * redéclarations du relevé : une perte de COUVERTURE que le cliquet décroissant lisait comme un
 * solde (des bornes min/max toujours déclarées, donnée inchangée).
 * Les deux graphies de `champs` sont admises : littéral INLINE et const NOMMÉE référencée.
 */
function litterauxZod(node: ts.Node, sf: ts.SourceFile, resoudre: Resolveur) {
  const out: Array<LitteralZod> = [];
  const constsObjet = new Map<string, ts.ObjectLiteralExpression>();
  const releve = (n: ts.Node) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      constsObjet.set(n.name.text, n.initializer);
    }
    n.forEachChild(releve);
  };
  releve(node);
  const pousse = (lit: ts.ObjectLiteralExpression, champ: string) => {
    const cles = lit.properties.flatMap((p) => ('name' in p && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? [p.name.text] : []));
    const resolu = clesDuLitteral(lit, sf, resoudre);
    const { etiquettes, kindLitteral } = etiquettesDuLitteral(lit, sf);
    out.push({
      ligne: sf.getLineAndCharacterOfPosition(lit.getStart(sf)).line + 1,
      champ,
      cles,
      aSpread: lit.properties.some(ts.isSpreadAssignment),
      forme: formeDuLitteral(cles, etiquettes),
      etiquettes,
      kindLitteral,
      resolu: { ...resolu, forme: formeDuLitteral(resolu.cles, etiquettes) },
    });
  };
  const visite = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'document') {
      const arg = n.arguments[2];
      const lit =
        arg && ts.isObjectLiteralExpression(arg) ? arg : arg && ts.isIdentifier(arg) ? constsObjet.get(arg.text) : undefined;
      if (lit) pousse(lit, champDuLitteral(n));
    }
    if (estFabriqueDObjet(n)) pousse(n.arguments[0] as ts.ObjectLiteralExpression, champDuLitteral(n));
    n.forEachChild(visite);
  };
  visite(node);
  return out;
}

type LitteralDef = { def: string; fichier: string } & LitteralZod;

/** Les dossiers des modules de schéma des documents que déclarent `registres` : ceux des registres de `SchemaDef`. */
export const dossiersDeDefsDe = (registres: readonly { type: string; dir: string }[]): readonly string[] =>
  registres.filter((r) => r.type === 'SchemaDef').map((r) => r.dir);

/** Ceux que déclare cet arbre (`REGISTRIES`, `cibles-registres.mjs`), jamais une liste écrite ici. */
export const DOSSIERS_DE_DEFS = dossiersDeDefsDe(REGISTRIES);

/** Tous les littéraux d'objet zod des modules de `dossiers`, avec leur `def:ligne`, leur champ et
 *  leurs clés. Le `def` est le BASENAME du module : deux modules homonymes de deux dossiers qui portent un littéral LÈVENT. */
function litterauxDefs(root: string, resoudre: Resolveur = resolveurDe(sourcesGrammaire(root)), dossiers = DOSSIERS_DE_DEFS): LitteralDef[] {
  const out: LitteralDef[] = [];
  const dossierDu = new Map<string, string>();
  for (const dossier of dossiers) {
    const dir = join(root, dossier);
    const modules = listerArbre(dir, { absent: 'vide', filtre: (f) => estModule(f) && !estSuiteVitest(f) });
    for (const { fichier, sourceFile: sf } of analyserCorpus(modules.map((f) => ({ rel: join(dir, f), text: readFileSync(join(dir, f), 'utf8') })))) {
      const f = basename(fichier.rel);
      const litteraux = sf ? litterauxZod(sf, sf, resoudre) : [];
      if (!litteraux.length) continue;
      const dossierDuModule = relative(root, dirname(fichier.rel));
      const deja = dossierDu.get(f);
      if (deja !== undefined) throw new Error(`redéclarations : le module « ${f} » vit dans ${deja} ET dans ${dossierDuModule}, la clé \`def\` les confondrait.`);
      dossierDu.set(f, dossierDuModule);
      const chemin = relative(root, fichier.rel).split('\\').join('/');
      for (const lit of litteraux) out.push({ def: f, fichier: chemin, ...lit });
    }
  }
  return out;
}

/**
 * Empreinte d'un concept dans les defs par critère SUPERSET de clés — indépendante du classement
 * ordonné : un littéral qui porte à la fois `min`/`max` et `book` compte dans les deux.
 */
export function empreintesDefs(root: string) {
  const lits = litterauxDefs(root);
  return CONCEPTS.filter((c) => c.noyau?.length).map((c) => {
    const hits = lits.filter((l) => c.noyau!.filter((k) => l.cles.includes(k)).length >= (c.noyauMin ?? c.noyau!.length));
    return {
      concept: c.id,
      noyau: c.noyau!.join(','),
      noyauMin: c.noyauMin ?? c.noyau!.length,
      litteraux: hits.length,
      defs: [...new Set(hits.map((h) => h.def))].sort(),
      /** Site NOMINATIF de chaque littéral : `def:ligne`, champ porteur, clés PRÉSENTES du noyau. */
      sites: hits
        .map((h) => ({
          site: `${h.def}:${h.ligne}`,
          champ: h.champ,
          cles: c.noyau!.filter((k) => h.cles.includes(k)),
        }))
        .sort((a, b) => parUnitesDeCode(a.site, b.site)),
    };
  });
}

export type Redeclaration = {
  def: string;
  /** Le chemin de son module, depuis la racine. */
  fichier: string;
  ligne: number;
  champ: string;
  signature: string;
  concept: string;
  statut: string;
  commun: string;
};

/**
 * Classement d'un LITTÉRAL de schéma : aucune donnée à résoudre ici, donc une valeur par son noyau,
 * une référence par sa GRAPHIE exacte au lexique — jamais par projection (un schéma déclare ses
 * clés, il n'a pas de charge utile à replier).
 */
const classerLitteral = (sig: string, cles: readonly string[], champ: string): Classement | null => {
  // Un littéral de schéma n'a ni dataset porteur ni pose : seuls le noyau et les entrées NUES du
  // lexique lui répondent.
  const valeur = classerValeur(sig, cles, { dataset: '', champ, candidats: CONCEPTS_STRUCTURELS.map((c) => c.id) });
  if (valeur) return valeur;
  const hit = CONCEPT_REFERENCE.signatures.find((s) => s.sig === sig);
  return hit ? statutDe(CONCEPT_REFERENCE, sig) : null;
};

/**
 * Les ÉTIQUETTES qu'admettent les nœuds POSÉS de chaque concept : tout nœud des schémas du registre
 * (`defsDeDocument`) qui porte une pose (`conceptDe`, par identité ou par classe de produit) y verse ses
 * valeurs admises par clé (`valeursAdmises`), sous le concept du lexique de sa pose (`CONCEPT_DE_LA_POSE`) ; un
 * produit `objetDeRef/refTypee` y verse aussi tout `type` que sa fabrique admet (`TYPES`, `refTypee`,
 * `grammaire/ref.ts`). Un concept absent de la carte n'a aucune pose.
 */
function etiquettesDesPoses(): Map<string, Map<string, Set<string>>> {
  const out = new Map<string, Map<string, Set<string>>>();
  descendre(defsDeDocument().map((d) => d.schema), ({ noeud }) => {
    const pose = conceptDe(noeud);
    if (pose === undefined) return;
    const parCle = out.get(CONCEPT_DE_LA_POSE[pose]) ?? new Map<string, Set<string>>();
    const produit = classeDeProduit(noeud);
    const parFabrique = produit?.fabrique === 'objetDeRef' && produit.role === 'refTypee' ? { type: Object.keys(TYPES) } : {};
    for (const [cle, valeurs] of [...Object.entries(valeursAdmises(noeud)), ...Object.entries(parFabrique)])
      for (const v of valeurs) parCle.set(cle, (parCle.get(cle) ?? new Set<string>()).add(String(v)));
    out.set(CONCEPT_DE_LA_POSE[pose], parCle);
  });
  return out;
}

/**
 * Un littéral CLASSÉ appartient-il à son concept ? Une ÉTIQUETTE (`clé: z.literal(v)`) nomme une variante : un
 * concept POSÉ n'admet le littéral que si chacune de ses étiquettes est admise par un de ses nœuds posés
 * (`etiquettesDesPoses`). Un concept SANS pose n'a pour nœuds que des littéraux : il n'est REdéclaré que s'il est
 * déclaré plus d'une fois (`declarations`, grammaire et defs réunies) — un littéral unique est sa définition.
 */
const admisAuConcept = (
  classe: Classement,
  etiquettes: ReadonlyMap<string, string>,
  admises: ReadonlyMap<string, ReadonlyMap<string, ReadonlySet<string>>>,
  declarations: ReadonlyMap<string, number>,
): boolean => {
  const parCle = admises.get(classe.concept);
  return parCle ? [...etiquettes].every(([k, v]) => parCle.get(k)?.has(v) ?? false) : (declarations.get(classe.concept) ?? 0) > 1;
};

/** Redéclarations locales dans les modules de `dossiers` (un seul walk des defs). */
export function scannerRedeclarations(root: string, dossiers = DOSSIERS_DE_DEFS): {
  redeclarations: Redeclaration[];
  totalLitteraux: number;
  /** Littéraux de def à spread (vus sur leurs seules clés propres) et littéraux de grammaire PARTIELS (exclus des communs). */
  angleMortDesSpreads: { defsASpread: number; grammairePartiels: number };
} {
  const grammaire = sourcesGrammaire(root);
  const resoudre = resolveurDe(grammaire);
  const communPour = schemasCommuns(grammaire, resoudre);
  const lits = litterauxDefs(root, resoudre, dossiers);
  const litsGrammaire = grammaire.flatMap((sf) => litterauxZod(sf, sf, resoudre));
  const admises = etiquettesDesPoses();
  const classer = (l: { cles: string[]; champ: string }): Classement | null => {
    const sig = signature(l.cles);
    return sig ? classerLitteral(sig, l.cles, l.champ) : null;
  };
  const classements = lits.map(classer);
  const declarations = new Map<string, number>();
  const declarationsDeGrammaire = litsGrammaire.filter((l) => !l.resolu.partiel).map((l) => classer({ cles: l.resolu.cles, champ: l.champ }));
  for (const c of [...declarationsDeGrammaire, ...classements])
    if (c && !admises.has(c.concept)) inc(declarations, c.concept);
  const out: Redeclaration[] = [];
  lits.forEach((lit, i) => {
    const sig = signature(lit.cles);
    if (!sig) return;
    const classe = classements[i];
    const cl = classe && admisAuConcept(classe, lit.etiquettes, admises, declarations) ? classe : null;
    const commun = communPour(lit);
    if (!cl && !commun) return;
    out.push({
      def: lit.def,
      fichier: lit.fichier,
      ligne: lit.ligne,
      champ: lit.champ,
      signature: cl?.signature ?? sig,
      concept: cl?.concept ?? '',
      statut: cl?.statut ?? 'hors lexique',
      commun: commun ?? '',
    });
  });
  return {
    redeclarations: out,
    totalLitteraux: lits.length,
    angleMortDesSpreads: { defsASpread: lits.filter((l) => l.aSpread).length, grammairePartiels: litsGrammaire.filter((l) => l.resolu.partiel).length },
  };
}
