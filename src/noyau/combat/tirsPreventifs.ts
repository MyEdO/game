/** Les tirs qui devancent un geste, et la perte de Focalisation qu'un coup inflige. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Weapon } from '../../engine/types';
import { type SpellData, firedWeapon, refusDuDetourne, resolveSpell } from './arme';
import type { DiceSpec } from '../../engine/dice';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { applyMiscast } from './contrecoupDuSort';
import { optionsDuContrecoup } from './imparfaite';
import { pushDie } from '../etapesSansTest';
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
import { tirRapideDe, armesDuTirRapide, attaqueAvantLeRoundDe } from '../../engine/combatFeatures/dispatch';
import { aiDriven } from '../netOwnership';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { peutPrendrePourCible } from '../../engine/conditions';
import { cibleDegagee, distanceDeCombat, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import { voileDuLieu } from '../meteoDuLieu';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { inFiringBand, ouvrirLeTour } from './oups';
import { jouerSousLePiloteIA } from './tourPilote';
import { combatAdvanceBlocked } from '../combatGate';
import { dataLabel } from '../../data/schemas/dataLabel';
import { horsDuTirEnSelle } from '../mount';
import { motifDeSeparation } from '../monde/shipPostes';
import { refusDeLaPiece } from '../effetsDeManoeuvre';
import { agressionDe, enfreint } from '../infraction';
import { atteintsDuCoup } from './critique';
import { MAIN_RENDUE, jouerFlowEntier } from '../effets/marche';
import { sauterLeTour } from './tour';
import { oublierLeTour } from './turnHooks';
import { openRoundStartPsych } from './psychologie';
import { maybeRunEnemyTurn } from './passageDuTour';
import { refusDeTirerAvantLeRound } from '../refusDuTour';
import type { AttaqueDue } from '../pendings/attaque';
import { programmer } from '../plateforme';
import { appliquerLeTirRapide } from './coupAuJet';
import { refermer } from '../stateFields';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { BattleState, TireurRapide } from '../etatDeBataille';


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
  const sort = garanti(step.meta?.sort, step.id, 'Sort de l’étape');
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

/** Le coup d'un Tir rapide de `tireur` sur `cible`. Il se résout par l'étape d'attaque du tireur, qui n'est pas l'actif :
 *  `AttaqueDue.interrupt` l'applique sans avancer le tour. Hors du tour du tireur, le tir est immobile. LDB 11 l.97-103 ;
 *  LDB 14 l.61 ; CRB 021 l.254 */
export const coupDuTirRapide = (get: Get, tireur: Combatant, cible: Combatant): AttaqueDue => ({
  attackerId: tireur.id, targetId: cible.id, location: null, result: null, interrupt: true, tirImmobile: true,
  ...(attaqueAvantLeRoundDe(tireur, get().catalogue) ? { weaponUid: armeDuTirRapide(get, tireur, cible).uid } : {}),
});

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

/** Le rang de tir de `c`, le plus élevé d'abord, sans égard au camp : son niveau de Tir rapide, ou sa place à l'ordre
 *  d'Initiative sous `attaqueAvantLeRound`. LDB 11 l.103 ; CRB 021 l.254 */
const rangDeTir = ({ order }: BattleState, c: Combatant, cat: Catalogue): number =>
  (attaqueAvantLeRoundDe(c, cat) ? -order.indexOf(c.id) : garanti(tirRapideDe(c, cat), c.id, 'Tir rapide').level);

/** `c` peut-il encore faire feu avant les tours, au début du Round ou de son rang (`refusDeTirerAvantLeRound`) ? LDB 11 l.103 ;
 *  CRB 021 l.254 */
const peutFaireFeu = (battle: BattleState, c: Combatant, cat: Catalogue): boolean => !!c.pos && !refusDeTirerAvantLeRound(battle, c, cat);

/** Les participants au Tir rapide deviennent `tirsRapides`. */
const poserLesTirs = (set: SetFn, tirsRapides: TireurRapide[]): void => set((s) => ({ battle: { ...s.battle!, tirsRapides } }));

/** Déclare le tireur `id` au Tir rapide du Round, ou l'en retire. LDB 11 l.97-103 */
export function declarerLeTirRapide(get: Get, set: SetFn, id: string): void {
  const tirs = garanti(get().battle, id, 'bataille de la pause').tirsRapides ?? [];
  poserLesTirs(set, tirs.some((t) => t.id === id) ? tirs.filter((t) => t.id !== id) : [...tirs, { id }]);
}

/** Le tireur dont la visée est armée prend `cibleId` pour cible, ou renonce à son tir sans rien payer (`null`) ; la boucle
 *  reprend. LDB 11 l.103 */
export function viserAuRang(get: Get, set: SetFn, cibleId: string | null): void {
  const { battle, preemptAiming } = get();
  set(refermer('preemptAiming', 'pendingRoundStart'));
  poserLesTirs(set, (battle!.tirsRapides ?? []).flatMap((t) => (t.id !== preemptAiming ? [t] : cibleId === null ? [] : [{ ...t, cible: cibleId }])));
  jouerLesTirsRapides(get, set);
}

/** Ouvre les Tirs rapides du Round : les tireurs que l'IA conduit se déclarent avec ceux de la pause, puis la boucle joue.
 *  Rend `true` quand elle attend. LDB 11 l.97-103 */
