/** Borne du vieil espace V8 d'un worker de la suite, en Mo — paramètre de BANC documenté dans
 *  `partition.mjs`. */
export const TAS_WORKER_MO: number;
/** Tas, en Mo, à partir duquel un worker de la suite cède la place à un neuf — paramètre de BANC documenté dans
 *  `partition.mjs`. */
export const TAS_DE_RENOUVELLEMENT_MO: number;
/** Moitié du jeune espace V8 d'un worker de la suite, en Mo — paramètre de BANC documenté dans `partition.mjs`. */
export const JEUNE_ESPACE_MO: number;
/** Délai d'un test Vitest, en ms — paramètre de BANC documenté dans `partition.mjs`. */
export const DELAI_DE_TEST_MS: number;
export const VARIABLE_PARTIE: 'WFRP_TEST_PARTIE';
/** Le dossier que les workers d'un lancement se partagent (`VARIABLE_PARTAGE`) ; absent hors du lanceur de la suite. */
export function dossierDuPartage(): string | undefined;
/** Environnement d'un fichier de test — documenté dans `partition.mjs`. */
export function environnementDe(code: string, defaut?: string): string;
/** Groupement stable par environnement — documenté dans `partition.mjs` (#3412). */
export function grouperParEnvironnement<T>(elements: readonly T[], environnementDe: (element: T) => string): T[];
/** Les fichiers de la tête de la suite d'abord, du plus long au plus court — documenté dans `partition.mjs` (#5041). */
export function lourdsDAbord<T>(elements: readonly T[], cheminDe: (element: T) => string, tete?: Readonly<Record<string, number>>): T[];
