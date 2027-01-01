/** Les pignons d'un toit et leur sommet. */
import { type SceneDesToits, type WallSide } from '../scene';
import { memoByRefDeps } from '../sceneMemo';
import { coursDe, effectiveArchitecture } from '../../sceneEdit/toitures';
import { massFootprintCells } from '../buildings';
import { pointDEcartNul } from '../../../geometry/contour';
import type { GP } from './types';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import {
  auFaite,
  type ChampDeCases,
  type ChampDeContour,
  ecartDEnveloppe,
  EPS,
  estDeCour,
  fieldHeightAt,
  resolveNappes,
  roofField,
  type RoofShapeSpec,
  vk,
  type VXY,
} from './toits';
import { coupeAuFaite, nappeDeCorps, nappesParCase } from './pansDuToit';

/** FERMETURE DE COMBLE (pignon) à une extrémité du faîtage — le volume que ni les rampants (qui
 *  s'arrêtent à l'égout) ni le mur d'étage (qui ne monte que jusqu'à sa hauteur de base) ne produisent,
 *  laissant VOIR À TRAVERS le comble. Géométrie PURE, déduite du MÊME champ de hauteur que `roofPans`
 *  (`riseAt`) — aucune donnée d'auteur nouvelle : base au sommet des murs (`eaveHeightM`), arête haute
 *  suivant la nappe sommet par sommet (triangle pour un `gable` de portée paire, polygone exact sinon,
 *  rampe pour un `shed`). `hip`/`flat` n'en ont aucune (`[]`). Un appentis de cour, sans bout de faîtage, ferme son
 *  ADOSSEMENT : chaque tronçon de son bord extérieur, du sommet des murs à la nappe.
 *
 *  L'étendue suit les cellules RÉELLES qui touchent cette extrémité (jamais la bbox) — un corps en L
 *  ferme à SA largeur. Et la JOINTURE se tranche CASE PAR CASE (`covered`), jamais sur un échantillon :
 *  une extrémité dont quelques cases sont déjà couvertes par une autre nappe ferme TOUT le reste, en
 *  autant de fermetures qu'elle compte de tronçons ouverts contigus.
 *
 *  Une case couverte par une autre nappe (`voisine` rend son champ) n'est pas un joint muet : quand la nappe y monte
 *  plus haut que sa voisine (une masse qui garde son profil en enveloppe, `ChampDeCases.propre`, ou le toit plus haut
 *  d'un bâtiment mitoyen), la MARCHE entre les deux se ferme par un pignon ÉMERGENT, limité à l'écart — de la nappe
 *  voisine à la sienne. */
export interface GableEnd {
  /** Polygone de fermeture (ordre monde : profil haut de gauche à droite, puis retour par la base). */
  poly: GP[];
  /** Arêtes de mur que la fermeture PROLONGE — une par case de son étendue : c'est là que se lit sa
   *  MATIÈRE (`closureAppearance`), jamais un id en dur. */
  edges: { x: number; y: number; side: 'N' | 'E' }[];
  /** Cases couvertes par la nappe, côté INTÉRIEUR de la fermeture (une par case d'étendue). */
  inside: { x: number; y: number }[];
  /** Cases juste au-delà, côté EXTÉRIEUR (hors de l'empreinte de cette masse). */
  outside: { x: number; y: number }[];
  /** Ferme la marche au-dessus d'une nappe voisine, qui la porte ; sinon un bout de comble, que seul un mur porte. */
  marche: boolean;
}

/** Retire les sommets consécutifs CONFONDUS (base et profil se rejoignent aux deux bouts d'un pignon
 *  triangulaire : sans ça le triangle porterait 5 points dont 2 doublons). */
function dedupeLoop(loop: GP[]): GP[] {
  const same = (a: GP, b: GP) => a.x === b.x && a.y === b.y && Math.abs(a.h - b.h) < EPS;
  const out: GP[] = [];
  for (const p of loop) if (!out.length || !same(out[out.length - 1], p)) out.push(p);
  while (out.length > 1 && same(out[0], out[out.length - 1])) out.pop();
  return out;
}

