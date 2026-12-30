/** La clôture de la cascade : l'étape validée, la suite de la séquence, et les tables du jeu que ces étapes déclarent. */
import type { Get, Set } from '../flowTypes';
import { advanceCascade, finalizeCascade, reprendreLaPile, reprendreLePilote } from '../piloteDeCascade';
import { confierLaBorne } from '../sequenceOuverte';
import { parqueeHorsDeSaScene } from '../cascade';
import { gesteOuvert } from '../effets/gesteHorsCascade';
import { confierLaSuite, jouerLesClotures } from '../effets/suites';
import { checkPartyWiped } from '../partyWipe';
import { continueRestNights } from '../ouvertureDuRepos';
import { continueRiverDayAfterCascade } from '../riverVoyageFlow';
import { continueRiverDayAfterExposure } from '../perilsDuFleuve';
import { continueAirDayAfterCascade, continueAirDayAfterHealth } from '../altitudeDuVol';
import {
  continueSeaDayAfterCascade,
  suspendreLaJourneeDeMer,
  continueSeaDayAfterExhaustion,
  continueSeaDayAfterExposure,
  continueSeaDayAfterScorbut,
  continuerLeTempsEnMer,
  finalizePortArrival,
} from '../voyageEnMer/journee';
import * as travelFlow from '../travelFlow';
import { closeSequenceRound } from '../sequenceCore';
import { continueSeaActivitiesAfterCascade } from '../seaActivities';
import { reprendreLOuverture } from './ouverture';
import { enterRoundStartPause, franchirLeTour, jouerLaFinDuRound, reprendreLaRelance, resumeSuspendedAI } from './passageDuTour';
import { checkBattleOver } from './finDeCombat';
import { finishCombatEnd } from './victoire';
import { resumeManeuverDefense } from './suiteDuCoup';
import { resoudreLeCoup } from './coupAuJet';
import { confierLaSuiteDeLEtape } from './attaque';
import { attaqueDeLEtape } from '../etapeDAttaque';
import { coupSansOpposition, defenseDeLEtape } from './oppositionDuCoup';
import { porteurParId } from '../monde/combatants';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import type { PendingCascade } from '../pendings/cascade';

/** Les bornes de combat que porte la séquence close `done`. */
const bornesDeCombat = ({ ouvertureDuCombat, relanceDInitiative, combatEndBoundary, turnBoundary, repriseDuRound, roundBoundary }: PendingCascade) => ({
  ...(ouvertureDuCombat && { ouvertureDuCombat }), ...(relanceDInitiative && { relanceDInitiative }), ...(combatEndBoundary && { combatEndBoundary }),
  ...(turnBoundary && { turnBoundary }), ...(repriseDuRound && { repriseDuRound }), ...(roundBoundary && { roundBoundary }),
});

/** CLÔTURE d'une cascade — partagée par la validation d'étape (`validerLEtape`) et la sortie de son bilan (`terminerLaCascade`),
 *  posée par `brancherLeJeu` pour la reprise d'une séquence parquée. Le JOUR de voyage
 *  (`purpose:'travelDay'`) se ROUTE par domaine — fluvial (recalcul des km puis halte/arrivée) OU
 *  terrestre (marche forcée eager/nuit + halte/arrivée) : le domaine se lit sur le plan (`river`
 *  présent = descente fluviale), pas par deux chemins ad hoc. */
