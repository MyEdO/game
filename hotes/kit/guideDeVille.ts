/**
 * LE GUIDE D'UNE VILLE À PIED (MyEdO/game#7261) : la petite carte où le visiteur se voit marcher, et le guide qu'elle ouvre, ses adresses, les
 * habitants rencontrés et les vues à gauche, le plan au milieu, ce qui est choisi à droite. Le tracé de la ville (`traceDeLaVille`) ne se pose
 * qu'une fois ; les deux plans le reprennent. Toute place est en mètres du relevé, le nord en haut. Chaînes HTML que dessine
 * `guideDeVille.css`, aux pièces de `piecesDeScene.css`.
 */
import type { CadreDuPlan, DessinDeVille } from '../../src/hote/dessinDeVille';
import { COMMANDES } from './commandes';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene, ligneDeScene, ongletsDeScene, outilsDeScene, pageDeScene, panneauDeScene, rechercheDeScene, type GesteDeScene, type ValeurDeScene,
} from './piecesDeScene';

interface Place { x: number; z: number }
/** Un point du plan : son `signe` court, connu du visiteur ou non. */
export interface PointDuGuide extends Place { cle: string; nom: string; signe: string; connu: boolean; habitant?: true }
/** Une ligne du guide, et ce qui la mène à sa fiche. */
export interface LigneDuGuide { cle: string; nom: string; precision?: string | null; connue?: boolean }
export interface RubriqueDuGuide { titre: string; lignes: readonly LigneDuGuide[] }
/** Ce que le guide dit de ce qui est choisi. */
export interface FicheDuGuide { cle: string; titre: string; sousTitre: string | null; dits: readonly string[]; rubriques: readonly RubriqueDuGuide[]; aller: GesteDeScene | null; gestes: readonly GesteDeScene[] }

/** Le tracé d'une ville n'a qu'une page : les deux plans l'y reprennent. */
const TRACE = 'trace-de-la-ville';
const viewBox = ({ x, z, largeur, hauteur }: CadreDuPlan): string => `viewBox="${[x, z, largeur, hauteur].map((v) => v.toFixed(1)).join(' ')}"`;
const reprendre = ({ x, z, largeur, hauteur }: CadreDuPlan): string => `<use href="#${TRACE}" x="${x}" y="${z}" width="${largeur}" height="${hauteur}"/>`;
const signeDuPoint = ({ x, z, signe, habitant }: PointDuGuide, r: number): string => (habitant
  ? `<path d="M${x} ${z - r}l${r} ${r}l${-r} ${r}l${-r} ${-r}Z"/>`
  : `<circle cx="${x}" cy="${z}" r="${r}"/>`) + (signe ? `<text x="${x}" y="${z}" dy=".36em" font-size="${(r * 1.15).toFixed(2)}">${esc(signe)}</text>` : '');
const point = (p: PointDuGuide, r: number, attrs = '', classe = ''): string =>
  `<g class="${p.habitant ? 'habitant' : 'adresse'}${p.connu ? ' connu' : ''}${classe}" ${attrs}><title>${esc(p.nom)}</title>${signeDuPoint(p, r)}</g>`;

/** Le tracé `t`, posé une fois pour les deux plans. */
export const traceDeLaVille = ({ cadre, eaux, quais, murs, maisons }: DessinDeVille): string => `<svg class="trace-de-la-ville" aria-hidden="true"><symbol id="${TRACE}" ${viewBox(cadre)}>
  <path class="trace-eaux" d="${eaux}"/><path class="trace-quais" d="${quais}"/><path class="trace-maisons" d="${maisons}"/><path class="trace-murs" d="${murs}"/></symbol></svg>`;

/** Les gabarits de la petite carte et du guide. */
export const PETITE_CARTE = { cadres: [], socle: [] } as const;
export const GUIDE_DE_VILLE = { cadres: [], socle: [], classe: 'gs-devant' } as const;

/** Le rayon (m) d'un point de la petite carte, et ce que vaut un mètre à l'écran (px). */
const RAYON_DU_POINT_M = 5;
export const PX_PAR_M = 1.3;
/** Ce que montre la petite carte : la ville entière et ses points, que l'hôte glisse sous le visiteur, et le nom de l'endroit. */
export interface VueDeLaPetiteCarte { cadre: CadreDuPlan; points: readonly PointDuGuide[]; ici: string }
export const petiteCarte = ({ cadre, points, ici }: VueDeLaPetiteCarte): string => `<button type="button" class="carre" data-guide aria-label="Ouvrir le guide de la ville (M)">
    <span class="sous-le-visiteur" data-zone-posee="points"><svg width="${cadre.largeur * PX_PAR_M}" height="${cadre.hauteur * PX_PAR_M}" ${viewBox(cadre)}>${reprendre(cadre)}${points.map((p) => point(p, RAYON_DU_POINT_M)).join('')}</svg></span>
    <svg class="visiteur" viewBox="-10 -10 20 20"><path d="M0-8L6 7L0 3.5L-6 7Z"/></svg><svg class="repere-de-ville" viewBox="-10 -10 20 20" hidden><path d="M0-9L7 3H-7Z"/></svg><kbd>M</kbd></button>
  <p data-zone-posee="ici">${esc(ici)}</p>`;

