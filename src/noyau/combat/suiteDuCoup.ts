/** Les coups qu'un coup entraîne : bordée, tourbillon, enchaînement, seconde arme, attaque gratuite. */

import type { Get, Set as SetFn } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { ChaineDeBalayage, EnchainementDuCoup, SuiteDeCoup, TirsDeBordee, ToucheDeTourbillon } from '../pendings/coup';
import { cleaveTargets, depenserLeTirDeBordee, drainerLesGratuites, maybeHeroCleave, ouvrirLeBalayageDuTour, placerSurLaCaseLiberee } from './attaque';
import { inBattleId, porteurParId } from '../monde/combatants';
import { changerDePiece } from './pieces';
import { pushDie } from '../etapesSansTest';
import { t as tr } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { DE_CENT } from '../../engine/dice';
import { tenuParUnHumain } from '../sieges';
import { revealPurpose } from '../effets/journal';
import { type AttackResult, jetDePiece } from '../../engine/modeDeCombat';
import { armeALaBandeDuTir, toucheAuJetPose } from '../../engine/toucheResolue';
import { canFireWhileEngaged, lancerDeLaSecondeMain } from '../../engine/combat';
import { porteLaParade } from '../../engine/modificateursDAttaque';
import { distanceDeCombat } from '../monde/lineOfSight';
import { porteeDeTir } from '../../engine/items/munitions';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { reglesIgnorees } from '../../engine/combatFeatures/dispatch';
import { provenanceDuCoup } from '../planDeNavire';
import {
  applyZeroWounds,
} from '../../engine/conditions';
import { isOutOfAction, estTue } from '../../engine/poseDesEtats';
import { toucheAuJet, toucheSauvee } from './hitModifiers';
import { journaliser } from '../combatLog';
import { encaisserLAire } from './focalisation';
import { checkBattleOver, cloreLaReprise } from './finDeCombat';
import { applyAttackResult } from './toucheDuCoup';
import { MAIN_RENDUE, type SignalDeSuite, jouerFlowEntier } from '../effets/marche';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { Combatant, Weapon } from '../../engine/types';
import { enSecondeMain, firedWeapon } from './arme';
import { atteintsDeLAttaque, atteintsDuCoup, breakBacleArmour, devierALaReprise, reprendreLeCritiqueSuspendu } from './critique';
import { croireLeCritique } from './deroulementDesCritiques';
import { agressionDe, enfreint, franchirLaConscience, franchirLaPorte } from '../infraction';
import { auteurDeLActe, prendreToutLeMouvement } from '../mount';
import { coupNonParti, porterLeCoup, poursuivreLaSerie } from './porterLeCoup';
import { EVT, bus } from '../bus';
import { aiDriven } from '../netOwnership';
import { regle } from '../../data/schemas/catalogue/catalogue';
import { bonusDe } from '../../engine/characteristics';
import type { QueueDuCoup } from '../pendings/suiteDuCoup';
import { degatsDeLaFrappe } from '../monde/ai/frappe';
import { contexteDesCoups } from './vueIA';
import { posteDeLaBataille } from '../monde/shipPostes';
import { distanceDeLAttaque } from './environnement';
import { garanti } from '../../lib/garanti';
import type { CoupRetenu, FreeAttackFreeze } from '../pendings/gels';
import { armeDeLAutreMain, dualStrikeTargets, pousserLaVictimeDuTir, resolveDualSecond, tirSurLEquipage } from './resolution';
import {
  applyFreeAttackEffects,
  armeDeLaFrappeAccordee,
  attaqueGratuiteOffrable,
  toucheOffreSesGratuites,
  coutDeLAttaqueGratuite,
  direLeGeste,
  lacherLaCible,
  rejoindreAuContact,
  resolveFreeAttacks,
} from './gratuites';
import { rendreLAction } from '../endTurnGuard';
import { jouerLApresCoup } from './apresLeCoup';
import { coupEnCours } from './defense';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import { aPorteeDeFrappe } from './deplacement';
import { armeDuTraitArme } from '../../engine/creatureEquip';
import { reachTiles } from '../../engine/engagement';
import { acheterUneAttaque } from './advantagePool';
import { varierLaReserve } from '../../engine/talentEffects';
import { type Applique, entreeDeFait } from '../../engine/faits';
import { marcheDe } from '../conduiteDeCoque';
import type { ApplicationDuCoup } from './coup';
import { type EntreeDuJournal, entreeDeConsequencePerdue } from '../../engine/journal';
import type { CoupALocaliser, DecisionDeCritique, PendingDeviation } from '../pendings/critique';
import { applyCritAndFinalize, apresLeCritiqueDe, solderLeCoup } from './critiquesDuCoup';
import { estUnCoupCritique } from '../../engine/critical';
import { encaisserLaToucheSansJet } from './toucheSansJet';
import { appliquerToucheDeProjectile, jouerLeRebond } from './sortSurCible';
import { resumeEnemyTurn } from './passageDuTour';
import { resolveMeleePassive } from '../../engine/attaqueSansOpposition';
import { tailleCourante } from '../../engine/size';