export function gableEnds(
  cells: ReadonlySet<string>,
  shape: RoofShapeSpec,
  covered?: (x: number, y: number) => boolean,
  field?: ChampDeCases,
  voisine?: (x: number, y: number) => ChampDeCases | undefined,
): GableEnd[] {
  if (shape.profile !== 'gable' && shape.profile !== 'shed') return [];
  const coords = [...cells].map((key) => key.split(',').map(Number) as [number, number]);
  if (!coords.length) return [];
  const fld = field ?? roofField(cells, shape); // même repli que `roofPans` : le champ SOLO de l'emprise
  const minCellX = Math.min(...coords.map(([x]) => x));
  const maxCellX = Math.max(...coords.map(([x]) => x)) + 1;
  const minCellY = Math.min(...coords.map(([, y]) => y));
  const maxCellY = Math.max(...coords.map(([, y]) => y)) + 1;

  // BOUTS à fermer : les deux extrémités du faîtage ; pour un appentis de cour, chaque droite de son bord extérieur
  // (`ridge` y est l'axe perpendiculaire à la droite, celui dont elle est un bout).
  const bouts: { ridge: 'x' | 'y'; along: number; isMin: boolean; cols: number[] }[] = [];
  if (estDeCour(shape)) {
    const cours = coursDe(cells);
    const parDroite = new Map<string, (typeof bouts)[number]>();
    const dehors = (x: number, y: number) => !cells.has(vk(x, y)) && !cours.has(vk(x, y));
    const noter = (ridge: 'x' | 'y', along: number, isMin: boolean, col: number) => {
      const key = `${ridge}|${along}|${isMin}`;
      (parDroite.get(key) ?? parDroite.set(key, { ridge, along, isMin, cols: [] }).get(key)!).cols.push(col);
    };
    for (const [cx, cy] of coords) {
      if (dehors(cx - 1, cy)) noter('x', cx, true, cy);
      if (dehors(cx + 1, cy)) noter('x', cx + 1, false, cy);
      if (dehors(cx, cy - 1)) noter('y', cy, true, cx);
      if (dehors(cx, cy + 1)) noter('y', cy + 1, false, cx);
    }
    bouts.push(...parDroite.values());
  } else {
    (shape.ridge === 'x' ? [minCellX, maxCellX] : [minCellY, maxCellY]).forEach((along, i) => {
      const isMin = i === 0;
      const cols: number[] = [];
      for (const [cx, cy] of coords) {
        const onEnd = shape.ridge === 'x' ? (isMin ? cx === along : cx + 1 === along) : (isMin ? cy === along : cy + 1 === along);
        if (onEnd) cols.push(shape.ridge === 'x' ? cy : cx);
      }
      bouts.push({ ridge: shape.ridge, along, isMin, cols });
    });
  }
  const out: GableEnd[] = [];
  bouts.forEach(({ ridge, along, isMin, cols }) => {
    if (!cols.length) return;
    cols.sort((a, b) => a - b);
    const insideOf = (c: number) => (ridge === 'x'
      ? { x: isMin ? along : along - 1, y: c }
      : { x: c, y: isMin ? along : along - 1 });
    const outsideOf = (c: number) => (ridge === 'x'
      ? { x: isMin ? along - 1 : along, y: c }
      : { x: c, y: isMin ? along - 1 : along });
    // L'arête PHYSIQUE prolongée : la droite porteuse est en `along − 0.5`, soit le côté 'E' de la case
    // `along−1` (faîtage x) ou le côté 'N' de la case `along` (faîtage y). L'ancrage se lit sur l'ARÊTE
    // et non sur la case intérieure : à l'extrémité MIN celle-ci est du mauvais côté du plan de pignon,
    // et un pignon qui désigne l'arête du voisin y cherche sa matière et sa profondeur de tri.
    const edgeOf = (c: number): GableEnd['edges'][number] =>
      (ridge === 'x' ? { x: along - 1, y: c, side: 'E' } : { x: c, y: along, side: 'N' });

    // Tronçons contigus : OUVERTS (rien au-delà), ou JOINTIFS d'une nappe voisine (`voisine`). Une case couverte
    // par un volume sans nappe est une JOINTURE muette (aucun mur entre deux volumes).
    const runs: { cols: number[]; bas?: ChampDeCases }[] = [];
    for (const c of cols) {
      const o = outsideOf(c);
      const bas = covered?.(o.x, o.y) ? voisine?.(o.x, o.y) : undefined;
      if (covered?.(o.x, o.y) && !bas) continue;
      const last = runs[runs.length - 1];
      if (last && last.cols[last.cols.length - 1] === c - 1 && last.bas === bas) last.cols.push(c);
      else runs.push({ cols: [c], bas });
    }
    const pointAt = (t: number) => (ridge === 'x' ? { x: along, y: t } : { x: t, y: along });
    const gp = (t: number, h: number): GP => { const v = pointAt(t); return { x: v.x - 0.5, y: v.y - 0.5, h }; };
    const ridgeT = (cols[0] + cols[cols.length - 1] + 1) / 2; // faîte : milieu de la portée LOCALE
    /** Profil d'une hauteur le long de l'extrémité, DÉBARRASSÉ de ses points COLINÉAIRES : un versant est
     *  droit, il ne doit pas coûter un sommet par case — un pignon de 6 cases reste le triangle à 3 points
     *  que sa nappe dessine. */
    const profil = (ts: readonly number[], h: (t: number) => number): GP[] => {
      const sampled = ts.map((t) => ({ t, gp: gp(t, h(t)) }));
      return sampled.filter((p, k) => {
        if (k === 0 || k === sampled.length - 1) return true;
        const prev = sampled[k - 1], next = sampled[k + 1];
        const lerp = prev.gp.h + ((next.gp.h - prev.gp.h) * (p.t - prev.t)) / (next.t - prev.t);
        return Math.abs(p.gp.h - lerp) > EPS;
      }).map((p) => p.gp);
    };
    for (const { cols: run, bas } of runs) {
      const a = run[0];
      const b = run[run.length - 1] + 1;
      // Échantillons : chaque sommet du pavage sur cette arête — sommets de grille, faîte, demi-pas, et
      // points de NOUE des nappes en enveloppe (les mêmes que `roofPans`, `pointDEcartNul`).
      const ts = new Set<number>();
      for (let t = a; t <= b; t++) ts.add(t);
      if (fld.demiPas) for (let t = a; t < b; t++) ts.add(t + 0.5);
      if (shape.profile === 'gable' && ridgeT > a + EPS && ridgeT < b - EPS) ts.add(ridgeT);
      const grille = [...ts].sort((p, q) => p - q);
      for (const f of bas ? [fld, bas] : [fld])
        for (let k = 0; k + 1 < grille.length; k++) {
          const p = pointAt(grille[k]), q = pointAt(grille[k + 1]);
          const dp = ecartDEnveloppe(f, p), dq = ecartDEnveloppe(f, q);
          if (dp === undefined || dq === undefined || !((dp > EPS && dq < -EPS) || (dp < -EPS && dq > EPS))) continue;
          const c = pointDEcartNul(p, dp, q, dq);
          ts.add(ridge === 'x' ? c.y : c.x);
        }
      const echantillons = [...ts].sort((p, q) => p - q);
      const haut = (t: number) => fieldHeightAt(fld, pointAt(t));
      const dessus = profil(echantillons, haut);
      if (!bas) {
        if (dessus.every((p) => Math.abs(p.h - shape.eaveHeightM) < EPS)) continue; // plan de la nappe = sommet des murs : rien à fermer
        out.push({
          poly: dedupeLoop([...dessus, gp(b, shape.eaveHeightM), gp(a, shape.eaveHeightM)]),
          edges: run.map(edgeOf),
          inside: run.map(insideOf),
          outside: run.map(outsideOf),
          marche: false,
        });
        continue;
      }
      const sous = (t: number) => Math.min(haut(t), fieldHeightAt(bas, pointAt(t)));
      if (echantillons.every((t) => haut(t) - sous(t) < EPS)) continue; // les deux nappes se rejoignent : aucune marche
      out.push({
        poly: dedupeLoop([...dessus, ...profil(echantillons, sous).reverse()]),
        edges: run.map(edgeOf),
        inside: run.map(insideOf),
        outside: run.map(outsideOf),
        marche: true,
      });
    }
  });
  return out;
}