export interface VueDuGuideDeVille {
  ville: string;
  bilan: string;
  onglets: readonly ValeurDeScene[];
  cherche: string;
  rubriques: readonly RubriqueDuGuide[];
  vide: string;
  fiche: FicheDuGuide | null;
  /** La part du plan à l'écran, ses points, le visiteur et ce qu'il a repéré. */
  plan: { cadre: CadreDuPlan; part: CadreDuPlan; points: readonly PointDuGuide[]; visiteur: Place & { lacet: number }; repere: string | null };
}

const lignes = (rubriques: readonly RubriqueDuGuide[], tenue: string | undefined): string => rubriques.map(({ titre, lignes: l }) => `<h3>${esc(titre)}</h3>${l.map(({ cle, nom, precision, connue }) =>
  ligneDeScene({ nom, precision, tenue: cle === tenue, attrs: `data-choisir="${esc(cle)}"`, marques: connue ? '<em>Vu</em>' : '' })).join('')}`).join('');

/** La part du plan que couvre un point choisi, en part de la largeur montrée. */
const RAYON_AU_PLAN = 1 / 75;
function plan({ cadre, part, points, visiteur, repere }: VueDuGuideDeVille['plan'], choisi: string | undefined): string {
  const r = part.largeur * RAYON_AU_PLAN, tenu = (p: PointDuGuide) => p.cle === choisi || p.cle === repere;
  const poser = (p: PointDuGuide) => point(p, tenu(p) ? r * 1.5 : r, `data-choisir="${esc(p.cle)}"`, `${p.cle === choisi ? ' tenu' : ''}${p.cle === repere ? ' repere-de-ville' : ''}`);
  return `<section class="plan-de-la-ville" aria-label="Plan de la ville"><svg ${viewBox(part)} data-plan>${reprendre(cadre)}${points.filter((p) => !tenu(p)).map(poser).join('')}${points.filter(tenu).map(poser).join('')}
    <path class="visiteur" transform="translate(${visiteur.x} ${visiteur.z}) rotate(${visiteur.lacet}) scale(${r / 7})" d="M0-12L8 9L0 4.5L-8 9Z"/></svg>
    ${outilsDeScene([{ nom: '−', attrs: 'data-loupe="-1" aria-label="Éloigner le plan"' }, { nom: '+', attrs: 'data-loupe="1" aria-label="Rapprocher le plan"' }, { nom: 'Me situer', attrs: 'data-me-situer' }])}</section>`;
}

/** Le guide ouvert. */
export function guideDeVille({ ville, bilan, onglets, cherche, rubriques, vide, fiche, plan: p }: VueDuGuideDeVille, d: DessinsDeLHote): string {
  return pageDeScene({
    classe: 'gs-devant gs-ville', titre: ville, sous: bilan ? `<p>${esc(bilan)}</p>` : '', refus: null,
    outils: [{ ...COMMANDES.menu, nom: 'Fermer', attrs: 'data-fermer-le-guide' }],
    corps: `<div class="gs-index" data-zone-posee="index">${ongletsDeScene(onglets)}${rechercheDeScene({ nom: 'Chercher dans la ville', valeur: cherche, attrs: 'data-chercher', touche: '/' })}${
      panneauDeScene({ corps: lignes(rubriques, fiche?.cle) || `<p>${esc(vide)}</p>`, cle: onglets.find((o) => o.tenue)?.nom }, d)}</div>
      <div class="gs-plan" data-zone-posee="plan">${plan(p, fiche?.cle)}</div>
      <div class="gs-choisi" data-zone-posee="choisi">${fiche ? panneauDeScene({
        titre: fiche.titre, sousTitre: fiche.sousTitre, cle: fiche.cle,
        corps: fiche.dits.map((x) => `<p>${esc(x)}</p>`).join('') + lignes(fiche.rubriques, undefined),
        pied: outilsDeScene(fiche.gestes) + (fiche.aller ? appelDeScene(fiche.aller) : ''),
      }, d) : ''}</div>`,
  });
}
