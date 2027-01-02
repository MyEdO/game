/** Le passage du tour et du Round : clôture, relance d'Initiative, limite, ouverture. */

import type { Get, Set as SetFn } from '../flowTypes';
import { aiDriven, detientLAutoriteDuJeu } from '../netOwnership';
import { combatAdvanceBlocked } from '../combatGate';
import { reprendreLesTirsRapides, runPreemptShots } from './tirsPreventifs';
import { activeCombatant } from './arme';
import { armerLaSuite, redeciderLeTour, reprendreLaSuite, runEnemyAI, servirLaFrappePilotee } from './tourDeLIA';
import { beatHold } from '../combatDirector';
import { causeDeLaMortLente, inDeathCondition } from '../../engine/conditions';
import { isOutOfAction, sourceDeLEtat } from '../../engine/poseDesEtats';
import { drainerLesGratuites } from './attaque';
import { inBattleId } from '../monde/combatants';
import {
  donneUneActionImmediate,
  ecoulerLeTour,
  effacerLesTelegraphes,
  etatDeTourNeuf,
  ordreDuRound,
  sauterLeTour,
  sonTourSOuvre,
  suspendreLaLimiteDuRound,
} from './tour';
import { sealApproachMoves, tourEnJeu } from './tourPilote';
import { mouvementDonne, prendreLActionDeLaMonture } from '../mount';
import { remettreLesAttaquesAchetees, roundEndAdvantageTransfer } from './advantagePool';
import { finirLaMarche } from './etrier';
import { fireTurnEndTriggers, oublierLeTour, ouvrirLeTestDePerteDeSang } from './turnHooks';
import { passerLOccasion } from '../poursuiteDuCombat';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './finDeCombat';
import { ramenerAuLanceur } from '../summonFlow';
import { ouvrirLeDeplacementDesVortex } from './vortex';
import { proposerLaPoursuite } from '../poursuiteDuDesengage';
import { deciderDuVol } from './vol';
import { OUPS, ouvrirLeTour, publierLaTransition } from './oups';
import { ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import { nomDe } from '../../engine/nom';
import { EVT, bus } from '../bus';
import { garanti } from '../../lib/garanti';
import type { Applique } from '../../engine/faits';
import { constaterDeces } from '../../engine/fortune';
import { comptePorteursDeSuite } from '../effets/suites';
import { avancerLesCoquesLancees } from '../conduiteDeCoque';
import { TIME_COST } from '../../engine/timeCost';
import { entreeDeJalon } from '../../engine/journal';
import { regleActive } from '../../data/schemas/catalogue/catalogue';
import { bornerLaSequenceOuverte, confierLaBorne } from '../sequenceOuverte';
import { ouvrirLaPhaseDInitiative, ouvrirLeDepartage } from './initiativeDeCombat';
import type { PendingCascade } from '../pendings/cascade';
import { combatOrder } from '../combatSetup';
import { isMerScene } from '../monde/scene';
import { emitCombatEvent } from '../combatEvents';
import { agitEnHeros } from '../sieges';
import { pushReveal, revealPurpose } from '../effets/journal';
import { t as tr } from '../../i18n';
import { ouvrirLaFenetreDuDestin } from './hitModifiers';
import type { Combatant } from '../../engine/types';
import { groupAdvantage } from '../../engine/advantagePool';
import { direLElan, partenaireDElan, perdreLElan, porteLaReserve } from '../../engine/elan';
import { passerLeRoundDesInfluences } from '../../engine/influence';
import { decayEngagement, isEngagedWith } from '../../engine/engagement';
import { crochetsDeBlessure } from './perteHorsCoup';
import { decayZones, zonesEnJeu } from '../monde/zones';
import { changerLesZones } from '../effets/echeances';
import { passerLeTourEnPriere } from '../effets/soins';
import { accorderLesSols } from './coup';
import { type Jeu } from '../etat';
import { tourEnCoursDe } from '../etatDeBataille';
import { cadenceAutoCombat } from '../../engine/cadence';
import { MAIN_RENDUE, jouerFlowEntier } from '../effets/marche';
import { programmer } from '../plateforme';
import { arriveesDues } from './crochets';
import type { BuiltCascadeStep } from '../stepBrand';
import { impactsDus } from './impacts';
import { brulerLesMeches } from '../enginsAmorces';
import { collectHeroRoundEndUpkeep } from './roundHooks';
import { etapesDesProlongations } from './prolongations';
import { collectRoundEndPsych, combatPsychBands, passeDePsy } from './psychologie';
import { openSequence } from '../rollSeam';
import { refermer } from '../stateFields';
import { COND } from '../../engine/etatsNommes';


/** Reprend le tour de l'IA suspendu par une fenêtre (défense, incantation, Destin…) : il se POURSUIT sur son budget
 *  vivant (« poursuivre », `poursuivreLeTour`), sauf si un geste de ce tour attend encore — alors `maybeRunEnemyTurn`, seul point de reprise, le réarme s'il est
 *  parqué. Le tour d'un acteur que l'IA ne pilote pas ne finit jamais ici : il reste au joueur. No-op si le combat
 *  est terminé. */
export function resumeEnemyTurn(get: Get, set: SetFn): void {
  if (!detientLAutoriteDuJeu(get()) || combatAdvanceBlocked(get()) || reprendreLesTirsRapides(get, set)) return;
  const active = activeCombatant(get().battle!);
  if (!active || !aiDriven(get(), active) || !armerLaSuite(get, set, active, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'))) maybeRunEnemyTurn(get, set);
}

/** Reprend un tour d'IA SUSPENDU par la séquence de conséquences de combat (jets, révélations) une
 *  fois qu'elle est CLOSE — appelée par la fin de cette séquence (`jetValider('cascade')`, la sortie du bilan →
 *  `dispatchCascadeDone`), seule couture depuis #942 L8. Garde alignée sur celle de `resumeEnemyTurn`. */
export function resumeSuspendedAI(get: Get, set: SetFn): void {
  const s = get();
  if (!detientLAutoriteDuJeu(s) || combatAdvanceBlocked(s) || reprendreLesTirsRapides(get, set)) return;
  const battle = s.battle!;
  const active = activeCombatant(battle);
  if (!active || servirLaFrappePilotee(get, set, battle, active) || !aiDriven(s, active)) return;
  // L'acteur IA actif est MORT pendant la conséquence suspendue (ex. critique défensif du héros — un
  // démembrement — qui tue le chargeur PENDANT sa propre attaque) → son tour est terminé : AVANCER au
  // combattant suivant. `advanceTurn` saute de lui-même les hors-combat.
  if (isOutOfAction(active, get().catalogue)) { advanceTurn(get, set); return; }
  // Acteur IA ayant déjà agi (conséquence d'attaque) → ses gratuites restantes, puis fin de tour. LDB 85 l.41-43 ; #1858
  if (battle.acted) {
    if (drainerLesGratuites(get, active)) return;
    resumeEnemyTurn(get, set);
    return;
  }
  // Tour sans Action consommée : décidé, il reprend SA suite ; non décidé, il se décide (#1852, #3058).
  maybeRunEnemyTurn(get, set);
}

export function advanceTurn(get: Get, set: SetFn) {
  // Pause de début de Round (PERSONNE n'est actif, turn -1) : un advanceTurn retardataire (timer
  // d'IA en vol) ne doit pas ré-incrémenter le tour SOUS la pause — `lancerLeRound` le posera.
  if (get().pendingRoundStart) return;
  if (combatAdvanceBlocked(get())) return;
  if (get().localIntent) set({ localIntent: null }); // l'intention armée appartient au tour qui s'achève
  const battle = get().battle!; // non-null garanti par combatAdvanceBlocked ci-dessus
  // La Charge ne vaut que pour le tour où elle a lieu (Cornes LDB 85, Épuisante LDB 62 l.317) :
  // consommée au passage au combattant suivant (filet de sécurité, l'IA la consomme aussi en chemin).
  const prevActive = inBattleId(battle, battle.order[battle.turn]);
  if (prevActive && aiDriven(get(), prevActive) && !isOutOfAction(prevActive, get().catalogue)) deciderDuVol(get, prevActive);
  if (prevActive) effacerLesTelegraphes(get, set, prevActive.id); // les télégraphes de l'acteur sortant appartiennent au tour qui s'achève
  // Dernière porte d'irrévocabilité du déplacement (`noteApproachMove`) :
  // passer la main fige ce qui a été parcouru → les approches en attente sont dues (LDB 21 l.27).
  sealApproachMoves(get, set, prevActive);
  const horsDuTour = battle.actionsImmediates?.reprise !== undefined;
  if (!horsDuTour && (prevActive?.riderId || prevActive?.mountable) && battle.acted) prendreLActionDeLaMonture(prevActive); // AA 67 l.13
  if (prevActive?.chargedThisTurn) prevActive.chargedThisTurn = false;
  if (prevActive?.chargeAvecAvantage) prevActive.chargeAvecAvantage = false;
  if (prevActive) delete prevActive.elanDeCharge;
  if (prevActive?.observation === 'interrompue') delete prevActive.observation; // LDB 09 l.306
  if (prevActive?.approcheEprouvee) prevActive.approcheEprouvee = undefined;
  if (prevActive?.freeAttacksThisTurn) prevActive.freeAttacksThisTurn = undefined; // `Combatant.freeAttacksThisTurn`
  remettreLesAttaquesAchetees(battle.combatants, get().catalogue);
  if (prevActive?.pendingFreeAttacks) prevActive.pendingFreeAttacks = undefined; // la file des gratuites de créature se pose une fois par tour
  passerLeTourEnPriere(get, set, prevActive?.id, battle.acted); // LDB 43 l.97
  if (horsDuTour) return cloreLActionImmediate(get, set);
  if (prevActive?.sansGainDElan) prevActive.sansGainDElan = undefined;
  if (prevActive) ecoulerLeTour(get, set, prevActive.id, 'fin');
  if (prevActive) finirLaMarche(get, set, prevActive);
  fireTurnEndTriggers(get, set, prevActive); // effets de bord « fin de tour » authorés (inerte sans donnée)
  if (passerLOccasion(get, set, prevActive) && checkBattleOver(get, set)) return;
  if (prevActive) ramenerAuLanceur(get, set, prevActive);

  const courant = get().battle;
  const sortant = courant && inBattleId(courant, courant.order[courant.turn]);
  const enMouvement = !!sortant && ouvrirLeDeplacementDesVortex(get, set, sortant.id);
  const perteDeSang = !!sortant && ouvrirLeTestDePerteDeSang(get, set, sortant);
  const poursuite = !!sortant && proposerLaPoursuite(get, set, sortant);
  if (enMouvement || perteDeSang || poursuite) return;
  franchirLeTour(get, set);
}

/** Ouvre la prochaine Action jouée hors du tour (`BattleState.actionsImmediates`), avant que le tour avance : ceux qu'un effet
 *  en dote entrent dans la file et le perdent, puis le premier par Initiative prend la main, sans Mouvement ni déclencheur de
 *  tour. File vide : le tour revient à celui après qui il reprend, et rend `false`. VDM 27 l.98 ; VDM 57 l.264 */
function ouvrirLActionImmediate(get: Get, set: SetFn): boolean {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over) return false;
  const doues = battle.combatants.flatMap((c) => {
    const dons = (c.activeEffects ?? []).filter(donneUneActionImmediate(false));
    if (dons.length) c.activeEffects = c.activeEffects!.filter((e) => !dons.includes(e));
    return dons.map((): { id: string; mort?: undefined } => ({ id: c.id }));
  });
  const { file: attente = [], reprise = battle.order[battle.turn] ?? null } = battle.actionsImmediates ?? {};
  const file = [...attente, ...doues].flatMap((entree) => {
    const acteur = inBattleId(battle, entree.id);
    const rang = battle.order.indexOf(entree.id);
    return acteur && rang >= 0 && (entree.mort || !isOutOfAction(acteur, catalogue)) ? [{ entree, acteur, rang }] : [];
  }).sort((a, b) => a.rang - b.rang);
  if (!file.length) {
    if (battle.actionsImmediates) set({ battle: { ...battle, turn: reprise === null ? -1 : battle.order.indexOf(reprise), actionsImmediates: undefined, tourEnCours: undefined } });
    return false;
  }
  const [{ acteur, rang }] = file;
  set({ battle: { ...battle, tourEnCours: undefined, actionsImmediates: { reprise, file: file.map(({ entree }) => entree) } } });
  publierLaTransition(set, { kind: 'tour', turn: rang, acted: false, reserveTenue: undefined, engageAuDebutDuTour: undefined, partiEnVol: undefined, ...mouvementDonne(scene, battle, acteur, catalogue) });
  journaliser(get, set, [], 'detail', { extra: [evDuGeste('detail', { id: acteur.id, nom: nomDe(acteur) }, { verbe: 'joue', entite: { kind: 'action', id: 'action-de-plus' } })] });
  bus.emit(EVT.SCENE_DIRTY);
  maybeRunEnemyTurn(get, set);
  return true;
}

/** L'Action hors du tour est jouée : le mourant qui l'a prise meurt, puis la suivante s'ouvre, ou le tour avance.
 *  VDM 27 l.98 ; VDM 57 l.264 */
function cloreLActionImmediate(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  const immediates = garanti(battle?.actionsImmediates, undefined, 'Action hors du tour en cours');
  const [{ id, mort }, ...file] = immediates.file;
  set({ battle: { ...battle!, actionsImmediates: { ...immediates, file } } });
  const mourant = mort && inBattleId(get().battle, id);
  if (mourant) {
    const sortie: Applique = [];
    constaterDeces(mourant, mort.cause, mort.auteur, sortie, catalogue);
    journaliser(get, set, sortie, 'mort', { actorId: id });
    constaterLesMisesHorsDeCombat(get, set);
    if (checkBattleOver(get, set)) return;
  }
  franchirLeTour(get, set);
}

export function franchirLeTour(get: Get, set: SetFn): void {
  if (ouvrirLActionImmediate(get, set)) return;
  const { catalogue } = get();
  let battle = get().battle;
  if (!battle || battle.over) return;
  let turn = battle.turn;
  for (let i = 0; i < battle.order.length; i++) {
    turn += 1;
    if (turn >= battle.order.length) {
      // Les vortex dont le lanceur n'a pas eu de tour ce Round. VDM 10 l.82
      battle.turn = battle.order.length - 1;
      if (ouvrirLeDeplacementDesVortex(get, set)) return; // VDM 10 l.70-97
      // Franchissement de Round : upkeep (dégâts périodiques + 0 PB→Inconscient), puis la résolution
      // (morts lentes avec sauvetage par Destin) est déléguée à resolveRoundBoundary — résumable,
      // car elle peut suspendre (pendingFateSave / pendingRoundStart).
      const porteurs = comptePorteursDeSuite(get());
      avancerLesCoquesLancees(get, set);
      battle = get().battle;
      if (!battle || battle.over) return;
      const round = battle.round + 1;
      jouerFlowEntier(get().avancerLeTemps(TIME_COST.combatRound));
      battle = get().battle;
      if (!battle || battle.over) return;
      journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'round', round })], 'round');
      if (regleActive('combat-relancer-initiative', catalogue)) relancerLInitiative(get, set, round, porteurs);
      else entrerDansLeRound(get, set, round, porteurs);
      return;
    }
    const next = inBattleId(battle, battle.order[turn]);
    if (next && sonTourSOuvre(get(), next)) break;
    sauterLeTour(get, set, battle.order[turn]);
    oublierLeTour(get, set, battle.order[turn]);
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  // Tour suivant dans le MÊME Round.
  if (!ouvrirLeTour(get, set, turn)) return;
  maybeRunEnemyTurn(get, set);
}

