/** L'estacade : un tablier de vieilles planches sur ses pieux croisés, entre ses garde-corps, qu'un escalier rejoint de la rue. MyEdO/game#7949 */
import type { PontonLibre } from '../../../data/schemas/grammaire/bati';
import { dansLeContour, normalesDeCoupe } from '../../../geometry/contour';
import { ESCALIER_D_ESTACADE } from '../../../lib/escalierDEstacade';
import { hash32, seedStream } from '../../../lib/hash';
import { CONTREMARCHE_M } from '../relief';
import { patine, type AtelierDeBati, type PointDeBati } from './atelier';
import { escaliersEnRuine } from './escaliersEnRuine';
import type { SolFluvial } from './ouvragesFluviaux';

type Point = { x: number; y: number };
const { atan2, ceil, hypot, max, round } = Math;
const PIEU = 0x54443a, PLANCHE = 0x7d6a55;
/** L'écart (m) visé entre deux chevalets, et ce que leurs pieux s'écartent au pied. */
const CHEVALET_M = 2.6, FRUIT_M = 0.24;
/** Ce que le garde-corps rentre du bord, le pas (m) où il se lit, et l'écart au-delà du bord où un autre ouvrage l'ouvre. */
const RETRAIT_M = 0.07, PAS_M = 0.25, AU_DELA_M = 0.35;
/** L'écart de niveau (m) qu'un pas franchit d'un ouvrage à l'autre. */
const DE_PLAIN_PIED_M = 0.3;
/** La part des planches manquantes. */
const MANQUES = { legere: 0.03, forte: 0.12 };

const entre = (p: Point, q: Point, t: number): Point => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
const vers = (p: Point, q: Point) => { const l = hypot(q.x - p.x, q.y - p.y); return { l, x: (q.x - p.x) / l, y: (q.y - p.y) / l }; };

/** Le tablier d'une estacade, ses escaliers ôtés, et chacun d'eux, de la rue à sa tête. */
function partiesDe({ passerelle, hauteurM = 0, marches }: PontonLibre) {
  const axe = passerelle.map(({ x, z }) => ({ x, y: z })), volees: { pied: Point; tete: Point }[] = [], long = hauteurM * ESCALIER_D_ESTACADE;
  if (marches && marches !== 'arrivee') { const [p, q] = axe, { l } = vers(p, q); axe[0] = entre(p, q, long / l); volees.push({ pied: p, tete: axe[0] }); }
  if (marches && marches !== 'depart') { const n = axe.length - 1, p = axe[n], q = axe[n - 1], { l } = vers(p, q); axe[n] = entre(p, q, long / l); volees.push({ pied: p, tete: axe[n] }); }
  return { axe, volees };
}

/** Les sols de l'estacade `t` : son tablier, puis ses escaliers. */
export function solsDeLEstacade(t: PontonLibre): SolFluvial[] {
  const { axe, volees } = partiesDe(t), coupe = normalesDeCoupe(axe), r = t.largeurM / 2, hauteur = t.hauteurM ?? 0;
  if ('erreur' in coupe) throw new Error('L’estacade doit relier deux points distincts, sans demi-tour.');
  const flanc = (s: number) => axe.map((p, i) => ({ x: p.x + s * r * coupe.normales[i].x, y: p.y + s * r * coupe.normales[i].y }));
  return [{ contour: [...flanc(1), ...flanc(-1).reverse()], hauteur }, ...volees.map(({ pied, tete }): SolFluvial => {
    const u = vers(pied, tete), n = { x: -u.y * r, y: u.x * r };
    return { contour: [{ x: pied.x + n.x, y: pied.y + n.y }, { x: tete.x + n.x, y: tete.y + n.y }, { x: tete.x - n.x, y: tete.y - n.y }, { x: pied.x - n.x, y: pied.y - n.y }],
      hauteur: 0, rampe: { de: pied, a: tete, hauteur } };
  })];
}

