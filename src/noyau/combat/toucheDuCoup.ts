/** Ce qu'un coup porté fait à sa cible : Blessures, effets et suites de la défense. */

import type { Get, Set as SetFn } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { Combatant, Weapon } from '../../engine/types';
import { type AttackResult, attackTestOf } from '../../engine/modeDeCombat';
import { coupAApplique, coupApplique, coupSansDefense, degatsAuDR, rateSurLocalisationAbsente } from '../../engine/toucheResolue';
import { jetPourToucherDe, jugerLaLocalisation, localisationsAbsentes, toucheATrancher } from '../../engine/combat';
import {
  type ApplicationDuCoup,
  delierLeHorsDeCombat,
  disperserLeSouffle,
  echangeDevie,
  effroiDeLaDefense,
  issueDeLaDefense,
  jouerLInfluence,
  journaliserLeCoup,
  leverParLaTrahison,
  rebondir,
  suiteSurLaVictime,
  cesserDEffrayer,
} from './coup';
import { MAIN_RENDUE, type SignalDeSuite, jouerFlowEntier } from '../effets/marche';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { elanDe, poserLElan } from '../../engine/elan';
import { bouclierQuiCompte, hasBladeTrap, qualiteACapacite } from '../../engine/qualities/dispatch';
import { dansUnEvenement } from './triggeredTest';
import { type CombatEvent, type CombatEventKind, ev, evLines, journaliser, prolonger } from '../combatLog';
import { brulerAuCombat } from '../airVoyageFlow';
import { APRES_COUP, type CoupPorte, type QueueDuCoup } from '../pendings/suiteDuCoup';
import { jouerLApresCoup } from './apresLeCoup';
import { type EntreeDuCoup, type EntreeDuJournal, entreeDeGeste, entreeDeSansObjet } from '../../engine/journal';
import { jeuDeCritique } from '../../engine/critical';
import { ECHEC_SANS_JET, isDoubleRoll } from '../../engine/tests';
import { auteursDeSaVulnerabilite, viderLesBlessures } from '../../engine/conditions';
import { isOutOfAction, poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { type ApplicationDesCritiques, entamerLArmure, opposantDuCoup, planifierLesCritiques, pousserLaNouvelleLocalisation } from './deroulementDesCritiques';
import {
  acquerirLesEtapesDuCoup,
  exploser,
  finalizeHeroDeath,
  gagnerParLesDeuxArmes,
  instantaneAvantLeCoup,
  jouerLAvantageDuCoup,
  marquerLeCoup,
  plaieSurDegats,
  pousserLeTestDAmorti,
  releverLesEtapesDuCoup,
  viseeDuCoup,
} from './critique';
import { porteUneLame } from '../../engine/items/arme';
import { sizeGap, tailleCourante } from '../../engine/size';
import type { PendingBladeTrap } from '../pendings/incident';
import { proposerLePiegeALame } from './defense';
import { nomDe } from '../../engine/nom';
import { avantageDuCoup, coupDApresLElan, etatDAvantage, faitsDuRenversement } from './advantagePool';
import { frappeEnRetourDue } from './oups';
import { applyCoupCritiqueSec, encaisserLeCoup, solderLeCoup } from './critiquesDuCoup';
import { symptomeALaCapacite } from '../../engine/disease';
import type { DepenseDuTir, SauvegardeSuite, SuiteDeCoup } from '../pendings/coup';
import { rattrapageDuCoupManque } from '../../engine/pieceDArmure';
import { ouvrirLaFenetreDuDestin, pousserAbsorption, pousserSauvegarde, runHitModifiers } from './hitModifiers';
import { isInanimate } from '../../engine/structures';
import { engage, markAttacked } from '../../engine/engagement';
import { gacherLaVisee } from '../visee';
import { type Applique, entreeDeFait } from '../../engine/faits';
import type { BattleState } from '../etatDeBataille';
import type { Jeu } from '../etat';
import { avecLesCapsDuGeste } from '../orientation';
import { EVT, bus } from '../bus';
import { compterLaSurchauffe, creatureAttackKind, servirLeTir } from './gratuites';
import { markActed } from './tourPilote';
import { attackerFumbled, checkFocusInterruption, emettreLaTouche, encaisserLAire, issuesDuCoup } from './focalisation';
import { faitsDeLArmeAdverse} from '../triggeredEffects';
import { jouerLAgression, jouerLIssueDuTest, jouerLesDelitsDuCoup } from '../declenchement';
import { checkBattleOver } from './finDeCombat';
import { incidentDuCoup } from './passive';
import { laisserTomber } from '../../engine/items/lacher';
import { leverLeSort } from './etapes';
import { itemCapability } from '../../engine/capabilities';
import { lacherAuSol } from '../objetsAuSol';
import { ouvrirLaDispersion } from './crochets';
import { poserLesZonesALArrivee } from './zoneDuSort';
import { demiDistance, distanceDeDispersion } from '../../engine/scatter';
import { hauteurDeLargage } from './arme';
import { poserLEngin } from './mecheDEngin';
import { echelleDe } from '../../geometry/grid';
import { type Catalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { loadRegister, objetSourceDeLArme, reloadProgressOf } from '../../engine/weaponLoad';
import { setReloadProgress } from '../../engine/items/munitions';
import { refusDeLaPiece } from '../effetsDeManoeuvre';
import { horsDuTirEnSelle, mountOf } from '../mount';
import { emitCombatEvent } from '../combatEvents';
import { drainPendingLog, enfilerAuJournal } from '../effets/journal';
import { issueDeTest } from '../../engine/issueDeTest';
import { hasActiveFlag } from '../../engine/activeFlags';
import { clearActorAim } from './tour';
import type { CoupAReprendre } from '../pendings/critique';
import { confierAuCoup, retenirLesEffets } from './effetsDuCoup';
import { applyOps } from '../../engine/ops';
import { reglesDEmpoignade } from '../../data/schemas/catalogue/documentsDeCombat';
import { GRAPPLE_SOURCE } from './deplacement';
import { ouvrirLUsure } from '../usureDArmure';
import { isThrownWeapon, seLargue } from '../../engine/weaponGroup';
import { armeAPoudre, estATirer } from '../../engine/oups';
import { effrayerDuBruit } from './entreeDansLAura';
import { garderLesBlessures } from '../../engine/reportDesBlessures';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Pt } from '../monde/path';
import type { SouffleAuPoint } from '../pendings/cloture';
import { distanceDeCombat } from '../monde/lineOfSight';
import { COND } from '../../engine/etatsNommes';
import { bestDefenseMode, contexteEnMelee } from './choixDeDefense';


/**
 * UN COUP (#1508 T3b-4) = son application (`appliquerLaTouche`) PUIS son après-coup (`jouerLApresCoup`),
 * une seule fonction. Rend `MAIN_RENDUE` quand une fenêtre tient la main (sauvegarde, Déviation,
 * Maladresse, dé de casse, fenêtre de défense d'un maillon ou d'une gratuite de la suite) : c'est sa
 * reprise qui rejouera la suite, jamais l'appelant. L'appelant DÉCLARE ce qui suit le coup (`suite`) ;
 * il ne joue rien après l'appel qui dépende de l'issue.
 */
export function applyAttackResult(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  res: AttackResult,
  { victime, ...coup }: ApplicationDuCoup,
): SignalDeSuite {
  if (victime && victime.id !== target.id) {
    const vise = res.echangeVise;
    return applyAttackResult(get, set, attacker, victime, weapon, res, vise?.defenderDetail ? { ...coup, suite: suiteSurLaVictime(attacker, target, weapon, vise, coup.suite) } : coup);
  }
  const avant = comptePorteursDeSuite(get());
  const avaitLElan = elanDe(target) > 0;
  if (weapon.type === 'melee') delete attacker.elanDeCharge; // AA 84 l.89
  // CRB 087 l.40
  if (bouclierQuiCompte({ weapons: [weapon] }, undefined, 'melee', get().catalogue)) attacker.bouclierAFrappe = weapon.uid;
  const finale = dansUnEvenement(() => appliquerLaTouche(get, set, attacker, target, weapon, res, coup), true);
  if (!finale) return MAIN_RENDUE;
  if (finale.opposant) journaliser(get, set, brulerAuCombat(get, set, target), 'information', { actorId: finale.opposant }); // EER 014 l.43
  const { suite } = coup;
  // CRB 021 l.522
  const queue: QueueDuCoup = { attackerId: attacker.id, targetId: target.id, weapon, res: finale, suite, depuis: APRES_COUP[0], ...(avaitLElan ? { elanAvantLaTouche: true } : {}) };
  // L'application a poussé une étape qui attend (Test, choix) : l'après-coup est SA suite (#4011).
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
    return MAIN_RENDUE;
  }
  return jouerLApresCoup(get, set, queue) ? MAIN_RENDUE : undefined;
}

