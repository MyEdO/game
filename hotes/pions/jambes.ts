/** LES JAMBES D'UNE FIGURINE DE FACE : celle de chaque côté et ce qui les relie, séparés dans leur dessin commun. MyEdO/game#7981 */
import { aplati, boite, pointsDe } from './aplat';
import type { Point } from '../kit/animation/trace';
import { n } from './trace';

type Cubique = readonly [Point, Point, Point, Point];
type Cote = 'gauche' | 'droite';
export interface PieceDesJambes { nom: 'jambes' | `jambe-${Cote}` | 'bassin'; dessin: string }

/** Un contour de part et d'autre de l'axe s'y coupe ; plus près que cela, il ne le touche que de son bord. */
const BORD = 0.6;
/** De combien l'aplat d'une jambe dépasse l'axe, sous l'autre. */
const RECOUVRE = 0.4;

/** Les contours du tracé à plat `d`, chacun par ses cubiques. */
function contoursDe(d: string): { cubiques: Cubique[]; ferme: boolean }[] {
  return (d.match(/M[^M]*/g) ?? []).map((contour) => {
    const [debut, ...suite] = pointsDe(contour);
    return { cubiques: Array.from({ length: suite.length / 3 }, (_, i): Cubique => [i ? suite[3 * i - 1] : debut, suite[3 * i], suite[3 * i + 1], suite[3 * i + 2]]), ferme: contour.endsWith('Z') };
  });
}
const enTrace = (cubiques: readonly Cubique[]) => cubiques.map(([p, q, r, z], i) => `${i ? '' : `M${p.map(n).join(',')}`}C${[q, r, z].map((v) => v.map(n).join(',')).join(' ')}`).join('');
const boiteDe = (cubiques: readonly Cubique[]) => boite(cubiques.flat());

/** Les points où la cubique `c` passe à l'aplomb de `x`, en part de sa longueur. */
function passages(c: Cubique, x: number): number[] {
  const en = (t: number) => { const u = 1 - t; return u * u * u * c[0][0] + 3 * u * u * t * c[1][0] + 3 * u * t * t * c[2][0] + t * t * t * c[3][0] - x; }, PAS = 8, trouves: number[] = [];
  for (let i = 0; i < PAS; i++) {
    let [a, b] = [i / PAS, (i + 1) / PAS];
    const signe = Math.sign(en(a));
    if (signe === 0 || signe === Math.sign(en(b))) continue;
    for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (Math.sign(en(m)) === signe) a = m; else b = m; }
    trouves.push((a + b) / 2);
  }
  return trouves.filter((t) => t > 1e-4 && t < 1 - 1e-4);
}
const entre = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
/** La cubique `c` coupée en deux à la part `t` de sa longueur. */
function coupee([p, q, r, z]: Cubique, t: number): [Cubique, Cubique] {
  const pq = entre(p, q, t), qr = entre(q, r, t), rz = entre(r, z, t), a = entre(pq, qr, t), b = entre(qr, rz, t), m = entre(a, b, t);
  return [[p, pq, a, m], [m, b, rz, z]];
}

/** Ce qu'il reste du côté `sens` de l'aplomb de `x` : chaque suite de cubiques d'un seul tenant, la dernière reprise par celle qu'elle rejoint. */
function duCote(cubiques: readonly Cubique[], x: number, sens: -1 | 1): Cubique[][] {
  const suites: Cubique[][] = [];
  let suivie = false;
  for (const entiere of cubiques) {
    let reste = entiere, fait = 0;
    const morceaux = passages(entiere, x).map((t) => { const [avant, apres] = coupee(reste, (t - fait) / (1 - fait)); reste = apres; fait = t; return avant; });
    for (const c of [...morceaux, reste]) {
      const [milieu] = coupee(c, 0.5)[0][3], dedans = (milieu - x) * sens >= 0;
      if (dedans && suivie) suites[suites.length - 1].push(c); else if (dedans) suites.push([c]);
      suivie = dedans;
    }
  }
  const fin = suites[suites.length - 1]?.[suites[suites.length - 1].length - 1][3], debut = suites[0]?.[0][0];
  if (suites.length > 1 && fin[0] === debut[0] && fin[1] === debut[1]) suites[0].unshift(...suites.pop()!);
  return suites;
}
const droite = (p: Point, q: Point): Cubique => [p, p, q, q];

