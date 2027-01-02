import { echelleDesDeplacementsSubis } from '../../engine/trauma';
import { voileDuLieu } from '../meteoDuLieu';
import { traitsPortes } from '../../engine/talentsPossedes';
import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import { armeDuTraitArme } from '../../engine/creatureEquip';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { FreeAttackFreeze } from '../pendings/gels';
import type { DepenseDuTir, SuiteDeCoup } from '../pendings/coup';
import type { FileDeFrappes } from '../pendings/fuite';
import { actionGate } from '../actionRegistry';
import type { Combatant, Weapon, EffectSource, ActiveEffect } from '../../engine/types';
import { ev, evDuGeste, journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { armeDeMainPrincipale } from '../../engine/combat';
import { toucheNonIgnoree } from '../../engine/toucheResolue';
import { combatCharKey } from '../../engine/modeDeCombat';
import type { AttackResult } from '../../engine/modeDeCombat';
import { reachTiles, setEngaged } from '../../engine/engagement';
import { empoigner } from '../../engine/grapple';
import { regleDElanJoue } from '../../engine/elan';
import { groupAdvantage } from '../../engine/advantagePool';
import { campGain, attaquePayable, direAuJournal } from './advantagePool';
import { sizeGap, tailleCourante } from '../../engine/size';
import { refusDAttaquer, refusSansMouvementIntact } from '../refusDuTour';
import { adversaireDeReference, peutFuir } from './desengagement';
import { adversairesEngages } from './surnombre';
import { jeterLeChargeur } from './chargeur';
import { distanceDeContact, auContact } from '../monde/footprint';
import { estUnObjetMagique, magazineSize, resolveQualities } from '../../engine/qualities/dispatch';
import { loadRegister } from '../../engine/weaponLoad';
import { applyTriggeredEffects, maneuverEffects } from '../declenchement';
import { freeAttackSourcesOf, ciblesDeLEffet, figerLEvenement, flowOffert } from '../triggeredEffects';
import type { TriggerCtx } from '../triggeredEffects';
import { agressionDe, enfreint, refuseParSonDieu } from '../infraction';
import { fuitSansBrise, secondeArmeSansMomentum } from '../../engine/combatFeatures/dispatch';
import { composantLie } from '../../engine/canauxDeMagie';
import { flowHasFreeAttack } from '../../engine/marcheDuFlux';
import { avantageDeCharge } from '../../engine/traits/dispatch';
import { flowPorteUneOp } from '../../engine/flowCore';
import type { DeclencheurDAttaqueGratuite, TriggeredEffect } from '../../engine/flowCore';
import { ouiOuNon } from '../noeudDeChoix';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { domaineDuLancement } from '../../engine/grimoire';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isInanimate } from '../../engine/structures';
import { inBattleId, tientLeTour } from '../monde/combatants';
import type { Possession } from '../../engine/possession';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { campOf } from '../../engine/relations';
import { loadedAmmo, spendChamberedRound } from '../../engine/items/munitions';
import { consumeAmmo, retirerLesUnites } from '../../engine/items/inventaire';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { gabaritDObjet } from '../../engine/items/gabarit';
import { profilDArmeDuGabarit } from '../../engine/items/lots';
import { lacherLeBouclierDuBinome } from '../objetsAuSol';
import { isOutOfAction, retirerLEtat } from '../../engine/poseDesEtats';
import { peutPrendrePourCible, isActionLocked, removeActiveEffects } from '../../engine/conditions';
import { stacks } from '../../engine/pionsDEtat';
import { attaquesNaturelles, attaqueNaturelle, chargeOuvre } from '../../engine/creatureAttacks';
import type { AttackKind } from '../../engine/creatureAttacks';
import { peutDepenserLaChance } from '../../engine/fortune';
import { effectiveWeapon, armeSousLaConsequence, supplementDeLaFrappe } from '../../engine/weaponDamage';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { cotisationDuPrix, porteursDeLaCotisation } from '../bourseFlow';
import type { Scene } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { placerLeCouple } from '../monde/spawn';
import { corpsQuiRecule, mountOf, montureNonDressee, ciblesDirigees, pickAttackWeaponList } from '../mount';
import type { VoileDeVue } from '../monde/lineOfSight';
import { posteDeLaBataille, revelerLaPiece, dechargerApresUsage } from '../monde/shipPostes';
import { tirerALaVapeur } from '../airVoyageFlow';
import { armeDeChoc } from '../conduiteDeCoque';
import { regimeDeLImparfaite } from '../../engine/contrecoup';
import type { ContrecoupEnJeu } from '../../engine/contrecoup';
import { reachable } from '../monde/path';
import { distanceEntre } from '../../engine/grid';
import { expectedDamage } from '../monde/aiSpellValue';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { courirDansLeNoir } from '../tenebres';
import { moveEnv } from '../monde/combatGeometry';
import { combatAdvanceBlocked } from '../combatGate';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { drainPendingLog } from '../effets/journal';
import { comptePorteursDeSuite, confierLaSuite, jouerLesClotures } from '../effets/suites';
import { payerDeLaReserve } from '../effets/ops';
import { aiDriven } from '../netOwnership';
import { tenuParUnHumain } from '../sieges';
import { runCombatFlow } from './triggeredTest';
import { freeAttackTargetOk, gratuitesRestantes, refusDeLaManoeuvre, MELEE_MANEUVER_KINDS } from '../effetsDeManoeuvre';
import { ciblesDeManoeuvre, refusDeCibleDeManoeuvre } from '../combatManeuvers';
import type { AttackOption } from '../effetsDeManoeuvre';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { surfaceDuChoix } from '../surfaceDesJets';
import { pushChoice } from '../rollSeam';
import { atoutPayeDuCoup } from '../../engine/atoutsOptionnels';
import { entreeDeGeste } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { armeDeLAutreMain } from './resolution';
import { coupEnCours } from './defense';
import {
  opDeLaFrappe,
  aPorteeDeFrappe,
  gelDeLaFrappe,
  CORPS_A_FRAPPER_KIND,
  RENONCER_A_LA_FRAPPE,
  porterLaFrappe,
  fuitSansRiposte,
  creneauDeFuite,
  bestAdjacentReachable,
} from './deplacement';
import { distanceDeLAttaque } from './environnement';
import { activeCombatant, refusDuDetourne, weaponContextOf, firedWeapon } from './arme';
import { aUneActionADonner } from './etapes';
import { jouerSousLePiloteIA, frappePiloteeEnAttente, scellerLeDeplacement } from './tourPilote';
import type { ManeuverDef, SpellData } from './arme';
import { poserLeRecul, ouvrirLaRecuperationDeMunition } from './coup';
import { battleAreaTargets } from './critique';
import { COND } from '../../engine/etatsNommes';
import { pullToward } from '../monde/projection';

/** L'attaque de l'autre main qui suit le coup de `attacker` à l'arme `arme` contre `cible`, au cœur qui la joue : un
 *  choix dont le oui accorde `grantFreeAttack { weapon: 'autreMain' }` au prix du Momentum (rien pour un porteur
 *  `secondeArmeSansMomentum`), par le chemin de l'attaque gratuite (`creneauDeFuite`). Offerte quand l'arme du coup est
 *  de la paire (`armeDeLAutreMain`) et que l'achat est payable ; le joueur choisit, l'IA frappe. Rend `true` quand une
 *  fenêtre de défense tient la main. CRB 036 l.214 ; CRB 037 l.21 ; CRB 021 l.232 */