/** Ce que le Test de défense de `target` contre `attacker` produit de lui-même, quoi qu'il advienne du coup : son Critique,
 *  et la nausée d'une Esquive ratée. LDB 13 l.183 ; LDB 20 l.188 ; CRB 036 l.72 */
export function suitesDeLaDefense(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, critLog: EntreeDuJournal[]): void {
  const dd = res.defenderDetail;
  // LDB 13 l.183 ; LDB 62 l.276 ; CRB 036 l.72. `res.parryWeapon` n'est posé qu'en Parade (finishMelee).
  if (dd && (weapon.type === 'melee' || jeuDeCritique(false, get().catalogue) === 'crb') && dd.success && isDoubleRoll(dd.roll) && !isOutOfAction(attacker, get().catalogue) && res.parryWeapon) {
    acquerirLesEtapesDuCoup(get, set, attacker.id);
    const regime = hasBladeTrap(res.parryWeapon, get().catalogue);
    // CRB 086 l.270
    if (regime && weapon.type === 'melee' && porteUneLame(weapon) && (regime === 'opposeDeForce' || sizeGap(tailleCourante(target), tailleCourante(attacker), get().catalogue) >= 0)) {
      const pbt: PendingBladeTrap = { defenderId: target.id, attackerId: attacker.id, weapon, parryWeaponUid: res.parryWeapon.uid!, defSL: dd.sl, roll: dd.roll };
      proposerLePiegeALame(get, set, pbt, target, attacker, res.parryWeapon);
    } else {
      critLog.push(entreeDeGeste({ id: target.id, nom: nomDe(target) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' }));
      // L'instantané garde l'Avantage que l'échange laisse à l'attaquant. LDB 14 l.217 ; LDB 17 l.32
      const avant = instantaneAvantLeCoup(attacker);
      poserLElan(avant, avantageDuCoup('apresCoup', res, weapon, attacker, target, etatDAvantage(get().battle, attacker, target), false, get().catalogue).etat.attaquant);
      applyCoupCritiqueSec(get, set, attacker, dd.roll, 'double', { attackerId: target.id, weapon: res.parryWeapon?.label, weaponObj: res.parryWeapon }, critLog, target, avant);
    }
  }
  // LDB 20 l.188.
  const nausee = res.defenderDetail?.mode === 'esquive' && !res.defenderDetail.success ? symptomeALaCapacite(target, 'nausea', get().catalogue) : undefined;
  if (nausee) critLog.push(...poserLEtat(target, COND.sonne, 1, get().catalogue, { source: { entite: nausee } }));
}

/** Les modificateurs de la touche, en registre ordonné (`noyau/combat/hitModifiers.ts`) : chacun relit la touche courante et la
 *  transforme. Celui qui attend une fenêtre la déclare ici et arrête la chaîne (`suspendu`) avant toute mutation de la cible ; sa
 *  reprise rejoue la chaîne entière, la décision portée par la touche (`res.sauvegarde`, `res.destin`). LDB 85 l.98, l.278 ;
 *  LDB 47 l.408 ; CRB 025 l.25 */
function jouerLesModificateurs(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, suite: SuiteDeCoup): ReturnType<typeof runHitModifiers> {
  const laSuite = (courant: AttackResult): Extract<SauvegardeSuite, { mode: 'melee' }> => ({
    mode: 'melee', attackerId: attacker.id, targetId: target.id, weapon, res: courant, suite,
  });
  return runHitModifiers({
    get, set, attacker, target, weapon, res, differe: avantageDiffere(suite),
    attaque: weapon.type === 'melee' ? 'melee' : 'distance',
    ouvrirSauvegarde: (seuils, courant) => { pousserSauvegarde(set, target.id, seuils, laSuite(courant)); },
    ouvrirAbsorption: (absorption, courant) => { pousserAbsorption(set, target.id, absorption, laSuite(courant)); },
    ouvrirLeTestDAmorti: (op, courant) => { pousserLeTestDAmorti(get, set, target, op, laSuite(courant)); },
    ouvrirLeDestin: (courant) => {
      ouvrirLaFenetreDuDestin(get, set, { heroId: target.id, source: 'avantLesDegats', touche: laSuite(courant), cause: { genre: 'coup', assaillantId: attacker.id } });
    },
  });
}

/** L'attaque engage les deux corps au contact, jamais un objet inanimé ni par l'éperonnage, et se marque au Round ; rend ce que ce lien fait perdre (`engage`). LDB 13 l.169-175 ;
 *  EW 18 l.39 ; LDB 85 l.383 */
function engagerParLeCoup(attacker: Combatant, target: Combatant, weapon: Weapon, suite: SuiteDeCoup): Applique {
  if (isInanimate(target)) return [];
  markAttacked(attacker, target);
  return weapon.type === 'melee' && !suite.eperonnage ? engage(attacker, target) : [];
}

/** La touche tue sa cible sans Blessure à compter (`AttackResult.autoKill`). LDB 16 l.113 ; LDB 17 l.29 ; LDB 43 l.281 */
function tuerDOffice(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, suite: SuiteDeCoup, degatsDuTir: AttackResult['damage']): void {
  gacherLaVisee(get().battle, attacker, 'action', get().catalogue);
  attacker.pointage = undefined;
  const vulnerable = auteursDeSaVulnerabilite(target, get().catalogue);
  const surpris: Applique = [...engagerParLeCoup(attacker, target, weapon, suite), ...retirerLEtat(target, COND.surpris, 1, get().catalogue)]; // LDB 16 l.139 ; LDB 85 l.43
  const avantLeCoup = instantaneAvantLeCoup(target);
  const coup = coupSansDefense(attacker, target); // nommé tant que la victime voit qui la frappe
  const mort: Applique = [];
  marquerLeCoup(target, attacker, weapon);
  viderLesBlessures(target, attacker.id, mort, get().catalogue);
  finalizeHeroDeath(get, set, target, avantLeCoup, mort, attacker);
  const delies = delierLeHorsDeCombat(get, target);
  if (attacker.pos && target.pos) {
    set((s: Jeu) => avecLesCapsDuGeste(s, [[attacker, target], [target, attacker]]));
  }
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind: 'melee', defense: 'aucune', weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup: coupApplique(res) });
  const b = get().battle ? markActed(get, set) : null; // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
  const log = [
    ev('attaque', coup, attacker.id, target.id),
    ...evLines(surpris, 'information', target.id), ...evLines(mort, 'mort', target.id), ...evLines(delies, 'information', target.id),
    ...evLines(encaisserLAire(get, set, suite.passe, attacker, target, weapon, { ...res, damage: degatsDuTir }, suite.depense), 'tir', attacker.id, target.id),
    ...evLines(jouerLAgression(get, set, suite.passe, attacker, target), 'etat', attacker.id),
  ];
  jouerLesDelitsDuCoup(get, set, attacker.id, vulnerable, (lignes, id) => log.push(...evLines(lignes, 'etat', id)));
  journaliserLeCoup(get, set, b, log, true);
  if (suite.secondeFrappe) gagnerParLesDeuxArmes(get, set, attacker, weapon, res, avantLeCoup);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
}

/** L'arme lancée quitte la main : elle tombe aux pieds de sa cible, ou se disperse quand elle la manque ; conjurée, son Sort finit et
 *  rien ne tombe. LDB 14 l.34, l.140-149 ; CRB 036 l.102 ; DPG 34 l.91 ; LRCC 23 l.69 ; #4330 */
function laisserLArmeLancee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, incident: ReturnType<typeof incidentDuCoup>): CombatEvent[] {
  if (!attacker.pos || !target.pos) return [];
  const { battle, catalogue: cat } = get();
  const lignes: CombatEvent[] = [];
  const chute: Applique = [];
  const sort = attacker.activeEffects?.find((e) => e.conjuredSet && e.conjuredSet.itemUid === weapon.uid)?.spell; // LRCC 23 l.69
  const lancee = sort ? undefined : laisserTomber(attacker, weapon, get().forgerUnId, chute, cat);
  lignes.push(...evLines(chute, 'etat', attacker.id));
  for (const entree of sort ? leverLeSort(get, set, battle ? battle.combatants : [attacker], sort, false) : [])
    lignes.push(...evLines([entree], 'sort', (entree.sorte === 'fait' && entree.fait.cible) || attacker.id));
  const objet = lancee && !itemCapability(lancee, 'detruitAuLancer') ? lancee : undefined;
  if (res.hit) { if (objet) lacherAuSol(get, set, objet, target.pos); } else if (!incident) {
    ouvrirLaDispersion(set, {
      depuis: attacker.pos, vers: target.pos, distance: distanceDeDispersion(cat), unite: 'm',
      plafondM: demiDistance(attacker.pos, target.pos, echelleDe(get().scene)),
      chute: { genre: 'armeLancee', attaquantId: attacker.id, cibleId: target.id, arme: weapon, ...(objet ? { objet } : {}) },
    }, cat);
  }
  return lignes;
}

