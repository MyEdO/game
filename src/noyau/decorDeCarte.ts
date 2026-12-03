/**
 * LE DÉCOR DE LA CARTE SUR SON PLAN (MyEdO/game#5630, plan de l'épique #5625 § Projection unique) : le décor d'une carte
 * (`WorldMap.decor`) composé une fois au noyau, que chaque hôte dessine tel quel. Chaque pose, posée ou semée, à sa
 * position en fractions du plan, au symbole d'une variante de son motif (`DESSINS_DES_MOTIFS`), à son échelle et en
 * miroir ou non ; le sol de la carte (`STYLE_DU_SOL`), le fond de chaque zone semée, chaque aplat et chaque tracé, en
 * fragment SVG au cadre de la carte (`CADRE`), aux attributs de son motif (`SEMIS_DES_MOTIFS`, `STYLES_DES_MOTIFS`).
 * MyEdO/game#5696. PUR.
 */
import type { IdDeMotifDe } from '../data/schemas/motifs';
import { SEMIS_DES_MOTIFS, STYLE_DU_SOL, STYLES_DES_MOTIFS, VARIANTES_PAR_MOTIF, estDeNature } from '../data/schemas/motifs';
import type { DecorDeCarte, PoseDeCarte, ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { n } from '../data/schemas/paysages/formes';
import { hash32, seedStream } from '../lib/hash';
import { memoByRef } from './monde/sceneMemo';
import { CADRE, RAYON_DU_LIEU, auCadre, type WorldMap } from './worldMap';

/** Une pose du décor sur le plan : sa position dans le cadre (0..1 sur chaque axe), son symbole (clé `<motif>/<n>` de
 *  `DESSINS_DES_MOTIFS`), son échelle (en largeurs de symbole, `LARGEUR_DU_SYMBOLE`) et si elle se dessine en miroir. */
export interface PoseDuPlan { x: number; y: number; symbole: string; echelle: number; miroir: boolean }

/** Le décor d'une carte sur son plan : son sol, les fonds de ses zones semées, ses aplats puis ses tracés en fragments SVG au cadre de la carte (`CADRE`), sous
 *  ses poses, rangées du haut vers le bas du plan. */
export interface DecorDuPlan { fragments: string[]; poses: PoseDuPlan[] }

/** Le décor sur le plan d'un plan qui n'est pas une carte (le plan des lieux d'une scène, la frise d'un voyage) : ni
 *  sol, ni fragment, ni pose. */
export const DECOR_DU_PLAN_VIDE: DecorDuPlan = { fragments: [], poses: [] };

/** La densité d'un semis sans la sienne (`Zone.densite`), en poses par carré de `COTE_DE_LA_DENSITE` unités du cadre. */
const DENSITE_DU_SEMIS = 10;
const COTE_DE_LA_DENSITE = 10;
/** La largeur d'un tracé sans la sienne (`Trace.largeur`), en unités du cadre. */
export const LARGEUR_DU_TRACE = 0.5;
/** L'échelle d'une pose semée, en tailles de son motif (`SEMIS_DES_MOTIFS`) : de `ECHELLE_MIN` à
 *  `ECHELLE_MIN + ECHELLE_ETENDUE`. */
const ECHELLE_MIN = 0.85;
const ECHELLE_ETENDUE = 0.3;

/** Le symbole du motif `motif` à la variante que l'entier `tirage` désigne. PUR. */
export function symboleDuMotif(motif: IdDeMotifDe<'seme' | 'symbole'>, tirage: number): string {
  return `${motif}/${1 + (tirage % VARIANTES_PAR_MOTIF[motif])}`;
}

type Point = { x: number; y: number };

/** `p` est-il dans le polygone `sommets` (parité des croisements d'une demi-droite horizontale) ? */
export function dansLeContour(p: Point, sommets: readonly Point[]): boolean {
  let dedans = false;
  for (let i = 0, j = sommets.length - 1; i < sommets.length; j = i++) {
    const [a, b] = [sommets[i], sommets[j]];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dedans = !dedans;
  }
  return dedans;
}

/** Une zone du décor d'un motif semé. */
export type ZoneSemee = ZoneDeCarte & { motif: IdDeMotifDe<'seme'> };

/** Les poses que la zone semée `zone` sème dans son contour : une grille au pas de sa densité, chaque point décalé
 *  dans sa case par le flux de sa `graine` (`seedStream`) et gardé dans le contour ; puis, par pose gardée, trois
 *  tirages d'un second flux de la graine pour sa variante, son échelle (en tailles du motif, `SEMIS_DES_MOTIFS`) et son
 *  miroir. Le motif n'entre dans aucun flux : changer de motif garde la position, le miroir et le rang de la variante de
 *  chaque pose. Mémoïsé par zone (`memoByRef`). PUR. */
export const semerLaZone = memoByRef((zone: ZoneSemee): readonly PoseDuPlan[] => {
  const sommets = zone.contour.map(auCadre);
  const pas = COTE_DE_LA_DENSITE / Math.sqrt(zone.densite ?? DENSITE_DU_SEMIS);
  const xs = sommets.map((s) => s.x);
  const ys = sommets.map((s) => s.y);
  const position = seedStream(zone.graine);
  const apparence = seedStream(hash32(zone.graine, 'apparence'));
  const { taille } = SEMIS_DES_MOTIFS[zone.motif];
  const poses: PoseDuPlan[] = [];
  for (let j = Math.floor(Math.min(...ys) / pas); j * pas <= Math.max(...ys); j++) {
    for (let i = Math.floor(Math.min(...xs) / pas); i * pas <= Math.max(...xs); i++) {
      const p = { x: (i + position()) * pas, y: (j + position()) * pas };
      if (!dansLeContour(p, sommets)) continue;
      const [variante, echelle, miroir] = [apparence(), apparence(), apparence()];
      poses.push({
        x: p.x / CADRE.w, y: p.y / CADRE.h, symbole: symboleDuMotif(zone.motif, Math.floor(variante * 0x100000000)),
        echelle: (ECHELLE_MIN + echelle * ECHELLE_ETENDUE) * taille, miroir: miroir < 0.5,
      });
    }
  }
  return poses;
});

/** La pose `pose` sur le plan, à la variante que son id tire (`hash32`), à l'échelle 1, sans miroir. PUR. */
const poseDuPlan = (pose: PoseDeCarte): PoseDuPlan => {
  const { x, y } = auCadre(pose.pos);
  return { x: x / CADRE.w, y: y / CADRE.h, symbole: symboleDuMotif(pose.motif, hash32(pose.id)), echelle: 1, miroir: false };
};

const milieu = (a: Point, b: Point) => `${n((a.x + b.x) / 2)} ${n((a.y + b.y) / 2)}`;
const pt = (a: Point) => `${n(a.x)} ${n(a.y)}`;

/** Le chemin SVG lissé par les `points` du plan, au cadre de la carte : chaque sommet en point de contrôle d'une
 *  quadratique entre les milieux de ses côtés ; `ferme`, un contour, sinon un tracé de son premier à son dernier
 *  point. */
function cheminLisse(points: readonly Point[], ferme: boolean): string {
  const p = points.map(auCadre);
  if (ferme) return `M${milieu(p[p.length - 1], p[0])}${p.map((s, i) => `Q${pt(s)} ${milieu(s, p[(i + 1) % p.length])}`).join('')}Z`;
  return `M${pt(p[0])}${p.slice(1, -1).map((s, i) => `Q${pt(s)} ${milieu(s, p[i + 2])}`).join('')}L${pt(p[p.length - 1])}`;
}

/** La zone `zone` est-elle d'un motif de la nature `nature` (`estDeNature`) ? */
const deNature = <N extends 'seme' | 'aplat'>(nature: N) => (zone: ZoneDeCarte): zone is ZoneDeCarte & { motif: IdDeMotifDe<N> } => estDeNature(zone.motif, nature);

/** Le sol d'une carte : le cadre entier (`CADRE`) aux attributs du sol (`STYLE_DU_SOL`). */
const SOL = `<rect x="0" y="0" width="${CADRE.w}" height="${CADRE.h}" ${STYLE_DU_SOL}/>`;

/** Le décor de la carte `carte` sur son plan (`DecorDuPlan`) : son sol, le fond de ses zones semées, les aplats de ses
 *  zones, ses tracés, ses poses et celles que ses zones sèment (`semerLaZone`) ; sans décor, son sol seul. PUR. */
export function decorDuPlan(carte: Pick<WorldMap, 'decor'>): DecorDuPlan {
  const decor = carte.decor;
  if (!decor) return { fragments: [SOL], poses: [] };
  const semees = decor.zones.filter(deNature('seme'));
  return {
    fragments: [
      SOL,
      ...semees.map((z) => `<path d="${cheminLisse(z.contour, true)}" ${SEMIS_DES_MOTIFS[z.motif].fond}/>`),
      ...decor.zones.filter(deNature('aplat')).map((z) => `<path d="${cheminLisse(z.contour, true)}" ${STYLES_DES_MOTIFS[z.motif]}/>`),
      ...decor.traces.map((t) => `<path d="${cheminLisse(t.points, false)}" ${STYLES_DES_MOTIFS[t.motif]} stroke-width="${n(t.largeur ?? LARGEUR_DU_TRACE)}"/>`),
    ],
    poses: [...decor.poses.map(poseDuPlan), ...semees.flatMap(semerLaZone)].sort((a, b) => a.y - b.y || a.x - b.x),
  };
}

/** Le trait qui surligne l'élément du décor sélectionné, au ton de la sélection de la carte (`--or-eclat`,
 *  `hotes/pions/pions.css` `.lieu.ici`), en unités du cadre. */
const STYLE_DU_SURLIGNE = 'fill="none" stroke="var(--or-eclat)" stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round"';

/** Le cercle de rayon `r` autour du point `c` du cadre, en chemin SVG de deux demi-arcs. */
const cercle = (c: Point, r: number) => `M${n(c.x - r)} ${n(c.y)}A${n(r)} ${n(r)} 0 1 0 ${n(c.x + r)} ${n(c.y)}A${n(r)} ${n(r)} 0 1 0 ${n(c.x - r)} ${n(c.y)}Z`;

/** Le chemin qui cerne un élément de chaque collection du décor, au cadre : une pose, le cercle où le pointeur la
 *  touche (`RAYON_DU_LIEU`) ; une zone, son contour lissé ; un tracé, son trait lissé (`cheminLisse`). */
const CERNES: { readonly [C in keyof DecorDeCarte]: (e: DecorDeCarte[C][number]) => string } = {
  poses: (p) => cercle(auCadre(p.pos), RAYON_DU_LIEU),
  zones: (z) => cheminLisse(z.contour, true),
  traces: (t) => cheminLisse(t.points, false),
};

/** Le fragment SVG `<path>` qui surligne l'élément `id` de la collection `collection` du décor de la carte `carte`,
 *  au cadre de la carte (`CADRE`) ; `undefined` sans cet élément. PUR. */
export function surligneDuDecor<C extends keyof DecorDeCarte>(carte: Pick<WorldMap, 'decor'>, collection: C, id: string): string | undefined {
  const element = (carte.decor?.[collection] as readonly DecorDeCarte[C][number][] | undefined)?.find((e) => e.id === id);
  return element && `<path d="${CERNES[collection](element)}" ${STYLE_DU_SURLIGNE}/>`;
}
