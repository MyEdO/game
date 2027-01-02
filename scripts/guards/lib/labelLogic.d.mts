import type { CorpusFile } from './sourceCorpus.mjs';

/** Règle ayant produit un finding : `label-logic` = les formes `.label` historiques (#142, tolérance
 *  ZÉRO) ; `collection-key` = `.label`/`.name` en clé de collection (#602) ; `display-key` = un champ
 *  d'AFFICHAGE interpolé dans une CLÉ (#598) ; `label-as-id-arg` = `.label` passé en ARGUMENT à un
 *  paramètre de déclaration nommé `id` (#142 LOT 5). */
export type LabelRule = 'label-logic' | 'collection-key' | 'display-key' | 'label-as-id-arg';

export interface Finding {
  line: number;
  detail: string;
  rule: LabelRule;
}

export const BY_LABEL_RX: RegExp;
export const LABEL_EQ_RX: RegExp;
export const LABEL_PREDICATE_RX: RegExp;
export const LABEL_SWITCH_RX: RegExp;
export const DISPLAY_KEY_TEMPLATE_RX: RegExp;
export function scanLabelLogic(relPath: string, contenu: string): Finding[];
export function collectIdParamFunctions(contenu: string): Map<string, number>;
export function collectDeclaredNames(contenu: string): Set<string>;
/** Recherche nom → rang du paramètre `id` (une `Map` en est une). */
export interface RangsDuParametreId {
  get(nom: string): number | undefined;
}
export function scanLabelAsIdArg(relPath: string, contenu: string, idParamFns: RangsDuParametreId): Finding[];
export function effectiveIdParamFns(contenu: string, globalIdParamFns: RangsDuParametreId): RangsDuParametreId;
export const CORPUS_RACINE: string;
export function estDansLeCorpus(rel: string): boolean;
export const RATCHET_EXCEPTIONS: Record<string, string>;
export function ratchetShortKey(site: { rel: string; declaration: string; rule: string }): string;

/** Finding d'index CONSTRUIT sur un champ d'affichage (#909). */
export interface LabelKeyedIndexFinding {
  line: number;
  detail: string;
  rule: 'label-keyed-index';
}
export function scanLabelKeyedIndex(relPath: string, contenu: string): LabelKeyedIndexFinding[];

/** Finding d'appel à un résolveur d'entité par libellé (#909). */
export interface LabelResolverCallFinding {
  line: number;
  detail: string;
  rule: 'label-entity-resolver-call';
  fn: string;
}
export function collectLabelEntityResolvers(contenu: string): Set<string>;
export function scanLabelResolverCalls(relPath: string, contenu: string, resolverNames: Set<string>): LabelResolverCallFinding[];

/** Le corpus de la garde lu sur le disque (`readCorpus` de `src/`). */
export function corpusDeLaGarde(): readonly Pick<CorpusFile, 'rel' | 'text'>[];
/** Contexte inter-fichiers de la garde, sur le corpus ; les rangs du paramètre `id` à la demande. */
export interface GardeContexte {
  idParamFns: RangsDuParametreId;
  faces: Map<string, string>;
  resolveurs: Set<string>;
}
export function contexteDeLaGarde(fichiers: readonly Pick<CorpusFile, 'rel' | 'text'>[]): GardeContexte;
/** Un site de la garde, tous volets : `couture` (RATCHET_EXCEPTIONS) ou `nu`. */
export interface SiteDeLaGarde {
  rel: string;
  line: number;
  detail: string;
  rule: string;
  face?: string;
  fn?: string;
  declaration: string;
  statut: 'couture' | 'nu';
}
export function scanLabelLogicFichier(rel: string, text: string, ctx: GardeContexte): SiteDeLaGarde[];
export function scanLabelLogicCorpus(fichiers: readonly Pick<CorpusFile, 'rel' | 'text'>[]): { fichiers: string[]; sites: SiteDeLaGarde[] };