/** L'ordre du Round `round` se pose (`ordreDuRound`), qui devait agir en dernier l'a payé, puis la fin du Round d'avant se
 *  joue. LDB 17 l.22-25 */
function entrerDansLeRound(get: Get, set: SetFn, round: number, porteurs: number): void {
  const { battle, catalogue } = get();
  if (!battle || battle.over) return;
  battle.order = ordreDuRound(battle.baseOrder ?? battle.order, battle.combatants, catalogue);
  for (const c of battle.combatants) if (c.actLastNextRound) { c.actLastNextRound = false; battle.log = prolonger(get(), battle.log, [evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'agirEnDernier' }, OUPS)]); }
  if (comptePorteursDeSuite(get()) > porteurs && confierLaBorne(get, set, { repriseDuRound: { round, lignes: [] } })) return;
  jouerLaFinDuRound(get, set, { round, lignes: [] });
}

/** Relance l'Initiative de ceux qui sont dans l'ordre (`ouvrirLaPhaseDInitiative`) avant le Round `round`. LDB 13 l.43 */
function relancerLInitiative(get: Get, set: SetFn, round: number, porteurs: number): void {
  const battle = garanti(get().battle, undefined, 'combat qui relance l’Initiative');
  const relance = { round };
  const enLice = battle.combatants.filter((c) => (battle.baseOrder ?? battle.order).includes(c.id));
  if (!ouvrirLaPhaseDInitiative(get, set, enLice, { relanceDInitiative: relance })) reprendreLaRelance(get, set, relance, porteurs);
}

