/** Ce que le sol d'une ville doit à ses murs et à ses sols tracés (`Scene.sols`) : la distance au mur le plus proche, qui
 *  fait la forme de la rue, l'usure et le terrain, relevés en texels. MyEdO/game#7264 */
import { carreDeLaDistanceAuSegment } from '../../src/geometry/contour';

type Plan = { x: number; z: number };
export interface SolTrace { terrain: string; usure: number; contour: readonly Plan[] }

export interface ChampDuSol {
  /** Le nombre de texels d'un côté du relevé, carré. */
  cote: number;
  /** Son coin nord-ouest et sa largeur (m). */
  x: number; z: number; largeurM: number;
  /** Par texel : la distance (m) au mur le plus proche, zéro dans une maison, au plus `PORTEE_M` ; puis l'usure. */
  distances: Float32Array;
  usures: Float32Array;
  /** Par texel : le rang de son terrain dans `terrains`. */
  rangs: Uint8Array;
  /** Et la distance (m) au terrain voisin, au plus `BORD_AU_PLUS_M`, prise aux limites des sols tracés. */
  bords: Float32Array;
  terrains: readonly string[];
  /** Le rang de la campagne hors du relevé. */
  auLoin: number;
}

/** Le côté (m) d'un texel, plus grand d'un relevé qui en compterait plus de `TEXELS_AU_PLUS` par côté ; la marge (m) autour
 *  des murs. */
const TEXEL_M = 0.3, TEXELS_AU_PLUS = 2048, MARGE_M = 30;
/** La plus grande distance (m) relevée à la limite d'un sol. */
export const BORD_AU_PLUS_M = 3;
/** La distance (m) mesurée au segment, puis celle où s'arrête le relevé. */
const EXACTE_M = 5;
export const PORTEE_M = 24;
/** Hors des sols tracés, le terrain de la ville s'étend à cette distance (m) de ses murs et sur les places qu'ils ferment ;
 *  la campagne au-delà. */
export const ABORDS_M = 13;
/** La demi-largeur (m) d'une rue ; un passage plus étroit, et la cour où il mène, gardent la terre du lieu. */
const RUE_M = 1.3;
export const USURE = 0.5;

/** Le champ des murs `contours` et des sols `traces` (m du relevé), un sol couvrant ceux qui le précèdent ; hors d'eux, le
 *  terrain `ville` dans les rues et les places, `cour` dans les cours et leurs passages, `campagne` loin des murs. L'`eau`
 *  ferme une place comme un mur : le quai garde le terrain de la ville. */
export function champDuSol(contours: readonly (readonly Plan[])[], traces: readonly SolTrace[], { ville, cour, campagne }: { ville: string; cour: string; campagne: string }, eau: readonly Plan[] = []): ChampDuSol {
  const points = contours.flat();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const { x, z } of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  if (!points.length) x0 = x1 = z0 = z1 = 0;
  const largeurM = Math.max(x1 - x0, z1 - z0) + 2 * MARGE_M, cote = Math.min(TEXELS_AU_PLUS, Math.ceil(largeurM / TEXEL_M)), pas = largeurM / cote;
  const x = (x0 + x1 - largeurM) / 2, z = (z0 + z1 - largeurM) / 2;
  const milieuX = (i: number) => x + (i + 0.5) * pas, milieuZ = (j: number) => z + (j + 0.5) * pas;
  const borne = (k: number) => Math.min(cote - 1, Math.max(0, k));
  const distances = new Float32Array(cote * cote).fill(PORTEE_M), usures = new Float32Array(cote * cote).fill(USURE), rangs = new Uint8Array(cote * cote);

  /** Appelle `poser` sur chaque texel dont le milieu est dans `contour`. */
  const remplir = (contour: readonly Plan[], poser: (k: number) => void) => {
    const zs = contour.map((p) => p.z);
    for (let j = borne(Math.floor((Math.min(...zs) - z) / pas)); j <= borne(Math.ceil((Math.max(...zs) - z) / pas)); j++) {
      const h = milieuZ(j);
      const coupes = contour.flatMap((a, i) => {
        const b = contour[(i + 1) % contour.length];
        return a.z > h === b.z > h ? [] : [a.x + (b.x - a.x) * (h - a.z) / (b.z - a.z)];
      }).sort((a, b) => a - b);
      for (let c = 1; c < coupes.length; c += 2)
        for (let i = Math.max(0, Math.ceil((coupes[c - 1] - x) / pas - 0.5)); i < cote && milieuX(i) < coupes[c]; i++) poser(j * cote + i);
    }
  };

  /** Ramène chaque texel de `champ`, à moins de `portee` mètres d'un côté de `contour`, à sa distance à ce côté. */
  const approcher = (champ: Float32Array, contour: readonly Plan[], portee: number) => contour.forEach((a, n) => {
    const b = contour[(n + 1) % contour.length];
    const [i0, i1] = [Math.min(a.x, b.x) - portee, Math.max(a.x, b.x) + portee].map((v) => borne(Math.floor((v - x) / pas)));
    const [j0, j1] = [Math.min(a.z, b.z) - portee, Math.max(a.z, b.z) + portee].map((v) => borne(Math.floor((v - z) / pas)));
    const de = { x: a.x, y: a.z }, vers = { x: b.x, y: b.z };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * cote + i;
      if (champ[k]) champ[k] = Math.min(champ[k], Math.sqrt(carreDeLaDistanceAuSegment({ x: milieuX(i), y: milieuZ(j) }, de, vers)));
    }
  });

  for (const contour of contours) {
    approcher(distances, contour, EXACTE_M);
    remplir(contour, (k) => { distances[k] = 0; });
  }
  // Au-delà de la mesure, de proche en proche.
  propager(distances, cote, pas, EXACTE_M);

  const terrains = [...new Set([ville, cour, campagne, ...traces.map((t) => t.terrain)])];
  const [enVille, enCour, auLoin] = [ville, cour, campagne].map((t) => terrains.indexOf(t));
  const noye = new Uint8Array(cote * cote);
  if (eau.length) remplir(eau, (k) => { noye[k] = 1; });
  const abords = abordsDesRues(distances, cote, pas), loin = depuisLeDehors(cote, (k) => distances[k] > ABORDS_M && !noye[k]);
  const bords = new Float32Array(cote * cote).fill(Infinity);
  for (let k = 0; k < rangs.length; k++) rangs[k] = loin[k] ? auLoin : abords[k] ? enVille : enCour;
  for (const { terrain, usure, contour } of traces) {
    const rang = terrains.indexOf(terrain);
    remplir(contour, (k) => { rangs[k] = rang; usures[k] = usure; bords[k] = BORD_AU_PLUS_M; });
    approcher(bords, contour, BORD_AU_PLUS_M);
  }
  // Deux sols tracés du même terrain se joignent sans limite entre eux ; hors des tracés, la limite passe au milieu des texels.
  const limites = new Float32Array(cote * cote).fill(BORD_AU_PLUS_M);
  for (let k = 0; k < rangs.length; k++) if (enLimite(rangs, k, cote)) limites[k] = pas / 2;
  propager(limites, cote, pas, 0);
  for (let k = 0; k < bords.length; k++) if (bords[k] === Infinity || bords[k] < limites[k] - 1.5 * pas) bords[k] = limites[k];
  return { cote, x, z, largeurM, distances, usures, rangs, bords, terrains, auLoin };
}

