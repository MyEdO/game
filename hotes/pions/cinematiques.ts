/**
 * La page des cinématiques (`cinematiques/index.html`, construite par `cinematiques/construire.mjs`) : une scène du studio
 * d'animation jouée d'un bout à l'autre par les figurines du jeu. MyEdO/game#7981
 */
import { monterLaScene } from '../kit/animation/lecteur';
import { poserLesTextures } from '../kit/kit';
import { SAUVETAGE_DU_ROI } from './cinematiques/sauvetageDuRoi';

poserLesTextures();
monterLaScene(document.getElementById('cinematique')!, SAUVETAGE_DU_ROI);
