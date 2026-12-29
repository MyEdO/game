/** Les tirs qui devancent un geste, et la perte de Focalisation qu'un coup inflige. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { type SpellData, firedWeapon, refusDuDetourne, resolveSpell } from './arme';
import type { DiceSpec } from '../../engine/dice';
import type { EntreeDuJournal } from '../../engine/journal';
import { applyMiscast } from './contrecoupDuSort';
import { optionsDuContrecoup } from './imparfaite';
import { pushDie } from '../rollSeam';
import { PERTE_DE_FOCALISATION_KIND } from './focalisation';
import { t as tr } from '../../i18n';
import { enfilerAuJournal, revealPurpose } from '../effets/journal';
import type { CascadeStep } from '../pendings/cascade';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { actorIn, inBattleId } from '../monde/combatants';
import { perteDeFocalisation } from '../../engine/politiqueDIncantation';
import { nomDe } from '../../engine/nom';
import { checkBattleOver } from './finDeCombat';
import { canPreemptRanged, tirRapideDe } from '../../engine/combatFeatures/dispatch';
import { aiDriven } from '../netOwnership';
import { canTakeAction, isOutOfAction, peutPrendrePourCible } from '../../engine/conditions';
import { cibleDegagee, distanceDeCombat, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { inFiringBand, ouvrirLeTour, payerLeTirRapide } from './oups';
import { horsDuTirEnSelle } from '../mount';
import { motifDeSeparation } from '../monde/shipPostes';
import { refusDeLaPiece } from '../combatManeuvers';
import { agressionDe, enfreint, franchirLaConscience } from '../infraction';
import { atteintsDuCoup } from './critique';
import type { CoupRetenu } from '../pendings/gels';
import { etapeDeProtection } from './protection';
import { jouerAvantLeCoup, testerLaMain } from './attaque';
import { coupNonParti, porterLeCoup } from './porterLeCoup';
import { MAIN_RENDUE, jouerFlowEntier } from '../effets/marche';
import { attackHandGate } from '../../engine/combat';
import { EVT, bus } from '../bus';
import type { SuiteDeCoup } from '../pendings/coup';
import { sauterLeTour } from './tour';
import { oublierLeTour } from './turnHooks';
import { openRoundStartPsych } from './psychologie';
import { maybeRunEnemyTurn } from './passageDuTour';


/** Ce que perd la Focalisation de `spell` par `lanceur`, à la Maladresse comme à l'interruption : le dé de la perte s'ouvre
 *  à la porte, puis `appliquerLaPerte` ; sans réserve, l'Incantation Imparfaite Mineure seule. CRB 070 l.63, l.65 */
export function perdreDeLaFocalisation(get: Get, set: SetFn, lanceur: Combatant, spell: SpellData, de: DiceSpec, composant: boolean): EntreeDuJournal[] {
  if (!lanceur.focus?.dr) return applyMiscast(get, set, lanceur, 'mineure', optionsDuContrecoup(lanceur, spell, 'focalisation', composant, get().catalogue));
  pushDie(set, {
    id: `perte-de-focalisation-${lanceur.id}`, kind: PERTE_DE_FOCALISATION_KIND, label: tr('step.perteDeFocalisation'), icon: 'navigation/des',
    spec: structuredClone(de), actorId: lanceur.id, meta: { sort: spell.id, composant, source: { kind: 'regle', id: 'focalisation-etendue' } },
  }, revealPurpose('sequence', false));
  return [];
}

/** Applique la perte tirée `step` : la réserve du lanceur baissée d'autant, au plus d'elle-même, et l'Incantation Imparfaite
 *  Mineure au modificateur des DR perdus. CRB 070 l.63 */
export function appliquerLaPerte(get: Get, set: SetFn, step: CascadeStep, tire: number): Applique {
  const cat = get().catalogue;
  const lanceur = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const sort = String(step.meta?.sort);
  const contrecoup = optionsDuContrecoup(lanceur, garanti(resolveSpell(sort, cat), sort, 'Sort focalisé'), 'focalisation', step.meta?.composant === true, cat);
  const perdus = Math.min(tire, lanceur.focus?.dr ?? 0);
  const reste = (lanceur.focus?.dr ?? 0) - perdus;
  lanceur.focus = reste > 0 ? { ...lanceur.focus!, dr: reste } : undefined;
  const modParDR = garanti(perteDeFocalisation(cat), step.id, 'perte de Focalisation').modParDR;
  return [
    { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: sort }, issue: { genre: 'perdue', dr: perdus } },
    ...applyMiscast(get, set, lanceur, 'mineure', { ...contrecoup, mod: perdus * modParDR }),
  ];
}