/** Ramène chaque texel de `champ`, au-delà de `exacteM`, à ce qu'il est de loin de ses voisins, en un aller puis un retour. */
function propager(champ: Float32Array, cote: number, pas: number, exacteM: number) {
  const biais = pas * Math.SQRT2;
  for (const sens of [1, -1]) for (let n = 0; n < champ.length; n++) {
    const k = sens > 0 ? n : champ.length - 1 - n, i = k % cote;
    if (champ[k] <= exacteM) continue;
    const avant = i !== (sens > 0 ? 0 : cote - 1), apres = i !== (sens > 0 ? cote - 1 : 0), rang = k - sens * cote;
    const dedans = rang >= 0 && rang < champ.length;
    champ[k] = Math.min(champ[k], avant ? champ[k - sens] + pas : Infinity, dedans ? champ[rang] + pas : Infinity,
      dedans && avant ? champ[rang - sens] + biais : Infinity, dedans && apres ? champ[rang + sens] + biais : Infinity);
  }
}

function enLimite(rangs: Uint8Array, k: number, cote: number): boolean {
  const i = k % cote, rang = rangs[k];
  return (i > 0 && rangs[k - 1] !== rang) || (i < cote - 1 && rangs[k + 1] !== rang)
    || (k >= cote && rangs[k - cote] !== rang) || (k < rangs.length - cote && rangs[k + cote] !== rang);
}

function visiterLesVoisins(k: number, cote: number, visiter: (v: number) => void) {
  const i = k % cote;
  if (i) visiter(k - 1);
  if (i < cote - 1) visiter(k + 1);
  if (k >= cote) visiter(k - cote);
  if (k < cote * cote - cote) visiter(k + cote);
}

/** Par texel : s'il se gagne de proche en proche, par des texels `libre`, depuis le bord du relevé, hors de la ville. */
function depuisLeDehors(cote: number, libre: (k: number) => boolean): Uint8Array {
  const vus = new Uint8Array(cote * cote), pile = new Int32Array(cote * cote);
  let haut = 0;
  const gagner = (k: number) => { if (!vus[k] && libre(k)) { vus[k] = 1; pile[haut++] = k; } };
  for (let i = 0; i < cote; i++) for (const k of [i, vus.length - 1 - i, i * cote, (i + 1) * cote - 1]) gagner(k);
  while (haut) visiterLesVoisins(pile[--haut], cote, gagner);
  return vus;
}

/** Par texel : s'il est dans une rue, un passage large de deux `RUE_M` jusqu'au dehors, ou à son bord. */
function abordsDesRues(distances: Float32Array, cote: number, pas: number): Uint8Array {
  const vus = depuisLeDehors(cote, (k) => distances[k] >= RUE_M);
  let front: number[] = [];
  for (let k = 0; k < vus.length; k++) if (vus[k] && enLimite(vus, k, cote)) front.push(k);
  for (let m = 0; m < 2 * RUE_M; m += pas) {
    const suivants: number[] = [];
    const gagner = (v: number) => { if (!vus[v] && distances[v] > 0) { vus[v] = 1; suivants.push(v); } };
    for (const k of front) visiterLesVoisins(k, cote, gagner);
    front = suivants;
  }
  return vus;
}
