/** Les tirs qui devancent un geste, et la perte de Focalisation qu'un coup inflige. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Weapon } from '../../engine/types';
import { type SpellData, firedWeapon, refusDuDetourne, resolveSpell } from './arme';
import type { DiceSpec } from '../../engine/dice';
import type { EntreeDuJournal, RaisonDuRefus } from '../../engine/journal';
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
import { armesDuTirRapide, attaqueAvantLeRoundDe, tirRapideDe } from '../../engine/combatFeatures/dispatch';
import { aiDriven } from '../netOwnership';
import { isOutOfAction, peutPrendrePourCible } from '../../engine/conditions';
import { cibleDegagee, distanceDeCombat, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { inFiringBand, ouvrirLeTour } from './oups';
import { openAttackCascade } from './attaque';
import { refuserGeste } from '../refusVisible';
import { refusDeTirerAvantLeRound } from '../refusDuTour';
import type { AttaqueDue } from '../pendings/attaque';
import { jouerSousLePiloteIA } from './tourPilote';
import { combatAdvanceBlocked } from '../combatGate';
import { maxBy } from '../../engine/pick';
import { dataLabel } from '../../data/schemas/dataLabel';
import { horsDuTirEnSelle } from '../mount';
import { motifDeSeparation } from '../monde/shipPostes';
import { refusDeLaPiece } from '../combatManeuvers';
import { agressionDe, enfreint } from '../infraction';
import { atteintsDuCoup } from './critique';
import { MAIN_RENDUE, jouerFlowEntier } from '../effets/marche';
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
 * (`optionsDuContrecoup`). LDB 46 l.114, l.147 ; LDB 49 l.5. L'Imparfaite garde son rendu propre (étape de cascade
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

/** L'arme du Tir rapide de `tireur` sur `cible` : sous `attaqueAvantLeRound`, la première qui le permet et qui porte
 *  jusque-là ; sinon celle qu'il tirerait. LDB 11 l.103 ; CRB 021 l.254 */
export function armeDuTirRapide(get: Get, tireur: Combatant, cible: Combatant): Weapon {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  const resoudre = objetDuNarratif(campaignNarratif, cat);
  const voile = voileDuLieu(get(), tireur);
  const tiree = (uid?: string): Weapon => firedWeapon(resoudre, scene, tireur, cible, uid, garanti(battle, tireur.id, 'combat du Tir rapide').combatants, undefined, undefined, cat, false, voile);
  const armes = attaqueAvantLeRoundDe(tireur, cat) ? armesDuTirRapide(tireur, cat).map((w) => tiree(w.uid)) : [];
  return armes.find((w) => inFiringBand(resoudre, scene, tireur, cible, w, cat, voile)) ?? armes[0] ?? tiree();
}

/** Refus du Tir rapide de `tireur` sur `cible`, de son arme (`armeDuTirRapide`) ; `voit`, sa vue du lieu. Verdict UNIQUE de
 *  `declencherLeTirPreventif` et de la cible que l'IA lui donne (`cibleDuTirRapide`). LDB 11 l.97-103 ; LDB 13 l.114 */
export function refusDuTirRapide(get: Get, tireur: Combatant, cible: Combatant, voit = vueDe(get, tireur)): RaisonDuRefus | null {
  const { scene, battle, campaignNarratif, catalogue: cat } = get();
  const combatants = garanti(battle, tireur.id, 'combat du Tir rapide').combatants;
  const detourne = refusDuDetourne(get, tireur, cible); // LDB 09 l.219
  if (detourne) return detourne;
  const arme = armeDuTirRapide(get, tireur, cible);
  const separation = motifDeSeparation(combatants, tireur, cible, cat, arme.uid);
  if (separation) return { motif: separation };
  if (arme.type !== 'distance') return { motif: 'tirArmeDeMelee', arme: dataLabel(arme.label) };
  const piece = refusDeLaPiece(combatants, arme.uid, cat);
  if (piece) return piece;
  if (!inFiringBand(objetDuNarratif(campaignNarratif, cat), scene, tireur, cible, arme, cat, voileDuLieu(get(), tireur))) return { motif: 'cibleHorsDePortee' };
  if (scene && tireur.pos && cible.pos && !cibleDegagee(scene, pointDeVueDe(tireur, tireur.pos), cible, voit, cat)) return { motif: 'ligneDeVueMasquee' };
  return horsDuTirEnSelle(get(), battle!, tireur, cible, arme, cat) ? { motif: 'horsDuTirEnSelle', arme: dataLabel(arme.label) } : null; // AA 67 l.25
}

/** La vue de `tireur` sur le lieu, mémoïsée. */
const vueDe = (get: Get, tireur: Combatant) => makeLosMemo(garanti(get().scene, tireur.id, 'lieu du tireur'), voileDuLieu(get(), tireur), get().catalogue).clear;

/** La cible que l'IA donne au Tir rapide de `tireur` : le plus proche de ceux qu'il peut viser (`refusDuTirRapide`) et que son
 *  dieu ne protège pas (`enfreint`) ; le plus proche est un choix de code. LDB 11 l.97-103 ; LDB 40 l.25-31 */