/** Une Blessure interrompt le rechargement étendu de `cible` et le traitement qu'elle reçoit. LDB 62 l.333 ; CRB 086 l.296 ; LDB 09 l.306 ;
 *  LDB 43 l.97 ; CRB 070 l.65 ; CRB 067 l.296. Valeur maison, MyEdO/game#3549 */
function interrompreParLaBlessure(cible: Combatant, cat: Catalogue): void {
  cible.traitement = undefined;
  if (!entreeDe('regles', 'rechargement', cat)?.rechargeParTestEtendu) return;
  for (const w of cible.weapons ?? []) if (reloadProgressOf(cible, w) > 0) setReloadProgress(cible, w, 0);
  if ((cible.mannedPoste?.reloadProgress ?? 0) > 0) setReloadProgress(cible, undefined, 0, cible.mannedPoste);
}

/** Le coup crédite l'attaquant plus tard : la suite le diffère, ou il vient de l'éperonnage. EW 18 l.39 */
const avantageDiffere = (suite: SuiteDeCoup): boolean => !!(suite.deferAttackerAdvantage || suite.eperonnage);

/** Le coup consomme la visée de l'attaquant, sauf la frappe passive, jouée sur un Test de défense.
 *  LDB 10 l.1033 ; LDB 85 l.71 ; LDB 14 l.61 ; CRB 036 l.175 */