/**
 * Conséquence PROCÉDURALE du Test `interruption-de-focalisation` RATÉ (op `interruptFocus`, hook `focusInterrupt`) :
 * le focaliseur perd sa réserve et le composant qu'elle porte, et subit une Incantation Imparfaite Mineure
 * (`optionsDuContrecoup`). LDB 46 l.111, l.144 ; LDB 49 l.5. L'Imparfaite garde son rendu propre (étape de cascade
 * `miscast` pour un héros / lignes pour un ennemi) : le Test est l'étape influençable visible,
 * l'Imparfaite est sa conséquence en aval. Les lignes partent dans la file
 * différée (`pendingLogQueue`), drainée par l'appelant qui réécrit `battle.log`. `sansContrecoup` : la réserve perdue seule
 * (CRB 070 l.59) ; sous une perte tirée (`perteDeFocalisation`), `perdreDeLaFocalisation` (CRB 070 l.65).
 */
export function applyFocusInterruption(get: Get, set: SetFn, focuser: Combatant, sansContrecoup?: true): void {
  if (!focuser.focus || focuser.focus.dr <= 0) return; // garde (la réserve a pu changer entre Test et conséquence)
  const { spell, dr, composant } = focuser.focus;
  const cat = get().catalogue;
  const sort = garanti(resolveSpell(spell, cat), spell, 'Sort focalisé');
  const perte = sansContrecoup ? undefined : perteDeFocalisation(cat);
  if (perte) {
    enfilerAuJournal(get, set, perdreDeLaFocalisation(get, set, focuser, sort, perte.de, !!composant), focuser.id);
    return;
  }
  const lines: EntreeDuJournal[] = [{ sorte: 'focalisation', lanceur: nomDe(focuser), sort: { id: spell }, issue: { genre: 'perdue', dr } }];
  const contrecoup = optionsDuContrecoup(focuser, sort, 'focalisation', !!composant, cat);
  focuser.focus = undefined;
  if (!sansContrecoup) lines.push(...applyMiscast(get, set, focuser, 'mineure', { ...contrecoup, horsDuTest: true }));
  enfilerAuJournal(get, set, lines, focuser.id);
}

/**
 * Tir rapide de l'IA, `LDB 11 l.97-103`. Boucle reprenable (#997) : suite `enchainement: 'tirRapide'`
 * (patron `runCleaveChain`), `faits` = tireurs déjà passés. Nul ne tire sur qui son dieu protège (`enfreint`,
 * LDB 40 l.25-31). Rend `true` quand un tir tient la main.
 */
export function runPreemptShots(get: Get, set: SetFn, faits: string[] = []): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  // LDB 17 l.29-32 ; #4860
  if (get().pendingFateSave) {
    set({ battle: { ...battle, tirsRapidesSuspendus: faits } });
    return true;
  }
  if (faits.length && checkBattleOver(get, set)) return false;
  const cat = get().catalogue;
  const niveauDuTirRapide = (c: Combatant) => garanti(tirRapideDe(c, cat), c.id, 'Tir rapide').level;
  const shooters = battle.combatants
    .filter((s) => !faits.includes(s.id) && aiDriven(get(), s) && canPreemptRanged(s, cat) && canTakeAction(s, cat) && !s.loseNextAction && !isOutOfAction(s, cat) && !!s.pos)
    .sort((a, b) => niveauDuTirRapide(b) - niveauDuTirRapide(a)); // LDB 11 l.103
  const scene = get().scene!;
  let vus = faits;
  for (const shooter of shooters) {
    const voit = makeLosMemo(scene, voileDuLieu(get(), shooter), cat).clear;
    vus = [...vus, shooter.id];
    // Cible à portée et en Ligne de Vue : LDB 13 l.114 ; le plus proche d'abord est un choix de code. La LdV se tranche ici (`cibleDegagee`, au
    // point visé `pointVise` que vise aussi `resolveAttack`) AVANT le gate : un candidat masqué ne consomme aucun Test.
    const t0 = battle.combatants
      .filter((f) => peutPrendrePourCible(shooter, f, cat) && !!f.pos && !refusDuDetourne(get, shooter, f))
      .map((f) => ({ f, weapon: firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, f, undefined, battle.combatants, undefined, undefined, get().catalogue) }))
      .filter((x) => x.weapon.type === 'distance' && inFiringBand(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, x.f, x.weapon, get().catalogue)
        && !horsDuTirEnSelle(get(), battle, shooter, x.f, x.weapon, cat) // AA 09 l.40
        && !motifDeSeparation(battle.combatants, shooter, x.f, cat, x.weapon.uid) && !refusDeLaPiece(battle.combatants, x.weapon.uid, cat))
      .sort((a, b) => distanceDeCombat(get().scene, shooter, a.f, get().catalogue) - distanceDeCombat(get().scene, shooter, b.f, get().catalogue))
      .find((x) => !enfreint(shooter, atteintsDuCoup(get, shooter, x.f, x.weapon).map(agressionDe), get().gameTime, cat) && cibleDegagee(scene, pointDeVueDe(shooter, shooter.pos!), x.f, voit, cat))?.f;
    if (!t0) continue;
    return jouerLeTirRapide(get, set, shooter, t0, vus);
  }
  ouvrirLeRound(get, set);
  return false;
}