export function offrirLaSecondeArme(get: Get, set: SetFn, attacker: Combatant, cible: Combatant, arme: Weapon, touche: boolean): boolean {
  const cat = get().catalogue;
  if (!arme.uid || !armeDeLAutreMain(get, attacker, cible, arme.uid)) return false;
  const fa: FreeAttackFreeze = { targetId: cible.id, cap: (attacker.freeAttacksThisRound?.['secondeArme'] ?? 0) + 1, key: 'secondeArme', apresLeCoup: { armeUid: arme.uid, touche } };
  const creneau: Flow = {
    kind: 'choix', invite: tr('cs.secondeArme'), icon: 'action/attaque-gratuite',
    options: ouiOuNon({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'autreMain', when: 'immediate', coutEnAvantage: secondeArmeSansMomentum(attacker, cat) ? 0 : 1 }] } }),
  };
  if (!flowOffreUneAttaqueGratuite(get, attacker, creneau, fa)) return false;
  runCombatFlow({ get, set, target: attacker, caster: attacker, label: tr('cs.secondeArme'), freeAttack: fa }, creneau);
  return coupEnCours(get());
}

/** Les corps de `f` que `frappeur` atteint de l'arme que lui donne sa frappe (`armeDeLaFrappeAccordee`), le plus grand coup
 *  espéré d'abord. #7491 */
function corpsAPortee(get: Get, frappeur: Combatant, f: FileDeFrappes['frappes'][number], corps: readonly Combatant[]): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  const op = opDeLaFrappe(f.flow);
  if (!battle || !op) return [];
  return corps.flatMap((c) => {
    const arme = armeDeLaFrappeAccordee(get, frappeur, c, op);
    if (arme?.type !== 'melee' || distanceDeLAttaque(get(), frappeur, c, arme, cat) > reachTiles(arme, sceneMetresPerTile(scene))) return [];
    const attendu = expectedDamage(frappeur, c, arme, { kind: 'melee' }, cat);
    return [{ c, attendu: Number.isFinite(attendu) ? attendu : 0 }];
  }).sort((x, y) => y.attendu - x.attendu).map(({ c }) => c);
}

/**
 * UNE FILE DE FRAPPES ACCORDÉES (`FileDeFrappes`), chacune une attaque par le chemin canonique (`porterLaFrappe`), puis sa
 * suite. Le siège du frappeur choisit entre plusieurs corps, ou de garder son Action (`corpsAFrapper`) ; l'automate prend le
 * plus grand coup espéré. Qui n'a plus d'Action à donner n'a pas la frappe qui la prend. Une frappe qui tient la main (choix du
 * joueur, fenêtre de défense, Critique) confie le reste, repris à sa fermeture. CRB 035 l.57 ; SWC 05 l.141 ; #7491
 */
export function poursuivreLesFrappes(get: Get, set: SetFn, file: FileDeFrappes): void {
  const confier = (frappes: FileDeFrappes['frappes']): void => {
    if (frappes.length || file.fin.length) confierLaSuite(set, [{ verbe: 'poursuivreLesFrappes', file: { frappes, fin: file.fin } }]);
  };
  if (coupEnCours(get())) { confier(file.frappes); return; }
  for (let i = 0; i < file.frappes.length; i++) {
    const f = file.frappes[i];
    const { battle, catalogue: cat } = get();
    if (!battle || battle.over) return;
    const enJeu = f.cibles.flatMap((id) => { const c = inBattleId(battle, id); return c && aPorteeDeFrappe(c, opDeLaFrappe(f.flow), cat) ? [c] : []; });
    if (!enJeu.length) { if (f.arretSansCible) return; continue; }
    const frappeur = inBattleId(battle, f.frappeurId);
    if (!frappeur || isOutOfAction(frappeur, cat)) continue;
    if (f.prendLAction && ((battle.acted && activeCombatant(battle)?.id === frappeur.id) || !aUneActionADonner(battle, frappeur))) continue;
    const atteints = (f.cibles.length > 1 ? corpsAPortee(get, frappeur, f, enJeu) : enJeu)
      .filter((c) => flowOffreUneAttaqueGratuite(get, frappeur, f.flow, gelDeLaFrappe(frappeur, f, c.id)));
    if (!atteints.length) continue;
    // LDB 40 l.25-31
    const corps = tenuParUnHumain(get(), frappeur.id) ? atteints : atteints.filter((c) => !enfreint(frappeur, [agressionDe(c)], get().gameTime, cat));
    if (!corps.length) {
      if (flowOffreUneAttaqueGratuite(get, frappeur, f.flow, gelDeLaFrappe(frappeur, f, atteints[0].id))) refuseParSonDieu(get, set, frappeur, [agressionDe(atteints[0])]);
      continue;
    }
    const avant = comptePorteursDeSuite(get());
    if ((corps.length > 1 || f.prendLAction) && surfaceDuChoix(get, frappeur.id)) {
      pushChoice(set, (index) => ({
        id: `${CORPS_A_FRAPPER_KIND}-${frappeur.id}-${index}`, kind: CORPS_A_FRAPPER_KIND, actorId: frappeur.id, icon: 'action/attaque-gratuite',
        label: dataLabel(f.label), options: [...corps.map((c) => ({ key: c.id, label: nomDe(c) })), ...(f.prendLAction ? [{ key: RENONCER_A_LA_FRAPPE, label: tr('opt.garderSonAction') }] : [])],
        defaultChoice: corps[0].id, meta: { frappe: f, differeLaSuite: true },
      }));
    } else porterLaFrappe(get, set, frappeur, f, corps[0].id);
    if (coupEnCours(get()) || comptePorteursDeSuite(get()) > avant) { confier(file.frappes.slice(i + 1)); return; }
  }
  jouerLesClotures(get, set, file.fin);
}

/** Joue l'attaque gratuite du début du Round (`onRoundStart`) de chaque combattant debout qu'un effet en dote, hors de l'ordre du
 *  Tour : ses cibles sont les adversaires que son arme atteint. AA 40 l.63 */
export function jouerLesAttaquesDuDebutDeRound(get: Get, set: SetFn): void {
  const { battle, campaignNarratif, catalogue: cat } = get();
  const debout = (battle?.combatants ?? []).filter((c) => !isOutOfAction(c, cat));
  const frappes = debout.flatMap((c) => freeAttackSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).flatMap((src) => src.effects.flatMap((eff): FileDeFrappes['frappes'] => {
    if (eff.trigger !== 'onRoundStart' || !flowHasFreeAttack(eff.flow)) return [];
    const frappe = { frappeurId: c.id, cle: src.key, label: src.label, flow: eff.flow, ...(eff.source ? { source: eff.source } : {}) };
    const cibles = corpsAPortee(get, c, { ...frappe, cibles: [] }, debout.filter((x) => campOf(x) !== campOf(c) && !isInanimate(x)));
    return cibles.length ? [{ ...frappe, cibles: cibles.map((x) => x.id) }] : [];
  })));
  if (frappes.length) poursuivreLesFrappes(get, set, { frappes, fin: [] });
}

/** La règle que nomment la Fuite et l'élan qu'elle donne. */
const FUITE: EffectSource = { kind: 'regle', id: 'fuite' };

