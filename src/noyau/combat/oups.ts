import { nomDe } from '../../engine/nom';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { ReactionDeBouclier } from '../pendings/test';
import type { PendingCasseDArme, QueueDuCoup } from '../pendings/suiteDuCoup';
import type { Combatant, HitLocation, ItemInstance, Weapon } from '../../engine/types';
import { localisationTouchee } from '../../engine/localisationDuCoup';
import { brasDeLaMain } from '../../engine/localisations';
import { evDuGeste, journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, faitDObjet } from '../../engine/faits';
import type { Applique, FaitDObjet, IssueDObjet } from '../../engine/faits';
import type { AttackResult } from '../../engine/modeDeCombat';
import { coupSansJet, armeALaBandeDuTir } from '../../engine/toucheResolue';
import { attackTestOf } from '../../engine/modeDeCombat';
import { rangeBandId } from '../../engine/modificateursDAttaque';
import { isEngaged, reachTiles } from '../../engine/engagement';
import { spendableAdvantage } from './advantagePool';
import { corpsDe, directionDesCorps, distanceDeContact } from '../monde/footprint';
import {
  isUnbreakable,
  qualiteACapacite,
  sourceDeLaQualite,
} from '../../engine/qualities/dispatch';
import {
  metresDeLaPoussee,
  shieldReactionCost,
  contreSurDefenseGagnee,
  tirRapideDe,
  reglesIgnorees,
  defautsIgnoresDe,
  attaqueAvantLeRoundDe,
} from '../../engine/combatFeatures/dispatch';
import { D10_AU_MOINS, seuilAtteint } from '../../engine/traits/dispatch';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import type { EffectOp } from '../../engine/flowCore';
import { applyOps } from '../../engine/ops';
import type { OpsCtx } from '../../engine/ops/contexte';
import { reverseRoll } from '../../engine/tests';
import { bonusDe, forceDuPorteur } from '../../engine/characteristics';
import { entreeDuCodex } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { exposedCrew, occupantsExposes } from '../../engine/shipCritical';
import { isInanimate } from '../../engine/structures';
import { inBattleId, porteurParId, corpsDuCouple } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { chambrePleine, loadRegister, objetSourceDeLArme } from '../../engine/weaponLoad';
import { loadedAmmo, porteeDeTir, garderLeCoup, unloadWeapon, weaponWithAmmo } from '../../engine/items/munitions';
import { consumeAmmo } from '../../engine/items/inventaire';
import { detruireLArmeTenue } from '../../engine/items/lacher';
import { endommagerLArmeTenue } from '../../engine/items/usure';
import { itemFromTrappingById, objetTenu } from '../../engine/items/gabarit';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { JetPourToucher } from '../../engine/items/armure';
import { crochetsDeBlessure } from './perteHorsCoup';
import { casesDeLaPoussee, payerLaReaction, reactionsDuBouclier, reactionSurDefenseGagnee } from './porteBouclier';
import { isOutOfAction, poserLEtat } from '../../engine/poseDesEtats';
import { sansReactionAuxEtats } from '../../engine/pionsDEtat';
import { perteSansCritique } from '../../engine/conditions';
import { zoneCovers } from '../monde/zones';
import { immuniseAuxCritiques } from '../../engine/immunites';
import { cloreLeCritique, ouvrirLeCritique } from '../../engine/suiviDesCritiques';
import { jeuDeCritique } from '../../engine/critical';
import { demandesDeDes } from '../../engine/faitsDOp';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { oupsTable } from '../../data/schemas/catalogue/oups';
import { TIR_RAPIDE } from '../refusDuTour';
import {
  armeAPoudre,
  estATirer,
  oupsTire,
  jetDuTest,
  CLE_TIRAGE,
  CLE_RENVOI,
  CLE_COTE,
  chargeApresIncident,
  desDOups,
  desDeBrisDeLame,
  casseSurMaladresse,
  exploseAuHasard,
  touchesDeLExplosion,
  CLE_SOLIDE,
  CLE_DE_LA_TABLE_DE_SALVE,
  sansLaSurchauffe,
  testMaladroit,
} from '../../engine/oups';
import type { Maladresse, OupsResolved, DemandeDeCasse } from '../../engine/oups';
import { lireSalveMisfire } from '../../engine/artilleryMisfire';
import { traumaAvecConvalescence, dechirureFractureFicheId } from '../../engine/evolutionDesTraumas';
import { poserLesSequelles, echelleDesDeplacementsSubis } from '../../engine/trauma';
import { effectiveWeaponDamage, solideSaveThreshold, sauvegardeImperdable, armeSousLaConsequence } from '../../engine/weaponDamage';
import { directionDuCote, directionDuLanceur, scatter } from '../../engine/scatter';
import type { DiceSpec } from '../../engine/dice';
import { isThrownWeapon } from '../../engine/weaponGroup';
import { weaponIdentity } from '../../engine/items/arme';
import { rayonDuDisque } from '../../engine/grid';
import type { DispersionDifferee } from '../pendings/cloture';
import { lacherAuSol } from '../objetsAuSol';
import { jouerSurChacun } from '../integrite';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { issuesDuCoup } from './focalisation';
import { ouvrirLaDispersion } from './crochets';
import { faireTomber } from './desarmement';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef, derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { lieuTire, TABLE_DE_LA_JAMBE, tableDeLocalisation } from '../tablesDeLocalisation';
import type { Scene } from '../monde/scene';
import { echelleDe, estContinue, sceneMetresPerTile } from '../../geometry/grid';
import { bornesDeLaScene } from '../monde/espaceDeLaScene';
import { corpsQuiRecule, mountOf, desengagerLeCouple, actionDeLaMonturePrise, prendreLesPertes } from '../mount';
import { distanceDeCombat, SANS_VOILE, trajetDuSouffle, type VoileDeVue } from '../monde/lineOfSight';
import { voileDuLieu, type EtatDeLaMeteo } from '../meteoDuLieu';
import { posteDeLaBataille, bordQuiSepare } from '../monde/shipPostes';
import { jouerLesVictimes } from '../problemeDeVehicule';
import { equipeDeLaPiece } from '../../engine/warMachineCrew';
import { pointDeCase } from '../monde/path';
import { pushAway, sensDepuis } from '../monde/projection';
import { bus, EVT } from '../bus';
import { estDroitDerriere, moveEnv } from '../monde/combatGeometry';
import { capEnCombat } from '../planDeNavire';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { revealPurpose } from '../effets/journal';
import { MAIN_RENDUE } from '../effets/marche';
import { fireTurnStartTriggers, ouvrirLesReperages, resolveActGates } from './turnHooks';
import { effrayerDuBruit } from './entreeDansLAura';
import { pushStep } from '../cascade';
import { monoStep, idDansLaSequence } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { tableStep } from '../etapesATable';
import { entreeDeDonnee, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { reactionDeBouclierDeclaree, riposteDeclaree, poserLeRecul, type DefenseDuCoup } from './coup';
import { etatDeTourNeuf, ecoulerLeTour } from './tour';
import { ouvrirEnVol, tomberDuCiel } from './vol';
import { checkBattleOver } from './finDeCombat';
import { jouerLeMouvementImpose } from './deplacementImpose';
import { fuiteDeLaMontureNonDressee } from './gratuites';
import { COND } from '../../engine/etatsNommes';

/** La réaction de Porte-bouclier du défenseur `target`, déclarée par le défenseur surfacé, la première du cœur
 *  (`reactionsDuBouclier`) sinon, au bouclier de sa défense (`bouclierDeLaDefense`) ; coût, réserve et défense gagnée
 *  jugés par `applyShieldReaction`, dont elle rend l'issue. AA 86 l.79 ; CRB 021 l.592 ; #1595. */
export function reactionDuDefenseurAuBouclier(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): ReturnType<typeof applyShieldReaction> {
  const r = reactionDeBouclierDeclaree(get(), attacker, target, q);
  return r && applyShieldReaction(get, set, target, attacker, r.reaction, r.bouclier, r.gagnee);
}

/** La frappe passive due sur ce coup est-elle un choix du défenseur : la Riposte qu'il peut refuser, ou la réaction de
 *  Porte-bouclier en Dégâts ? LDB 10 l.1033 ; AA 86 l.79 ; CRB 021 l.592 */
export function frappePassiveChoisie(get: Get, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean {
  const cat = get().catalogue;
  if (riposteDeclaree(get(), attacker, target, q)) return !!contreSurDefenseGagnee(target, q.res.parryWeapon, cat)?.choisie;
  return bouclierQuiFrappe(get(), attacker, target, q);
}

/** La réaction de Porte-bouclier en Dégâts que le défenseur a déclarée sur ce coup et peut payer. AA 86 l.79 */
function bouclierQuiFrappe(s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, q: DefenseDuCoup): boolean {
  const r = reactionDeBouclierDeclaree(s, attacker, target, q);
  return r?.reaction === 'degats' && coutDeLaReactionDue(s, target, r.reaction, r.bouclier, r.gagnee) > 0;
}

/** Une frappe passive du défenseur `target` suit-elle ce coup : Riposte, Champion, ou bouclier en Dégâts ? LDB 10 l.1008, l.1033 ;
 *  LDB 85 l.71 ; AA 86 l.79 */
export const frappeEnRetourDue = (s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, q: DefenseDuCoup): boolean =>
  riposteDeclaree(s, attacker, target, q) || bouclierQuiFrappe(s, attacker, target, q);

/** L'arme `parryWeapon` dont `defender` pare, sans les Défauts qu'il en ignore. CRB 021 l.302 */
export const armeDeLaParade = (defender: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue): Weapon | undefined =>
  parryWeapon && armeSousLaConsequence(parryWeapon, { removeQualities: defautsIgnoresDe(defender, parryWeapon, cat) });

/** Une Maladresse du DÉFENSEUR (Test opposé) : sa défense propre ratée sur un double (LDB 14 l.13). L'arme
 *  lue est celle qui a PARÉ (`res.parryWeapon`, Parade seule) : Dangereuse, LDB 62 l.313 ; Doigts amputés,
 *  LDB 18 l.249, #144. */
export function defenderFumbled(res: AttackResult, defender: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!res.defenderDetail && testMaladroit(res.defenderDetail, armeDeLaParade(defender, res.parryWeapon, cat), defender, cat);
}

/** La cible est-elle dans une bande de tir/portée VALIDE de `weapon` pour `shooter` (LDB 14 l.54-84) ?
 *  Tir → bande de portée non nulle (munition + BF inclus) ; mêlée → Allonge (`reachTiles`). Position
 *  inconnue (tests) → vrai (aucun filtre géométrique). Source UNIQUE du test « à distance de frappe ». */
export function inFiringBand(resolveTrapping: TrappingResolver, scene: Scene | null, shooter: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus(), voile: VoileDeVue = SANS_VOILE): boolean {
  if (!shooter.pos || !target.pos) return true;
  if (weapon.type === 'distance') {
    const rm = porteeDeTir(resolveTrapping, shooter, weapon, cat);
    return rm != null && rangeBandId(distanceDeCombat(scene, shooter, target, cat, voile), rm, sceneMetresPerTile(scene), shooter, target, cat, reglesIgnorees(shooter, weapon, cat)) != null;
  }
  return distanceDeContact(scene, shooter, target, cat) <= reachTiles(weapon, echelleDe(scene));
}

/** Alliés (même camp) encore actifs, hors `c`, et À PORTÉE de `weapon` (LDB 14 l.30 : « à distance »).
 *  Sans position connue (tests), on ne filtre pas. Hors bataille, aucun : #3892 (P2). */
export function alliesAPorteeDeTir(s: EtatDeLaMeteo & Pick<Jeu, 'battle' | 'campaignNarratif'>, c: Combatant, weapon: Weapon, cat: Catalogue): Combatant[] {
  return (s.battle?.combatants ?? []).filter((x) => x.id !== c.id && campOf(x) === campOf(c) && !isOutOfAction(x, cat) && inFiringBand(objetDuNarratif(s.campaignNarratif, cat), s.scene, c, x, weapon, cat, voileDuLieu(s, c)));
}

/** Le prix d'un Tir rapide, payé AVANT le coup : l'op `loseTurn` du talent sur `tireur`, dont le fait entre au journal
 *  avant le résultat ; sous `attaqueAvantLeRound`, l'Action seule et l'unique attaque du Round (`refusAttaqueDuRound`).
 *  LDB 11 l.103 ; CRB 021 l.254 */
export function payerLeTirRapide(get: Get, set: SetFn, tireur: Combatant): void {
  const { catalogue } = get();
  const source = garanti(tirRapideDe(tireur, catalogue), tireur.id, 'Tir rapide').source;
  const unique = attaqueAvantLeRoundDe(tireur, catalogue);
  if (unique) tireur.freeAttacksThisRound = { ...tireur.freeAttacksThisRound, [TIR_RAPIDE]: 1 };
  const faits = applyOps(tireur, [{ op: 'loseTurn', cause: 'prise', ...(unique ? { what: 'action' as const } : {}) }], { idNeuf: get().forgerUnId, auteurId: null, catalogue, source });
  journaliser(get, set, faits, 'tir', { actorId: tireur.id });
}

/** Les effets peuvent remplacer la bataille. La transition ne transporte que le nouveau
 *  compteur ou le budget du Tour et s'applique à la bataille courante après les effets. */
export function publierLaTransition(set: SetFn, suite:
  | { kind: 'round'; round: number }
  | ({ kind: 'tour' } & Pick<BattleState, 'turn' | 'movementUsed' | 'acted' | 'reserveTenue' | 'engageAuDebutDuTour' | 'partiEnVol'>),
): void {
  set(({ battle }) => {
    if (!battle) return {};
    if (suite.kind === 'round') return { battle: { ...battle, turn: 0, round: suite.round } };
    const { turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour, partiEnVol } = suite;
    return { battle: { ...battle, ...etatDeTourNeuf(), turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour, partiEnVol } };
  });
}

/** Le malus d'Action que `actif` doit à une Maladresse du Round passé (`malusDeLAction`) pèse sur ses Tests de ce Tour ; dû à un
 *  Round où il n'a pas eu de Tour, il est éteint. LDB 14 l.26 ; CRB 036 l.88 */
function poserLeMalusDeLAction(get: Get, actif: Combatant, round: number): EntreeDuJournal[] {
  const { malusDeLAction: malus } = actif;
  if (!malus || malus.round > round) return [];
  delete actif.malusDeLAction;
  const { forgerUnId, catalogue } = get();
  const ops = malus.round === round ? garanti(oupsTable(catalogue).find((b) => b.id === malus.bande), malus.bande, 'bande des Oups !').ops ?? [] : [];
  return applyOps(actif, ops, { ...contexteDeLOups(forgerUnId, catalogue), auteurId: actif.id, label: refLabel('regles', OUPS, undefined, catalogue) });
}

/**
 * OUVRE LE TOUR de rang `turn`, point UNIQUE des deux ouvertures (`ouvrirLeRound`, `advanceTurn`) : les postures du tour
 * passé de l'actif expirent (Sur la défensive, LDB 13 l.110 ; Maniement de deux armes, LDB 10 l.763-769), ses effets de
 * début de tour (`fireTurnStartTriggers`) se jouent, puis tout ce que `loseTurn` lui doit, d'avant ou d'eux (`prendreLesPertes`), se
 * replie dans le budget du tour posé, dû encore si l'actif est hors de combat (`depenserLaDetermination` le prend à son réveil) ; son gate d'action (`resolveActGates`, LDB 71 l.35) et ses Tests de repérage
 * (`ouvrirLesReperages`, VDM 75 l.447) se jouent dans ce tour. Rend `false` quand le combat s'achève à l'ouverture.
 */
export function ouvrirLeTour(get: Get, set: SetFn, turn: number): boolean {
  const ouvert = get().battle;
  if (!ouvert || ouvert.over) return false;
  ecoulerLeTour(get, set, ouvert.order[turn], 'debut');
  const battle = get().battle ?? ouvert;
  const actif = inBattleId(battle, battle.order[turn]);
  let movementUsed = 0;
  let acted = false;
  let reserveTenue: BattleState['reserveTenue'];
  let partiEnVol: BattleState['partiEnVol'];
  const engageAuDebutDuTour = actif && isEngaged(actif, battle.combatants, get().catalogue) ? actif.id : undefined; // CRB 115 l.374
  if (actif) {
    actif.defensiveStance = undefined;
    actif.prisesDepuisSonTour = undefined;
    actif.dualStrikeDefensePenalty = undefined;
    actif.bouclierAFrappe = undefined;
    actif.aCouru = undefined;
    const monture = mountOf(battle, actif);
    if (monture) monture.aCouru = undefined;
    fireTurnStartTriggers(get, set, actif);
    const courant = get().battle;
    if (!courant || courant.over) return false;
    partiEnVol = ouvrirEnVol(get, actif);
    if (partiEnVol) courant.partiEnVol = partiEnVol;
    if (!isOutOfAction(actif, get().catalogue)) ({ movementUsed = 0, acted = false, reserveTenue } = prendreLesPertes(get(), courant, actif));
    if (actionDeLaMonturePrise(actif)) acted = true; // AA 67 l.13
    journaliser(get, set, poserLeMalusDeLAction(get, actif, courant.round), 'etat', { actorId: actif.id });
  }
  publierLaTransition(set, { kind: 'tour', turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour, partiEnVol });
  if (actif) resolveActGates(get, set, actif);
  if (actif) ouvrirLesReperages(get, set, actif);
  if (checkBattleOver(get, set)) return false;
  bus.emit(EVT.SCENE_DIRTY);
  if (actif) tomberDuCiel(get, set, actif);
  if (actif) fuiteDeLaMontureNonDressee(get, set, actif);
  if (actif) jouerLeMouvementImpose(get, set, actif);
  return true;
}

/** Use/détruit l'arme sur l'ItemInstance SOURCE (héros → persiste, `recomputeLoadout` re-dérive),
 *  sinon sur le Weapon actif (ennemi/figurant, transient). Respecte Incassable (LDB 62 l.260). Rend ce que l'usure a
 *  fait de l'arme : le site qui JOURNALISE la casse lit son issue, il ne la re-déduit pas de l'état de l'arme.
 *
 *  `deSolide` = le 1d10 de la Sauvegarde Solide, TOMBÉ À LA PORTE (#1508 T3b-4) : cette écriture ne
 *  jette plus rien, elle DÉCIDE avec le dé reçu (LDB 60 l.30-32). Une arme Solide dont la destruction
 *  est demandée SANS dé est une grappe mal servie : le refus est nommé, jamais une casse en silence. */
export function wearActiveWeapon(c: Combatant, weapon: Weapon, destroy: boolean, deSolide: number | undefined, cat: Catalogue): FaitDObjet {
  return faitDObjet(c, objetTenu(weapon), usure(c, weapon, destroy, deSolide, cat));
}

function usure(c: Combatant, weapon: Weapon, destroy: boolean, deSolide: number | undefined, cat: Catalogue): IssueDObjet {
  if (!destroy) return endommagerLArmeTenue(c, weapon, cat);
  const it = objetSourceDeLArme(c, weapon);
  if (isUnbreakable(it ?? weapon, cat)) return 'intacte'; // LDB 62 l.260
  // DÉJÀ brisée : la cassure a eu lieu, il n'y a plus de « cassure instantanée » contre quoi sauver
  // (LDB 60 l.30) — c'est pourquoi la grappe n'a pas demandé de dé (`engine/oups.desDOups`).
  if (it?.destroyed) return 'brisee';
  // Sauvegarde Solide(N) contre une cassure instantanée : 1d10 ≥ seuil → l'arme résiste (LDB 60 l.30-32).
  const thr = solideSaveThreshold(weapon, cat);
  if (thr != null) {
    // Seuil imperdable : la porte n'a ouvert aucun dé (`engine/oups.desDOups`) parce qu'aucun n'aurait
    // décidé — l'arme est sauvée sans dé (LDB 60 l.30).
    if (sauvegardeImperdable(thr)) return 'imperdable';
    if (deSolide == null) {
      throw new Error(`#1508 — « ${weapon.label} » est Solide (${thr}+) et sa destruction est demandée sans le dé de Sauvegarde `
        + '(engine/oups.desDOups) : la sauvegarde se joue à la porte, elle ne se saute pas.');
    }
    if (seuilAtteint({ ...D10_AU_MOINS, indice: thr }, deSolide)) return 'sauvee';
  }
  detruireLArmeTenue(c, weapon, cat);
  return 'brisee';
}

/**
 * OUVRE à la porte UN dé de la grappe d'une CASSE D'ARME (#1508 T3b-4) — FABRIQUE UNIQUE des deux
 * lectures : SEUIL (Sauvegarde Solide, `LDB 60 l.30` : la rangée montre « ≥ Solide (9+) » AVANT le
 * lancer), TABLE (Incidents de Tir par Salve, `AA 79 l.44-51` : la LIGNE tirée est montrée, comme
 * une Blessure critique) et RANG (l'allié touché, `LDB 14 l.30`). Les dés sont servis UN à la fois, dans l'ordre
 * de la grappe.
 *
 * AUCUNE gate de possession : l'étape est poussée pour TOUT porteur, et c'est le socle qui décide de
 * la fenêtre (`cascade.tirageSansSiege` — un porteur qu'aucun siège ne tient voit son dé roulé d'office).
 */
export function ouvrirDeDeCasse(set: SetFn, porteur: Combatant, demande: DemandeDeCasse, casse: PendingCasseDArme, cat: Catalogue): void {
  const id = `casse-${porteur.id}-${demande.cle}`;
  const { genre, enjeu } = GENRE_DE_DEMANDE[genreDeLaDemande(demande)];
  const stake = combatStakeRef(enjeu, undefined, cat);
  const commun = { kind: genre, label: demande.libelle, actorId: porteur.id, casse };
  if (!demande.spec) {
    // MÊME séquence d'accueil que le dé en seuil (`pushDie` ci-dessous) : la grappe ne se scinde pas
    // en deux fenêtres — d'où l'append sans la séquence 'combat'.
    pushStep(set, (index) => tableStep({
      ...commun, id: `${id}-${index}`, icon: 'objet/arme',
      table: { tableId: demande.lecture.tableId },
      stake,
    }), revealPurpose('sequence', false));
    return;
  }
  pushDie(set, {
    ...commun,
    id,
    icon: 'objet/arme',
    spec: demande.spec,
    ...(demande.lecture.kind === 'seuil' ? { seuil: { ...D10_AU_MOINS, indice: demande.lecture.indice, source: demande.lecture.source, dome: false } } : { stake }),
  }, revealPurpose('sequence', false));
}

/** Ce que l'Oups `r` fait de l'arme : la casse que décide sa Sauvegarde Solide (`des`), puis le Dégât d'arme de son
 *  résultat. Partagé par l'application (`applyOups`) et la prévision (`faitsPrevusDeLOups`). LDB 14 l.21-30, l.34 ;
 *  LDB 60 l.30-32, l.50. */
function usureDeLOups(c: Combatant, weapon: Weapon, r: OupsResolved, des: Map<string, number>, cat: Catalogue): { casse?: FaitDObjet; faits: FaitDObjet[] } {
  const casse = casseSurMaladresse(weapon, r, cat, des) ? wearActiveWeapon(c, weapon, true, des.get(CLE_SOLIDE), cat) : undefined;
  const usure = r.kind === 'weaponDamageActLast' ? wearActiveWeapon(c, weapon, false, undefined, cat) : undefined;
  return { ...(casse ? { casse } : {}), faits: [casse, usure].filter((f): f is FaitDObjet => !!f) };
}

/** `c` à la pièce de la bataille qu'est `weapon` : le représentant d'un équipage abstrait n'en sert aucune. MDG 72 l.34 */
function aSaPiece(s: Jeu, c: Combatant, weapon: Weapon): Combatant {
  const piece = weapon.uid === undefined || c.mannedPoste?.item?.uid === weapon.uid ? undefined : posteDeLaBataille(weapon.uid, s.battle?.combatants ?? []);
  return piece ? { ...c, mannedPoste: piece.poste } : c;
}

/** Les combattants debout à `metres` de `c`, au-delà de `auDelaDe`, lui compris quand rien ne l'écarte. LRCC 21 l.139, l.189, l.201-202 */
function autourDe({ battle, scene }: Jeu, c: Combatant, metres: number, cat: Catalogue, auDelaDe?: number): Combatant[] {
  const echelle = echelleDe(scene);
  return c.pos ? combatantsWithinRadius(scene, c.pos, c.altitude, rayonDuDisque('radius', metres, echelle), battle?.combatants ?? [], (x) => !isOutOfAction(x, cat)
    && (auDelaDe === undefined || distanceDeCombat(scene, c, x, cat) > rayonDuDisque('radius', auDelaDe, echelle))) : [c];
}

/** Les combattants que l'Oups `r` de `c` expose : les alliés à portée d'un `hitAlly` (LDB 14 l.30), l'équipage d'une
 *  arme d'équipe hors porteur pour un Incident de tir qui explose (MDG 58 l.29 ; DPG 27 l.18), ses servants ou l'équipage exposé du
 *  navire jusqu'à son effectif (`equipeDeLaPiece`, MDG 72 l.34), quiconque se tient dans le rayon d'une explosion qui en a un
 *  (LRCC 21 l.189) ; aucun pour un autre Oups. Lu par l'application
 *  (`applyOups`) et la prévision (`faitsPrevusDeLOups`). */
function exposesDeLOups(s: Jeu, c: Combatant, weapon: Weapon, r: OupsResolved, cat: Catalogue): Combatant[] {
  if (r.kind === 'hitAlly') return alliesAPorteeDeTir(s, c, weapon, cat);
  if (r.explosion?.radiusM !== undefined) return autourDe(s, c, r.explosion.radiusM, cat).filter((x) => x.id !== c.id); // LRCC 21 l.189
  if (!r.explosion || ![weapon, objetSourceDeLArme(aSaPiece(s, c, weapon), weapon)].some((w) => w && qualiteACapacite(w, 'crewedTeam', cat))) return [];
  return coServants(s, c, weapon, cat);
}

/** Ceux qui servent avec `c` la pièce qu'est `weapon`, exposés à son raté (`exposedCrew`) : ses servants, ou l'équipage exposé du
 *  navire jusqu'à l'effectif de la pièce (`equipeDeLaPiece`). MDG 58 l.29 ; MDG 72 l.34 ; AA 79 l.48-50 */
function coServants(s: Jeu, c: Combatant, weapon: Weapon, cat: Catalogue): Combatant[] {
  const { mannedPoste: piece } = aSaPiece(s, c, weapon);
  if (!piece) return [];
  const exposes = (ids: readonly string[] = []): Combatant[] => exposedCrew(ids.flatMap((id) => porteurParId(s, id) ?? []));
  const servants = exposes(piece.crewIds);
  if (servants.length || weapon.uid === undefined || piece.item?.uid !== weapon.uid) return servants.filter((x) => x.id !== c.id);
  return occupantsExposes(exposes(posteDeLaBataille(piece.item.uid, s.battle?.combatants ?? [])?.porteur.crewIds), cat)
    .filter((x) => x.id !== c.id).slice(0, equipeDeLaPiece(piece.item, cat) - 1);
}

/** Des touches à Localisation tirée, `coups` sur chacune des `cibles` : celles de la Salve de l'Incident, ou de l'arme qui
 *  explose. AA 79 l.49-50 ; DPG 24 l.9, l.19 */
interface TouchesAuHasard { grappe: 'salve' | 'explosion'; coups: number; cibles: readonly Combatant[] }
const jetsDesTouches = ({ grappe, coups, cibles }: TouchesAuHasard, cat: Catalogue) =>
  Array.from({ length: coups }, (_, i) => cibles.map((cible) => ({ cle: `${grappe}-${i + 1}-${cible.id}`, cible, tableId: tableDeLocalisation(cible.bodyShape ?? 'humanoide', cat) }))).flat();
/** Les clés des deux dés du `coup`-ième tir perdu d'une Salve : sa direction, puis sa distance. AA 79 l.51 ; EW 19 l.102 */
const clesDuTirPerdu = (coup: number): [direction: string, distance: string] => [`salve-${coup}-direction`, `salve-${coup}-distance`];
/** Le dé d'une direction au hasard : les huit cases du diagramme de Dispersion. LDB 14 l.142-149 */
const D8_DE_DIRECTION = Object.freeze({ n: 1, sides: 8 });
const CLE_JAMBE = 'jambe';
const CLE_ALLIE = 'allie';

/** La Salve de l'Incident de Tir de `c`, son dé de table tombé, et ceux qu'elle touche : qui sert la pièce. AA 79 l.38, l.44-51 */
function salveDeLOups(s: Jeu, c: Combatant, weapon: Weapon, des: ReadonlyMap<string, number>, cat: Catalogue) {
  const die = des.get(CLE_DE_LA_TABLE_DE_SALVE);
  return die === undefined ? null : { ...lireSalveMisfire(die, loadRegister(c, weapon).chambered ?? 0, cat), perdus: loadRegister(c, weapon).chambered ?? 0, touches: [c, ...coServants(s, c, weapon, cat)] };
}

/** Les touches de l'arme de `c` qui explose, sur lui et sur ceux que l'Incident expose. DPG 24 l.9, l.19 */
const touchesDeLExplosionDe = (c: Combatant, weapon: Weapon, r: OupsResolved, exposes: readonly Combatant[]): TouchesAuHasard =>
  ({ grappe: 'explosion', coups: touchesDeLExplosion(r, loadRegister(c, weapon).chambered ?? 0), cibles: [c, ...exposes] });

/** Les dés que la Maladresse `m` demande encore, dans l'ordre : ceux de son tirage et de l'arme (`desDOups`), puis, la
 *  rangée connue, la jambe tordue (LDB 14 l.29), l'allié touché parmi plusieurs (LDB 14 l.30), la Localisation de
 *  chaque touche au hasard, d'une explosion (DPG 24 l.9) ou d'une Salve (AA 79 l.49-50 ; LDB 13 l.133), la direction et la distance de chacun de ses tirs perdus (AA 79 l.51), et les dés des effets de la jambe (CRB 036 l.91). */
function desDeLaMaladresse(s: Jeu, c: Combatant, weapon: Weapon, m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): DemandeDeCasse[] {
  const premiers = desDOups(c, weapon, m, des, cat);
  if (premiers.length) return premiers;
  const r = garanti(oupsTire(m, des, cat), c.id, 'tirage de la Maladresse');
  const suite: DemandeDeCasse[] = [];
  if (r.kind === 'trauma') suite.push({ cle: CLE_JAMBE, libelle: tr('step.localisation'), lecture: { kind: 'table', tableId: TABLE_DE_LA_JAMBE } }, ...demandesDeDes(r.ops ?? [], c, contexteDeLOups(() => 'prevision', cat)).map((d) => ({ ...d, lecture: { kind: 'rang' } as const })));
  const exposes = exposesDeLOups(s, c, weapon, r, cat);
  if (r.kind === 'hitAlly' && exposes.length > 1) suite.push({ cle: CLE_ALLIE, spec: { n: 1, sides: exposes.length }, libelle: tr('step.allieTouche', { allies: exposes.map((x, i) => `${i + 1} : ${nomDe(x)}`).join(', ') }), lecture: { kind: 'rang' } });
  const lots: TouchesAuHasard[] = [];
  if (exploseAuHasard(weapon, r, cat)) lots.push(touchesDeLExplosionDe(c, weapon, r, exposes));
  const salve = r.kind === 'misfire' ? salveDeLOups(s, c, weapon, des, cat) : null;
  if (salve && salve.entry.localisation !== 'brasPrincipal') lots.push({ grappe: 'salve', coups: salve.hits, cibles: salve.touches });
  for (const { cle, cible, tableId } of lots.flatMap((lot) => jetsDesTouches(lot, cat)))
    suite.push({ cle, libelle: tr('step.localisationDe', { name: nomDe(cible) }), lecture: { kind: 'table', tableId } });
  if (salve?.entry.strayFire) {
    for (let coup = 1; coup <= salve.perdus; coup++) {
      const [direction, distance] = clesDuTirPerdu(coup);
      suite.push({ cle: direction, spec: D8_DE_DIRECTION, libelle: tr('step.dispersion.direction'), lecture: { kind: 'rang' } },
        { cle: distance, spec: structuredClone(salve.entry.strayFire.distance), libelle: tr('step.dispersion.distance'), lecture: { kind: 'rang' } });
    }
  }
  return suite.filter((d) => !des.has(d.cle));
}

/** Les tirs perdus de la Salve de `c`, un par point qui lui reste : chacun part de la pièce, et quiconque se tient entre elle et sa
 *  case d'arrivée esquive ou l'encaisse à `degats` ; ni elle, ni ceux qui la servent, ni un objet inanimé. AA 79 l.51 ; EW 19 l.102 */
function perdreLesTirs(get: Get, set: SetFn, c: Combatant, weapon: Weapon, { entry, perdus, touches }: NonNullable<ReturnType<typeof salveDeLOups>>, des: ReadonlyMap<string, number>, degats: number): Applique {
  const { battle, scene, catalogue: cat } = get();
  const { pos } = c;
  if (!entry.strayFire || !battle || !pos) return [];
  const echelle = echelleDe(scene);
  const enjeu = combatStakeRef('artillerie-salve-incident', { entryId: entry.id, entryCategory: 'artilleryMisfire' }, cat);
  const esquive = testFlow<EffectOp>({ skill: { id: 'esquive' }, difficulty: entry.strayFire.esquive, label: tr('valeur.esquive'), stake: enjeu }, EMPTY_FLOW,
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: degats, localisationAuHasard: true, ignoreTB: false, ignoreAP: false }] } });
  const munition = loadedAmmo(objetDuNarratif(get().campaignNarratif, cat), c, weapon, cat);
  const ctx: OpsCtx = { idNeuf: get().forgerUnId, auteurId: c.id, catalogue: cat, label: weapon.label };
  return Array.from({ length: perdus }, (_, i) => i + 1).flatMap((coup) => {
    const [direction, distance] = clesDuTirPerdu(coup).map((cle) => garanti(des.get(cle), cle, 'dé du tir perdu'));
    const arrivee = scatter(pos, pos, direction, distance, echelle, scene ? bornesDeLaScene(scene, cat) : undefined, cat);
    const trajet = [...trajetDuSouffle(pos, arrivee, echelle), ...(estContinue(echelle) ? [] : [pointDeCase(arrivee.x, arrivee.y, pos.z ?? 0)])];
    const lignes: Applique = [];
    if (munition) consumeAmmo(c, munition, lignes, { libelle: dataLabel(weapon.label) }, cat);
    const victimes = battle.combatants.filter((x) => x.pos && !isOutOfAction(x, cat) && !isInanimate(x) && !touches.includes(x)
      && zoneCovers({ tiles: trajet, altitude: c.altitude }, x, scene, cat) && !bordQuiSepare(battle.combatants, undefined, x, cat));
    if (victimes.length) lignes.push(...jouerLesVictimes(get, set, { id: `tir-perdu-${c.id}-${coup}`, victimes, ops: [], ctx, testFlow: esquive, ctxDeLEpreuve: ctx }));
    return lignes;
  });
}

