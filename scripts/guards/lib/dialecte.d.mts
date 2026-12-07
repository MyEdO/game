import type * as TS from 'typescript/unstable/ast';
import type { Diagnostic, Checker } from 'typescript/unstable/sync';
import type { CorpusFile } from './sourceCorpus.mjs';
export type FichierSource = Pick<CorpusFile, 'rel' | 'text'>;
export interface OptionsDialecte { inconnu?: 'TS' | 'refus' }
export interface AnalyseSyntaxique { fichier: FichierSource; sourceFile: TS.SourceFile | null; diagnostics: readonly Diagnostic[] }
export type AnalyseEmpruntee = AnalyseSyntaxique & ({ sourceFile: TS.SourceFile; checker: Checker } | { sourceFile: null; checker?: never });
/** Les extensions d'un script du dépôt (`.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.jsx`), liste UNIQUE. */
export const EXTENSIONS_DE_SCRIPT: readonly string[];
/** L'extension du GDScript, dialecte du dépôt que TypeScript ne lit pas : `analyserCorpus` n'en analyse aucun fichier. */
export const EXTENSION_GDSCRIPT: string;
export const typescript: () => typeof TS;
export function scriptKindDe(fichier: string, options?: OptionsDialecte): TS.ScriptKind | null;
export function analyserCorpus(fichiers: Iterable<FichierSource>, options?: OptionsDialecte): Generator<AnalyseEmpruntee>;
export function avecAnalyse<T>(fichier: FichierSource, sourceFile: TS.SourceFile | null | undefined, checker: Checker | undefined, fn: (sourceFile: TS.SourceFile, checker: Checker | undefined) => T): T;
export function analyserTexte(fichier: FichierSource, options?: OptionsDialecte): AnalyseSyntaxique;
export function ast(fichier: FichierSource, options?: OptionsDialecte): TS.SourceFile | null;
export function declarationQuiPorte(sf: TS.SourceFile, ligne: number): string;
