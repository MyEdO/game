/**
 * LE DÉCOR DE LA CARTE SUR SON PLAN (MyEdO/game#5630, plan de l'épique #5625 § Projection unique) : le décor d'une carte
 * (`WorldMap.decor`) composé une fois au noyau, que chaque hôte dessine tel quel. Chaque pose, posée ou semée, à sa
 * position en fractions du plan, au symbole d'une variante de son motif (`DESSINS_DES_MOTIFS`), à son échelle et en
 * miroir ou non ; le sol de la carte (`STYLE_DU_SOL`), le fond de chaque zone semée, chaque aplat et chaque tracé, en
 * fragment SVG au cadre de la carte (`CADRE`), aux attributs de son motif (`SEMIS_DES_MOTIFS`, `STYLES_DES_MOTIFS`) ;
 * et la zone de chaque région (`WorldMap.regions`) aux couleurs de son tenant. Les fragments se peignent du premier au
 * dernier : le sol, les fonds des zones semées, les aplats, les zones des régions, les tracés ; les poses par-dessus.
 * MyEdO/game#5696, MyEdO/game#5490 (plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8). PUR.
 */
import type { IdDeMotifDe } from '../data/schemas/motifs';
import { SEMIS_DES_MOTIFS, STYLE_DU_SOL, STYLES_DES_MOTIFS, VARIANTES_PAR_MOTIF, estDeNature } from '../data/schemas/motifs';
import type { DecorDeCarte, PoseDeCarte, ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { n } from '../data/schemas/paysages/formes';
import { cerne } from '../data/schemas/motifs/formes';
import { hash32, seedStream } from '../lib/hash';
import { memoByRef } from './monde/sceneMemo';
import { CADRE, RAYON_DU_LIEU, auCadre, dansLaRegion, distancesDepuis, lignee, type MapPlace, type Region, type WorldMap } from './worldMap';

/** Une pose du décor sur le plan : sa position dans le cadre (0..1 sur chaque axe), son symbole (clé `<motif>/<n>` de
 *  `DESSINS_DES_MOTIFS`), son échelle (en largeurs de symbole, `LARGEUR_DU_SYMBOLE`) et si elle se dessine en miroir. */
export interface PoseDuPlan { x: number; y: number; symbole: string; echelle: number; miroir: boolean }

/** Le décor d'une carte sur son plan : son sol, les fonds de ses zones semées, ses aplats, les zones de ses régions puis
 *  ses tracés en fragments SVG au cadre de la carte (`CADRE`), sous ses poses, rangées du haut vers le bas du plan. */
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

/** Où le segment `a`–`b` croise le segment `c`–`d` : la fraction de `a` vers `b`, `undefined` sans croisement. */
function croisement(a: Point, b: Point, c: Point, d: Point): number | undefined {
  if (Math.max(c.x, d.x) < Math.min(a.x, b.x) || Math.min(c.x, d.x) > Math.max(a.x, b.x) || Math.max(c.y, d.y) < Math.min(a.y, b.y) || Math.min(c.y, d.y) > Math.max(a.y, b.y)) return undefined;
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (det === 0) return undefined;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined;
}

/** Où le segment `a`–`b` croise le cercle de centre `c` et de rayon `r` : les fractions de `a` vers `b`. */
function croisementsDuCercle(a: Point, b: Point, c: Point, r: number): number[] {
  const [dx, dy, fx, fy] = [b.x - a.x, b.y - a.y, a.x - c.x, a.y - c.y];
  const [A, B, C] = [dx * dx + dy * dy, 2 * (fx * dx + fy * dy), fx * fx + fy * fy - r * r];
  const D = B * B - 4 * A * C;
  if (A === 0 || D < 0) return [];
  return [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)].filter((t) => t > 0 && t < 1);
}

/** Le pas, en unités du cadre (`CADRE`), de la grille de la mer d'un décor (`merDuDecor`) et de la recherche d'une
 *  sortie de mer le long du bord du plan. MyEdO/game#7300 */
export const PAS_DE_LA_MER = 1;

/** Le nœud du départ d'un tracé dans la mer (`traceDansLaMer`), parmi les cellules de la grille (`i,j`). */
const DEPART = 'depart';

/** Les huit pas d'une cellule de la grille de la mer à ses voisines. */
const VOISINAGE = [-1, 0, 1].flatMap((di) => [-1, 0, 1].flatMap((dj) => (di || dj ? [{ di, dj }] : [])));

