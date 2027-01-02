/** LES RUES D'UNE VILLE : par où l'on va à pied d'un point du relevé à un autre, sur une trame relevée à la publication. PUR. MyEdO/game#8168 */
import { fileDePriorite } from '../../../lib/fileDePriorite';
import type { PointDeVille } from './gens';

/** La trame d'une ville : par maille, du nord-ouest au sud-est, le rang dans `ECARTS` du point où l'on s'y tient (`-` : nulle part), puis, en un chiffre hexadécimal, les voisines d'`AVANT` où l'on passe ; ses `ponts`, d'une maille à l'autre par leur tablier. */
export interface TrameDesRues { x0: number; z0: number; large: number; points: string; pas: string; ponts: readonly { de: number; a: number; tablier: readonly PointDuChemin[] }[] }
/** Un point d'un chemin, à la cote (m) du tablier s'il est sur un pont. */
export interface PointDuChemin extends PointDeVille { pontM?: number }

/** Le côté (m) d'une maille, et les écarts (m) à son milieu où l'on cherche à se tenir. */
const MAILLE_M = 2;
const ECARTS: readonly (readonly [number, number])[] = [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6], [0.6, 0.6], [-0.6, 0.6], [0.6, -0.6], [-0.6, -0.6]];
/** Les voisines qui suivent une maille : l'est, le sud-ouest, le sud et le sud-est ; les autres la précèdent. */
const AVANT: readonly (readonly [number, number])[] = [[1, 0], [-1, 1], [0, 1], [1, 1]];
/** Ce qu'une maille sans dégagement ajoute au chemin, en part : on marche au milieu d'une rue. */
const LE_LONG_DES_MURS = 0.4;
/** De combien la recherche tire vers son but : un chemin s'allonge au plus d'autant. */
const VERS_LE_BUT = 1.3;
/** Les mailles que tire un à-coup de la recherche. */
const PAR_A_COUP = 400;
/** À combien de mailles d'un point se cherche la rue. */
const MAILLES_AUTOUR = 4;

/** Relève la trame d'une ville entre `x0`, `z0` et `x1`, `z1` (m) : où l'on `tient`, et d'où à où l'on `passe`. Seule y reste la plus grande étendue d'un seul tenant : ni les cours closes, ni les pièces
 *  derrière leurs portes. Un pont joint les mailles où tombent ses deux bouts, le premier et le dernier point de son tablier. */