export function dispatchCascadeDone(get: Get, set: Set, done: ReturnType<typeof advanceCascade>): void {
  // Un geste hors cascade (document, désignation) que la séquence a ouvert tient la main : son dénouement, toutes bornes
  // comprises, se joue à sa fermeture, comme la suite d'un commit qui rend la main. #5640
  if (done && gesteOuvert(get())) { confierLaSuite(set, [{ verbe: 'denouerLaSequence', done }]); return; }
  // Une cascade de NUIT/voyage (faim, exposition, maladie) a pu anéantir tout le groupe : défaite AVANT
  // de reprendre la route — no-op en combat (`combatEndBoundary` gère la défaite via `battle`). Sous une défaite DÉJÀ
  // constatée, la séquence parquée depuis va au bout, comme son pilote (`piloteImmediat`).
  const dejaAneanti = get().partyWiped;
  if (done && checkPartyWiped(get, set)) { if (dejaAneanti) reprendreLaPile(get, set); return; }
  // `handled` : un dénouement a été joué (le filet `checkBattleOver` de fin ne se déclenche que pour
  // une clôture NON routée). Deux étages, dans l'ordre historique de la chaîne :
  //  (1) le dénouement de `purpose` — exclusif PAR CONSTRUCTION (une séquence porte UN `purpose`) ;
  //  (2) les BORNES portées par la séquence — CUMULATIVES depuis #942 L1 : deux fragments FUSIONNÉS
  //      (append de même `purpose`) apportent chacun sa borne ; une chaîne `else if` n'en jouait
  //      qu'UNE et affamait les autres (ex. `maneuverResume` mangé par `roundBoundary`).
  let handled = false;
  // Repos MULTI-JOURS (#347) : la nuit qui vient de se clore en enchaîne une AUTRE tant qu'il en
  // reste (une nuit INTERMÉDIAIRE d'un séjour ne porte jamais `travelHalt`, cf. `openRestNight` — seule la
  // DERNIÈRE nuit peut le porter).
  if (done?.purpose === 'night' && done.restNights && done.restNights.nightsLeft > 0) { continueRestNights(get, set, done.restNights, done.participants); handled = true; }
  else if (done?.purpose === 'travelDay') {
    handled = true;
    // Une journée que l'effet d'un péril a menée hors de sa scène est un voyage interrompu, dans tout milieu. #4115
    const quittee = parqueeHorsDeSaScene(get(), done);
    if (get().travelPlan?.river) continueRiverDayAfterCascade(get, set, done);
    else if (get().travelPlan?.air) continueAirDayAfterCascade(get, set, done);
    else if (get().travelPlan?.sea) (quittee ? suspendreLaJourneeDeMer : continueSeaDayAfterCascade)(get, set);
    else travelFlow.continueTravelDayAfterCascade(get, set, done);
  }
  // Exposition hydrique fluviale (MSRC 53-56) surfacée APRÈS le jour (#344) : la clôture reprend la fin du
  // jour (halte de nuit / arrivée), DIFFÉRÉE le temps du Test de Résistance — sinon le Repos et l'Exposition
  // se court-circuitent et la journée suivante ne se ré-arme jamais (patron du sibling `seaScorbut`).
  else if (done?.purpose === 'riverExposure') { continueRiverDayAfterExposure(get, set, done); handled = true; }
  else if (done?.purpose === 'airHealth') { continueAirDayAfterHealth(get, set, done); handled = true; }
  else if (done?.purpose === 'sequence') { closeSequenceRound(get, set, done); handled = true; } // manche de SÉQUENCE close → le socle résout puis rouvre/dénoue (noyau/sequenceCore)
  // Entretien-survie maritime surfacé au MJ (#272 résiduel, seam #275) : la clôture enchaîne la phase suivante de la journée.
  else if (done?.purpose === 'seaScorbut') { continueSeaDayAfterScorbut(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaExposure') { continueSeaDayAfterExposure(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaExhaustion') { continueSeaDayAfterExhaustion(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaHealth') { continuerLeTempsEnMer(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaActivities') { continueSeaActivitiesAfterCascade(get, set); handled = true; } // Activités en mer (#273 Étape 2) → Commerce d'opportunité séquencé puis halte
  // ── Étage 2 : BORNES portées par la séquence — plus une chaîne EXCLUSIVE (#942 L1) ──
  // Accostage à FINALISER à la clôture (désertion à la relâche surfacée, #387) : `travelPlan` est déjà nul
  // ici (l'arrivée l'a annulé) — la séquence porte sa continuation dans `portArrival`. Couture GÉNÉRALE
  // (la CLASSE « séquence dont la fermeture finalise une transition ») : `pendingCascade` est DÉJÀ null.
  // INDÉPENDANTE des trois bornes de combat ci-dessous : elle se joue TOUJOURS si présente.
  if (done?.portArrival) { finalizePortArrival(get, set, done.portArrival); handled = true; }
  // HALTE DE VOYAGE : la route reprend au matin, quel que soit le `purpose` de la séquence qui porte la borne — la nuit
  // elle-même, ou la séquence qui tenait la main quand la nuit sans jet s'est close. Une séquence qui tient encore le
  // slot la reçoit à son tour (`confierLaBorne`). #5167
  if (done?.travelHalt) {
    if (!confierLaBorne(get, set, { travelHalt: true })) travelFlow.continueTravelAfterNight(get, set);
    handled = true;
  }
  // La SUITE confiée à la séquence (#5904, `effets/suites.confierLaSuite`) : la continuation de l'appelant, pas un
  // dénouement — elle ne retient pas la reprise de l'IA.
  if (done?.apresSequence) jouerLesClotures(get, set, done.apresSequence);
  // Ce que la suite a ouvert tient la main : les bornes de combat attendent sa clôture. MyEdO/game#5211
  const bornes = done?.apresSequence && !done.maneuverResume && get().pendingCascade ? bornesDeCombat(done) : {};
  if (Object.keys(bornes).length && confierLaBorne(get, set, bornes)) return;
  // Fin de combat : l'écran de victoire/défaite prend la main. EXCLUSION MÉTIER déclarée avec les deux
  // bornes suivantes (jamais un accident de chaîne) — combat TERMINÉ ⇒ ni tour à reprendre, ni Round
  // suivant à ouvrir.
  if (done?.ouvertureDuCombat) { reprendreLOuverture(get, set, done.ouvertureDuCombat); handled = true; }
  if (done?.relanceDInitiative) { reprendreLaRelance(get, set, done.relanceDInitiative); handled = true; }
  if (done?.combatEndBoundary) { finishCombatEnd(get, set, done.combatEndBoundary); handled = true; } // Tests de fin de combat clos → écran de victoire/défaite
  // PRÉCÉDENCE déclarée `maneuverResume` > `roundBoundary` (le défaut que corrige #942 L1 était l'inverse :
  // la borne de Round, première dans la chaîne, AFFAMAIT la reprise de tour d'une séquence FUSIONNÉE).
  // Les deux bornes ne sont PAS équivalentes : au franchissement, `advanceTurn` a DÉJÀ posé `{turn: 0, round}` et
  // joué les décomptes une-fois-par-Round (`advanceTurn` → `resolveRoundBoundary` →
  // `openRoundEndCascade`) ; le `roundBoundary` de la séquence porte seulement `enterRoundStartPause`.
  // Lui céder la place SACRIFIE donc, pour le Round COURANT, la pause de début de Round et son reset
  // per-Round (`shotsThisTurn`/`acted`/`movementUsed`…) — au profit du tour EN COURS. Moindre mal :
  // l'inverse perd le tour définitivement (la pause pose `turn: -1` et GÈLE la machinerie,
  // `combatAdvanceBlocked`), alors que ce qu'`advanceTurn` re-dérivera est la borne du Round SUIVANT.
  // Chemin sans producteur mesuré aujourd'hui : `combatGate` bloque la fusion pendant un combat.
  else if (done?.maneuverResume) { resumeManeuverDefense(get, set, done.maneuverResume); handled = true; } // défense de manœuvre de zone close → reprendre le tour de la créature (attaques gratuites restantes / avance)
  else if (done?.turnBoundary) { franchirLeTour(get, set); handled = true; }
  else if (done?.repriseDuRound) { jouerLaFinDuRound(get, set, done.repriseDuRound); handled = true; }
  else if (done?.roundBoundary) { enterRoundStartPause(get, set); handled = true; } // Peur de fin de Round close → pause de début de Round (PAS resolveRoundBoundary : décomptes déjà appliqués)
  // REPRISE DE L'IA à la clôture — fondée sur l'ÉTAT (un combat tourne), jamais sur le `purpose` de
  // la séquence close : une séquence `'test'`/`'affichage'` peut s'ouvrir EN COMBAT (Test déclenché
  // par `routeTriggeredTest`, révélation d'un jet subi) et c'est ELLE qui gelait le tour via
  // `combatAdvanceBlocked` — la clôturer sans reprendre laissait l'IA figée. `resumeSuspendedAI`
  // porte ses propres gardes (`combatAdvanceBlocked` : bataille finie, autre pending, cascade encore
  // ouverte ; acteur actif non piloté par l'IA) : l'élargissement ne peut pas la faire agir à tort.
  // Continuation DÉTERMINISTE de la victoire différée (#345) d'abord : `checkBattleOver` a pu DIFFÉRER
  // la cascade de fin de combat tant que ce slot était occupé — on re-vérifie ICI, slot libre, sans
  // dépendre d'un clic (`fenetreValider('debutDuRound')`). Le garde `!pendingCascade` (checkBattleOver) protège la
  // double-ouverture. `handled` (dénouement déjà joué : pause de Round, reprise de manœuvre…) garde
  // la main sur son propre enchaînement.
  if (!handled && get().battle) {
    if (!checkBattleOver(get, set)) resumeSuspendedAI(get, set); // combat non terminé → reprendre l'IA
  }
  // REPRISE d'une séquence PARQUÉE (couture de CLÔTURE, #942 L1) par la reprise partagée (`reprendreLaPile`),
  // APRÈS le dénouement ci-dessus : s'il a ouvert la suite, le slot est tenu et elle passe d'abord.
  reprendreLaPile(get, set);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['victimeDuTir', 'jetDAttaque', 'jetDeDefense'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le dé de la victime est tombé : le coup reprend à sa résolution, sur celui que sa face désigne. LDB 14 l.104, l.114 ;
     *  CRB 036 l.203 */
    victimeDuTir: (get, set, step) => {
      const hasard = step.meta?.tirAuHasard;
      if (!hasard || !step.de?.result) return;
      const suspendu = resoudreLeCoup(get, set, hasard.pa, hasard.parmi[step.de.result.total - 1]);
      return confierLaSuiteDeLEtape(set, step, suspendu);
    },
    /** L'attaquant a jeté : son coup se résout. Une étape close sans jet n'en porte aucun. LDB 13 l.120-142 */
    jetDAttaque: (get, set, step) => {
      const pa = attaqueDeLEtape(step);
      if (!pa?.result) return {};
      const suspendu = resoudreLeCoup(get, set, { ...pa, result: pa.result });
      return confierLaSuiteDeLEtape(set, step, suspendu);
    },
    /** Le défenseur s'est opposé, ou a renoncé : le coup se résout avec son issue, celui d'une attaque pilotée par le jet qui
     *  l'attend (`openSurfacedDefense`), sinon celui de la machine. Une étape close sans jet n'en porte aucun.
     *  LDB 13 l.123 ; AA 86 l.79 ; CRB 021 l.592 */
    jetDeDefense: (get, set, step) => {
      const d = defenseDeLEtape(get(), step);
      // Hors bataille, l'assaillant est celui de la série d'attaques subies (`porteurParId`). MDG 79 l.65
      const attacker = porteurParId(get(), d.attackerId);
      const defender = porteurParId(get(), d.cibleId ?? d.defenderId);
      const lance = d.renonce && attacker && defender ? coupSansOpposition(get(), attacker, defender, d) : d.result;
      if (!attacker || !defender || !lance) return {};
      const { suite, weapon, withhold, defenseEnv: env, renonce, riposte, shieldReaction } = d;
      const oppose = { result: lance, defended: renonce, defenseEnv: env, ...(shieldReaction && !renonce ? { reaction: shieldReaction } : {}), ...(riposte != null ? { riposte } : {}) };
      const signal = resoudreLeCoup(get, set, suite.mode === 'pilotee'
        ? { ...suite.pa, ...oppose, location: lance.location ?? suite.pa.location }
        : { ...oppose, attackerId: attacker.id, targetId: defender.id, location: null, weapon, withhold, passe: suite.coup.passe, suite: suite.coup });
      return confierLaSuiteDeLEtape(set, step, signal);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    denouerLaSequence: (get, set, c) => dispatchCascadeDone(get, set, c.done),
    lancerLeCombat: (get, _set, { rencontre, onVictory, opts }) => get().lancerLeCombat(rencontre, onVictory, opts),
    reprendreLePilote: (get, set, c) => reprendreLePilote(get, set, c.sequence),
  },
} satisfies FragmentDeTables;

/** « Terminer » : ferme la cascade et enchaîne la suite (reprise de voyage…). Le joueur ne la joue qu'au bilan
 *  (`fenetreFermer('cascade')`, `MODAL_DEFS.cascade.sortieFermee`) ; l'abandon d'une manche à son ouverture la joue
 *  d'emblée (`jetRegler('cascade', 'abandon', true)`, `sequenceCore.ts`). */
export function terminerLaCascade(get: Get, set: Set): void {
  dispatchCascadeDone(get, set, finalizeCascade(get, set));
}

/** Valide l'étape courante de la cascade (`advanceCascade`) et joue le dénouement de la dernière : la clôture du flux
 *  `cascade` (`jetValider('cascade')`), et la suite d'un geste de combat qui rend la main au curseur. */
export function validerLEtape(get: Get, set: Set): void {
  dispatchCascadeDone(get, set, advanceCascade(get, set));
}
