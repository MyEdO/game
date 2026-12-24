/** Borne du vieil espace V8 d'un worker de la suite, en Mo — paramètre de BANC documenté dans
 *  `partition.mjs`. */
export const TAS_WORKER_MO: number;
/** Délai d'un test Vitest, en ms — paramètre de BANC documenté dans `partition.mjs`. */
export const DELAI_DE_TEST_MS: number;
export const VARIABLE_PARTIE: 'WFRP_TEST_PARTIE';
/** Environnement d'un fichier de test — documenté dans `partition.mjs`. */
export function environnementDe(code: string, defaut?: string): string;
/** Groupement stable par environnement — documenté dans `partition.mjs` (#3412). */
export function grouperParEnvironnement<T>(elements: readonly T[], environnementDe: (element: T) => string): T[];
/** Ordre de départ des fichiers de la suite — documenté dans `partition.mjs`. */
export function lourdsDAbord<T>(fichiers: readonly T[], cheminDe: (fichier: T) => string, tete?: Readonly<Record<string, number>>): T[];
