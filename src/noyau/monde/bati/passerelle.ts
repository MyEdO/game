/** Une passerelle de vieux bois jetée d'une maison à celle d'en face, ou le palier d'une porte, sur ses poteaux, au repère d'un côté, la rue en +z. MyEdO/game#7949 */
import { escalierDePasserelle, porteDePasserelle } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { hash32, seedStream } from '../../../lib/hash';
import { CONTREMARCHE_M } from '../relief';
import type { Emprise } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import type { Delabrement } from './fenetresEnRuine';
import { LINGES, poseDesLoques } from './loques';
import { poserLesBardeaux } from './tuilesBranlantes';

export type Passerelle = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'passerelle' }>;
const { abs, ceil, floor, max, min, PI, round, sin } = Math;
const POUTRE = 0x5d4a38, PLANCHE = 0x857361, CORDE = 0xa08a66;
const GARDE_M = 1, PAS_DES_POTEAUX_M = 1.25;
/** La portée (m) au-delà de laquelle un chevalet porte le milieu du tablier. */
const SANS_CHEVALET_M = 6.5;

/** Le petit toit d'une porte de palier (m) : ce qu'il avance, ce qu'il descend, et ce qu'il laisse au-dessus de la porte. */
const TOIT_DE_PALIER_M = { avance: 1.05, pente: 0.62, jour: 0.22 };

