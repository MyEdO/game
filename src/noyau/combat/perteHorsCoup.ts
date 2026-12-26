/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale, l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : le Projectile qu'un Flow émet ; la perte hors coup ;
 * celui qui reçoit les Dégâts à la place de leur cible ; la Blessure critique qu'une règle impose ; la magie
 * qu'une op dissipe ; le Test qu'une op impose ; le dé d'une pièce d'armure menacée ; la coque qui prend feu ; la chute que
 * son porteur rattrape.
 * LDB 18 l.17 ; LDB 43 l.107 ; CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109 ; EER 014 l.68
 */
import type { OpsCtx } from '../../engine/ops';
import {
  dispellableSpellsOn,
  dissiperLesPrieres,
  isFromSpell,
  type DispellableSpell,
} from '../../engine/dispel';
import { spellIsOffensive } from '../../engine/polariteDesOps';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { garanti } from '../../lib/garanti';
import { ouvrirAuSlotLibre, pushStep } from '../cascade';
import type { Get, Set } from '../flowTypes';
import {
  crochetDuProjectile,
  instantaneAvantLeCoup,
  perdreDesBlessures,
  porterUneTouche,
  subirUneBlessureCritique,
  leverLeSort,
  etapeDeDissipation,
} from '../combatFlow';
import { coupDeLaPerte } from './effetsDuCoup';
import { prendreFeu } from '../incendieDeCoque';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute, revealPurpose } from '../combatEffects';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { martyrGuardOf } from './hitModifiers';
import { jouerLesFinsDEffet, routeTriggeredTest } from './triggeredTest';

/** La perte hors coup est `perdreDesBlessures` sur le porteur tel qu'avant elle, ou avant le coup qui l'inflige (`coupDeLaPerte`) ; celle d'une touche, `porterUneTouche` ;
 *  la séquence qu'elle ouvre hors combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). LDB 18 l.17 ; CRB 038 l.9 ; AA 07 l.36 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onProjectile' | 'onPerteHorsCoup' | 'martyrDe' | 'onBlessureCritique' | 'onDissiper' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onTempsDeMaladie' | 'onCoqueEnFlammes'>> {
  return {
    ...crochetDuProjectile(get, set),
    onPerteHorsCoup: (cible, perte, sortie) => ouvrirAuSlotLibre(get, set, () => (perte.touche
      ? porterUneTouche(get, set, cible, perte, perte.touche, sortie)
      : perdreDesBlessures(get, set, cible, perte, sortie, coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible)))),
    martyrDe: (cible) => martyrGuardOf(get(), cible, get().catalogue),
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiper: (cible, { sorts, prieres, domaines, chaos, essai }, sortie, auteur) => {
      const cat = get().catalogue;
      const duDomaine = (s: DispellableSpell): boolean => (!domaines && !chaos) || (!!chaos && entreeDe('spells', s.spellId, cat)?.family === 'chaos')
        || !!cible.activeEffects?.some((e) => isFromSpell(e, s.spellId, s.casterId) && domaines?.some((d) => d === e.spell?.domaine));
      const vises = sorts ? dispellableSpellsOn([cible], [], () => undefined, cat).filter((s) => {
        const { spellId } = s;
        if (!duDomaine(s)) return false;
        if (sorts === 'tous') return true;
        const sort = garanti(entreeDe('spells', spellId, cat), spellId, 'Sort dissipé');
        return !(sort.target?.kind === 'special' && sort.target.surUnObjet) && spellIsOffensive(sort, cat); // RM 48 l.45
      }) : [];
      if (essai) {
        for (const s of auteur ? vises : []) {
          const etape = etapeDeDissipation(get, garanti(auteur, s.spellId, 'auteur de la dissipation'), s, { gratuite: true });
          if (etape) pushStep(set, etape, revealPurpose('sequence', false));
        }
        return;
      }
      for (const sort of vises) sortie.push(...leverLeSort(get, set, [cible], sort, true));
      for (const { porteur, echus } of prieres ? dissiperLesPrieres(cible, sortie, cat) : []) sortie.push(...jouerLesFinsDEffet(get, set, porteur, echus));
    },
    onTestImpose: (cible, epreuve, source) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, auteurId: null, source }),
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onCoqueEnFlammes: (coque, n, ctx) => prendreFeu(get, coque, n, ctx),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
  };
}