/**
 * LA FUITE de `mover` devant `foe`, choisie au Désengagement (`rompreLeContact.ts`) ou imposée
 * (`fuiteDeLaMontureNonDressee`) : le bouclier du binôme lâché sous un État qui force la fuite, l'élan des adversaires
 * Engagés (`adversairesEngages`), sauf d'un fuyard qui part sans riposte (`fuitSansRiposte`), puis, sous `fuiteDuCRB`, la poursuite : chaque adversaire Engagé
 * qui a le Momentum joue son créneau (`creneauDeFuite`), le joueur choisit pour le sien, l'IA frappe, puis le fuyard gagne
 * ses États Brisés et part (`completeFlee`) ; le fuyard tombé, tout s'arrête. Rend
 * `false` hors de la Fuite du CRB. LDB 15 l.63 ; CRB 035 l.57 ; ZI 44 l.53 ; AA 40 l.45
 */
export function fuirDevant(get: Get, set: SetFn, mover: Combatant, foe: Combatant): boolean {
  const cat = get().catalogue;
  if (isActionLocked(mover, cat)) lacherLeBouclierDuBinome(get, set, mover);
  const engages = adversairesEngages({ active: mover, battle: get().battle! }, cat);
  const riposte = !fuitSansRiposte(mover, cat);
  if (riposte) {
    direAuJournal(get, set, foe, campGain(get, foe, 1, 'fuiteAdverse'), FUITE);
    for (const f of engages) direAuJournal(get, set, f, campGain(get, f, 1, 'fuiteAdversesEngages'), FUITE);
  }
  if (!regleDElanJoue('fuiteDuCRB', cat)) return false;
  journaliser(get, set, [], 'fuite', { extra: [evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'joue', entite: FUITE })] });
  poursuivreLesFrappes(get, set, {
    frappes: (riposte ? engages : []).map((f) => ({ frappeurId: f.id, cibles: [mover.id], cle: 'fuite', label: tr('cs.fuiteCreneau'), flow: creneauDeFuite(), arretSansCible: true })),
    fin: [{ verbe: 'completerLaFuite', moverId: mover.id, foeId: foe.id, brises: fuitSansBrise(mover, cat) ? 0 : engages.length }],
  });
  return true;
}

/**
 * La monture chevauchée non dressée (`montureNonDressee`) dont le couple est Engagé fuit à l'ouverture de son tour, sous
 * la règle `monture-non-dressee-fuit` : la Fuite (`fuirDevant`) sans le menu du Désengagement ni le départ libre, gardée
 * par `peutFuir`. CRB 032 l.55 ; CRB 035 l.55-57 ; CRB 042 l.67 ; #6793
 */
export function fuiteDeLaMontureNonDressee(get: Get, set: SetFn, monture: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !monture.riderId || isOutOfAction(monture, cat) || !regleActive('monture-non-dressee-fuit', cat) || !montureNonDressee(monture, cat)) return;
  const ctx = { active: monture, battle, scene };
  const foe = adversaireDeReference(ctx, cat);
  if (foe && peutFuir(ctx, get().catalogue)) fuirDevant(get, set, monture, foe);
}

/** Le cavalier piloté `actor` fait attaquer sa monture sans y mettre son Action, au geste du joueur. Rend vrai si une fenêtre tient la
 *  main. AA 67 l.15 ; LDB 40 l.25-31 */
export function faireAttaquerLaMonture(get: Get, actor: Combatant): boolean {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over || !actor.mountId || !aiDriven(get(), actor)) return false;
  if (!actionGate('diriger-la-monture-gratuite', { active: actor, battle, scene, netMode: get().net.mode, gameTime: get().gameTime, catalogue }).ok) return false;
  const cible = ciblesDirigees(scene, battle, actor, catalogue).find((c) => !enfreint(actor, [agressionDe(c)], get().gameTime, catalogue));
  if (!cible) return false;
  jouerSousLePiloteIA(get, actor, (a) => a.dirigerLaMonture(cible.id));
  return !get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, actor.id));
}

// ── Attaques GRATUITES accordées par un TALENT déclenché (Assaut féroce `onHit`, Frappe réactive
//    `onCharged`) : op `grantFreeAttack{when:'immediate'}` portée en DONNÉE par le talent. Résolution
//    INSTANTANÉE (motif aiAvailableFreeAttack — pas de modale), arme désignée par `op.weapon`, Action PRÉSERVÉE. La frappe est
//    OUVERTE par `accorderLAttaqueGratuite` que `runCombatFlow` appelle sur le `effet`/`grantFreeAttack` — un
//    éventuel jet préalable (Frappe réactive : Test d'Initiative LDB 10 l.494-498) est un nœud Flow
//    `test` EN AMONT (cadence-aware : héros manuel = jet influençable ; ennemi/auto = inline). ──

/** `actor` peut-il se voir offrir l'attaque gratuite `op` contre `fa.targetId` : plafond /Round (`fa.cap` = niveau, via
 *  `freeAttacksThisRound[fa.key]`), 1× par chargeur, l'attaque que rien n'interdit (`refusDAttaquer`, `armeDeLAutreMain`), sur qui il n'est pas détourné (`refusDuDetourne`), et payable à son prix (`attaquePayable`).
 *  Prédicat unique de l'offre (`resolveFreeAttacks`, la Fuite) et de la frappe (`applyTalentFreeAttack`).
 *  CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.498 ; CRB 037 l.21 ; CRB 036 l.209 ; DPG 21 l.99 */
export function attaqueGratuiteOffrable(get: Get, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze): boolean {
  const uses = actor.freeAttacksThisRound ?? {};
  if (!fa.auGain && (uses[fa.key] ?? 0) >= (op.uneFoisParRound ? 1 : fa.cap)) return false;
  if (op.coutEnMouvement && !mouvementAPayer(get, actor)) return false;
  const cible = inBattleId(get().battle, fa.targetId);
  if (cible && refusDuDetourne(get, actor, cible)) return false;
  if (op.coutEnChance !== undefined && !peutDepenserLaChance(actor, op.coutEnChance, get().catalogue)) return false;
  if (op.perChargerOncePerRound && (uses[`${fa.key}:${fa.targetId}`] ?? 0) >= 1) return false;
  if (op.weapon === 'autreMain' ? cible && !armeDeLAutreMain(get, actor, cible, fa.apresLeCoup?.armeUid) : refusDAttaquer(actor, 'melee', get().catalogue)) return false;
  return attaquePayable(get().battle, actor, coutDeLAttaqueGratuite(op), get().catalogue);
}

/** Le prix en Avantage de l'attaque gratuite `op`. AA 84 l.29-37 ; CRB 037 l.21 */
export const coutDeLAttaqueGratuite = (op: Extract<GameOp, { op: 'grantFreeAttack' }>): number => op.coutEnAvantage ?? 0;

/** `actor` a-t-il, à son tour, un Mouvement entier à donner ? LDB 10 l.78 ; #2592 */
function mouvementAPayer(get: Get, actor: Combatant): boolean {
  const { battle, scene, catalogue } = get();
  return tientLeTour(battle, actor.id) && !refusSansMouvementIntact(scene, battle!, actor, catalogue);
}