/**
 * Fait tomber le dé du PREMIER tir restant à la porte (étape `deDePiece`, à tous les sièges quand aucun ne tient le tireur), touché ou non (`incidentDuCoup`), puis naître son coup sur la
 * cible vivante (`toucheAuJetPose`), et l'applique par la couture du coup (MDG 73 l.73) ; les suivants voyagent dans sa suite (`enchainement: 'bordee'`), si
 * bien qu'une fenêtre ouverte par un coup (sauvegarde, Critique) les reprend à sa fermeture. Une cible
 * hors de combat ne reçoit plus rien. Toutes les pièces ont fait feu : chaque tir dépense sa munition avant le premier coup.
 * Un tir à l'Équipage frappe le marin exposé `victimeId`, que son dé désigne parmi plusieurs (`tirSurLEquipage`). MDG 68 l.20
 * Rend `true` quand un coup a suspendu.
 */
export function jouerLesTirsDeBordee(get: Get, set: SetFn, bordee: TirsDeBordee, victimeId?: string): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  const [tir, ...tirs] = bordee.tirs.map((t) => (t.depense ? t : { ...t, depense: depenserLeTirDeBordee(get, set, bordee.passe, battle, bordee.targetId, t) }));
  if (!tir) return false;
  const tireur = inBattleId(battle, tir.tireurId);
  const cible = inBattleId(battle, bordee.targetId);
  if (!tireur || !cible) return false;
  changerDePiece(get, set, bordee.passe, tireur, tir.weapon.uid);
  if (tir.de === undefined) {
    pushDie(set, {
      id: `deDePiece-${tireur.id}`, kind: 'deDePiece', label: tr('step.deDePiece', { piece: dataLabel(tir.weapon.label) }), icon: 'action/attaquer',
      spec: DE_CENT, actorId: tireur.id, ...(tenuParUnHumain(get(), tireur.id) ? {} : { groupOwner: true }), meta: { differeLaSuite: true, bordee: { ...bordee, tirs: [tir, ...tirs] } },
    }, revealPurpose('sequence', false));
    return true;
  }
  const { scene, campaignNarratif, catalogue: cat } = get();
  const chambered = tir.weapon.uid === undefined ? undefined : posteDeLaBataille(tir.weapon.uid, battle.combatants)?.poste.chambered; // DPG 24 l.19
  const weapon = armeALaBandeDuTir({ ...tir.weapon, chambered }, {
    distanceTiles: distanceDeCombat(scene, tireur, cible, cat, voileDuLieu(get(), tireur)), rangeM: porteeDeTir(objetDuNarratif(campaignNarratif, cat), tireur, tir.weapon, cat), metresPerTile: sceneMetresPerTile(scene), ignorees: reglesIgnorees(tireur, tir.weapon, cat), tireur, cible,
  }, cat);
  const res: AttackResult = toucheAuJetPose(tireur, cible, weapon, jetDePiece(tir.issue, tir.de), tir.issue.sl, { ...provenanceDuCoup(get(), tireur, cible), catalogue: cat });
  if (tir.depense?.firedAmmo) res.munition = { ...tir.depense.firedAmmo, qty: 1 };
  if (isOutOfAction(cible, cat)) {
    // LDB 47 l.28
    const { sansPrise } = toucheAuJet(get(), { attacker: tireur, target: cible, weapon, attaque: 'distance', res, differe: false }).res;
    journaliser(get, set, encaisserLAire(get, set, bordee.passe, tireur, cible, weapon, { ...res, ...(sansPrise ? { sansPrise } : {}) }, tir.depense), 'tir', { actorId: tireur.id, targetId: cible.id });
    checkBattleOver(get, set);
    return jouerLesTirsDeBordee(get, set, { ...bordee, tirs });
  }
  const equipage = tirSurLEquipage(get(), tireur, cible, weapon, res);
  const victime = equipage?.eligibles.length === 1 ? equipage.eligibles[0] : equipage?.eligibles.find((c) => c.id === victimeId);
  if (equipage && !victime) {
    pousserLaVictimeDuTir(get, set, equipage.eligibles, { bordee: { ...bordee, tirs: [tir, ...tirs] } }, equipage.coque);
    return true;
  }
  return applyAttackResult(get, set, tireur, cible, weapon, equipage && victime ? equipage.touche(victime) : res,
    { ...(victime ? { victime } : {}), suite: { passe: bordee.passe, depense: tir.depense, enchainement: { mode: 'bordee', ...bordee, tirs } } }) === MAIN_RENDUE;
}

/** La touche du tourbillon de `attacker` sur le PREMIER Engagé restant encore en action (`toucheAuJetPose`), par la couture du
 *  coup ; les suivants voyagent dans sa suite, patron `jouerLesTirsDeBordee`. L'Avantage du Test gagné est celui du premier
 *  coup. Rend `true` quand un coup a suspendu. DPG 21 l.203 */
