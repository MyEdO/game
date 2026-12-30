/** La racine du dépôt et le tri des relevés, pour les essais des structures. */
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Un ensemble de lignes en texte, trié — les diffs de vitest restent lisibles. */
export const lignes = (xs: string[]): string[] => [...xs].sort();