export function runPreemptShots(get: Get, set: SetFn): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle || battle.over) return false;
  const declares = battle.tirsRapides ?? [];
  poserLesTirs(set, [...declares, ...battle.combatants.filter((c) => !declares.some((t) => t.id === c.id) && aiDriven(get(), c) && peutFaireFeu(battle, c, cat)).map((c) => ({ id: c.id }))]);
  return poursuivreLesTirsRapides(get, set);
}

/**
 * La boucle des Tirs rapides, humains et IA (`BattleState.tirsRapides`), qui se relit de l'état seul : le rang le plus haut
 * de ceux qui peuvent faire feu ; ses cibles ; ses jets ; ses effets, en série ; le rang suivant ; puis l'ouverture du
 * Round. Un tireur du rang fait feu, même tombé sous un tir de ce rang. Rend `true` quand une cible, un tir ou un effet
 * tient la main. LDB 11 l.97-103 ; LDB 17 l.29-32 ; CRB 021 l.254
 */
function poursuivreLesTirsRapides(get: Get, set: SetFn): boolean {
  const cat = get().catalogue;
  for (;;) {
    const { battle } = get();
    if (!battle?.tirsRapides || battle.over) return false;
    const tirs = battle.tirsRapides;
    const tireurDe = (t: TireurRapide): Combatant => garanti(inBattleId(battle, t.id), t.id, 'tireur');
    const sans = (t: TireurRapide) => tirs.filter((x) => x !== t);
    const devient = (t: TireurRapide, neuf: TireurRapide) => tirs.map((x) => (x === t ? neuf : x));
    const rang = tirs.filter((t) => t.auRang);
    if (!rang.length) {
      const prets = tirs.filter((t) => peutFaireFeu(battle, tireurDe(t), cat));
      if (!prets.length) break;
      const premier = Math.max(...prets.map((t) => rangDeTir(battle, tireurDe(t), cat)));
      poserLesTirs(set, prets.map((t) => (rangDeTir(battle, tireurDe(t), cat) === premier ? { ...t, auRang: true } : t)));
      continue;
    }
    const aViser = rang.find((t) => !t.cible);
    if (aViser) {
      const tireur = tireurDe(aViser);
      if (!aiDriven(get(), tireur)) {
        set({ pendingRoundStart: { round: battle.round }, preemptAiming: tireur.id });
        return true;
      }
      const cible = cibleDuTirRapide(get, tireur);
      poserLesTirs(set, cible ? devient(aViser, { ...aViser, cible: cible.id }) : sans(aViser));
      continue;
    }
    const clos = rang.find((t) => t.tir === 'parti');
    if (clos) {
      poserLesTirs(set, sans(clos));
      continue;
    }
    const aJeter = rang.find((t) => !t.tir);
    if (aJeter) {
      const tireur = tireurDe(aJeter), cible = garanti(aJeter.cible, aJeter.id, 'cible du Tir rapide');
      poserLesTirs(set, devient(aJeter, { ...aJeter, tir: 'parti' }));
      const tirer = () => get().declencherLeTirPreventif(tireur.id, cible);
      if (aiDriven(get(), tireur)) jouerSousLePiloteIA(get, tireur, tirer);
      else tirer();
    } else {
      const [du] = rang;
      poserLesTirs(set, sans(du));
      if (typeof du.tir === 'object') jouerFlowEntier(appliquerLeTirRapide(get, set, tireurDe(du), garanti(du.cible, du.id, 'cible du Tir rapide'), du.tir));
    }
    if (combatAdvanceBlocked(get())) return !!get().battle && !get().battle!.over;
  }
  const { tirsRapides: _finis, ...battle } = get().battle!;
  set({ battle });
  ouvrirLeRound(get, set);
  return false;
}

/** Joue la boucle des Tirs rapides, sauf si une fenêtre tient la main. */
function jouerLesTirsRapides(get: Get, set: SetFn): void {
  if (!combatAdvanceBlocked(get())) jouerFlowEntier(poursuivreLesTirsRapides(get, set) ? MAIN_RENDUE : undefined);
}

/** La boucle des Tirs rapides reprend (`jouerLesTirsRapides`), le combat débloqué ; la visée armée d'un tireur que l'IA
 *  conduit lui revient. Un tir `parti` sans dé attend peut-être son geste rejoué (`chainStep`) : la boucle passe après lui. Rend
 *  `true` quand elle reprend. LDB 11 l.97-103 ; LDB 17 l.29-32 */
export function reprendreLesTirsRapides(get: Get, set: SetFn): boolean {
  const { battle, pendingRoundStart, preemptAiming } = get();
  if (!battle?.tirsRapides) return false;
  if (pendingRoundStart) {
    const tireur = preemptAiming === null ? undefined : inBattleId(battle, preemptAiming);
    if (!tireur || !aiDriven(get(), tireur)) return false;
    set(refermer('preemptAiming', 'pendingRoundStart'));
  } else if (checkBattleOver(get, set)) return true;
  if (battle.tirsRapides.some((t) => t.tir === 'parti')) programmer(() => jouerLesTirsRapides(get, set), 0);
  else jouerLesTirsRapides(get, set);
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
