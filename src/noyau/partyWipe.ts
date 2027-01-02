/**
 * ANÉANTISSEMENT DU GROUPE HORS COMBAT — invariant global de non-viabilité.
 *
 * En combat, la défaite est constatée par `checkBattleOver` (`!heroesAlive` → `battle.over='defaite'`).
 * Hors combat (entretien/faim, exposition, maladie, cascade de nuit, damnation, effets de scène), rien
 * ne constatait la non-viabilité du groupe : un groupe entier mort de faim en mer laissait le voyage
 * continuer. `checkPartyWiped` est le pendant hors-combat, appelé aux carrefours de mort hors combat
 * (`avancerLeTemps` après l'entretien, la clôture de toute séquence hors combat — modale ou pilote
 * immédiat, `piloteInterrompu` —, la damnation, la clôture du tour de campagne) — il présente le
 * MÊME écran de défaite (drapeau `partyWiped`, la fenêtre `aneantissement`) et purge les flux SUSPENDUS.
 *
 * Prédicat de la victoire de combat : « aucun héros hors d'action » (`isOutOfAction` couvre mort, Inconscient, sorti de
 * rencontre). Là où le temps se mène sans héros debout (`tempsSansHerosDebout`), l'évanoui qui se réveillera tient encore le
 * groupe (`perduSansReveil`).
 */
import { isOutOfAction } from '../engine/poseDesEtats';
import { refusDeRecuperation } from '../engine/rest';
import type { Combatant } from '../engine/types';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  bandeSortie,
  employeurDuGroupe,
  herosDeLaReserve,
  detenusDuGroupe,
} from './compagnies';
import { attendSonDestin } from './combat/hitModifiers';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { rencontreEngagee } from './monde/combatants';
import { emporterLesSortants } from './compositionDuGroupe';
import { attendreUnAbsent } from './retraitDuJeu';
import type { PendingCascade } from './pendings/cascade';
import { bandesDesJoueurs } from './sieges';
import { resetFields } from './stateFields';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le groupe est-il anéanti HORS COMBAT ? Si oui, présente la défaite (drapeau `partyWiped`) et purge
 *  les flux suspendus (voyage, repos, cascades, Tests d'équipage) — jamais un écran de défaite SOUS une
 *  modale de campement/voyage. Renvoie true si la défaite est (déjà) posée ; sinon les damnés et les retraités quittent le groupe
 *  (`laisserPartirLesSortants`). No-op en combat et pendant une série d'attaques subies ; la défaite attend le Destin en
 *  suspens d'un héros du groupe (`attendSonDestin`, `mortEnSuspens.defaite`, LDB 17 l.29), patron `checkBattleOver`. */
export function checkPartyWiped(get: Get, set: Set): boolean {
  // En combat, `checkBattleOver` gère la défaite ; pendant une série d'attaques subies, sa fermeture (`fermerLaSerieSubie`).
  if (rencontreEngagee(get())) return false;
  if (get().partyWiped) return true;
  if (horsDAction(get().party, get().catalogue) && attendreUnAbsent(get)) return get().partyWiped;
  if (!groupeNonViable(get)) { // au moins un héros ENCORE EN ACTION (même prédicat que la fin de bataille)
    laisserPartirLesSortants(get, set);
    return false;
  }
  if (get().party.some((h) => attendSonDestin(get(), h))) {
    for (const h of get().party) if (h.mortEnSuspens) h.mortEnSuspens.defaite = true;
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
    ...resetFields('aneantissement'),
    travelPlan: null,
    travelRecap: null,
  });
  return true;
}

/** Hors rencontre, au slot libre, les damnés d'un groupe viable le quittent (`emporterLesSortants`), et les retraités quand un
 *  compagnon resté est encore en action, ou quand tous partent. Joué au constat du groupe
 *  (`checkPartyWiped`) et au teardown du combat (`resumeSuspendedCascade`), son écran d'issue fermé. LDB 19 l.89 ;
 *  LDB 06 l.482 */
export function laisserPartirLesSortants(get: Get, set: Set): void {
  if (rencontreEngagee(get()) || get().pendingCascade) return;
  if ((horsDAction(get().party, get().catalogue) && attendreUnAbsent(get)) || groupeNonViable(get)) return;
  const restants = get().party.filter((h) => !h.retraite);
  emporterLesSortants(get, set, !restants.length || !horsDAction(restants, get().catalogue));
}