/** La mer d'un décor au cadre de la carte (`CADRE`) : les contours de toutes ses zones (`contours`), où `dans` peut
 *  changer ; `dans`, un point est-il dans une zone `eau/mer` et dans aucune zone d'un autre motif ; ses cellules, les
 *  points de la grille au pas `PAS_DE_LA_MER` qui y sont, par leur clé `i,j` ; et les caches de ses tracés : la jambe de
 *  chaque bout, le Dijkstra de chaque départ et chaque tracé. MyEdO/game#7300 */
export interface MerDuDecor {
  contours: readonly (readonly Point[])[];
  dans: (p: Point) => boolean;
  cellules: ReadonlyMap<string, Point>;
  jambes: Map<string, string[]>;
  chemins: Map<string, ReturnType<typeof distancesDepuis<string, string>>>;
  traces: Map<string, readonly Point[]>;
}

/** La mer du décor `decor` (`MerDuDecor`). Mémoïsée par décor (`memoByRef`). PUR. MyEdO/game#7300 */
export const merDuDecor = memoByRef((decor: DecorDeCarte): MerDuDecor => {
  const auCadreDe = (z: ZoneDeCarte) => z.contour.map(auCadre);
  const mers = decor.zones.filter((z) => z.motif === 'eau/mer').map(auCadreDe);
  const autres = decor.zones.filter((z) => z.motif !== 'eau/mer').map(auCadreDe);
  const dans = (p: Point) => mers.some((m) => dansLeContour(p, m)) && !autres.some((z) => dansLeContour(p, z));
  const cellules = new Map<string, Point>();
  for (let i = 0; i * PAS_DE_LA_MER <= CADRE.w; i++) {
    for (let j = 0; j * PAS_DE_LA_MER <= CADRE.h; j++) {
      const p = { x: i * PAS_DE_LA_MER, y: j * PAS_DE_LA_MER };
      if (dans(p)) cellules.set(`${i},${j}`, p);
    }
  }
  return { contours: [...mers, ...autres], dans, cellules, jambes: new Map(), chemins: new Map(), traces: new Map() };
});

/** La longueur, en unités du cadre, de ce que le segment `a`–`b` du cadre passe hors de la mer `mer` (`MerDuDecor.dans`)
 *  hors du rayon d'un lieu (`RAYON_DU_LIEU`) autour de chacun des `bouts`. PUR. MyEdO/game#7300 */
export function longueurHorsDeLaMer(a: Point, b: Point, mer: Pick<MerDuDecor, 'contours' | 'dans'>, bouts: readonly Point[]): number {
  const longueur = Math.hypot(b.x - a.x, b.y - a.y);
  if (longueur === 0) return 0;
  const coupes = [0, 1, ...bouts.flatMap((c) => croisementsDuCercle(a, b, c, RAYON_DU_LIEU))];
  for (const c of mer.contours) {
    for (let i = 0; i < c.length; i++) {
      const t = croisement(a, b, c[i], c[(i + 1) % c.length]);
      if (t !== undefined) coupes.push(t);
    }
  }
  coupes.sort((x, y) => x - y);
  return coupes.slice(1).reduce((somme, t, i) => {
    const m = (coupes[i] + t) / 2;
    const p = { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m };
    const exclu = bouts.some((c) => Math.hypot(p.x - c.x, p.y - c.y) < RAYON_DU_LIEU);
    return exclu || mer.dans(p) ? somme : somme + (t - coupes[i]) * longueur;
  }, 0);
}

/** La portée, en unités du cadre, de la jambe d'un bout (`jambe`) : le rayon de son symbole (`RAYON_DU_LIEU`), où il
 *  touche la mer, plus la diagonale d'une cellule de la grille (`PAS_DE_LA_MER`). MyEdO/game#7300 */
const PORTEE_DE_LA_JAMBE = RAYON_DU_LIEU + Math.SQRT2 * PAS_DE_LA_MER;

/** La jambe du bout `p` dans la mer `mer` : les clés des cellules à sa portée (`PORTEE_DE_LA_JAMBE`) que le segment
 *  depuis `p` joint sans sortir de la mer hors du rayon de `p` (`longueurHorsDeLaMer`). Mémoïsée par bout dans
 *  `mer.jambes`. MyEdO/game#7300 */
