import type { SourceFile } from 'typescript/ast';

export type RegistryIdBranchRule = 'id-equality' | 'id-switch' | 'id-membership' | 'id-record';

export interface Finding {
  line: number;
  detail: string;
  rule: RegistryIdBranchRule;
}

export const SCAN_DIRS: string[];
/** Mots RÉSERVÉS du vocabulaire `GameOp` — un littéral de cette liste ne désigne aucune entrée. */
export const OP_VOCABULARY: ReadonlySet<string>;
export function isRegistryIdBranchExcluded(rel: string): boolean;
/** Arbre syntaxique de `contenu`, bâti à chaque appel. */
export function arbreDe(relPath: string, contenu: string): SourceFile;
export function scanRegistryIdBranch(relPath: string, contenu: string, sf?: SourceFile): Finding[];
export function countRegistryIdBranch(rel: string, contenu: string): number;

/** Site de la forme BRUTE « <champ d'identité> === '<littéral>' » — sans condition de liaison. */
export interface RawIdEqualityFinding {
  line: number;
  detail: string;
}

export function scanRawIdEqualities(relPath: string, contenu: string, sf?: SourceFile): RawIdEqualityFinding[];

/** Les tables et collections littérales d'un module au type ouvert dont toutes les clés sont des ids d'un même dataset. */
export function scanTablesDeCatalogue(
  relPath: string, contenu: string, idsParDataset: ReadonlyMap<string, ReadonlySet<string>>, sf?: SourceFile,
): { line: number; detail: string }[];