export function releverLesRues({ x0, z0, x1, z1 }: { x0: number; z0: number; x1: number; z1: number }, tient: (p: PointDeVille) => boolean, passe: (de: PointDeVille, vers: PointDeVille) => boolean, tabliers: readonly (readonly PointDuChemin[])[] = []): TrameDesRues {
  const large = Math.ceil((x1 - x0) / MAILLE_M), haut = Math.ceil((z1 - z0) / MAILLE_M);
  const places = Array.from({ length: large * haut }, (_, i) => {
    const x = x0 + (i % large + 0.5) * MAILLE_M, z = z0 + (Math.floor(i / large) + 0.5) * MAILLE_M;
    const rang = ECARTS.findIndex(([dx, dz]) => tient({ x: x + dx, z: z + dz }));
    return rang < 0 ? undefined : { rang, x: x + ECARTS[rang][0], z: z + ECARTS[rang][1] };
  });
  /** De `a` à `b`, droit ou par l'un des deux coins : l'entrée d'une venelle se prend de biais. */
  const mene = (a: PointDeVille, b: PointDeVille) => passe(a, b) || [{ x: a.x, z: b.z }, { x: b.x, z: a.z }].some((coin) => tient(coin) && passe(a, coin) && passe(coin, b));
  const pas = places.map((ici, i) => ici ? AVANT.reduce((masque, [dx, dz], k) => {
    const colonne = i % large + dx, la = colonne >= 0 && colonne < large ? places[i + dx + dz * large] : undefined;
    return la && mene(ici, la) ? masque | 1 << k : masque;
  }, 0) : 0);
  const mailleAu = ({ x, z }: PointDeVille) => Math.floor((z - z0) / MAILLE_M) * large + Math.floor((x - x0) / MAILLE_M);
  const ponts = tabliers.map((tablier) => ({ de: mailleAu(tablier[0]), a: mailleAu(tablier[tablier.length - 1]), tablier }));
  for (const { de, a } of ponts) if (!places[de] || !places[a]) throw new Error(`Un pont ne mène à aucune rue : ${JSON.stringify([de, a].map((i) => [x0 + (i % large) * MAILLE_M, z0 + Math.floor(i / large) * MAILLE_M]))}`);
  const etendues = new Int32Array(places.length), tailles = [0], voisinesDe = (i: number) => [...AVANT.flatMap(([dx, dz], k) => {
    const d = dx + dz * large;
    return [...(pas[i] >> k & 1 ? [i + d] : []), ...((pas[i - d] ?? 0) >> k & 1 && places[i - d] ? [i - d] : [])];
  }), ...ponts.flatMap(({ de, a }) => (i === de ? [a] : i === a ? [de] : []))];
  places.forEach((place, i) => {
    if (!place || etendues[i]) return;
    const rang = tailles.push(0) - 1, aVoir = [i];
    etendues[i] = rang;
    for (let ici = aVoir.pop(); ici !== undefined; ici = aVoir.pop()) {
      tailles[rang]++;
      for (const v of voisinesDe(ici)) if (!etendues[v]) { etendues[v] = rang; aVoir.push(v); }
    }
  });
  const ville = tailles.indexOf(Math.max(...tailles)), garde = (i: number) => etendues[i] === ville && tailles[ville] > 0;
  return { x0, z0, large, points: places.map((p, i) => (p && garde(i) ? p.rang : '-')).join(''), pas: pas.map((m, i) => (garde(i) ? m : 0).toString(16)).join(''), ponts: ponts.filter(({ de }) => garde(de)) };
}