/** Le genre d'étape et l'enjeu de chaque dé d'une grappe. */
const GENRE_DE_DEMANDE = {
  tirage: { genre: 'jetDeMaladresse', enjeu: 'maladresse' },
  casse: { genre: 'casseDArme', enjeu: 'artillerie-salve-incident' },
  touche: { genre: 'toucheDeMaladresse', enjeu: 'maladresse' },
} as const;
const genreDeLaDemande = ({ cle, lecture }: DemandeDeCasse): keyof typeof GENRE_DE_DEMANDE =>
  cle === CLE_TIRAGE || cle === CLE_RENVOI ? 'tirage' : lecture.kind === 'seuil' || cle === CLE_DE_LA_TABLE_DE_SALVE ? 'casse' : 'touche';

/** Ce que l'Oups `r` de `c` fait sans dé, à lui et à ses `exposes` (`exposesDeLOups`) : la Blessure qu'il s'inflige
 *  (LDB 14 l.24) ; Sonné faute d'allié à portée (LDB 14 l.30) ; les Blessures de son Incident de tir au Bras principal
 *  (LDB 14 l.34 ; LDB 13 l.159), puis celles de chaque servant exposé (MDG 58 l.29). Partagé par l'application
 *  (`applyOups`) et la prévision (`faitsPrevusDeLOups`). */
