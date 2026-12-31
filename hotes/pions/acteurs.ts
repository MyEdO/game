/**
 * LES ACTEURS : une figurine du jeu prête à jouer dans une scène du kit (`hotes/kit/animation/`), lue dans le dessin même
 * que montre la page. MyEdO/game#7981
 */
import { corpsDe, type Corps } from '../kit/animation/corps';
import { piecesDuDessin } from '../kit/animation/dessin';
import { tourner } from '../kit/animation/tourner';
import type { Point } from '../kit/animation/trace';
import { CARQUOIS } from './armes';
import { DEGRADES_DES_FIGURINES, figurine } from './figures';
import { ENCRE } from './trace';

type Apparence = Parameters<typeof figurine>[0];
const corps = new WeakMap<Apparence, Corps>();
const deFace = (apparence: Apparence): string => figurine({ ...apparence, deFace: true }, 'groupe');
const lu = (svg: string): Corps => corpsDe(piecesDuDessin(svg, DEGRADES_DES_FIGURINES));
/** Le corps de la figurine de `apparence`, campée de face, à l'échelle de sa figure ; qui a deux bras se tourne de trois quarts
 *  la première fois qu'on le demande. */
export function acteurDe(apparence: Apparence): Corps {
  const connu = corps.get(apparence);
  if (connu) return connu;
  const svg = deFace(apparence), face = lu(svg);
  let deCote: Corps['deCote'] | null = face.bras ? null : undefined;
  const c: Corps = { ...face, get deCote() { return deCote === null ? (deCote = tourne(svg)) : deCote; } };
  corps.set(apparence, c);
  return c;
}

/** Le dessin de trois quarts d'une figurine, tournée vers la droite, au repère et à la palette de son dessin de face : ses pièces
 *  de dessous à dessus, et ses bras pendus de l'épaule, ceux de sa face sans eux ; une jambe, mise deux fois à la place de `@JAMBE@` ; l'épaule du fond, puis celle de l'arme. */
export interface TroisQuarts { epaules: readonly (readonly number[])[]; jambe: string; pieces: readonly string[] }
const DU_BRAS = /^<g data-piece="(?:(?:bras|avant-bras|main|arme)-|bouclier")/;
/** Les groupes de premier niveau de `svg`, jusqu'à la fin de celui qui les contient. */
function groupesDe(svg: string): string[] {
  const groupes: string[] = [];
  let profondeur = 0, debut = 0;
  for (const m of svg.matchAll(/<g\b[^>]*>|<\/g>/g)) {
    if (m[0] !== '</g>') { if (profondeur++ === 0) debut = m.index; continue; }
    if (--profondeur < 0) break;
    if (profondeur === 0) groupes.push(svg.slice(debut, m.index + 4));
  }
  return groupes;
}
/** `svg` coupé où commencent ses pièces : ce qui les précède, et leurs groupes, chaque bras sans l'emmanchure qui le fond au
 *  buste de face, son trait et son raccord. */
function sansEmmanchures(svg: string): { avant: string; groupes: string[] } {
  const de = svg.indexOf('<g data-piece', svg.indexOf('<g class="corps">'));
  const groupes = groupesDe(svg.slice(de)).filter((g) => !(g.includes('="bras-') && g.includes(`stroke="${ENCRE}" stroke-width="0.55"`)));
  return { avant: svg.slice(0, de), groupes: groupes.map((g) => (g.includes('="bras-') ? g.replace(/<path d="[^"]*"[^>]*stroke-width="1.6"[^>]*fill="none"\/>/g, '') : g)) };
}
const piecesDe = (avant: string, groupes: readonly string[]) => piecesDuDessin(`${avant}${groupes.join('')}</g></g></svg>`, DEGRADES_DES_FIGURINES);
/** Le corps de `svg` tourné de trois quarts ; rien pour qui n'a pas deux bras et deux jambes. */
function tourne(svg: string): Corps['deCote'] {
  const { avant, groupes } = sansEmmanchures(svg), t = tourner(piecesDe(avant, groupes)), corps = t && corpsDe(t.pieces);
  return t && corps?.jambes ? { ...corps, epaules: t.epaules } : undefined;
}
/** Le carquois d'un archer, de trois quarts : à la hanche, son ouverture vers l'avant, où sa main descend prendre une flèche, aux empennes teintes qui se lisent sur n'importe quel habit. */
const A_LA_HANCHE = `<g data-piece="carquois" data-pivot="0,-41.76"><g transform="translate(1.5,17) rotate(22,-10.5,-61.5)">${CARQUOIS.split('#d9d0bd').join('#b4452f')}</g></g>`;
/** Le même corps, de trois quarts comme le dessine `dessin` : les bras, l'arme et la palette viennent de la figurine, et la suivent. */
export function acteurDeTroisQuarts(apparence: Apparence, { epaules, jambe, pieces }: TroisQuarts): Corps {
  const svg = deFace(apparence), { avant, groupes } = sansEmmanchures(svg), echelle = +(/scale\(([\d.]+)\)/.exec(avant.slice(avant.indexOf('<g class="corps">')))?.[1] ?? 1);
  const nomDe = (g: string) => /^<g data-piece="([^"]+)/.exec(g)?.[1] ?? '', dessinees = pieces.map(nomDe), [fond, arme] = epaules.map(([x, y]): Point => [x * echelle, y * echelle]);
  const face = lu(svg), enMain = face.arme && apparence.portee?.portees.some((p) => p.point === 'main' && p.cle.id.startsWith('baton')) ? { ...face.arme, baton: true as const } : face.arme;
  return { ...face, arme: enMain, deCote: { ...corpsDe(piecesDe(avant, [pieces.join('').split('@JAMBE@').join(jambe), ...(svg.includes('data-arme="corde"') ? [A_LA_HANCHE] : []), ...groupes.filter((g) => DU_BRAS.test(g) && !dessinees.includes(nomDe(g)))])), epaules: [fond, arme], mainsOuvertes: dessinees.includes('main-droite') } };
}
