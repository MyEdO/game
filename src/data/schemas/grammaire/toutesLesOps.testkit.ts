import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE, REGIMES_DES_EFFETS_DECLENCHES } from './mecanique/regimes';

/** La famille qui admet tout le vocabulaire : chaque classe d'ops à chemin restreint ouverte, marqueurs de combat
 *  compris. #5676 */
export const TOUTES_LES_OPS = mecaniqueDe({ ...REGIMES_DE_SCENE, ...REGIMES_DES_EFFETS_DECLENCHES, marqueursDeCombat: 'admis', alterations: 'admis', poussees: 'admis', teleportations: 'admis', rebonds: 'admis', oupsDeLAuteur: 'admis', dureeDeLaSource: 'admis', maladieDuSymptome: 'admis' });