/** Prédicat de non-viabilité, SANS constat : aucun héros engagé encore en action (là où le temps se mène sans héros debout, tous perdus, `perduSansReveil`), un damné n'étant plus du groupe, aucune compagnie n'emploie un vivant
 *  des siens (`employeurDuGroupe`), et, au tour de campagne, aucun des siens ne vit en geôle (`detenusDuGroupe`), d'où il peut s'évader.
 *  Parmi d'autres bandes, ou partie d'elles chez son joueur (`bandeSortie`), le tour
 *  continue et l'anéantissement se lit à son terme (`termeDUneBande`). MyEdO/game#7024 ; MyEdO/game#7658 ; MyEdO/game#5325 */
function groupeNonViable(get: Get): boolean {
  const s = get();
  if (bandesDesJoueurs(s).length > 1 || s.compagnies.some(bandeSortie)) return false;
  const aucunEnJeu = horsDAction(s.party, s.catalogue) && (!tempsSansHerosDebout(s) || s.party.every((h) => perduSansReveil(h, s.catalogue)));
  const siens = s.party.length > 0 || s.compagnies.some((c) => herosDeLaReserve(c).some((h) => h.gages?.detacheDe === s.compagnieDuGroupe));
  return siens && aucunEnJeu && !employeurDuGroupe(s) && !(s.tourDeCampagne && detenusDuGroupe(s).some((d) => !d.heros.dead));
}

/** Le temps de `s` se mène-t-il sans héros debout : sous la règle `groupe-evanoui-se-reveille`, à l'interlude, dont la clôture passe les
 *  semaines (`cloreLInterlude`), et au tour de campagne hors d'une visite. MyEdO/game#7743 ; MyEdO/game#7160 */
const tempsSansHerosDebout = (s: ReturnType<Get>): boolean => !!s.interlude || (!!s.tourDeCampagne && !enVisite(s)) || regle('groupe-evanoui-se-reveille', s.catalogue);

/** Le groupe de `s` est-il la compagnie dont `s` joue la visite d'un site (`partieDeLaRencontre`) : la scène l'y mène, non le tour. MyEdO/game#7015 */
const enVisite = (s: Jeu): boolean => {
  const affaire = s.tourDeCampagne?.rencontres[0];
  return !!affaire && 'visite' in affaire && affaire.visite === s.compagnieDuGroupe;
};

/** `h` est-il perdu pour le groupe quand le temps passe : mort, damné, ou évanoui à 0 Blessure que la privation empêche de se
 *  réveiller (`refusDeRecuperation`). LDB 17 l.31 ; LDB 18 l.336 ; MyEdO/game#7743 */
const perduSansReveil = (h: Combatant, cat: Catalogue): boolean =>
  !!h.dead || !!h.damned || (h.wounds.current <= 0 && isOutOfAction(h, cat) && refusDeRecuperation(h, cat) === 'prive');

/** Aucun des `heros` n'est encore en action, un damné n'étant plus du groupe. */
const horsDAction = (heros: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean => heros.every((h) => h.damned || isOutOfAction(h, cat));

/**
 * LE PILOTE IMMÉDIAT ALLÉ AU BOUT A-T-IL ÉTÉ INTERROMPU ? (`runCascadeImmediate`, `piloterDepuisLeCurseur`) — pendant de
 * `dispatchCascadeDone`, qui constate au slot déjà rendu. Vrai = la séquence n'a PAS de dénouement à enchaîner : un slot
 * actif a changé, ou le groupe s'est anéanti depuis l'entrée (`aneantiALEntree` : il l'était déjà, la levée d'une recrue
 * de secours va au bout). Un combat ouvert en vol a déjà arrêté le pilote ; un combat ouvert À L'ENTRÉE n'est pas une
 * interruption : la séquence qu'il a pilotée en bataille se dénoue (#5647).
 * Hors combat, le pilote à contexte parque sa séquence dès qu'un applier ouvre ou étend celle du slot.
 * La garde du slot reste pour le pilote sans contexte : la clôture de ce qui est au slot prend la suite.
 * Sous un slot vivant, la défaite se constate à sa clôture (`dispatchCascadeDone`) : une purge ici
 * laisserait sa réconciliation le ressusciter sous l'écran de défaite.
 */
export function piloteInterrompu(get: Get, set: Set, slotALEntree: PendingCascade | null, aneantiALEntree: boolean): boolean {
  const slot = get().pendingCascade;
  if (slot && slot !== slotALEntree) return true;
  if (aneantiALEntree) return false;
  if (slot) return groupeNonViable(get);
  return checkPartyWiped(get, set);
}
