/**
 * LA FACE TOURNÉE : la figurine de face d'un pion, tournée vers la droite. Chaque pièce y est un relief dont la ligne médiane avance et dont les
 * bords restent en place ; un objet rangé (`data-rigide`) s'y déplace d'un bloc ; le bras du fond passe derrière le corps, celui de devant avance. MyEdO/game#6425
 */
import { aplati, attributs, boite, nombres, pointsDe, type Point } from './aplat';
import type { Deformation } from './posture';
import { n } from './trace';

const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Le dessin à plat `plat` passé par la déformation que `de` donne à chacun de ses tracés ; un objet rangé suit son point d'accroche, d'un bloc. */
const deplace = (plat: string, de: (points: Point[]) => Deformation): string =>
  plat.replace(/<path d="([^"]*)"(?: data-rigide="([^"]*)")?/g, (_, d: string, accroche?: string) => {
    const f = de(pointsDe(d)), [ax, ay] = accroche ? nombres(accroche) : [0, 0], [bx, by] = f(ax, ay);
    const g: Deformation = accroche ? (x, y) => [x + bx - ax, y + by - ay] : f;
    return `<path d="${d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_p, x: string, y: string) => g(+x, +y).map(n).join(','))}"`;
  });

/** De combien avance un point à `u` rayons de la ligne médiane : tout au milieu, rien au bord, jamais serré de plus de moitié. */
const AVANCEE = 3.4, avance = (u: number) => AVANCEE * (1 - borne(Math.abs(u)) ** 1.35);
const RAYON_DE_LA_TETE = 8.6;
/** La tête : le visage avance vers la joue du fond, l'oreille du fond s'efface. */
const teteTournee: Deformation = (x, y) => [(x > RAYON_DE_LA_TETE ? RAYON_DE_LA_TETE + (x - RAYON_DE_LA_TETE) * 0.62 : x) + avance(x / RAYON_DE_LA_TETE) + 0.6 * borne(-x / RAYON_DE_LA_TETE), y + 0.025 * x];
/** La tête à plat `plat`, tournée : ce qui pointe du milieu vers le fond, bec ou long nez, avance d'un bloc ; une moitié de visage suit le visage. */
const teteTourneeDe = (plat: string) => deplace(plat, (points) => {
  const { g, d, haut } = boite(points);
  return g > -3 && g < 1 && d > 6 && haut < 26 ? (x, y) => [x + avance(0), y + 0.025 * x] : teteTournee;
});
/** Le tronc, plus étroit de biais, son épaule du fond plus haute. */
const troncTourne: Deformation = (x, y) => [(x + avance(x / 15)) * 0.96, y + 0.03 * x * borne((-y - 30) / 25)];

/** Le buste à plat `plat`, tourné : ce qui le barre, baudrier ou col, s'arrête au bord du fond de ses vêtements, le bras
 *  qui le cachait de face étant passé derrière ; ce qui le dépasse par le haut, une ramure, reste entier. */
function busteTourne(plat: string): string {
  const traces = [...plat.matchAll(/<path d="([^"]*)"(?! data-rigide)/g)].map(([, d]) => pointsDe(d));
  const deCorps = (points: Point[]) => { const { g, d, haut } = boite(points); return haut > 14 && d - g > 12 && Math.abs(d + g) < 5; };
  const vetements = traces.filter(deCorps).flat();
  const encolure = Math.min(...vetements.map(([, y]) => y));
  /** Le bord du fond à la hauteur `y`, sans fin là où nul vêtement ne couvre le corps. */
  const bord = (y: number) => { const la = vetements.filter(([, v]) => Math.abs(v - y) < 4); return la.length ? Math.max(...la.map(([x]) => x)) : Infinity; };
  return deplace(plat, (points) => {
    const { g, d, h } = boite(points);
    if (deCorps(points) || h < encolure - 4 || (d - g < 8 && (d + g) / 2 < bord(points[0][1]))) return troncTourne;
    return (x, y) => troncTourne(Math.min(x, Math.max(0, bord(y) - 0.3)), y);
  });
}
/** Les jambes, la pointe des pieds vers la droite, celle du fond posée plus loin. */
const jambesTournees: Deformation = (x, y) => {
  const fond = x >= 0, sol = 1 - borne(-y / 40), pointe = borne(fond ? (x - 3) / 9 : (x + 15) / 9);
  return [x + borne(1 + y / 8) * (fond ? 1.4 : 3.6) * pointe + (fond ? 0.6 : -0.6) * sol, y - (fond ? 1.6 * sol : 0)];
};

/** De combien le bras du fond, qui pend, dépasse du corps qui le cache. */
const BRAS_DU_FOND = 3;

/** Les membres qu'une pièce suit, d'après son nom ou celui d'une pièce qui la porte (`data-parent`). */
const MEMBRES = [['tete', /^tete$/], ['jambes', /^(?:jambe|pied|tibia|bassin)/], ['fond', /^bras-droite?\b/], ['devant', /^bras-gauche\b/], ['dos', /^dos$/]] as const;
interface Piece { nom: string; tete: string; pivot: Point; svg: string; membre?: (typeof MEMBRES)[number][0] }

