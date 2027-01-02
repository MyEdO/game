/** Les gestes du meneur. */
import { ceuxQuiEntendent } from '../voixDansLeBruit';
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import { activeCombatant } from '../arme';
import { cederLeMomentum, spendableAdvantage } from '../advantagePool';
import { regleDElanJoue } from '../../../engine/elan';
import { canTakeAction } from '../../../engine/porteeDUnTest';
import { stacks } from '../../../engine/pionsDEtat';
import { alliesAEncourager, alliesAPorteeDeVoix, encouragementDuMeneur } from '../../monde/commandTeam';
import type { Flow } from '../../../data/schemas/defs-scenes/effets';
import { lierAuChef } from './porte';
import { markActed } from '../tourPilote';
import { evDuGeste, journaliser } from '../../combatLog';
import { nomDe } from '../../../engine/nom';
import { ouvrirLeTestDuFlow } from '../../effets/branches';
import { contexteDeBord } from '../../monde/shipPostes';
import { DIFFICULTE_PAR_DEFAUT } from '../../../engine/types';
import { garanti } from '../../../lib/garanti';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../../data/schemas/catalogue/enjeuDeCascade';
import { combatConditionCtx } from '../flowEval';
import { faitsDuLieu } from '../../faitsDuLieu';
import { EMPTY_FLOW, testFlow } from '../../../engine/flowCore';
import { EVT, bus } from '../../bus';
import { distanceEntre } from '../../../engine/grid';
import { echelleDe } from '../../../geometry/grid';
import { bonusDe } from '../../../engine/characteristics';
import { refuserGeste } from '../../refusVisible';
import { t } from '../../../i18n';
import type { IdDIntimidation, IdDeCombattant, IdDeCondition } from '../../designations';
import { startIntimider } from '../../influenceAuCombat';
import { alliesDuRang } from '../../battement';
import { jouerFlowEntier } from '../../effets/marche';
import { runFlow } from '../../effets/effets';
import { alliesSansBouclier, payerLaReaction, prixDeLaReaction } from '../porteBouclier';
import { bouclierUtilisable } from '../../../engine/items/lots';
import type { EntreeDuJournal } from '../../../engine/journal';
import { emitCombatEvent } from '../../combatEvents';
import { refusDeTransmettreLElan } from '../../refusDuTour';
import type { GestesDe } from '../../classesDesActions';

/** Les verbes de la barre que `gestesDuMeneur` joue. */
export interface VerbesDeLaBarreDuMeneur {
  /** « Transmettre le Momentum » à l'allié `allieId` (`alliesAPorteeDeVoix`). CRB 037 l.29 */
  transmettreLeMomentum: (allieId: IdDeCombattant) => void;
  /** Retire l'État `etat` (`rule` de l'entrée) à l'allié `allieId` à portée de voix, plus un par DR après le premier. CRB 037 l.27 */
  encourager: (allieId: IdDeCombattant, etat: IdDeCondition) => void;
  /** Joue l'action d'intimidation `intimidationId` contre l'adversaire en vue `foeId` ; omis, ouvre le choix des cibles
   *  qu'elle offre. LDB 09 l.204 ; CRB 037 l.31-37 */
  tenterDIntimider: (intimidationId: IdDIntimidation, foeId?: IdDeCombattant) => void;
  /** L'actif perd le Momentum pour le donner à ses alliés du rang (`alliesDuRang`). CRB 021 l.228 */
  transmettreLeMomentumAuRang: () => void;
  /** Prête les PA du bouclier de l'actif à l'allié adjacent `allieId`, qui n'en tient pas (`alliesSansBouclier`). CRB 021 l.592 */
  transmettreLaProtection: (allieId: IdDeCombattant) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  transmettreLeMomentum: { classe: 'invité', qui: 'main' },
  encourager: { classe: 'invité', qui: 'main' },
  tenterDIntimider: { classe: 'invité', qui: 'main' },
  transmettreLeMomentumAuRang: { classe: 'invité', qui: 'main' },
  transmettreLaProtection: { classe: 'invité', qui: 'main' },
} as const satisfies GestesDe<VerbesDeLaBarreDuMeneur>;