function oupsSansDe(c: Combatant, weapon: Weapon, r: OupsResolved, exposes: readonly Combatant[], cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): Applique {
  const a: Applique = [];
  switch (r.kind) {
    case 'selfWound':
      perdre(c, { blessures: 1, lieu: 'corps', auteur: c.id, mitigation: 'sans', source: { entite: OUPS } }, a);
      break;
    case 'hitAlly':
      if (exposes.length) break;
      a.push(...poserLEtat(c, COND.sonne, 1, cat, { source: { entite: OUPS } }));
      break;
    case 'misfire': {
      if (!r.explosion || exploseAuHasard(weapon, r, cat)) break;
      const degats = effectiveWeaponDamage(armeALaBandeDuTir(weapon, null, cat), forceDuPorteur(c, cat), cat) + r.explosion.dr;
      const { coups, cibles } = touchesDeLExplosionDe(c, weapon, r, exposes);
      for (let coup = 1; coup <= coups; coup++) for (const cible of cibles) a.push(...toucherDeLOups(c, weapon, cible, brasDeLaMain('main'), degats, jetDeLOups(r, null), cat, perdre));
      break;
    }
  }
  return a;
}

/** Le coup que fait partir une Maladresse à l'arme `weapon`, profil de mêlée d'une arme à distance chargée qui se décharge alors
 *  (`dechargeSurMaladresse`) : l'arme, sa munition, et ceux qu'il touche. AA 62 l.11, l.40 */
