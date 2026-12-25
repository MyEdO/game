/**
 * LE PONT D'UBERSREIK : la voie, les jours et les piles suivent une seule
 * fonction de l'abscisse, que lisent aussi les pas. Ses reliefs viennent du POC (`reliefsDuPont.ts`). MyEdO/game#7264
 */
import type { pontonLibreSchema } from '../../../data/schemas/grammaire/bati';
import type { z } from 'zod';
import type { AtelierDeBati, FeuDuBati, PointDeBati, UvDeBati } from './atelier';
import { clef, entrelacs, fenetreGeminee, pilastre, pileCentrale, treillis, type Tailleur } from './reliefsDuPont';

type PontonLibre = z.output<typeof pontonLibreSchema>;
type Point = { x: number; y: number };
type Hauteur = (s: number) => number;
/** Un jour à pans coupés centré sur `c` : plat jusqu'à `epaule` à la hauteur `haut`, il descend à `naissance` au bord `demi`. */
interface Jour { c: number; demi: number; epaule: number; haut: number; naissance: number; cadre: number; grand?: boolean }

const DEUX = [-1, 1] as const;
/** La rampe (m) d'un bout au sommet, et le raccord parabolique de ses deux bouts. */
const RAMPE = 52, RACCORD = 7;
/** La demi-largeur du parement au POC, d'où s'écarte celle du pont posé ; le trottoir et le parapet en dedans. */
const PAREMENT = 7.7, PARAPET = 7.07, TROTTOIR = 5.05;
/** Le fond d'une alcôve de la pile centrale, depuis l'axe, et le pied noyé de tout ce qui monte du fleuve (m). */
const FOND = 2.7, LIT = -3.2;
const PAVE = 0.11;

const SOMBRE = 0x2c3133, MUR = 0x596365, VENTRE = 0x3d4446, CENDRE = 0x7d8584, CLAIR = 0x9a9c9c, FER = 0x3e382e, NOIR = 0x171913;
/** Le bourrelet du parapet, en coupe : saillie et hauteur au-dessus de la voie. */
const BOURRELET = [[0, -1.02], [0.46, -0.92], [0.86, -0.52], [1.02, 0.05], [0.9, 0.62], [0.52, 1.0], [0, 1.1]];
/** Les becs, d'une pile à l'autre : saillie depuis l'axe, et écart au milieu de la pile. */
const BEC_CENTRAL = [[6, -12.4], [11, -12.4], [16.2, -8.6], [18.5, -4], [18.5, 4], [16.2, 8.6], [11, 12.4], [6, 12.4]];
const BEC_DE_RIVE = [[6, -9.3], [10.6, -9.3], [13.2, -6.6], [13.2, 6.6], [10.6, 9.3], [6, 9.3]];

/** Le profil d'un pont long de `longueur`, dont la voie culmine à `sommet`. */
export function profilDuPont(longueur: number, sommet: number) {
  const pente = sommet / RAMPE, milieu = longueur / 2;
  const voie: Hauteur = (s) => {
    const d = Math.min(s, longueur - s);
    if (d <= 0) return 0;
    if (d < RACCORD) return (pente * d * d) / (2 * RACCORD);
    if (d <= RAMPE) return pente * (d - RACCORD / 2);
    return d < RAMPE + RACCORD ? sommet - (pente * (RAMPE + RACCORD - d) ** 2) / (2 * RACCORD) : sommet;
  };
  const deRive: Jour[] = [
    { c: 17.6, demi: 2.5, epaule: 1.1, haut: 2.35, naissance: 1.2, cadre: 0.5 },
    { c: 27.4, demi: 3.1, epaule: 1.4, haut: 4.6, naissance: 2.9, cadre: 0.7 },
    { c: milieu - 23.25, demi: 11, epaule: 5.2, haut: sommet - 6.3, naissance: sommet - 11.7, cadre: 1.5, grand: true },
  ];
  const jours = [...deRive, ...deRive.map((j) => ({ ...j, c: longueur - j.c })).reverse()];
  const alcove: Jour = { c: milieu, demi: 6, epaule: 3, haut: sommet - 8.9, naissance: sommet - 12.5, cadre: 1.1 };
  const dans = (j: Jour, s: number) => Math.abs(s - j.c) < j.demi;
  /** La hauteur du jour `j` en `s`, bords compris. */
  const sous = ({ c, demi, epaule, haut, naissance }: Jour, s: number) => haut - (haut - naissance) * Math.min(1, Math.max(0, (Math.abs(s - c) - epaule) / (demi - epaule)));
  const coupes = [0, milieu, longueur, ...[...jours, alcove].flatMap(({ c, demi, epaule }) => DEUX.flatMap((g) => [c + g * demi, c + g * epaule, c + g * (demi + epaule) / 2]))];
  for (let i = 0; i <= RACCORD; i++) for (const s of [i, RAMPE + i]) coupes.push(s, longueur - s);
  const stations = [...new Set(coupes.map((s) => Math.round(s * 1000) / 1000))].sort((a, b) => a - b);
  const bandes = stations.slice(1).map((v, i) => {
    const u = stations[i], m = (u + v) / 2;
    return { u, v, jour: jours.find((j) => dans(j, m)), niche: dans(alcove, m) };
  });
  const [, petit, grand] = deRive, rive = (petit.c + petit.demi + grand.c - grand.demi) / 2;
  return { voie, jours, alcove, sous, bandes, milieu, rives: [rive, longueur - rive] as const };
}