function employerLaVisee(get: Get, attacker: Combatant, suite: SuiteDeCoup): void {
  const declare = suite.enchainement;
  if ((declare?.mode === 'defenseVisee' ? declare.queue.suite.enchainement : declare)?.mode === 'apresCoup') return;
  gacherLaVisee(get().battle, attacker, 'action', get().catalogue);
  attacker.pointage = undefined;
}

/** L'attaquant qui perd l'échange sur un double réussi place tout de même un Critique. LDB 14 l.3 ; LDB 13 l.183 ; CRB 036 l.72-74 */
function critiqueMalgreLaDefaite(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, critLog: EntreeDuJournal[], avantLeCoup: ReturnType<typeof instantaneAvantLeCoup>): void {
  const jet = res.attackerDetail;
  if (!res.defenderDetail || (weapon.type !== 'melee' && jeuDeCritique(false, get().catalogue) !== 'crb')) return;
  if (res.hit || !jet?.success || !isDoubleRoll(jet.roll) || res.retenu || weapon.sansCritique || rateSurLocalisationAbsente(res) || isOutOfAction(target, get().catalogue)) return;
  critLog.push(entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'placerUnCritique', cible: { id: target.id, nom: nomDe(target) }, circonstance: 'malgreLaDefaite' }));
  applyCoupCritiqueSec(get, set, target, jet.roll, 'double', { attackerId: attacker.id, weapon: weapon.label, weaponObj: weapon }, critLog, attacker, avantLeCoup);
}

