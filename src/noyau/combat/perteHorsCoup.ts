/**
 * Les crochets de Blessure d'un `OpsCtx`, que tout site qui en bâtit un à effets étale, l'orchestrateur de séquence
 * compris, qui ne connaît aucun module de domaine (patron `campAdvantageHooks`, `./advantagePool`) : le Projectile qu'un Flow émet ; la perte hors coup ;
 * celui qui reçoit les Dégâts à la place de leur cible ; la Blessure critique qu'une règle impose ; la magie
 * qu'une op dissipe ; le Test qu'une op impose ; le dé d'une pièce d'armure menacée ; la coque qui prend feu ; la chute que
 * son porteur rattrape ; l'appui qu'une cible perd.
 * LDB 18 l.17 ; LDB 43 l.107 ; CRB 038 l.9 ; CRB 037 l.45 ; ADE3 27 l.21 ; CRB 021 l.109 ; EER 014 l.68 ; AA 77 l.33
 */
import type { OpsCtx } from '../../engine/ops/contexte';
import { garanti } from '../../lib/garanti';
import {
  dissiperLesPrieres,
  sortsQueDissipe,
} from '../../engine/dispel';
import { ouvrirAuSlotLibre } from '../piloteDeCascade';
import { pushStep } from '../cascade';
import type { Get, Set } from '../flowTypes';
import { crochetDuProjectile } from './sortSurCible';
import { perdreDesBlessures, subirUneBlessureCritique } from './critiquesDuCoup';
import { porterUneTouche } from './toucheSansJet';
import { instantaneAvantLeCoup } from './critique';
import { leverLeSort } from './etapes';
import { etapeDeDissipation } from './etapesDuMage';
import { renvoyerLInvoque } from '../summonFlow';
import { forcerLaRemontee } from '../plongee';
import { coupDeLaPerte } from './effetsDuCoup';
import { prendreFeu } from '../incendieDeCoque';
import { ouvrirLUsure } from '../usureDArmure';
import { rattraperLaChute } from '../effets/chute';
import { quitterSonAppui } from '../combatPlacement';
import { revealPurpose } from '../effets/journal';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { martyrGuardOf } from './hitModifiers';
import { jouerLesFinsDEffet, routeTriggeredTest } from './testsSubis';

/** La perte hors coup est `perdreDesBlessures` sur le porteur tel qu'avant elle, ou avant le coup qui l'inflige (`coupDeLaPerte`) ; celle d'une touche, `porterUneTouche` ;
 *  la séquence qu'elle ouvre hors combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). LDB 18 l.17 ; CRB 038 l.9 ; AA 45 l.15 */
export function crochetsDeBlessure(get: Get, set: Set): Required<Pick<OpsCtx, 'onProjectile' | 'onPerteHorsCoup' | 'martyrDe' | 'onBlessureCritique' | 'onDissiper' | 'onTestImpose' | 'onPieceMenacee' | 'onChute' | 'onPerteDAppui' | 'onTempsDeMaladie' | 'onCoqueEnFlammes' | 'onRemontee'>> {
  return {
    ...crochetDuProjectile(get, set),
    onPerteHorsCoup: (cible, perte, sortie) => ouvrirAuSlotLibre(get, set, () => (perte.touche
      ? porterUneTouche(get, set, cible, perte, perte.touche, sortie)
      : perdreDesBlessures(get, set, cible, perte, sortie, coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible)))),
    martyrDe: (cible) => martyrGuardOf(get(), cible, get().catalogue),
    onBlessureCritique: (cible, blessure, sortie, sort) => subirUneBlessureCritique(get, set, cible, blessure, sortie, sort),
    onDissiper: (cible, op, sortie, auteur) => {
      const cat = get().catalogue;
      const vises = sortsQueDissipe(op, cible, cat);
      if (op.essai) {
        for (const s of auteur ? vises : []) {
          const etape = etapeDeDissipation(get, garanti(auteur, s.spellId, 'auteur de la dissipation'), s, { gratuite: true });
          if (etape) pushStep(set, etape, revealPurpose('sequence', false));
        }
        return;
      }
      for (const sort of vises) sortie.push(...leverLeSort(get, set, [cible], sort, true));
      if (op.service) sortie.push(...renvoyerLInvoque(get, set, cible.id));
      if (op.spell) sortie.push(...leverLeSort(get, set, get().battle?.combatants ?? [cible], { spellId: op.spell.id, casterId: cible.id }, false));
      for (const { porteur, echus } of op.prieres ? dissiperLesPrieres(cible, sortie, cat) : []) sortie.push(...jouerLesFinsDEffet(get, set, porteur, echus));
    },
    onTestImpose: (cible, epreuve, source, label) => routeTriggeredTest(get, set, cible, cible, epreuve, { idNeuf: get().forgerUnId, auteurId: null, source, now: get().gameTime, ...(label === undefined ? {} : { label }) }),
    onPieceMenacee: (cible, fait) => ouvrirLUsure(get, set, cible, fait),
    ...crochetDeMaladie(get, set),
    onCoqueEnFlammes: (coque, n, ctx) => prendreFeu(get, coque, n, ctx),
    onRemontee: (coque) => forcerLaRemontee(get, set, coque),
    onChute: (cible, metres) => rattraperLaChute(get, set, cible, metres),
    onPerteDAppui: (cible) => quitterSonAppui(get, cible),
  };
}
