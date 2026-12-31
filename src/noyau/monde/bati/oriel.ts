/** L'oriel : la loge à pans d'une façade, d'un ou plusieurs étages, où l'on entre par chacun d'eux. MyEdO/game#7949 */
import { corpsDeLOriel, type Oriel } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';

const CUIVRE = 0xb4683c, PLANCHER = 0x8a7357;
/** Du plancher à l'appui des vitres (m). */
const APPUI_M = 0.72;

/** Pose l'oriel au repère de son côté, la rue en +z : son cul-de-lampe, ses étages de panneaux de cuivre et de verre losangé, sa coiffe. */
export function poserOriel(atelier: AtelierDeBati, oriel: Oriel, maison: { story: number; h: number; toit: number }, charpente: number) {
  const { face, rod } = atelier, { x, d } = oriel, { plan, etages, pied, tete, coiffe } = corpsDeLOriel(oriel, maison);
  const n = plan.length, bois = (k: number) => patine(charpente, 0.86 + 0.07 * (k % 3)), milieu = d / 2;
  /** Le coin `i` du plan à la hauteur `y`, son écart au mur grandi de `e` (m). */
  const coin = (i: number, y: number, e = 0): PointDeBati => { const [u, v] = plan[i]; return [x + u + Math.sign(u) * e, y, v ? v + e : 0]; };
  const pans = Array.from({ length: n - 1 }, (_, i) => i), large = (i: number) => Math.hypot(plan[i + 1][0] - plan[i][0], plan[i + 1][1] - plan[i][1]);
  const pan = (mat: string, teinte: number, i: number, bas: number, haut: number, e = 0, E = e) =>
    face(mat, teinte, [coin(i, bas, e), coin(i + 1, bas, e), coin(i + 1, haut, E), coin(i, haut, E)], large(i) / 1.6, (haut - bas) / 1.6);
  const ceinture = (y: number, e: number, haut: number, k = 0) => { for (const i of pans) rod(coin(i, y, e), coin(i + 1, y, e), haut, 0.12, bois(k + i), 'oak'); };
  const plat = (mat: string, teinte: number, y: number) => face(mat, teinte, plan.map((_, i) => coin(i, y)), oriel.w / 1.5, d / 1.5);
  // le cul-de-lampe, en trois gradins, et sa pomme de cuivre
  const gradins = [[0, 1], [0.34, 0.74], [0.68, 0.4], [1, 0.08]] as const, chute = pied - 0.12, profond = 0.9 * d;
  const degre = (i: number, k: number): PointDeBati => { const [t, r] = gradins[k], [u, v] = plan[i]; return [x + u * r, chute - profond * t, v * r]; };
  for (let k = 0; k < gradins.length - 1; k++) for (const i of pans) face('oak', bois(k + i), [degre(i, k + 1), degre(i + 1, k + 1), degre(i + 1, k), degre(i, k)], large(i) / 1.6, 0.3);
  for (let k = 1; k < gradins.length - 1; k++) for (const i of pans) rod(degre(i, k), degre(i + 1, k), 0.09, 0.09, bois(k), 'oak');
  for (const [k, { sol, plafond }] of etages.entries()) {
    const appui = sol + APPUI_M, linteau = plafond - 0.34;
    plat('worn', PLANCHER, sol + 0.004); plat('oak', bois(k), sol - 0.12);
    ceinture(sol - 0.05, 0.05, 0.2, k); ceinture(appui, 0.05, 0.1, k + 1); ceinture(linteau, 0.03, 0.1, k); ceinture(plafond - 0.16, 0.05, 0.1, k + 1);
    for (const i of pans) {
      const au = (t: number, y: number, e = 0): PointDeBati => { const [p, q] = [coin(i, y, e), coin(i + 1, y, e)]; return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]; };
      pan('oak', bois(i), i, sol - 0.12, appui); pan('oak', bois(i + 1), i, linteau, plafond);
      pan('lattice', 0xffffff, i, appui, linteau, -0.01);
      const meneaux = Math.max(2, Math.round(large(i) / 0.42)), traverse = appui + 0.66 * (linteau - appui);
      for (let m = 1; m < meneaux; m++) rod(au(m / meneaux, appui, 0.01), au(m / meneaux, linteau, 0.01), 0.05, 0.05, bois(m), 'oak');
      rod(au(0, traverse, 0.01), au(1, traverse, 0.01), 0.05, 0.05, bois(i), 'oak');
      // le panneau de cuivre et sa rosace, dans leur cadre
      const [bas, haut] = [sol + 0.14, appui - 0.12], centre = au(0.5, (bas + haut) / 2, 0.035), r = Math.min(0.42 * large(i), (haut - bas) / 2) * 0.86;
      face('iron', CUIVRE, [au(0.12, bas, 0.02), au(0.88, bas, 0.02), au(0.88, haut, 0.02), au(0.12, haut, 0.02)], large(i), haut - bas);
      const petale = (a: number, l: number): PointDeBati => { const u = (l * Math.cos(a)) / large(i); const q = au(0.5 + u, centre[1] + l * Math.sin(a), 0.05); return q; };
      for (let a = 0; a < 8; a++) rod(petale((a * Math.PI) / 4, 0.25 * r), petale((a * Math.PI) / 4, r), 0.05, 0.03, patine(CUIVRE, 1.25), 'iron');
      for (let a = 0; a < 8; a++) rod(petale((a * Math.PI) / 4, r), petale(((a + 1) * Math.PI) / 4, r), 0.03, 0.03, patine(CUIVRE, 1.1), 'iron');
    }
  }
  for (const i of plan.keys()) rod(coin(i, pied - 0.12, 0.03), coin(i, tete, 0.03), 0.14, 0.14, bois(i), 'oak');
  // la coiffe d'ardoise, du débord jusqu'au mur
  const sommet = (i: number): PointDeBati => [x + plan[i][0] * 0.3, tete + coiffe, 0];
  plat('oak', bois(1), tete); ceinture(tete, 0.08, 0.14);
  for (const i of pans) face('roof', maison.toit, [coin(i, tete + 0.03, 0.2), coin(i + 1, tete + 0.03, 0.2), sommet(i + 1), sommet(i)], large(i) / 1.4, Math.hypot(coiffe, milieu) / 1.4);
}