function jambe(mer: MerDuDecor, p: Point): string[] {
  const cle = `${p.x},${p.y}`;
  const deja = mer.jambes.get(cle);
  if (deja) return deja;
  const jointes: string[] = [];
  const rang = (v: number) => v / PAS_DE_LA_MER;
  for (let i = Math.ceil(rang(p.x - PORTEE_DE_LA_JAMBE)); i <= rang(p.x + PORTEE_DE_LA_JAMBE); i++) {
    for (let j = Math.ceil(rang(p.y - PORTEE_DE_LA_JAMBE)); j <= rang(p.y + PORTEE_DE_LA_JAMBE); j++) {
      const c = mer.cellules.get(`${i},${j}`);
      if (c && Math.hypot(c.x - p.x, c.y - p.y) <= PORTEE_DE_LA_JAMBE && longueurHorsDeLaMer(p, c, mer, [p]) === 0) jointes.push(`${i},${j}`);
    }
  }
  mer.jambes.set(cle, jointes);
  return jointes;
}

/** Le Dijkstra (`distancesDepuis`) depuis le bout `a` dans la mer `mer` : de `a` à chaque cellule de sa jambe (`jambe`),
 *  puis de chaque cellule à ses huit voisines de la grille, chacun à sa longueur. Mémoïsé par départ dans `mer.chemins`. */
function parcoursDansLaMer(mer: MerDuDecor, a: Point) {
  const cle = `${a.x},${a.y}`;
  const deja = mer.chemins.get(cle);
  if (deja) return deja;
  const chemins = distancesDepuis<string, string>(DEPART, (n) => {
    if (n === DEPART) return jambe(mer, a).map((k) => ({ noeud: k, cout: Math.hypot(mer.cellules.get(k)!.x - a.x, mer.cellules.get(k)!.y - a.y), arc: n }));
    const [i, j] = n.split(',').map(Number);
    return VOISINAGE.flatMap(({ di, dj }) => {
      const k = `${i + di},${j + dj}`;
      return mer.cellules.has(k) ? [{ noeud: k, cout: PAS_DE_LA_MER * Math.hypot(di, dj), arc: n }] : [];
    });
  });
  mer.chemins.set(cle, chemins);
  return chemins;
}

/** Le tracé de la route de mer du bout `a` au bout `b` dans la mer du décor `decor`, en points du cadre de `a` à `b` : le
 *  plus court chemin de `a` à la jambe de `b` par la grille (`parcoursDansLaMer`), puis tendu, chaque sommet joint au plus
 *  lointain qu'il atteint sans sortir de la mer hors du rayon des deux bouts (`longueurHorsDeLaMer`) ; `[a, b]` sans
 *  chemin. Mémoïsé par décor et par bouts. PUR. MyEdO/game#7300 */
