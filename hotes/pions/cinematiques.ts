/**
 * La page des cinématiques (`cinematiques/index.html`, construite par `cinematiques/construire.mjs`) : une scène du studio
 * d'animation, nommée par l'ancre de l'adresse, jouée d'un bout à l'autre par les figurines du jeu. MyEdO/game#7981
 */
import { monterLaScene } from '../kit/animation/lecteur';
import type { Scene } from '../kit/animation/scene';
import { poserLesTextures } from '../kit/kit';
import { BANC_DES_GESTES } from './cinematiques/bancDesGestes';
import { GUIDE_DE_LUSTRIE } from './cinematiques/guideDeLustrie';
import { SAUVETAGE_DU_ROI } from './cinematiques/sauvetageDuRoi';

/** Les scènes par leur ancre ; la première se joue sans ancre. */
export const SCENES: Record<string, Scene> = { 'sauvetage-du-roi': SAUVETAGE_DU_ROI, 'guide-de-lustrie': GUIDE_DE_LUSTRIE, gestes: BANC_DES_GESTES };

const racine = document.getElementById('cinematique');
if (racine) {
  poserLesTextures();
  monterLaScene(racine, SCENES[location.hash.slice(1)] ?? SAUVETAGE_DU_ROI);
}
