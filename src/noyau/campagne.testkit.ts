import { gelerLaConstante } from '../lib/gelerProfond';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { campagneDuJeu, type BuiltinCampaign } from './campagneLivree';
import type { CampagneLancee } from './persistance/bibliotheque';
import type { Get } from './flowTypes';
import { lancementDuProjet, poserLeLancement } from './lancementDeScenario';
import { refusDeLancer } from './partyFlow';
import { humanizeRefus } from './codex/refus';

/** POSE la campagne lancée `lancee` (`campagneDuJeu`) par le groupe en place, sur les primitives que joue le pont d'un
 *  hôte (`lancer`) : le refus du groupe (`refusDeLancer`), puis le lancement du projet (`lancementDuProjet`) posé sans
 *  démarrage (`poserLeLancement`) ; `sceneId` remplace sa scène d'entrée. Rend le refus du groupe, `null` quand la
 *  campagne est posée. */
export function poserLaCampagne(get: Get, lancee: CampagneLancee, sceneId: string = lancee.startSceneId): string | null {
  const refus = refusDeLancer(get());
  if (refus) return humanizeRefus(refus, get().catalogue);
  poserLeLancement(get, lancementDuProjet(lancee, get().party, sceneId, lancee.projet));
  return null;
}

/** Chaque campagne livrée lancée sous un catalogue, gelée : les tests qui la posent la partagent. #8108 */
const lancees = memoParIdentiteEtDeps<BuiltinCampaign, CampagneLancee>();

/** POSE (`poserLaCampagne`) la campagne livrée `livree`, lancée sous le catalogue de la partie. */
export function poserLaCampagneLivree(get: Get, livree: BuiltinCampaign, sceneId?: string): string | null {
  return poserLaCampagne(get, lancees(livree, [get().catalogue], () => gelerLaConstante(campagneDuJeu(livree))), sceneId);
}
