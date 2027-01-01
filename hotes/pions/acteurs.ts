/**
 * LES ACTEURS : une figurine du jeu prête à jouer dans une scène du kit (`hotes/kit/animation/`), lue dans le dessin même
 * que montre la page. MyEdO/game#7981
 */
import { corpsDe, type Corps } from '../kit/animation/corps';
import { piecesDuDessin } from '../kit/animation/dessin';
import { tourner } from '../kit/animation/tourner';
import { CARQUOIS } from './armes';
import { DEGRADES_DES_FIGURINES, figurine } from './figures';
import { figureTournee } from './tourner';

type Apparence = Parameters<typeof figurine>[0];
const corps = new WeakMap<Apparence, Corps>();
/** Les derniers corps lus, par le dessin dont ils viennent : une figurine qui revient, au combat suivant ou sa première arme reprise, n'est pas relue. */
const parDessin = new Map<string, Corps>(), GARDES = 48;
const deFace = (apparence: Apparence): string => figurine({ ...apparence, deFace: true }, 'groupe');
const lu = (svg: string): Corps => corpsDe(piecesDuDessin(svg, DEGRADES_DES_FIGURINES));
/** Le corps de la figurine de `apparence`, campée de face, à l'échelle de sa figure ; qui a deux bras se tourne de trois quarts
 *  la première fois qu'on le demande. */
export function acteurDe(apparence: Apparence): Corps {
  const connu = corps.get(apparence);
  if (connu) return connu;
  const svg = deFace(apparence), baton = !!apparence.portee?.portees.some((p) => p.point === 'main' && p.cle.id.startsWith('baton')), cle = `${baton}${svg}`, c = parDessin.get(cle) ?? corpsDuDessin(svg, () => figurine({ ...apparence, deFace: true, mainsDeCote: true }, 'groupe'), baton);
  parDessin.delete(cle);
  parDessin.set(cle, c);
  if (parDessin.size > GARDES) parDessin.delete(parDessin.keys().next().value!);
  corps.set(apparence, c);
  return c;
}

/** Le corps que dessine `svg`, un bâton au poing si `baton` ; `deCote` : le dessin dont il se tourne. */
function corpsDuDessin(svg: string, deCote: () => string, baton: boolean): Corps {
  const { arme, ...reste } = lu(svg), face: Corps = { ...reste, arme: arme && baton ? { ...arme, baton } : arme };
  let tournee: Corps['deCote'] | null = face.bras ? null : undefined;
  return { ...face, get deCote() { return tournee === null ? (tournee = tourne(deCote())) : tournee; } };
}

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
  const groupes = groupesDe(svg.slice(de)).filter((g) => !g.includes('data-emmanchure'));
  return { avant: svg.slice(0, de), groupes: groupes.map((g) => (g.includes('="bras-') ? g.replace(/<path d="[^"]*"[^>]*stroke-width="1.6"[^>]*fill="none"\/>/g, '') : g)) };
}
const piecesDe = (avant: string, groupes: readonly string[]) => piecesDuDessin(`${avant}${groupes.join('')}</g></g></svg>`, DEGRADES_DES_FIGURINES);
/** Le corps de `svg` tourné de trois quarts ; rien pour qui n'a pas deux bras et deux jambes. */
function tourne(svg: string): Corps['deCote'] {
  const { avant, groupes } = sansEmmanchures(svg), archer = svg.includes('data-arme="corde"');
  const tournee = piecesDuDessin(figureTournee(archer ? svg.split(CARQUOIS).join('') : svg), DEGRADES_DES_FIGURINES), t = tourner(piecesDe(avant, archer ? [A_LA_HANCHE, ...groupes] : groupes), tournee), corps = t && corpsDe(t.pieces);
  return t && corps?.jambes ? { ...corps, epaules: t.epaules } : undefined;
}
/** Le carquois d'un archer, de trois quarts : à la hanche, son ouverture vers l'avant, où sa main descend prendre une flèche, aux empennes teintes qui se lisent sur n'importe quel habit. */
const A_LA_HANCHE = `<g data-piece="carquois" data-pivot="0,-41.76"><g transform="translate(1.5,17) rotate(22,-10.5,-61.5)">${CARQUOIS.split('#d9d0bd').join('#b4452f')}</g></g>`;