/** La touche de `actor`, dont le coup porte `suite`, offre-t-elle ses gratuites `onHit` : celle d'un coup principal, et toute touche à son
 *  tour. LDB 10 l.78 ; #2592 */
export const toucheOffreSesGratuites = (get: Get, actor: Combatant, suite: SuiteDeCoup | undefined): boolean =>
  !!suite?.gratuitesALaTouche || tientLeTour(get().battle, actor.id);

/** Le Flow `flow` offre-t-il à `actor` une attaque gratuite qu'il peut prendre (`attaqueGratuiteOffrable`) ? */
export const flowOffreUneAttaqueGratuite = (get: Get, actor: Combatant, flow: Flow, fa: FreeAttackFreeze): boolean =>
  flowPorteUneOp(flow, (o) => o.op === 'grantFreeAttack' && attaqueGratuiteOffrable(get, actor, o, fa));

/** L'arme employée par `actor` contre `target` dans l'attaque gratuite `op`, sous son contexte (`weaponContextOf`) : celle que
 *  `op.weapon` désigne, `uid` d'abord, ou celle du catalogue qu'il nomme, tenue ou non ; la frappe `enCharge` la porte
 *  comme en Charge, son supplément s'y ajoute (`supplementDeLaFrappe`) ; `choc`, celle du véhicule `actor` (`armeDeChoc`) ; la frappe `nue` se teste sur
 *  la Caractéristique seule. LDB 10 l.498 ; SWC 05 ; TOS 28 l.73 ; TOS 29 ; HEPG 30 */
export function armeDeLaFrappeAccordee(get: Get, actor: Combatant, target: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, uid?: string): Weapon | undefined {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  if (op.weapon === 'choc') return armeDeChoc(get(), actor, target, cat);
  const resolveTrapping = objetDuNarratif(campaignNarratif, cat);
  const duCatalogue = typeof op.weapon === 'object' ? gabaritDObjet(op.weapon.objet.id, resolveTrapping, contexteDeNaissanceDObjet(actor, cat), cat) : undefined;
  if (duCatalogue === null) return undefined;
  const choisie = duCatalogue ? profilDArmeDuGabarit(duCatalogue, cat)
    : op.weapon === 'mainHand' ? armeDeMainPrincipale(actor, cat)
      : op.enCharge ? pickAttackWeaponList(scene, battle?.combatants, actor, target, uid, cat) : null;
  const sousSonContexte = choisie && { ...choisie, ...(op.enCharge ? { enCharge: true as const } : {}) };
  const arme = sousSonContexte ? effectiveWeapon(sousSonContexte, weaponContextOf(actor, sousSonContexte, target, undefined, cat), cat)
    : firedWeapon(resolveTrapping, scene, actor, target, uid, battle?.combatants, undefined, undefined, cat, false, voileDuLieu(get(), actor));
  const servie = armeSousLaConsequence(arme, supplementDeLaFrappe(op, actor, cat));
  return { ...servie, horsDeLAction: 'attaqueSupplementaire', ...(op.nue ? { resolveChar: servie.resolveChar ?? combatCharKey(servie.type === 'melee' ? 'melee' : 'distance') } : {}) };
}

/** Pose `mover` à la case la moins chère d'où il est au contact de `target`, sans borne de Mouvement ; déjà au contact, ou sans
 *  chemin, il ne bouge pas. TOS 21 l.25 */
export function rejoindreAuContact(get: Get, set: SetFn, mover: Combatant, target: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !mover.pos || auContact(scene, mover, target, cat)) return;
  const geom = mountOf(battle, mover) ?? mover;
  const dest = bestAdjacentReachable(reachable(scene, mover.pos, scene.dimensions.w * scene.dimensions.h, moveEnv(scene, battle, geom, cat), cat), scene, geom, target, cat);
  if (!dest) return;
  placerLeCouple(battle, scene, mover, dest, cat);
  set({ battle: { ...battle } });
  bus.emit(EVT.SCENE_DIRTY);
}

/** Écrit au journal de combat, après les lignes en file, le geste de l'entité `entite` que joue `acteur` : sa ligne précède
 *  ce que le geste fait. */
export function direLeGeste(get: Get, set: SetFn, acteur: Combatant, entite: EffectSource): void {
  const enFile = drainPendingLog(get, set);
  garanti(get().battle, acteur.id, 'combat du geste');
  journaliser(get, set, [], 'information', { extra: [...enFile, evDuGeste('information', { id: acteur.id, nom: nomDe(acteur) }, { verbe: 'joue', entite })] });
}

/** Le combattant `actor` porte-t-il une source de gratuites `onHit` ? LDB 10 l.78 */
export const porteUneGratuiteDeTouche = (get: Get, actor: Combatant): boolean => freeAttackSourcesOf(actor, objetDuNarratif(get().campaignNarratif, get().catalogue), undefined, get().catalogue)
  .some((src) => src.effects.some((eff) => eff.trigger === 'onHit' && flowHasFreeAttack(eff.flow)));

/** Les attaques gratuites que `trigger` offre à `actor` contre `victim`, une à une : chacune se lit sur l'état que la précédente a
 *  laissé, et la file s'arrête au premier coup ouvert (#1858). L'IA n'en a aucune contre qui le dieu d'`actor` protège (`enfreint`).
 *  LDB 10 l.498 ; LDB 40 l.25-31 */
function* attaquesGratuitesOffertes(
  get: Get, actor: Combatant, trigger: DeclencheurDAttaqueGratuite, victim: Combatant | undefined,
  ctx: Pick<TriggerCtx, 'weapon' | 'attackType' | 'conditionName' | 'origine'> = {},
): Generator<{ src: ReturnType<typeof freeAttackSourcesOf>[number]; eff: TriggeredEffect; fa: FreeAttackFreeze; cible: Combatant }, void> {
  if (!victim || (aiDriven(get(), actor) && enfreint(actor, [agressionDe(victim)], get().gameTime, get().catalogue))) return;
  for (const src of freeAttackSourcesOf(actor, objetDuNarratif(get().campaignNarratif, get().catalogue), ctx.weapon, get().catalogue)) {
    for (const declare of src.effects) {
      if (declare.trigger !== trigger || !flowHasFreeAttack(declare.flow)) continue;
      const eff = figerLEvenement(get(), actor, declare);
      if (!eff) continue;
      const fa: FreeAttackFreeze = {
        targetId: victim.id, cap: src.cap, key: src.key, ...(trigger === 'onGainCondition' ? { auGain: true } : {}),
        ...(trigger === 'onHit' ? { apresLeCoup: { armeUid: ctx.weapon?.uid, touche: true } } : {}),
      };
      const ciblage = ciblesDeLEffet(get, actor, eff, trigger, { ...ctx, victim });
      if ('demande' in ciblage) throw new Error(`Attaque gratuite de ${actor.id} : un ciblage à dé, que la grammaire lui refuse (\`triggeredEffectSchema\`).`);
      for (const cible of ciblage.cibles) {
        if (coupEnCours(get())) return;
        if (flowOffreUneAttaqueGratuite(get, actor, eff.flow, fa)) yield { src, eff, fa, cible };
      }
    }
  }
}

