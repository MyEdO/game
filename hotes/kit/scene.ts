/**
 * Ce qui se pose sur une scène vivante, à côté de ce qu'elle montre : la marque d'une chose à portée et le poste où l'on
 * se tient, et la personne qui y reçoit. L'hôte qui dessine la scène les place (`data-ancre="scene"`, `data-sur`). Chaînes HTML que dessine
 * `scene.css`. MyEdO/game#7160
 */
import { cartouche, NOM_LONG } from './figures';
import { CADRES, place } from './ecran';
import { cadre, medaillon, type DessinDIcone } from './kit';
import { auxSeparateurs } from './listes';
import { defile, enLigne } from './pages';
import { nom, rubrique } from './textes';

/** Ce que la scène raconte, sous le cartouche : sa rubrique `sur`, dont une vide garde la ligne, et ses `textes` ; `avis` de l'hôte (HTML rendu) en
 *  tête ; `lieu`, la description d'un lieu, plus serrée ; rien à dire, rien de posé. */
export const recitDeLaScene = ({ sur, textes = [], avis = '', lieu = false }: { sur?: string; textes?: readonly string[]; avis?: string; lieu?: boolean }): string => (textes.length || avis
  ? `<div id="recit"${lieu ? ' class="lieu"' : ''} data-piece="recit" ${place(CADRES.recit)}>${avis}${textes.length ? `${sur === undefined ? '' : rubrique({ texte: auxSeparateurs(sur) })}${textes.map((t) => `<p class="ombre" data-texte="recit">${enLigne(t)}</p>`).join('')}` : ''}</div>`
  : '');

/** Le poste de la scène où l'on se tient : ses `tenants` (portraits rendus), sinon le dessin de ce qu'on y fait ; `plus`,
 *  la place qu'il offre encore, à ce dessin ; son nom, sa ligne `sous` et où il en est (`etat`, en or) en étiquette ;
 *  `geste`, celui de son étiquette (HTML rendu) ; `tete`, les attributs du bouton que font ses tenants ; `attrs`, ceux de
 *  sa racine. */
export const poste = ({ nom: nomme, sous = '', etat = '', icone, tenants = [], plus, ferme = false, vise = false, geste = '', tete = '', attrs = '' }: { nom: string; sous?: string; etat?: string; icone: DessinDIcone; tenants?: readonly string[]; plus?: DessinDIcone; ferme?: boolean; vise?: boolean; geste?: string; tete?: string; attrs?: string }): string => {
  const place = plus ? medaillon(plus, { taille: 'petit', vise }) : '';
  const enTete = tenants.length ? tenants.join('') + place : medaillon(icone, { taille: 'moyen', ferme, vise }) + place;
  return `<div class="poste ${tenants.length ? 'occupe' : 'vide'} ${ferme ? 'ferme' : ''} ${vise ? 'vise' : ''}" ${attrs} data-primitive="poste">
  ${tete ? `<button type="button" class="tenants" ${tete}>${enTete}</button>` : tenants.length || geste ? `<div class="tenants">${enTete}</div>` : enTete}
  <div class="et bois">${nom({ texte: nomme, taille: 'petit' })}${sous ? `<span class="rubrique">${sous}</span>` : ''}${etat ? `<span class="rubrique etat">${etat}</span>` : ''}${geste}</div></div>`;
};

/** La marque d'une chose à portée, au-dessus d'elle : le dessin du geste qu'elle offre ; `attrs`, ceux de sa racine. */
export const marqueDeScene = (icone: DessinDIcone, attrs: string): string =>
  `<div class="marque-de-scene" role="button" tabindex="0" ${attrs} data-primitive="marqueDeScene">${medaillon(icone, { taille: 'petit' })}</div>`;

/** La personne qui reçoit dans la scène : son cartouche, ce qu'elle dit (`corps`, qui défile sous lui ; `liste`, une liste
 *  longue par nature), ses gestes au pied (`pied`), la pointe du cadre vers elle, à `pointe` px de son bord gauche ;
 *  `attrs`, ceux du cadre, qui le nomment et le placent. */
export const hote = ({ icone, nom: nomme, sous, marque, cle, corps = '', liste = false, pied = '', pointe = 60, classe = '', attrs = '' }: { icone: DessinDIcone; nom: string; sous?: string | string[]; marque?: string; cle: string; corps?: string; liste?: boolean; pied?: string; pointe?: number; classe?: string; attrs?: string }): string =>
  cadre(`
  ${cartouche({ icone, nom: nomme, sous, marque, cle })}${corps ? defile(corps, { liste, cle }) : ''}${pied}`, { fond: 'bois', classe: `hote${nomme.length > NOM_LONG ? ' long' : ''} ${classe}`, tete: `<i class="pointe" style="left:${pointe}px;bottom:-8px"></i>`, attrs });