/** Les corps se tournent l'un vers l'autre (la monture du tireur si le tir le demande, AA 67 l.25) et le geste se montre, avec l'arme
 *  employée et celle qui a paré. */
function montrerLeCoup(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, coup: EntreeDuCoup): void {
  const { battle, catalogue: cat } = get();
  const kind = weapon.type === 'distance' ? 'distance' : 'melee';
  const jouee = res.defenderDetail?.mode;
  const defense = kind === 'distance' || isInanimate(target) ? 'aucune' : jouee && jouee !== 'substituee' ? jouee : bestDefenseMode(target, cat, contexteEnMelee(get(), target, attacker, weapon));
  if (attacker.pos && target.pos) {
    const tournee = kind === 'distance' && battle && horsDuTirEnSelle(get(), battle, attacker, target, weapon, cat) ? mountOf(battle, attacker) : undefined;
    set((s: Jeu) => avecLesCapsDuGeste(s, [...(tournee ? [[tournee, target] as const] : []), [attacker, target], [target, attacker]]));
  }
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind, defense, weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup });
}

/** Ce que le coup résolu fait savoir, dans l'ordre : l'Influence de la défense, l'attaque résolue ou perdue, l'agression, la réaction du
 *  visé, les délits, puis l'issue des deux Tests de l'échange. LDB 09 l.103-108, l.287 ; LDB 12 l.160 ; AA 85 l.30 ; LDB 48 l.134 ;
 *  LDB 43 l.281 ; MSRC 56 l.9 ; LDB 17 l.81 */
function signalerLeCoup(get: Get, set: SetFn, coup: {
  attacker: Combatant; target: Combatant; opposant: Combatant; weapon: Weapon; res: AttackResult; suite: SuiteDeCoup;
  vulnerable: ReturnType<typeof auteursDeSaVulnerabilite>; battle: BattleState | null; issues: ReturnType<typeof issuesDuCoup>;
  maladroit: boolean; objetDuCoup: ReturnType<typeof objetSourceDeLArme>; firedAmmo: DepenseDuTir['firedAmmo']; log: CombatEvent[];
}): void {
  const { attacker, target, opposant, weapon, res, suite, vulnerable, battle, issues, maladroit, objetDuCoup, firedAmmo, log } = coup;
  const { catalogue: cat } = get();
  const auJournal = (id: string) => (entree: EntreeDuJournal): void => { log.push(ev('etat', entree, id)); };
  const { joueLAction, leveSurEchec } = entreeDe('skills', res.defenderDetail?.competenceSubstituee?.id, cat)?.combatSubstitute ?? {};
  if (battle && joueLAction) {
    log.push(...evLines(jouerLInfluence(get, battle, opposant, joueLAction.id, [attacker], res.advantageTo === 'defenseur' ? 'gagne' : res.hit ? 'perdu' : 'statuQuo'), 'etat', opposant.id));
  } else if (battle && res.hit && leveSurEchec) log.push(...evLines(cesserDEffrayer(get, battle, opposant, leveSurEchec.id), 'peur', opposant.id));
  const deLAttaquant = () => ({
    get, set, battle, self: attacker, weapon, res, ...(objetDuCoup ? { objet: objetDuCoup } : {}), ...(firedAmmo ? { munition: firedAmmo } : {}), sink: auJournal(target.id),
    triggerCtx: { victim: target, weapon, woundsDealt: res.woundsLost, issue: issues.attaquant, location: res.location, attackKind: creatureAttackKind(weapon), attackType: weapon.type },
  });
  emitCombatEvent('onAttackResolved', deLAttaquant());
  if (res.advantageTo === 'defenseur') emitCombatEvent('onAttaquePerdue', deLAttaquant());
  log.push(...evLines(jouerLAgression(get, set, suite.passe, attacker, viseeDuCoup(battle, target, res)), 'etat', attacker.id));
  emitCombatEvent('onAttacked', { get, set, battle, self: target, audience: [target], sink: auJournal(attacker.id), triggerCtx: { victim: attacker, woundsDealt: res.woundsLost, issue: issues.vise, location: res.location, ...faitsDeLArmeAdverse(weapon, cat), ...(suite.grapple ? { attackKind: 'empoignade' } : {}) } });
  jouerLesDelitsDuCoup(get, set, attacker.id, vulnerable, (lignes, id) => enfilerAuJournal(get, set, lignes, id));
  const { attackerDetail: attaque, defenderDetail: defense, hit } = echangeDevie(res) ?? res;
  if (attaque) log.push(...evLines(jouerLIssueDuTest(get, attacker, { issue: issueDeTest(hasActiveFlag(attacker, 'maladresseIgnoree') ? ECHEC_SANS_JET : attaque, { gagne: attaque.success, net: attaque.sl, maladroit }, cat), de: attaque.roll, jet: { porteur: attacker.id, teste: attackTestOf(attacker, weapon, weapon.type, { cat }) }, ...(defense?.mode ? { oppose: hit ? 'gagne' as const : 'perdu' as const } : {}), set }), 'etat', attacker.id));
  log.push(...evLines(issueDeLaDefense(get, set, opposant, res), 'etat', opposant.id));
  log.push(...evLines(effroiDeLaDefense(get, attacker, opposant, res), 'etat', attacker.id));
}


