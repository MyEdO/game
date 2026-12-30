/**
 * LES OMBRES PORTÉES DU PLATEAU (MyEdO/game#5217) : ce que chaque masse dressée couche sur les sols plus bas qu'elle, sous
 * une lumière unique qui vient de l'ouest, celle de ses flancs (`OMBRE_DU_FLANC`). Une masse est l'enveloppe de ses points.
 */
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { aireOrientee, coupeSelonLEcart, enveloppeConvexe, type Sommet } from '../../src/geometry/contour';

/** Une masse : ses points, en cases continues et en mètres de haut. */
export type Masse = readonly (readonly [x: number, y: number, hM: number])[];

/** De combien, en mètres au sol par mètre de haut, l'ombre se couche vers l'est et vers le sud. */
const COUCHER = [0.46, -0.13] as const;
/** De combien de mètres une masse domine un sol pour y porter son ombre. */
const DOMINATION_M = 0.35;
/** L'opacité d'une ombre dans l'obscurité, et ce que le plein jour y ajoute. */
const FORCE = [0.3, 0.2] as const;

/** Les masses dressées de `terrain` : ses blocs, ses murs, ses maisons, ses toits et ses décors en volume. */
export function massesDuPlateau({ w, cases, aretes, batis, toits, decors, metresParCase }: TerrainEnVue): Masse[] {
  const blocs = cases.flatMap((c, i): Masse[] => {
    const [x, y, colonne] = [i % w, Math.floor(i / w), [] as Masse[]];
    for (let v = c; v; v = v.sous) {
      if (v.hauteurM <= DOMINATION_M) continue;
      const [bas, haut] = [Math.max(0, v.piedM), v.hauteurM];
      colonne.push([bas, haut].flatMap((h) => [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([dx, dy]) => [x + dx, y + dy, h] as const)));
    }
    return colonne;
  });
  const murs = aretes.filter(({ piece }) => piece !== 'echelle' && piece !== 'breche').map(({ milieu, sens, pied, etages }): Masse =>
    [Math.max(0, pied), Math.max(0, pied) + etages * metresParCase].flatMap((h) => [-0.5, 0.5].map((t) => [milieu.x + sens.x * t, milieu.y + sens.y * t, h] as const)));
  return [...blocs, ...murs, ...batis.map(masseDuBati), ...toits.flatMap(({ faces }) => faces.map((f) => f.sommets)),
    ...decors.flatMap(({ faces }) => (faces?.length ? [faces.flatMap((f) => f.sommets)] : []))];
}

/** La masse d'une maison : ses murs, et le faîte au-dessus du milieu de chacun de ses deux plus petits côtés. */
const masseDuBati = ({ contour, solM, mursM, faiteM }: TerrainEnVue['batis'][number]): Masse => {
  const cotes = contour.map((a, i) => { const b = contour[(i + 1) % contour.length]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, l: Math.hypot(b.x - a.x, b.y - a.y) }; }).sort((a, b) => a.l - b.l);
  return [...contour.flatMap(({ x, y }) => [[x, y, solM], [x, y, solM + mursM]] as const), ...cotes.slice(0, 2).map(({ x, y }) => [x, y, solM + faiteM] as const)];
};

interface Ombre { contour: Sommet[]; x0: number; y0: number; x1: number; y1: number }

/** Les ombres de `masses`, `metresParCase` mètres par case, au `palier` de lumière de la scène. */
export function ombresDuPlateau(masses: readonly Masse[], metresParCase: number, palier: number) {
  const parHauteur = new Map<number, Ombre[]>();
  const [ex, ey] = COUCHER.map((c) => c / metresParCase);
  const a = (hM: number): Ombre[] => {
    const deja = parHauteur.get(hM);
    if (deja) return deja;
    const neuves = masses.flatMap((masse): Ombre[] => {
      if (!masse.some(([, , h]) => h > hM + DOMINATION_M)) return [];
      const contour = enveloppeConvexe(masse.map(([x, y, h]) => { const leve = Math.max(0, h - hM); return { x: x + ex * leve, y: y + ey * leve }; }));
      if (contour.length < 3 || Math.abs(aireOrientee(contour)) < 1e-3) return [];
      const [xs, ys] = [contour.map((p) => p.x), contour.map((p) => p.y)];
      return [{ contour, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }];
    });
    parHauteur.set(hM, neuves);
    return neuves;
  };
  const trace = (contours: readonly (readonly Sommet[])[], point: (x: number, y: number) => [number, number]) => {
    const d = contours.map((c) => `M${c.map(({ x, y }) => point(x, y).map((v) => +v.toFixed(1)).join(',')).join('L')}Z`).join('');
    return d && `<path class="ombre-portee" d="${d}" fill="#0b0912" opacity="${+(FORCE[0] + FORCE[1] * palier).toFixed(2)}" pointer-events="none"/>`;
  };
  return {
    /** Les ombres couchées sur le sol du plateau à la hauteur `hM`. */
    auSol: (hM: number, point: (x: number, y: number) => [number, number]) => trace(a(hM).map((o) => o.contour), point),
    /** Celles qui couvrent la case (x, y) levée à `hM`. */
    surLaCase: (x: number, y: number, hM: number, point: (x: number, y: number) => [number, number]) => trace(a(hM).flatMap((o) => {
      if (o.x1 <= x - 0.5 || o.x0 >= x + 0.5 || o.y1 <= y - 0.5 || o.y0 >= y + 0.5) return [];
      let reste: readonly Sommet[] = o.contour;
      for (const ecart of [(p: Sommet) => p.x - x + 0.5, (p: Sommet) => x + 0.5 - p.x, (p: Sommet) => p.y - y + 0.5, (p: Sommet) => y + 0.5 - p.y]) {
        if (reste.length >= 3) [reste] = coupeSelonLEcart(reste, reste.map(ecart));
      }
      return reste.length >= 3 ? [reste] : [];
    }), point),
  };
}
