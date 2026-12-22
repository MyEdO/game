/**
 * Ce qui se pose sur une scène vivante, à côté de ce qu'elle montre : la marque d'une chose à portée et le poste où l'on
 * se tient, et la personne qui y reçoit. L'hôte qui dessine la scène les place (`data-ancre="scene"`, `data-sur`). Chaînes HTML que dessine
 * `scene.css`. MyEdO/game#7160
 */
import { cartouche } from './figures';
import { cadre, medaillon, type DessinDIcone } from './kit';
import { defile } from './pages';
import { nom } from './textes';

/** Le poste de la scène où l'on se tient : ses `tenants` (portraits rendus), sinon le dessin de ce qu'on y fait ; `plus`,
 *  la place qu'il offre encore, à ce dessin ; son nom et sa ligne `sous` en étiquette ; `attrs`, ceux de sa racine. */
export const poste = ({ nom: nomme, sous = '', icone, tenants = [], plus, ferme = false, vise = false, attrs = '' }: { nom: string; sous?: string; icone: DessinDIcone; tenants?: readonly string[]; plus?: DessinDIcone; ferme?: boolean; vise?: boolean; attrs?: string }): string =>
  `<div class="poste ${tenants.length ? 'occupe' : 'vide'} ${ferme ? 'ferme' : ''} ${vise ? 'vise' : ''}" ${attrs} data-primitive="poste">
  ${tenants.length ? `<div class="tenants">${tenants.join('')}${plus ? medaillon(plus, { taille: 'petit', vise }) : ''}</div>` : medaillon(icone, { taille: 'moyen', ferme, vise })}
  <div class="et bois">${nom({ texte: nomme, taille: 'petit' })}${sous ? `<span class="rubrique">${sous}</span>` : ''}</div></div>`;

/** La marque d'une chose à portée, au-dessus d'elle : le dessin du geste qu'elle offre ; `attrs`, ceux de sa racine. */
export const marqueDeScene = (icone: DessinDIcone, attrs: string): string =>
  `<div class="marque-de-scene" role="button" tabindex="0" ${attrs} data-primitive="marqueDeScene">${medaillon(icone, { taille: 'petit' })}</div>`;

/** La personne qui reçoit dans la scène : son cartouche, ce qu'elle dit (`corps`, qui défile sous lui ; `liste`, une liste
 *  longue par nature), ses gestes au pied (`pied`), la pointe du cadre vers elle, à `pointe` px de son bord gauche ;
 *  `attrs`, ceux du cadre, qui le nomment et le placent. */
export const hote = ({ icone, nom: nomme, sous, marque, cle, corps = '', liste = false, pied = '', pointe = 60, classe = '', attrs = '' }: { icone: DessinDIcone; nom: string; sous?: string | string[]; marque?: string; cle: string; corps?: string; liste?: boolean; pied?: string; pointe?: number; classe?: string; attrs?: string }): string =>
  cadre(`
  ${cartouche({ icone, nom: nomme, sous, marque, cle })}${corps ? defile(corps, { liste, cle }) : ''}${pied}`, { fond: 'bois', classe: `hote ${classe}`, tete: `<i class="pointe" style="left:${pointe}px;bottom:-8px"></i>`, attrs });