/** L'application du coup, sans son après-coup. Rend la touche finale, celle que les modificateurs ont pu copier ; `null` quand une
 *  fenêtre l'a suspendue (sauvegarde, Déviation) : sa reprise ré-entre par `applyAttackResult`, qui joue alors l'après-coup. */
function appliquerLaTouche(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  res: AttackResult,
  coup: ApplicationDuCoup,
): AttackResult | null {
  const { critiques: decides = [], suite } = coup;
  const { passe } = suite;
  const differe = avantageDiffere(suite);
  const { damage: degatsDuTir } = res; // LDB 62 l.252 ; CRB 086 l.212 ; AA 49 l.17
  const vulnerable = auteursDeSaVulnerabilite(target, get().catalogue);
  leverParLaTrahison(get, set, attacker, target);
  clearActorAim(get, set, attacker.id); // #1143
  const rattrapage = res.hit || res.rattrape || res.sansPrise || !res.attackerDetail ? undefined : rattrapageDuCoupManque(target, get().catalogue);
  if (rattrapage) {
    pousserSauvegarde(set, target.id, [rattrapage], { mode: 'melee', attackerId: attacker.id, targetId: target.id, weapon, res, suite }, true);
    return null;
  }
  // La touche se tranche à sa Localisation finale, avant tout modificateur : EERC 030 l.39 ; LDB 18 l.53, l.55.
  if (toucheATrancher(res, target, get().catalogue)) {
    pousserLaNouvelleLocalisation(get, set, target, 'localisationDuCoup', { coupALocaliser: { mode: 'melee', weapon, res, suite, attackerId: attacker.id, targetId: target.id } });
    return null;
  }
  res = jugerLaLocalisation(res, attacker, target, get().catalogue);
  const apresModifiers = jouerLesModificateurs(get, set, attacker, target, weapon, res, suite);
  res = apresModifiers.res;
  if (apresModifiers.suspendu) return null;
  acquerirLesEtapesDuCoup(get, set, target.id);
  // LDB 14 l.157.
  res = coupAApplique(res, suite.grapple, target);
  // LDB 16 l.113 ; LDB 17 l.29
  if (res.hit && res.autoKill) {
    tuerDOffice(get, set, attacker, target, weapon, res, suite, degatsDuTir);
    return res;
  }
  const suspendu: CoupAReprendre = { mode: 'melee', weapon, res, suite };
  const planifie = planifierLesCritiques(get, set, { attacker, target, coup: suspendu, decides });
  if (!planifie) {
    // La reprise porte la touche déjà passée par les modificateurs : leurs lignes ne se redisent pas.
    journaliser(get, set, apresModifiers.consequences, 'information', { actorId: attacker.id, targetId: target.id });
    return null;
  }
  const { plan, compte: coupCompte } = planifie;
  const battle = get().battle;
  employerLaVisee(get, attacker, suite);
  const critLog: EntreeDuJournal[] = [...engagerParLeCoup(attacker, target, weapon, suite), ...retirerLEtat(target, COND.surpris, 1, get().catalogue)]; // LDB 16 l.139 ; LDB 85 l.43
  const avantLeCoup = instantaneAvantLeCoup(target); // LDB 17 l.32 — avant Renversement, Empoignade et Blessures
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, target.id, avantLeCoup);
  const opposant = opposantDuCoup(get(), target, res);
  retenirLesEffets(avantLeCoup, get().catalogue);
  // Crédité avant les Critiques : `onCrit` et `onHit` lisent la même réserve. LDB 13 l.123, l.177 ; AA 49 l.11
  critLog.push(...faitsDuRenversement(jouerLAvantageDuCoup(get, set, 'touche', attacker, target, weapon, res, differe, avantLeCoup), [attacker, opposant]));
  if (res.sansPrise === 'empoignade') { // LDB 14 l.157
    applyOps(target, reglesDEmpoignade(get().catalogue).init, { idNeuf: get().forgerUnId, caster: attacker, auteurId: attacker.id, source: GRAPPLE_SOURCE, catalogue: get().catalogue });
  }
  // `res` prend ensuite le compte de l'application ; le coup du contexte garde celui du jet (`recompterLeCoupDevie`).
  const ctxCrit: ApplicationDesCritiques['ctx'] = {
    attackerId: attacker.id, attackerKind: attacker.camp, weapon: weapon?.label, coup: { ...suspendu, res: { ...res } },
  };
  const { compte, lieu, lieuDuDouble, coupCritique } = coupCompte;
  const { relance, blessures } = compte;
  // CRB 038 l.51-53 ; EDOC 084 l.51
  if (lieuDuDouble && localisationsAbsentes(target, get().catalogue).has(lieuDuDouble)) {
    critLog.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: lieuDuDouble, ...(target.bodyShape ? { forme: target.bodyShape } : {}) }));
  }
  if (res.hit && (blessures || compte.critiques.length || compte.mortSubite || compte.critiqueEcarte || coupCritique || plaieSurDegats(target, lieu, res))) {
    // LDB 13 l.161, l.183 ; LDB 18 l.53, l.55 ; AA 45 l.5 ; AA 77 l.13, l.22 ; MDG 70 l.5 ; MDG 56 l.39.
    if (relance) res.location = lieu;
    res.woundsLost = blessures;
    const { lancerDuTableau, infligees } = encaisserLeCoup({
      get, set, auteur: attacker, cible: target, coup: suspendu, compte: coupCompte, plan, log: critLog, ctx: ctxCrit, roll: res.attackerRoll, arme: weapon, avantLeCoup,
    });
    res.critiques = infligees;
    if (lancerDuTableau != null) res.lancerDuTableau = lancerDuTableau;
  }
  solderLeCoup(get, set, avantLeCoup, critLog);
  critiqueMalgreLaDefaite(get, set, attacker, target, weapon, res, critLog, avantLeCoup);
  suitesDeLaDefense(get, set, attacker, target, weapon, res, critLog);
  const cat = get().catalogue;
  const taille = entamerLArmure(res, weapon, attacker, target, lieu, cat);
  if (taille) { // LDB 62 l.305
    ouvrirLUsure(get, set, target, taille, { avantLeCoup });
    critLog.push(entreeDeFait(target, taille));
  }
  const objetDuCoup = suite.volee ? undefined : objetSourceDeLArme(attacker, weapon);
  // Un projectile de volée naît du tir : il ne charge, ne décharge ni ne consomme rien. ADE II 21 l.285
  if (weapon.type !== 'distance') compterLaSurchauffe(attacker, weapon, get().battle?.round);
  const { firedAmmo, ciblesPayees }: DepenseDuTir = weapon.type !== 'distance' || suite.volee ? {} : suite.depense ?? servirLeTir(get, set, attacker, weapon, critLog, { cible: target, res });
  if (res.hit && res.woundsLost) interrompreParLaBlessure(target, cat);
  const apres = jouerLAvantageDuCoup(get, set, 'apresCoup', attacker, target, weapon, res, differe, avantLeCoup, frappeEnRetourDue(get(), attacker, target, { weapon, res, suite }));
  if (apres.renversement) res.renverse = true;
  critLog.push(...faitsDuRenversement(apres, [attacker, opposant]));
  const entree = coupDApresLElan(coupApplique(res), !res.hit, apres.faits, opposant);
  montrerLeCoup(get, set, attacker, target, weapon, res, entree);
  const evKind: CombatEventKind = weapon.type === 'distance' ? 'tir' : 'attaque';
  const log = [ev(evKind, entree, attacker.id, target.id), ...evLines(apresModifiers.consequences, 'information', attacker.id, target.id)];
  const maladroit = !hasActiveFlag(attacker, 'maladresseIgnoree') && attackerFumbled(res, weapon, attacker, cat);
  const incident = incidentDuCoup(get(), attacker, target, weapon, res);
  const issues = issuesDuCoup(attacker, opposant, weapon, res, cat);
  if (isThrownWeapon(weapon, cat) && !(res.hit && weapon.revientEnMain)) log.push(...laisserLArmeLancee(get, set, attacker, target, weapon, res, incident));
  // Les lignes des flux que le coup a déclenchés (Test d'un Critique, ses États) suivent la ligne qui les porte (#4911).
  log.push(...evLines(critLog, 'critique', attacker.id, target.id), ...drainPendingLog(get, set));
  // Nerveux, bruits forts : LDB 85 l.249 ; #4345
  if (weapon.type === 'distance' && armeAPoudre(weapon, cat) && !estATirer(incident)) effrayerDuBruit(get, set, attacker, (entree, id) => log.push(ev('etat', entree, id)));
  const porte: CoupPorte = { attackerId: attacker.id, targetId: target.id, weapon, res };
  if (!res.hit || !confierAuCoup(get, set, avantLeCoup, { genre: 'touche', coup: porte })) for (const l of emettreLaTouche(get, set, porte, attacker, target)) log.push(ev('etat', l.entree, l.de));
  garderLesBlessures(target, attacker, res.woundsLost ?? 0, get().catalogue);
  log.push(...evLines(encaisserLAire(get, set, passe, attacker, target, weapon, { ...res, damage: degatsDuTir }, { ciblesPayees, firedAmmo }), 'tir', attacker.id, target.id));
  if (res.hit && res.woundsLost) checkFocusInterruption(get, set, target); // LDB 46 l.147
  // Une arme à Salve encore chargée laisse l’Action au tireur. AA 79 l.36
  const salvoContinues = weapon.type === 'distance' && qualiteACapacite(weapon, 'salvo', cat) !== undefined && (loadRegister(attacker, weapon).chambered ?? 0) > 0
    && !refusDeLaPiece(battle?.combatants ?? [], weapon.uid, cat);
  signalerLeCoup(get, set, { attacker, target, opposant, weapon, res, suite, vulnerable, battle, issues, maladroit, objetDuCoup, firedAmmo, log });
  log.push(...drainPendingLog(get, set));
  suspendreSesEtapes();
  journaliserLeCoup(get, set, battle, log, !salvoContinues);
  if (suite.secondeFrappe) gagnerParLesDeuxArmes(get, set, attacker, weapon, res, avantLeCoup);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return res;
}

