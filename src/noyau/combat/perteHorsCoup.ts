/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale — l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup,
 * la Blessure critique qu'une règle impose, la magie qu'une op dissipe, le Test qu'une op impose, le dé d'une pièce d'armure menacée, et la chute que
 * son porteur rattrape. CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109
 */
import type { OpsCtx } from '../../engine/ops';
import { loseWounds } from '../../engine/conditions';
import { jeuDeCritique, REGIMES_DE_CRITIQUE } from '../../engine/critical';
import { dispellableSpellsOn, dissipateSpell, dissiperLesPrieres } from '../../engine/dispel';
import { nomDe } from '../../engine/nom';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import type { Get, Set } from '../flowTypes';
import { instantaneAvantLeCoup, perdreDesBlessures, subirUneBlessureCritique } from '../combatFlow';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { jouerLesFinsDEffet, routeTriggeredTest } from './triggeredTest';

/** Sous un régime de Critiques qui compte la perte hors coup, `perdreDesBlessures` sur le porteur tel qu'avant elle ;
 *  sinon la perte seule. CRB 038 l.9 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'onBlessureCritique' | 'onDissiper' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => {
      const cat = get().catalogue;
      return REGIMES_DE_CRITIQUE[jeuDeCritique(false, cat)].perteHorsCoup
        ? perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible))
        : loseWounds(cible, perte.blessures, perte.auteur, sortie, perte.mitigation, cat, undefined, perte.source);
    },
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiper: (cible, { sorts, prieres, focalisation }, sortie) => {
      const cat = get().catalogue;
      const vises = sorts ? dispellableSpellsOn([cible]).filter(({ spellId }) => {
        if (sorts === 'tous') return true;
        const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort dissipé');
        return !(sort.target?.kind === 'special' && sort.target.surUnObjet) && spellIsOffensive(sort, cat); // RM 48 l.45
      }) : [];
      const retraits = [
        ...vises.flatMap(({ spellId, casterId }) => dissipateSpell([cible], spellId, casterId, sortie, cat)),
        ...(prieres ? dissiperLesPrieres(cible, sortie, cat) : []),
      ];
      for (const { porteur, echus } of retraits) sortie.push(...jouerLesFinsDEffet(get, set, porteur, echus));
      if (focalisation && cible.focus) {
        const { spell, dr } = cible.focus;
        cible.focus = undefined;
        sortie.push({ sorte: 'focalisation', lanceur: nomDe(cible), sort: { id: spell }, issue: { id: 'perdue', dr } });
      }
    },
    onTestImpose: (cible, epreuve, source) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, auteurId: null, source }),
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
  };
}
