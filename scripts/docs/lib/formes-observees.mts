/** Ce que le relevé des structures observe : enveloppes, formes, références, homonymes. */
import { type IdConceptPose, type Strate } from './structures-lexique.mjs';
import { type Document } from './classement-des-valeurs.mjs';
import { type RefusDOp } from './poses-et-mecaniques.mjs';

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
export type AutrePorteurDOp = {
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