function jouerLeTourbillon(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, weapon: Weapon, { cibles, touche }: ToucheDeTourbillon): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle || battle.over) return false;
  const [cible, ...reste] = cibles.flatMap((id) => { const c = inBattleId(battle, id); return c && !isOutOfAction(c, cat) ? [c] : []; });
  if (!cible) return false;
  const res = toucheAuJetPose(attacker, cible, weapon, touche.attackerDetail, touche.netSL, { ...provenanceDuCoup(get(), attacker, cible), catalogue: cat }, false, touche.dmgProxy, touche.location);
  return applyAttackResult(get, set, attacker, cible, weapon, res,
    { suite: { passe, deferAttackerAdvantage: true, enchainement: { mode: 'tourbillon', cibles: reste.map((c) => c.id), touche } } }) === MAIN_RENDUE;
}

/** Poursuit la chaîne de balayage. Chaque enchaînement passe par la MÊME couture d'ouverture que l'attaque
 *  principale (`maybeOpenDefense`) : le maillon SUIVANT est la suite que le coup
 *  emporte, que la fenêtre du défenseur SURFACÉ s'interpose (son étape la joue) ou non — la chaîne
 *  n'est jamais roulée en silence. La `restitution` du coup voyage dans chaque maillon. Rend `true` quand
 *  un maillon tient la main (fenêtre de défense, ou suspension de son propre coup). */
export function runCleaveChain(get: Get, set: SetFn, attacker: Combatant, chain: ChaineDeBalayage, restitution?: SuiteDeCoup['restitution']): boolean {
  let hitIds = chain.hitIds;
  for (let n = chain.n; n < chain.bcc; n++) {
    const battle = get().battle;
    if (!battle || battle.over) break;
    const next = cleaveTargets({ ...get(), battle }, attacker, hitIds)[0];
    if (!next) break;
    hitIds = [...hitIds, next.id];
    const arme = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, attacker, next, undefined, battle.combatants, undefined, undefined, get().catalogue, false, voileDuLieu(get(), attacker));
    // Un prêtre que la machine conduit n'enchaîne pas sur qui son dieu protège. LDB 40 l.25-31 ; LDB 41 l.76
    const faits = atteintsDuCoup(get, attacker, next, arme).map(agressionDe);
    const passe = enfreint(auteurDeLActe(battle, attacker, get().catalogue), faits, get().gameTime, get().catalogue) ? null : franchirLaConscience(get, set, attacker, faits, { enchaine: true });
    if (!passe) { n -= 1; continue; }
    // Le maillon SUIVANT entre AVEC le coup, par le HAUT : la MÊME valeur va à la fenêtre du défenseur
    // surfacé (qui la joue à sa fermeture) et à l'application instantanée ; la case libérée ne se lit
    // qu'APRÈS l'application (`resumeCleaveChain`).
    const suite: SuiteDeCoup = { passe, enchainement: { mode: 'chaine', hitIds, n: n + 1, bcc: chain.bcc, fm: chain.fm }, ...(restitution ? { restitution } : {}) };
    // Le maillon suivant est la SUITE de ce coup : son après-coup la joue (`resumeCleaveChain`).
    const issue = porterLeCoup(get, set, { attaquant: attacker, cible: next, arme, suite });
    if (issue !== null) return issue === MAIN_RENDUE;
  }
  set({ battle: { ...get().battle! } });
  bus.emit(EVT.SCENE_DIRTY);
  return false;
}

/** REPREND une chaîne de balayage que le coup portait dans sa suite (`enchainement: 'chaine'`), une fois
 *  l'enchaînement appliqué : recalage sur la case d'une cible tuée (LDB 14 l.9) puis suite de la chaîne. */
export function resumeCleaveChain(get: Get, set: SetFn, attacker: Combatant, defender: Combatant, chain: ChaineDeBalayage, touche: Pick<AttackResult, 'hit' | 'retenu'>, restitution?: SuiteDeCoup['restitution']): boolean {
  const killed = estTue(defender, get().catalogue, touche);
  if (killed && defender.pos) placerSurLaCaseLiberee(get, set, attacker, defender.pos);
  if (!(chain.fm ? killed : touche.hit)) { // le maillon suivant naît d'un coup qui tue (LDB 14 l.9), ou qui touche (LDB 85 l.362)
    set({ battle: { ...get().battle! } });
    bus.emit(EVT.SCENE_DIRTY);
    return false;
  }
  return runCleaveChain(get, set, attacker, chain, restitution);
}

/** Balayage AUTOMATIQUE d'un attaquant conduit par l'IA après une touche de mêlée d'un plus grand
 *  (`res.cleave`, LDB 85 l.362) : enchaîne jusqu'à BCC attaques sur des adversaires à portée non encore
 *  frappés, se déplaçant sur la case d'une cible tuée (l.10).
 *  MACHINERIE GÉOMÉTRIQUE (pas une réaction d'entité câblée par-nom) : le déclencheur `res.cleave` est
 *  dérivé GÉNÉRIQUEMENT (combat.ts : `attacker.swarm` ∨ `sizeGap ≥ 1`) et la Frappe Mortelle est une
 *  RÈGLE OPTIONNELLE (`combat-frappe-mortelle`). Le ciblage passe par `cleaveTargets`. Aucun
 *  trait/talent n'est nommé — règle universelle de l'arène pour les attaquants surdimensionnés/Nuée. */
