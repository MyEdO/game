/**
 * Le point d'entrée de la page de la planche du kit (`hotes/kit/index.html`, construite par `hotes/kit/construire.mjs`) :
 * la planche montée aux dessins du catalogue d'icônes (`dessinDeLIcone`). #5971
 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { monterLaPlanche } from '../kit/planche';

if (import.meta.main) monterLaPlanche(document.getElementById('planche')!, dessinDeLIcone);