/** L'Initiative relancée : le nouvel ordre canonique se pose et se départage (`ouvrirLeDepartage`), puis le Round
 *  s'ouvre. LDB 13 l.31, l.43 */
export function reprendreLaRelance(get: Get, set: SetFn, { round, ordonnee }: NonNullable<PendingCascade['relanceDInitiative']>, porteurs = comptePorteursDeSuite(get())): void {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over) return;
  if (!ordonnee) {
    const enLice = new Set(battle.baseOrder ?? battle.order);
    const order = combatOrder(battle.combatants, isMerScene(scene), catalogue).filter((id) => enLice.has(id));
    set({ battle: { ...battle, order, baseOrder: order } });
    if (ouvrirLeDepartage(get, set, { relanceDInitiative: { round, ordonnee: true } })) return;
  }
  entrerDansLeRound(get, set, round, porteurs);
}

/** Joue les crochets de fin de Round à partir de `apres`, puis la révélation de ses lignes de héros et la frontière. Un
 *  crochet qui ouvre un dé ou un Test tient la main : la suite se joue à la clôture de sa séquence (`repriseDuRound`).
 *  CRB 042 l.53-55 */
export function jouerLaFinDuRound(get: Get, set: SetFn, { round, lignes: dites, apres }: NonNullable<PendingCascade['repriseDuRound']>): void {
  const battle = get().battle;
  const lignes = [...dites];
  let porteurs = comptePorteursDeSuite(get());
  let suspendu = false;
  if (battle && !battle.over) {
    emitCombatEvent('onRoundEnd', {
      get, set, battle,
      reprise: {
        apres,
        suspend: (id) => {
          const avant = porteurs;
          porteurs = comptePorteursDeSuite(get());
          suspendu = porteurs > avant && confierLaBorne(get, set, { repriseDuRound: { round, lignes, apres: id } });
          return suspendu;
        },
      },
      sink: (entree, c) => {
        const b = get().battle;
        if (b) b.log = prolonger(get(), b.log, [ev('etat', entree, c?.id)]);
        if (c && agitEnHeros(get(), c)) lignes.push(entree);
      },
    });
  }
  if (suspendu) return;
  if (lignes.length) pushReveal(get, set, { kind: 'round', title: tr('cf.titreDeFinDeRound', { n: round - 1 }), lines: lignes });
  publierLaTransition(set, { kind: 'round', round });
  resolveRoundBoundary(get, set);
}

