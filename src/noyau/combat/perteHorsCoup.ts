/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale — l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup,
 * la Blessure critique qu'une règle impose, les Sorts hostiles qu'une op dissipe, le Test qu'une op impose, le dé d'une pièce d'armure menacée, la coque
 * qui prend feu, et la chute que son porteur rattrape. CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109 ; EER 014 l.68
 */
import type { OpsCtx } from '../../engine/ops';
import { loseWounds } from '../../engine/conditions';
import { jeuDeCritique, REGIMES_DE_CRITIQUE } from '../../engine/critical';
import { dispellableSpellsOn, dissipateSpell } from '../../engine/dispel';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures, subirUneBlessureCritique } from '../combatFlow';
import { prendreFeu } from '../incendieDeCoque';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { jouerLesFinsDEffet, routeTriggeredTest } from './triggeredTest';

/** Sous un régime de Critiques qui compte la perte hors coup, `perdreDesBlessures` sur le porteur tel qu'avant elle ;
 *  sinon la perte seule. CRB 038 l.9 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'onBlessureCritique' | 'onDissiperLesMalefices' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie' | 'onCoqueEnFlammes'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => {
      const cat = get().catalogue;
      return REGIMES_DE_CRITIQUE[jeuDeCritique(false, cat)].perteHorsCoup
        ? perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible))
        : loseWounds(cible, perte.blessures, perte.auteur, sortie, perte.mitigation, cat, undefined, perte.source);
    },
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiperLesMalefices: (cible, sortie) => {
      const cat = get().catalogue;
      const hostiles = dispellableSpellsOn([cible]).filter(({ spellId }) => {
        const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort dissipé');
        return !(sort.target?.kind === 'special' && sort.target.surUnObjet) && spellIsOffensive(sort, cat); // RM 48 l.45
      });
      for (const { spellId, casterId } of hostiles) {
        for (const { porteur, echus } of dissipateSpell([cible], spellId, casterId, sortie, cat)) sortie.push(...jouerLesFinsDEffet(get, set, porteur, echus));
      }
    },
    onTestImpose: (cible, epreuve, source) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, auteurId: null, source }),
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onCoqueEnFlammes: (coque, n, ctx) => prendreFeu(get, coque, n, ctx),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
  };
}
