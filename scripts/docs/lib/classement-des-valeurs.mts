/** Les documents de données et le concept que chacune de leurs valeurs porte. */
import { readFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { listerArbre } from '../../guards/lib/lister.mjs';
import { paquetsDuCommun } from '../../guards/lib/paquetsDuCommun.mjs';
import type { RacineDocument } from '../../../src/data/schemas/types';
import {
  CLES_IDENTITE,
  CONCEPTS,
  CONCEPT_DE_LA_POSE,
  entreeDeLaPose,
  GRAPHIE_REFERENCE,
  RX_CLE_REFERENCE,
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
export const classeDeType = (v: unknown): string =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'object' ? 'object' : typeof v;

/**
 * CHARGE d'un document de famille `record` : un record porte son
 * ENVELOPPE (`id`/`type`/`label`) et sa carte clé→valeur sous `entries`. Le régime `valeurs` descend
 * donc dans `entries` quand elle est présente — sans quoi il prendrait `id`/`type`/`label`/`entries`
 * pour les clés de premier niveau du record, et les VRAIES clés sortiraient de l'index des ids.
 * Un record NU (racine plate, sans `entries`) est rendu tel quel. #1467
 */
export const chargeRecord = (brut: unknown): unknown => {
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
export const regimeEntrees = (brut: unknown, familleDeclaree?: string): 'elements' | 'valeurs' | 'racine' => {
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

export const inc = <K,>(m: Map<K, number>, k: K, n = 1) => m.set(k, (m.get(k) ?? 0) + n);

/** Régime d'une valeur de `price` (la colonne Prix du RAW n'a pas UNE forme, elle en a plusieurs). */
export const regimePrix = (v: unknown): string =>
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
export const normaliserLibelle = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** NATURE devinée d'une valeur d'`arg` — dénominateur A11 de #1466 (motif, jamais un verdict). */
export const natureParametre = (v: string): string => {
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
 * entrée de tableau au lexique. À ne pas confondre avec `CLES_DE_VALEUR` (`roles-d-enveloppe.mts`),
 * qui dérive de la STRATE parce qu'elle sert un autre usage (la charge utile de `tellsDeDocument`).
 */
const CONCEPTS_CLASSABLES = CONCEPTS.filter((c) => !c.resolvables && !c.listeIdsNus);
export const CONCEPT_PROSE_NOMMEE = CONCEPTS_CLASSABLES.find((c) => c.reconnaitProseNommee);

/** Concepts que seul le SITE peut proposer (`exigeCandidatureStructurelle`) — la liste se DÉDUIT du
 *  lexique, elle ne se nomme pas au call-site : ajouter un concept structurel au lexique suffit. */
export const CONCEPTS_STRUCTURELS = CONCEPTS_CLASSABLES.filter((c) => c.exigeCandidatureStructurelle && c.noyau?.length);

/**
 * Ids des concepts structurels dont l'objet `o` porte TOUT le noyau en BORNE — un nombre, ou `null`
 * d'une bande OUVERTE (`plageOuverteSchema`, `src/data/schemas/grammaire/valeurs/plages.ts`), au moins une
 * borne écrite. `dansTableau` dit
 * la POSITION du porteur : un concept qui déclare `candidatureHorsTableau` est candidat des deux
 * côtés, les autres restent bornés à l'élément de tableau. La liste vient du LEXIQUE (#842) — aucun
 * concept n'est nommé ici.
 */
export const candidatsStructurels = (o: Record<string, unknown>, dansTableau: boolean): string[] =>
  CONCEPTS_STRUCTURELS.filter(
    (c) => (dansTableau || c.candidatureHorsTableau) && porteSesBornes(o, c.noyau!),
  ).map((c) => c.id);

/** Le noyau `ks` est tout entier en BORNE (nombre, ou `null` d'une bande ouverte), au moins une écrite. */
export const porteSesBornes = (o: Record<string, unknown>, ks: readonly string[]): boolean =>
  ks.every((k) => typeof o[k] === 'number' || o[k] === null) && ks.some((k) => typeof o[k] === 'number');

/** Statut d'une signature pour un objet qui porte `poses`, lu sur son entrée de lexique (`entreeDeLaPose`). */
export const statutDe = (c: Concept, sig: string, poses?: ReadonlySet<IdConceptPose>): Classement => {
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
export const signatureProjetee = (cles: readonly string[], resolvantes: ReadonlySet<string>): string => {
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