/** SEUL émetteur des Flows qui accordent une attaque gratuite (`flowHasFreeAttack`) de `actor` pour
 *  `trigger` (contre `victim`, le tiers threadé dans `ctx.freeAttack`) : le bus les saute
 *  (`applyTriggeredEffects`). Chaque Flow est JOUÉ ENTIER par `runCombatFlow` (nœud `choix`/`test`
 *  cadence-aware, `effet`/`grantFreeAttack` qui ouvre la frappe), aux cibles de la MÊME enveloppe que le bus
 *  (`ciblesDeLEffet`). `ctx` = le contexte de l'événement (arme de la touche, type d'attaque). Vaut héros
 *  ET IA. Rend le nombre de Flows joués. LDB 10 l.498 */
export function resolveFreeAttacks(
  get: Get, set: SetFn, actor: Combatant, trigger: DeclencheurDAttaqueGratuite, victim: Combatant | undefined,
  ctx: Pick<TriggerCtx, 'weapon' | 'attackType' | 'conditionName' | 'origine'> = {},
): number {
  let joues = 0;
  for (const { src, eff, fa, cible } of attaquesGratuitesOffertes(get, actor, trigger, victim, ctx)) {
    // L'ENTITÉ PORTEUSE de la réaction (Talent/Trait/Atout, taguée par `withSource`) voyage dans
    // l'`opsCtx` : un Test enfoui dans son Flow en DÉRIVE son enjeu (#1262 V2 L6d).
    runCombatFlow(
      { get, set, target: cible, caster: actor, label: src.label, freeAttack: fa, ...(eff.source ? { opsCtx: { source: eff.source } } : {}) },
      flowOffert(eff),
    );
    joues++;
  }
  return joues;
}

// ---------------------------------------------------------------------------
// Attaques GRATUITES de créature (Taille & traits) — chacune au prix de 1 Avantage, OPPOSÉE
// (la cible se défend Parade/Esquive, comme une attaque normale) et NE consomme PAS l'Action.
// RAW : Piétinement (LDB 85 l.387, BF+0), Morsure/Attaque caudale (l.237/47, Indice) ; priorité
// Morsure/Caudale (Indice) avant Piétinement (BF+0) — cf. exemple Aventures à Ubersreik.
// ---------------------------------------------------------------------------

/** Type d'attaque de créature : l'id STABLE `weapon.attackKind` stampé à la construction ; undefined =
 *  arme manufacturée. Lu par `EVT.ANIM_ATTACK` (`creatureAttack`) et la Condition Flow `attackKind`. */
export function creatureAttackKind(weapon: { attackKind?: string }): string | undefined {
  return weapon.attackKind;
}

/** Effets AUTHORÉS (`maneuver.effects`) de la manœuvre `maneuverId` d'une attaque gratuite de mêlée ou d'un coup qui la
 *  déclare (`surLAttaque`), `onHit` sur une touche non ignorée (`toucheNonIgnoree`), `onAttaquePerdue` sur un Test opposé perdu : la condition que pose le livre est une Condition de l'effet
 *  (`woundsDealt` ← `res.woundsLost`), jamais une sortie de cette fonction. LDB 85 l.47 ; LDB 85 l.405 ;
 *  LDB 85 l.98 ; AA 85 l.30 */
export function applyFreeAttackEffects(get: Get, set: SetFn, attacker: Combatant, target: Combatant, maneuverId: string, res: AttackResult): void {
  const trigger = toucheNonIgnoree(res) ? 'onHit' : res.advantageTo === 'defenseur' ? 'onAttaquePerdue' : undefined;
  if (!trigger) return;
  // (Constricteur = `effects` onHit du trait, appliqué par le `fireTriggers('onHit')` d'`applyAttackResult`
  //  — atteint aussi les attaques gratuites.)
  // SCOPED à cette manœuvre (≠ l'onHit générique des traits/atouts), via le MÊME exécuteur de Flow.
  const cat = get().catalogue;
  const def = attaqueNaturelle(traitsPortes(attacker, cat), maneuverId, cat)?.def ?? entreeDe('maneuvers', maneuverId, cat);
  const mEffects = def ? maneuverEffects(def) : [];
  if (def && mEffects.length) applyTriggeredEffects(get, attacker, mEffects, trigger, { victim: target, woundsDealt: res.woundsLost, attackKind: def.kind, set }).forEach((e) => get().ecrireAuJournal(e));
  // (Vampirique = `effects` onHit du trait `vampirique`, gaté par la Condition Flow `attackKind: 'morsure'` →
  //  Vol de vie ; appliqué par le `fireTriggers('onHit')` d'`applyAttackResult` — atteint aussi les attaques gratuites.)
  // (Venin = `effects` du trait `Venin`, appliqué par le `fireTriggers('onHit')` d'`applyAttackResult`.)
}

/** L'adversaire que `c` atteint au contact et à qui il reste le moins de Blessures ; `undefined` sans adversaire. */
export function adversaireAuContact(get: Get, c: Combatant): Combatant | undefined {
  const { battle, scene, catalogue: cat } = get();
  return maxBy((battle?.combatants ?? []).filter((t) => campOf(t) !== campOf(c) && !isOutOfAction(t, cat) && !isInanimate(t) && !!t.pos && !!c.pos && distanceDeContact(scene, c, t, cat) <= 1), (t) => -t.wounds.current)?.item;
}

/** La manœuvre `def` attend-elle ce que son joueur change à la conduite d'un véhicule (`conduire`) ? L'automate n'en joue
 *  aucune. SWC 05 l.103-105 */
export const conduiteAuChoixDuJoueur = (def: ManeuverDef): boolean =>
  maneuverEffects(def).some((e) => flowPorteUneOp(e.flow, (o) => o.op === 'conduire'));

/** La gratuite `def` attend-elle un choix que l'automate ne fait pas : la case d'arrivée d'un `teleport`, une conduite
 *  (`conduiteAuChoixDuJoueur`) ? HEPG 30 */
const gratuiteAuChoixDuJoueur = (def: ManeuverDef): boolean =>
  conduiteAuChoixDuJoueur(def) || maneuverEffects(def).some((e) => flowPorteUneOp(e.flow, (o) => o.op === 'teleport'));

/** La cible du geste qui joue l'offre gratuite `offre` de `c` : un adversaire valide au contact (`freeAttackTargetOk`) ;
 *  pour une manœuvre à distance, l'adversaire le plus proche qu'elle atteint (`refusDeCibleDeManoeuvre`), celui que vise
 *  `resolveManeuver` sans clic. Aucune dont le coup atteindrait qui le dieu de
 *  `c` protège (`enfreint`). LDB 85 l.318 ; LDB 40 l.25-31 */
export function cibleDeLaGratuite(get: Get, battle: BattleState, voile: VoileDeVue, possessions: Possession[], c: Combatant, offre: AttackOption): Combatant | undefined {
  const { scene, gameTime, catalogue: cat } = get();
  if (offre.def && gratuiteAuChoixDuJoueur(offre.def)) return undefined;
  const { freeManeuverId, def } = offre;
  const adversaires = battle.combatants.filter((t) => peutPrendrePourCible(c, t, cat) && !!t.pos
    && !enfreint(c, (def ? ciblesDeManoeuvre(scene, battle, voile, possessions, c, def, t, cat).affected : [t]).map(agressionDe), gameTime, cat));
  if (freeManeuverId) return adversaires.find((t) => !!c.pos && auContact(scene, c, t, cat) && freeAttackTargetOk(scene, battle, c, freeManeuverId, t, cat));
  const foes = adversaires.filter((t) => Number.isFinite(distanceDeContact(scene, c, t, cat)) && !(def && refusDeCibleDeManoeuvre(scene, battle, voile, possessions, c, def, t, cat)));
  return foes.sort((a, b) => distanceDeContact(scene, c, a, cat) - distanceDeContact(scene, c, b, cat))[0];
}

