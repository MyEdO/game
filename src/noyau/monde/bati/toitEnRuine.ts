/** Ce que la misère fait des lucarnes et des souches d'un toit délabré : des planches de tout format sur la lucarne, sa fenêtre crevée, clouée ou bouchée d'un chiffon, et une souche sans couronne dont les briques sont tombées. MyEdO/game#7949 */
import { hash32, seedStream } from '../../../lib/hash';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Delabrement } from './fenetresEnRuine';
import { LINGES, poseDesLoques } from './loques';
import { poseDesPignons } from './pignonsEnRuine';

const PLANCHE = 0x7d6c5a, POUTRE = 0x54443a, MORTIER = 0x6e675a, TOLE = [0x6b4a35, 0x584a40, 0x7a5136, 0x4c4844];
const { abs, cos, floor, hypot, max, min, PI, round, sin } = Math;

/** Une lucarne au repère de sa façade, la rue en +z : `demi`, sa demi-largeur ; `rive`, celle de son toit ; `avance`, sa saillie. */
export interface LucarneEnRuine {
  demi: number; rive: number; avance: number;
  /** L'égout et le faîte de son toit, ce qu'il recule jusqu'au versant à son faîte et à ses rives, et la pente de sa nappe si elle rampe. */
  egout: number; faite: number; fond: number; fondDeRive: number; rampe: number;
  /** Sa fenêtre : sa largeur, son appui et son linteau. */
  largeur: number; bas: number; haut: number;
}

/** Couvre de planches la lucarne `l` et abîme sa fenêtre ; rend vrai si son verre y est encore. */
export function lucarneEnRuine(atelier: AtelierDeBati, l: LucarneEnRuine, degre: Delabrement, graine: number): boolean {
  const de = seedStream(hash32('lucarne', graine)), { rod } = atelier, { planche } = poseDesPignons(atelier), loque = poseDesLoques(atelier);
  const ton = () => patine(PLANCHE, 0.45 + 0.55 * de()), casse = degre === 'forte' ? 0.34 : 0.18;
  /** La cote du toit à `u` du milieu et `z` de la façade. */
  const toit = (u: number, z: number) => (l.rampe ? l.egout - l.rampe * z : l.faite - ((l.faite - l.egout) * abs(u)) / l.demi);
  const fond = (u: number) => -(l.rampe ? l.fond : l.fond + ((l.fondDeRive - l.fond) * abs(u)) / l.rive);
  for (const [g, d] of l.rampe ? [[-l.rive, l.rive]] : [[-l.rive, 0], [0, l.rive]]) for (let u = g; u < d - 0.03;) {
    const U = min(d, u + 0.13 + 0.14 * de()), fin = U - 0.012, z0 = l.avance * (1.06 - casse * de() ** 2) + 0.05, z1 = fond((u + U) / 2) * (1 - 0.12 * de()), leve = 0.075 + 0.035 * de();
    if (de() > 0.1) planche([[u, toit(u, z0) + leve - 0.03 * de(), z0], [fin, toit(fin, z0) + leve - 0.03 * de(), z0 + 0.06 * (de() - 0.5)], [fin, toit(fin, z1) + leve, z1], [u, toit(u, z1) + leve, z1]], [0, 0.026, 0], [0, 0, 1], ton(), round(1e4 * de()));
    u = U;
  }
  // Les bois de sa façade, posés comme ils venaient.
  for (const s of [-1, 1]) rod([s * l.demi * 0.96 + 0.05 * (de() - 0.5), l.bas - 0.12, 0.215], [s * l.demi * 0.96 + 0.07 * (de() - 0.5), l.haut + 0.14, 0.215], 0.12 + 0.05 * de(), 0.05, ton(), 'worn');
  rod([-l.demi - 0.1, l.haut + 0.05 + 0.05 * (de() - 0.5), 0.23], [l.demi + 0.14 * de(), l.haut + 0.05 + 0.05 * (de() - 0.5), 0.23], 0.13, 0.05, ton(), 'worn');
  rod([-l.demi - 0.16 * de(), l.bas - 0.07, 0.25], [l.demi + 0.16 * de(), l.bas - 0.07 - 0.04 * de(), 0.25], 0.09, 0.12, patine(POUTRE, 0.8 + 0.4 * de()), 'worn');
  if (!l.rampe) {
    const appui = 0.36 * (l.faite - l.egout);
    rod([-l.demi * 0.7, l.egout + 0.09, 0.24], [l.demi * 0.62, l.egout + appui, 0.24], 0.13, 0.03, ton(), 'worn');
  }
  const etat = de(), demi = l.largeur / 2;
  if (etat < 0.36) for (let k = 0, n = 2 + floor(2 * de()); k < n; k++) {
    const y = l.bas + (l.haut - l.bas) * ((k + 0.35 + 0.3 * de()) / n), biais = 0.16 * (de() - 0.5);
    rod([-demi - 0.13, y - biais, 0.262 + 0.004 * k], [demi + 0.13, y + biais, 0.262 + 0.004 * k], 0.11 + 0.07 * de(), 0.026, ton(), 'worn');
  } else if (etat < 0.62) loque({ a: [-demi - 0.06, l.haut + 0.05, 0.262], b: [demi + 0.06, l.haut + 0.01, 0.262], chute: (l.haut - l.bas) * (0.55 + 0.5 * de()), teinte: LINGES[graine % LINGES.length], graine });
  return etat >= 0.2 && (etat < 0.36 || etat > 0.75);
}

