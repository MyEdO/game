/** UN MASSIF DE MOELLONS à quatre pans, sculpté bloc à bloc : assises à joints rompus, chaque pierre en saillie sur son lit de mortier, celles des
 *  angles tournant d'un pan à l'autre. MyEdO/game#7264 */
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';

type Point = { x: number; y: number };
/** La hauteur d'une assise, la longueur d'une pierre, la largeur d'un joint et la saillie des pierres (m), moyenne puis son jeu. */
const ASSISE_M = 0.22, PIERRE_M = 0.4, JOINT_M = 0.014, SAILLIE_M = 0.008, JEU_M = 0.003, MORTIER = 0x6e675a;
/** Le motif de la pierre, en mètres. */
const MOTIF_M = 1;

/** Le flanc `c` d'une pierre de la teinte `ton`, entre les coins de son `fond` et ceux de son `nez`. */
function flanc(a: AtelierDeBati, fond: readonly PointDeBati[], nez: readonly PointDeBati[], c: number, ton: number, [du, dv]: UvDeBati) {
  const d = (c + 1) % 4, motifs = (p: PointDeBati, q: PointDeBati) => Math.hypot(...p.map((v, k) => v - q[k])) / MOTIF_M;
  a.face('moellon', patine(ton, 0.86), [fond[c], fond[d], nez[d], nez[c]], motifs(fond[c], fond[d]), motifs(fond[c], nez[c]), du, dv);
}

/** Pose une pierre seule, du `fond` au `nez`, quatre coins chacun, à la teinte `ton` ; `[du, dv]` décale son motif. */
export function poserUnePierre(a: AtelierDeBati, fond: readonly PointDeBati[], nez: readonly PointDeBati[], ton: number, [du, dv]: UvDeBati) {
  const cote = (c: number, d: number) => Math.hypot(...nez[c].map((v, k) => v - nez[d][k])) / MOTIF_M, [l, h] = [cote(0, 1), cote(1, 2)];
  a.face('moellon', ton, nez, 1, 1, 0, 0, [[du, dv], [du + l, dv], [du + l, dv + h], [du, dv + h]]);
  for (let c = 0; c < 4; c++) flanc(a, fond, nez, c, ton, [du, dv]);
}

/** Monte un massif de `pied` (cote `bas`) à `tete` (cote `haut`), coins dans l'ordre d'un foyer, à la teinte `teinte`. */
export function monterDesMoellons(a: AtelierDeBati, bas: number, pied: readonly Point[], haut: number, tete: readonly Point[], teinte: number) {
  const [ox, oz] = [pied[0].x, pied[0].y], de = seedStream(hash32('moellons', Math.round(ox * 100), Math.round(oz * 100), Math.round(bas * 100)));
  a.base(ox, oz);
  const mele = (p: PointDeBati, q: PointDeBati, t: number): PointDeBati => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  const pans = pied.map((bout, i) => {
    const j = (i + 1) % pied.length, coins: PointDeBati[] = [[pied[j].x - ox, bas, pied[j].y - oz], [bout.x - ox, bas, bout.y - oz], [tete[i].x - ox, haut, tete[i].y - oz], [tete[j].x - ox, haut, tete[j].y - oz]];
    const [c, b, , t] = coins, u = b.map((v, k) => v - c[k]), v = t.map((w, k) => w - c[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    return { coins, n: n.map((w) => w / l) as PointDeBati, au: (s: number, h: number) => mele(mele(coins[0], coins[3], h), mele(coins[1], coins[2], h), s) };
  });
  /** L'arête d'un angle, écartée de la saillie de ses deux pans. */
  const arete = (p: PointDeBati, n: PointDeBati, m: PointDeBati): PointDeBati => {
    const k = SAILLIE_M / (1 + n[0] * m[0] + n[1] * m[1] + n[2] * m[2]);
    return [p[0] + k * (n[0] + m[0]), p[1] + k * (n[1] + m[1]), p[2] + k * (n[2] + m[2])];
  };
  const pente = Math.max(...pans.map(({ au }) => Math.hypot(...au(0.5, 1).map((v, k) => v - au(0.5, 0)[k])))), assises = Math.max(1, Math.round(pente / ASSISE_M));
  a.sculpture(() => pans.forEach(({ coins, n, au }, i) => {
    a.face('moellon', MORTIER, [...coins], 0.5, 0.5);
    const avant = pans[(i + 1) % pans.length].n, apres = pans[(i + pans.length - 1) % pans.length].n;
    for (let k = 0; k < assises; k++) {
      const [h0, h1] = [k / assises, (k + 1) / assises], [p, q] = [au(0, h0), au(1, h0)], large = Math.hypot(...q.map((v, c) => v - p[c]));
      const nombre = Math.max(1, Math.round(large / PIERRE_M)), decale = k % 2 && nombre > 1 ? 0.5 : 0;
      const bords = [0, ...Array.from({ length: nombre - (decale ? 0 : 1) }, (_, r) => (r + (decale || 1) + 0.24 * (de() - 0.5)) / nombre), 1];
      const joint = JOINT_M / 2 / large, lit = JOINT_M / 2 / pente;
      for (let r = 1; r < bords.length; r++) {
        const [premier, dernier] = [r === 1, r === bords.length - 1], s0 = bords[r - 1] + (premier ? 0 : joint), s1 = bords[r] - (dernier ? 0 : joint);
        const saillie = SAILLIE_M + 2 * JEU_M * (de() - 0.5), chanfrein = 0.35;
        const fond = [au(s0, h0 + lit), au(s1, h0 + lit), au(s1, h1 - lit), au(s0, h1 - lit)], [bi, bh] = [chanfrein * SAILLIE_M / large, chanfrein * SAILLIE_M / pente];
        const nez = ([[s0, h0 + lit + bh, premier], [s1, h0 + lit + bh, dernier], [s1, h1 - lit - bh, dernier], [s0, h1 - lit - bh, premier]] as const).map(([s, h, angle], c): PointDeBati => {
          if (angle) return arete(au(s, h), n, c === 0 || c === 3 ? avant : apres);
          const [x, y, z] = au(s + (c === 0 || c === 3 ? bi : -bi), h);
          return [x + saillie * n[0], y + saillie * n[1], z + saillie * n[2]];
        });
        const ton = patine(teinte, 0.78 + 0.44 * de()), [du, dv] = [de(), de()];
        const uv = (s: number, h: number): UvDeBati => [du + s * large / MOTIF_M, dv + h * pente / MOTIF_M];
        a.face('moellon', ton, nez, 1, 1, 0, 0, [uv(s0, h0), uv(s1, h0), uv(s1, h1), uv(s0, h1)]);
        for (let c = 0; c < 4; c++) if (!(c === 3 && premier) && !(c === 1 && dernier)) flanc(a, fond, nez, c, ton, [du, dv]);
      }
    }
  }));
}