/** Conséquence POST-TOUCHE de la Langue préhensile, lue par `applyManeuverEffects` (table `apresToucheDeManoeuvre`) sur
 *  une TOUCHE (un pion *Empêtré* posé ce tour), à l'IDENTIQUE pour la voie silencieuse et la voie cascade : la proie plus
 *  PETITE est tirée vers la créature (`entrainerLaProie`), puis la traction s'achève (`acheverLaTraction`), confiée à l'étape
 *  qu'elle ouvre. LDB 85 l.213 ; CRB 115 l.328 */
export function jouerLApresToucheDeManoeuvre(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, hadEmpetre: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const empetre = stacks(tgt, COND.empetre, cat);
  if (!def.entraine || !get().battle || !attacker.pos || empetre <= hadEmpetre) return [];
  const { lignes, attend } = entrainerLaProie(get, set, attacker, tgt);
  if (!attend) return [...lignes, ...acheverLaTraction(get, set, attacker, def, tgt)];
  confierLaSuite(set, [{ verbe: 'acheverLaTraction', attackerId: attacker.id, cibleId: tgt.id, def }]);
  return lignes;
}

/** Ce qui suit la traction de la Langue de `attacker` : la proie plus petite Engagée avec lui au contact sous
 *  `proieEngagee`, puis la suite de la touche (`offrirLaSuiteDeLaLangue`). Rien sur une cible hors de combat.
 *  LDB 85 l.213 ; CRB 115 l.328 */
export function acheverLaTraction(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant): EntreeDuJournal[] {
  const cat = get().catalogue;
  if (isOutOfAction(tgt, cat)) return [];
  const lies = def.entraine === 'proieEngagee' && sizeGap(tailleCourante(attacker), tailleCourante(tgt), cat) > 0 && auContact(get().scene, attacker, tgt, cat) ? setEngaged(attacker, tgt, cat) : [];
  return [...lies, ...offrirLaSuiteDeLaLangue(get, set, attacker, def, tgt)];
}

/** La proie plus petite que la créature, tirée vers elle, et si une étape attend (`poserLeRecul`) ; la Taille est celle de la
 *  cible tirée, le chemin celui du corps qui la porte (`corpsQuiRecule`).
 *  LDB 85 l.213 ; CRB 115 l.328 ; LDB 14 l.177 */
function entrainerLaProie(get: Get, set: SetFn, attacker: Combatant, tgt: Combatant): { lignes: EntreeDuJournal[]; attend: boolean } {
  const b = get().battle!;
  const cat = get().catalogue;
  const proie = corpsQuiRecule(b.combatants, tgt, cat);
  const subi = proie ? echelleDesDeplacementsSubis(proie, cat) : 0;
  if (!subi || !proie?.pos || !attacker.pos || sizeGap(tailleCourante(attacker), tailleCourante(tgt), cat) <= 0) return { lignes: [], attend: false };
  const r = pullToward(get().scene!, attacker.pos, proie.pos, Math.floor(distanceEntre(echelleDe(get().scene), attacker.pos, proie.pos) * subi), moveEnv(get().scene, b, proie, cat), cat);
  if (r.pulled <= 0) return { lignes: [], attend: false };
  const { bouge, attend } = poserLeRecul(get, set, tgt, r);
  if (!bouge) return { lignes: [], attend };
  return { lignes: [entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'entrainer', cible: { id: tgt.id, nom: nomDe(tgt) } })], attend };
}

/** Les suites d'une touche de la Langue, dans l'ordre de préférence de l'IA : l'Attaque gratuite de l'arme du Trait Arme
 *  quand la créature atteint la cible au contact et, conduite par l'IA, que son dieu ne la protège pas (`enfreint`),
 *  conserver la cible enroulée, la laisser partir. LDB 85 l.213 ; LDB 85 l.33 ; CRB 115 l.328 ; LDB 40 l.25-31 */
export const SUITES_DE_LA_LANGUE = ['frapper', 'garder', 'relacher'] as const;
export type SuiteDeLaLangue = typeof SUITES_DE_LA_LANGUE[number];

function suitesDeLaLangue(get: Get, attacker: Combatant, tgt: Combatant): SuiteDeLaLangue[] {
  const cat = get().catalogue;
  const frappe = !!armeDuTraitArme(attacker, cat) && auContact(get().scene, attacker, tgt, cat)
    && !(aiDriven(get(), attacker) && enfreint(attacker, [agressionDe(tgt)], get().gameTime, cat));
  return SUITES_DE_LA_LANGUE.filter((s) => s !== 'frapper' || frappe);
}

/** La suite de la touche, choisie par la créature : l'étape de choix de son siège quand elle est surfacée, sinon la
 *  préférence de l'IA, jouée en ligne. LDB 85 l.213 ; CRB 115 l.328 */
function offrirLaSuiteDeLaLangue(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant): EntreeDuJournal[] {
  const suites = suitesDeLaLangue(get, attacker, tgt);
  if (!surfaceDuChoix(get, attacker.id)) return jouerLaSuiteDeLaLangue(get, set, attacker, def.kind, tgt, suites[0]);
  pushChoice(set, (index) => ({
    id: `suite-de-la-langue-${attacker.id}-${index}`, kind: 'suiteDeLaLangue', actorId: attacker.id, icon: 'etat/empetre',
    label: dataLabel(def.label), options: suites.map((key) => ({ key, label: tr(`opt.suiteDeLaLangue.${key}`) })),
    defaultChoice: suites[0], meta: { cible: tgt.id, membre: def.kind },
  }));
  return [];
}

/** La suite `suite` de la touche de la Langue sur `tgt` : l'Empoignade posée, la cible relâchée, ou l'Attaque gratuite de
 *  l'arme du Trait Arme sur la cible encore Empêtrée, que la langue relâche une fois le coup appliqué (`lacherLaCible`).
 *  LDB 85 l.213 ; LDB 14 l.157 ; CRB 115 l.328 */
export function jouerLaSuiteDeLaLangue(get: Get, set: SetFn, attacker: Combatant, membre: string, tgt: Combatant, suite: SuiteDeLaLangue): EntreeDuJournal[] {
  if (suite === 'relacher') return lacherLaCible(get, set, attacker, tgt);
  if (suite === 'garder') {
    empoigner(attacker, tgt, membre);
    set(touchActors(get()));
    return [entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'empoigner', cible: { id: tgt.id, nom: nomDe(tgt) } })];
  }
  const fa: FreeAttackFreeze = { targetId: tgt.id, cap: (attacker.freeAttacksThisRound?.[CLE_DE_LA_FRAPPE_DE_LA_LANGUE] ?? 0) + 1, key: CLE_DE_LA_FRAPPE_DE_LA_LANGUE, lacherLaCible: true, apresLeCoup: { touche: true } };
  runCombatFlow({ get, set, target: attacker, caster: attacker, label: tr('opt.suiteDeLaLangue.frapper'), freeAttack: fa },
    { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'traitArme', when: 'immediate', coutEnAvantage: 0 }] } });
  return [];
}

