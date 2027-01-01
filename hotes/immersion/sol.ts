/** Le sol plat d'une ville hors de son volume. */
import { BufferAttribute, BufferGeometry } from 'three';
import { LOIN_DE_L_OEIL } from './lumiere';

export interface Etendue { x0: number; z0: number; x1: number; z1: number }

/** La largeur (m) d'une colonne du sol, et la profondeur au plus d'un de ses rectangles : à l'échelle de la ville, la
 *  profondeur interpolée d'un plus grand triangle passe devant un plancher. */
const COLONNE_M = 8, PROFONDEUR_M = 100;

/** Le sol d'`etendue` au plan zéro, en colonnes d'ouest en est ; rien entre les deux rives de `lit` (m, nord vers −Z). */
export function solDeLaVille({ x0, z0, x1, z1 }: Etendue, lit: readonly { x: number; nord: number; sud: number }[] = []): BufferGeometry {
  const limites = new Set([x0, x1, ...lit.map((r) => r.x).filter((x) => x > x0 && x < x1)]);
  for (let x = x0 + COLONNE_M; x < x1; x += COLONNE_M) limites.add(x);
  const xs = [...limites].sort((a, b) => a - b);
  const borne = (z: number) => Math.min(z1, Math.max(z0, z));
  /** Au nord puis au sud du lit : chaque rive, de `coupe[0]` à `coupe[1]` et de `coupe[2]` à `coupe[3]`. */
  const coupes = xs.map((x) => {
    const k = lit.findIndex((r) => r.x >= x);
    if (k < 0 || (k === 0 && lit[0].x > x)) return undefined;
    const b = lit[Math.max(k, 1)], a = lit[Math.max(k, 1) - 1], part = (x - a.x) / (b.x - a.x);
    return [z0, borne(a.nord + (b.nord - a.nord) * part), borne(a.sud + (b.sud - a.sud) * part), z1];
  });
  const positions: number[] = [], pleine = [z0, z1, z1, z1];
  for (const de of [0, 2]) for (let i = 1; i < xs.length; i++) {
    const gauche = coupes[i - 1], droite = coupes[i];
    const [u, v] = gauche && droite ? [gauche, droite] : [pleine, pleine];
    const n = Math.ceil(Math.max(u[de + 1] - u[de], v[de + 1] - v[de]) / PROFONDEUR_M);
    const z = (c: number[], j: number) => c[de] + (c[de + 1] - c[de]) * j / n;
    for (let j = 0; j < n; j++) {
      const A = [xs[i - 1], 0, z(u, j)], B = [xs[i], 0, z(v, j)], C = [xs[i], 0, z(v, j + 1)], D = [xs[i - 1], 0, z(u, j + 1)];
      positions.push(...A, ...D, ...C, ...A, ...C, ...B);
    }
  }
  return solPlat(positions);
}

/** La campagne autour de l’étendue détaillée. Les angles du plan lointain débordent sa distance axiale
 *  (5 130 m au-delà du sol sur les cadrages de #7374). */
export function solDeCampagne({ x0, z0, x1, z1 }: Etendue) {
  const cadre = (m: number) => [[x0 - m, 0, z0 - m], [x0 - m, 0, z1 + m], [x1 + m, 0, z1 + m], [x1 + m, 0, z0 - m]];
  const bord = cadre(0), horizon = cadre(2 * LOIN_DE_L_OEIL), positions: number[] = [];
  for (let i = 0; i < bord.length; i++) {
    const j = (i + 1) % bord.length;
    positions.push(...bord[i], ...horizon[i], ...horizon[j], ...bord[i], ...horizon[j], ...bord[j]);
  }
  return solPlat(positions);
}

function solPlat(positions: number[]) {
  const geometrie = new BufferGeometry(), normales = new Float32Array(positions.length);
  for (let i = 1; i < normales.length; i += 3) normales[i] = 1;
  geometrie.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometrie.setAttribute('normal', new BufferAttribute(normales, 3));
  return geometrie;
}