/** Les chemins d'une ville sur sa trame. */
export function ouvrirLesRues({ x0, z0, large, points, pas, ponts }: TrameDesRues) {
  const n = points.length, abscisses = new Float32Array(n), ordonnees = new Float32Array(n), voisines = new Uint8Array(n);
  const pasDe = [...AVANT.map(([dx, dz]) => dx + dz * large), ...AVANT.map(([dx, dz]) => -dx - dz * large)];
  for (let i = 0; i < n; i++) {
    const [dx, dz] = ECARTS[Number(points[i])] ?? [NaN, NaN], masque = parseInt(pas[i], 16);
    abscisses[i] = x0 + (i % large + 0.5) * MAILLE_M + dx;
    ordonnees[i] = z0 + (Math.floor(i / large) + 0.5) * MAILLE_M + dz;
    voisines[i] |= masque;
    for (let k = 0; k < 4; k++) if (masque >> k & 1) voisines[i + pasDe[k]] |= 16 << k;
  }
  const gene = Float32Array.from(voisines, (v) => { let libres = 0; for (let k = 0; k < 8; k++) libres += v >> k & 1; return 1 + LE_LONG_DES_MURS * (8 - libres) / 8; });
  const couts = new Float32Array(n), de = new Int32Array(n), vues = new Uint32Array(n), faites = new Uint32Array(n);
  let recherche = 0;
  const tabliers = new Map(ponts.flatMap(({ de, a, tablier }) => [[de, { v: a, tablier }], [a, { v: de, tablier: [...tablier].reverse() }]] as const));
  /** La maille de rue la plus proche de `p`. */
  function mailleDe({ x, z }: PointDeVille): number | undefined {
    const i0 = Math.floor((x - x0) / MAILLE_M), j0 = Math.floor((z - z0) / MAILLE_M);
    let mieux: number | undefined, ecart = Infinity;
    for (let r = 0; r <= MAILLES_AUTOUR && (r - 1) * MAILLE_M < ecart; r++) {
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i += j === j0 - r || j === j0 + r ? 1 : 2 * r || 1) {
        if (i < 0 || i >= large) continue;
        const maille = j * large + i;
        if (!voisines[maille]) continue;
        const d = Math.hypot(abscisses[maille] - x, ordonnees[maille] - z);
        if (d < ecart) [mieux, ecart] = [maille, d];
      }
    }
    return mieux;
  }
  /** Cherche par à-coups les points du chemin de `depart` à `but`, l'un et l'autre compris ; `undefined` si nulle rue n'y mène. Une autre recherche faite entre deux à-coups la reprend du début. */
  function* chercher(depart: PointDeVille, but: PointDeVille): Generator<void, PointDuChemin[] | undefined> {
    const a = mailleDe(depart), b = mailleDe(but);
    if (a === undefined || b === undefined) return undefined;
    const mienne = ++recherche;
    let tirees = 0;
    const file = fileDePriorite<number>(), reste = (i: number) => Math.hypot(abscisses[i] - abscisses[b], ordonnees[i] - ordonnees[b]) * VERS_LE_BUT;
    const aller = (i: number, v: number, cout: number) => {
      if (vues[v] === recherche && cout >= couts[v]) return;
      vues[v] = recherche;
      couts[v] = cout;
      de[v] = i;
      file.poser(cout + reste(v), v);
    };
    couts[a] = 0;
    de[a] = -1;
    vues[a] = recherche;
    file.poser(reste(a), a);
    for (let i = file.tirer(); i !== undefined; i = file.tirer()) {
      if (i === b) {
        const points: PointDuChemin[] = [but];
        for (let p = b; p >= 0; p = de[p]) {
          points.push({ x: abscisses[p], z: ordonnees[p] });
          const pont = tabliers.get(p);
          if (pont && pont.v === de[p]) points.push(...pont.tablier);
        }
        return [...points, depart].reverse();
      }
      if (faites[i] === recherche) continue;
      if (++tirees % PAR_A_COUP === 0) {
        yield;
        if (recherche !== mienne) return yield* chercher(depart, but);
      }
      faites[i] = recherche;
      for (let k = 0; k < 8; k++) {
        if (!(voisines[i] >> k & 1)) continue;
        const v = i + pasDe[k];
        aller(i, v, couts[i] + Math.hypot(abscisses[v] - abscisses[i], ordonnees[v] - ordonnees[i]) * gene[v]);
      }
      const pont = tabliers.get(i);
      if (pont) aller(i, pont.v, couts[i] + Math.hypot(abscisses[pont.v] - abscisses[i], ordonnees[pont.v] - ordonnees[i]));
    }
    return undefined;
  }
  /** Le chemin de `depart` à `but`, cherché d'une traite. */
  function chemin(depart: PointDeVille, but: PointDeVille): PointDuChemin[] | undefined {
    const recherche = chercher(depart, but);
    let suite = recherche.next();
    while (!suite.done) suite = recherche.next();
    return suite.value;
  }
  return { chemin, chercher };
}
export type Rues = ReturnType<typeof ouvrirLesRues>;

/** Le point de `chemin` à la `part` de sa longueur, et le rang du suivant. */
export function aLaPart(chemin: readonly PointDuChemin[], part: number): { point: PointDuChemin; suivant: number } {
  const longueurs = chemin.slice(1).map((p, i) => Math.hypot(p.x - chemin[i].x, p.z - chemin[i].z));
  let reste = part * longueurs.reduce((a, b) => a + b, 0), i = 0;
  while (i < longueurs.length - 1 && reste > longueurs[i]) reste -= longueurs[i++];
  const t = longueurs[i] ? Math.min(1, reste / longueurs[i]) : 0, a = chemin[i], b = chemin[i + 1] ?? a;
  const pontM = a.pontM === undefined && b.pontM === undefined ? undefined : (a.pontM ?? 0) + ((b.pontM ?? 0) - (a.pontM ?? 0)) * t;
  return { point: { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ...(pontM !== undefined && { pontM }) }, suivant: Math.min(i + 1, chemin.length - 1) };
}