/** Le haut d'une souche délabrée autour de (`x`, `z`), de `bas` à `haut` : un anneau de briques où un angle s'est écroulé, sans couronne, un cercle de fer et une planche pour le tenir. */
export function soucheEcroulee(atelier: AtelierDeBati, { x, z, w, d, bas, haut }: { x: number; z: number; w: number; d: number; bas: number; haut: number }, mat: string, teinte: number, graine: number) {
  const de = seedStream(hash32('souche', graine)), { sculpture, face } = atelier, brique = mat === 'clay' ? { l: 0.24, h: 0.075 } : { l: 0.34, h: 0.15 }, EP = 0.115;
  const cime = 2 * PI * de(), rangs = max(2, round((haut - bas) / brique.h)), pas = (haut - bas) / rangs;
  const cotes = [[[-w / 2, d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [-w / 2, -d / 2]], [[-w / 2, -d / 2], [-w / 2, d / 2]]] as const;
  sculpture(() => {
    const dessus: { g: number; f: number }[][] = cotes.map(() => []);
    // De haut en bas : une brique montre son dessus où rien ne pèse sur elle, son bout où sa voisine manque.
    for (let k = rangs - 1; k >= 0; k--) for (const [cote, [[a, b], [A, B]]] of cotes.entries()) {
      const long = hypot(A - a, B - b), u = [(A - a) / long, (B - b) / long], n = [-u[1], u[0]], decale = k % 2 ? brique.l / 2 : 0;
      const coin = (t: number, e: number, h: number): PointDeBati => [x + a + u[0] * t + n[0] * e, bas + k * pas + h, z + b + u[1] * t + n[1] * e];
      const rang: { g: number; f: number }[] = [];
      for (let s = -decale; s < long - 0.02; s += brique.l) {
        const g = max(0, s) + 0.006, f = min(long, s + brique.l) - 0.006, m = (g + f) / 2, au = [a + u[0] * m, b + u[1] * m];
        // Ce qui reste debout, plus bas du côté écroulé.
        const reste = 0.62 + 0.38 * cos(Math.atan2(au[1], au[0]) - cime) + 0.16 * (de() - 0.5);
        if (f - g < 0.03 || (k + 0.5) / rangs > reste) continue;
        rang.push({ g, f });
      }
      const H = pas - 0.012, joint = patine(MORTIER, 0.6 + 0.25 * de()), pese = (m: number) => dessus[cote].some(({ g, f }) => m > g - 0.02 && m < f + 0.02);
      for (const [i, { g, f }] of rang.entries()) {
        const sort = 0.014 * (de() - 0.35), c = patine(teinte, 0.66 + 0.5 * de()), l = (f - g) / 1.65;
        face(mat, c, [coin(g, sort, 0), coin(f, sort, 0), coin(f, sort, H), coin(g, sort, H)], l, H / 1.65);
        if (!pese(g) || !pese(f)) face(mat, c, [coin(g, sort, H), coin(f, sort, H), coin(f, -EP, H), coin(g, -EP, H)], l, EP / 1.65);
        const seule = (voisine: { g: number; f: number } | undefined, bout: number, sens: number) => {
          if (voisine && Math.abs((sens > 0 ? voisine.g : voisine.f) - bout) < 0.02) return;
          const pts = [coin(bout, sort, 0), coin(bout, -EP, 0), coin(bout, -EP, H), coin(bout, sort, H)];
          face(mat, patine(c, 0.8), sens > 0 ? pts : pts.reverse(), EP / 1.65, H / 1.65);
        };
        seule(rang[i - 1], g, -1);
        seule(rang[i + 1], f, 1);
      }
      // Le mortier remplit les joints, en retrait de la brique, d'un trait par suite de briques ; son revers ferme le conduit.
      for (let i = 0; i < rang.length;) {
        let fin = i;
        while (rang[fin + 1] && rang[fin + 1].g - rang[fin].f < 0.02) fin++;
        const [G, F] = [rang[i].g - 0.012, rang[fin].f + 0.012];
        face('mortar', joint, [coin(G, -0.014, -0.006), coin(F, -0.014, -0.006), coin(F, -0.014, pas - 0.006), coin(G, -0.014, pas - 0.006)], (F - G) / 1.65, H / 1.65);
        face(mat, patine(teinte, 0.4), [coin(F, -EP, 0), coin(G, -EP, 0), coin(G, -EP, H), coin(F, -EP, H)], (F - G) / 1.65, H / 1.65);
        i = fin + 1;
      }
      dessus[cote] = rang;
    }
    face('stone', 0x060504, [[x - w / 2 + EP, bas, z + d / 2 - EP], [x + w / 2 - EP, bas, z + d / 2 - EP], [x + w / 2 - EP, bas, z - d / 2 + EP], [x - w / 2 + EP, bas, z - d / 2 + EP]]);
    for (const [[a, b], [A, B]] of cotes) face(mat, MORTIER, [[x + a, bas, z + b], [x + A, bas, z + B], [x + A * (1 - 2 * EP / w), bas, z + B * (1 - 2 * EP / d)], [x + a * (1 - 2 * EP / w), bas, z + b * (1 - 2 * EP / d)]], 0.4, 0.1);
  });
  // Un cercle de fer retient ce qui penche, et une planche étaie l'angle.
  const y = bas - 0.2 - 0.25 * de(), e = 0.02;
  for (const [[a, b], [A, B]] of cotes) atelier.rod([x + a * (1 + e), y, z + b * (1 + e)], [x + A * (1 + e), y + 0.015 * (de() - 0.5), z + B * (1 + e)], 0.05, 0.022, 0x4a3a30, 'iron');
  const s = sin(cime) > 0 ? 1 : -1;
  atelier.rod([x - w * 0.32, bas - 0.62, z + s * (d / 2 + 0.03)], [x + w * 0.3, bas + 0.2 * de(), z + s * (d / 2 + 0.03)], 0.13, 0.03, patine(PLANCHE, 0.6 + 0.4 * de()), 'worn');
}

/** Le solin d'une souche délabrée de milieu (`X`, `Z`) : des bouts de tôle rouillée, dépareillés, qui bâillent ou manquent, sur le toit de cote `skin`. */
export function solinEnRuine(atelier: AtelierDeBati, { X, Z, w, d, skin }: { X: number; Z: number; w: number; d: number; skin: (u: number, v: number) => number }, graine: number) {
  const de = seedStream(hash32('solin', graine)), cotes = [[[-w / 2, d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [-w / 2, -d / 2]], [[-w / 2, -d / 2], [-w / 2, d / 2]]] as const;
  atelier.sculpture(() => {
    for (const [[a, b], [A, B]] of cotes) {
      const long = hypot(A - a, B - b), u = [(A - a) / long, (B - b) / long], n = [-u[1], u[0]];
      for (let s = -0.03; s < long;) {
        const fin = min(long + 0.03, s + 0.13 + 0.17 * de()), releve = 0.07 + 0.11 * de(), nappe = 0.07 + 0.1 * de(), baille = de() < 0.4 ? 0.02 + 0.05 * de() : 0.006, leve = de() < 0.4 ? 0.03 + 0.05 * de() : 0.045;
        /** Le point à `t` le long du côté, à `e` de la brique et `h` au-dessus du toit. */
        const au = (t: number, e: number, h: number): PointDeBati => { const p = X + a + u[0] * t + n[0] * e, q = Z + b + u[1] * t + n[1] * e; return [p, skin(p, q) + h, q]; };
        if (de() > 0.16) {
          const ton = patine(TOLE[floor(de() * TOLE.length)], 0.6 + 0.6 * de()), biais = 0.05 * (de() - 0.5), pli = [au(s, 0.012, 0.055), au(fin, 0.012, 0.055)], haut = [au(fin, baille, 0.055 + releve + biais), au(s, baille, 0.055 + releve)], bas = [au(s, nappe, leve), au(fin, nappe + biais, leve)];
          for (const pts of [[pli[0], pli[1], ...haut], [bas[0], bas[1], pli[1], pli[0]]]) {
            atelier.face('iron', ton, pts, 0.2, 0.1, de(), de());
            atelier.face('iron', patine(ton, 0.5), [...pts].reverse(), 0.2, 0.1, de(), de());
          }
        }
        s = fin - 0.015;
      }
    }
  });
}

/** La part des souches délabrées que remplace un tuyau. */
const TUYAUX = { legere: 0.7, forte: 0.92 };
const RAYON_DU_TUYAU_M = 0.17, FACETTES = 10;

/** Le tuyau de tôle qui fume à la place d'une souche délabrée, ou rien si elle a gardé ses briques : des viroles emboîtées de travers, un chapeau pointu qui penche, une chaîne et des fils de fer pour le tenir. Il sort du toit, ou d'un moignon de maçonnerie. Rend le point d'où il fume. */
export function tuyauEnRuine(atelier: AtelierDeBati, { X, Z, w, d, low, high, skin }: { X: number; Z: number; w: number; d: number; low: number; high: number; skin: (u: number, v: number) => number }, mat: string, teinte: number, degre: Delabrement, graine: number): PointDeBati | undefined {
  const de = seedStream(hash32('tuyau', graine)), { rod, face } = atelier;
  if (de() >= TUYAUX[degre]) return;
  const toit = skin(X, Z), r0 = RAYON_DU_TUYAU_M * (0.9 + 0.35 * de()), ton = () => patine(TOLE[floor(de() * TOLE.length)], 0.65 + 0.6 * de()), moignon = de() < 0.5;
  if (moignon) {
    const bas = toit + 0.18 + 0.2 * de();
    atelier.box(X, (low + bas) / 2, Z, w, bas - low, d, mat, teinte, 1.63);
    soucheEcroulee(atelier, { x: X, z: Z, w, d, bas, haut: bas + 0.3 }, mat, teinte, graine);
    solinEnRuine(atelier, { X, Z, w, d, skin }, graine);
  } else solinEnRuine(atelier, { X, Z, w: 2.1 * r0, d: 2.1 * r0, skin }, graine);

  // Son axe : droit à travers le toit, puis coudé, chaque virole dans son sens.
  const cap = 2 * PI * de(), haut = max(toit + 1.3, high + 0.15 + 0.5 * de()), axe: PointDeBati[] = [[X, moignon ? toit : low, Z], [X, toit + 0.35 + 0.25 * de(), Z]];
  for (let vers = cap, pente = 0.35 + 0.35 * de(); axe[axe.length - 1][1] < haut - 0.12;) {
    const [x, y, z] = axe[axe.length - 1], l = 0.3 + 0.28 * de();
    axe.push([x + l * sin(pente) * cos(vers), y + l * cos(pente), z + l * sin(pente) * sin(vers)]);
    // Le coude suivant ramène le tuyau vers sa souche.
    vers = Math.atan2(Z - axe[axe.length - 1][2], X - axe[axe.length - 1][0]) + 0.9 * (de() - 0.5);
    pente = 0.08 + 0.42 * de();
  }
  const sens = (p: PointDeBati, q: PointDeBati) => { const l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return p.map((v, k) => (q[k] - v) / l) as PointDeBati; };
  /** Un anneau de rayon `r` au travers de l'axe `u`, bosselé de `bosse`. */
  const anneau = (c: PointDeBati, u: PointDeBati, r: number, bosse = 0): PointDeBati[] => {
    const e = sens([0, 0, 0], [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]]), f: PointDeBati = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
    return Array.from({ length: FACETTES }, (_, i) => { const t = (2 * PI * i) / FACETTES, R = r * (1 - bosse * de()); return c.map((v, k) => v + R * (cos(t) * f[k] + sin(t) * e[k])) as PointDeBati; });
  };
  const manchon = (a: readonly PointDeBati[], b: readonly PointDeBati[], c: number, dedans = false) => { for (let i = 0; i < FACETTES; i++) { const j = (i + 1) % FACETTES, pts = [a[i], a[j], b[j], b[i]]; face('iron', c, dedans ? pts.reverse() : pts, 0.12, 0.4, i * 0.12, 0); } };
  const vers = (p: PointDeBati, u: PointDeBati, l: number) => p.map((v, k) => v + u[k] * l) as PointDeBati;
  atelier.sculpture(() => {
    for (let i = 1; i < axe.length; i++) {
      const [p, q] = [axe[i - 1], axe[i]], u = sens(p, q), r = r0 * (1 - 0.018 * i), c = ton(), pied = vers(p, u, -0.05), tete = vers(q, u, 0.05), milieu = p.map((v, k) => (v + q[k]) / 2) as PointDeBati, large = anneau(milieu, u, r, 0.12);
      manchon(anneau(pied, u, r * 1.05, 0.05), large, c);
      manchon(large, anneau(tete, u, r, 0.03), c);
      // Le collier de la virole, rivé de travers.
      if (i > 1) { const k = vers(p, u, 0.03 * de()); manchon(anneau(vers(k, u, -0.035), u, r * 1.12), anneau(vers(k, u, 0.035), u, r * 1.1), patine(c, 0.6)); }
      // Une pièce de tôle sur un trou de rouille.
      if (i > 1 && de() < 0.45) {
        const g = floor(de() * FACETTES), [bas, dessus] = [anneau(vers(p, u, 0.09), u, r * 1.09), anneau(vers(p, u, 0.22), u, r * 1.08)], pts = [0, 1, 2].map((k) => (g + k) % FACETTES), rouille = patine(TOLE[2], 0.8 + 0.5 * de());
        for (const k of [0, 1]) face('iron', rouille, [bas[pts[k]], bas[pts[k + 1]], dessus[pts[k + 1]], dessus[pts[k]]], 0.12, 0.13);
      }
    }
  });
  const n = axe.length - 1, bouche = axe[n], u = sens(axe[n - 1], bouche), bord = vers(bouche, u, 0.05), r = r0 * (1 - 0.018 * n);
  manchon(anneau(vers(bord, u, -0.3), u, r * 0.94), anneau(bord, u, r * 0.97), 0x17120f, true);
  // Le chapeau, de guingois sur ses pattes.
  const biais = sens([0, 0, 0], [u[0] + 0.3 * (de() - 0.5), u[1], u[2] + 0.3 * (de() - 0.5)]), sous = vers(bord, u, 0.13), rebord = anneau(sous, biais, r * 1.75, 0.08), pointe = vers(sous, biais, 0.24 + 0.1 * de()), tole = ton();
  for (let i = 0; i < FACETTES; i++) {
    const j = (i + 1) % FACETTES, c = patine(tole, 0.85 + 0.25 * de());
    face('iron', c, [rebord[i], rebord[j], pointe], 0.2, 0.3, i * 0.2, 0);
    face('iron', patine(tole, 0.4), [rebord[j], rebord[i], vers(sous, biais, 0.03)], 0.2, 0.3);
  }
  const pattes = anneau(vers(bord, u, -0.06), u, r * 1.03);
  for (const k of [0, 3, 7]) rod(pattes[k], vers(rebord[k], sens(rebord[k], sous), 0.4 * r), 0.03, 0.008, patine(tole, 0.7), 'iron');
  // Une chaîne le serre à mi-hauteur, des fils de fer l'amarrent au toit.
  const m = max(2, floor(n * 0.6)), noeud = axe[m], v = sens(axe[m - 1], noeud);
  for (let k = 0; k < 3; k++) { const tour = anneau(vers(noeud, v, -0.05 * k - 0.04), v, r0 * 1.16); tour.forEach((p, i) => { const q = tour[(i + 1) % FACETTES]; rod(p, q, i % 2 ? 0.034 : 0.016, i % 2 ? 0.016 : 0.034, 0x3d3934, 'iron'); }); }
  for (let k = 0, fils = 2 + floor(2 * de()); k < fils; k++) {
    const t = cap + PI + ((k - (fils - 1) / 2) * 2 * PI) / 3 + 0.4 * (de() - 0.5), loin = 0.9 + 0.7 * de(), a = X + loin * cos(t), b = Z + loin * sin(t), y = skin(a, b);
    if (y < noeud[1] - 0.2) rod(vers(noeud, v, -0.07), [a, y, b], 0.014, 0.014, 0x4a433a, 'iron');
  }
  return vers(bord, u, 0.06);
}