/** Le contenu de `figure` sous les groupes et les documents qui n'en sont pas une pièce, et ce qui l'entoure. */
function deballee(figure: string): [avant: string, contenu: string, apres: string] {
  const seul = /^\s*<(g|svg)\b(?![^>]*data-piece)[^>]*>([\s\S]*)<\/\1>\s*$/.exec(figure);
  if (!seul) return ['', figure, ''];
  const de = figure.indexOf('>') + 1, [avant, contenu, apres] = deballee(seul[2]);
  return [figure.slice(0, de) + avant, contenu, apres + figure.slice(de + seul[2].length)];
}

/** Les pièces de premier rang d'une figure (`data-piece`), dans leur ordre. */
function piecesDe(figure: string): Piece[] {
  const pieces: Piece[] = [], porteurs = new Map<string, string>(), balises = /<(\/?)(?:g|svg)\b[^>]*>/g;
  let fond = 0, de = 0, tete = '';
  for (let b = balises.exec(figure); b; b = balises.exec(figure)) {
    if (!b[1]) { if (!fond++) { tete = b[0]; de = balises.lastIndex; } }
    else if (!--fond) {
      const { 'data-piece': nom = '', 'data-parent': porteur, 'data-pivot': pivot = '0,0' } = attributs(tete), [x, y] = nombres(pivot);
      if (porteur) porteurs.set(nom, porteur);
      pieces.push({ nom, tete, pivot: [x, y], svg: figure.slice(de, b.index) });
    }
  }
  for (const p of pieces) for (let nom: string | undefined = p.nom; nom && !p.membre; nom = porteurs.get(nom)) p.membre = MEMBRES.find(([, forme]) => forme.test(nom!))?.[0];
  return pieces;
}

/** La figure de face `svg` (`figurine`, `deFace`) tournée vers la droite, chaque pièce à son pivot ; celle dont la tête ne tient pas sur l'axe du
 *  buste, déjà vue de biais ou de côté, reste la même. */
export function figureTournee(svg: string): string {
  const corps = /(<g class="corps">\s*<g [^>]*>)([\s\S]*)(<\/g>\s*<\/g>\s*<\/svg>)\s*$/.exec(svg);
  if (!corps) return svg;
  const [avant, contenu, apres] = deballee(corps[2]), pieces = piecesDe(contenu), la = (nom: string) => pieces.find((p) => p.nom === nom);
  const tete = la('tete');
  if (!tete || !la('buste') || Math.abs(tete.pivot[0]) >= 1) return svg;
  /** Le bras du fond passe derrière le corps, main comprise ; s'il se replie sur le corps, son avant-bras et sa main
   *  restent devant, sauf ce qu'il serre sous l'aisselle. */
  const replie = (la('main-droite')?.pivot[0] ?? 0) < (la('avant-bras-droite')?.pivot[0] ?? 0);
  const aisselle = pieces.findIndex(({ nom }) => nom === 'bras-droite');
  const derriere = ({ nom, membre }: Piece, i: number) => membre === 'fond' && (nom === 'bras-droite' || !replie || i < aisselle);
  const place = (s: string, x: number, y: number, k = 1, l = k): [string, Deformation] => [`<g transform="translate(${x},${y})${k === 1 && l === 1 ? '' : ` scale(${l},${k})`}">${s}</g>`, (a, b) => [a * l + x, b * k + y]];
  const tournee = ({ nom, membre, svg: s }: Piece): [string, Deformation] => {
    if (membre === 'dos') return place(s, -2, 0, 1, 0.96);
    if (membre === 'jambes') return [deplace(aplati(s), () => jambesTournees), jambesTournees];
    if (membre === 'tete') { const [t, f] = place(teteTourneeDe(aplati(s)), 1.6, 0.3); return [t, (x, y) => f(...teteTournee(x, y))]; }
    if (membre === 'devant') return place(s, 1.8, 0.4, 1.02);
    if (membre === 'fond') { const [t, f] = place(s, replie ? 0.6 : BRAS_DU_FOND, -2.6, 0.95); return [`<g style="filter:brightness(.84)">${t}</g>`, f]; }
    return [nom === 'buste' ? busteTourne(aplati(s)) : deplace(aplati(s), () => troncTourne), troncTourne];
  };
  const rangs = new Map(pieces.map((p, i) => [p, p.membre === 'dos' ? 0 : derriere(p, i) ? 1 : 2]));
  const posee = (p: Piece) => { const [s, f] = tournee(p); return `${p.tete.replace(/ data-pivot="[^"]*"/, ` data-pivot="${f(...p.pivot).map(n).join(',')}"`)}${s}</g>`; };
  return svg.slice(0, corps.index) + corps[1] + avant + [...pieces].sort((a, b) => rangs.get(a)! - rangs.get(b)!).map(posee).join('') + apres + corps[3];
}
