/** Les décors du dehors pris dans un mur : au bord d'une terrasse, dans une clôture ou une façade. PUR. MyEdO/game#7949 */
import { type Catalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { encombrementDuProp, SOUS_LA_RAMURE_M } from '../../data/schemas/props.types';
import { dansLeContour, seCoupent } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { contourDuGabarit, milieuDe, seGenent } from '../monde/batiment/mobilier';
import { cotesDe, type Point } from '../monde/batiment/plan';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import type { Emprise, Scene } from '../monde/scene';
import { poseDuMeuble } from './meublesDuTrace';

/** Ce qu'un décor laisse (m) au parapet d'une terrasse, ce qu'il peut mordre d'une façade ou d'une clôture, et ce qu'il laisse aux autres décors et au mur qu'il quitte. */
const PARAPET_M = 0.3, MORSURE_M = 0.12, ENTRE_DECORS_M = 0.05, AU_MUR_M = 0.05;
/** Le plus loin (m) où s'écarte un décor, le pas dont se cherche sa place, et les directions essayées. */
const ECART_M = 3, PAS_M = 0.1, DIRECTIONS = 24;
/** Le côté (m) d'une cellule où se rangent murs et décors. */
const CELLULE_M = 8;

/** La ville où se tiennent les décors : ses murs et ses terrasses. */
export interface MursDeVille extends Pick<Scene, 'terrasses' | 'montees'> { emprises: readonly Emprise[]; decors: readonly DecorPose[] }

/** Le contour `c` rentré de `m` mètres vers son milieu. */
const rentre = (c: readonly Point[], m: number): Point[] => {
  const o = milieuDe(c);
  return c.map((p) => { const l = Math.hypot(p.x - o.x, p.y - o.y), k = l > m ? 1 - m / l : 0; return { x: o.x + (p.x - o.x) * k, y: o.y + (p.y - o.y) * k }; });
};

/** Ceux des `decors` du dehors qu'un mur de `ville` traverse, chacun écarté au plus près, du même côté du mur ; et ceux qui n'y trouvent aucune place. */
export function decorsHorsDesMurs(decors: readonly DecorPose[], ville: MursDeVille, rep: RepereTrace, cat: Catalogue): { ecartes: Map<DecorPose, DecorPose>; coinces: DecorPose[] } {
  const { enReleve, enScene } = reperesDuReleve(rep);
  const batis = ville.emprises.map((e) => ({ clos: e.batisseur?.type !== 'cloture', contour: e.contour.map(enReleve) }));
  const murs = indexDeBoites(batis.map((b) => [boiteDe(b.contour), b] as const), CELLULE_M);
  const bords = indexDeBoites([...(ville.terrasses ?? []), ...(ville.montees ?? [])].flatMap((t) => cotesDe(t.contour.map(enReleve))).map(({ a, b }) => [boiteDe([a, b]), [a, b]] as const), CELLULE_M);
  const auSol = ville.decors.filter((d) => !d.z && !d.sur && !d.sureleveM && !d.calage && d.decor && entreeDe('props', d.decor.id, cat)?.volume);
  const piedDe = (d: DecorPose) => contourDuGabarit(encombrementDuProp(entreeDe('props', d.decor!.id, cat)!, SOUS_LA_RAMURE_M), poseDuMeuble(d, rep, cat));
  const dehors = auSol.map((d) => ({ d, pied: piedDe(d) })).filter(({ pied }) => { if (!Number.isFinite(pied[0].x)) return false; const o = milieuDe(pied); return !murs(o, o, (m) => m.clos && dansLeContour(o, m.contour)); });
  const siens = new Set(decors), voisins = indexDeBoites(dehors.map((x) => [boiteDe(x.pied), x] as const), CELLULE_M);
  const pris = (pied: readonly Point[], mur: number, bord: number) => {
    const { x0, y0, x1, y1 } = boiteDe(pied, 1), de = { x: x0, y: y0 }, vers = { x: x1, y: y1 };
    const corps = mur < 0 ? rentre(pied, -mur) : pied;
    return bords(de, vers, (b) => seGenent(b, pied, bord)) || murs(de, vers, (m) => seGenent(m.contour, corps, Math.max(0, mur)));
  };
  const ecartes = new Map<DecorPose, DecorPose>(), coinces: DecorPose[] = [], poses: Point[][] = [];
  for (const { d, pied } of dehors) {
    if (!siens.has(d) || !pris(pied, -MORSURE_M, 0)) continue;
    const o = milieuDe(pied);
    const place = (() => {
      for (let r = PAS_M; r <= ECART_M; r += PAS_M) for (let i = 0; i < DIRECTIONS; i++) {
        const angle = (2 * Math.PI * i) / DIRECTIONS, dx = r * Math.cos(angle), dy = r * Math.sin(angle), vers = { x: o.x + dx, y: o.y + dy }, q = pied.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        if (bords(o, vers, ([a, b]) => seCoupent(o, vers, a, b)) || pris(q, AU_MUR_M, PARAPET_M) || poses.some((c) => seGenent(c, q, ENTRE_DECORS_M))) continue;
        const boite = boiteDe(q);
        if (!voisins({ x: boite.x0, y: boite.y0 }, { x: boite.x1, y: boite.y1 }, (v) => v.d !== d && !ecartes.has(v.d) && seGenent(v.pied, q, ENTRE_DECORS_M))) return { dx, dy, q };
      }
      return undefined;
    })();
    if (!place) { coinces.push(d); continue; }
    const [a, b] = [enScene({ x: 0, y: 0 }), enScene({ x: place.dx, y: place.dy })];
    poses.push(place.q);
    ecartes.set(d, { ...d, pos: { x: d.pos.x + b.x - a.x, y: d.pos.y + b.y - a.y } });
  }
  return { ecartes, coinces };
}
