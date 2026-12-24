/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale — l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup,
 * la Blessure critique qu'une règle impose, le Test qu'une op impose, le dé d'une pièce d'armure menacée, et la chute que
 * son porteur rattrape. LDB 18 l.17 ; CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109
 */
import type { OpsCtx } from '../../engine/ops';
import { battleRng } from '../battleRng';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures, porterUneTouche, subirUneBlessureCritique } from '../combatFlow';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { routeTriggeredTest } from './triggeredTest';

/** La perte hors coup est `perdreDesBlessures` sur le porteur tel qu'avant elle ; celle d'une touche, `porterUneTouche`.
 *  LDB 18 l.17 ; CRB 038 l.9 ; AA 07 l.36 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'onBlessureCritique' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => (perte.touche
      ? porterUneTouche(get, set, cible, perte, perte.touche, sortie)
      : perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible))),
    onBlessureCritique: (cible, blessure, sortie) => subirUneBlessureCritique(get, set, cible, blessure, sortie),
    onTestImpose: (cible, epreuve, source) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, source }),
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
  };
}
