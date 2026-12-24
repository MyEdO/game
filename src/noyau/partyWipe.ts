/**
 * ANÉANTISSEMENT DU GROUPE HORS COMBAT — invariant global de non-viabilité.
 *
 * En combat, la défaite est constatée par `checkBattleOver` (`!heroesAlive` → `battle.over='defaite'`).
 * Hors combat (entretien/faim, exposition, maladie, cascade de nuit, damnation, effets de scène), rien
 * ne constatait la non-viabilité du groupe : un groupe entier mort de faim en mer laissait le voyage
 * continuer. `checkPartyWiped` est le pendant hors-combat, appelé aux carrefours de mort hors combat
 * (`avancerLeTemps` après l'entretien, la clôture de toute séquence hors combat — modale ou pilote
 * immédiat, `piloteInterrompu` —, la damnation, la clôture du tour de campagne sans engagé vivant) — il présente le
 * MÊME écran de défaite (drapeau `partyWiped`, lu par `CampaignView`) et purge les flux SUSPENDUS.
 *
 * Prédicat IDENTIQUE à la victoire de combat : « aucun héros hors d'action » (`isOutOfAction` couvre
 * mort, Inconscient, sorti de rencontre) — un groupe entièrement à terre est non-viable, qu'il soit
 * mort ou inconscient de faim.
 */
import { isOutOfAction } from '../engine/conditions';
import { bandeSortie, employeurDuGroupe, herosDeLaReserve } from './compagnies';
import type { Get, Set } from './flowTypes';
import { rencontreEngagee } from './monde/combatants';
import { emporterLesDamnes } from './partyFlow';
import type { PendingCascade } from './pendings';
import { bandesDesJoueurs } from './sieges';

/** Le groupe est-il anéanti HORS COMBAT ? Si oui, présente la défaite (drapeau `partyWiped`) et purge
 *  les flux suspendus (voyage, repos, cascades, Tests d'équipage) — jamais un écran de défaite SOUS une
 *  modale de campement/voyage. Renvoie true si la défaite est (déjà) posée ; sinon les damnés quittent le groupe
 *  (`laisserPartirLesDamnes`). No-op en combat et pendant une série d'attaques subies. */
export function checkPartyWiped(get: Get, set: Set): boolean {
  // En combat, `checkBattleOver` gère la défaite ; pendant une série d'attaques subies, sa fermeture (`fermerLaSerieSubie`).
  if (rencontreEngagee(get())) return false;
  if (get().partyWiped) return true;
  if (!groupeNonViable(get)) { // au moins un héros ENCORE EN ACTION (même prédicat que la fin de bataille)
    laisserPartirLesDamnes(get, set);
    return false;
  }
  set({
    partyWiped: true,
    mode: 'exploration',
    // Purge des flux SUSPENDUS (comme la fin de bataille remet le terrain à plat). Une CONTINUATION en
    // vol (#1508 : le reste d'un lot que le dé d'une chute faisait attendre) part avec eux, et c'est
    // l'issue juste : le groupe est anéanti, il n'y a plus personne à qui appliquer une suite. La
    // VICTOIRE, elle, ne purge pas — elle reprend par la couture universelle (`resumeSuspendedCascade`,
    // sortie de la victoire, `sortiesDIssueDeCombat`).
    pendingRest: null,
    pendingCascade: null,
    suspendedCascades: [],
    sequence: null,
    travelPlan: null,
    travelRecap: null,
    pendingSeaActivities: null,
    pendingShoreLeave: null,
  });
  return true;
}

/** Hors rencontre, au slot libre, les damnés d'un groupe viable le quittent (`emporterLesDamnes`). Joué au constat du groupe
 *  (`checkPartyWiped`) et au teardown du combat (`resumeSuspendedCascade`), son écran d'issue fermé. LDB 19 l.89 */
export function laisserPartirLesDamnes(get: Get, set: Set): void {
  if (!rencontreEngagee(get()) && !get().pendingCascade && !groupeNonViable(get)) emporterLesDamnes(get, set);
}

/** Prédicat de non-viabilité, SANS constat : aucun héros engagé encore en action, un damné n'étant plus du groupe, et aucune compagnie n'emploie un vivant
 *  des siens (`employeurDuGroupe`). Parmi d'autres bandes, ou partie d'elles chez son joueur (`bandeSortie`), le tour
 *  continue et l'anéantissement se lit à son terme (`termeDUneBande`). MyEdO/game#7024 ; MyEdO/game#5325 */
function groupeNonViable(get: Get): boolean {
  const s = get();
  if (bandesDesJoueurs(s).length > 1 || s.compagnies.some(bandeSortie)) return false;
  const siens = s.party.length > 0 || s.compagnies.some((c) => herosDeLaReserve(c).some((h) => h.gages?.detacheDe === s.compagnieDuGroupe));
  return siens && s.party.every((h) => h.damned || isOutOfAction(h)) && !employeurDuGroupe(s);
}

/**
 * LE PILOTE IMMÉDIAT ALLÉ AU BOUT A-T-IL ÉTÉ INTERROMPU ? (`runCascadeImmediate`, `piloterDepuisLeCurseur`) — pendant de
 * `dispatchCascadeDone`, qui constate au slot déjà rendu. Vrai = la séquence n'a PAS de dénouement à enchaîner : un slot
 * actif a changé, ou le groupe est anéanti. Un combat ouvert en vol a déjà arrêté le pilote ; un combat ouvert À
 * L'ENTRÉE n'est pas une interruption : la séquence qu'il a pilotée en bataille se dénoue (#5647).
 * Hors combat, le pilote à contexte parque sa séquence dès qu'un applier ouvre ou étend celle du slot.
 * La garde du slot reste pour le pilote sans contexte : la clôture de ce qui est au slot prend la suite.
 * Sous un slot vivant, la défaite se constate à sa clôture (`dispatchCascadeDone`) : une purge ici
 * laisserait sa réconciliation le ressusciter sous l'écran de défaite.
 */
export function piloteInterrompu(get: Get, set: Set, slotALEntree: PendingCascade | null): boolean {
  const slot = get().pendingCascade;
  if (slot && slot !== slotALEntree) return true;
  if (slot) return groupeNonViable(get);
  return checkPartyWiped(get, set);
}