/**
 * Fin de Round, RÉSUMABLE : (1) résout les morts lentes une par une — pour un combattant à Destin,
 * suspend (pendingFateSave 'slow') ; (2) finalise les morts restantes ; (3) décrément d'Avantage
 * + Engagement (une seule fois, après toutes les morts) ; (4) pré-emption d'initiative (Chance,
 * 3e usage) sinon sélection de l'acteur + IA. Une fenêtre de Destin, déjà ouverte par un crochet de fin de Round ou
 * ouverte ici, la suspend (`limiteDuRound`) ; `reprendreLaLimiteDuRound` la rejoue.
 */
export function resolveRoundBoundary(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle || battle.over) return;
  if (get().pendingFateSave) return suspendreLaLimiteDuRound(set, 'morts');
  // (1) Un mourant à Destin non résolu → suspend : la RESSOURCE en décide, comme au coup (`finalizeHeroDeath`). LDB 17 l.9, l.29
  const dying = battle.combatants.find((c) => (c.fate ?? 0) > 0 && (c.mortEnSuspens || inDeathCondition(c, catalogue)));
  if (dying) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: dying.id, source: 'slow', cause: dying.mortEnSuspens?.cause ?? causeDeLaMortLente(dying) });
    return suspendreLaLimiteDuRound(set, 'morts');
  }
  // (2) Finaliser les morts lentes restantes (sans Destin) ; leurs déclencheurs suivent au balayage (`constaterLesMisesHorsDeCombat`).
  for (const c of battle.combatants) {
    if (!inDeathCondition(c, catalogue)) continue;
    const a: Applique = [];
    constaterDeces(c, causeDeLaMortLente(c), null, a, catalogue);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, evLines(a, 'mort', c.id));
  }
  // (2bis) LDB 16 l.105 ; AA 42 l.7 ; LDB 17 l.29 ; #1595 c.6240485441
  const doomedBleed = (battle.bleedDoomed ?? [])
    .map((id) => inBattleId(battle, id))
    .filter((c): c is Combatant => !!c && !c.dead && !c.outOfRencontre);
  const bleedFate = doomedBleed.find((c) => (c.fate ?? 0) > 0);
  if (bleedFate) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: bleedFate.id, source: 'slow', cause: { genre: 'hemorragie' } });
    return suspendreLaLimiteDuRound(set, 'morts');
  }
  for (const c of doomedBleed) {
    const a: Applique = [];
    constaterDeces(c, { genre: 'hemorragie' }, sourceDeLEtat(c, COND.hemorragique), a, catalogue);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, evLines(a, 'mort', c.id));
  }
  battle.bleedDoomed = undefined;
  // (3) Avantage : LDB 14 l.217 ; AA 84 l.43 ; CRB 037 l.17 ; CRB 035 l.31. Engagé périmé : LDB 13 l.171.
  if (groupAdvantage(catalogue)) {
    const vivante = garanti(get().battle, undefined, 'combat en fin de Round');
    vivante.log = prolonger(get(), vivante.log, evLines(roundEndAdvantageTransfer(battle, catalogue), 'detail'));
  }
  for (const c of battle.combatants) {
    if (porteLaReserve(c)) {
      const corps = [c, partenaireDElan(c)].filter((x) => x !== undefined);
      const dits = [
        ...(!groupAdvantage(catalogue) && !isOutOfAction(c, catalogue) && !corps.some((x) => x.gainedAdvThisRound) ? direLElan(c, perdreLElan(c, 1, 'finDeRound', catalogue)) : []),
        ...(corps.some((x) => x.meleeThisRound?.length) ? [] : direLElan(c, perdreLElan(c, 'tout', 'pauseDuCombat', catalogue))),
      ];
      const vivante = garanti(get().battle, undefined, 'combat en fin de Round');
      vivante.log = prolonger(get(), vivante.log, evLines(dits, 'detail', c.id));
    }
    passerLeRoundDesInfluences(c); // LDB 09 l.108, l.219
    c.partDeSort = undefined;
    c.usedShieldReactionRound = false; // Porte-Bouclier (variante AA 86 l.79) : « une fois par Round »
    c.ripostesThisRound = undefined; // LDB 10 l.1033
    c.freeAttacksThisRound = undefined; // CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.498
    c.servisCeRound = undefined; // EW 16 l.17-31
    c.dispelledThisRound = undefined; // Dissipation : « un seul Sort chaque Round » (LDB 46 l.159)
    c.incanteCeRound = undefined; // EDOC 105 l.17
  }
  // Nuée (LDB 85 l.253) : tout opposant ENGAGÉ avec une nuée perd 1 PB en fin de Round (submergé).
  const swarms = battle.combatants.filter((s) => s.swarm && !isOutOfAction(s, catalogue));
  if (swarms.length)
    for (const c of battle.combatants) {
      if (c.swarm || isOutOfAction(c, catalogue) || !swarms.some((s) => isEngagedWith(c, s))) continue;
      const consequences: Applique = [];
      crochetsDeBlessure(get, set).onPerteHorsCoup(c, { blessures: 1, lieu: 'corps', auteur: null, mitigation: 'sans' }, consequences);
      for (const e of consequences) {
        const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [e.sorte === 'fait' && e.fait.genre === 'etat' ? { kind: 'etat', entree: e, actorId: c.id, entite: { kind: 'etat', id: e.fait.id } } : { kind: 'degats', entree: e, actorId: c.id }]);
      }
    }
  for (const c of battle.combatants) c.gainedAdvThisRound = false;
  decayEngagement(battle.combatants);
  // « Avantages et Magie » : la convergence de Domaine ne vaut que DANS le Round (LDB 46 l.126-128).
  if (battle.domainCasts?.length) battle.domainCasts = undefined;
  // Zones persistantes (L11) : leur durée ; les zones épuisées se dissipent (fumée, Mur de feu…).
  if (battle.zones?.length) {
    const d = decayZones(zonesEnJeu({ battle }), get().gameTime, catalogue);
    const finies = changerLesZones(get, set, d.zones);
    accorderLesSols(get, set, d.finies, d.sols);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [...d.journal, ...finies].map((e) => ev('information', e)));
  }
  ouvrirLeRoundSuivant(get, set);
}

