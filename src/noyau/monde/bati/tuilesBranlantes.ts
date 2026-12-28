/** La couverture d'un toit délabré, une pièce à la fois : des bardeaux de toutes largeurs qui se soulèvent, pivotent sur leur clou, glissent, se fendent ou manquent. MyEdO/game#7949 */
import { dansLeContour } from '../../../geometry/contour';
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';
import type { Delabrement } from './fenetresEnRuine';

/** La largeur moyenne d'un bardeau, ce qu'un rang en montre et sa longueur (m). */
const LARGE_M = 0.2, PUREAU_M = 0.27, LONG_M = 0.34;
/** La part de ceux qui manquent, et de ceux qui ne tiennent plus que d'un clou. */
const PARTIS = { legere: 0.03, forte: 0.09 }, BRANLANTS = { legere: 0.09, forte: 0.24 };
/** Le bois qui paraît sous la grisaille. */
const VIF = 0x7d6c5a;
const { ceil, cos, floor, max, min, sin } = Math;

/** Un point du toit à `s` mètres le long de l'égout, `t` dans la montée et `n` au-dessus. */
type AuToit = (s: number, t: number, n: number) => PointDeBati;
interface Etendue { s: [number, number]; t: [number, number]; contient(s: number, t: number): boolean }

/** Couvre l'`etendue` de bardeaux de la teinte `teinte`, les mêmes à `graine` égale quel que soit son découpage. */
export function poserLesBardeaux(atelier: AtelierDeBati, au: AuToit, { s: [s0, s1], t: [t0, t1], contient }: Etendue, teinte: number, degre: Delabrement, graine: number) {
  const bord = (r: number, k: number) => LARGE_M * (k + 0.5 * (r & 1) + 0.36 * (hash32(graine, 'bord', r, k) / 2 ** 32 - 0.5));
  for (let r = floor(t0 / PUREAU_M) - 1; r <= ceil(t1 / PUREAU_M); r++) for (let k = floor(s0 / LARGE_M) - 2; k <= ceil(s1 / LARGE_M); k++) {
    const g = bord(r, k) + 0.004, d = bord(r, k + 1) - 0.004, bas = r * PUREAU_M;
    if (!contient((g + d) / 2, bas + PUREAU_M / 2)) continue;
    const de = seedStream(hash32(graine, 'bardeau', r, k)), sort = de();
    if (sort < PARTIS[degre]) continue;
    const branle = sort < PARTIS[degre] + BRANLANTS[degre], pivot = (branle ? 0.5 : 0.07) * (de() - 0.5), glisse = 0.05 * (de() - 0.5) - (branle ? 0.1 * de() : 0);
    const leve = 0.036 + 0.02 * de() + (branle ? 0.05 * de() : 0), gauchi = (branle ? 0.05 : 0.018) * (de() - 0.5), milieu = (g + d) / 2, demi = (d - g) / 2, haut = bas + LONG_M;
    /** Le point du bardeau à `u` de son axe et `v` de son clou, vers l'égout, tourné autour du clou. */
    const coin = (u: number, v: number, n: number) => au(milieu + u * cos(pivot) - v * sin(pivot), haut + glisse - v * cos(pivot) - u * sin(pivot), n);
    const ton = patine(de() < 0.16 ? VIF : teinte, 0.55 + 0.75 * de()), fendu = de() < (branle ? 0.35 : 0.06), entaille = 0.05 + 0.1 * de(), bout = 0.02 * (de() - 0.5);
    const rive: [number, number][] = fendu ? [[-demi, LONG_M - entaille], [demi * (de() - 0.5), LONG_M - 0.3 * entaille], [demi, LONG_M]] : [[-demi, LONG_M + bout], [demi, LONG_M - bout]];
    const cote = (u: number) => leve + (gauchi * u) / demi, nez = rive.map(([u, v]) => coin(u, v, cote(u))), jeu = (hash32(graine, r, k) % 97) / 9.7;
    const plat = [...rive.map(([u, v]): UvDeBati => [v / 1.6 + jeu, u / 1.6 + 1.7 * jeu]), [jeu, demi / 1.6 + 1.7 * jeu] as UvDeBati, [jeu, -demi / 1.6 + 1.7 * jeu] as UvDeBati];
    const ligne = 0.012, clous = [coin(demi, 0, ligne), coin(-demi, 0, ligne)];
    atelier.sculpture(() => {
      atelier.face('worn', ton, [...nez, ...clous], 1, 1, 0, 0, plat, 'exacts');
      for (let i = 1; i < rive.length; i++) {
        const [[u, v], [U, V]] = [rive[i - 1], rive[i]], creux = branle ? cote(0) - 0.024 : 0;
        atelier.face('worn', patine(ton, 0.45), [coin(u, v, creux), coin(U, V, creux), nez[i], nez[i - 1]], 0.12, 0.03);
      }
      if (branle) for (const c of [-1, 1]) {
        const [u, v] = c < 0 ? rive[0] : rive[rive.length - 1], tranche = [coin(u, v, 0), c < 0 ? nez[0] : nez[nez.length - 1], clous[c < 0 ? 1 : 0]];
        atelier.face('worn', patine(ton, 0.4), c < 0 ? tranche : tranche.reverse(), 0.2, 0.03);
      }
    });
  }
}