export function autoCleave(get: Get, set: SetFn, attacker: Combatant, primaryTarget: Combatant, res: AttackResult, restitution?: SuiteDeCoup['restitution']): boolean {
  if (!aiDriven(get(), attacker)) return false;
  const sizeCleave = !!res.cleave; // Taille/Nuée : enchaîne sur une simple TOUCHE (LDB 85 l.362)
  // Frappe Mortelle (option, hors Taille) : enchaîner seulement après avoir TUÉ en un coup (LDB 14 l.9).
  const fm = !sizeCleave && !!regle('combat-frappe-mortelle', get().catalogue) && estTue(primaryTarget, get().catalogue, res);
  if ((!sizeCleave && !fm) || ouvrirLeBalayageDuTour(get, attacker)) return false;
  const bcc = bonusDe(attacker, 'capacite-de-combat', undefined, get().catalogue);
  if (bcc < 1) return false;
  // Cible primaire tuée → l'attaquant se déplace sur sa case avant d'enchaîner (l.10).
  if (estTue(primaryTarget, get().catalogue, res) && primaryTarget.pos) placerSurLaCaseLiberee(get, set, attacker, primaryTarget.pos);
  return runCleaveChain(get, set, attacker, { hitIds: [primaryTarget.id], n: 0, bcc, fm }, restitution);
}

/** La 2ᵉ frappe du Maniement de deux armes jouée par la machine (`aiDriven`), maillon de la forme
 *  de `runCleaveChain` : cible choisie parmi `cibles` (`dualStrikeTargets`), au jet imposé `jet` ; un défenseur
 *  surfacé l'oppose dans SA fenêtre au jet figé ; le reste de l'après-coup de la 1ʳᵉ frappe (`premiere`) la suit.
 *  Rend `true` quand la frappe suspend (fenêtre, ou suspension de son propre coup). LDB 10 l.763-769 */