/** Le Tir rapide de `tireur` sur `cible`, une fois franchis le Test que la cible exige avant un acte hostile (`etapeDeProtection`),
 *  puis son Test de main ; `franchis`, ceux qui le sont déjà ; `faits`, les tireurs déjà passés, lui compris. Rend `true` quand
 *  le tir, ou le suivant, tient la main. LDB 11 l.97-103 ; LDB 41 l.142 ; AA 07 l.117 ; TOS 28 l.13, l.190 */
export function jouerLeTirRapide(get: Get, set: SetFn, tireur: Combatant, cible: Combatant, faits: string[], franchis: readonly ('protection' | 'main')[] = []): boolean {
  const tir = { mode: 'tirRapide', cibleId: cible.id, faits } as const;
  const garde: CoupRetenu = { ...tir, franchis: ['protection'] };
  const etape = franchis.includes('protection') ? undefined : etapeDeProtection(get, tireur, cible, { coupRetenu: garde });
  if (etape) {
    jouerAvantLeCoup(get, set, garde, () => etape);
    return true;
  }
  const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, tireur, cible, undefined, get().battle!.combatants, undefined, undefined, get().catalogue);
  const passes = [...new Set(['protection' as const, ...franchis])];
  const coup: CoupRetenu = { ...tir, franchis: passes };
  const passe = franchirLaConscience(get, set, tireur, atteintsDuCoup(get, tireur, cible, weapon).map(agressionDe), { reprise: coup });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, tireur, coup, passe) === MAIN_RENDUE;
  const main = franchis.includes('main') ? null : attackHandGate(tireur, weapon.uid);
  if (main) {
    testerLaMain(get, set, tireur, main, { ...tir, franchis: [...passes, 'main'] });
    return true;
  }
  payerLeTirRapide(get, set, tireur);
  bus.emit(EVT.SCENE_DIRTY);
  const suite: SuiteDeCoup = { passe, enchainement: { mode: 'tirRapide', faits } };
  const issue = porterLeCoup(get, set, { attaquant: tireur, cible, arme: weapon, suite });
  return issue === null ? runPreemptShots(get, set, faits) : issue === MAIN_RENDUE;
}

/** La boucle des Tirs rapides que le Destin suspendait reprend à ses tireurs déjà passés (`runPreemptShots`), une fois
 *  le combat débloqué ; rend `true` quand elle reprend. LDB 11 l.97-103 ; LDB 17 l.29-32 */
export function reprendreLesTirsRapides(get: Get, set: SetFn): boolean {
  const { tirsRapidesSuspendus: faits, ...battle } = get().battle!;
  if (!faits) return false;
  set({ battle });
  jouerFlowEntier(runPreemptShots(get, set, faits) ? MAIN_RENDUE : undefined);
  return true;
}

/**
 * OUVRE LES TOURS du Round, une fois les tirs d'interruption joués (`runPreemptShots`) : premier combattant
 * valide de l'ordre, son tour ouvert par `ouvrirLeTour`, puis la Psychologie de début de Round (LDB 21 l.9) et
 * l'IA.
 */
function ouvrirLeRound(get: Get, set: SetFn): void {
  let battle = get().battle;
  if (!battle || battle.over) return;
  let turn = 0;
  for (let i = 0; i < battle.order.length; i++) {
    const c = inBattleId(battle, battle.order[i]);
    if (c && !isOutOfAction(c, get().catalogue)) {
      turn = i;
      break;
    }
    sauterLeTour(get, set, battle.order[i]);
    oublierLeTour(get, set, battle.order[i]);
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  if (!ouvrirLeTour(get, set, turn)) return;
  openRoundStartPsych(get, set);
  if (get().pendingCascade) return; // la cascade tient la main ; sa fermeture reprendra l'IA
  maybeRunEnemyTurn(get, set);
}