/** Les gestes portés sur le moral et l'entraide : Momentum, encouragement, intimidation, protection. */
export function gestesDuMeneur(get: Get, set: Set) {
  return {
    // Sous `commandementDuLDB`, le Test est l'Action, et la réussite transfère 1 Avantage, plus 1 par DR (LDB 09 l.128 ;
    // LDB 13 l.106) ; sinon le Momentum se perd avant le Test, et l'allié qui le gagne est lié au porteur (CRB 037 l.29 ;
    // CRB 024 l.77 ; A53 de #6165).
    transmettreLeMomentum: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      if (!active || refusDeTransmettreLElan(battle, active, get().catalogue)) return;
      const duLDB = regleDElanJoue('commandementDuLDB', cat);
      if (duLDB && (battle.acted || !canTakeAction(active, cat))) return;
      const allie = alliesAPorteeDeVoix(get().scene, active, battle.combatants, cat).find((c) => c.id === allieId);
      if (!allie) return;
      const onSuccess: Flow = !ceuxQuiEntendent(get, active, [allie]).length ? EMPTY_FLOW : duLDB ? cederLeMomentum(get, set, active, [allie], 'transmettre-le-momentum', true) : { kind: 'sequence', etapes: [cederLeMomentum(get, set, active, [allie], 'transmettre-le-momentum'), lierAuChef(allie, active)] };
      if (duLDB) set({ battle: { ...markActed(get, set), action: null } }); // le Test EST l'Action
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'transmettre-le-momentum' } })] });
      ouvrirLeTestDuFlow(get, set, testFlow({ skill: { id: 'commandement' }, autrePartie: allie.id, ...contexteDeBord(battle.combatants, active.id, allie.id, 'equipage'), difficulty: DIFFICULTE_PAR_DEFAUT, label: garanti(entreeDe('actions', 'transmettre-le-momentum', cat), 'transmettre-le-momentum', 'action').label, stake: combatStakeRef('momentum-transmis', undefined, cat) }, onSuccess, EMPTY_FLOW),
        combatConditionCtx(active, {}, faitsDuLieu(get)), { actorId: active.id }, undefined, undefined);
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Sous `commandementDuLDB` : LDB 09 l.124-126 ; LDB 13 l.106, l.118. Sinon : CRB 037 l.27 ; A51 de #6165.
    encourager: (allieId: string, etat: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      if (!active?.pos || stacks(active, etat, cat)) return;
      let onSuccess: Flow;
      if (regleDElanJoue('commandementDuLDB', cat)) {
        if (battle.acted || !canTakeAction(active, cat)) return;
        const voix = alliesAPorteeDeVoix(get().scene, active, battle.combatants, cat);
        const allie = voix.find((c) => c.id === allieId);
        if (!allie) return;
        const depuis = active.pos;
        const ordre = [allie, ...voix.filter((c) => c !== allie && c.pos).sort((a, b) => distanceEntre(echelleDe(get().scene), depuis, a.pos!) - distanceEntre(echelleDe(get().scene), depuis, b.pos!))];
        const bsoc = bonusDe(active, 'sociabilite', undefined, cat);
        const libelle = garanti(entreeDe('actions', 'encourager', cat), 'encourager', 'action').label;
        const { bonus: points, rounds } = encouragementDuMeneur(cat);
        onSuccess = {
          kind: 'sequence',
          etapes: ceuxQuiEntendent(get, active, ordre).map((c, i): Flow => {
            const bonus: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: c.id, label: libelle, ops: [{ op: 'testMod', amount: points, contexte: 'psych', durationRounds: rounds }] } };
            return i < bsoc ? bonus : { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: i - bsoc + 1 }, alors: bonus };
          }),
        };
        set({ battle: { ...markActed(get, set), action: null } }); // le Test EST l'Action
      } else {
        const brises = alliesAEncourager(get().scene, active, battle.combatants, etat, cat);
        const allie = brises.find((c) => c.id === allieId);
        if (!allie) return void refuserGeste(get, set, { motif: 'etatNonPorte' });
        const proches = brises.filter((c) => c !== allie);
        let retiresAvant = 0;
        // L'allié à qui un État est retiré est lié au porteur : l'allié choisi d'office, un autre au DR qui lui en laisse un.
        // A53 de #6165
        onSuccess = {
          kind: 'sequence',
          etapes: ceuxQuiEntendent(get, active, [allie, ...proches]).flatMap((c): Flow[] => {
            const value = 1 - retiresAvant;
            const lien = retiresAvant ? { kind: 'si' as const, condition: { kind: 'slThreshold' as const, op: '>=' as const, value: retiresAvant + 1 }, alors: lierAuChef(c, active) } : lierAuChef(c, active);
            retiresAvant += Math.max(1, stacks(c, etat, cat)); // EER 084 l.77-85
            return [{ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: c.id, ops: [{ op: 'removeCondition', id: { id: etat }, value, valueParDR: { every: 1, amount: 1, apresLePremier: true } }] } }, lien];
          }),
        };
      }
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'encourager' } })] });
      ouvrirLeTestDuFlow(get, set, testFlow({ skill: { id: 'commandement' }, autrePartie: allieId, ...contexteDeBord(battle.combatants, active.id, allieId, 'apaiserLEquipage'), difficulty: DIFFICULTE_PAR_DEFAUT, label: t('cs.encouragerTest'), stake: combatStakeRef('encouragement', undefined, cat) }, onSuccess, EMPTY_FLOW),
        combatConditionCtx(active, {}, faitsDuLieu(get)), { actorId: active.id }, undefined, undefined);
      bus.emit(EVT.SCENE_DIRTY);
    },
    // LDB 09 l.204, l.273 ; CRB 037 l.31-37
    tenterDIntimider: (intimidationId: IdDIntimidation, foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active?.pos || !canTakeAction(active, get().catalogue)) return;
      startIntimider(get, set, active, intimidationId, foeId);
    },
    // CRB 021 l.228
    transmettreLeMomentumAuRang: () => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || refusDeTransmettreLElan(battle, active, get().catalogue)) return;
      const allies = alliesDuRang(get().scene, battle, active, get().catalogue);
      if (!allies.length) return;
      const don = cederLeMomentum(get, set, active, allies, 'momentum-au-rang');
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'momentum-au-rang' } })] });
      bus.emit(EVT.SCENE_DIRTY);
      jouerFlowEntier(runFlow(get, set, don));
    },
    // CRB 021 l.592
    transmettreLaProtection: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      const cout = active && prixDeLaReaction(spendableAdvantage(battle, active, cat), active, bouclierUtilisable(active, cat), 'porteBouclierPreteSesPa', cat);
      const allie = active && alliesSansBouclier(get().scene, battle, active, cat).find((c) => c.id === allieId);
      if (!active || cout == null || !allie) return;
      payerLaReaction(get, set, active, cout, { kind: 'action', id: 'protection-du-bouclier' });
      const sortie: EntreeDuJournal[] = [];
      emitCombatEvent('onProtectionPretee', { get, set, battle: get().battle, self: active, audience: [active], sink: (e) => sortie.push(e), triggerCtx: { victim: allie } });
      journaliser(get, set, sortie, 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'protection-du-bouclier' } })] });
      bus.emit(EVT.SCENE_DIRTY);
    },
  } satisfies FabriqueDuNoyau;
}
