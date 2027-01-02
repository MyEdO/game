/** Les pans d'un toit, calculés de ses nappes. */
import { type SceneDesToits } from '../scene';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { memoByRefDeps } from '../sceneMemo';
import { roofMaterial } from './matieres';
import { aveugles } from './emprises';
import { trianglesDuPolygone } from './worldTris';
import type { Face, GP } from './types';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import {
  auFaite,
  bouclesDuBord,
  type ChampDeContour,
  type EaveSpec,
  EPS,
  fieldHeightAt,
  type MassNappe,
  type NappeDeCorps,
  partOf,
  resolveNappes,
  type RoofPanGeometry,
  roofPans,
  vk,
  type VXY,
} from './toits';

/** La nappe de corps de clé `cle` (`nappeKey`) de `nappes`. Une clé tirée d'un corps et de l'une de ses masses désigne
 *  toujours une nappe de corps : toute autre est une erreur de l'appelant. */
export function nappeDeCorps(nappes: ReadonlyMap<string, MassNappe>, cle: string): NappeDeCorps {
  const nappe = nappes.get(cle);
  if (!nappe || !('mass' in nappe)) throw new Error(`nappeDeCorps : aucune nappe de corps sous la clé ${cle}`);
  return nappe;
}

/** Les pans de chaque nappe de `scene`, par `nappeKey` : `roofPans` de ses cellules sur le champ de son groupe, à
 *  l'avant-toit de sa couverture (`eaveOverhangM` en cases, `fasciaDropM`). SOURCE UNIQUE des pans que servent
 *  `buildRoofs` et des faîtes qu'en tire `../piecesDeToit.ts`. Mémoïsés par scène et catalogue. */
export function pansDesNappes(scene: SceneDesToits, cat: Catalogue = catalogueDuProcessus()): ReadonlyMap<string, RoofPanGeometry[]> {
  return pansRetenus(scene, [cat], () => calculerLesPans(scene, cat));
}

const pansRetenus = memoByRefDeps<SceneDesToits, ReadonlyMap<string, RoofPanGeometry[]>>();

function calculerLesPans(scene: SceneDesToits, cat: Catalogue): ReadonlyMap<string, RoofPanGeometry[]> {
  const out = new Map<string, RoofPanGeometry[]>();
  const nappes = resolveNappes(scene, cat);
  const parCase = nappesParCase(nappes);
  for (const [cle, nappe] of nappes) {
    const def = roofMaterial(nappe.couverture, cat);
    const overhang = (def.eaveOverhangM ?? 0) / sceneMetresPerTile(scene);
    const fasciaDrop = def.fasciaDropM ?? 0;
    if (!('mass' in nappe)) {
      const emprise = scene.emprises!.find((e) => e.id === nappe.empriseId)!;
      out.set(cle, pansDuContour(nappe.field, nappe.couverture, { overhang, fasciaDrop }, aveugles(scene, emprise)));
      continue;
    }
    const eave = {
      overhang,
      fasciaDrop,
      // Le toit voisin qui naît à son égout ou plus haut : son débord le percerait.
      mitoyen: (x: number, y: number) => {
        const voisine = parCase.get(nappe.z)?.get(vk(x, y));
        return !!voisine && voisine !== nappe && voisine.shape.eaveHeightM >= nappe.shape.eaveHeightM - EPS;
      },
    };
    out.set(cle, roofPans(nappe.cells, nappe.couverture, eave, nappe.field.shape, nappe.field).pans);
  }
  return out;
}

/** Le point où le segment `p`→`q` croise la ligne de faîtage `faite`, ses deux bouts pris dans un ordre CANONIQUE : deux
 *  pièces qui partagent le segment le parcourent en sens opposés et doivent rendre le MÊME point au bit près. */
