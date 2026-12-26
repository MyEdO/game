/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale, l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup ;
 * celui qui reçoit les Dégâts à la place de leur cible ; la Blessure critique qu'une règle impose ; les Sorts hostiles
 * qu'une op dissipe ; le Test qu'une op impose ; le dé d'une pièce d'armure menacée ; la coque qui prend feu ; la chute que
 * son porteur rattrape.
 * LDB 18 l.17 ; LDB 43 l.107 ; CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109 ; EER 014 l.68
 */
import type { OpsCtx } from '../../engine/ops';
import { dispellableSpellsOn, dissipateSpell } from '../../engine/dispel';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { ouvrirAuSlotLibre } from '../cascade';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures, porterUneTouche, subirUneBlessureCritique } from '../combatFlow';
import { prendreFeu } from '../incendieDeCoque';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { martyrGuardOf } from './hitModifiers';
import { jouerLesFinsDEffet, routeTriggeredTest } from './triggeredTest';

/** La perte hors coup est `perdreDesBlessures` sur le porteur tel qu'avant elle ; celle d'une touche, `porterUneTouche` ;
 *  la séquence qu'elle ouvre hors combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). LDB 18 l.17 ; CRB 038 l.9 ; AA 07 l.36 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'martyrDe' | 'onBlessureCritique' | 'onDissiperLesMalefices' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie' | 'onCoqueEnFlammes'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => ouvrirAuSlotLibre(get, set, () => (perte.touche
      ? porterUneTouche(get, set, cible, perte, perte.touche, sortie)
      : perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible)))),
    martyrDe: (cible) => martyrGuardOf(get(), cible, get().catalogue),
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiperLesMalefices: (cible, sortie) => {
      const cat = get().catalogue;
      const hostiles = dispellableSpellsOn([cible], [], () => undefined, cat).filter(({ spellId }) => {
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