/** Reprend la limite de Round que la file du Destin tenait ; rend `false` quand elle n'en tenait aucune. LDB 17 l.29 */
export function reprendreLaLimiteDuRound(get: Get, set: SetFn): boolean {
  const limite = get().battle?.limiteDuRound;
  if (!limite) return false;
  set((s: Jeu) => ({ battle: s.battle && { ...s.battle, limiteDuRound: undefined } }));
  if (limite === 'morts') resolveRoundBoundary(get, set);
  else ouvrirLeRoundSuivant(get, set);
  return true;
}

/** La fin de la limite de Round, ses décomptes joués : l'issue du combat, les Tests de fin de Round, la pause du Round neuf. */
function ouvrirLeRoundSuivant(get: Get, set: SetFn): void {
  // (4) Le combat est-il terminé à ce franchissement ? (morts lentes finalisées ci-dessus → victoire/défaite,
  //     capture des récompenses incluse). On tranche AVANT de proposer la fenêtre d'initiative.
  if (checkBattleOver(get, set)) {
    if (get().pendingFateSave) suspendreLaLimiteDuRound(set, 'ouverture');
    return;
  }
  // (4bis) Psychologie de FIN de Round (LDB 21 l.19, l.25, l.39). APRÈS le Destin et les décomptes UNE-FOIS-PAR-ROUND
  //     de `resolveRoundBoundary` (Avantage/Nuée/Engagement/zones — DÉJÀ appliqués), on
  //     ouvre UNE cascade (une BANDE par entrée de règle, applier 'psychologieDeCombat') qui SUSPEND la suite jusqu'à
  //     résolution. À sa fermeture (`roundBoundary`), le store enchaîne DIRECTEMENT sur `enterRoundStartPause`
  //     — surtout PAS `resolveRoundBoundary` (qui re-jouerait ces décomptes). Sinon (aucune séquence due), on
  //     enchaîne ici même.
  openRoundEndCascade(get, set);
  if (get().pendingCascade) return;
  enterRoundStartPause(get, set);
}