function cibleDuTirRapide(get: Get, tireur: Combatant): Combatant | undefined {
  const { battle, scene, gameTime, catalogue: cat } = get();
  const { combatants } = battle!;
  const voit = vueDe(get, tireur);
  return combatants
    .filter((c) => peutPrendrePourCible(tireur, c, cat) && !!c.pos)
    .sort((a, b) => distanceDeCombat(scene, tireur, a, cat) - distanceDeCombat(scene, tireur, b, cat))
    .find((c) => !refusDuTirRapide(get, tireur, c, voit) && !enfreint(tireur, atteintsDuCoup(get, tireur, c, armeDuTirRapide(get, tireur, c)).map(agressionDe), gameTime, cat));
}

/**
 * Les Tirs rapides des tireurs que l'IA conduit, au geste du joueur (`declencherLeTirPreventif`), le Talent le plus élevé
 * d'abord, ou l'ordre d'Initiative sous `attaqueAvantLeRound`, puis l'ouverture du Round, ou le tir du joueur qu'ils
 * devancent (`tirDeclare`). Boucle reprenable (#997) : `faits`, les tireurs déjà passés, celui qui tire compris, au
 * combat (`tirsRapides`), que la reprise du combat relit (`reprendreLesTirsRapides`). Rend `true` quand un tir ou le Destin
 * tient la main. LDB 11 l.97-103 ; LDB 17 l.29-32 ; CRB 021 l.254
 */
export function runPreemptShots(get: Get, set: SetFn, faits: string[] = []): boolean {
  if (faits.length && checkBattleOver(get, set)) return false;
  const cat = get().catalogue;
  for (;;) {
    const battle = get().battle;
    if (!battle || battle.over) return false;
    const rang = (id: string) => battle.order.indexOf(id);
    const devant = battle.tirDeclare ? rang(battle.tirDeclare.tireurId) : Infinity;
    const tireur = maxBy(battle.combatants.filter((c) => !faits.includes(c.id) && aiDriven(get(), c) && !!c.pos && rang(c.id) < devant
      && !refusDeTirerAvantLeRound(battle, c, cat)), (c) => (attaqueAvantLeRoundDe(c, cat) ? -rang(c.id) : garanti(tirRapideDe(c, cat), c.id, 'Tir rapide').level))?.item;
    if (!tireur) break;
    faits = [...faits, tireur.id];
    const cible = cibleDuTirRapide(get, tireur);
    if (!cible) continue;
    set({ battle: { ...battle, tirsRapides: faits } });
    jouerSousLePiloteIA(get, tireur, () => get().declencherLeTirPreventif(tireur.id, cible.id));
    if (combatAdvanceBlocked(get())) return !get().battle?.over;
    if (get().battle!.tirsRapides?.length !== faits.length) return false; // la clôture du tir a repris la boucle
  }
  const { tirsRapides: _finis, tirDeclare, ...battle } = get().battle!;
  set({ battle });
  if (tirDeclare) {
    ouvrirLeTirRapide(get, set, tirDeclare.tireurId, tirDeclare.cibleId);
    return combatAdvanceBlocked(get());
  }
  ouvrirLeRound(get, set);
  return false;
}

/** Pourquoi `tireur` ne fait pas ce Tir rapide sur `cible` : lui (`refusDeTirerAvantLeRound`), ou elle (`refusDuTirRapide`). */
export const refusDuTirDeclare = (get: Get, tireur: Combatant, cible: Combatant): RaisonDuRefus | null =>
  refusDeTirerAvantLeRound(garanti(get().battle, tireur.id, 'combat du Tir rapide'), tireur, get().catalogue) ?? refusDuTirRapide(get, tireur, cible);

/** Le coup d'un Tir rapide de `tireur` sur `cible`. Il se résout par l'étape d'attaque du tireur, qui n'est pas l'actif :
 *  `AttaqueDue.interrupt` l'applique sans avancer le tour. Hors du tour du tireur, le tir est immobile. LDB 11 l.97-103 ;
 *  LDB 14 l.61 ; CRB 021 l.254 */
export const coupDuTirRapide = (get: Get, tireur: Combatant, cible: Combatant): AttaqueDue => ({
  attackerId: tireur.id, targetId: cible.id, location: null, result: null, interrupt: true, tirImmobile: true,
  ...(attaqueAvantLeRoundDe(tireur, get().catalogue) ? { weaponUid: armeDuTirRapide(get, tireur, cible).uid } : {}),
});

/** Ouvre l'attaque du Tir rapide de `tireurId` sur `cibleId`, ou dit ce que les tirs d'avant lui ont fermé. LDB 11 l.97-103 ;
 *  CRB 021 l.254 */
export function ouvrirLeTirRapide(get: Get, set: SetFn, tireurId: string, cibleId: string): void {
  const { battle, catalogue: cat } = get();
  const tireur = garanti(inBattleId(battle, tireurId), tireurId, 'tireur');
  const cible = garanti(inBattleId(battle, cibleId), cibleId, 'cible du Tir rapide');
  if (!peutPrendrePourCible(tireur, cible, cat)) return;
  const refus = refusDuTirDeclare(get, tireur, cible);
  if (refus) return void refuserGeste(get, set, refus);
  openAttackCascade(get, set, coupDuTirRapide(get, tireur, cible), tr('fenetre.tirRapide'), 'action/tirer');
}

/** La boucle des Tirs rapides de l'IA reprend à ses tireurs déjà passés (`runPreemptShots`), une fois le combat débloqué ;
 *  rend `true` quand elle reprend. LDB 11 l.97-103 ; LDB 17 l.29-32 */
export function reprendreLesTirsRapides(get: Get, set: SetFn): boolean {
  const faits = get().battle!.tirsRapides;
  if (!faits) return false;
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
