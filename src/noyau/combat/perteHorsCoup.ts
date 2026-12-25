/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale — l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : la perte hors coup,
 * la Blessure critique qu'une règle impose, la magie qu'une op dissipe, le Test qu'une op impose, le dé d'une pièce d'armure menacée, et la chute que
 * son porteur rattrape. LDB 18 l.17 ; CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109
 */
import type { OpsCtx } from '../../engine/ops';
import { dispellableSpellsOn, dissipateSpell, dissiperLesPrieres, isFromSpell, type DispellableSpell } from '../../engine/dispel';
import { nomDe } from '../../engine/nom';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { ouvrirAuSlotLibre, pushStep } from '../cascade';
import type { Get, Set } from '../flowTypes';
import { etapeDeDissipation, instantaneAvantLeCoup, perdreDesBlessures, porterUneTouche, subirUneBlessureCritique } from '../combatFlow';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute, revealPurpose } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { jouerLesFinsDEffet, routeTriggeredTest } from './triggeredTest';

/** La perte hors coup est `perdreDesBlessures` sur le porteur tel qu'avant elle ; celle d'une touche, `porterUneTouche` ;
 *  la séquence qu'elle ouvre hors combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). LDB 18 l.17 ; CRB 038 l.9 ; AA 07 l.36 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onPerteHorsCoup' | 'onBlessureCritique' | 'onDissiper' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie'>> {
  return {
    onPerteHorsCoup: (cible, perte, sortie) => ouvrirAuSlotLibre(get, set, () => (perte.touche
      ? porterUneTouche(get, set, cible, perte, perte.touche, sortie)
      : perdreDesBlessures(get, set, cible, perte, sortie, instantaneAvantLeCoup(cible)))),
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiper: (cible, { sorts, prieres, focalisation, domaines, chaos, essai }, sortie, auteur) => {
      const cat = get().catalogue;
      const duDomaine = (s: DispellableSpell): boolean => (!domaines && !chaos) || (!!chaos && entreeDe('spells', s.spellId, cat)?.family === 'chaos')
        || !!cible.activeEffects?.some((e) => isFromSpell(e, s.spellId, s.casterId) && domaines?.some((d) => d === e.spell?.domaine));
      const vises = sorts ? dispellableSpellsOn([cible]).filter((s) => {
        const { spellId } = s;
        if (!duDomaine(s)) return false;
        if (sorts === 'tous') return true;
        const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort dissipé');
        return !(sort.target?.kind === 'special' && sort.target.surUnObjet) && spellIsOffensive(sort, cat); // RM 48 l.45
      }) : [];
      if (essai) {
        for (const s of auteur ? vises : []) {
          const etape = etapeDeDissipation(get, garanti(auteur, s.spellId, 'auteur de la dissipation'), s, true);
          if (etape) pushStep(set, etape, revealPurpose('sequence', false));
        }
        return;
      }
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
