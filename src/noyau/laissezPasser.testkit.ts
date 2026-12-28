import type { LaissezPasser } from '../engine/actesReconnus';

/** Le laissez-passer d'un coup ou d'un port que le test joue sans la porte d'infraction. */
// eslint-disable-next-line murs/marques -- #7680 : l'unique cast des harnais — un test joue le coup sans sa porte.
export const PASSE = 'franchie' as LaissezPasser;