/** La clé d'imputation (`freeAttacksThisRound`) de l'Attaque gratuite qui suit une touche de la Langue. */
const CLE_DE_LA_FRAPPE_DE_LA_LANGUE = 'suiteDeLaLangue';

/** `porteur` lâche `cible` : le pion *Empêtré* que sa prise a posé est retiré. LDB 85 l.213 ; LDB 16 l.66 ; CRB 115 l.328 */
export function lacherLaCible(get: Get, set: SetFn, porteur: Combatant, cible: Combatant): EntreeDuJournal[] {
  const retrait = retirerLEtat(cible, COND.empetre, 1, get().catalogue);
  set(touchActors(get()));
  return [entreeDeGeste({ id: porteur.id, nom: nomDe(porteur) }, { verbe: 'lacherPrise', cible: { id: cible.id, nom: nomDe(cible) } }), ...retrait];
}

/** L'arme en surchauffe de `c` sert au Round `round` : un de ses Rounds d'emploi passe, compté une fois. LRC 073 l.51 */
export function compterLaSurchauffe(c: Combatant, weapon: Weapon, round: number | undefined): void {
  const { surchauffe } = loadRegister(c, weapon);
  if (surchauffe && surchauffe.round !== round) loadRegister(c, weapon, 'ecriture').surchauffe = { ...surchauffe, emplois: surchauffe.emplois - 1, round };
}

/** Le tir de `weapon` parti des mains de `tireur`, touché ou non, ses entrées à `log` : la pièce servie comptée pour ce Round
 *  (`unParRound`) et son prix pris à la réserve de son porteur, l'arme déchargée, la munition dépensée et
 *  notée sur le jet `coup.res` ; magique et manquant `coup.cible`, elle s'offre à la récupération. Écriture unique du coup, de la
 *  bordée, du pilonnage et de la manœuvre d'une pièce. EW 16 l.29 ; EW 19 l.5-7 ; LDB 62 l.227, l.229, l.333 ; CRB 086 l.264-266, l.294-296 ; ADE I 41 l.82 */
export function servirLeTir(get: Get, set: SetFn, tireur: Combatant, weapon: Weapon, log: EntreeDuJournal[], coup?: { cible: Combatant; res: Pick<AttackResult, 'hit' | 'munition'> }): DepenseDuTir {
  const { catalogue: cat, campaignNarratif, battle } = get();
  const resoudre = objetDuNarratif(campaignNarratif, cat);
  const poste = tireur.mannedPoste?.item.uid === weapon.uid ? tireur.mannedPoste : undefined;
  const porteur = (poste?.unParRound || poste?.cout) && posteDeLaBataille(poste.item.uid, battle?.combatants ?? [])?.porteur;
  if (poste && porteur) {
    if (poste.unParRound) porteur.servisCeRound = [...(porteur.servisCeRound ?? []), poste.item.uid];
    if (poste.cout) log.push(...payerDeLaReserve(get, set, tireur, porteur, poste.cout));
  }
  // Munition du coup : CELLE QUI ÉTAIT DANS L'ARME (`loadedAmmo`), lue AVANT que le tir ne décharge.
  const firedAmmo = loadedAmmo(resoudre, tireur, weapon, cat);
  // ADE I 41 l.82
  const atoutPaye = coup && firedAmmo && battle && resolveQualities(weapon, cat).find((r) => r.id === atoutPayeDuCoup(weapon));
  const ciblesPayees = atoutPaye ? Math.min((firedAmmo.qty ?? 1) - 1, battleAreaTargets(get)(atoutPaye)({ primaryTarget: coup.cible }, cat).length) : undefined;
  compterLaSurchauffe(tireur, weapon, battle?.round);
  const chargeurTire = entreeDe('trappings', weapon.munition, cat)?.chargeurTire;
  const premierTir = chargeurTire && (loadRegister(tireur, weapon).chambered ?? 0) >= (magazineSize(weapon, cat) ?? Infinity);
  const videe = (weapon.reload ?? 0) > 0 && !spendChamberedRound(tireur, weapon, cat);
  if (videe) {
    const propre = tireur.weapons.find((w) => weapon.uid != null && w.uid === weapon.uid) ?? weapon;
    dechargerApresUsage(resoudre, tireur, propre, poste, get().battle?.combatants, cat);
  }
  if (poste && battle) revelerLaPiece(poste.item.uid, battle.combatants);
  log.push(...tirerALaVapeur(get, set, weapon)); // DPG 29 l.52
  tireur.shotsThisTurn = (tireur.shotsThisTurn ?? 0) + 1; // Salve : compteur de tirs du tour (−10 cumulatif)
  if (!firedAmmo) {
    if (premierTir) jeterLeChargeur(set, tireur, weapon, chargeurTire);
    return {};
  }
  if (coup && !coup.res.hit && coup.cible.pos && estUnObjetMagique(firedAmmo, cat)) {
    ouvrirLaRecuperationDeMunition(get, set, tireur, { objet: { ...structuredClone(firedAmmo), uid: get().forgerUnId('it'), qty: 1 }, pos: { ...coup.cible.pos } });
  }
  if (coup) coup.res.munition = { ...firedAmmo, qty: 1 };
  if (!chargeurTire || videe) consumeAmmo(tireur, firedAmmo, log, { libelle: dataLabel(weapon.label) }, cat, 1 + (ciblesPayees ?? 0)); // LRCC 21 l.278, l.288
  if (premierTir) jeterLeChargeur(set, tireur, weapon, chargeurTire);
  return { firedAmmo, ...(ciblesPayees !== undefined ? { ciblesPayees } : {}) };
}

/** Achève l'`offre` de manœuvre que `attaquant` vient de jouer, et joue sur lui le Flow qui la suit. ZI 47 l.175 */
export function suivreLaManoeuvreOfferte(get: Get, set: SetFn, attaquant: Combatant, offre: ActiveEffect): void {
  const lignes: Applique = [];
  removeActiveEffects(attaquant, (e) => e === offre, lignes, get().catalogue);
  journaliser(get, set, lignes, 'information', { actorId: attaquant.id });
  const { label, source } = offre;
  runCombatFlow({ get, set, target: attaquant, caster: attaquant, label, opsCtx: { label, ...(source ? { source } : {}) } }, garanti(offre.manoeuvreOfferte, label, 'manœuvre offerte').flow);
}

/** La file des attaques gratuites ouvertes (`refusDeLaManoeuvre`) d'une créature, par l'id de leur manœuvre, telle que son tour la pose (`aiCreatureFreeAttacks`) :
 *  - `zone` : ses attaques de ZONE/spéciales, dans l'ordre Souffle → Vomi → Langue → Hurlement, jouées d'abord ; une
 *    manœuvre de zone qui touche des HÉROS ouvre une cascade de défense INFLUENÇABLE (elle SUSPEND) ;
 *  - `melee` : une entrée par gratuite de MÊLÉE RESTANTE de ses traits (`gratuitesRestantes`, même plafond que le héros),
 *    celles qu'ouvre sa Charge de ce tour (`chargeOuvre`) d'abord, dans l'ordre de `attaquesNaturelles`.
 *  LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405 */
