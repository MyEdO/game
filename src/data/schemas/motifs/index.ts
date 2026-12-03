import { FAMILLES_DE_MOTIFS } from './_registry.generated';
import type { IdDeMotifGenere, IdsDeMotifParNature } from '../motifs.generated';
import type { MotifDeCarte, NatureDeMotif } from './types';

export type { MotifDeCarte } from './types';

/** L'id d'un motif de carte : union générée depuis les defs (`npm run gen`). */
export type IdDeMotif = IdDeMotifGenere;

/** L'id d'un motif de carte d'une des natures `N` : union générée depuis la `nature` des defs (`npm run gen`). */
export type IdDeMotifDe<N extends NatureDeMotif> = IdsDeMotifParNature[N];

/** Le cadre du dessin d'une variante de motif (`MotifDeCarte.variantes`). */
export const CADRE_DES_MOTIFS = { largeur: 100, hauteur: 100 };

const MOTIFS: readonly MotifDeCarte[] = FAMILLES_DE_MOTIFS.flat();

/** Les dessins figés : `<id>/<n>` (n compté de 1) → contenu du cadre, table dérivée des motifs à variantes du registre. */
export const DESSINS_DES_MOTIFS: Record<string, string> = Object.fromEntries(
  MOTIFS.flatMap((m) => ('variantes' in m ? m.variantes.map((svg, i) => [`${m.id}/${i + 1}`, svg]) : [])),
);

/** Le libellé de chaque motif du registre d'une des `natures`, par id : les valeurs d'un nœud d'id de motif
 *  (`schemas/grammaire/valeurs.ts`). */
export const libellesDesMotifs = <N extends NatureDeMotif>(...natures: N[]): Readonly<Record<IdDeMotifDe<N>, string>> =>
  Object.fromEntries(MOTIFS.filter((m) => (natures as NatureDeMotif[]).includes(m.nature)).map((m) => [m.id, m.label])) as Readonly<Record<IdDeMotifDe<N>, string>>;

/** La nature de chaque motif du registre, par id (`MotifDeCarte.nature`). */
export const NATURE_DES_MOTIFS = Object.fromEntries(MOTIFS.map((m) => [m.id, m.nature])) as { readonly [M in NatureDeMotif as IdDeMotifDe<M>]: M };

/** Le motif `motif` est-il d'une des natures `natures` (`NATURE_DES_MOTIFS`) ? */
export const estDeNature = <N extends NatureDeMotif>(motif: IdDeMotif, ...natures: N[]): motif is IdDeMotifDe<N> =>
  (natures as NatureDeMotif[]).includes(NATURE_DES_MOTIFS[motif]);

/** Le nombre de variantes de chaque motif semé ou symbole du registre, par id (`MotifDeCarte.variantes`). */
export const VARIANTES_PAR_MOTIF = Object.fromEntries(
  MOTIFS.flatMap((m) => ('variantes' in m ? [[m.id, m.variantes.length]] : [])),
) as Readonly<Record<IdDeMotifDe<'seme' | 'symbole'>, number>>;

/** La taille et le fond de chaque motif semé du registre, par id (`MotifDeCarte.taille`, `MotifDeCarte.fond`). */
export const SEMIS_DES_MOTIFS = Object.fromEntries(
  MOTIFS.flatMap((m) => (m.nature === 'seme' ? [[m.id, { taille: m.taille, fond: m.fond }]] : [])),
) as Readonly<Record<IdDeMotifDe<'seme'>, { readonly taille: number; readonly fond: string }>>;

/** Les attributs SVG du sol d'une carte, sous tout son décor, au cadre de la carte (`CADRE`). */
export const STYLE_DU_SOL = 'fill="var(--carte-terre)"';

/** Les attributs SVG de chaque motif d'aplat ou de tracé du registre, par id (`MotifDeCarte.style`). */
export const STYLES_DES_MOTIFS = Object.fromEntries(
  MOTIFS.flatMap((m) => ('style' in m ? [[m.id, m.style]] : [])),
) as Readonly<Record<IdDeMotifDe<'aplat' | 'trace'>, string>>;