export function frapperDeLaSecondeParLaMachine(get: Get, set: SetFn, attacker: Combatant, off: Weapon, cibles: Combatant[], jet: number, premiere: QueueDuCoup): boolean {
  const s = get();
  const ctx = contexteDesCoups(get);
  const esperance = (t: Combatant): number => degatsDeLaFrappe(ctx, attacker, t, off, off.type === 'distance' ? { dist: distanceDeLAttaque(s, attacker, t, off, get().catalogue) } : undefined, get().catalogue, true);
  const cible = cibles.reduce((m, t) => (esperance(t) > esperance(m) ? t : m));
  const offWeaponUid = garanti(off.uid, attacker.id, 'arme de la main secondaire');
  const coup: CoupRetenu = { mode: 'secondeFrappe', offWeaponUid, jet, premiere };
  const passe = franchirLaConscience(get, set, attacker, atteintsDeLAttaque(get, { attackerId: attacker.id, targetId: cible.id, location: null, result: null, weaponUid: offWeaponUid, dualSecond: true }).map(agressionDe), { reprise: coup, enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, attacker, coup, passe) === MAIN_RENDUE;
  const resolu = resolveDualSecond(get, set, attacker, cible, off, jet);
  // Le reste de l'après-coup de la 1ʳᵉ frappe (restitution, gratuites « à la touche ») suit la 2ᵉ.
  const suite: SuiteDeCoup = { passe, deferAttackerAdvantage: true, enchainement: { mode: 'apresCoup', queue: premiere }, secondeFrappe: true };
  return porterLeCoup(get, set, { attaquant: attacker, cible, arme: resolu.weapon, suite, resolu }) === MAIN_RENDUE;
}

/**
 * CE QU'ON FAIT APRÈS UN COUP APPLIQUÉ (#1508) — le temps `suite` de l'après-coup (`jouerLApresCoup`),
 * son SEUL lecteur.
 * Tout ce qu'elle joue DÉPEND de l'issue du coup : le jouer avant le dé de sauvegarde, c'est le juger
 * sur une touche dont l'effet sera peut-être ignoré (LDB 85 l.98).
 *
 * La touche est lue TELLE QU'ELLE A SURVÉCU (`hitModifiers.toucheSauvee`) : le coup a bien eu lieu
 * (LDB 13 l.123), seul son effet est ignoré.
 *
 * Les deux premières branches sont MUTUELLEMENT EXCLUSIVES par construction du site d'origine
 * (`dualMain` exige la main directrice ; `manoeuvre` exige une manœuvre) — leur ordre interne n'a donc
 * aucun effet observable ; l'enchaînement `balayage` exclut `dualMain`, jamais `manoeuvre` (LDB 14 l.9).
 * L'ENCHAÎNEMENT est une DÉCLARATION du site d'origine (`SuiteDeCoup.enchainement`) ; qui le joue, la machine ou une
 * fenêtre, se lit ICI, sur le conducteur du moment (`aiDriven`) : une fenêtre de défense a pu voir l'attaquant changer
 * de siège. Un coup qui ne déclare RIEN est un coup de la machine (`autoCleave`, gardé par `aiDriven`).
 * Un attaquant HORS DE COMBAT n'enchaîne rien : ni balayage, ni 2ᵉ frappe.
 * La RESTITUTION de l'Action (LDB 85 l.43) se joue APRÈS l'enchaînement, qui la porte dans ses maillons :
 * un maillon qui suspend l'emporte, et cette fonction rend alors `true` sans la jouer ; la chaîne d'un
 * héros (`pendingCleave`) l'emporte de même, jusqu'à sa fermeture.
 */
export function jouerLaSuiteDuCoup(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean {
  const { weapon, res, suite } = q;
  const touche = res.sauvegarde?.sauve ? toucheSauvee(res) : res;
  if (suite?.manoeuvre) applyFreeAttackEffects(get, set, attacker, target, suite.manoeuvre.id, touche);
  if (suite?.lacherLaCible) journaliser(get, set, lacherLaCible(get, set, attacker, target), 'etat', { actorId: attacker.id });
  const enAction = !isOutOfAction(attacker, get().catalogue);
  // LDB 10 l.763-769 ; patron de la chaîne de balayage sans cible restante (`maybeHeroCleave`).
  const dual = suite?.dualMain;
  const offDual = dual ? attacker.weapons.find((w) => w.uid === dual.offWeaponUid) : undefined;
  const ciblesDual = enAction && touche.hit && offDual && res.attackerDetail ? dualStrikeTargets(get, attacker, offDual) : [];
  if (dual && offDual && res.attackerDetail && ciblesDual.length) {
    // LDB 10 l.769 ; LDB 18 l.53 ; #1595 c.6229354257, c.6229550544.
    const cat = get().catalogue;
    const du = dual.jet === undefined ? lancerDeLaSecondeMain(touche, res.attackerDetail.roll, cat) : { lancer: dual.jet };
    if ('de' in du) {
      pushDie(set, {
        id: `jetDeSecondeFrappe-${attacker.id}`, kind: 'jetDeSecondeFrappe', label: tr('step.jetDeSecondeFrappe'), icon: 'action/attaquer',
        spec: { n: du.de.n, sides: du.de.sides }, actorId: attacker.id, meta: { differeLaSuite: true, secondeFrappe: { ...q, depuis: 'suite' } },
      }, revealPurpose('sequence', false));
      return true;
    }
    const jet = du.lancer;
    if (aiDriven(get(), attacker)) {
      const { dualMain: _jouee, ...reste } = suite!;
      return frapperDeLaSecondeParLaMachine(get, set, attacker, offDual, ciblesDual, jet, { attackerId: attacker.id, targetId: target.id, weapon, res, suite: reste, depuis: 'suite' });
    }
    set({ pendingDualStrike: { attackerId: attacker.id, offWeaponUid: dual.offWeaponUid, jet } });
  }
  // La chaîne d'un héros est une fenêtre (`pendingCleave`) : hors de combat, `maybeHeroCleave` la FERME.
  const declare: EnchainementDuCoup = suite?.enchainement ?? { mode: 'auto' };
  // Seul un BALAYAGE exige l'attaquant en action ; la boucle des Tirs rapides est celle des AUTRES tireurs.
  const balaie = declare.mode === 'chaine' || declare.mode === 'auto';
  const enchainement: EnchainementDuCoup = enAction || !balaie ? declare : { mode: 'aucun' };
  const restitution = suite?.restitution;
  let suspendu = false;
  let portee = false;
  switch (enchainement.mode) {
    case 'balayage':
      if (weapon.type === 'melee' && !enchainement.wasChain && aiDriven(get(), attacker)) suspendu = autoCleave(get, set, attacker, target, touche, restitution);
      else if (weapon.type === 'melee' || enchainement.wasChain) {
        portee = maybeHeroCleave(get, set, attacker, target, touche, enchainement.wasChain, restitution);
      }
      break;
    case 'chaine': suspendu = resumeCleaveChain(get, set, attacker, target, enchainement, touche, restitution); break; // la chaîne reprend où elle s'est arrêtée
    case 'bordee': // l'Action rendue APRÈS le `markActed` de l'application (MDG 72 l.32), puis le coup suivant
      { const b = get().battle; if (b) set({ battle: rendreLAction(b, enchainement.actedAvant) }); }
      suspendu = jouerLesTirsDeBordee(get, set, enchainement);
      break;
    case 'tourbillon': suspendu = jouerLeTourbillon(get, set, garanti(suite, attacker.id, 'suite du tourbillon').passe, attacker, weapon, enchainement); break; // DPG 21 l.203
    case 'auto':
      if (weapon.type === 'melee') suspendu = autoCleave(get, set, attacker, target, touche, restitution);
      break;
    case 'aucun': break; // le site d'origine a tranché : aucun balayage ne suit ce coup
    case 'defenseVisee': // LDB 14 l.114
    case 'apresCoup': suspendu = jouerLApresCoup(get, set, enchainement.queue); break; // LDB 10 l.1033 ; LDB 85 l.71
    case 'subie': suspendu = poursuivreLaSerie(get, set) === MAIN_RENDUE; break; // MDG 79 l.65, l.69
  }
  if (suspendu) return true;
  if (restitution && !portee) set({ battle: rendreLAction(get().battle!, restitution.prevActed) });
  // Gratuites `onHit` (LDB 10 l.78), sur la touche RÉELLE : après la restitution, sauf chaîne
  // ouverte (`portee`), qui la garde jusqu'à sa fermeture.
  if (!touche.hit || !toucheOffreSesGratuites(get, attacker, suite)) return false;
  resolveFreeAttacks(get, set, attacker, 'onHit', target, { weapon, attackType: weapon.type });
  return coupEnCours(get());
}

/** Résout UNE attaque gratuite de talent contre la cible `fa.targetId` (un TIERS : le chargeur pour Frappe
 *  réactive, la victime touchée pour Assaut féroce) : l'offre (`attaqueGratuiteOffrable`), l'achat
 *  (`acheterUneAttaque`), l'usage compté au Round ; puis frappe (`porterLeCoup`) à l'arme
 *  que désigne `op.weapon` (`armeDeLaFrappeAccordee`), ou sur le jet de l'auteur qui vaut jet d'attaque, sans défense (`surLeJetDeLAuteur`, HEPG 30 ; `choc`, SWC 05 l.125), Action préservée. Le plafond borne aussi la récursion (un onHit qui touche → +1 attaque, recomptée
 *  → s'arrête au niveau). Appelée par `accorderLAttaqueGratuite` quand `runCombatFlow` exécute le `effet`/`grantFreeAttack`
 *  (le Test préalable a déjà réussi en amont, c'est un nœud Flow). L'attaque accordée, la ligne du geste de `source`, l'entité
 *  qui l'accorde, s'écrit avant la frappe. */
export function applyTalentFreeAttack(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, { source, jetDeLAuteur }: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  const target = inBattleId(get().battle, fa.targetId);
  if (!target || actor.dead || (isOutOfAction(actor, get().catalogue) && !fa.auGain) || !aPorteeDeFrappe(target, op, get().catalogue) || !actor.pos || !target.pos) return undefined;
  const cat = get().catalogue;
  const autreMain = op.weapon === 'autreMain' ? armeDeLAutreMain(get, actor, target, fa.apresLeCoup?.armeUid) : undefined;
  if (op.weapon === 'autreMain' && !autreMain?.uid) return undefined;
  // LDB 85 l.213 ; CRB 115 l.328
  const duTrait = op.weapon === 'traitArme' ? armeDuTraitArme(actor, cat) : undefined;
  if (op.weapon === 'traitArme' && !duTrait?.uid) return undefined;
  if (op.versLePlusProche) rejoindreAuContact(get, set, actor, target);
  const tenue = armeDeLaFrappeAccordee(get, actor, target, op, autreMain?.uid ?? duTrait?.uid);
  if (!tenue) return undefined;
  const arme = autreMain && autreMain.uid === fa.apresLeCoup?.armeUid ? enSecondeMain(tenue) : tenue; // DPG 34 l.47
  // CRB 036 l.209 : le Pistolet de l'autre main.
  if (arme.type !== 'melee' && !(autreMain && canFireWhileEngaged(arme, cat))) return undefined;
  if (op.weapon === 'choc' && !jetDeLAuteur?.success) return undefined;
  if (op.surLeJetDeLAuteur && !jetDeLAuteur?.success) return undefined;
  if (op.surLeJetDeLAuteur && !fa.designee && distanceDeLAttaque({ ...get(), battle: garanti(get().battle, actor.id, 'combat de la frappe') }, actor, target, arme, cat) > reachTiles(arme, sceneMetresPerTile(get().scene))) return undefined;
  // CRB 086 l.246
  const sansOpposition = !!autreMain && !!fa.apresLeCoup?.touche && porteLaParade(actor, arme, cat);
  if (!attaqueGratuiteOffrable(get, actor, op, fa)) return undefined;
  const coup: CoupRetenu = { mode: 'gratuite', op, fa, ...(source ? { source } : {}), ...(jetDeLAuteur ? { jetDeLAuteur } : {}) };
  const passe = franchirLaPorte(get, set, actor, atteintsDuCoup(get, actor, target, arme).map(agressionDe), coup, fa.apresLeCoup ? { enchaine: true } : {});
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, actor, coup, passe);
  if (!acheterUneAttaque(get, set, actor, coutDeLAttaqueGratuite(op), source)) return undefined;
  if (op.coutEnMouvement) { const b = garanti(get().battle, actor.id, 'combat de la frappe'); set({ battle: { ...b, ...prendreToutLeMouvement(b, actor, echelleDe(get().scene), cat), reachable: new Map() } }); }
  const uses = actor.freeAttacksThisRound ?? {};
  actor.freeAttacksThisRound = { ...uses, [fa.key]: (uses[fa.key] ?? 0) + 1, ...(op.perChargerOncePerRound ? { [`${fa.key}:${target.id}`]: 1 } : {}) };
  if (source) direLeGeste(get, set, actor, source);
  const depense = op.coutEnChance === undefined ? null : varierLaReserve(actor, 'fortune', -op.coutEnChance, cat);
  if (depense) journaliser(get, set, [entreeDeFait(actor, depense)], 'information', { actorId: actor.id });
  const prevActed = get().battle?.acted ?? false; // gratuite : Action préservée
  // L'Action entre AVEC le coup : la MÊME suite va à la fenêtre du défenseur SURFACÉ et à l'application
  // instantanée, et la reprise rend l'Action APRÈS son `markActed`.
  const suite: SuiteDeCoup = { passe, restitution: { prevActed }, manoeuvre: { id: fa.key }, enchainement: { mode: 'balayage', wasChain: false }, ...(fa.lacherLaCible ? { lacherLaCible: true } : {}) };
  // SWC 05 l.73, l.125-132 ; EW 18 l.37-41
  if (op.weapon === 'choc' && jetDeLAuteur) {
    const eperonne = !!marcheDe(actor, cat);
    return applyAttackResult(get, set, actor, target, arme, toucheAuJetPose(actor, target, arme, { ...jetDeLAuteur, piece: true, label: arme.label, base: jetDeLAuteur.target, modifier: 0 }, jetDeLAuteur.sl,
      { ...provenanceDuCoup(get(), actor, target), catalogue: cat }, false, { sb: 0, size: eperonne ? tailleCourante(actor) : tailleCourante(target) },
      jetDeLAuteur.forcee && 'corps'), { suite: eperonne ? { ...suite, enchainement: { mode: 'aucun' }, eperonnage: true } : suite });
  }
  // HEPG 30
  if (op.surLeJetDeLAuteur && jetDeLAuteur)
    return applyAttackResult(get, set, actor, target, arme, resolveMeleePassive(actor, target, arme, jetDeLAuteur, { catalogue: cat }), { suite });
  // REND sa suspension (#1852) : l'appelant s'arrête, la frappe suivante attend la fermeture.
  return porterLeCoup(get, set, { attaquant: actor, cible: target, arme, suite, fromCharge: op.enCharge, sansOpposition }) ?? undefined;
}

/** Pont exécuteur de Flow → vraie frappe, appelé par `runCombatFlow` (`combat/triggeredTest`) sur un
 *  `effet`/`grantFreeAttack`. REND la
 *  suspension de la frappe (#1852) — le dispatcher d'ops s'arrête à la première fenêtre ouverte. */
export function accorderLAttaqueGratuite(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, ctx: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  return applyTalentFreeAttack(get, set, actor, op, fa, ctx);
}

/**
 * REPRISE d'une attaque de MÊLÉE suspendue par une fenêtre de la victime (choix de Déviation, pose du
 * dé de sévérité) : RÉ-ENTRE `applyAttackResult` avec ce que la fenêtre a tranché — le coup ENTIER,
 * après-coup compris. SOURCE UNIQUE des reprises de mêlée.
 */
export function resumeMeleeAfterSuspension(
  get: Get, set: SetFn, attackerId: string, targetId: string, weapon: Weapon, res: AttackResult,
  // Ce que la fenêtre a tranché, et ce que la fenêtre de SAUVEGARDE (#1508) suspend EN PLUS du
  // Critique : les drapeaux du coup que l'applier doit rendre à l'identique (une Empoignade reprise
  // sans son drapeau infligerait des Dégâts, LDB 14 l.157), et la chaîne de balayage parquée.
  coup: ApplicationDuCoup,
): void {
  const attacker = porteurParId(get(), attackerId);
  const target = porteurParId(get(), targetId);
  if (!attacker || !target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(weapon.label) }, 'cible')], 'information');
    return;
  }
  // RE-SUSPENDU par la fenêtre SUIVANTE (sauvegarde ratée → Critique à dévier) : la suite lui est
  // REPASSÉE, elle voyage dans SA charge, et c'est la DERNIÈRE reprise qui la joue — une fois.
  jouerFlowEntier(applyAttackResult(get, set, attacker, target, weapon, res, coup));
}