/** PILONNAGE INDIRECT de la case `centre` par la pièce de `attacker`, le jet `res` porté contre `repere`, l'ennemi le plus
 *  proche de l'impact : l'aire touche sans touche directe ni Critique, le tir se dépense, et sa Maladresse se joue en
 *  après-coup. Une bombe larguée à côté explose où elle se disperse, sauf Incident de Tir. AA 78 l.33, l.35 ; LDB 62 l.252 ;
 *  LDB 14 l.19 ; DPG 27 l.115-117. `meche` : le projectile, tiré ou lancé, attend ces Rounds à terre avant d'éclater. AA 64 l.13-15 ;
 *  LRCC 21 l.121 */
export function pilonner(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, repere: Combatant, weapon: Weapon, res: AttackResult, centre: Pt, meche?: number): void {
  const cat = get().catalogue;
  const lignes: EntreeDuJournal[] = [];
  const touche = res.hit && res.damage != null;
  const souffle: SouffleAuPoint = {
    passe, attaquantId: attacker.id, arme: structuredClone(weapon), degats: res.damage ?? degatsAuDR(attacker, weapon, res.attackerRoll, 0, cat), // #2097
    jet: jetPourToucherDe(res), issue: issuesDuCoup(attacker, repere, weapon, res, cat).attaquant, lieu: res.location ?? 'corps', distanceTiles: distanceDeCombat(get().scene, attacker, repere, cat, voileDuLieu(get(), attacker)), ...(touche ? { margin: res.netSL } : {}), ...(meche ? { meche } : {}),
  };
  const incident = incidentDuCoup(get(), attacker, repere, weapon, res);
  if (touche) lignes.push(...(meche ? poserLEngin(get, set, souffle, centre) : exploser(get, set, attacker, souffle, centre)));
  if (meche && isThrownWeapon(weapon, cat)) laisserTomber(attacker, weapon, get().forgerUnId, lignes, cat);
  servirLeTir(get, set, attacker, weapon, lignes, { cible: repere, res });
  set({ battle: { ...markActed(get, set), action: null, preview: null, log: prolonger(get(), get().battle!.log, evLines(lignes, 'tir', attacker.id)) } });
  if (armeAPoudre(weapon, cat) && !estATirer(incident)) effrayerDuBruit(get, set, attacker, (entree, id) => journaliser(get, set, [entree], 'etat', { actorId: id }));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  if (res.hit) poserLesZonesALArrivee(get, set, attacker, repere, weapon, centre);
  if (touche) { if (!meche) rebondir(get, set, attacker, souffle, centre); }
  else if (!incident && seLargue(weapon, cat)) disperserLeSouffle(set, attacker, souffle, centre, hauteurDeLargage(attacker) / 2, cat);
  else if (!incident && meche && attacker.pos) disperserLeSouffle(set, attacker, souffle, centre, demiDistance(attacker.pos, centre, echelleDe(get().scene)), cat); // LDB 14 l.140-149
  jouerFlowEntier(jouerLApresCoup(get, set, { attackerId: attacker.id, targetId: repere.id, weapon, res, centre, suite: { passe, enchainement: { mode: 'aucun' } }, depuis: APRES_COUP[0] }) ? MAIN_RENDUE : undefined);
}