/** Pause de DÉBUT DE ROUND (LDB 17 l.25) : on s'arrête au début du Round pour montrer l'initiative (frise
 *  d'initiative) et permettre la pré-emption (Chance, 3e usage). L'IA reste gelée jusqu'à « Commencer le round »
 *  (`lancerLeRound`) — cf. garde de maybeRunEnemyTurn. EN COOP (arbitrage 2026-06-11) et en Auto-combat solo, seul le
 *  Round 1 s'arrête. Posée une fois les Tests d'ouverture du Round joués : par `lancerLeCombat` et `resolveRoundBoundary`
 *  quand aucune séquence n'est due, sinon à la clôture de la séquence (borne `roundBoundary`). */
export function enterRoundStartPause(get: Get, set: SetFn): void {
  const b = get().battle;
  if (!b || b.over) return;
  for (const c of b.combatants) if (c.shotsThisTurn) c.shotsThisTurn = 0; // Salve : compteur de tirs réinitialisé à chaque Round
  const enMarche = Object.entries(b.survolees ?? {}).flatMap(([id, cases]) => (cases.length ? [id] : []));
  const reset = { ...b, ...etatDeTourNeuf(), crewActed: {}, survolees: {}, enMarche, carburantBrule: undefined }; // par Round (`BattleState.crewActed`, `survolees`, `enMarche`, `carburantBrule`)
  // Après le Round 1, les Rounds s'enchaînent sans pause en coop (sauf main levée) et en Auto-combat SOLO (l'IA joue
  // tout le groupe) ; le Round 1 garde sa pause (ready-check de la coop), comme le mode manuel/Rapide chaque Round.
  const enchaine = get().net.mode === 'local' ? cadenceAutoCombat() : !(b.handRaisedBy?.length);
  if (b.round > 1 && enchaine) {
    set({ battle: reset, ...refermer('pendingRoundStart') });
    lancerLeRound(get, set);
    return;
  }
  // Pause de début de Round : PERSONNE n'est actif (turn -1) — `lancerLeRound` posera le tour.
  set({ battle: { ...reset, turn: -1, handRaisedBy: [] }, pendingRoundStart: { round: b.round } });
}