/** Bâtit le `pont` : sa voie praticable, une bande par station, et les pleins que son ventre et ses piles opposent au corps. */
export function batirLePont(atelier: AtelierDeBati, pont: PontonLibre) {
  const [depart, arrivee] = pont.passerelle, longueur = Math.hypot(arrivee.x - depart.x, arrivee.z - depart.z);
  const cap = Math.atan2(arrivee.z - depart.z, arrivee.x - depart.x) - Math.PI / 2, large = pont.largeurM / 2 - PAREMENT;
  const { voie, jours, alcove, sous, bandes, milieu, rives } = profilDuPont(longueur, pont.hauteurM!);
  const auReleve = (x: number, s: number): Point => ({ x: depart.x + Math.cos(cap) * x - Math.sin(cap) * s, y: depart.z + Math.sin(cap) * x + Math.cos(cap) * s });
  let origine = 0;
  /** Les émissions qui suivent partent de l'abscisse `s`, que rangent les tranches du bâti. */
  const partir = (s: number) => {
    origine = s;
    const { x, y } = auReleve(0, s);
    atelier.base(x, y, cap);
  };
  /** Ce qui est d'un côté du pont s'en écarte avec sa largeur ; ce qui le traverse s'élargit d'autant. */
  const ecarter = (x: number) => x + Math.sign(x) * large;
  const face: Tailleur['face'] = (m, c, points, u, v, uv) =>
    atelier.face(m, c, points.map(([x, y, s]): PointDeBati => [ecarter(x), y, s - origine]), u, v, 0, 0, uv);
  const box: Tailleur['box'] = (x, y, s, w, h, d, m, c, echelle) => atelier.box(ecarter(x), y, s - origine, x ? w : w + 2 * large, h, d, m, c, echelle);
  const cyl = (x: number, y: number, s: number, r: number, h: number, m: string, c: number, haut?: number, n?: number) =>
    atelier.cyl(ecarter(x), y, s - origine, r, h, m, c, haut, n);
  const feu = (x: number, y: number, s: number, ton: FeuDuBati['ton']) => atelier.feu(ecarter(x), y, s - origine, ton);
  const taille: Tailleur = { face, box };
  const sculpter = (s: number, tailler: () => void) => { partir(s); atelier.sculpture(tailler); };

  /** Un pan debout à `x`, de `u` à `v`, entre les courbes `bas` et `haut`. */
  const pan = (x: number, u: number, v: number, bas: Hauteur, haut: Hauteur, m: string, c: number) => {
    const p: PointDeBati[] = [[x, bas(u), u], [x, bas(v), v], [x, haut(v), v], [x, haut(u), u]];
    face(m, c, p, 1, 1, p.map(([, y, s]): UvDeBati => [s / 3.45, y / 3.45]));
  };
  /** Une bande qui suit la courbe `y` de `x` à `X`. */
  const bande = (u: number, v: number, y: Hauteur, x: number, X: number, m: string, c: number, Y = y) =>
    face(m, c, [[x, y(u), u], [X, Y(u), u], [X, Y(v), v], [x, y(v), v]], Math.max(0.1, Math.hypot(X - x, Y(u) - y(u)) / 3.45), Math.hypot(v - u, y(u) - y(v)) / 3.45);
  /** Un mur en travers à l'abscisse `s`, de `x` à `X` et de `bas` à `haut`. */
  const refend = (s: number, x: number, X: number, bas: number, haut: number, c: number) =>
    face('stone', c, [[x, bas, s], [X, bas, s], [X, haut, s], [x, haut, s]], Math.abs(X - x) / 3.45, (haut - bas) / 3.45);
  const route = (u: number, v: number, x: number, X: number, m: string, c: number, dy: number, echelle: number) => {
    const p: PointDeBati[] = [[x, voie(u) + dy, u], [X, voie(u) + dy, u], [X, voie(v) + dy, v], [x, voie(v) + dy, v]];
    face(m, c, p, 1, 1, p.map(([a, , b]): UvDeBati => [a / echelle, b / echelle]));
  };
  const losange = (x: number, s: number, y: number, r: number, h: number, m: string, c: number) => face(m, c, [[x, y, s - r], [x, y + h, s], [x, y, s + r], [x, y - h, s]], 1, 1);

  const troncon = ({ u, v, jour, niche }: (typeof bandes)[number]) => {
    partir((u + v) / 2);
    route(u, v, -7.12, 7.12, 'fieldstone', 0xb9a892, 0, 3.45);
    const creux = jour ?? (niche ? alcove : undefined), dessous: Hauteur = creux ? (s) => sous(creux, s) : () => LIT;
    for (const f of DEUX) {
      route(u, v, f * 4.79, f * TROTTOIR, 'stone', SOMBRE, 0.012, 1.48);
      route(u, v, f * TROTTOIR, f * 7.1, 'brick', 0xaaa593, 0.052, 2.72);
      pan(f * TROTTOIR, u, v, voie, (s) => voie(s) + 0.055, 'stone', CENDRE);
      route(u, v, f * TROTTOIR, f * 5.26, 'stone', CLAIR, 0.059, 1.8);
      pan(f * PARAPET, u, v, voie, (s) => voie(s) + 1.1, 'stone', CENDRE);
      bande(u, v, (s) => voie(s) + 1.1, f * PARAPET, f * PAREMENT, 'stone', CLAIR);
      pan(f * PAREMENT, u, v, dessous, (s) => voie(s) - 0.9, 'stone', MUR);
      BOURRELET.slice(1).forEach(([d, h], i) => {
        const [e, k] = BOURRELET[i];
        bande(u, v, (s) => voie(s) + k, f * (PAREMENT + e), f * (PAREMENT + d), 'stone', i < 2 ? CENDRE : CLAIR, (s) => voie(s) + h);
      });
      if (niche) {
        bande(u, v, dessous, f * FOND, f * PAREMENT, 'stone', VENTRE);
        pan(f * FOND, u, v, () => LIT, dessous, 'stone', VENTRE);
      }
    }
    if (jour) bande(u, v, dessous, -PAREMENT, PAREMENT, 'stone', VENTRE);
  };

  /** Le tour d'un jour, écarté de lui de `e`. */
  const tour = ({ c, demi, epaule, haut, naissance }: Jour, e: number): (readonly [number, number])[] => {
    const biais = Math.atan2(haut - naissance, demi - epaule), a = e * Math.tan(biais / 2), b = e * Math.tan((Math.PI / 2 - biais) / 2);
    const droite = [[demi + e, LIT], [demi + e, naissance + b], [epaule + a, haut + e]] as const;
    return [...droite.map(([d, y]) => [c - d, y] as const), ...[...droite].reverse().map(([d, y]) => [c + d, y] as const)];
  };
  /** Un rouleau de l'encadrement, de `e` à `E` du jour, en saillie sur le parement. */
  const rouleau = (f: number, j: Jour, e: number, E: number, saillie: number, c: number) => {
    const a = tour(j, e), b = tour(j, E), x = f * (PAREMENT - 0.02), X = f * (PAREMENT + saillie);
    for (let i = 1; i < a.length; i++) {
      const [p, q, P, Q] = [a[i - 1], a[i], b[i - 1], b[i]], long = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.4;
      face('stone', c, [[X, p[1], p[0]], [X, q[1], q[0]], [X, Q[1], Q[0]], [X, P[1], P[0]]], long, (E - e) / 2.4);
      for (const [g, h, t] of [[p, q, SOMBRE], [P, Q, CLAIR]] as const) face('stone', t, [[x, g[1], g[0]], [X, g[1], g[0]], [X, h[1], h[0]], [x, h[1], h[0]]], saillie / 2.4, long);
    }
  };
  const encadrer = (j: Jour) => {
    partir(j.c);
    for (const f of DEUX) {
      rouleau(f, j, 0, j.cadre * 0.52, 0.34 + j.cadre * 0.22, 0x686f75);
      rouleau(f, j, j.cadre * 0.52, j.cadre, 0.14 + j.cadre * 0.14, 0x4d5559);
    }
  };

  /** Les piédroits d'un jour, sa clef pendante et ses deux gardiens. */
  const percer = (j: Jour) => {
    partir(j.c);
    for (const g of DEUX) refend(j.c + g * j.demi, -PAREMENT, PAREMENT, LIT, j.naissance, VENTRE);
    encadrer(j);
    if (!j.grand) return;
    box(0, j.haut - 0.55, j.c, 17.4, 1.5, 4.1, 'stone', SOMBRE);
    const large = j.c < milieu ? 1 : -1;
    for (const f of DEUX) {
      sculpter(j.c, () => clef(taille, f, j.c, voie(j.c)));
      for (const [d, y] of [[8.9, 3.95], [-13.9, 4.6]]) { const s = j.c + large * d; sculpter(s, () => treillis(taille, f, s, voie(s) - y)); }
      for (const [d, y] of [[5, 3.35], [-17.1, 4]]) { const s = j.c + large * d; sculpter(s, () => fenetreGeminee(taille, f, s, voie(s) - y)); }
    }
  };
  const orner = () => {
    for (const g of DEUX) {
      const nu = alcove.c + g * alcove.demi;
      partir(nu);
      for (const f of DEUX) refend(nu, f * FOND, f * PAREMENT, LIT, alcove.naissance, VENTRE);
    }
    encadrer(alcove);
    for (const f of DEUX) {
      const bas = alcove.haut + alcove.cadre + 0.2, haut = pont.hauteurM! - 1;
      partir(milieu);
      box(f * (PAREMENT + 0.14), (bas + haut) / 2, milieu, 0.5, haut - bas, 9.8, 'stone', 0x5f5c55);
      for (const g of DEUX) box(f * (PAREMENT + 0.24), (bas + haut) / 2, milieu + g * 4.9, 0.62, haut - bas, 0.42, 'stone', CENDRE);
      sculpter(milieu, () => pileCentrale(taille, f, milieu, pont.hauteurM!));
      for (const t of [(s: number) => s, (s: number) => longueur - s]) {
        const tresse = (s: number, y: number, h: number, w: number) => sculpter(s, () => entrelacs(taille, f, s, y, h, w, PAREMENT + 0.16));
        tresse(t(22.4), 0.9, voie(22.4) - 2.3, 1.3);
        tresse(t(33.4), 3.5, voie(33.4) - 5, 1.7);
        sculpter(t(37.7), () => pilastre(taille, f, t(37.7), voie(37.7) - 1.3));
        sculpter(t(33.4), () => fenetreGeminee(taille, f, t(33.4), 1.2));
      }
    }
  };

  /** Les dalles, les losanges de bronze, les lanternes et les feux du parapet. */
  const garnir = () => {
    const n = Math.round(longueur / 1.5), pas = longueur / n;
    for (let j = 0; j <= n; j++) {
      const s = j * pas, y = voie(s);
      partir(s);
      for (const f of DEUX) {
        if (j > 0 && j < n) {
          bande(s - 0.012, s + 0.012, (v) => voie(v) + 0.055, f * 5.26, f * 6.82, 'stone', SOMBRE);
          if (y > 2) for (const g of [-0.375, 0.375]) box(f * (PAREMENT + 0.24), voie(s + g) - 1.3, s + g, 0.5, 0.5, 0.42, 'stone', CENDRE);
          if (j % 2) for (const [dx, r, h, m, c] of [[0, 0.42, 0.252, 'stone', 0x55554a], [0.007, 0.342, 0.185, 'iron', 0x917143], [0.016, 0.237, 0.119, 'stone', SOMBRE]] as const) {
            losange(f * (7.034 - dx), s, y + 0.532, r, h, m, c);
          }
        }
        if (j % 10 && !(j % 2) && y > 9) atelier.sculpture(() => {
          cyl(f * 8, y + 1, s, 0.13, 0.42, 'iron', FER, 0.27, 6);
          cyl(f * 8, y + 1.4, s, 0.22, 0.62, 'glow', 0xffa53c, 0.03, 6);
          feu(f * 8, y + 1.45, s, 'flamme');
        });
        if (j % 10) continue;
        box(f * 7.61, y + 0.77, s, 1.13, 1.64, 1.18, 'stone', CENDRE);
        box(f * 7.61, y + 1.63, s, 1.42, 0.25, 1.44, 'stone', CLAIR);
        cyl(f * 7.61, y + 1.74, s, 0.186, 0.52, 'iron', FER, 0.25);
        box(f * 7.61, y + 2.53, s, 0.39, 0.64, 0.39, 'glow', 0xffc478);
        feu(f * 7.61, y + 2.53, s, 'lanterne');
        for (const i of DEUX) for (const q of DEUX) box(f * 7.61 + i * 0.21, y + 2.53, s + q * 0.21, 0.035, 0.67, 0.035, 'flat', NOIR);
        for (const i of [-1, 0, 1]) box(f * 7.61, y + 2.53 + 0.308 * i, s, 0.46, 0.031, 0.46, 'flat', NOIR);
        cyl(f * 7.61, y + 2.86, s, 0.49, 0.59, 'iron', FER, 0.05, 4);
      }
    }
  };
  /** Le bec d'une pile en `s`, d'un côté du pont : son parement évasé, ses nervures et son pavé. */
  const bec = (s: number, f: number, bord: readonly (readonly number[])[]) => {
    partir(s);
    const p = (i: number, r: number, y: number): PointDeBati => [f * bord[i][0] * r, y, s + bord[i][1] * r];
    for (let i = 1; i < bord.length; i++) {
      const l = Math.hypot(bord[i][0] - bord[i - 1][0], bord[i][1] - bord[i - 1][1]) / 3;
      for (const [y, Y, r, R, c] of [[LIT - 0.6, -0.4, 1.07, 1, MUR], [-0.4, PAVE, 1.02, 1.02, CLAIR]]) face('stone', c, [p(i - 1, r, y), p(i, r, y), p(i, R, Y), p(i - 1, R, Y)], l, (Y - y) / 3);
      face('stone', CENDRE, [p(i - 1, 1.02, PAVE), p(i, 1.02, PAVE), [f * 6, PAVE, s]], 2, 2);
    }
    for (let i = 1; i < bord.length - 1; i++) {
      const [a, b] = [p(i, 1.01, PAVE - 0.2), p(i, 1.11, LIT)].map(([x, y, t]): PointDeBati => [ecarter(x), y, t - origine]);
      atelier.rod(a, b, 0.62, 0.62, CLAIR, 'stone');
    }
    return bord.map(([x, t]) => auReleve(f * (x + large), s + t));
  };

  atelier.rattacher(pont.id, null, 'masse');
  bandes.forEach(troncon);
  jours.forEach(percer);
  orner();
  garnir();
  const becs = DEUX.flatMap((f) => [bec(milieu, f, BEC_CENTRAL), ...rives.map((s) => bec(s, f, BEC_DE_RIVE))]);

  const demi = PARAPET + large, bord = PAREMENT + large, fond = FOND + large;
  const rectangle = (u: number, v: number, x: number, X: number) => [auReleve(x, u), auReleve(X, u), auReleve(X, v), auReleve(x, v)];
  return {
    sols: [
      ...bandes.map(({ u, v }) => ({ contour: rectangle(u, v, -demi, demi), hauteur: voie(u), rampe: { de: auReleve(0, u), a: auReleve(0, v), hauteur: voie(v) } })),
      ...becs.map((contour) => ({ contour, hauteur: PAVE })),
    ],
    pleins: [
      ...bandes.flatMap(({ u, v, jour, niche }) => {
        const creux = jour ?? (niche ? alcove : undefined), haut = Math.min(voie(u), voie(v)), crete = Math.max(voie(u), voie(v)) + 1.1;
        return [
          { contour: rectangle(u, v, -bord, bord), bas: creux ? Math.min(sous(creux, u), sous(creux, v)) : LIT, haut },
          ...(niche ? [{ contour: rectangle(u, v, -fond, fond), bas: LIT, haut }] : []),
          ...DEUX.map((f) => ({ contour: rectangle(u, v, f * demi, f * (bord + 1)), bas: haut, haut: crete })),
        ];
      }),
    ],
  };
}
