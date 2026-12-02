import { FAMILLES_DE_MOTIFS } from './_registry.generated';
import type { IdDeMotifGenere } from '../motifs.generated';

export type { MotifDeCarte } from './types';

/** L'id d'un motif de carte : union générée depuis les defs (`npm run gen`). */
export type IdDeMotif = IdDeMotifGenere;

/** Le cadre du dessin d'une variante de motif (`MotifDeCarte.variantes`). */
export const CADRE_DES_MOTIFS = { largeur: 100, hauteur: 100 };

/** Les dessins figés : `<id>/<n>` (n compté de 1) → contenu du cadre, table dérivée du registre. */
export const DESSINS_DES_MOTIFS: Record<string, string> = Object.fromEntries(
  FAMILLES_DE_MOTIFS.flat().flatMap((m) => m.variantes.map((svg, i) => [`${m.id}/${i + 1}`, svg])),
);
