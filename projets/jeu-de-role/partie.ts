/** Le point d'entrée du projet jeu de rôle : la partie de chacune de ses campagnes (`partieDeCampagne`), façade du noyau
 *  de sa page (`construire.mjs`). MyEdO/game#5004 */
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { campagneEnPartie } from '../../src/noyau/index';
import { garanti } from '../../src/lib/garanti';
import { contenu } from './contenu';

/** Chaque campagne, et ce que sa page en joue, lu quand le joueur la choisit : sa partie, le jeu dont l'id nomme ses
 *  sauvegardes, celui qui garde les personnages du joueur pour toutes, et le lieu d'où part le groupe, celui que sa carte dit, sinon le premier. */
export const JEUX = garanti(contenu.campagnes, contenu.id, 'campagnes du jeu').map((campagne) => ({
  id: campagne.id, titre: campagne.label,
  ouvrir() {
    const { depart, places } = garanti(campagneEnPartie(campagne).worldMap, campagne.id, 'carte de la campagne');
    return { partie: partieDeCampagne(campagne, contenu), joueur: { ...contenu, id: `${contenu.id}-${campagne.id}` }, depart: depart?.id ?? places[0].id, roster: contenu };
  },
}));