export function coupeAuFaite(faite: ChampDeContour['faite'], p: VXY, q: VXY): VXY {
  const [a, b] = q.x < p.x || (q.x === p.x && q.y < p.y) ? [q, p] : [p, q];
  const [da, db] = [auFaite(faite, a), auFaite(faite, b)];
  const t = da / (da - db);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Les PANS d'un champ de contour (`ChampDeContour`), couverts de `matId` : le contour triangulé
 *  (`trianglesDuPolygone`), chaque triangle coupé à la ligne de faîtage, les morceaux de chaque versant fusionnés en
 *  boucles de bord (`bouclesDuBord`), levées par `fieldHeightAt`. Puis l'AVANT-TOIT de chaque côté du contour que
 *  `aveugle` ne dit pas mitoyen, coupé au faîtage : un soffite qui prolonge le plan de son versant de `eave.overhang`
 *  cases vers le dehors et sa fascia, servis avec le premier pan de ce versant. Comme pour `roofPans`, un bout de
 *  soffite se prolonge le long de son côté à un angle saillant, reste à l'angle rentrant où son bord extérieur
 *  s'arrête à l'onglet des deux débords, et ne se prolonge ni au faîtage ni contre un côté mitoyen. PUR. */
function pansDuContour(field: ChampDeContour, matId: string, eave: Omit<EaveSpec, 'mitoyen'>, aveugle: readonly boolean[]): RoofPanGeometry[] {
  const { contour, faite, shape } = field;
  const d = (v: VXY) => auFaite(faite, v);
  const long = Math.hypot(faite.a.x - faite.de.x, faite.a.y - faite.de.y);
  const u = { x: (faite.a.x - faite.de.x) / long, y: (faite.a.y - faite.de.y) / long };
  const VERSANTS = [1, -1] as const;
  // Le versant `s` est le côté du faîte où `d` a le signe de `s` : h = égout + pente × (demi-portée − s × d).
  const plan = (s: 1 | -1, v: VXY) => shape.eaveHeightM + shape.pitch * (field.demiPortee - s * d(v));
  const gradient = (s: 1 | -1) => ({ gx: s * shape.pitch * u.y, gy: -s * shape.pitch * u.x });
  const enEspace = contour.map((p) => ({ x: p.x, y: 0, z: p.y }));
  const rang = new Map(enEspace.map((p, i) => [p, i]));
  const morceaux = new Map<1 | -1, VXY[][]>(VERSANTS.map((s) => [s, []]));
  for (const tri of trianglesDuPolygone(enEspace)) {
    const pts = tri.map((p) => contour[rang.get(p)!]);
    for (const s of VERSANTS) {
      const morceau: VXY[] = [];
      pts.forEach((p, l) => {
        const q = pts[(l + 1) % 3];
        if (s * d(p) >= 0) morceau.push(p);
        if (d(p) * d(q) < 0) morceau.push(coupeAuFaite(faite, p, q));
      });
      if (morceau.length >= 3) morceaux.get(s)!.push(morceau);
    }
  }
  const comptes = new Map<string, number>();
  const pans = new Map<1 | -1, RoofPanGeometry[]>(VERSANTS.map((s) => {
    const { gx, gy } = gradient(s);
    const part = partOf(gx, gy);
    return [s, bouclesDuBord(morceaux.get(s)!).map((loop): RoofPanGeometry => {
      const n = comptes.get(part) ?? 0;
      comptes.set(part, n + 1);
      const face: Face = { poly: loop.map((v) => ({ x: v.x - 0.5, y: v.y - 0.5, h: fieldHeightAt(field, v) })), material: { domain: 'roof', id: matId, part }, oriented: false };
      return { id: `${part.toLowerCase()}-${n}`, face, faces: [face], gx, gy };
    })];
  }));
  const e = eave.overhang;
  if (e > EPS) {
    const nb = contour.length;
    let aire = 0;
    contour.forEach((p, k) => { const q = contour[(k + 1) % nb]; aire += p.x * q.y - q.x * p.y; });
    const sens = Math.sign(aire);
    const direction = (k: number) => {
      const [p, q] = [contour[k], contour[(k + 1) % nb]];
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      return { x: (q.x - p.x) / l, y: (q.y - p.y) / l };
    };
    const dehors = (t: VXY) => ({ x: sens * t.y, y: -sens * t.x });
    // Ce dont le bord intérieur et le bord extérieur du soffite du côté `k` débordent son sommet `sommet` le long du
    // côté : prolongés à un angle saillant, arrêtés au sommet contre un côté mitoyen, le bord extérieur reculé jusqu'à
    // l'onglet des deux débords à un angle rentrant.
    const auSommet = (k: number, sommet: number): [number, number] => {
      const voisin = sommet === k ? (k + nb - 1) % nb : (k + 1) % nb;
      if (aveugle[voisin]) return [0, 0];
      const [t, tv] = [direction(k), direction(voisin)];
      const [entrant, sortant] = sommet === k ? [tv, t] : [t, tv];
      if (Math.sign(entrant.x * sortant.y - entrant.y * sortant.x) === sens) return [e, e];
      const [n, nv] = [dehors(t), dehors(tv)];
      const loin = sommet === k ? t : { x: -t.x, y: -t.y };
      const croise = loin.x * nv.x + loin.y * nv.y;
      return [0, Math.abs(croise) < EPS ? 0 : (-e * (1 - (n.x * nv.x + n.y * nv.y))) / croise];
    };
    contour.forEach((p, k) => {
      if (aveugle[k]) return;
      const q = contour[(k + 1) % nb];
      const t = direction(k);
      const n = dehors(t);
      const bouts: { v: VXY; sommet?: number }[] = [{ v: p, sommet: k }];
      if (d(p) * d(q) < 0) bouts.push({ v: coupeAuFaite(faite, p, q) });
      bouts.push({ v: q, sommet: (k + 1) % nb });
      for (let i = 0; i + 1 < bouts.length; i++) {
        const [a, b] = [bouts[i], bouts[i + 1]];
        const s: 1 | -1 = d({ x: (a.v.x + b.v.x) / 2, y: (a.v.y + b.v.y) / 2 }) >= 0 ? 1 : -1;
        const porteur = pans.get(s)![0];
        if (!porteur) continue;
        const [ia, oa] = a.sommet === undefined ? [0, 0] : auSommet(k, a.sommet);
        const [ib, ob] = b.sommet === undefined ? [0, 0] : auSommet(k, b.sommet);
        const gp = (v: VXY): GP => ({ x: v.x - 0.5, y: v.y - 0.5, h: plan(s, v) });
        const le = (v: VXY, l: number, large: number) => gp({ x: v.x + t.x * l + n.x * large, y: v.y + t.y * l + n.y * large });
        const [a2, b2, aO, bO] = [le(a.v, -ia, 0), le(b.v, ib, 0), le(a.v, -oa, e), le(b.v, ob, e)];
        porteur.faces.push({ poly: [a2, b2, bO, aO], material: { domain: 'roof', id: matId, part: 'soffite' }, oriented: false });
        if (eave.fasciaDrop > EPS) {
          const [aF, bF] = [{ ...aO, h: aO.h - eave.fasciaDrop }, { ...bO, h: bO.h - eave.fasciaDrop }];
          porteur.faces.push({ poly: [aO, bO, bF, aF], material: { domain: 'roof', id: matId, part: 'fascia' }, oriented: false });
        }
      }
    });
  }
  return [...pans.values()].flat();
}

/** La nappe qui pave chaque case, par niveau : la voisine d'un bout de faîtage jointif (`gableEnds(…, voisine)`) ou
 *  d'un égout mitoyen (`EaveSpec.mitoyen`). */
export function nappesParCase(nappes: ReadonlyMap<string, MassNappe>): Map<number, Map<string, MassNappe>> {
  const parNiveau = new Map<number, Map<string, MassNappe>>();
  for (const nappe of nappes.values()) {
    const parCase = parNiveau.get(nappe.z) ?? parNiveau.set(nappe.z, new Map()).get(nappe.z)!;
    for (const key of nappe.cells) if (!parCase.has(key)) parCase.set(key, nappe);
  }
  return parNiveau;
}
