/** Les bras d'une figurine en segments : leurs plis nus, et leurs manches à chaque coupe. */
import type { piecesDessineesPortees } from '../../src/hote/figurinesEnVue';
import { assombrir, ENCRE, n, p, trait } from './trace';

/** Un bras : son épaule, son coude et son poing, chacun avec son rayon. */
export type Jointure = readonly [x: number, y: number, r: number];

/** Les plis d'un bras nu : le bas de l'épaule, que cache une manche (`couvert`), le creux du coude et le muscle de l'avant-bras. */
export function plisDuBras([[ex, ey, er], [cx, cy, cr], [px, py]]: readonly [Jointure, Jointure, Jointure], pli: string, de: Segment, couvert = false): string {
  const le = (ax: number, ay: number, bx: number, by: number) => {
    const l = Math.hypot(bx - ax, by - ay) || 1, [ux, uy] = [(bx - ax) / l, (by - ay) / l];
    return (t: number, d: number) => `${n(ax + t * l * ux + d * uy)},${n(ay + t * l * uy - d * ux)}`;
  };
  const h = le(ex, ey, cx, cy), b = le(cx, cy, px, py);
  return (couvert ? '' : de('bras', trait(`M${h(0.5, -er * 0.8)}Q${h(0.66, -er * 0.3)} ${h(0.58, er * 0.15)}`, pli, 0.5)))
    + de('avant-bras', trait(`M${b(-0.12, cr * 0.75)}Q${b(0.04, cr * 0.3)} ${b(0.02, -cr * 0.2)}M${b(0.34, -cr * 0.65)}Q${b(0.5, -cr * 0.35)} ${b(0.66, -cr * 0.4)}`, pli, 0.5));
}

/** Le contour du segment de membre qui va de `a` à `b`, arrondi à ses deux bouts. */
function segment([ax, ay, ar]: Jointure, [bx, by, br]: Jointure): string {
  const l = Math.hypot(bx - ax, by - ay) || 1, [nx, ny] = [(ay - by) / l, (bx - ax) / l];
  const point = (x: number, y: number, r: number, s: number) => `${n(x + s * r * nx)},${n(y + s * r * ny)}`;
  return `M${point(ax, ay, ar, 1)}L${point(bx, by, br, 1)}A${n(br)},${n(br)} 0 0 0 ${point(bx, by, br, -1)}L${point(ax, ay, ar, -1)}A${n(ar)},${n(ar)} 0 0 0 ${point(ax, ay, ar, 1)}Z`;
}

/** Ce qui range le dessin `s` d'un segment de bras, de l'épaule au coude (`bras`) ou du coude au poing (`avant-bras`). */
export type Segment = (segment: 'bras' | 'avant-bras', s: string) => string;

/** Une manche de couleur `couleur` par ses jointures, d'un seul contour, à l'ombre côté dos, chaque couche à son
 *  segment (`de`) ; `emmanchure` : cousue à l'épaule sur le devant du torse, sa couture à la place du contour. */
export function manche([epaule, coude, poing]: readonly [Jointure, Jointure, Jointure], couleur: string, emmanchure: boolean, de: Segment): string {
  const [haut, bas] = [segment(epaule, coude), segment(coude, poing)], ombre = assombrir(couleur, 0.68);
  const eclaire = ([x, y, r]: Jointure): Jointure => [x + 0.22 * r, y - 0.2 * r, 0.74 * r];
  const [x, y, r] = epaule;
  /** Le haut de l'épaule rejoint l'encolure, l'aisselle le flanc : la couture va de l'un à l'autre. */
  const [hx, hy, ax, ay] = [n(x + 0.75 * r), n(y - 1.06 * r), n(x + 0.72 * r), n(y + 1.3 * r)];
  const couture = `M${hx},${hy}Q${n(x + 1.95 * r)},${n(y + 0.1 * r)} ${ax},${ay}`;
  const raccord = `${couture}L${n(x - 0.2 * r)},${n(y + 1.1 * r)}L${n(x - 0.35 * r)},${n(y - 0.94 * r)}Z`;
  const contour = `stroke="${ENCRE}" stroke-width="1.6" stroke-linejoin="round"`;
  return de('bras', p(haut, ENCRE, contour) + (emmanchure ? trait(`M${n(x - 0.35 * r)},${n(y - 0.94 * r)}L${hx},${hy}`, ENCRE, 1.6) : '')) + de('avant-bras', p(bas, ENCRE, contour))
    + de('bras', p(haut, ombre, '')) + de('avant-bras', p(bas, ombre, ''))
    + de('bras', p(segment(eclaire(epaule), eclaire(coude)), couleur, '')) + de('avant-bras', p(segment(eclaire(coude), eclaire(poing)), couleur, ''))
    + (emmanchure ? de('bras', `<g data-emmanchure="">${p(raccord, couleur, '')}${trait(couture, ENCRE, 0.55)}</g>`) : '');
}