/** Dresse l'estacade `t` ; son garde-corps s'ouvre sur les `autres` ouvrages qu'elle rejoint. */
export function poserEstacade(a: AtelierDeBati, t: PontonLibre, autres: readonly SolFluvial[]) {
  const { axe, volees } = partiesDe(t), hauteur = t.hauteurM ?? 0, r = t.largeurM / 2, degre = t.estacade!, graine = hash32('estacade', t.id), de = seedStream(graine);
  const joints = [...autres, ...solsDeLEstacade(t).slice(1)];
  const hauteurAu = (p: Point, { hauteur: h, rampe }: SolFluvial) => {
    if (!rampe) return h;
    const u = vers(rampe.de, rampe.a);
    return h + (rampe.hauteur - h) * ((p.x - rampe.de.x) * u.x + (p.y - rampe.de.y) * u.y) / u.l;
  };
  const poutre = (p: PointDeBati, q: PointDeBati, w: number, ep: number, ton = 1) => a.rod(p, q, w, ep, patine(PIEU, ton * (0.85 + 0.3 * de())), 'oak');
  const travees = axe.slice(1).map((q, i) => ({ p: axe[i], q, u: vers(axe[i], q) }));
  /** Le repère de la travée qui part de `p` vers `u`, et le point du plan où il pose le sien. */
  const poser = (p: Point, u: Point) => { a.base(p.x, p.y, atan2(u.y, u.x)); return (x: number, z: number): Point => ({ x: p.x + u.x * x - u.y * z, y: p.y + u.y * x + u.x * z }); };
  /** Une planche ou une rampe se prolonge au coude jusqu'à sa bissectrice, du côté `s`. */
  const coude = (i: number, s: number) => {
    const [g, d] = [travees[i - 1]?.u, travees[i]?.u];
    if (!g || !d) return 0;
    return s * r * (g.x * d.y - g.y * d.x) / (1 + g.x * d.x + g.y * d.y);
  };
  for (const [i, { p, u }] of travees.entries()) {
    const auPlan = poser(p, u), garde = escaliersEnRuine(a, degre, hash32('garde', graine, i));
    const [de0, a0] = [(z: number) => coude(i, z / r), (z: number) => u.l - coude(i + 1, z / r)];
    // Les longerons et le platelage, ses planches de toutes les largeurs, de travers, et ses manques.
    for (const s of [-1, 1]) poutre([de0(s * r), hauteur - 0.17, s * (r - 0.16)], [a0(s * r), hauteur - 0.17, s * (r - 0.16)], 0.18, 0.2);
    const [debut, fin] = [Math.min(de0(r), de0(-r)), max(a0(r), a0(-r))];
    for (let x = debut, manque = false; x < fin - 0.03;) {
      const w = 0.15 + 0.13 * de(), l = Math.min(w, fin - x), m = x + l / 2, biais = 0.05 * (de() - 0.5), ton = patine(PLANCHE, 0.55 + 0.5 * de());
      manque = !manque && x > 0.6 && fin - x > 0.8 && de() < MANQUES[degre];
      // Au coude, une planche s'arrête à la bissectrice.
      const tient = (z: number) => m >= de0(z) && m <= a0(z), zs = Array.from({ length: 13 }, (_, k) => -r + (k * r) / 6).filter(tient);
      if (zs.length > 1 && (!manque || de() < 0.4)) {
        const g = zs[0] - (zs[0] === -r ? 0.07 * de() : 0), d = zs[zs.length - 1] + (zs[zs.length - 1] === r ? 0.07 * de() : 0), coupe = manque ? g + (d - g) * (0.35 + 0.3 * de()) : d;
        a.rod([m - biais, hauteur - 0.03 - 0.008 * de(), g], [m + biais, hauteur - 0.03 - (manque ? 0.04 : 0.008 * de()), coupe], 0.05, l - 0.014, ton, 'worn');
      }
      x += w;
    }
    // Les chevalets : deux pieux qui s'écartent au pied, leur chapeau, leurs croix.
    const n = max(1, round(u.l / CHEVALET_M));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const x = 0.12 + ((u.l - 0.24) * k) / n, haut = hauteur - 0.3, pied = r - 0.12 + FRUIT_M;
      for (const s of [-1, 1]) poutre([x + 0.05 * (de() - 0.5), -0.4, s * pied], [x, haut, s * (r - 0.14)], 0.2, 0.2);
      poutre([x, haut, -r - 0.12], [x, haut, r + 0.12], 0.2, 0.2);
      if (hauteur > 1.2) {
        poutre([x + 0.12, 0.25, -pied + 0.05], [x + 0.12, haut - 0.12, r - 0.2], 0.13, 0.07);
        poutre([x - 0.12, 0.25, pied - 0.05], [x - 0.12, haut - 0.12, -r + 0.2], 0.13, 0.07);
      }
      if (k < n) for (const s of [-1, 1]) {
        const X = 0.12 + ((u.l - 0.24) * (k + 1)) / n, z = (y: number) => s * (r + 0.02 + (FRUIT_M * (haut - y)) / haut);
        const [bas, tete] = [0.3, haut - 0.1];
        if ((k + (s > 0 ? 1 : 0)) % 2) poutre([x, bas, z(bas)], [X, tete, z(tete)], 0.13, 0.06);
        else poutre([x, tete, z(tete)], [X, bas, z(bas)], 0.13, 0.06);
      }
    }
    // Le garde-corps, ouvert où l'on passe de plain-pied à un autre ouvrage.
    const cote = (g: Point, d: Point, dehors: Point) => {
      const v = vers(g, d), pas = max(1, ceil(v.l / PAS_M)), ouvert = (k: number) => {
        const m = entre(g, d, (k + 0.5) / pas), ici = auPlan(m.x + AU_DELA_M * dehors.x, m.y + AU_DELA_M * dehors.y);
        return joints.some((o) => dansLeContour(ici, o.contour) && Math.abs(hauteurAu(ici, o) - hauteur) < DE_PLAIN_PIED_M);
      };
      for (let k = 0; k < pas;) {
        if (ouvert(k)) { k++; continue; }
        const depart = k;
        while (k < pas && !ouvert(k)) k++;
        garde.rampe(entre(g, d, depart / pas), entre(g, d, k / pas), hauteur, hauteur);
      }
    };
    const bord = r - RETRAIT_M;
    for (const s of [-1, 1]) cote({ x: de0(s * r) + 0.04, y: s * bord }, { x: a0(s * r) - 0.04, y: s * bord }, { x: 0, y: s });
    if (!i) cote({ x: 0.05, y: -bord }, { x: 0.05, y: bord }, { x: -1, y: 0 });
    if (i === travees.length - 1) cote({ x: u.l - 0.05, y: -bord }, { x: u.l - 0.05, y: bord }, { x: 1, y: 0 });
  }
  for (const [i, { pied, tete }] of volees.entries()) {
    const u = vers(pied, tete), ruine = escaliersEnRuine(a, degre, hash32('volee', graine, i));
    poser(pied, u);
    const bois = { longueur: u.l, marches: ceil(hauteur / CONTREMARCHE_M), bas: 0, haut: hauteur, largeur: t.largeurM - 0.1 };
    ruine.limons(bois);
    ruine.marches(bois);
    for (const s of [-1, 1]) {
      ruine.rampe({ x: 0.1, y: s * (r - RETRAIT_M) }, { x: u.l - 0.05, y: s * (r - RETRAIT_M) }, 0.15, hauteur);
      poutre([u.l * 0.55, -0.4, s * (r - 0.1)], [u.l * 0.55, hauteur * 0.55 - 0.15, s * (r - 0.14)], 0.16, 0.16);
    }
  }
}
