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

/** Le libellé de chaque motif du registre, par id : les valeurs du nœud `idDeMotifSchema` (`schemas/grammaire/valeurs.ts`). */
export const LIBELLES_DES_MOTIFS = Object.fromEntries(FAMILLES_DE_MOTIFS.flat().map((m) => [m.id, m.label])) as Readonly<Record<IdDeMotif, string>>;

/** Le nombre de variantes de chaque motif du registre, par id (`MotifDeCarte.variantes`). */
export const VARIANTES_PAR_MOTIF = Object.fromEntries(FAMILLES_DE_MOTIFS.flat().map((m) => [m.id, m.variantes.length])) as Readonly<Record<IdDeMotif, number>>;
