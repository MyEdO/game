import type { ResultatCible } from './processusBorne.mjs';

/** Déclarations consommées depuis TypeScript (`scripts/guards/lib/corpusDesComptes.mts`). */
export function superviserProcessus(p: {
  readonly commande: string;
  readonly args?: readonly string[];
  readonly cwd?: string;
  readonly env?: NodeJS.ProcessEnv;
}): Promise<ResultatCible & { readonly stdout: string; readonly stderr: string }>;
