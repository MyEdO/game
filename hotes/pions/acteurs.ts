/**
 * LES ACTEURS : une figurine du jeu prête à jouer dans une scène du kit (`hotes/kit/animation/`), lue dans le dessin même
 * que montre la page. MyEdO/game#7981
 */
import { corpsDe, type Corps } from '../kit/animation/corps';
import { piecesDuDessin } from '../kit/animation/dessin';
import type { Point } from '../kit/animation/trace';
import { DEGRADES_DES_FIGURINES, figurine } from './figures';

type Apparence = Parameters<typeof figurine>[0];
const corps = new WeakMap<Apparence, Corps>();
const deFace = (apparence: Apparence): string => figurine({ ...apparence, deFace: true }, 'heros');
const lu = (svg: string): Corps => corpsDe(piecesDuDessin(svg, DEGRADES_DES_FIGURINES));
/** Le corps de la figurine de `apparence`, campée de face, à l'échelle de sa figure. */
export function acteurDe(apparence: Apparence): Corps {
  let c = corps.get(apparence);
  if (!c) corps.set(apparence, c = lu(deFace(apparence)));
  return c;
}

/** Le dessin de trois quarts d'une figurine, tournée vers la droite, au repère et à la palette de son dessin de face : ses pièces
 *  de dessous à dessus, hors les bras ; une jambe, mise deux fois à la place de `@JAMBE@` ; l'épaule du fond, puis celle de l'arme. */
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
/** Les groupes d'un bras de face, sans l'emmanchure qui le fond au buste : son trait et son raccord. */
const sansEmmanchure = (groupes: readonly string[]): string[] => groupes.filter((g) => !(g.includes('="bras-') && g.includes('stroke-width="0.55"')))
  .map((g) => (g.includes('="bras-') ? g.replace(/<path d="[^"]*"[^>]*stroke-width="1.6"[^>]*fill="none"\/>/g, '') : g));
/** Le même corps, avec son dessin de trois quarts : les bras, l'arme et la palette viennent de la figurine, et la suivent. */
export function acteurDeTroisQuarts(apparence: Apparence, { epaules, jambe, pieces }: TroisQuarts): Corps {
  const svg = deFace(apparence), corpsA = svg.indexOf('<g class="corps">'), de = svg.indexOf('<g data-piece', corpsA), echelle = +(/scale\(([\d.]+)\)/.exec(svg.slice(corpsA, de))?.[1] ?? 1);
  const cote = `${svg.slice(0, de)}${pieces.join('').split('@JAMBE@').join(jambe)}${sansEmmanchure(groupesDe(svg.slice(de)).filter((g) => DU_BRAS.test(g))).join('')}</g></g></svg>`;
  const [fond, arme] = epaules.map(([x, y]): Point => [x * echelle, y * echelle]);
  return { ...lu(svg), deCote: { ...lu(cote), epaules: [fond, arme] } };
}