function dechargeDeLOups(s: Jeu, c: Combatant, weapon: Weapon, cat: Catalogue): { arme: Weapon; munition: ItemInstance | undefined; cibles: Combatant[] } | undefined {
  const arme = weapon.type === 'melee' && weapon.derivedFromItem !== undefined ? c.weapons.find((w) => w.uid === weapon.derivedFromItem) : undefined;
  const vers = arme?.capabilities?.dechargeSurMaladresse;
  if (!arme || !vers || !chambrePleine(c, arme)) return undefined;
  return { arme, munition: loadedAmmo(objetDuNarratif(s.campaignNarratif, cat), c, arme, cat), cibles: vers === 'porteur' ? [c] : quiSeTientDerriere(s, c, cat) };
}

/** Quiconque se tient au contact de `c`, droit derrière lui, en combat. AA 62 l.40 */
function quiSeTientDerriere(s: Jeu, c: Combatant, cat: Catalogue): Combatant[] {
  const [cap, corps] = [capEnCombat(s, c.id), corpsDe(c)];
  if (!cap || !corps) return [];
  return (s.battle?.combatants ?? []).filter((x) => {
    const sien = corpsDe(x);
    return x.id !== c.id && sien && !isOutOfAction(x, cat) && distanceDeContact(s.scene, c, x, cat) <= reachTiles(undefined, echelleDe(s.scene))
      && estDroitDerriere(cap, directionDesCorps(s.scene, corps, sien, cat));
  });
}

