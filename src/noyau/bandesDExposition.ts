/**
 * Les GENRES DE BANDE d'EXPOSITION (#3058) : une feuille sans import, lue au chargement par les tables de
 * `restFlow.ts` comme par `nightBands.ts`.
 */

/** Les `kind` de BANDE d'EXPOSITION, une par route (nuit de camp et effet de scène, mer, Étape de voyage), un seul
 *  applier : le rang d'un échec se lit des effets d'Exposition persistés du héros, quelle que soit la route.
 *  LDB 18 l.326-334 ; EDOC 08 l.90 */
export const EXPOSURE_BAND_KINDS = ['exposition-nocturne', 'merExposition', 'etapeExposition'] as const;