/** La part de l'avant-bras où un poignet nu passe sous la main, qui le continue sans jour. */
const SOUS_LA_MAIN = 1.12;

/** Une manche à la coupe `coupe` (`coupeDesManches`), sur le bras de `manche` : bouffante, un ballon froncé au coude et un
 *  poignet ajusté, ses crevés sur la doublure ; ample, l'avant-bras évasé sur son creux et son ourlet ; retroussée, l'étoffe
 *  roulée au coude sur l'avant-bras nu. */
export function mancheCoupee(jointures: readonly [Jointure, Jointure, Jointure], coupe: NonNullable<ReturnType<typeof piecesDessineesPortees>[number]['coupeDesManches']>, { etoffe, doublure, peau, cote }: { etoffe: string; doublure: string; peau: string; cote: 1 | -1 }, emmanchure: boolean, de: Segment): string {
  const [epaule, coude, poing] = jointures, [ex, ey, er] = epaule, [cx, cy, cr] = coude, [px, py, pr] = poing;
  const contour = `stroke="${ENCRE}" stroke-width=".8" stroke-linejoin="round"`, ombre = assombrir(etoffe, 0.68), pli = assombrir(etoffe, 0.5);
  /** Le repère d'un segment de `a` à `b` : le point à la part `t` de sa longueur, `d` à côté de lui, vers l'avant en positif. */
  const lelong = ([ax, ay]: readonly number[], [bx, by]: readonly number[]) => {
    const l = Math.hypot(bx - ax, by - ay) || 1, [ux, uy] = [(bx - ax) / l, (by - ay) / l];
    return (t: number, d: number) => `${n(ax + t * l * ux + d * uy)},${n(ay + t * l * uy - d * ux)}`;
  };
  const h = lelong(epaule, coude), b = lelong(coude, poing);
  if (coupe === 'bouffantes' || coupe === 'crevees') {
    const r = er * 1.55;
    const ballon = `M${h(-0.42, 0)}C${h(-0.42, r)} ${h(0.2, r * 1.28)} ${h(0.62, r)}Q${h(0.86, r * 0.72)} ${h(0.92, cr * 0.8)}L${h(0.92, -cr * 0.8)}Q${h(0.86, -r * 0.72)} ${h(0.62, -r)}C${h(0.2, -r * 1.28)} ${h(-0.42, -r)} ${h(-0.42, 0)}Z`;
    /** La manchette, juste avant la main. */
    const auBord = Math.max(0.3, 1 - 5.2 / (Math.hypot(px - cx, py - cy) || 1));
    const cote = (d: number) => `M${h(-0.34, d * 0.45)}Q${h(0.3, d * 1.5)} ${h(0.9, d * 0.55)}`;
    const lignes = [-0.62, -0.18, 0.26, 0.68].map((d) => cote(d * r)).join('');
    const poignet = manche([[cx, cy, cr * 0.86], [n((cx + px) / 2), n((cy + py) / 2), n(cr * 0.8)], [px, py, pr]], coupe === 'crevees' ? doublure : etoffe, false, (_, s) => de('avant-bras', s));
    return poignet
      + de('bras', p(ballon, etoffe, contour) + p(`M${h(-0.42, 0)}C${h(-0.42, r)} ${h(0.2, r * 1.28)} ${h(0.62, r)}Q${h(0.86, r * 0.72)} ${h(0.92, cr * 0.8)}L${h(0.92, 0)}Q${h(0.4, r * 0.5)} ${h(-0.42, 0)}Z`, ombre, 'opacity=".55"')
        + (coupe === 'crevees' ? trait(lignes, pli, 1.9) + trait(lignes, doublure, 1.1) : trait(lignes, pli, 0.55))
        + trait(`M${h(0.93, cr)}L${h(0.93, -cr)}`, ENCRE, 2.2) + trait(`M${h(0.93, cr * 0.86)}L${h(0.93, -cr * 0.86)}`, coupe === 'crevees' ? etoffe : assombrir(etoffe, 0.85), 1.2))
      + de('avant-bras', trait(`M${b(auBord, pr * 1.35)}L${b(auBord, -pr * 1.35)}`, ENCRE, 2.4) + trait(`M${b(auBord, pr * 1.2)}L${b(auBord, -pr * 1.2)}`, '#e4dcc8', 1.3));
  }
  if (coupe === 'amples') {
    const R = Math.min(pr * 3, 0.7 * Math.hypot(px - cx, py - cy)), creux = `M${b(0.54, R)}Q${b(0.68, R * 0.2)} ${b(0.54, -R)}Q${b(0.4, -R * 0.2)} ${b(0.54, R)}Z`;
    const pan = `M${b(-0.2, cr)}Q${b(0.2, cr * 1.05)} ${b(0.54, R)}Q${b(0.68, R * 0.2)} ${b(0.54, -R)}Q${b(0.2, -cr * 1.1)} ${b(-0.2, -cr)}Z`;
    return manche([epaule, coude, [n(cx + 0.3 * (px - cx)), n(cy + 0.3 * (py - cy)), n(cr * 0.98)]], etoffe, emmanchure, de)
      + de('avant-bras', p(pan, etoffe, contour) + p(`M${b(-0.2, 0)}Q${b(0.28, cr * 0.2)} ${b(0.6, R * 0.2)}L${b(0.54, R)}Q${b(0.2, cr * 1.05)} ${b(-0.2, cr)}Z`, ombre, 'opacity=".6"') + trait(`M${b(0.08, -cr * 0.3)}L${b(0.46, -R * 0.4)}M${b(0.16, cr * 0.4)}L${b(0.48, R * 0.45)}`, pli, 0.5)
        + p(creux, assombrir(etoffe, 0.3), contour) + trait(`M${b(0.48, R * 0.8)}Q${b(0.62, R * 0.17)} ${b(0.48, -R * 0.8)}`, doublure, 1.1)
        + p(`M${b(0.54, pr)}L${b(SOUS_LA_MAIN, pr)}L${b(SOUS_LA_MAIN, -pr)}L${b(0.54, -pr)}Z`, peau, '') + p(`M${b(0.54, cote * pr)}L${b(SOUS_LA_MAIN, cote * pr)}L${b(SOUS_LA_MAIN, cote * pr * 0.5)}L${b(0.54, cote * pr * 0.5)}Z`, assombrir(peau, 0.7), 'opacity=".5"')
        + trait(`M${b(0.54, pr)}L${b(SOUS_LA_MAIN, pr)}M${b(0.54, -pr)}L${b(SOUS_LA_MAIN, -pr)}`, ENCRE, 0.9));
  }
  /** Où l'étoffe s'arrête sur le bras : déchirée à mi-bras, ou roulée au-dessus du coude. */
  const courte = coupe === 'courtes', bord = courte ? 0.62 : 0.76, [bx, by] = [n(ex + bord * (cx - ex)), n(ey + bord * (cy - ey))], rb = n(er + bord * (cr - er));
  const chair = (nom: 'bras' | 'avant-bras', a: Jointure, z: Jointure) => {
    const eclaire = ([x, y, r]: Jointure): Jointure => [x + 0.22 * r, y - 0.2 * r, 0.74 * r];
    return [de(nom, p(segment(a, z), ENCRE, `stroke="${ENCRE}" stroke-width="1.6" stroke-linejoin="round"`)), de(nom, p(segment(a, z), assombrir(peau, 0.74), '')), de(nom, p(segment(eclaire(a), eclaire(z)), peau, ''))] as const;
  };
  const [haut, bas] = [chair('bras', [bx, by, rb], coude), chair('avant-bras', coude, poing)];
  return haut.map((s, i) => s + bas[i]!).join('') + plisDuBras(jointures, assombrir(peau, 0.5), de, true)
    + manche([epaule, [n(ex + 0.4 * bord * (cx - ex)), n(ey + 0.4 * bord * (cy - ey)), n(er * 1.02)], [n(ex + (bord - 0.16) * (cx - ex)), n(ey + (bord - 0.16) * (cy - ey)), n(rb * 1.04)]], etoffe, emmanchure, (_, s) => de('bras', s))
    + de('bras', courte
      ? p(`M${h(bord - 0.24, rb * 1.12)}L${h(bord + 0.04, rb * 1.3)}L${h(bord - 0.02, rb * 0.8)}L${h(bord + 0.12, rb * 0.5)}L${h(bord, rb * 0.1)}L${h(bord + 0.14, -rb * 0.3)}L${h(bord, -rb * 0.7)}L${h(bord + 0.06, -rb * 1.24)}L${h(bord - 0.24, -rb * 1.1)}`, etoffe, contour)
      : trait(`M${h(bord, rb * 1.02)}L${h(bord, -rb * 1.02)}`, ENCRE, 3.6) + trait(`M${h(bord, rb * 0.94)}L${h(bord, -rb * 0.94)}`, etoffe, 2.3) + trait(`M${h(bord + 0.04, rb * 0.9)}L${h(bord + 0.04, -rb * 0.9)}`, pli, 0.5));
}
