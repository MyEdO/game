/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale — l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup,
 * la Blessure critique qu'une règle impose, le Test qu'une op impose, le dé d'une pièce d'armure menacée, et la chute que
 * son porteur rattrape. CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109
 */
import type { OpsCtx } from '../../engine/ops';
import { loseWounds } from '../../engine/conditions';
import { jeuDeCritique, REGIMES_DE_CRITIQUE } from '../../engine/critical';
import { battleRng } from '../battleRng';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures, subirUneBlessureCritique } from '../combatFlow';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../combatEffects';
import { tenuParUnHumain } from '../sieges';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { destinEnAttente, ouvrirLaFenetreDuDestin } from './hitModifiers';
import { routeTriggeredTest } from './triggeredTest';

/** Sous un régime de Critiques qui compte la perte hors coup, `perdreDesBlessures` sur le porteur tel qu'avant elle ;
 *  sinon la perte seule. CRB 038 l.9 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'onBlessureCritique' | 'onTestImpose' | 'onMort' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => {
      const cat = get().catalogue;
      return REGIMES_DE_CRITIQUE[jeuDeCritique(false, cat)].perteHorsCoup
        ? perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible))
        : loseWounds(cible, perte.blessures, perte.auteur, sortie, perte.mitigation, cat, undefined, perte.source);
    },
    onBlessureCritique: (cible, blessure, sortie) => subirUneBlessureCritique(get, set, cible, blessure, sortie),
    onTestImpose: (cible, epreuve, source) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, source }),
    onMort: (cible, cause) => {
      if (cible.kind !== 'heros' || !tenuParUnHumain(get(), cible.id)) return false;
      if (!destinEnAttente(get(), cible.id)) ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'immediate', cause });
      return true;
    },
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
  };
}