/** Le coup `coup` part dans ceux qu'il touche, aux Dégâts du DR des unités du Test, comme la touche d'un allié (LDB 14 l.30) :
 *  au Corps de qui tient l'arme, sinon à la Localisation du Test. AA 62 l.11, l.40 */
function toucherDeLaDecharge(c: Combatant, coup: NonNullable<ReturnType<typeof dechargeDeLOups>>, r: OupsResolved, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>): Applique {
  const tir = coup.munition ? weaponWithAmmo(coup.arme, coup.munition, cat) : coup.arme;
  return coup.cibles.flatMap((cible) => toucherDeLOups(c, tir, cible, cible === c ? 'corps' : localisationDeLOups(r, cible, cat), degatsDeLOups(c, tir, r, cat), jetDeLOups(r), cat, perdre));
}

/** Le Test que lit une touche sans cible voulue. */
type JetDuTir = Parameters<typeof jetDuTest>[0];

/** Les Dégâts d'une touche de l'Oups `r` à l'arme `weapon` : son DR est le chiffre des unités du Test. LDB 14 l.30 */
const degatsDeLOups = (c: Combatant, weapon: Weapon, r: JetDuTir, cat: Catalogue): number =>
  effectiveWeaponDamage(armeALaBandeDuTir(weapon, null, cat), forceDuPorteur(c, cat), cat) + (jetDuTest(r) % 10);

