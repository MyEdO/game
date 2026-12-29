/** La musique de la page, au gain que donnent les préférences du joueur (`gainDuSon`), d'une scène à son combat. MyEdO/game#3825 */
import { gainDuSon } from '../../src/hote/preferences';
import { lecteurDeMusique } from '../kit/sons';

export const musique = lecteurDeMusique(gainDuSon);