export function traceDansLaMer(decor: DecorDeCarte, a: Point, b: Point): readonly Point[] {
  const mer = merDuDecor(decor);
  const cle = `${a.x},${a.y}>${b.x},${b.y}`;
  const deja = mer.traces.get(cle);
  if (deja) return deja;
  const { distance, precedent } = parcoursDansLaMer(mer, a);
  const arrivee = jambe(mer, b)
    .filter((k) => distance.has(k))
    .map((k) => ({ k, d: distance.get(k)! + Math.hypot(b.x - mer.cellules.get(k)!.x, b.y - mer.cellules.get(k)!.y) }))
    .sort((x, y) => x.d - y.d || (x.k < y.k ? -1 : 1))[0];
  const brut = [a];
  if (arrivee) {
    const cellules: Point[] = [];
    for (let k = arrivee.k; k !== DEPART; k = precedent.get(k)!) cellules.unshift(mer.cellules.get(k)!);
    brut.push(...cellules);
  }
  brut.push(b);
  const trace = [a];
  for (let i = 0; i < brut.length - 1;) {
    let j = brut.length - 1;
    while (j > i + 1 && longueurHorsDeLaMer(brut[i], brut[j], mer, [a, b]) > 0) j--;
    trace.push(brut[j]);
    i = j;
  }
  mer.traces.set(cle, trace);
  return trace;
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

/** Le cercle de rayon `r` autour du point `c` du cadre, en chemin SVG de deux demi-arcs. */
const cercle = (c: Point, r: number) => `M${n(c.x - r)} ${n(c.y)}A${n(r)} ${n(r)} 0 1 0 ${n(c.x + r)} ${n(c.y)}A${n(r)} ${n(r)} 0 1 0 ${n(c.x - r)} ${n(c.y)}Z`;

/** L'enveloppe convexe des points `points` (chaîne monotone), ses sommets dans le sens des angles croissants du cadre,
 *  sans sommet aligné ni doublon : un seul sommet pour des points confondus. */
function enveloppeConvexe(points: readonly Point[]): Point[] {
  const tries = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const croix = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const demi = (suite: readonly Point[]) => suite.reduce<Point[]>((h, p) => {
    while (h.length >= 2 && croix(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
    return [...h, p];
  }, []);
  const bas = demi(tries);
  const haut = demi([...tries].reverse());
  const tour = [...bas.slice(0, -1), ...haut.slice(0, -1)];
  return tour.length ? tour : tries.slice(0, 1);
}

/** Le chemin SVG de l'enveloppe convexe des points `points` du cadre élargie du rayon `r` : chaque côté poussé de `r`
 *  vers l'extérieur, raccordé au suivant par un arc de rayon `r` autour de leur sommet ; un disque pour un seul point,
 *  une gélule pour deux. */
function enveloppeElargie(points: readonly Point[], r: number): string {
  const tour = enveloppeConvexe(points);
  if (tour.length === 1) return cercle(tour[0], r);
  const normale = (a: Point, b: Point) => {
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    return { x: (r * (b.y - a.y)) / l, y: (r * (a.x - b.x)) / l };
  };
  const cotes = tour.map((a, i) => {
    const b = tour[(i + 1) % tour.length];
    const d = normale(a, b);
    return { de: { x: a.x + d.x, y: a.y + d.y }, a: { x: b.x + d.x, y: b.y + d.y } };
  });
  return `M${pt(cotes[0].de)}${cotes.map((c, i) => `L${pt(c.a)}A${n(r)} ${n(r)} 0 0 1 ${pt(cotes[(i + 1) % cotes.length].de)}`).join('')}Z`;
}

/** L'épaisseur du trait de la zone d'une région, en unités du cadre. */
const TRAIT_DE_LA_REGION = 0.3;
/** L'opacité du remplissage de la zone d'une région à la couleur de son tenant. */
const OPACITE_DE_LA_REGION = 0.2;
/** La zone d'une région sans couleur de tenant : son trait seul, au ton de l'encre de la carte (`cerne`). */
const STYLE_DE_LA_REGION_NEUTRE = `fill="none" ${cerne(TRAIT_DE_LA_REGION)}`;
/** La zone d'une région tenue par une faction de couleur `couleur` : remplie de sa couleur, translucide, et cernée d'elle. */
const styleDeLaRegion = (couleur: string) =>
  `fill="${couleur}" fill-opacity="${n(OPACITE_DE_LA_REGION)}" stroke="${couleur}" stroke-width="${n(TRAIT_DE_LA_REGION)}" stroke-linejoin="round"`;

/** Le tracé, au cadre, de la zone de la région `region` de la carte `carte` : son contour (`Region.contour`) lissé
 *  (`cheminLisse`), sinon l'enveloppe convexe des nœuds du cadre (`places` : lieux et symboles de ville, `noeudsDuCadre`)
 *  qu'elle contient avec ses sous-régions élargie du rayon d'un lieu (`RAYON_DU_LIEU`) ; aucun sans contour ni nœud. */
function zoneDeLaRegion(carte: Pick<WorldMap, 'regions'> & { places: readonly Pick<MapPlace, 'pos' | 'region'>[] }, region: Region): string | undefined {
  if (region.contour) return cheminLisse(region.contour, true);
  const regionNommee = (id: string | undefined) => carte.regions?.find((r) => r.id === id);
  const lieux = (carte.places ?? []).filter((p) => dansLaRegion(carte, region.id, regionNommee(p.region?.id)));
  return lieux.length ? enveloppeElargie(lieux.map((p) => auCadre(p.pos)), RAYON_DU_LIEU) : undefined;
}

/** Les zones des régions de la carte `carte` (`zoneDeLaRegion`), en fragments SVG au cadre, chaque région parente
 *  avant ses sous-régions ; une région sans zone ne se dessine pas. À la couleur de la faction qui la tient au catalogue
 *  `cat` (`Faction.couleur`), sinon d'un trait seul à l'encre. */
function zonesDesRegions(carte: Pick<WorldMap, 'regions'> & { places: readonly Pick<MapPlace, 'pos' | 'region'>[] }, cat: Catalogue): string[] {
  return (carte.regions ?? [])
    .map((region) => ({ region, rang: lignee(carte, region).length }))
    .sort((a, b) => a.rang - b.rang)
    .flatMap(({ region }) => {
      const d = zoneDeLaRegion(carte, region);
      if (!d) return [];
      const couleur = entreeDe('factions', region.tenant?.faction.id, cat)?.couleur;
      return [`<path d="${d}" ${couleur ? styleDeLaRegion(couleur) : STYLE_DE_LA_REGION_NEUTRE}/>`];
    });
}

/** Le décor de la carte `carte` sur son plan (`DecorDuPlan`) : son sol, le fond de ses zones semées, les aplats de ses
 *  zones, les zones de ses régions aux couleurs de leurs tenants au catalogue `cat` (`zonesDesRegions`), ses tracés, ses
 *  poses et celles que ses zones sèment (`semerLaZone`) ; sans décor, son sol et les zones de ses régions. PUR. */
export function decorDuPlan(carte: Pick<WorldMap, 'decor' | 'regions'> & { places: readonly Pick<MapPlace, 'pos' | 'region'>[] }, cat: Catalogue): DecorDuPlan {
  const decor = carte.decor;
  const regions = zonesDesRegions(carte, cat);
  if (!decor) return { fragments: [SOL, ...regions], poses: [] };
  const semees = decor.zones.filter(deNature('seme'));
  return {
    fragments: [
      SOL,
      ...semees.map((z) => `<path d="${cheminLisse(z.contour, true)}" ${SEMIS_DES_MOTIFS[z.motif].fond}/>`),
      ...decor.zones.filter(deNature('aplat')).map((z) => `<path d="${cheminLisse(z.contour, true)}" ${STYLES_DES_MOTIFS[z.motif]}/>`),
      ...regions,
      ...decor.traces.map((t) => `<path d="${cheminLisse(t.points, false)}" ${STYLES_DES_MOTIFS[t.motif]} stroke-width="${n(t.largeur ?? LARGEUR_DU_TRACE)}"/>`),
    ],
    poses: [...decor.poses.map(poseDuPlan), ...semees.flatMap(semerLaZone)].sort((a, b) => a.y - b.y || a.x - b.x),
  };
}

/** Le trait qui surligne l'élément du décor sélectionné, au ton de la sélection de la carte (`--or-eclat`,
 *  `hotes/pions/pions.css` `.lieu.ici`), en unités du cadre. */
const STYLE_DU_SURLIGNE = 'fill="none" stroke="var(--or-eclat)" stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round"';

/** Le chemin qui cerne un élément de chaque collection du décor, au cadre : une pose, le cercle où le pointeur la
 *  touche (`RAYON_DU_LIEU`) ; une zone, son contour lissé ; un tracé, son trait lissé (`cheminLisse`). */
const CERNES: { readonly [C in keyof DecorDeCarte]: (e: DecorDeCarte[C][number]) => string } = {
  poses: (p) => cercle(auCadre(p.pos), RAYON_DU_LIEU),
  zones: (z) => cheminLisse(z.contour, true),
  traces: (t) => cheminLisse(t.points, false),
};

/** Le fragment SVG `<path>` qui surligne l'élément `element` d'une carte, à son chemin `chemin` dans la carte, au cadre
 *  de la carte (`CADRE`) : celui de sa collection de décor, la clé qui précède son rang, quel que soit le décor qui le
 *  porte (`CERNES`) ; `undefined` hors d'une collection de décor. PUR. MyEdO/game#4277 */
export function surligneDuDecor(chemin: readonly (string | number)[], element: unknown): string | undefined {
  const collection = chemin[chemin.length - 2];
  if (typeof collection !== 'string' || !Object.prototype.hasOwnProperty.call(CERNES, collection)) return undefined;
  const cerne = CERNES[collection as keyof DecorDeCarte] as (e: unknown) => string;
  return `<path d="${cerne(element)}" ${STYLE_DU_SURLIGNE}/>`;
}

/** Le surlignage de la zone de la région `id` de la carte `carte` (`zoneDeLaRegion`), au style du surlignage du décor ;
 *  rien sans elle ou sans zone. MyEdO/game#5490 */
export function surligneDeLaRegion(carte: Pick<WorldMap, 'regions' | 'places'>, id: string): string | undefined {
  const region = carte.regions?.find((r) => r.id === id);
  const d = region && zoneDeLaRegion(carte, region);
  return d && `<path d="${d}" ${STYLE_DU_SURLIGNE}/>`;
}