/** Couvre de bardeaux les `pans` d'un toit, chacun à son relevé, en mètres sur 3,3 le long de l'égout et dans la montée. */
export function couvrirDeBardeaux(atelier: AtelierDeBati, pans: readonly { pts: readonly PointDeBati[]; uv: readonly UvDeBati[] }[], teinte: number, degre: Delabrement, graine: number) {
  for (const { pts, uv } of pans) {
    const st = uv.map(([u, v]) => ({ x: 3.3 * u, y: 3.3 * v })), n = pts.length;
    // Le triangle le plus large du pan porte son repère.
    let aire = 0, trio = [0, 1, 2];
    for (let i = 1; i < n - 1; i++) for (let j = i + 1; j < n; j++) {
      const a = (st[i].x - st[0].x) * (st[j].y - st[0].y) - (st[j].x - st[0].x) * (st[i].y - st[0].y);
      if (Math.abs(a) > Math.abs(aire)) { aire = a; trio = [0, i, j]; }
    }
    if (Math.abs(aire) < 0.02) continue;
    const [o, a, b] = trio, [ax, ay, bx, by] = [st[a].x - st[o].x, st[a].y - st[o].y, st[b].x - st[o].x, st[b].y - st[o].y];
    const S = [0, 1, 2].map((i) => ((pts[a][i] - pts[o][i]) * by - (pts[b][i] - pts[o][i]) * ay) / aire), T = [0, 1, 2].map((i) => ((pts[b][i] - pts[o][i]) * ax - (pts[a][i] - pts[o][i]) * bx) / aire);
    const N = [S[1] * T[2] - S[2] * T[1], S[2] * T[0] - S[0] * T[2], S[0] * T[1] - S[1] * T[0]], sens = N[1] < 0 ? -1 : 1;
    // Un toit plat ne se couvre pas de bardeaux.
    if (Math.hypot(T[0], T[2]) > 0.98 * Math.hypot(...T)) continue;
    const au: AuToit = (s, t, h) => [0, 1, 2].map((i) => pts[o][i] + S[i] * sens * (s - sens * st[o].x) + T[i] * (t - st[o].y) + N[i] * sens * h) as PointDeBati;
    const [xs, ys] = [st.map((p) => sens * p.x), st.map((p) => p.y)];
    poserLesBardeaux(atelier, au, { s: [min(...xs), max(...xs)], t: [min(...ys), max(...ys)], contient: (s, t) => dansLeContour({ x: sens * s, y: t }, st) }, teinte, degre, hash32(graine, Math.round(50 * S[0]), Math.round(50 * S[2])));
  }
}

/** Coiffe de planchettes le faîtage qui court le long de z, de `debut` à `fin`, à la cote `y` : un côté par-dessus l'autre, des bouts de travers, des manques. `pentes`, celles de ses versants vers −x et +x. */
export function coifferDeBardeaux(atelier: AtelierDeBati, debut: number, fin: number, y: number, pentes: readonly number[], teinte: number, degre: Delabrement, graine: number) {
  for (const [i, sens] of [-1, 1].entries()) {
    const de = seedStream(hash32(graine, 'faitiere', i)), l = Math.hypot(1, pentes[i]), [cx, cy] = [sens / l, pentes[i] / l];
    for (let z = debut; z < fin - 0.05;) {
      const Z = min(fin, z + 0.24 + 0.14 * de()), branle = de() < BRANLANTS[degre], leve = 0.055 + 0.02 * de() + (branle ? 0.05 * de() : 0) + 0.022 * i, biais = (branle ? 0.14 : 0.03) * (de() - 0.5), chute = 0.2 + 0.06 * de();
      /** Le point à `d` du faîte dans la pente, `n` au-dessus du versant. */
      const au = (d: number, n: number, w: number): PointDeBati => [cx * d + sens * cy * n, y - cy * d + n / l, w];
      if (de() > PARTIS[degre]) {
        const ton = patine(teinte, 0.55 + 0.6 * de()), g = z - 0.02, d = Z + 0.02, dessus = [au(chute, leve, g + biais), au(chute + 0.02 * (de() - 0.5), leve, d + biais), au(-0.02, leve, d), au(-0.02, leve, g)], dessous = dessus.map(([a, b, c]): PointDeBati => [a - sens * cy * 0.026, b - 0.026 / l, c]);
        atelier.sculpture(() => {
          const face = (pts: PointDeBati[], c: number, u: number, v: number) => atelier.face('worn', c, sens < 0 ? pts : [...pts].reverse(), u, v, 3 * de(), 3 * de());
          face(dessus, ton, 0.2, 0.15);
          for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; face([dessous[k], dessous[m], dessus[m], dessus[k]], patine(ton, 0.5), 0.15, 0.02); }
        });
      }
      z = Z;
    }
  }
}