/** Les PIGNONS d'un champ de contour : sur chaque côté du contour où la nappe monte au-dessus de l'égout, le mur
 *  vertical de l'égout à la nappe, son profil haut levé par `fieldHeightAt` aux deux sommets et au faîtage qu'il
 *  croise (repère des cases centrées). PUR. */
export function pignonsDuContour(field: ChampDeContour): GP[][] {
  const { contour, faite, shape } = field;
  const gp = (v: VXY, h: number): GP => ({ x: v.x - 0.5, y: v.y - 0.5, h });
  return contour.flatMap((p, k) => {
    const q = contour[(k + 1) % contour.length];
    const profil = auFaite(faite, p) * auFaite(faite, q) < 0 ? [p, coupeAuFaite(faite, p, q), q] : [p, q];
    const dessus = profil.map((v) => gp(v, fieldHeightAt(field, v)));
    if (dessus.every((v) => Math.abs(v.h - shape.eaveHeightM) < EPS)) return [];
    return [dedupeLoop([...dessus, gp(q, shape.eaveHeightM), gp(p, shape.eaveHeightM)])];
  });
}

/** Les pignons de chaque nappe de corps de `scene`, par `nappeKey` : `gableEnds` de ses cellules sur le champ de son groupe, une
 *  extrémité jointive à un volume contigu de son niveau ne se fermant pas, celle qui bute sur une nappe voisine, de son
 *  groupe ou d'un autre bâtiment, ne fermant que la marche qui dépasse sa voisine (MyEdO/game#6515). SOURCE UNIQUE des pignons de corps que dressent `buildRoofs` et que coiffent les ornements de faîte
 *  (`sommetDuPignon`) ; ceux d'une nappe d'emprise suivent son contour (`pignonsDuContour`). Mémoïsés par scène et catalogue. */