/** Le tablier affleure `sol`, où ouvre la porte de la maison qui le porte ; `degre`, son délabrement. */
export function poserPasserelle(atelier: AtelierDeBati, p: Passerelle, sol: number, degre: Delabrement = 'legere') {
  const { box, rod } = atelier, loque = poseDesLoques(atelier);
  const { x, portee, largeurM: largeur, palier, graine } = p, de = seedStream(graine), demi = largeur / 2, creux = palier ? 0 : min(0.05, 0.009 * portee);
  /** Le dessus du tablier à `z` du mur, qui plie en son milieu. */
  const tablier = (z: number) => sol - 0.01 - creux * sin((PI * z) / portee);
  const poutre = (a: PointDeBati, b: PointDeBati, w: number, d: number, ton = 1) => rod(a, b, w, d, patine(POUTRE, ton), 'oak');
  /** Un brelage de corde autour d'un poteau. */
  const lier = (u: number, y: number, z: number, ep: number) => { for (let k = 0; k < 4; k++) box(u, y + 0.035 * k, z, ep + 0.03, 0.03, ep + 0.03, 'worn', patine(CORDE, 0.75 + 0.3 * de())); };

  // Les longerons, en deux bois aboutés, et leurs jambes de force.
  for (const s of [-1, 1]) {
    const u = x + s * (demi - 0.12), joint = portee * (0.42 + 0.16 * de()), y = (z: number) => tablier(z) - 0.17;
    poutre([u, y(0), -0.05], [u, y(joint + 0.3), joint + 0.3], 0.17, 0.21, 0.9);
    poutre([u + s * 0.05, y(joint - 0.3) - 0.03, joint - 0.3], [u + s * 0.05, y(portee), portee + 0.05], 0.16, 0.2, 0.75);
    const bras = min(1.5, 0.32 * portee);
    if (palier) {
      poutre([u + s * 0.05 * de(), -0.3, portee - 0.12], [u, y(portee) - 0.08, portee - 0.12], 0.2, 0.19, 0.85);
      poutre([u, max(0.1, sol - 1.1), portee - 0.14], [u, sol - 0.28, max(0.2, portee - 0.95)], 0.12, 0.12, 0.8);
    }
    for (const [mur, vers] of palier ? [] : [[0, 1], [portee, -1]] as const) {
      poutre([u, sol - 0.35 - bras, mur + vers * 0.04], [u, sol - 0.3, mur + vers * bras], 0.15, 0.15, 0.8 + 0.2 * de());
      box(u, sol - 0.45 - bras, mur + vers * 0.06, 0.24, 0.55, 0.12, 'oak', patine(POUTRE, 0.7));
    }
  }
  if (portee > SANS_CHEVALET_M) {
    const z = portee / 2, y = tablier(z) - 0.28;
    for (const s of [-1, 1]) poutre([x + s * (demi + 0.22), -0.3, z], [x + s * (demi - 0.1), y, z], 0.2, 0.2, 0.85);
    poutre([x - demi - 0.25, y, z], [x + demi + 0.25, y, z], 0.2, 0.2);
    poutre([x - demi - 0.1, 0.5, z + 0.1], [x + demi, y - 0.4, z + 0.1], 0.12, 0.08, 0.8);
  }
  // Le platelage : des planches de toutes les largeurs, de travers, fendues, et des manques où l'on voit la rue.
  for (let z = -0.02, manque = false; z < portee;) {
    const w = 0.17 + 0.12 * de(), fin = portee - z, au = min(w, fin), m = z + au / 2;
    manque = !manque && z > 0.9 && fin > 1 && de() < 0.13;
    if (!manque || de() < 0.45) {
      const biais = 0.07 * (de() - 0.5), [g, d] = [x - demi - 0.09 * de(), x + demi + 0.09 * de()], ton = 0.62 + 0.5 * de(), coupe = manque ? g + (d - g) * (0.3 + 0.25 * de()) : d;
      rod([g, tablier(m) - 0.025, m - biais], [coupe, tablier(m) - 0.025 - (manque ? 0.05 : 0), m + biais * (coupe - g) / (d - g)], 0.045, au - 0.02, patine(PLANCHE, ton), 'worn');
    }
    z += w;
  }
  // Les garde-corps : des poteaux qui penchent, une main courante en tronçons, une corde où elle manque.
  const escalier = escalierDePasserelle(p, sol), n = max(2, round(portee / PAS_DES_POTEAUX_M));
  for (const s of [-1, 1]) {
    const depart = escalier?.s === s ? escalier.pied.z + escalier.largeurM / 2 + 0.1 : 0.1, rang = floor(de() * n);
    const poteaux = Array.from({ length: n + 1 }, (_, i) => {
      const z = depart + ((portee - 0.1 - depart) * i) / n, u = x + s * (demi - 0.06), haut = GARDE_M + 0.16 * de(), penche = 0.09 * (de() - 0.5), gros = i % n ? 0.09 : 0.14;
      rod([u, tablier(z) - 0.3, z], [u + penche, tablier(z) + haut, z + 0.06 * (de() - 0.5)], gros, gros, patine(POUTRE, 0.8 + 0.35 * de()), 'oak');
      if (de() < 0.35) lier(u + 0.8 * penche, tablier(z) + GARDE_M - 0.14, z, gros);
      return { z, u: u + 0.9 * penche };
    });
    for (let i = 0; i < n; i++) {
      const [a, b] = [poteaux[i], poteaux[i + 1]], y = (o: { z: number }, h: number) => tablier(o.z) + h;
      if (i === rang && n > 2) {
        const au = (t: number): PointDeBati => [a.u + (b.u - a.u) * t, y(a, GARDE_M - 0.08) - 0.5 * t * (1 - t), a.z + (b.z - a.z) * t];
        for (let k = 0; k < 6; k++) rod(au(k / 6), au((k + 1) / 6), 0.04, 0.04, CORDE, 'worn');
      } else rod([a.u, y(a, GARDE_M - 0.03 * de()), a.z - 0.09], [b.u, y(b, GARDE_M - 0.09 * de()), b.z + 0.09], 0.1, 0.07, patine(PLANCHE, 0.7 + 0.4 * de()), 'worn');
      if (de() < 0.75) rod([a.u, y(a, 0.52), a.z], [b.u, y(b, 0.4 + 0.2 * de()), b.z], 0.035, 0.11, patine(PLANCHE, 0.6 + 0.4 * de()), 'worn');
    }
    // Une loque oubliée sur la main courante.
    if (de() < 0.7) {
      const { z, u } = poteaux[max(1, n - 1)], teinte = LINGES[floor(de() * LINGES.length)], l = 0.3 + 0.35 * de(), haut = tablier(z) + GARDE_M + 0.03;
      for (const cote of [-1, 1]) loque({ a: [u + cote * 0.06, haut, z - l / 2], b: [u + cote * 0.06, haut, z + l / 2], chute: 0.4 + 0.45 * de(), teinte, graine: hash32('garde', graine, s, cote) });
    }
  }
  if (palier) {
    const z = portee - 0.08;
    for (const [h, gros] of [[GARDE_M - 0.02, 0.1], [0.5, 0.05]]) rod([x - demi, tablier(z) + h - 0.05 * de(), z], [x + demi, tablier(z) + h - 0.05 * de(), z], gros, 0.09, patine(PLANCHE, 0.65 + 0.4 * de()), 'worn');
    petitToit();
  }
  if (escalier) {
    const { s, largeurM, pied, tete } = escalier, n = ceil(sol / CONTREMARCHE_M), giron = (tete.x - pied.x) / n, pas = sol / n, loin = pied.z + largeurM / 2;
    // Les limons, où les marches s'encastrent ; celui de la rue a perdu son aplomb.
    for (const z of [pied.z - largeurM / 2 + 0.06, loin - 0.05]) rod([pied.x, 0.02, z], [tete.x, sol - 0.18, z + 0.03 * (de() - 0.5)], 0.34, 0.13, patine(POUTRE, 0.8 + 0.2 * de()), 'oak');
    for (let i = 0; i < n; i++) {
      const u = pied.x + giron * (i + 0.5), y = pas * (i + 1) - 0.03, creuse = 0.05 * (de() - 0.5), deborde = 0.03 + 0.09 * de();
      // Une marche fendue en deux, l'autre creusée par les pas.
      const bouts: [number, number][] = de() < 0.2 ? [[pied.z - largeurM / 2, pied.z - 0.02], [pied.z + 0.03, loin + deborde]] : [[pied.z - largeurM / 2, loin + deborde]];
      for (const [a, b] of bouts) rod([u, y - 0.02 + 0.3 * creuse, a], [u, y - 0.02 - 0.02 * de() + 0.3 * creuse, b], 0.09, abs(giron) + 0.06 * de(), patine(PLANCHE, 0.62 + 0.5 * de()), 'worn');
      if (de() < 0.3) rod([u - s * giron * 0.3, y - pas * 0.55, pied.z - largeurM / 2], [u, y - pas * 0.55, loin - 0.04], pas * 0.7, 0.025, patine(POUTRE, 0.6), 'worn');
    }
    // La main courante, sur de gros poteaux de travers, le premier brelé de corde.
    const h = (t: number) => sol * t, jambes = max(2, round(abs(tete.x - pied.x) / 1.5));
    const tetes = Array.from({ length: jambes + 1 }, (_, i): PointDeBati => {
      const t = i / jambes, u = pied.x + (tete.x - pied.x) * t - (i ? 0 : -s * 0.05), penche = 0.1 * (de() - 0.5), gros = i ? 0.13 : 0.24, haut = h(t) + 0.95 + 0.12 * de();
      rod([u, i ? h(t) - 0.35 : -0.2, loin], [u + penche, haut, loin + 0.05 * (de() - 0.5)], gros, gros, patine(POUTRE, 0.85 + 0.3 * de()), 'oak');
      if (t > 0.35) rod([u, -0.2, loin - 0.05], [u, h(t) - 0.3, loin - 0.05], 0.13, 0.13, patine(POUTRE, 0.75 + 0.2 * de()), 'oak');
      if (!i) lier(u + 0.7 * penche, h(t) + 0.62, loin, gros);
      return [u + 0.9 * penche, haut - 0.08, loin];
    });
    for (let i = 0; i < jambes; i++) {
      rod(tetes[i], tetes[i + 1], 0.12, 0.11, patine(PLANCHE, 0.7 + 0.4 * de()), 'worn');
      if (de() < 0.7) rod(tetes[i].map((c, k) => (k === 1 ? c - 0.45 : c)) as PointDeBati, tetes[i + 1].map((c, k) => (k === 1 ? c - 0.4 - 0.2 * de() : c)) as PointDeBati, 0.1, 0.03, patine(PLANCHE, 0.6 + 0.4 * de()), 'worn');
    }
    // Un étai croisé sous la volée.
    rod([pied.x + (tete.x - pied.x) * 0.55, 0, loin - 0.08], [tete.x + s * 0.1, sol * 0.8, loin - 0.08], 0.11, 0.09, patine(POUTRE, 0.8), 'oak');
  }
  // Une porte de planches à chaque bout, ouverte contre son mur sur un gond qui lâche.
  const { largeurM, hauteurM } = porteDePasserelle(p);
  for (const [mur, vers, s] of ([[0, 1, escalier?.s === 1 ? 1 : -1], [portee, -1, 1]] as const).slice(0, palier ? 1 : 2)) {
    const z = mur + vers * 0.13, gond = x + s * (largeurM / 2 + 0.12), chute = 0.05 + 0.04 * de();
    for (let i = 0; i < 4; i++) {
      const u = gond + s * largeurM * ((i + 0.5) / 4), bas = sol + 0.05 - (chute * i) / 3;
      box(u, bas + (hauteurM - 0.12 * de()) / 2, z, largeurM / 4 - 0.012, hauteurM - 0.1 - 0.1 * de(), 0.045, 'worn', patine(PLANCHE, 0.6 + 0.4 * de()));
    }
    for (const v of [0.35, 1.6]) rod([gond, sol + v, z + vers * 0.04], [gond + s * largeurM, sol + v - chute, z + vers * 0.04], 0.13, 0.04, patine(POUTRE, 0.8), 'oak');
    // L'huisserie, plus vieille que la porte.
    for (const c of [-1, 1]) box(x + c * (largeurM / 2 + 0.07), sol + hauteurM / 2, mur + vers * 0.06, 0.16, hauteurM, 0.18, 'oak', patine(POUTRE, 0.85));
    rod([x - largeurM / 2 - 0.3, sol + hauteurM + 0.1, mur + vers * 0.07], [x + largeurM / 2 + 0.3, sol + hauteurM + 0.14, mur + vers * 0.07], 0.2, 0.22, POUTRE, 'oak');
  }

  /** L'auvent de bardeaux de la porte, sur ses deux corbeaux de travers. */
  function petitToit() {
    const { avance, pente, jour } = TOIT_DE_PALIER_M, bas = sol + porteDePasserelle(p).hauteurM + jour, l = Math.hypot(avance, pente), large = porteDePasserelle(p).largeurM / 2 + 0.42, penche = 0.09 * (de() - 0.5);
    const au = (s: number, t: number, n: number): PointDeBati => [x + s, bas + (pente * t + avance * n) / l + penche * s, avance + (pente * n - avance * t) / l];
    for (const s of [-1, 1]) {
      const u = s * (large - 0.12);
      poutre(au(u, -0.04, -0.09), au(u, l, -0.09), 0.12, 0.1, 0.8);
      poutre([x + u, bas - 0.5, 0.05], au(u, 0.32 * l, -0.14), 0.12, 0.1, 0.75 + 0.2 * de());
    }
    for (const t of [0.05, l - 0.12]) poutre(au(-large, t, -0.05), au(large, t, -0.05), 0.1, 0.09, 0.8);
    for (let t = 0; t < l - 0.05; t += 0.2) rod(au(-large, t + 0.1, -0.015), au(large, t + 0.1, -0.015), 0.02, 0.17 + 0.04 * de(), patine(PLANCHE, 0.45 + 0.3 * de()), 'worn');
    poserLesBardeaux(atelier, au, { s: [-large - 0.06, large + 0.06], t: [0, l], contient: (s, t) => abs(s) < large + 0.06 && t > -0.1 && t < l - 0.04 }, patine(PLANCHE, 0.7), degre, hash32('palier', graine));
  }
}
