import type { SourceFile } from 'typescript/ast';
export const SCAN_DIRS: string[];
export function scanClesDeStockage(relPath: string, contenu: string, sourceFile?: SourceFile): { line: number; cle: string }[];