export function pignonsDesNappes(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, GableEnd[]> {
  return pignonsRetenus(scene, [cat], () => calculerLesPignons(scene, cat));
}

const pignonsRetenus = memoByRefDeps<SceneDesToits, ReadonlyMap<string, GableEnd[]>>();

function calculerLesPignons(scene: SceneDesToits, cat: Catalogue): ReadonlyMap<string, GableEnd[]> {
  const nappes = resolveNappes(scene, cat);
  // Cases COUVERTES par un volume, à chaque niveau qu'il bâtit (`mass.z - niveaux + 1 .. mass.z`) — la jointure de
  // deux volumes contigus se lit ici, case par case (`gableEnds(..., covered)`).
  const roofedAtZ = new Map<number, Set<string>>();
  for (const body of effectiveArchitecture(scene, cat))
    for (const mass of body.masses)
      for (let z = mass.z - mass.niveaux + 1; z <= mass.z; z++) {
        const set = roofedAtZ.get(z) ?? roofedAtZ.set(z, new Set<string>()).get(z)!;
        for (const key of massFootprintCells(mass.footprint)) set.add(key);
      }
  const nappeAtZ = nappesParCase(nappes);
  const out = new Map<string, GableEnd[]>();
  for (const [cle, nappe] of nappes) {
    if (!('mass' in nappe)) continue;
    const { mass, cells, shape, field } = nappe;
    const voisine = (x: number, y: number): ChampDeCases | undefined => {
      const n = nappeAtZ.get(mass.z)?.get(vk(x, y));
      return n && n !== nappe && 'mass' in n ? n.field : undefined;
    };
    out.set(cle, gableEnds(cells, shape, (x, y) => roofedAtZ.get(mass.z)?.has(vk(x, y)) ?? false, field, voisine));
  }
  return out;
}

/** Le SOMMET du pignon que borde l'arête `edge` de `scene` (`pignonsDesNappes`) : son point (repère des cases centrées),
 *  sa hauteur (m) et sa nappe (`nappeKey`) ; `null` quand aucun pignon d'une masse qui bâtit l'étage de l'arête ne la
 *  prolonge. PUR. */
export function sommetDuPignon(
  scene: SceneDesToits,
  edge: { x: number; y: number; side: WallSide; z?: number },
  cat: Catalogue = catalogueDuProcessus(),
): { x: number; y: number; hM: number; nappe: string } | null {
  const z = edge.z ?? 0;
  const nappes = resolveNappes(scene, cat);
  for (const [cle, pignons] of pignonsDesNappes(scene, cat)) {
    const { mass } = nappeDeCorps(nappes, cle);
    if (z > mass.z || z < mass.z - mass.niveaux + 1) continue;
    const pignon = pignons.find((p) => p.edges.some((e) => e.x === edge.x && e.y === edge.y && e.side === edge.side));
    if (!pignon) continue;
    const sommet = pignon.poly.reduce((haut, p) => (p.h > haut.h ? p : haut));
    return { x: sommet.x, y: sommet.y, hM: sommet.h, nappe: cle };
  }
  return null;
}