/** La Localisation de `cible` que donne le Test de l'Oups `r`. LDB 13 l.159 */
const localisationDeLOups = (r: JetDuTir, cible: Combatant, cat: Catalogue): HitLocation => localisationTouchee(reverseRoll(jetDuTest(r)), cible, cat);

/** Le jet pour toucher d'un Oups : le Test qui l'a causé, un échec, et le numéro de sa Localisation (`JetPourToucher`).
 *  LDB 14 l.30, l.34 ; CRB 036 l.92 */
const jetDeLOups = (r: JetDuTir, numeroDeLocalisation?: number | null): JetPourToucher => ({ roll: jetDuTest(r), critical: false, numeroDeLocalisation });

/** Une touche qu'inflige l'Oups de `c` à `cible` : son coup, rattaché à la rangée, puis ce que ses Blessures font, par
 *  `perdre`. LDB 14 l.30, l.34 ; MDG 58 l.29 ; AA 79 l.38 */
function toucherDeLOups(
  c: Combatant, weapon: Weapon, cible: Combatant, lieu: HitLocation, degats: number, jet: JetPourToucher, cat: Catalogue, perdre: NonNullable<OpsCtx['onPerteHorsCoup']>,
): Applique {
  const { entree, blessures } = coupSansJet(weapon, c, cible, lieu, degats, jet, cat);
  const a: Applique = [{ ...entree, rattache: true }];
  perdre(cible, { blessures, lieu, auteur: c.id, mitigation: null, touche: { arme: weapon, degats, jet } }, a);
  return a;
}

/** Le tir de `c` au Test `jet` atteint `allie`, touche de l'Oups qui frappe un des siens, puis `suite` s'écrit. LDB 14 l.30 ; LDB 19 l.102 */
export function toucherParAccident(get: Get, set: SetFn, c: Combatant, weapon: Weapon, allie: Combatant, jet: number, suite: Applique): void {
  const { catalogue: cat } = get();
  const r: JetDuTir = { roll: jet };
  const a = toucherDeLOups(c, weapon, allie, localisationDeLOups(r, allie, cat), degatsDeLOups(c, weapon, r, cat), jetDeLOups(r), cat, crochetsDeBlessure(get, set).onPerteHorsCoup);
  journaliser(get, set, [...a, ...suite], 'information', { actorId: c.id, targetId: allie.id });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
}

/** LA PRÉVISION de la Maladresse tirée (#4574) : les faits que son application pose sans dé, l'usure de l'arme
 *  (`usureDeLOups`) puis ce que l'Oups fait au porteur et à ses exposés (`oupsSansDe`), sur une copie du porteur, de
 *  l'arme et des exposés ; aucun tant qu'un dé de sa grappe reste à jeter (`desDeLaMaladresse`). */
export function faitsPrevusDeLOups(s: Jeu, step: CascadeStep, cat: Catalogue): Applique {
  const c = step.actorId ? porteurParId(s, step.actorId) : undefined;
  const die = step.table?.result?.die;
  if (!c || die === undefined || step.casse?.reprise.mode !== 'oups') return [];
  const { weapon, maladresse } = step.casse.reprise;
  const [attendu] = desDeLaMaladresse(s, c, weapon, maladresse, new Map(step.casse.des), cat);
  if (!attendu) return [];
  const des = new Map(step.casse.des).set(attendu.cle, die);
  if (desDeLaMaladresse(s, c, weapon, maladresse, des, cat).length) return [];
  const r = garanti(oupsTire(maladresse, des, cat), c.id, 'tirage de la Maladresse');
  const copie = structuredClone({ c: aSaPiece(s, c, weapon), weapon, exposes: exposesDeLOups(s, c, weapon, r, cat), coup: dechargeDeLOups(s, c, weapon, cat) });
  const { faits } = usureDeLOups(copie.c, copie.weapon, r, new Map(), cat);
  const perdre = perteSansCritique(cat);
  return [...faits.map((f) => entreeDeFait(c, f)), ...sansReactionAuxEtats(() => [
    ...oupsSansDe(copie.c, copie.weapon, r, copie.exposes, cat, perdre), ...(copie.coup ? toucherDeLaDecharge(copie.c, copie.coup, r, cat, perdre) : []),
  ])];
}

/** La règle d'une Maladresse, cause du Mouvement ou de l'Action qu'elle fait perdre. LDB 14 l.27-28 */
export const OUPS = { kind: 'regle', id: 'maladresse-tableau-des-oups' } as const;

/** Le contexte des ops d'une Maladresse, que nul n'inflige. LDB 14 l.21-30 ; CRB 036 l.82-92 */
export const contexteDeLOups = (idNeuf: OpsCtx['idNeuf'], catalogue: Catalogue): Pick<OpsCtx, 'idNeuf' | 'auteurId' | 'source' | 'catalogue'> =>
  ({ idNeuf, auteurId: null, catalogue, source: OUPS });

export const CLE_INCIDENT_EVITE = 'incident-evite';
export const INCIDENT_EVITE_KIND = 'incidentEvite';

/** Ouvre le Test de Projectiles par lequel `c` ignore l'Incident de tir `reprise.maladresse`, quand son arme le permet
 *  (`incidentDeTirEvitable`). RENVOIE s'il se joue. VDM 21 l.96 */
function ouvrirLIncidentEvitable(get: Get, set: SetFn, c: Combatant, des: ReadonlyMap<string, number>, reprise: Extract<PendingCasseDArme['reprise'], { mode: 'oups' }>): boolean {
  const { weapon, maladresse } = reprise;
  const cat = get().catalogue;
  const evitable = qualiteACapacite(weapon, 'incidentDeTirEvitable', cat);
  const difficulty = evitable?.qualite.caps?.incidentDeTirEvitable;
  if (!evitable || !difficulty || des.has(CLE_INCIDENT_EVITE) || !(estATirer(maladresse) ? maladresse.tableau === 'incidentDeTir' : maladresse.kind === 'misfire')) return false;
  const step = monoStep({
    id: idDansLaSequence(get, INCIDENT_EVITE_KIND), kind: INCIDENT_EVITE_KIND, label: tr('fenetre.incidentEvite', { weapon: weapon.label }), actor: c,
    ligne: { test: attackTestOf(c, weapon, 'distance', { cat }) }, difficulty,
    stake: derivedStake(sourceDeLaQualite(evitable.qualite), cat),
  }, cat);
  if (!step) return false;
  pushStep(set, { ...step, casse: { des: [...des], reprise } }, revealPurpose('sequence', false));
  return true;
}

const AUCUNE_DISTANCE: DiceSpec = Object.freeze({ n: 0, sides: 1 }); // #2097

/** Ce qu'un raté propre à `weapon` fait de son projectile : une touche affaiblie de la cible du coup `coup`, ou sa chute, où il se
 *  brise ou éclate comme au but ; `intact`, l'arme lancée reste au sol. LRCC 21 l.137-139, l.167-177 */