/** Résout une Déviation Critique — invoquée par l'applier de l'étape de séquence 'deviation' (la reprise
 *  de l'IA est gérée par la FERMETURE de la séquence, pas ici). « Subir » applique le Critique pré-tiré
 *  (`dev.crit`) tel quel ; « Dévier » l'ignore (−1 PA). Union discriminée :
 *  - `melee` → RÉ-ENTRE `applyAttackResult` avec la décision (son tail décision-indépendant tourne UNE fois) ;
 *  - `self` → le Critique d'une Blessure auto-contenue, révélé par la fenêtre quand le choix y était `offerte`. */
export function resolveDeviation(get: Get, set: SetFn, etapeId: string, dev: PendingDeviation, deviate: boolean, offerte = true): void {
  if (dev.mode !== 'self') {
    reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, deviation: deviate ? 'devier' : 'subir', etape: etapeId }]);
    return;
  }
  const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, etapeId);
  const target = porteurParId(get(), dev.targetId);
  const log: EntreeDuJournal[] = [];
  if (!target || target.dead) {
    solderLeCoup(get, set, avantLeCoup, log);
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: tr('step.critDevier') }, 'cible'), ...log], 'information');
    return;
  }
  const cat = get().catalogue;
  if (dev.illusion) {
    croireLeCritique(get, set, target, dev.location, dev.crit, dev.illusion, log);
    cloreLaReprise(get, set, target, log, dev.attackerId);
    return;
  }
  if (deviate) devierALaReprise(get, set, target, dev.location, log, { avantLeCoup, ctx: dev.ctx }); // LDB 63 l.30
  else {
    const auteur = dev.ctx.attackerId ? porteurParId(get(), dev.ctx.attackerId) : undefined;
    const issue = applyCritAndFinalize(get, set, target, dev.location, dev.overkill, dev.origine, log, dev.ctx, auteur, avantLeCoup, dev.crit, offerte); // Subir
    apresLeCritiqueDe({ get, set, auteur, cible: target, lieu: dev.location, log, ctx: dev.ctx, avantLeCoup })(issue, dev.origine); // #316
  }
  if (estUnCoupCritique(dev.origine)) breakBacleArmour(target, dev.location, log, cat); // LDB 60 l.50
  const consequences: Applique = [];
  if (target.wounds.current <= 0 && !target.dead) applyZeroWounds(target, dev.ctx.attackerId ?? null, consequences, cat, dev.ctx.source); // LDB 18 l.15
  log.push(...consequences);
  solderLeCoup(get, set, avantLeCoup, log);
  cloreLaReprise(get, set, target, log, dev.attackerId);
}

