import type { Finding } from './commentPoison.mjs';

/** JSDoc suivie, après des blancs seulement, d'une autre JSDoc, hors bloc d'en-tête du fichier. */
export function scanJsdocOrphelines(relPath: string, contenu: string): Finding[];
/** Fichier de code suivi d'un numéro de ligne, cité dans un commentaire. */
export function scanRenvoisDeLigne(relPath: string, contenu: string): Finding[];