/** Lance le Round que la pause tenait : la pause se ferme, ses participants au Tir rapide figés, puis les tirs
 *  d'interruption, et `ouvrirLeRound` au bout de leur boucle (LDB 11 l.97-103). Rien ne suit ici : la
 *  boucle qu'un tir suspend reprend au combat (`reprendreLesTirsRapides`). Corps de `fenetreValider('debutDuRound')`, joué
 *  aussi par l'enchaînement des Rounds sans pause. */
export function lancerLeRound(get: Get, set: SetFn): void {
  set(refermer('pendingRoundStart', 'preemptAiming'));
  jouerFlowEntier(runPreemptShots(get, set) ? MAIN_RENDUE : undefined);
}

/** IA : si le combattant actif est PILOTÉ par l'IA (ennemi sans MJ, allié IA ou héros en Auto-combat),
 *  il agit puis passe la main — cf. `aiDriven`. SEUL point de reprise d'un tour en cours (#1852, #3058, #3059) :
 *  rappelé par tout ce qui relance le combat (`reprendreLaCadence`, clôture d'une fenêtre, scrutation de recette), il
 *  réarme la frappe pilotée PARQUÉE du joueur, ne décide qu'un tour que l'IA n'a pas décidé, et ne réarme d'un tour
 *  décidé que sa suite PARQUÉE ; resté sans suite hors du jeu de son geste (`tourEnJeu`), il se re-décide, borné. */