/** La moitié `cote` d'un contour qui passe l'axe : son aplat, fermé sur l'axe, et son trait, qui s'y arrête. */
function moitie({ cubiques, ferme }: { cubiques: Cubique[]; ferme: boolean }, cote: Cote): { aplat: string; trait: string } {
  const sens = cote === 'gauche' ? -1 : 1, x = cote === 'gauche' ? 0 : -RECOUVRE;
  const [depart] = cubiques[0], arrivee = cubiques[cubiques.length - 1][3], entier = ferme || Math.hypot(depart[0] - arrivee[0], depart[1] - arrivee[1]) < 0.01 ? cubiques : [...cubiques, droite(arrivee, depart)];
  const suites = duCote(entier, x, sens), plein = suites.flatMap((s, i) => [...s, droite(s[s.length - 1][3], suites[(i + 1) % suites.length][0][0])]);
  return { aplat: plein.length ? `${enTrace(plein)}Z` : '', trait: duCote(cubiques, 0, sens).map(enTrace).join('') };
}

/** À l'aplomb de l'axe, jusqu'où descend l'aplat d'un contour qui le passe. */
const surLAxe = (cubiques: readonly Cubique[]) => Math.max(-Infinity, ...cubiques.flatMap((c) => passages(c, 0.01).map((t) => coupee(c, t)[0][3][1])));

/** Les attributs `reste` d'un tracé, sans son aplat ou sans son trait. */
const sans = (reste: string, quoi: 'fill' | 'stroke') => `${reste.replace(new RegExp(` ${quoi}="[^"]*"`), '')} ${quoi}="none"`;

/** Le dessin des jambes d'une figurine à la hanche `hanche`, en pièces : chaque jambe, celle du fond de la vue tournée dessous, puis ce qui les
 *  relie à la taille, pagne ou basque, dessous s'il passe sous des chausses ; d'un bloc (`jambes`) sous une étoffe qui couvre les deux jusqu'au mollet ; en
 *  selle, cette étoffe s'étale par-dessus elles avec ses plis, et ce qui en sort par le bas reste à chaque pied. */
export function jambesSeparees(dessin: string, hanche: number, enSelle = false): PieceDesJambes[] {
  const plat = aplati(dessin, 0), morceaux = { 'jambe-droite': '', 'jambe-gauche': '', bassin: '' };
  let ceinture = -Infinity, dessous = false, ourlet = -Infinity;
  /** Une balise de groupe va aux trois pièces ; un tracé, à celles qu'il touche. */
  for (const [balise, d, reste] of plat.matchAll(/<path d="([^"]*)"([^>]*?)\/?>|<[^>]*>/g)) {
    if (d === undefined) { for (const nom of ['jambe-droite', 'jambe-gauche', 'bassin'] as const) morceaux[nom] += balise; continue; }
    const contours = contoursDe(d).filter(({ cubiques }) => cubiques.length), plein = !/fill="none"/.test(reste), ensemble = boiteDe(contours.flatMap(({ cubiques }) => cubiques)), pied = ensemble.h + ensemble.haut;
    const passe = ({ cubiques }: { cubiques: Cubique[] }) => { const { g, d: bord } = boiteDe(cubiques); return g < -BORD && bord > BORD; };
    if (plein) for (const contour of contours.filter(passe)) {
      const { h, haut } = boiteDe(contour.cubiques), fond = surLAxe(contour.cubiques);
      if (fond > 0.3 * hanche && !enSelle) return [{ nom: 'jambes', dessin }];
      if (fond > 0.3 * hanche) ourlet = Math.max(ourlet, h + haut);
      if (fond > h + 0.6 * haut) ceinture = Math.max(ceinture, h + haut);
    }
    if (plein && pied > ceinture + 1 && ceinture > -Infinity && contours.some(passe)) dessous = true;
    if (pied <= Math.max(ceinture, ourlet) + 1) { morceaux.bassin += `<path d="${d}"${reste}/>`; continue; }
    for (const cote of ['droite', 'gauche'] as const) {
      const deSonCote = contours.filter((c) => { const { g, d: bord } = boiteDe(c.cubiques); return !passe(c) && (cote === 'gauche' ? g + bord < 0 : g + bord >= 0); }).map(({ cubiques, ferme }) => enTrace(cubiques) + (ferme ? 'Z' : '')).join('');
      const moities = contours.filter(passe).map((c) => moitie(c, cote)), aplat = moities.map((m) => m.aplat).join(''), trait = moities.map((m) => m.trait).join('');
      if (!moities.length) { if (deSonCote) morceaux[`jambe-${cote}`] += `<path d="${deSonCote}"${reste}/>`; continue; }
      if (plein && deSonCote + aplat) morceaux[`jambe-${cote}`] += `<path d="${deSonCote}${aplat}"${sans(reste, 'stroke')}/>`;
      if (deSonCote + trait) morceaux[`jambe-${cote}`] += `<path d="${deSonCote}${trait}"${sans(reste, 'fill')}/>`;
    }
  }
  const rangs = dessous ? ['bassin', 'jambe-droite', 'jambe-gauche'] as const : ['jambe-droite', 'jambe-gauche', 'bassin'] as const;
  return rangs.flatMap((nom) => (morceaux[nom].includes('<path') ? [{ nom, dessin: morceaux[nom] }] : []));
}