function jouerLeRate(get: Get, set: SetFn, c: Combatant, weapon: Weapon, r: OupsResolved, { toucheAffaiblie, chute }: NonNullable<OupsResolved['rate']>, des: ReadonlyMap<string, number>, degats: number, coup: QueueDuCoup): Applique {
  const s = get();
  const { catalogue: cat } = s;
  const cible = porteurParId(s, coup.targetId);
  const vers = coup.centre ?? cible?.pos;
  if (!cible || !vers || !c.pos) return [];
  if (toucheAffaiblie !== undefined) {
    const sansExplosion: Weapon = { ...weapon, qualities: weapon.qualities.filter((q) => !qualiteACapacite({ ...weapon, qualities: [q] }, 'explosion', cat)) };
    const lieu = localisationTouchee(reverseRoll(jetDuTest(r)), cible, cat);
    return toucherDeLOups(c, sansExplosion, cible, lieu, toucheAffaiblie + (jetDuTest(r) % 10), jetDeLOups(r), cat, crochetsDeBlessure(get, set).onPerteHorsCoup);
  }
  if (!chute) return [];
  if (chute.intact) {
    if (isThrownWeapon(weapon, cat) && weapon.trappingId) lacherAuSol(get, set, garanti(itemFromTrappingById(weapon.trappingId, s.forgerUnId, objetDuNarratif(s.campaignNarratif, cat), undefined, cat), weapon.trappingId, 'arme lancée'), c.pos);
    return [];
  }
  const cote = des.get(CLE_COTE);
  const d: DispersionDifferee = {
    depuis: c.pos, vers, distance: chute.distance ?? AUCUNE_DISTANCE, unite: 'm',
    ...(cote === undefined ? {} : { direction: directionDuCote(c.pos, vers, cote <= 5 ? 'gauche' : 'droite', cat) }),
    chute: qualiteACapacite(weapon, 'explosion', cat)
      ? { genre: 'explosion', passe: coup.suite.passe, attaquantId: c.id, arme: structuredClone(weapon), degats, jet: jetDeLOups(r), issue: issuesDuCoup(c, cible, weapon, coup.res, cat).attaquant, lieu: 'corps', distanceTiles: distanceDeCombat(s.scene, c, cible, cat) } // #2097
      : { genre: 'armeLancee', attaquantId: c.id, cibleId: cible.id, arme: structuredClone(weapon) }, // #2097
  };
  if (chute.distance) ouvrirLaDispersion(set, d, cat);
  else faireTomber(get, set, d, directionDuLanceur(cat), 0);
  return [];
}

/**
 * Applique l'effet du Tableau des Oups ! au combattant `c` (mute + journalise). LDB 14 l.21-30 ; CRB 036 l.82-92.
 *
 * POINT D'APPLICATION (#1508 T3b-4) : tant qu'un dé de sa grappe reste à jeter
 * (`desDeLaMaladresse`), RIEN n'est appliqué : l'étape s'ouvre
 * avec sa charge de reprise et la fonction rend `MAIN_RENDUE`. Ses appelants CONSOMMENT ce retour.
 * `des` = les dés DÉJÀ TOMBÉS de la grappe, par clé ; `coup` = la queue du coup qui l'a déclenchée,
 * emportée par la charge pour être jouée à la reprise (le site appelant l'a rendue suspendue).
 */
export function applyOups(get: Get, set: SetFn, c: Combatant, weapon: Weapon, maladresse: Maladresse, des: Map<string, number> = new Map(), coup?: QueueDuCoup): typeof MAIN_RENDUE | { faits: FaitDObjet[] } {
  const { catalogue } = get();
  const reprise = { mode: 'oups' as const, actorId: c.id, weapon, maladresse, ...(coup ? { coup } : {}) };
  if (ouvrirLIncidentEvitable(get, set, c, des, reprise)) return MAIN_RENDUE;
  if (des.get(CLE_INCIDENT_EVITE)) return { faits: [] };
  const [reste] = desDeLaMaladresse(get(), c, weapon, maladresse, des, catalogue);
  if (reste) {
    ouvrirDeDeCasse(set, c, reste, { des: [...des], reprise }, catalogue);
    return MAIN_RENDUE;
  }
  const auPoste = aSaPiece(get(), c, weapon);
  const { surchauffe } = loadRegister(auPoste, weapon);
  const r = sansLaSurchauffe(garanti(oupsTire(maladresse, des, catalogue), c.id, 'tirage de la Maladresse'), surchauffe);
  const log: EntreeDuJournal[] = [entreeDeDonnee({ category: r.kind === 'misfire' && entreeDuCodex('issuesDIncidentDeTir', r.id, catalogue) ? 'issuesDIncidentDeTir' : 'oups', id: r.id }, { nature: 'maladresse', nom: nomDe(c), jet: r.roll, libelle: dataLabel(r.label) })];
  // UNE Sauvegarde Solide par Maladresse (`engine/oups.desDOups`, #1764) : l'issue se DÉCIDE une fois,
  // et chaque cause de cassure la LIT — Bâclé (LDB 60 l.50), Incident de tir (LDB 14 l.34), Salve.
  const coupParti = dechargeDeLOups(get(), c, weapon, catalogue);
  const { faits } = usureDeLOups(auPoste, weapon, r, des, catalogue);
  if (r.kind !== 'misfire' && estATirer(maladresse) && maladresse.tableau !== 'oups' && armeAPoudre(weapon, catalogue)) effrayerDuBruit(get, set, c, (entree) => log.push(entree)); // LDB 85 l.249
  log.push(...faits.map((f) => entreeDeFait(c, f)));
  const degats = degatsDeLOups(c, weapon, r, catalogue);
  const exposes = exposesDeLOups(get(), c, weapon, r, catalogue);
  const perdre = crochetsDeBlessure(get, set).onPerteHorsCoup;
  const salve = r.kind === 'misfire' ? salveDeLOups(get(), c, weapon, des, catalogue) : null;
  log.push(...oupsSansDe(c, weapon, r, exposes, catalogue, perdre));
  switch (r.kind) {
    case 'weaponDamageActLast':
      c.actLastNextRound = true;
      break;
    case 'actionPenalty':
      if (get().battle) c.malusDeLAction = { round: get().battle!.round + 1, bande: r.id };
      break;
    case 'loseMovement':
    case 'loseAction':
      log.push(...applyOps(c, [{ op: 'loseTurn', what: r.kind === 'loseMovement' ? 'movement' : 'action' }], contexteDeLOups(get().forgerUnId, catalogue)));
      break;
    case 'trauma': {
      if (immuniseAuxCritiques(c, catalogue)) {
        log.push(entreeDeSansObjet(nomDe(c), { motif: 'critiqueEcartee', cause: 'immunite' })); // EERC 030 l.17
        break;
      }
      const leg = lieuTire(TABLE_DE_LA_JAMBE, des.get(CLE_JAMBE), catalogue); // LDB 14 l.29
      const critiqueId = r.ops && ouvrirLeCritique(c, r.id, jeuDeCritique(false, catalogue)); // CRB 036 l.91
      if (!critiqueId) c.criticalWounds = (c.criticalWounds ?? 0) + 1; // LDB 14 l.29
      if (r.ops) log.push(...applyOps(c, r.ops, { ...contexteDeLOups(get().forgerUnId, catalogue), location: leg, des, critiqueId }), ...cloreLeCritique(c, critiqueId, catalogue));
      else log.push(...poserLesSequelles(c, [traumaAvecConvalescence(dechirureFractureFicheId('dechirure', 'mineur', leg), bonusDe(c, 'endurance', undefined, catalogue), leg, catalogue)], catalogue));
      break;
    }
    case 'hitAlly': {
      if (exposes.length) {
        const ally = exposes[(des.get(CLE_ALLIE) ?? 1) - 1];
        log.push(...toucherDeLOups(c, weapon, ally, localisationDeLOups(r, ally, catalogue), degats, jetDeLOups(r), catalogue, perdre));
      }
      break;
    }
    case 'misfire': {
      const auHasard = (lot: TouchesAuHasard, degatsDuLot: number) => {
        for (const { cle, cible, tableId } of jetsDesTouches(lot, catalogue)) {
          const numero = des.get(cle) ?? null;
          log.push(...toucherDeLOups(c, weapon, cible, lieuTire(tableId, numero ?? undefined, catalogue), degatsDuLot, jetDeLOups(r, numero), catalogue, perdre));
        }
      };
      if (exploseAuHasard(weapon, r, catalogue)) auHasard(touchesDeLExplosionDe(c, weapon, r, exposes), effectiveWeaponDamage(weapon, forceDuPorteur(c, catalogue), catalogue) + r.explosion!.dr);
      // AA 79 l.38, l.44-51
      if (salve) {
        log.push({ ...entreeDeDonnee({ category: 'artilleryMisfire', id: salve.id }, { nature: 'prose' }), rattache: true });
        if (salve.entry.localisation !== 'brasPrincipal') auHasard({ grappe: 'salve', coups: salve.hits, cibles: salve.touches }, degats);
        else for (let coup = 1; coup <= salve.hits; coup++) {
          for (const s of salve.touches) log.push(...toucherDeLOups(c, weapon, s, brasDeLaMain('main'), degats, jetDeLOups(r, null), catalogue, perdre));
        }
        log.push(...perdreLesTirs(get, set, c, weapon, salve, des, degats));
      }
      for (const { metres, auDelaDe, flow } of r.rate?.souffles ?? []) jouerSurChacun(get, set, autourDe(get(), c, metres, catalogue, auDelaDe), flow, { kind: 'objet', id: weaponIdentity(weapon) });
      if (coup && r.rate) log.push(...jouerLeRate(get, set, c, weapon, r, r.rate, des, degats, coup));
      loadRegister(auPoste, weapon, 'ecriture').surchauffe = r.rate?.surchauffe ? { ...r.rate.surchauffe, round: get().battle?.round } : r.explosion || r.rate?.detruite ? undefined : surchauffe; // LRC 073 l.49-51
      if (r.rate?.chute && isThrownWeapon(weapon, catalogue)) break;
      if ((!r.explosion && !r.rate?.detruite) || salve?.entry.strayFire) {
        const charge = chargeApresIncident(r, des);
        if (charge === 'chargee' || 'minuterie' in charge) {
          garderLeCoup(objetDuNarratif(get().campaignNarratif, catalogue), auPoste, weapon, coup?.res.munition, log, { libelle: dataLabel(weapon.label) }, catalogue); // DPG 27 l.17 ; DPG 30 l.165-167
          if (charge !== 'chargee' && auPoste.mannedPoste) auPoste.mannedPoste.minuterie = charge.minuterie;
        } else unloadWeapon(auPoste, weapon, undefined, charge.degagement); // CRB 036 l.112 ; DPG 27 l.16 ; AA 79 l.51
      } else if (r.jetDuTest !== undefined) effrayerDuBruit(get, set, c, (entree) => log.push(entree));
      break;
    }
  }
  if (coupParti) {
    log.push(...toucherDeLaDecharge(c, coupParti, r, catalogue, perdre));
    if (coupParti.munition) consumeAmmo(c, coupParti.munition, log, { libelle: dataLabel(coupParti.arme.label) }, catalogue);
    unloadWeapon(c, coupParti.arme);
    effrayerDuBruit(get, set, c, (entree) => log.push(entree));
  }
  journaliser(get, set, log, 'information', { actorId: c.id });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return { faits };
}

