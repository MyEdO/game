/**
 * Le crochet de la perte hors coup de l'op `wounds` (`OpsCtx.onPerteHorsCoup`), que tout site qui bâtit un `OpsCtx` à
 * effets étale — l'orchestrateur de séquence compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`,
 * `./advantagePool`). CRB 038 l.9
 */
import type { OpsCtx } from '../../engine/ops';
import { loseWounds } from '../../engine/conditions';
import { jeuDeCritique, REGIMES_DE_CRITIQUE } from '../../engine/critical';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures } from '../combatFlow';

/** Sous un régime de Critiques qui compte la perte hors coup, `perdreDesBlessures` sur le porteur tel qu'avant elle ;
 *  sinon la perte seule. CRB 038 l.9 */
export function crochetDePerteHorsCoup(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => {
      const cat = get().catalogue;
      return REGIMES_DE_CRITIQUE[jeuDeCritique(false, cat)].perteHorsCoup
        ? perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible))
        : loseWounds(cible, perte.blessures, perte.auteur, sortie, perte.mitigation, cat, undefined, perte.source);
    },
  };
}