export function fileDesGratuites({ scene, battle }: { scene: Scene | null; battle: BattleState }, enemy: Combatant, cat: Catalogue = catalogueDuProcessus()): { zone: string[]; melee: string[] } {
  const atks = attaquesNaturelles(traitsPortes(enemy, cat), cat).filter((a) => a.trigger !== 'action' && !refusDeLaManoeuvre(scene, battle, enemy, a.def, cat));
  const idsDe = (k: AttackKind): string[] => [...new Set(atks.filter((a) => a.kind === k).map((a) => a.def.id))];
  const melee = (ouvre: true | null) => atks
    .filter((a) => chargeOuvre(enemy, a.trigger) === ouvre && MELEE_MANEUVER_KINDS.includes(a.kind))
    .flatMap((a) => Array.from({ length: gratuitesRestantes(enemy, a, cat) }, () => a.def.id));
  return {
    zone: (['souffle', 'vomi', 'langue', 'hurlement'] as const).flatMap(idsDe),
    melee: [...melee(true), ...melee(null)],
  };
}

/** Pose sur `moi` la file de ses gratuites du tour (`fileDesGratuites`), persistée : la reprise re-appelle
 *  `aiCreatureFreeAttacks`, qui saute son initialisation et enchaîne l'unité suivante. */
export function poserLaFileDesGratuites(get: Get, moi: Combatant): void {
  const file = fileDesGratuites({ scene: get().scene, battle: get().battle! }, moi, get().catalogue);
  moi.pendingFreeAttacks = [...file.zone, ...file.melee];
}


/**
 * Composant d'incantation, appelé au Round de Focalisation ou au point d'incantation d'un Sort que la réserve du
 * lanceur ne couvre pas déjà (`focus.composant`) : le composant que porte le lanceur pour CE Sort (`composantLie`) est
 * consumé (`retirerLesUnites`, son fait dit dans `lines` sous le Sort), et `true` est renvoyé. Sans composant lié, `false`,
 * rien ne bouge. Hors combat, dans l'état `s`, les porteurs sont ceux des objets d'un prix que paie le lanceur
 * (`cotisationDuPrix`) : un familier après son sac prend celui de son maître (maison, #7465). LDB 46 l.110-116
 */
export function useSpellComponent(caster: Combatant, spellId: string, lines: EntreeDuJournal[], cat: Catalogue, s?: Jeu): boolean {
  const autres = s && !s.battle ? porteursDeLaCotisation(s, cotisationDuPrix(s, 'heros', caster.id), 'objets').filter((c) => c.id !== caster.id) : [];
  const porteur = [caster, ...autres].find((c) => composantLie(c, spellId));
  if (!porteur) return false;
  retirerLesUnites(porteur, { [composantLie(porteur, spellId)!.uid]: 1 }, lines, { entite: { kind: 'sort', id: spellId } }, cat);
  return true;
}

/** Les options d'`applyMiscast` d'une Imparfaite née de `spell` sous `contrecoups`, son composant utilisé (`composant`) ou non
 *  (`regimeDeLImparfaite`). LDB 46 l.114 ; LDB 49 l.5 ; CRB 072 l.81 */
export const regimeDuSort = (caster: Combatant, contrecoups: readonly ContrecoupEnJeu[], spell: SpellData, composant: boolean, cat: Catalogue) =>
  ({ ...regimeDeLImparfaite(caster, contrecoups, composant, entreeDe('domains', domaineDuLancement(caster, spell, cat), cat)?.composant?.jetMax), sort: spell.id });

/** L'élan que sa Charge donne à `chargeur`, `adv` = l'Avantage de sa course : celui de ses Traits, à défaut sa course, hors Avantage de groupe.
 *  LDB 15 l.37 ; LDB 85 l.83 ; AA 84 l.89 */
export const elanDeLaCharge = (chargeur: Combatant, adv: number, cat: Catalogue): number => avantageDeCharge(chargeur.traits, cat) || (groupAdvantage(cat) ? 0 : adv);

/** `chargeur` Charge `cible`, `adv` = l'Avantage de sa course (`chargeAdvantage`), que l'Avantage de groupe change en bonus de son
 *  premier Test de Corps à corps (`elanDeCharge`, AA 84 l.89) et que remplace celui de ses Traits (`avantageDeCharge`) : SOURCE UNIQUE de la déclaration
 *  d'une Charge, de l'IA comme du joueur, après le placement et avant la frappe. Rend `true` si la cible a répondu
 *  (`subirLaCharge`) ou si le chargeur, sans voir où il court, a dû faire son Test (`courirDansLeNoir`). LDB 15 l.35-37 ; LDB 85 l.83 ; LDB 62 l.317 */
export function declarerLaCharge(get: Get, set: SetFn, chargeur: Combatant, cible: Combatant, adv: number): boolean {
  const enGroupe = groupAdvantage(get().catalogue);
  const duTrait = avantageDeCharge(chargeur.traits, get().catalogue);
  const elan = elanDeLaCharge(chargeur, adv, get().catalogue);
  const gain = elan ? campGain(get, chargeur, elan, 'charge') : null;
  if (enGroupe && adv) chargeur.elanDeCharge = true;
  if (adv || duTrait) {
    chargeur.chargeAvecAvantage = true;
  }
  chargeur.chargedThisTurn = true;
  const geste = evDuGeste('charge', { id: chargeur.id, nom: nomDe(chargeur) }, { verbe: 'charger', cible: { id: cible.id, nom: nomDe(cible) } }, { kind: 'action', id: 'charge' });
  journaliser(get, set, [], 'information', { extra: [geste, ...(gain ? [ev('detail', entreeDeFait(chargeur, gain), chargeur.id)] : [])] });
  const trebuche = courirDansLeNoir(get, set, chargeur);
  return subirLaCharge(get, set, cible, chargeur) || trebuche;
}

/** `charge` est Chargé par `chargeur` (LDB 15 l.35) : l'événement `onCharged` part UNE fois — le bus
 *  pour ses effets, `resolveFreeAttacks` pour ses attaques gratuites, AVANT l'attaque du chargeur (LDB 10 l.498), et après
 *  les Tests de ceux qu'il approche (LDB 21 l.27).
 *  Rend `true` si au moins un effet ou une attaque gratuite a été exercé. */
export function subirLaCharge(get: Get, set: SetFn, charge: Combatant, chargeur: Combatant): boolean {
  const { campaignNarratif, catalogue: cat } = get();
  const parLeBus = freeAttackSourcesOf(charge, objetDuNarratif(campaignNarratif, cat), undefined, cat)
    .some((src) => src.effects.some((e) => {
      const ciblage = flowHasFreeAttack(e.flow) ? { cibles: [] } : ciblesDeLEffet(get, charge, e, 'onCharged', { victim: chargeur });
      return 'demande' in ciblage || ciblage.cibles.length > 0;
    }));
  if (parLeBus || !attaquesGratuitesOffertes(get, charge, 'onCharged', chargeur).next().done) set({ battle: scellerLeDeplacement(get, set) });
  const lignes: EntreeDuJournal[] = [];
  const effets = emitCombatEvent('onCharged', { get, set, battle: get().battle!, self: charge, sink: (entree) => lignes.push(entree), triggerCtx: { victim: chargeur } });
  journaliser(get, set, lignes, 'etat', { actorId: charge.id });
  return effets + resolveFreeAttacks(get, set, charge, 'onCharged', chargeur) > 0;
}