/** REPRISE du coup qu'une fenêtre de Blessure critique ou le tirage de sa Localisation a suspendu, `critiques` tranchées : un coup d'arme
 *  ré-entre `applyAttackResult` (après-coup compris) ; `critiques` absentes, une touche de Projectile passe encore ses sauvegardes ; une touche sans jet propre ré-entre son seul pipeline
 *  (MDG 68 l.20) ; une touche de Projectile ré-entre son application, puis joue le rebond d'« Attaques en chaîne » (`LDB 47 l.338`) qu'elle déclarait, sur les PB frais. */
export function reprendreLeCoup(get: Get, set: SetFn, dev: CoupALocaliser, critiques: readonly DecisionDeCritique[] | undefined): void {
  if (dev.mode === 'melee') {
    resumeMeleeAfterSuspension(get, set, dev.attackerId, dev.targetId, dev.weapon, dev.res, { critiques, suite: dev.suite });
    return;
  }
  if (dev.mode === 'sansJet') {
    const cible = garanti(porteurParId(get(), dev.targetId), dev.targetId, 'cible d’une touche sans jet propre');
    const lignes = encaisserLaToucheSansJet(get, set, dev.sansJet, critiques, cible);
    if (lignes) cloreLaReprise(get, set, cible, lignes, dev.attackerId);
    return;
  }
  const appliquee = appliquerToucheDeProjectile(get, set, { ...dev.touche, critiques });
  const target = porteurParId(get(), dev.targetId);
  if (!target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: dev.touche.spell.id } }, 'cible')], 'information');
    return;
  }
  const log = appliquee.issue === 'appliquee' ? [...appliquee.lignes, ...jouerLeRebond(get, set, dev.touche, appliquee.blessures)] : appliquee.lignes;
  cloreLaReprise(get, set, target, log, dev.attackerId);
}

/** Reprend le tour de la créature après la fermeture d'une cascade de DÉFENSE à sa manœuvre de zone
 *  (Souffle/Regard/…). Miroir du dénouement d'une séquence de combat (`dispatchCascadeDone`) : les héros ont défendu (influençable), on
 *  vérifie la fin de combat, puis on enchaîne les attaques gratuites RESTANTES (file persistée) — qui peuvent
 *  ROUVRIR une cascade (souffle → vomi → …) — sinon on avance. */
export function resumeManeuverDefense(get: Get, set: SetFn, resume: { attackerId: string }): void {
  checkBattleOver(get, set);
  const battle = get().battle;
  if (!battle || battle.over) return;
  const attacker = inBattleId(battle, resume.attackerId);
  if (attacker && !isOutOfAction(attacker, get().catalogue)) {
    // Manœuvre-ACTION (Regard/Étreinte) → libres d'Arme (Frénésie) après l'Action, puis la file de
    // créature : UN appel qui s'arrête à la première fenêtre ouverte (#1852).
    if (drainerLesGratuites(get, attacker)) return;
  }
  resumeEnemyTurn(get, set); // → advanceTurn
}