/** L'ARME dont CETTE grappe joue la casse, quel que soit le point d'application qui reprendra.
 *  `undefined` : la lame piégée n'est plus entre les mains de son porteur (lue par `uid`). */
export function armeDeLaCasse(get: Get, casse: PendingCasseDArme): Weapon | undefined {
  const reprise = casse.reprise;
  if (reprise.mode === 'oups') return reprise.weapon;
  const porteur = porteurParId(get(), reprise.bt.attackerId);
  return porteur?.weapons.find((w) => w.uid === reprise.bt.weaponUid);
}

/** LES DEMANDES en attente de la grappe — LECTURE UNIQUE par mode de reprise : c'est
 *  elle qui dit quelle demande CETTE étape sert (la première non servie, comme à l'ouverture). */
export function demandesDeLaCasse(get: Get, casse: PendingCasseDArme): DemandeDeCasse[] {
  const reprise = casse.reprise;
  const { catalogue } = get();
  if (reprise.mode === 'piegeALame') {
    const porteur = porteurParId(get(), reprise.bt.attackerId);
    const lame = porteur?.weapons.find((w) => w.uid === reprise.bt.weaponUid);
    return porteur && lame ? desDeBrisDeLame(porteur, lame, catalogue).filter((d) => !casse.des.some(([cle]) => cle === d.cle)) : [];
  }
  const c = porteurParId(get(), reprise.actorId);
  return c ? desDeLaMaladresse(get(), c, reprise.weapon, reprise.maladresse, new Map(casse.des), catalogue) : [];
}

/** Le coût en Avantage de la réaction `kind` que `defender` peut prendre et payer maintenant, 0 sinon. AA 86 l.77, l.79 ;
 *  CRB 021 l.592 */
function coutDeLaReactionDue(s: Jeu & Partial<CatalogueDeLaPartie>, defender: Combatant, kind: ReactionDeBouclier, parryWeapon: Weapon | undefined, defenseGagnee: boolean): number {
  const { battle } = s;
  const cat = catalogueDu(s);
  if (!battle || isOutOfAction(defender, cat) || defender.usedShieldReactionRound) return 0;
  if (!reactionsDuBouclier(cat).includes(kind) || (!defenseGagnee && reactionSurDefenseGagnee(kind, cat))) return 0;
  const cout = shieldReactionCost(defender, parryWeapon, cat);
  return spendableAdvantage(battle, defender) < cout ? 0 : cout;
}

/**
 * Réaction de Porte-bouclier en défense (AA 86 l.77, l.79 ; CRB 021 l.592). Coût et éligibilité en
 * DONNÉE (`shieldReactionCost`), réactions offertes sous le cœur (`reactionsDuBouclier`), sur une défense gagnée
 * (`reactionSurDefenseGagnee`). Débite la réserve et marque la cadence quand la réaction part (`payerLaReaction`) :
 * la poussée s'applique ici, et rend `MAIN_RENDUE` quand une étape attend ; `degats`, la frappe passe par
 * `jouerLaFrappePassive`.
 * #1595 c.6234104573 ; #1093.
 */
export function applyShieldReaction(get: Get, set: SetFn, defender: Combatant, attacker: Combatant, kind: ReactionDeBouclier, parryWeapon: Weapon | undefined, defenseGagnee: boolean): 'degats' | typeof MAIN_RENDUE | undefined {
  const { battle, catalogue: cat } = get();
  const cost = coutDeLaReactionDue(get(), defender, kind, parryWeapon, defenseGagnee);
  if (!battle || cost <= 0) return undefined;
  payerLaReaction(get, set, defender, cost);
  if (kind === 'degats') return 'degats';
  for (const d of corpsDuCouple(battle, defender)) desengagerLeCouple(battle, attacker, d); // CRB 021 l.592
  const repousse = corpsQuiRecule(battle.combatants, attacker);
  let attend = false;
  const subi = repousse ? echelleDesDeplacementsSubis(repousse, cat) : 0;
  if (subi && defender.pos && repousse?.pos && !isOutOfAction(attacker, cat)) {
    const { scene } = get();
    const r = pushAway(scene!, sensDepuis(defender.pos, repousse.pos, echelleDe(scene)), repousse.pos, Math.floor(casesDeLaPoussee(garanti(metresDeLaPoussee(defender, cat), defender.id, 'poussée au bouclier'), scene) * subi), moveEnv(scene, battle, repousse, cat), cat);
    attend = r.pushed > 0 && poserLeRecul(get, set, attacker, r).attend;
  }
  journaliser(get, set, [], 'information', { extra: [evDuGeste('detail', { id: defender.id, nom: nomDe(defender) }, { verbe: 'repousserAuBouclier', cible: { id: attacker.id, nom: nomDe(attacker) } })] });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return attend ? MAIN_RENDUE : undefined;
}
