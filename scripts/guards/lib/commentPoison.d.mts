export interface Comment {
  text: string;
  line: number;
}

export interface Finding {
  line: number;
  detail: string;
}

export function extractComments(src: string): Comment[];
export function codeSeul(src: string): string;
export function matchLine(comment: Comment, matchIndex: number): number;
export function excerptAt(comment: Comment, matchIndex: number): string;

/** Périmètre des gardes : source unique des trois portes anti-poison et de `corpusDesGardes`. */
export const PERIMETRE_DES_GARDES: Readonly<{
  racines: readonly string[];
  extensions: readonly string[];
  tests: boolean;
}>;
/** Le corpus du périmètre des gardes (`readCorpus`, mémoïsé). */
export function corpusDesGardes(): readonly import('./sourceCorpus.mjs').CorpusFile[];
/** Le corpus des gardes en dialecte TypeScript ou JavaScript, celui que lisent les gardes qui l'analysent. */
export function corpusTypeScriptDesGardes(): readonly import('./sourceCorpus.mjs').CorpusFile[];
/** Les commentaires d'un fichier par l'extracteur de son dialecte (TypeScript, JavaScript, GDScript). */
export function commentairesDe(rel: string, contenu: string): Comment[];
export function estFichierScanne(cheminRelatifOuAbsolu: string): boolean;
/** L'outillage de QC : les fichiers sous `scripts/qc/`. */
export function estOutillageDeQc(rel: string): boolean;

export const TOMBSTONE_FAMILIES: { rx: RegExp; label: string }[];
export function tombstonesIn(text: string): string[];
export function scanTombstones(relPath: string, contenu: string): Finding[];
/** JSDoc suivie, après des blancs seulement, d'une autre JSDoc, hors bloc d'en-tête du fichier et bloc libre `@contrat`. */
export function scanJsdocOrphelines(relPath: string, contenu: string): Finding[];
/** Fichier de code suivi d'un numéro de ligne, cité dans un commentaire. */
export function scanRenvoisDeLigne(relPath: string, contenu: string): Finding[];

export const LEGACY_VOCAB_FAMILIES: { rx: RegExp; label: string; domaine?: (rel: string) => boolean }[];
export const LEGACY_VOCAB_EXCLUSIONS: { rx: RegExp; label: string }[];
export function legacyVocabIn(text: string, relPath: string): string[];
export function scanLegacyVocab(relPath: string, contenu: string): Finding[];

export const EXCUSE_GUARD_ACTIVE: boolean;
export const EXCUSE_RX: RegExp;
export const RAW_CLAIM_FAMILIES: { rx: RegExp; label: string }[];
export const DECISION_CLAIM_FAMILIES: { rx: RegExp; label: string }[];
export const DECISION_TRACE_RX: RegExp;
export function scanDecisionClaims(relPath: string, contenu: string): Finding[];
export const BOOK_REF_RX: RegExp;
export function scanRawClaims(relPath: string, contenu: string): Finding[];
export const ENTERINE_TAG_RX: RegExp;
export function untaggedExcuseMatch(text: string): RegExpExecArray | null;
export function scanExcuses(relPath: string, contenu: string): Finding[];

export interface BaselineEntry {
  fichier: string;
  motif: string;
  ancre: string;
  raison: string;
  date: string;
}
export interface PlacedFinding {
  file: string;
  line: number;
  detail: string;
  horsBaseline?: true;
}
export interface BaselineVerdict {
  nouveaux: PlacedFinding[];
  connus: { finding: PlacedFinding; entry: BaselineEntry }[];
  perimees: BaselineEntry[];
}
export const DECISIONS_BASELINE_PATH: string;
export function loadDecisionsBaseline(path?: string): BaselineEntry[];
export function decisionsBaselineDe(texte: string | null): BaselineEntry[];
export function partitionBaseline(
  findings: PlacedFinding[],
  baseline: BaselineEntry[],
  textesScannes: ReadonlyMap<string, string>,
): BaselineVerdict;
export function formatBaselineReport(verdict: BaselineVerdict): string[];
