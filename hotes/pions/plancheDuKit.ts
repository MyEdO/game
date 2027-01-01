/**
 * Le point d'entrée de la page de la planche du kit (`hotes/kit/index.html`, construite par `hotes/kit/construire.mjs`) :
 * la planche montée aux dessins du catalogue d'icônes (`dessinDeLIcone`) et aux objets peints (`objetPeint`). #5971
 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { monterLaPlanche } from '../kit/planche';
import { objetPeint } from './objetsPeints';

if (import.meta.main) {
  monterLaPlanche(document.getElementById('planche')!, {
    icone: dessinDeLIcone, objet: objetPeint, fond: () => '', paysage: () => '', portrait: () => '',
    motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 },
  });
}