export function maybeRunEnemyTurn(get: Get, set: SetFn) {
  if (!detientLAutoriteDuJeu(get())) return;
  if (!combatAdvanceBlocked(get()) && reprendreLesTirsRapides(get, set)) return;
  if (combatAdvanceBlocked(get(), { roundStart: true })) return;
  const battle = get().battle!;
  const active = activeCombatant(battle);
  if (!active) return;
  if (servirLaFrappePilotee(get, set, battle, active)) return;
  if (!aiDriven(get(), active)) return;
  // L'acteur que l'IA pilote est hors de combat : son tour est fini (comme `resumeSuspendedAI`).
  if (isOutOfAction(active, get().catalogue)) { advanceTurn(get, set); return; }
  const tour = tourEnCoursDe(battle, active.id);
  if (tour?.decide) {
    if (tour.parquee && tour.suite) reprendreLaSuite(get, set, active, tour);
    // Tour décidé resté sans suite hors du jeu de son geste (frappe rendue à la main puis défaite ou jouée, Auto-combat
    // remis, frappe pilotée caduque) : l'IA re-décide, bornée (`redeciderLeTour`).
    else if (!tour.suite && !tourEnJeu) redeciderLeTour(get, set, active);
    return;
  }
  programmer(() => runEnemyAI(get, set, active.id), beatHold(get, 'turnHandoff'));
}

/**
 * Cascade de FIN de Round (combat) — un SEUL `pendingCascade` fusionnant les Tests d'upkeep
 * INFLUENÇABLES (Empoisonné → récupération du Brisé → se-fatiguer, LDB 16) PUIS les BANDES de la passe
 * de Psychologie de fin de Round (`passeDePsy`, LDB 21 l.19, l.25, l.39). Les ENNEMIS sont déjà résolus en silence par les hooks
 * `roundBoundary` (poison-resist/broken-recovery/se-fatiguer). Ordre choisi : upkeep AVANT la
 * Peur (les effets de Round RAW — dont les hooks ennemi — précèdent la révélation/Psychologie de fin
 * de Round, et la sortie d'un État Sonné/Brisé peut influer sur l'état d'esprit) ; ENTRE familles cet
 * ordre est conservé, mais il vaut famille par famille (tous les upkeeps, puis les bandes)
 * et non plus héros par héros — une bande est UNE question posée à N héros, elle ne peut pas
 * s'entrelacer avec l'entretien de chacun d'eux. Appelée au franchissement de Round APRÈS
 * l'entretien/le Destin ; suspend l'IA jusqu'à résolution.
 */
export function openRoundEndCascade(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over || get().pendingFateSave) return; // une séquence en vol n'interdit rien : doctrine du slot (`startCascade`)
  arriveesDues(get, set);
  const steps: BuiltCascadeStep[] = impactsDus(get, set);
  brulerLesMeches(get, set);
  if (get().battle?.over) return;
  for (const c of get().battle!.combatants) {
    // Le porteur de tout siège entre par sa surface (#1262), même prédicat que les hooks `roundBoundary` et
    // `deferInteractiveTest`. LDB 16 l.68-78
    steps.push(...collectHeroRoundEndUpkeep(get, c));
  }
  const { etapes, journal } = etapesDesProlongations(get, set, get().gameTime);
  journaliser(get, set, journal, 'etat');
  steps.push(...etapes);
  // Psychologie du Round qui se CLÔT (le franchissement a déjà incrémenté `round`). LDB 21 l.19, l.25, l.39
  steps.push(...combatPsychBands(get().catalogue)(passeDePsy(get, set, collectRoundEndPsych, battle.round - 1)));
  // Séquence d'accueil : celle en vol, quel que soit son `purpose` (doctrine de `revealPurpose`), jamais parquée.
  if (steps.length) openSequence(get, set, { title: tr('step.finDeRound'), icon: 'temps/heure', purpose: revealPurpose('combat', false)(get()), steps, borne: 'roundBoundary' });
  // Une révélation d'entretien du franchissement a pu l'ouvrir seule : sa fermeture ouvre le Round (#2916).
  bornerLaSequenceOuverte(get, set, { roundBoundary: true });
}
