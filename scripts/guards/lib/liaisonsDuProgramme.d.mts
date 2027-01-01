import type * as ts from 'typescript/ast';
import type { Checker } from 'typescript/sync';
import type { CorpusFile } from './sourceCorpus.mjs';
import type { sitesDeModule, liaisonsDe } from './importGraph.mjs';

/** Déclaration ou affectation `=` d'un nom dans une portée (`declarationsDuScope`). */
export type EvenementDeNom =
  | { readonly genre: 'declaration'; readonly noeud: ts.FunctionDeclaration | ts.ClassDeclaration | ts.VariableDeclaration; readonly membre?: string }
  | { readonly genre: 'affectation'; readonly fin: number; readonly droite: ts.Expression };

export interface ContexteImports {
  readonly source: ts.SourceFile;
  readonly sites: () => ReturnType<typeof sitesDeModule>;
  readonly liaisons: () => ReturnType<typeof liaisonsDe>;
  readonly liaisonsDuNom: (nom: string) => ReturnType<typeof liaisonsDe>;
  /** Par nom, déclarations et affectations de la portée en pré-ordre, portées imbriquées exclues ; mémo du contexte. */
  readonly declarationsDuScope: (scope: ts.Node) => ReadonlyMap<string, readonly EvenementDeNom[]>;
  readonly checker: () => Checker;
  readonly module: (spec: string) => string | null;
  /** `origineImportee` de l'identifiant ou de l'expression ; mémo du contexte. */
  readonly origine: (identifiant: string | ts.Expression) => { module: string; nom: string } | null;
}

export function contexteImports(sf: ts.SourceFile, checker?: Checker): ContexteImports;

/** Fichier lu, tel que rendu par `readCorpus` (`sourceCorpus.mjs`) ou fabriqué par une fixture. */
type FichierLu = Pick<CorpusFile, 'rel' | 'text'>;
export function origineImportee(identifiant: string | ts.Expression, sf: ts.SourceFile, contexte: ContexteImports): { module: string; nom: string } | null;
export function liaisonImportee(occurrence: ts.Identifier, sf: ts.SourceFile, contexte: ContexteImports): { spec: string; nom: string } | null;
export function sansDeclarationsDeMetadonnees(fichier: FichierLu, sourceFile?: ts.SourceFile, checker?: Checker): string;
export function estAppelDeclare(
  appel: ts.CallExpression,
  sf: ts.SourceFile,
  fonctions: Readonly<Record<string, readonly string[]>>,
  contexte: ContexteImports,
): string | null;
export function tableDesExports(fichiers: readonly FichierLu[], noms: Iterable<string>): Record<string, string[]>;
