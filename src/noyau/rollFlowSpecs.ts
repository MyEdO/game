/**
 * Specs des flux de jet différé (cf. `rollFlow.ts` pour le cycle de vie générique).
 *
 * Chaque entrée de `FLOWS` déclare la partie MÉTIER d'un flux (comment résoudre le jet, quand il
 * est relançable, comment la Chance « +1 DR » et la Résilience re-dérivent le résultat) ; le store
 * câble les handlers générés sous les noms canoniques (`jetLancer('battement')`, `jetRelancer('battement')`…) ; le corps
 * de « Appliquer » (`CloturesDuJet`) et l'undo d'« Annuler » (`onCancel`) restent métier.
 *
 * Fidélité : chaque `resolve`/`derive` reprend À L'IDENTIQUE le code historique du store
 * (références RAW en place). Ne rien y « simplifier » sans citer la source.
 */
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { PlayerText } from '../i18n/playerText';
import { MARCHANDAGE } from '../engine/bargain';
import type { TrappingResolver } from '../engine/items';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { bouclierDuBinome, bouclierDuBinomeEnJeu, surnombreSubi } from './combat/surnombre';
import type { IdDeRangee } from './designations';
import type {
  IssueOpposee,
  PendingBattement,
  PendingDistraire,
  PendingManeuver,
  PendingRun,
  PendingFall,
  TombantParticipant,
  PendingShipManeuver,
  ShipManeuverParticipant,
  PendingShipBattery,
  ShipBatteryParticipant,
  PendingShanty,
  PendingFocus,
  PendingDispel,
  PendingFrenzy,
  PendingApproach,
  PendingWard,
  PendingReload,
  PendingStateRecovery,
  PendingTest,
  PendingSteamSave,
  PendingAppraise,
  PendingBargain,
  PendingHeal,
  PendingSurgery,
  PendingCorruption,
  PendingAttack,
  PendingHandGate,
  PendingDefense,
  PendingCast,
  PendingDisengage,
  FleeSlot,
  FleeBackstabSlot,
  PendingAuContact,
  PendingGrapple,
  PendingCounterspell,
  CounterParticipant,
  PendingExtendedTest,
  ExtendedTestRound,
  PendingForceDoor,
  PendingEtalLot,
  EtalLotRow,
  ForceDoorParticipant,
  PendingCastOpposition,
  OppositionParticipant,
  PendingCascade,
  CascadeStep,
  CascadeRoll,
  BatchParticipant,
} from './pendings';
import { fleeBackstab, fleeTouche, fleeToucheDu } from './pendings';
import type { PendingActivity, PendingActivityFields, ActivityOppositionOn } from './interludeFlow';
import type { Combatant, LigneDeModificateur, ReverseQuery, Weapon } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { getTestPolicy, type TestPolicy } from '../engine/testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import { evalCondition, type Condition } from '../engine/flowCore';
import { HEAL_SKILL, IDS_DU_TEST_DE_SOIN, type TestDeSoin } from '../engine/healing';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { FLOW_VERBS, NOM_DU_VERBE_DE_JET, fluxAccepte, rangeeFacultative, viseUneRangee, type FlowKey, type FluxDuVerbe, type RollVerb } from './flowVerbs';
import { refuserGeste } from './refusVisible';
import {
  deDuJet,
  FERMETURES_DITES,
  makeRollFlow,
  type FermetureDuJet,
  type ForcedPick,
  type RollFlowSpec,
  type RollFlowHandlers,
  type RollFlowLens,
  type PendingBase,
} from './rollFlowFactory';
import {
  declarationDuReglage,
  declarationDuReglageNomme,
  fermetureDeLaPhase,
  type CorpsDesReglages,
  type DeclarationDuReglage,
  type FluxRegle,
  type ReglageDuJet,
  type VerbeDeReglage,
} from './reglagesDuJet';
import { TestOutcome } from '../engine/testOutcome';
import type { RollBreakdown } from '../engine/combat';
import { battleRng } from './battleRng';
import { rollOups } from '../engine/oups';
import { touchActors, seaMagicContext, windsMagicModOf } from './combatOrParty';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import {
  lancerLAttaque, lancerLIncantation, renoncerALIncantation, laisserPasserLeContreSort,
  resolveAttack, feinteDuCoupEnAttente, attackWeaponOf, firedWeapon, effectiveSpellOf, disengageOutcome, castContextMods, counterspellDeclarePhase, counterspellRolls, counterspellSoutenu, counterspellSoutienFor, clearApproachMoves, overcastReset, surincantationDuMoteur, withPreRollFixedDie,
} from './combatFlow';
import {
  bestDefenseMode,
  rollManeuverAttacker,
  maneuverAttackerDifficulty,
  ligneDAttaquantDeManoeuvre,
  refusDuPrixDeLEmpoignade,
} from './combatManeuvers';
import { bus, EVT } from './bus';
import { campSpend, rendreLAttaqueAchetee } from './combat/advantagePool';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { chargeDmgProxy, mountedDodgeMods } from './mount';
import { ACROBATIES, testeDuDesengagement } from './combat/desengagement';
import { type Scene } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { metresRetenus, phaseDeChute, rangeesDuesDeChute } from './fallMove';
import { refusDesDeclarationsDues, tombantsNommes } from './refusDeChute';
import {
  REDERIVATIONS,
  attackTestOf,
  rederivePassiveAttack,
  resolveBackstabAttack,
  backstabWeapon,
  finishMelee,
  finishRanged,
  rollMeleeDefender,
  defaultParryWeapon,
  defenseTestOf,
  rollDisengageAttack,
  rollGrappleForce,
  frozenDifficulty,
  hydrateAttackTR,
  type AttackResult,
  substitutionJetee,
  type SubstitutionJetee,
} from '../engine/combat';
import { lignesDuTestRateALObjet } from '../engine/qualities/dispatch';
import {
  clampTarget,
  rollTest,
  resolveOpposed,
  opposedBranchSuccess,
  bumpSL,
  type TestResult,
  evaluateTest,
  evaluateCombinedTest,
  jeterLeCombine,
  combinerLesTests,
  type CombinedTestResult,
  bestForcedRoll,
  forcedTR,
  hydrateTR,
  cibleBrute,
  cibleDuTest,
  cibleMesuree,
  type CibleMesuree,
  jetPose,
  type JetPose,
  ISSUE_AVANT_LE_JET,
  avecModificateur,
  estJete,
  refusSansJet,
  type EchecSansJet,
  jeterLeTest,
  jeterLeDe,
  type CeQueTeste,
  type JetDeTest,
  type Cible,
  type DR,
  type Verdict,
  auDRRequis,
  issueAgregee,
  reussiteForcee,
  cibleDe,
} from '../engine/tests';
import { sommeDesModificateursDR, type Difficulty } from '../engine/types';
import { d100 } from '../engine/dice';
import { ligneDeRegle, type TestNomme } from '../engine/reglesChiffrees';
import { runFromTest, fallFromTest } from '../engine/movement';
import { rollCrewRole, forceCrewRole } from './shipManeuver';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import {
  deDEtape,
  maladresseCourante,
  poserLeDeDEtape,
  refusDuDeDEtape,
  refusHorsDeLEtapeCourante,
  tirerLeDeDEtape,
  refusDuJetDEtape,
  toutResoudre,
  rollBatchParticipant,
  forceBatchParticipant,
  evaluerRangeeBatch,
  modificateurDeDRDeCascade,
  opposedCascadeRoll,
  stepOpposedFreeze,
  lireDeEtape,
  roulerDeEtape,
  jetDeLEtape,
  jetDeLaRangee,
  stepInteraction,
  stepReady,
  sortirDeLHote,
} from './cascade';
import { designeDuSujet, designeGaranti, rollLine, type RollLineParts } from './ligneDeJet';
import { armeDEnfoncement, testDEnfoncement, valeurDEnfoncement } from './enfoncerUnePorte';
import { degatsDEnfoncement } from '../engine/woundsCalc';
import { TEST_DE_CHANSON, valeurDeChanson } from './shipCrew';
import { testValue, effectiveSkillCharKey, skillBaseValue, cibleSoutenue, type TestDesigne } from '../engine/skills';
import { candidatsDeLEtape } from './rollSeam';
import { skillDRBonus, charDRBonusOf, offTerrainTestDR } from '../engine/ops';
import {
  resolveFocus,
  resolveMagicMissile,
  resolveCasting,
  rederiveCastSL,
  talentTestSLBonus,
  resolveCounterspell,
  counterspellOutcomeFrom,
  TEST_DU_CONTRE_SORT,
  withCastTestDRMods,
  castTestOf,
  castTestTarget,
  castInfoIsPrayer,
  counterspellValue,
  malepierreDR,
  malepierreReserveOf,
  castingNumberOf,
  castInfo,
  focalisationTestee,
  focusValueOf,
  critiqueEtMaladresseDeFocalisation,
  type CastResult,
  type SpellLike,
} from '../engine/magic';
import { discreetPrayerDifficulty } from '../engine/prayer';
import { difficulteDEntreeEnFrenesie } from '../engine/psychology';
import { t } from '../i18n';
import { libelleDeLaFermeture } from './libelles';
import { influencesLocally, refusDeDecisionDeGroupe } from './netOwnership';
import { estOperation } from './acteDeSoin';
import { lancerLActeDeSoin } from './medicFlow';
import { APPRAISE_SKILL } from './merchantFlow';
import { crewRoleValue } from '../engine/crewMorale';
import { armeDuJetDeRecharge, cibleDeLaRangee, porteurDeLaRangee } from './progresEtendu';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { campDuJet, ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import type { IssueDuDe } from '../engine/reverseToken';

/** Re-dérive une attaque FIGÉE avec un jet d'attaquant modifié (Chance +1 DR / Résilience / dé
 *  choisi) : Test opposé si un défenseur a joué, attaque passive sinon — partagé attaque/force.
 *  La Difficulté VOYAGE avec le résultat d'origine (`frozenDifficulty`) : ce re-jet n'a plus le
 *  contexte (distance, env, flanc/dos) qui l'a composée, et dépenser un point ne la change pas. */
export function rederiveAttack(resolveTrapping: TrappingResolver, scene: Scene | null, attacker: Combatant, target: Combatant, p: PendingAttack, atk2: TestResult, combatants: Combatant[] | undefined, cat: Catalogue): AttackResult {
  // L'arme FIGÉE au jet prime : `Combatant.weapons` ne porte que le loadout ACTIF, donc un uid seul
  // peut être introuvable et rendre la main à l'auto-choix (un tir au contact redeviendrait une frappe).
  const weapon = p.weapon ?? firedWeapon(resolveTrapping, scene, attacker, target, p.weaponUid, combatants, p.harpoonRopeCut, undefined, cat);
  const r = p.result!;
  const compo = frozenDifficulty(r.attackerDetail);
  const dmgProxy = chargeDmgProxy(combatants, attacker, p.fromCharge);
  if (!compo) {
    // Symétrie avec `rederivePassiveAttack` : une re-dérivation qui recompose faute de Difficulté
    // transportée ne peut pas être SILENCIEUSE (patron `REDERIVATIONS`).
    REDERIVATIONS.recomposees += 1;
    console.error('[combat] rederiveAttack : re-dérivation SANS Difficulté transportée — le détail d’origine n’en portait pas.');
  }
  if (r.defenderDetail) {
    const dd = r.defenderDetail;
    const def: TestResult = hydrateAttackTR(dd, cat);
    // BRANCHER PAR LE TYPE DE L'ARME FIGÉE, comme `finishDefenseResult` : un TIR défendu (Bout
    // Portant, `LDB 14 l.40`) reste un Test de Projectiles. `finishMelee` le rendait « Corps à corps »
    // avec une base de Capacité de Combat, quelle que soit l'arme en main.
    // Mode et arme de parade viennent du jet du DÉFENSEUR (figés dans son détail), la pénalité
    // d'esquive du contexte de la résolution — jamais un défaut forgé.
    // LDB 18 l.30 ; AA 07 l.59
    const mode = dd.mode ?? bestDefenseMode(target, cat);
    const dodge = p.dodgeMods ?? [];
    // Substitution sociale (Intimidation/Dressage, LDB 09 l.207/287) : base et libelle viennent du jet
    // de defense FIGE. Sans eux, la rangee defenseur repartait sur une Parade a base 0.
    const sub = mode === 'social' ? { base: dd.base, label: dd.label } : undefined;
    const binome = combatants ? bouclierDuBinome(scene, combatants, target, cat) : undefined;
    return weapon.type === 'distance'
      ? finishRanged(resolveTrapping, attacker, target, weapon, atk2, def, mode, { rng: battleRng(), fige: r.critLocation }, p.distanceTiles, p.location ?? undefined, [], r.parryWeapon, dodge, sceneMetresPerTile(scene), compo, p.withhold, binome, cat)
      : finishMelee(attacker, target, weapon, atk2, def, mode, { rng: battleRng(), fige: r.critLocation }, p.location ?? undefined, [], dodge, dmgProxy, r.parryWeapon, p.withhold, sub, compo, binome, cat);
  }
  return rederivePassiveAttack(attacker, target, weapon, atk2, weapon.type === 'distance' ? 'distance' : 'melee',
    { rng: battleRng(), fige: r.critLocation, catalogue: cat }, p.location ?? undefined, p.withhold, compo, dmgProxy);
}

/** Arme avec laquelle cette Défense pare : la DÉCLARÉE (réglage `defense.armeDeParade`), sinon `defaultParryWeapon`. Lue par le jet et par sa fenêtre. */
export function parryWeaponOf(defender: Combatant, p: PendingDefense): Weapon | undefined {
  return (p.parryWeaponUid ? defender.weapons.find((w) => w.uid === p.parryWeaponUid) : undefined) ?? defaultParryWeapon(defender);
}

/** Délègue à `finishRanged` ou `finishMelee` selon le type de l'arme figée dans `p.weapon`.
 *  `p.distanceTiles` alimente le breakdown Projectiles. `parryWeaponOf` fournit l'arme de parade.
 *  LDB 14 l.40, LDB 14 l.44, LDB 62 l.296 */
function finishDefenseResult(s: Pick<Jeu, 'scene' | 'battle' | 'campaignNarratif'> & Partial<CatalogueDeLaPartie>, attacker: Combatant, defender: Combatant, p: PendingDefense, def: TestResult, dodgeMods: LigneDeModificateur[] | undefined): AttackResult {
  const metresPerTile = sceneMetresPerTile(s.scene);
  const binome = bouclierDuBinomeEnJeu(s, defender, catalogueDu(s));
  const cat = catalogueDu(s);
  const sub = defenseSubOf(defender, p, cat);
  const parry = parryWeaponOf(defender, p);
  const atk = forcedOpposedAtk(p, def);
  // LDB 18 l.53 ; AA 07 l.32
  const tirage = { rng: battleRng(), fige: p.result?.critLocation ?? p.critLocation };
  // La Difficulté de l'attaque a été FIGÉE à l'ouverture de la fenêtre (`atkCompo`) : le jet est
  // antérieur, et son contexte (flanc/dos notamment) ne voyage pas jusqu'ici.
  return p.weapon.type === 'distance'
    ? finishRanged(objetDuNarratif(s.campaignNarratif, cat), attacker, defender, p.weapon, atk, def, p.mode, tirage, p.distanceTiles, p.location ?? undefined, p.env ?? [], parry, dodgeMods, metresPerTile, p.atkCompo, !!p.withhold, binome, cat)
    : finishMelee(attacker, defender, p.weapon, atk, def, p.mode, tirage, p.location ?? undefined, p.env ?? [], dodgeMods, p.dmgProxy, parry, !!p.withhold, sub, p.atkCompo, binome, cat);
}

/**
 * ANNULATION MUTUELLE : quand les DEUX camps dépensent « Je ne faillirai pas ! » — la garantie de
 * REMPORTER le Test opposé d'office, au plancher DR adverse +1 (`LDB 17 l.68`) — les deux
 * s'annulent : personne ne gagne d'office, les deux Points restent brûlés, le Test se résout aux
 * dés (arbitrage utilisateur 2026-07-31 [entériné 2026-08-03], verbatim au ticket #1000).
 * Le dé posé et la localisation restent (RAW).
 * `attaquantForce` = forçage de l'attaquant (voyage sur l'attaque figée) ; `p.forcee` = forçage du
 * défenseur — `defenderForcing` couvre le forçage EN COURS, dont le drapeau n'est posé qu'APRÈS le
 * patch (`opForceSuccess`).
 */
export function opposedForcingCancelled(p: PendingDefense, defenderForcing = false): boolean {
  return attaquantForce(p) && (defenderForcing || !!p.forcee);
}
/** L'ATTAQUANT a-t-il dépensé « Je ne faillirai pas ! » (LDB 17 l.68) sur le jet figé de cette fenêtre ?
 *  Le forçage vit sur l'attaque elle-même, que seule la suite PILOTÉE porte — une frappe de la machine
 *  n'a pas d'attaque en attente, donc pas de garantie à honorer ici. */
function attaquantForce(p: PendingDefense): boolean {
  return p.suite.mode === 'pilotee' && !!p.suite.pa.forcee;
}

/** Plancher de DR du dé forcé en Test OPPOSÉ. Garantie ACTIVE (LDB 17 l.68 : « S'il s'agit d'un Test
 *  opposé, vous l'emportez avec au moins DR +1 ») → DR de l'opposant + 1, au minimum 1 : c'est la
 *  garantie elle-même qui fonde ce minimum. Garanties ANNULÉES (#1000) → plancher NUL : le dé posé
 *  s'évalue au naturel, DR 0 compris (LDB 12 l.94). */
function plancherOpposeForce(opponentSL: number, cancelled: boolean): number {
  return cancelled ? 0 : Math.max(opponentSL + 1, 1);
}

/** Jet du MARCHANDEUR prêt pour l'opposition (LDB 59 l.43) : `playerSkill` porte le Soutien et TOUS les
 *  modificateurs de la valeur de Test (États, mutation, qualité d'objet… — `skills.testValueParts` en
 *  tient l'inventaire), qui restent dans la CIBLE mais ne départagent pas à DR égal (LDB 12 l.160) — la
 *  grandeur comparée est le Niveau de Compétence NU posé à l'accesseur canon par `marchanderLePrix`
 *  (`PendingBargain.playerBase`), jamais reconstitué ici par soustraction. SOURCE UNIQUE des jets
 *  joueur du flux `marchandage` (lancer, relance, dé de Résilience). */
function bargainPlayerTR(p: PendingBargain, tr: TestResult): TestResult {
  return { ...tr, base: p.playerBase };
}

/** La cible AVANT bornage du marchandeur : `playerSkill` à la Difficulté du Marchandage, aidée par son soutien.
 *  LDB 59 l.43 ; CRB 024 l.144 */
export function cibleDuMarchandeur(p: Pick<PendingBargain, 'playerSkill' | 'support'>): Cible {
  return cibleSoutenue(cibleDuTest(p.playerSkill, 'intermediaire'), p.support);
}

/** Jet d'attaque figé, HONORANT « Je ne faillirai pas ! » (LDB 17 l.68 : « S'il s'agit d'un Test opposé,
 *  vous l'emportez avec au moins DR +1 »). La garantie est une propriété de l'OPPOSITION, pas du jet :
 *  sur le chemin INTERPOSÉ elle voyage MARQUÉE sur l'attaque figée (suite `pilotee`) et se règle ICI, au
 *  moment où la défense est connue — même formule que le chemin inline (`FLOWS.attaque.resolve` : DR du
 *  défenseur + 1). Attaque non forcée, ou garanties annulées (#1000) → jet rendu TEL QUEL. */
function forcedOpposedAtk(p: PendingDefense, def: TestResult): TestResult {
  if (!attaquantForce(p) || opposedForcingCancelled(p)) return p.atk;
  const minimum = plancherOpposeForce(def.sl, false) - sommeDesModificateursDR(p.atkCompo?.modsDR);
  return p.atk.sl >= minimum ? p.atk : bumpSL(p.atk, minimum - p.atk.sl);
}

/** Descripteur de la défense par SUBSTITUTION sociale (Intimidation/Dressage, LDB 09 l.207/287), ou
 *  `undefined` hors mode 'social'. Base = valeur de Test de la Compétence figée au choix
 *  (`substituteSkillId`, `skillBaseValue`) ; libellé = son nom d'affichage. */
export function defenseSubOf(defender: Combatant, p: PendingDefense, cat: Catalogue = catalogueDuProcessus()): SubstitutionJetee | undefined {
  return p.mode === 'social' && p.substituteSkillId ? substitutionJetee(defender, p.substituteSkillId, cat) : undefined;
}

/** Ce que teste la défense de `defender` dans `p` : la Compétence substituée, sinon Parade ou Esquive (`defenseTestOf`,
 *  la même source que `rollMeleeDefender`). LDB 13 l.161-167 ; LDB 09 l.207/287 */
function testeDeLaDefense(defender: Combatant, p: PendingDefense, cat: Catalogue): TestDesigne {
  return designeGaranti(defenseTestOf(defender, p.mode, parryWeaponOf(defender, p), p.substituteSkillId, cat), defender.id);
}

/** Ce que teste l'attaque `p` de `actor` sur `target` : l'arme FIGÉE au jet fait foi, jamais un re-choix qui pourrait
 *  basculer mêlée/distance. Spécialisation comprise, LDB 23 l.209 */
function testeDeLAttaque(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingAttack, actor: Combatant, target: Combatant): TestDesigne {
  const cat = catalogueDu(s);
  const weapon = p.weapon ?? firedWeapon(objetDuNarratif(s.campaignNarratif, cat), s.scene, actor, target, p.weaponUid, s.battle?.combatants, p.harpoonRopeCut, undefined, cat);
  return attackTestOf(actor, weapon, weapon.type === 'distance' ? 'distance' : 'melee', { cat });
}

/** +DR d'un Test de Compétence/Caractéristique RÉUSSI (LDB 10) — règle UNIVERSELLE `talentTestSLBonus`
 *  (matcher STRUCTURÉ `test.matches`, par id ; son contexte `when` évalué sur l'état : Round de combat,
 *  Condition `roundDeCombat`), PLUS les +DR d'effet actif/trait par Compétence (`skillDRBonus`,
 *  MDG 09 l.232) et par Caractéristique (`charDRBonusOf`, MDG 09 l.236), et le −DR hors de son terrain
 *  (MDG 16 l.17). Lu par le jet naturel et par l'inversion, du Test de scène comme du soin. */
function drDeReussiteDuTest(s: Jeu & Partial<CatalogueDeLaPartie>, actor: Combatant, test: SujetDuJet): number {
  const whenHolds = (cond: Condition) => evalCondition(cond, { flags: s.flags, gameTime: s.gameTime, roundDeCombat: !!s.battle });
  const cat = catalogueDu(s);
  return talentTestSLBonus(actor, test, whenHolds, cat)
    + (test.skill ? skillDRBonus(actor, test.skill, undefined, cat) : 0)
    + charDRBonusOf(actor, test.characteristic ?? (test.skill ? effectiveSkillCharKey(actor, test, undefined, cat) : undefined), cat)
    + offTerrainTestDR(actor, cat);
}


/** Ce que teste le soin `test` : Guérison, ou Dextérité. LDB 09 */
const testeDuSoin = (test: TestDeSoin): TestDesigne => designeGaranti(IDS_DU_TEST_DE_SOIN[test], test);

/** Jet d'un Test de Guérison ou de Dextérité de soin (`FLOWS.soins`, `FLOWS.chirurgie`) par le soigneur `porteur` : le dé
 *  contre la cible figée du pending (avant bornage), +DR de réussite du soigneur combattant (`drDeReussiteDuTest`) ; un
 *  PNJ soigneur n'en a pas. */
function jetDeSoin(s: Jeu, porteur: string, cible: Cible, actor: Combatant | undefined, test: TestDeSoin): JetPose {
  return jetPose(issueDuSoin(s, actor, test, jeterLeTest({ porteur, teste: testeDuSoin(test) }, cible, battleRng())));
}

/** Le jet du soin déclaré `p` (`FLOWS.soins`) ; le soigneur peut être un PNJ hors `porteurParId` : le jet se fait sans acteur live. */
const jetDuSoin = (s: Jeu, p: PendingHeal, actor: Combatant | undefined): JetPose => jetDeSoin(s, p.healerId, cibleDuTest(p.skillValue, p.difficulty), actor, p.test);

/** Issue d'un dé du soin (tiré, fixé, renversé) : le dé, +DR de réussite du soigneur combattant (`drDeReussiteDuTest`) —
 *  SOURCE UNIQUE du jet, du dé fixé et de l'inversion. */
function issueDuSoin(s: Jeu, actor: Combatant | undefined, test: TestDeSoin, tr: TestResult): TestResult {
  return tr.success && actor ? bumpSL(tr, drDeReussiteDuTest(s, actor, IDS_DU_TEST_DE_SOIN[test])) : tr;
}

/** Le patch d'une issue de dé sur un pending : son dé, son DR et son verdict. */
const patchDeLIssue = (tr: IssueDuDe): IssueDuDe => ({ roll: tr.roll, sl: tr.sl, success: tr.success });

/** Accesseur du dé fixé d'un Test de soin : lit le jet posé (sinon la cible, tant qu'il reste à forcer) et réécrit
 *  l'issue par `issueDuSoin` (le +DR de Talent compris). */
function deDuSoin<P extends PendingBase & { roll: number | null; target: number; clamped?: number; sl: DR; success: Verdict }>(test: (p: P) => TestDeSoin, aForcer: (p: P) => boolean) {
  return {
    read: (p: P): ForcedPick | null => (p.roll != null ? deDuJet({ roll: p.roll, ...cibleMesuree(p) }) : aForcer(p) ? { roll: bestForcedRoll(cibleDe(p).valeur), cible: cibleDe(p), critable: false } : null),
    write: (s: Jeu, p: P, actor: Combatant | undefined, _get: Get, tr: TestResult) => patchDeLIssue(issueDuSoin(s, actor, test(p), tr)) as Partial<P>,
    teste: (_s: Jeu, p: P) => testeDuSoin(test(p)),
  };
}

/** Le nom de l'acteur `id` du jet tel que le groupe le connaît (`nomEnVue`, #4017). */
const nomDeLActeur = (s: Jeu, id: string): PlayerText => garanti(nomEnVue(s, id), id, 'acteur du jet');
/** Le nom en vue du porteur `id`, ou son absence nommée quand il n'est plus au combat. */
const nomDuPorteurOuAbsence = (s: Jeu, id: string): PlayerText => (actorIn(s, id) ? nomDeLActeur(s, id) : nomOuAbsence(undefined, 'combattant', id));

/** Opposition FIGÉE de l'étape de cascade COURANTE (celle dont le flux `cascadeEnBande` lance les
 *  rangées) — la lecture, jamais une seconde source : `stepOpposedFreeze` (noyau/cascade.ts) décide
 *  seul de ce qu'est un freeze. `undefined` hors cascade ou sur une étape non opposée. */
function currentStepFreeze(s: Jeu) {
  const p = s.pendingCascade;
  return p ? stepOpposedFreeze(p.participants[p.cursor]) : undefined;
}

/** Ce qui ferme la validation de l'étape courante de la cascade `p` (`jetValider('cascade')`) : au bilan, les étapes
 *  jouées ; une étape qui n'est pas prête (`stepReady`), le choix qu'elle attend, sinon son jet. */
function fermetureDeLEtape(p: PendingCascade, s: Jeu): FermetureDuJet | null {
  const etape = p.participants[p.cursor];
  if (!etape) return 'etapesJouees';
  if (stepReady(etape, s)) return null;
  return stepInteraction(etape) === 'choix' ? 'choixDu' : 'jetNonLance';
}

/** La cascade `p` où chaque étape de `etapes` remplace celle de même id. */
const remplacerLEtape = (p: PendingCascade, etapes: CascadeStep[]): PendingCascade =>
  ({ ...p, participants: p.participants.map((x) => etapes.find((e) => e.id === x.id) ?? x) });

/** Lecture du dé `tr` d'une étape-Test MONO contre sa cible : seuil, ré-opposition au jet figé, sinon
 *  le Test naturel — SOURCE UNIQUE du dé choisi/fixé et de l'inversion. */
function evaluerEtape(st: CascadeStep, target: number, tr: TestResult): CascadeRoll {
  if (st.evaluation === 'seuil') return lireDeEtape(tr.roll, target, st.evaluation);
  const opp = stepOpposedFreeze(st);
  const b = bumpSL(tr, modificateurDeDRDeCascade(st));
  return opp ? opposedCascadeRoll(b, opp, target, st.base) : { ...cibleMesuree(b), roll: b.roll, target, sl: b.sl, success: b.success };
}

/** Le Test qu'une inversion vise sur une étape de cascade : la Compétence que la rangée teste (`teste`) et le contexte
 *  que l'étape déclare (`CascadeStepCore.contexte`). */
function requeteDEtape(st: CascadeStep, rangee: { teste?: CeQueTeste }): ReverseQuery {
  const t = rangee.teste;
  return { skill: t && 'skill' in t ? t.skill : undefined, ...(st.contexte ? { contexte: st.contexte } : {}) };
}

// ── Les verbes de jet du noyau : un par verbe de `VERBES_DE_JET`, le flux en premier argument ──

/** Les verbes de jet du noyau (`NOM_DU_VERBE_DE_JET`) : chacun joue son verbe sur le flux `flux` qui l'accepte
 *  (`FluxDuVerbe`), sur la rangée `pid` d'un flux à plusieurs jets (`viseUneRangee`). `jetImposerLeResultat` pose le dé
 *  `lancer` ; `jetAnnuler` et `jetValider` agissent sur la fenêtre entière, sans rangée. */
export interface VerbesDeJet {
  [NOM_DU_VERBE_DE_JET.lancer]: (flux: FluxDuVerbe<'lancer'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.relancer]: (flux: FluxDuVerbe<'relancer'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.ajouterUnDR]: (flux: FluxDuVerbe<'ajouterUnDR'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.pactiser]: (flux: FluxDuVerbe<'pactiser'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.forcerLaReussite]: (flux: FluxDuVerbe<'forcerLaReussite'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.imposerLeResultat]: (flux: FluxDuVerbe<'imposerLeResultat'>, roll: number, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.resister]: (flux: FluxDuVerbe<'resister'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.annuler]: (flux: FluxDuVerbe<'annuler'>) => void;
  [NOM_DU_VERBE_DE_JET.inverser]: (flux: FluxDuVerbe<'inverser'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.valider]: (flux: FluxDuVerbe<'valider'>) => void;
}

/** Le corps de la clôture de chaque flux qui se clôt : sa seule entrée est `jetValider`. */
export type CloturesDuJet = { readonly [F in FluxDuVerbe<'valider'>]: () => void };

/** Le geste PRÉ-ARMÉ de la Résilience avant le jet (LDB 17 l.68), encadré en un geste (`withPreRollFixedDie`) : « au
 *  lieu de lancer les dés », le forçage se passe du dé quand le flux le sait ; sinon le jet du flux tombe d'abord, par
 *  son verbe `lancer` quand il l'accepte, puis il est forcé. */
function auJetDu(h: RollFlowHandlers, flux: FlowKey, get: Get, set: Set, pid?: string): (forcer: () => boolean) => void {
  return (forcer) => {
    let sansDe = false;
    withPreRollFixedDie(get, set, () => {
      sansDe = forcer();
      if (!sansDe && fluxAccepte(flux, 'lancer')) h.lancer(get, set, pid);
    }, () => { if (!sansDe) forcer(); });
  };
}

/** Ce qui refuse le geste de jet `verbe` venu d'une frontière (JSON d'un hôte, intention d'un siège) : un flux qui
 *  ne l'accepte pas, une rangée absente sur un flux à plusieurs jets (hors `rangeeFacultative`), ou posée sur un flux à
 *  un jet ; `null` : il se joue. */
function refusDuGesteDeJet(verbe: RollVerb, flux: unknown, pid: unknown): string | null {
  if (!fluxAccepte(flux, verbe)) return t('jet.refus.gesteAbsent');
  if (typeof pid === 'string') return viseUneRangee(flux, verbe) ? null : t('jet.refus.rangee');
  return !viseUneRangee(flux, verbe) || rangeeFacultative(flux, verbe) ? null : t('jet.refus.rangee');
}

/** Les verbes de jet du noyau sur `get`/`set` : chacun refuse, et le dit, le geste que son flux n'accepte pas
 *  (`refusDuGesteDeJet`), sinon joue le handler de son flux (`FLOWS`) ; la clôture joue le corps de son flux
 *  (`clotures`) tant que le flux l'ouvre, et dit la fermeture qui attend une décision (`FERMETURES_DITES`). */
export function creerVerbesDeJet(get: Get, set: Set, clotures: CloturesDuJet): VerbesDeJet {
  const jouer = (verbe: RollVerb, flux: unknown, pid: unknown, geste: (h: RollFlowHandlers, f: FlowKey, rangee: string | undefined) => void): void => {
    const refus = refusDuGesteDeJet(verbe, flux, pid);
    if (refus) { refuserGeste(get, set, refus); return; }
    geste(FLOWS[flux as FlowKey], flux as FlowKey, pid as string | undefined);
  };
  const simple = (verbe: Exclude<RollVerb, 'lancer' | 'imposerLeResultat' | 'forcerLaReussite' | 'annuler' | 'valider'>) =>
    (flux: FlowKey, pid?: string) => jouer(verbe, flux, pid, (h, _f, rangee) => h[verbe](get, set, rangee));
  return {
    [NOM_DU_VERBE_DE_JET.lancer]: (flux, pid) => jouer('lancer', flux, pid, (h, f, rangee) => {
      if (rangee !== undefined || !rangeeFacultative(f, 'lancer')) h.lancer(get, set, rangee);
      else h.lancerSansRangee(get, set, FLOW_VERBS[f].kind === 'multi' && FLOW_VERBS[f].pidIsActor);
    }),
    [NOM_DU_VERBE_DE_JET.relancer]: simple('relancer'),
    [NOM_DU_VERBE_DE_JET.ajouterUnDR]: simple('ajouterUnDR'),
    [NOM_DU_VERBE_DE_JET.pactiser]: simple('pactiser'),
    [NOM_DU_VERBE_DE_JET.resister]: simple('resister'),
    [NOM_DU_VERBE_DE_JET.inverser]: simple('inverser'),
    [NOM_DU_VERBE_DE_JET.forcerLaReussite]: (flux, pid) => jouer('forcerLaReussite', flux, pid, (h, f, rangee) => h.forcerLaReussite(get, set, rangee, auJetDu(h, f, get, set, rangee))),
    [NOM_DU_VERBE_DE_JET.imposerLeResultat]: (flux, roll, pid) => jouer('imposerLeResultat', flux, pid, (h, _f, rangee) => h.imposerLeResultat(get, set, roll, rangee)),
    [NOM_DU_VERBE_DE_JET.annuler]: (flux) => jouer('annuler', flux, undefined, (h) => h.annuler(get, set)),
    [NOM_DU_VERBE_DE_JET.valider]: (flux) => jouer('valider', flux, undefined, (h) => {
      const fermeture = h.fermetures(get).valider;
      if (!fermeture) clotures[flux]();
      else if (FERMETURES_DITES.has(fermeture)) refuserGeste(get, set, libelleDeLaFermeture(fermeture));
    }),
  };
}


/** Spec PARTAGÉE des Tests d'équipage MULTI (MDG 14) : un jet PAR RÔLE tenu (`rollCrewRole`), Résilience
 *  = DR max du contributeur (`forceCrewRole`), Chance « +1 DR » sur SON jet. Consommée par les flux jumeaux
 *  (manœuvre / bordée) — la spec n'est écrite qu'UNE fois. */
function crewRoleFlowSpec<P extends import('./rollFlowFactory').PendingBase & { shipId: string; participants: ShipManeuverParticipant[] }>(
  key: 'pendingShipManeuver' | 'pendingShipBattery',
): import('./rollFlowFactory').RollFlowSpec<P, ShipManeuverParticipant> {
  const die = roll3Die<ShipManeuverParticipant, P>((s: Jeu & Partial<CatalogueDeLaPartie>, r, actor) => testeDuRole(r, actor, catalogueDu(s)));
  const critiquesDuNavire = (s: Jeu, p: P) => inBattleId(s.battle, p.shipId)?.critEntriesSuffered;
  return {
    key,
    multi: { slots: (p) => p.participants, idOf: (r) => r.id, replace: (p, parts) => ({ ...p, participants: parts }) },
    rolled: (r) => !!r.result,
    die: {
      ...die,
      write: (s, r, actor, get, tr, p) => {
        const { catalogue: cat } = get();
        const sujet = testeDuRole(r, actor, cat);
        const dr = sujet && 'skill' in sujet && sujet.skill ? drDuCritiqueDeNavire(critiquesDuNavire(s, p), sujet.skill.id, cat) : 0;
        return die.write(s, r, actor, get, bumpSL(tr, dr), p);
      },
    },
    actor: (s, r) => porteurParId(s, r.id),
    clotures: { annuler: 'toujours' },
    caps: { forcer: true },
    resolve: (s, r, actor, get, forced, p) => {
      if (!actor || !p || refusSansJet(r) != null) return null; // LDB 09 l.30 ; #2588 Q1
      const critiques = critiquesDuNavire(s, p);
      if (!forced) return rollCrewRole(actor, r.roleId, r.navigation, battleRng(), r.cumul, r.sense, critiques, get().catalogue);
      const rr = forceCrewRole(actor, r.roleId, r.navigation, r.cumul, r.sense, critiques, get().catalogue);
      return rr ? { result: rr } : null;
    },
    outcome: (r) => cleanRollOutcome(r.result), // d100 propre réussi (LDB 12 l.25-28)
    // Chance « +1 DR » sur CE contributeur (LDB 17 l.24).
    bonus: { derive: (_s, r) => bumpResultSL(r) },
  };
}

/** Ce que teste le rôle d'équipage `r` tenu par `crew` : la Compétence que `crewRoleValue` retient (la même que son jet).
 *  MDG 14 */
function testeDuRole(r: ShipManeuverParticipant, crew: Combatant | undefined, cat: Catalogue): CeQueTeste | undefined {
  const role = entreeDe('crewRoles', r.roleId, cat);
  const used = crew && role ? crewRoleValue(crew, role, r.navigation, r.sense, cat).used : undefined;
  return used && { skill: used };
}

/** Une Activité/Scène de bataille est-elle GAGNÉE ? Test COMBINÉ (l.75/102) : `full` seulement — un
 *  `partial` (skill-1 réussie mais skill-2 ratée) est un ÉCHEC GLOBAL RAW (LDB 12 l.206). Tenue (l.161,
 *  Test opposé) et cas simple → le `success` du résolveur (tenue : `holdVerdict` / réussite numérique).
 *  Gouverne le GARDE de la Résilience (rien à forcer si déjà gagné), en écho au `failed` du flux `activite`. */
function activityWon(p: PendingActivity): boolean {
  return p.combinedLevel != null ? p.combinedLevel === 'full' : p.success;
}

const politiqueDActivite = (s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingActivity): TestPolicy | undefined =>
  p.battle ? getTestPolicy(catalogueDu(s)) : undefined;

/** Verdict du Test OPPOSÉ de « Tenez votre position » (ADE II 8 l.161 : « l'ennemi effectue un Test
 *  opposé contre les Personnages ») : `resolveOpposed` est le SEUL juge (LDB 12 l.160) entre le jet du
 *  PJ et le jet FIGÉ de l'ennemi. `held` = l'ennemi ne l'emporte pas ; `enemySL` = DR net de l'ennemi
 *  (positif = il progresse), cumulé en Point de rupture. SOURCE UNIQUE des trois sites (1ᵉʳ jet, dé
 *  choisi, Chance « +1 DR »).
 *  Les DEUX `base` sont les valeurs NUES POSÉES par l'opener (`skillBase` = Niveau de Compétence du
 *  PJ au sens `LDB 09 l.17` — ni État, ni Encombrement, ni passif, ni Soutien ; `enemyBase` = Puissance
 *  de l'armée hors bonus de tenue) : ce site les LIT, il n'en dérive aucune. Une nue absente (save
 *  antérieure aux champs) fait retomber les DEUX camps sur leurs cibles (tout-ou-rien d'`openValues`). */
function holdVerdict(p: PendingActivity & ActivityOppositionOn, jet: IssueDuDe, policy: TestPolicy | undefined): { held: Verdict; enemySL: number } {
  const et = evaluateTest(p.enemyRoll, cibleDuTest(p.enemyValue, undefined, undefined, policy), p.enemyBase, policy);
  const pj = { roll: jet.roll, target: p.target, base: p.skillBase, success: jet.success, sl: jet.sl, isDouble: false };
  return { held: opposedBranchSuccess(resolveOpposed(et, pj)), enemySL: et.sl - jet.sl };
}

/** Lecture d'un Test COMBINÉ d'Activité `c` (LDB 12 l.206), au plancher de DR de la Résilience quand il est forcé
 *  (`resilience`, LDB 17 l.68). */
function lireLeCombine(c: CombinedTestResult, resilience = false): Partial<PendingActivityFields> {
  const plancherActif = resilience && c.level === 'full';
  const plancher = (t: TestResult): TestResult => (plancherActif && t.sl < 1 ? bumpSL(t, 1 - t.sl) : t);
  return {
    roll: c.roll,
    ...cibleMesuree(plancher(c.a)),
    sl: plancher(c.a).sl,
    success: c.a.success,
    sl2: plancher(c.b).sl,
    success2: c.b.success,
    combinedLevel: c.level,
  };
}

/** Le second Test d'une Activité COMBINÉE (LDB 12 l.206), jeté sur le dé du premier. */
const secondTestDuCombine = (p: PendingActivity): JetDeTest => ({ porteur: p.heroId, teste: garanti(p.teste2, p.heroId, 'second Test du combiné') });

/** Lecture du dé `tr` d'une Activité : COMBINÉ (LDB 12 l.206 : UN dé confronté à DEUX valeurs), OPPOSÉ de
 *  « Tenez votre position » (l'ennemi garde son jet FIGÉ, seul le DR net se recalcule), sinon simple —
 *  SOURCE UNIQUE du dé choisi/fixé et de l'inversion. */

function lireDeDActivite(
  p: PendingActivity,
  tr: Omit<TestResult, 'isDouble'>,
  policy: TestPolicy | undefined,
): Partial<PendingActivityFields> {
  if (p.ligne2) return lireLeCombine(combinerLesTests(tr.roll, hydrateTR(tr), jeterLeDe(secondTestDuCombine(p), tr.roll, cibleDe(p.ligne2), undefined, policy)));
  if (p.battle === 'round' && p.enemyValue != null) {
    const v = holdVerdict(p, { roll: tr.roll, sl: tr.sl, success: tr.success }, policy);
    return { roll: tr.roll, sl: tr.sl, success: v.held, enemySL: v.enemySL };
  }
  return { roll: tr.roll, ...cibleMesuree(tr), sl: tr.sl, success: tr.success };
}

// ── Fabriques d'ISSUE CANONIQUE (cf. `TestOutcome`) — les DEUX formes récurrentes, écrites UNE fois.
//    Chaque flux passe SON champ de résultat ; les cas particuliers (attaque/opposition/DR de Course/
//    Focalisation…) gardent leur `outcome` explicite en dessous. ──

/** Choke-point PARTAGÉ du scellement (#275 Décision 2) : reconstruit l'issue exigée par `TestOutcome.seal` depuis les
 *  formes hétérogènes de résultat des flux. `detail` transite TEL QUEL quand le flux
 *  possède un vrai `RollBreakdown` (attaque/défense/piétinement…) — jamais fabriqué de toutes pièces. */
const sealOutcome = (won: boolean, sl: number, roll = 0, target = 0, detail?: RollBreakdown): TestOutcome =>
  TestOutcome.seal({ roll, target, success: won, sl }, detail);

/** Issue d'un Test dont le résultat est déjà un `{ success, sl }` (jet simple ou opposé résolu) : la
 *  réussite RÉELLE + son Degré. Couvre défense/désengagement/agrippe/battement/manœuvre/psy/dissipation… */
const testOutcome = (r: { roll?: number; target?: number; success?: boolean; sl?: number } | null | undefined): TestOutcome =>
  sealOutcome(!!r?.success, r?.sl ?? 0, r?.roll ?? 0, r?.target ?? 0);

/** Issue d'un Test dont on lit le d100 BRUT (réussite propre = `evaluateTest`, LDB 12 l.25-28) + son DR — les
 *  flux qui gatent la Chance sur le jet propre (soin/rechargement/évaluation/marchandage/corruption…). */
const rollOutcome = (r: ({ roll?: number | null; sl?: number | null; target?: number } & Omit<CibleMesuree, 'target'>) | null | undefined): TestOutcome =>
  r?.roll != null
    ? sealOutcome(evaluateTest(r.roll, cibleBrute({ ...r, roll: r.roll, target: r.target ?? 0 })).success, r.sl ?? 0, r.roll, r.target ?? 0)
    : sealOutcome(false, r?.sl ?? 0, 0, r?.target ?? 0);

/** Issue d'un Test dont le résultat est un `{ roll, target, sl }` SANS champ `success` (réussite propre
 *  = `evaluateTest`, LDB 12 l.25-28) : incantation, enfoncement de porte, Test d'équipage — un résultat absent = échec. */
const cleanRollOutcome = (r: ({ roll: number; sl?: number } & CibleMesuree) | EchecSansJet | null | undefined): TestOutcome =>
  estJete(r) ? sealOutcome(evaluateTest(r.roll, cibleBrute(r)).success, r.sl ?? 0, r.roll, r.target) : sealOutcome(false, 0);

/** Réussite forcée d'un Test BINAIRE (Résilience « Je ne faillirai pas ! », LDB 17 l.68) : le jet rangé
 *  forcé — avant le jet (dé 01, contre `cible`, la cible AVANT bornage du Test du flux), ou après un échec
 *  (réussite au DR courant, planché à 0, contre la cible du jet posé) — ou `null` si le Test est DÉJÀ
 *  réussi. Construit par `forcedTR` sur le jet `jet`, qui borne et mesure. Partagé par Frénésie/Approche/Bénédiction (sur
 *  `p.result`) et Fuir (sur le `jet` de son slot). */
const forcedBinarySuccess = (jet: JetDeTest, r: ({ success?: boolean; roll?: number; sl?: number } & Partial<CibleMesuree>) | null | undefined, cible: Cible) => {
  if (r?.success) return null;
  const posee = r?.roll != null && r.target != null ? cibleBrute({ ...r, roll: r.roll, target: r.target }) : null;
  return jetPose(forcedTR(jet, r?.roll ?? 1, posee ?? cible, Math.max(r?.sl ?? 0, 0)));
};

/** Réussite forcée BINAIRE d'un flux dont le jet vit sous `result` (Frénésie/Approche/Bénédiction) :
 *  `{ result }` ou `null` si le Test est DÉJÀ réussi — l'emballage `result` partagé par les 3 branches `if (forced)`. */
const forcedBinaryResult = (jet: JetDeTest, r: Parameters<typeof forcedBinarySuccess>[1], cible: Cible) => {
  const f = forcedBinarySuccess(jet, r, cible);
  return f ? { result: f } : null;
};

/** Slots de la phase « Fuir » après un commit : le Test `fuite` n'est dû QUE si le coup dans le dos
 *  a fait perdre des PB (LDB 15 l.66) — une fois le coup résolu sans Blessure, son slot est retiré
 *  (plus de rangée morte dans la modale, plus rien à lancer avant « Appliquer »). */
const prunedFleeSlots = (slots: FleeSlot[]): FleeSlot[] => {
  const bs = slots.find((s): s is FleeBackstabSlot => s.kind === 'backstab');
  if (!bs?.result) return slots; // coup pas encore résolu : on ne présume rien
  return bs.result.hit && (bs.result.woundsLost ?? 0) > 0 ? slots : slots.filter((s) => s.kind !== 'touche');
};

/** Chance « +1 DR » d'un slot dont le jet vit sous `result` (`{ …, sl }`, jamais opposé) : `bumpSL` du seul
 *  DR, `success`/`roll` INTACTS (LDB 17 l.24 ; succès du Test : LDB 12 l.11).
 *  `null` = pas encore lancé (rien à améliorer). Partagé par les flux `result` NON opposés (Test d'équipage /
 *  Test Étendu / cascade simple) dont le `bonus.derive` répétait `{ result: { ...r.result, sl: r.result.sl + 1 } }`. */
const bumpResultSL = <R extends Omit<JetPose, 'success'>>(slot: { result?: R | EchecSansJet | null }): { result: Exclude<R, EchecSansJet> } | null =>
  estJete(slot.result) ? { result: bumpSL(slot.result) } : null;

/** Lentille PARTAGÉE des Tests PLATS (le jet vit au niveau du pending : `roll`/`target`/`sl`/`success`) —
 *  `actorTR` reconstruit le TestResult, `applyRoll` re-projette roll/sl/success (identiques d'un flux à
 *  l'autre) ; seuls `dieTarget` (cible du dé forcé ; `null` = déjà réussi → rien à forcer) et ce que le jet teste
 *  (`teste`) varient. Soin/Chirurgie/Rechargement/Évaluation. Chance « +1 DR » par `bumpSL` (success intact),
 *  Résilience LDB 17 l.68. */
const flatRollLens = <P extends import('./rollFlowFactory').PendingBase & { roll: number | null; target: number; clamped?: number; sl: DR; success: Verdict }>(
  dieTarget: (p: P) => Cible | null,
  teste: (p: P, actor: Combatant, cat: Catalogue) => CeQueTeste,
): RollFlowLens<P> => ({
  actorTR: (p) => p.roll != null ? hydrateTR({ roll: p.roll, ...cibleMesuree(p), success: p.success, sl: p.sl }) : null,
  applyRoll: (_s, _slot, _actor, _get, tr) => ({ roll: tr.roll, sl: tr.sl, success: tr.success } as Partial<P>),
  dieTarget,
  teste: (s, p, actor) => teste(p, actor, catalogueDu(s)),
});

/** Lentille PARTAGÉE des Tests dont le jet vit sous `p.result` (`{ roll, target, sl, success }`) — même
 *  `actorTR`/`applyRoll` que `flatRollLens` mais imbriqués sous `result` ; seuls `dieTarget` et `teste` varient
 *  (Chanson/Dissipation). */
const resultRollLens = <P extends import('./rollFlowFactory').PendingBase & { result: JetPose | null | undefined }>(
  dieTarget: NonNullable<RollFlowLens<P>['dieTarget']>,
  teste: CeQueTeste,
): RollFlowLens<P> => ({
  actorTR: (p) => p.result ? hydrateTR(p.result) : null,
  applyRoll: (_s, _slot, _actor, _get, tr) => ({ result: jetPose(tr) } as Partial<P>),
  dieTarget,
  teste: () => teste,
});

/** L'action engagée (le Test opposé qui EST l'Action, ou la Fuite) ne se renonce plus : le refus dit qui l'a engagée. */
const refusDeRenoncer = (s: Jeu, porteurId: string): string =>
  t('jet.refus.renoncerEngage', { name: nomDuPorteurOuAbsence(s, porteurId) });

/** Fabrique PARTAGÉE des Tests opposés BINAIRES (issue success/tie/fail) où SEUL le jet de l'ACTEUR se
 *  (re)joue tandis que le foe reste FIGÉ — le jet de l'acteur est l'« attaquant » du Test opposé
 *  (`resolveOpposed`/`disengageOutcome`). Désengagement (Esquive), Au Contact (Corps à corps), Empoignade
 *  (Force), Distraire (Athlétisme) : ces flux ne différaient QUE par le champ du jet acteur, la fonction
 *  de jet et le champ du foe figé (les commentaires les appelaient « CALQUE EXACT »). Chance « +1 DR »
 *  re-oppose (lentille `bumpSL`) ; Résilience « Je ne faillirai pas ! » = l'emporter (issue 'reussite'). */
function opposedBinaryFlow<P extends import('./rollFlowFactory').PendingBase & { result: IssueOpposee | null }>(cfg: {
  key: RollFlowSpec<P>['key'];
  actorId: (p: P) => string;
  rollActor: (s: Jeu & Partial<CatalogueDeLaPartie>, actor: Combatant) => TestResult;
  /** Ce que teste le jet de l'ACTEUR, le même sujet que `rollActor`. */
  teste: (actor: Combatant, s: Jeu & Partial<CatalogueDeLaPartie>) => CeQueTeste;
  /** Jet de l'ACTEUR : lecture (`p.def` — Désengagement/Au Contact/Empoignade ; `p.atk` — Distraire) et pose. */
  actorTR: (p: P) => TestResult | null | undefined;
  putActorTR: (tr: TestResult) => Partial<P>;
  /** Jet FIGÉ du foe (`p.atk` ; `p.defRoll` pour Distraire). */
  foeTR: (p: P) => TestResult | null | undefined;
  /** Le jet a-t-il été lancé ? Défaut : le jet de l'acteur est posé. */
  rolled?: (p: P) => boolean;
  /** Refus de l'annulation (`RollFlowSpec.refusDAnnuler`). */
  refusDAnnuler?: RollFlowSpec<P>['refusDAnnuler'];
  /** Garde et patch du jet INITIAL (phase ouverte au jet), `null` quand le jet est refusé ; absent, le jet se
   *  joue dès que le foe a jeté. Le jet lui-même reste `rollActor` + `opposedPatch`. */
  ouvrirLeJet?: (s: Jeu & Partial<CatalogueDeLaPartie>, p: P) => Partial<P> | null;
}): RollFlowHandlers {
  const opposedPatch = (p: P, tr: TestResult): Partial<P> => {
    const foe = cfg.foeTR(p)!; // présent sur tous les chemins (resolve garde `foeTR != null` ; applyRoll = post-jet)
    return { ...cfg.putActorTR(tr), result: disengageOutcome(resolveOpposed(tr, foe).winner) } as Partial<P>;
  };
  return makeRollFlow<P>({
    key: cfg.key,
    ...(cfg.refusDAnnuler ? { refusDAnnuler: cfg.refusDAnnuler } : {}),
    ...(cfg.ouvrirLeJet ? {
      onRoll: (get: Get, set: Set, p: P) => {
        const s = get(); const ouverture = cfg.ouvrirLeJet!(s, p); const actor = porteurParId(s, cfg.actorId(p));
        if (!ouverture || !actor || cfg.foeTR(p) == null) return;
        set({ [cfg.key]: { ...p, ...ouverture, ...opposedPatch(p, cfg.rollActor(s, actor)) } } as PatchDeFlux);
      },
    } : {}),
    rolled: cfg.rolled ?? ((p) => cfg.actorTR(p) != null),
    actor: (s, p) => porteurParId(s, cfg.actorId(p)),
    caps: { forcer: true },
    resolve: (s, p, actor) => (actor && cfg.foeTR(p) != null ? opposedPatch(p, cfg.rollActor(s, actor)) : null),
    outcome: (p) => testOutcome(cfg.actorTR(p)),
    perdu: (p) => p.result != null && p.result !== 'reussite',
    lens: {
      actorTR: (p) => cfg.actorTR(p) ?? null,
      applyRoll: (_s, slot, _actor, _get, tr) => opposedPatch(slot, tr),
      // LDB 17 l.68 : « S'il s'agit d'un Test opposé, vous l'emportez avec au moins DR +1 ». Le dé CHOISI
      // au titre de la Résilience passe par le socle : sans ce plancher, la ré-opposition contre le jet
      // FIGÉ de l'adversaire DÉTRUIRAIT la réussite déjà payée par le point.
      // `cancelled:false` STRUCTUREL : le foe est figé, aucun verbe ne lui ouvre de forçage (#1000).
      floorSL: (p) => plancherOpposeForce(cfg.foeTR(p)?.sl ?? 0, false),
      forceWin: (slot, _actor, tr) => (slot.result && tr ? ({ result: 'reussite' } as Partial<P>) : null),
      teste: (s, _p, actor) => cfg.teste(actor, s),
    },
  });
}

/**
 * Cœur PARTAGÉ du jet d'un Test SIMPLE (jet vs cible unique, LDB 12) : `rollTest(jet, valeur, Difficulté, rng)`
 * → le TestResult à 4 champs `{roll,target,sl,success}` (ou `null` sans acteur live). `value` lit le pending +
 * l'acteur ; `difficulty` fixe ou fonction du pending ; `teste` dit ce que le jet teste, le sujet que la lentille
 * du flux déclare aussi ; le dé est celui du RNG de bataille (`battleRng()`, semé par l'hôte). Les poses
 * ci-dessous (FLAT / `result`) ne diffèrent QUE par l'ENDROIT où elles rangent ce résultat : un Test DÉCLARE sa
 * valeur et sa Difficulté — il n'a PAS à re-coder sa résolution. Cf. `opposedBinaryFlow` pour les Tests OPPOSÉS.
 */
function simpleRoll<P extends PendingBase>(
  p: P, actor: Combatant | undefined,
  value: (p: P, actor: Combatant) => number,
  difficulty: Difficulty | ((p: P) => Difficulty),
  teste: (p: P, actor: Combatant, cat: Catalogue) => CeQueTeste,
  cat: Catalogue,
): JetPose | null {
  if (!actor) return null;
  const difficulte = typeof difficulty === 'function' ? difficulty(p) : difficulty;
  return jetPose(rollTest({ porteur: actor.id, teste: teste(p, actor, cat) }, value(p, actor), difficulte, battleRng(), 0, getTestPolicy(cat)));
}

/** Chemin NORMAL d'un Test simple, jet APLATI au niveau du pending. Un flux à branche `forced`/`bonus`
 *  garde ces branches et ne délègue QUE son chemin normal. Cast large : les pendings portent ces champs
 *  sous des formes hétérogènes (certains `target`/`sl` optionnels — PendingCorruption) → un `P` étroit les
 *  exclurait ; la contrainte de forme est portée par le flux. */
const simpleTestResolve = <P extends PendingBase>(
  value: (p: P, actor: Combatant) => number,
  difficulty: Difficulty | ((p: P) => Difficulty),
  teste: (p: P, actor: Combatant, cat: Catalogue) => CeQueTeste,
) => (s: Jeu & Partial<CatalogueDeLaPartie>, p: P, actor: Combatant | undefined): Partial<P> | null =>
  simpleRoll(p, actor, value, difficulty, teste, catalogueDu(s)) as unknown as Partial<P> | null;

/** Idem mais le jet vit sous `result` (même distinction FLAT vs `result` que `flatRollLens`/`resultRollLens`). */
const simpleTestResultResolve = <P extends PendingBase>(
  value: (p: P, actor: Combatant) => number,
  difficulty: Difficulty | ((p: P) => Difficulty),
  teste: CeQueTeste,
) => (s: Jeu & Partial<CatalogueDeLaPartie>, p: P, actor: Combatant | undefined): Partial<P> | null => {
  const r = simpleRoll(p, actor, value, difficulty, () => teste, catalogueDu(s));
  return r ? ({ result: r } as unknown as Partial<P>) : null;
};

/**
 * ADAPTATEURS DE FORME de l'ACCESSEUR DE DÉ (`RollFlowSpec.die`) — un flux déclare SA forme, jamais une
 * résolution : l'évaluation d'un dé saisi vit dans `makeRollFlow`. Trois formes couvrent le catalogue,
 * les mêmes que celles des lentilles : jet sous `result`, jet APLATI sur le pending, jet d'un
 * PARTICIPANT. Un flux à `lens` n'a rien à déclarer (le socle dérive l'accesseur de `actorTR`/`applyRoll`).
 */
type Die4 = Pick<JetPose, 'roll' | 'success'> & Partial<Pick<JetPose, 'sl' | 'target' | 'clamped'>>;
const pick4 = (d: { roll: number; target?: number; clamped?: number } | null | undefined): ForcedPick | null =>
  (d && d.target != null ? deDuJet({ roll: d.roll, target: d.target, clamped: d.clamped }) : null);

/** Jet rangé sous `result` (4 champs), qui teste `teste`. */
const resultDie = <P extends PendingBase & { result?: Die4 | null }>(teste: (p: P) => CeQueTeste) => ({
  read: (p: P) => pick4(p.result),
  write: (_s: Jeu, _p: P, _a: Combatant | undefined, _g: Get, tr: TestResult) => ({ result: jetPose(tr) } as Partial<P>),
  teste: (_s: Jeu, p: P) => teste(p),
});

/** Le `TestResult` ENTIER vit sous `roll` (Récupération d'État, Marchandage), et teste `teste`. La valeur NUE du jet
 *  voyage avec le dé (`ForcedPick.base`) : un dé CHOISI ou FIXÉ la reconduit au lieu de la perdre
 *  (départage d'un Test opposé, LDB 12 l.160). */
const trDie = <P extends PendingBase & { roll?: TestResult | null }>(teste: (p: P) => CeQueTeste) => ({
  read: (p: P) => (p.roll ? deDuJet(p.roll) : null),
  write: (_s: Jeu, _p: P, _a: Combatant | undefined, _g: Get, tr: TestResult) => ({ roll: tr } as Partial<P>),
  teste: (_s: Jeu, p: P) => teste(p),
});

/** Jet d'un PARTICIPANT rangé sous `result` à 3 champs ({roll,target,sl}), qui teste `teste` — le socle re-dérive le DR. */
const roll3Die = <Slot extends PendingBase & { result?: ({ roll: number; sl: number } & CibleMesuree) | EchecSansJet | null }, P extends PendingBase>(
  teste: NonNullable<RollFlowSpec<P, Slot>['die']>['teste'],
) => ({
  read: (r: Slot) => (estJete(r.result) ? deDuJet(r.result) : null),
  write: (_s: Jeu, _r: Slot, _a: Combatant | undefined, _g: Get, tr: TestResult) =>
    ({ result: { roll: tr.roll, sl: tr.sl, ...cibleMesuree(tr) } } as unknown as Partial<Slot>),
  teste,
} as NonNullable<RollFlowSpec<P, Slot>['die']>);

/** Issue du Test de scène `p` depuis son issue d'avant l'outil `avant` : les lignes de l'outil du porteur (`p.itemUid`,
 *  `lignesDuTestRateALObjet`, LDB 60 l.22, l.58) au Test raté au seuil, puis le seuil `requireSL` (`auDRRequis`).
 *  SOURCE UNIQUE de l'issue d'un dé (`issueDuDeDuTest`) et de la Chance. */
function issueApresLOutil(p: PendingTest, actor: Combatant | undefined, avant: TestResult, cat: Catalogue): Pick<PendingTest, 'sl' | 'success' | 'modsDR'> {
  const outil = p.itemUid ? actor?.items?.find((i) => i.uid === p.itemUid) : undefined;
  const lignes = lignesDuTestRateALObjet(outil, auDRRequis(avant, p.requireSL), cat);
  const apres = bumpSL(avant, sommeDesModificateursDR(lignes));
  return { sl: apres.sl, success: auDRRequis(apres, p.requireSL), modsDR: lignes.length ? lignes : undefined };
}

/** Issue d'avant l'outil d'un dé `d` du Test de scène `p` : +DR de réussite (`drDeReussiteDuTest`, LDB 10) sur un d100
 *  réussi, Capricieux (MSRC 15 l.149-159). */
const avantLOutil = (s: Jeu, p: PendingTest, actor: Combatant | undefined, d: TestResult): TestResult =>
  bumpSL(d, (d.success && actor ? drDeReussiteDuTest(s, actor, p.sujet ?? {}) : 0) + (p.capriciousDR ?? 0));

/** Issue EFFECTIVE d'un dé `d` du Test de scène `p` (évalué contre `p.target`) — SOURCE UNIQUE du jet naturel, du dé
 *  imposé et de l'inversion : issue d'avant l'outil (`avantLOutil`), puis l'outil et le seuil (`issueApresLOutil`). */
function issueDuDeDuTest(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingTest, actor: Combatant | undefined, d: TestResult) {
  return { roll: d.roll, ...issueApresLOutil(p, actor, avantLOutil(s, p, actor, d), catalogueDu(s)), isDouble: d.isDouble };
}

/** Issue d'une réussite FORCÉE (LDB 17 l.68) du Test de scène `p` sur le dé `d` (son évaluation naturelle contre
 *  `p.target`) — SOURCE UNIQUE du dé par défaut de la Résilience et du dé qu'on choisit après elle : DR d'avant l'outil
 *  du d100 réussi (`avantLOutil`), au moins le seuil `requireSL` et 1. */
function issueForceeDuTest(s: Jeu, p: PendingTest, actor: Combatant | undefined, d: TestResult) {
  const avant = avantLOutil(s, p, actor, reussiteForcee(d.roll, cibleDe(p), d.sl));
  const force = bumpSL(avant, Math.max(avant.sl, p.requireSL, 1) - avant.sl);
  return { roll: d.roll, sl: force.sl, success: force.success, modsDR: undefined, isDouble: d.isDouble };
}

/** Jet APLATI sur le pending du Test de scène, qui teste son sujet : le dé imposé s'écrit par son issue effective
 *  (`issueDuDeDuTest`), le dé choisi après la Résilience par son issue forcée (`issueForceeDuTest`). Sans sujet (Test
 *  d'équipage), le dé n'est pas un Test du porteur (`jetDuDe` nul). */
const deDuTest = {
  read: (p: PendingTest) => (p.roll != null ? pick4({ roll: p.roll, target: p.target, clamped: p.clamped }) : null),
  write: (s: Jeu, p: PendingTest, actor: Combatant | undefined, _g: Get, tr: TestResult): Partial<PendingTest> => {
    return { ...jetPose(tr), ...issueDuDeDuTest(s, p, actor, tr) };
  },
  resilience: (s: Jeu, p: PendingTest, actor: Combatant | undefined, _g: Get, tr: TestResult): Partial<PendingTest> =>
    ({ ...jetPose(tr), ...issueForceeDuTest(s, p, actor, evaluateTest(tr.roll, cibleDe(p))) }),
  teste: (_s: Jeu, p: PendingTest) => designeDuSujet(p.sujet),
};

/** Le refus du jet du tombant `pid` (`null` s'il se joue maintenant) : pas avant que chaque tombant ait déclaré
 *  (`phaseDeChute`), ni pour qui saute sans Test. */
function refusDuJetDeChute(s: Jeu, pid: string): string | null {
  const p = s.pendingFall;
  const part = p?.participants.find((x) => x.id === pid);
  if (!p || !part) return null;
  if (phaseDeChute(p) === 'choix') return refusDesDeclarationsDues(s, p);
  return part.attempt === true ? null : t('fall.refus.sansTest', { tombant: tombantsNommes(s, [part]) });
}

/** Patch d'un jet d'incantation qui remplace `result` : le budget de Surincantation a changé, l'allocation
 *  retombe (`overcastReset`) et le moteur la refait pour le lanceur qu'il conduit (`surincantationDuMoteur`). */
function castRelance(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast, result: CastResult): Partial<PendingCast> {
  const caster = porteurParId(s, p.casterId);
  const cat = catalogueDu(s);
  const spell = effectiveSpellOf(p, cat);
  const plan = caster && spell ? surincantationDuMoteur(s, p, caster, spell, result, p.critChoice) : {};
  return { result, ...overcastReset(), ...plan };
}

/** Le jet d'incantation `p` de `actor` réécrit au Test naturel `tr` (dé choisi, fixé ou inversé), ses modificateurs propres
 *  recomptés ; `null` sans cible, sort ou jet. */
function jetDIncantationReecrit(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast, actor: Combatant, tr: TestResult): Partial<PendingCast> | null {
  const t = actorIn(s, p.targetId); const spell = effectiveSpellOf(p, catalogueDu(s));
  if (!t || !spell || !p.result) return null;
  const { sl } = withCastTestDRMods(actor, 'incantation', tr, { spell, sea: seaMagicContext(s) }, catalogueDu(s));
  return castRelance(s, p, rederiveCastSL(actor, t, spell, { ...p.result, roll: tr.roll, sl }, p.missile, 0, catalogueDu(s)));
}

/** Table dont chaque entrée se CONSTRUIT au premier accès, puis se fige à sa valeur. `FLOWS`
 *  n'appelle donc aucune fabrique au chargement : un module en cycle d'import avec
 *  `rollFlowFactory` peut être chargé en premier (#3058). */
function paresseux<T extends Record<string, () => unknown>>(fabriques: T): { readonly [K in keyof T]: ReturnType<T[K]> } {
  const table = {} as { [K in keyof T]: ReturnType<T[K]> };
  for (const cle of Object.keys(fabriques) as (keyof T & string)[]) {
    Object.defineProperty(table, cle, {
      enumerable: true,
      configurable: true,
      get() {
        const valeur = fabriques[cle]();
        Object.defineProperty(table, cle, { value: valeur, enumerable: true, configurable: false, writable: false });
        return valeur;
      },
    });
  }
  return table;
}

/** Pourquoi l'Annuler d'avant le jet est refusé, `null` s'il est offert : la 2ᵉ frappe d'un Maniement de deux armes
 *  (LDB 10 l.767-773) ; une Charge dont la cible a répondu (LDB 15 l.35 ; LDB 10 l.500). Lu par `refusDAnnuler` et par
 *  la fenêtre (`fenetreDAttaque`). */
export function refusDAnnulerLAttaque(pa: PendingAttack): string | null {
  if (pa.result) return null;
  if (pa.dualSecond) return t('cs.secondCoupImpose');
  if (pa.fromCharge && !pa.chargeUndo) return t('cs.chargeEngagee');
  return null;
}

/** Ce que teste le Test Étendu `p` : sa Compétence, sinon sa Caractéristique. LDB 12 l.42 */
const testeDuTestEtendu = (p: PendingExtendedTest): TestDesigne => designeGaranti({ skill: p.skill, characteristic: p.characteristic }, p.actorId);

/** Test de Force Mentale contre une Bénédiction de Protection — LDB 41 l.142. */
const JET_DE_PROTECTION = { test: { characteristic: 'force-mentale' }, difficulty: 'accessible' } as const;

/** Ligne du Test de Protection (`rollLine`), lue par le résolveur `ward` et par `WardModal`. LDB 41 l.142. */
export function ligneDeProtection(actor: Combatant, cat: Catalogue = catalogueDuProcessus()): RollLineParts {
  return rollLine({ actor, ...JET_DE_PROTECTION }, cat);
}

/** Ligne du Test `test` que nomme une fiche (`testDeRegle`), sur l'acteur vivant : lue par le résolveur et par la
 *  fenêtre de la Course, de l'Approche, de la Chute, de la Fuite et de la Corruption. */
export function ligneDuTestNomme(actor: Combatant, test: TestNomme, cat: Catalogue = catalogueDuProcessus()): RollLineParts {
  return rollLine({ actor, test, difficulty: test.difficulty }, cat);
}

/** Ce que teste la Focalisation de `actor` pour `spell` (`focalisationTestee`, le sujet de `resolveFocus`) ; `undefined`
 *  sans la Compétence, qui n'a pas de jet. LDB 46 l.130 */
function testeDeFocalisation(actor: Combatant, spell: SpellLike): TestDesigne | undefined {
  const skill = focalisationTestee(actor, spell);
  return skill ? { skill } : undefined;
}

/** Ce que teste le Rechargement `p` de `actor` : Projectiles avec l'arme rechargée (`attackTestOf`, le sujet du
 *  Soutien de `jetDeRecharge`). LDB 62 l.335 */
const testeDuRechargement = (p: PendingReload, actor: Combatant, cat: Catalogue): TestDesigne => attackTestOf(actor, armeDuJetDeRecharge(p, actor), 'distance', { cat });

/** Ce que teste l'Évaluation `p` : Évaluation, ou Intuition en Détection (`APPRAISE_SKILL`). LDB 59 l.41 ; LDB 10 l.336 */
const testeDEvaluation = (p: PendingAppraise): TestDesigne => designeGaranti(APPRAISE_SKILL[p.mode ?? 'evaluation'], p.actorId);


/** Test d'Initiative de la personne au moteur. MDG 12 l.326-328 */
const TEST_DE_LA_FUITE_DE_VAPEUR: TestDesigne = { characteristic: 'initiative' };

/** Test de Dextérité de la main ensanglantée. AA 07 l.117 */
const TEST_DE_LA_MAIN: TestDesigne = { characteristic: 'dexterite' };

/** La Caractéristique de l'attaque de créature que la manœuvre `p` active (CT par défaut). LDB 85 */
const statDeManoeuvre = (actor: Combatant, p: PendingManeuver, cat: Catalogue) => attaqueDeCle(actor.traits ?? [], p.attaque, cat)?.stat ?? 'capacite-de-tir';

/** Test de Force Mentale d'entrée en Frénésie — LDB 21 l.31. */
const TEST_DE_FRENESIE = { characteristic: 'force-mentale' } as const;

/** LDB 21 l.31 */
export function ligneDeFrenesie(actor: Combatant, cat: Catalogue = catalogueDuProcessus()): RollLineParts {
  return rollLine({ actor, test: TEST_DE_FRENESIE, difficulty: difficulteDEntreeEnFrenesie(cat) }, cat);
}

/** L'entrée du Test d'entrée en Frénésie `r` de `actor`, pour un jet qu'aucune surface n'a montré. LDB 21 l.31 */
export function entreeDuJetDeFrenesie(actor: Combatant, r: NonNullable<PendingFrenzy['result']>, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal {
  const ligne = ligneDeFrenesie(actor, cat);
  return {
    sorte: 'jet',
    camp: campDuJet(nomDe(actor), { teste: TEST_DE_FRENESIE, difficulte: ligne.difficulty }, { ...r, target: r.target ?? cibleDe(ligne).valeur }),
    reussi: r.success,
  };
}

/** Le d100 du battle RNG jeté pour `jet` contre la cible d'une ligne (`rollLine`) : la cible que la fenêtre annonce est
 *  celle du jet. */
const jetDeLaLigne = (jet: JetDeTest, ligne: RollLineParts): TestResult => jeterLeTest(jet, cibleDe(ligne), battleRng());

/** Le jet du Test que nomme une fiche (`TestNomme`), jeté par `actor`. */
const jetDuTestNomme = (actor: Combatant, test: TestNomme): JetDeTest => ({ porteur: actor.id, teste: designeGaranti(test, test.label) });

/** Le handler de chaque flux de `FLOW_VERBS`, sous sa clé (`FlowKey`) : un flux sans handler, une clé hors flux ne
 *  compilent pas. */
export const FLOWS = paresseux({
  /**
   * Attaque (modale différée). Le JET INITIAL reste métier (`jetLancer('attaque')` : +1 Avantage si cible
   * Sonnée, annulation hors portée/LdV, victime de déviation dans la mêlée) — comme `jetValider('attaque')`.
   * Le cycle Chance/Pacte/Résilience/dé choisi vit ICI, identique à tous les flux.
   */
  attaque: () => makeRollFlow<PendingAttack>({
    key: 'pendingAttack',
    onRoll: lancerLAttaque,
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.attackerId),
    // Résolveur UNIQUE (`caps.forced`) : jet normal (relance Chance/Pacte = re-résolution complète,
    // mêmes environnement et options de tir) OU Résilience (LDB 17 l.68) selon `forced`.
    // Dé choisi (`picker`) : le d100 de l'attaquant — son inverse donne la localisation (LDB 13 l.142).
    caps: {
      forcer: true,
    },
    // ACCESSEUR DE DÉ : le d100 de l'attaquant (son inverse donne la localisation, LDB 13 l.142).
    die: {
      read: (p) => (p.result?.attackerDetail ? { ...deDuJet(p.result.attackerDetail), roll: p.result.attackerRoll } : null),
      write: (s, p, actor, get, tr) => {
        const t = actorIn(s, p.targetId);
        return actor && t ? { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, actor, t, p, tr, s.battle?.combatants, get().catalogue) } : null;
      },
      // Test opposé : « vous l'emportez avec au moins DR +1 » (LDB 17 l.68) — cf. INVARIANT de `resolve`.
      floorSL: (p) => plancherOpposeForce(p.result?.defenderDetail?.sl ?? 0, false)
        - sommeDesModificateursDR(p.result?.attackerDetail?.modsDR),
      teste: (s, p, actor) => { const t = actorIn(s, p.targetId); return actor && t ? testeDeLAttaque(s, p, actor, t) : undefined; },
    },
    resolve: (s, p, actor, get, forced) => {
      const target = actorIn(s, p.targetId);
      if (!actor || !target) return null;
      if (forced) {
        const ad = p.result?.attackerDetail;
        if (!ad) return null; // rien à forcer sans jet d'attaque
        // INVARIANT (#1000) : ce forçage-ci porte TOUJOURS sa garantie, car un `pendingAttack` ne vit
        // jamais face à une défense déjà forcée — `jetValider('defense')` résout le coup sans reposer le slot
        // (`combatSlice.resoudreLeCoup`, #5636). Un chemin qui rouvrirait l'attaque après la fenêtre devra
        // composer `opposedForcingCancelled`.
        const defSL = p.result!.defenderDetail?.sl ?? 0;
        // Dé PAR DÉFAUT : « vous choisissez le résultat » (LDB 17 l.68) = LE MEILLEUR (`bestForcedRoll`,
        // policy-aware), jamais le dé raté courant. Test opposé : « vous l'emportez avec au moins DR +1 ».
        const aDie = bestForcedRoll(ad.target);
        const minimum = plancherOpposeForce(defSL, false) - sommeDesModificateursDR(ad.modsDR);
        const atk2 = forcedTR({ porteur: actor.id, teste: testeDeLAttaque(s, p, actor, target) }, aDie, cibleBrute(ad), Math.max(evaluateTest(aDie, cibleBrute(ad)).sl, minimum), ad.base);
        return { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, actor, target, p, atk2, s.battle?.combatants, get().catalogue) };
      }
      const battle = s.battle;
      if (!battle) return null;
      const r = resolveAttack(get, actor, target, attackWeaponOf(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, battle, actor, target, p, get().catalogue), p.location ?? undefined, p.fromCharge, p.dansLeTas, p.tirImmobile, p.withhold, p.siege, p.feinte ? feinteDuCoupEnAttente(s) : undefined);
      // MÊME gel que `jetLancer('attaque')` : l'OBJET arme réellement tiré (jamais l'uid, qui porte le choix du
      // joueur et discrimine l'attaque naturelle) — sans lui, toute re-dérivation re-passe par
      // `pickAttackWeaponList`, qui reprend la MÊLÉE dès qu'elle est à portée (`mount.ts`).
      return r ? { result: r.res, victimId: r.victim?.id, weapon: r.weapon } : null;
    },
    // 2ᵉ frappe du Maniement de deux armes : un jet IMPOSÉ (d100 inversé), engagé dès que la cible est choisie.
    // LDB 10 l.767-773
    jetImpose: (p) => !!p.dualSecond,
    // Issue CANONIQUE : l'attaquant l'emporte (`attackerDetail.success`) ; le jet imposé compte réussi.
    outcome: (p) => sealOutcome(!!p.dualSecond || !!p.result?.attackerDetail?.success, p.result?.attackerDetail?.sl ?? 0, p.result?.attackerDetail?.roll ?? 0, p.result?.attackerDetail?.target ?? 0, p.result?.attackerDetail),
    perdu: (p) => !!p.result && !p.result.hit,
    bonus: {
      guard: (p) => !!p.result?.attackerDetail,
      derive: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor) => {
        const target = actorIn(s, p.targetId);
        if (!target) return null;
        const ad = p.result!.attackerDetail!;
        const atk2 = bumpSL(hydrateAttackTR(ad, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return { result: rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, actor, target, p, atk2, s.battle?.combatants, catalogueDu(s)) };
      },
    },
    // Inversion de Test (LDB 23 l.209 « Entraînement au Combat » : Corps à corps/Projectiles — CHOIX
    // du joueur, #558).
    reverse: {
      skillOf: (s, p, actor) => {
        const target = actorIn(s, p.targetId); if (!target) return null;
        return testeDeLAttaque(s, p, actor, target); // la COMPÉTENCE réellement lancée, LDB 23 l.209
      },
      current: (p) => (p.result?.attackerDetail ? { roll: p.result.attackerDetail.roll, cible: cibleBrute(p.result.attackerDetail) } : null),
      evaluate: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor, _get, tr) => {
        const target = actorIn(s, p.targetId); if (!target) return null;
        const ad = p.result!.attackerDetail!;
        // `tr.success` = issue RÉELLE du dé renversé (le jeton, libre, peut ne PAS convertir un échec
        // — ni forcer un succès, `forcedTR`) ; seule la voie Talent (gate stricte échec→succès dans
        // `applyReverse`) garantit `tr.success:true` par construction.
        const atk2 = hydrateTR({ roll: tr.roll, ...cibleMesuree(ad), base: ad.base, success: tr.success, sl: tr.sl });
        const result = rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, actor, target, p, atk2, s.battle?.combatants, catalogueDu(s));
        return { patch: { result }, issue: { ...tr, sl: result.attackerDetail?.sl ?? tr.sl } };
      },
    },
    refusDAnnuler: (_s, pa) => refusDAnnulerLAttaque(pa),
    // « Annuler » : défaire la charge misclic AVANT le jet
    // (positions/orientation/Mouvement/Avantage +1 rendu/chargedThisTurn), no-op sur une 2ᵉ frappe
    // imposée, fin de balayage pour un cleave, sinon fermeture (+ sortie de l'hôte `attaque`).
    onCancel: (get, set) => {
      const pa = get().pendingAttack;
      // Prix de la déclaration payé et non joué (`coutPaye`) : rendu AVANT tout jet, quel que soit le geste.
      if (pa && !pa.result && pa.coutPaye) {
        const attacker = inBattleId(get().battle, pa.attackerId);
        if (attacker) rendreLAttaqueAchetee(get, attacker, pa.coutPaye.advantage);
        const b = get().battle;
        if (b) set({ battle: { ...b, movementUsed: Math.max(0, (b.movementUsed ?? 0) - pa.coutPaye.movement) } });
      }
      // L'hôte `attaque` au curseur se clôt par la sortie d'hôte (#4255) ; sans lui, seul le pending se ferme.
      const seq = get().pendingCascade;
      const hote = seq?.purpose === 'combat' && seq.participants[seq.cursor]?.jet === 'attaque';
      const fermer = (): void => { if (hote) sortirDeLHote(get, set, { pendingAttack: null }, () => {}); else set({ pendingAttack: null }); };
      // Charge : Annuler AVANT tout jet (`result===null`) DÉFAIT le misclic tant que la cible n'a pas répondu
      // (`chargeUndo`, posé par le geste) — comme annuler un déplacement, mais pour la manœuvre combinée
      // « déplacement + attaque ». On restaure positions, orientation, Mouvement, Avantage (+1 de charge rendu) et
      // `chargedThisTurn`. Dé lancé ou cible qui a répondu : la charge est ENGAGÉE, l'Annuler est refusé. LDB 15 l.35 ; LDB 10 l.500
      if (pa?.fromCharge) {
        const battle = get().battle;
        if (pa.result || !battle || !pa.chargeUndo) return;
        const u = pa.chargeUndo;
        for (const c of battle.combatants) { const p = u.pos[c.id]; if (p) c.pos = { ...p }; } // restaure TOUS (un grand a pu en déplacer d'autres)
        const attacker = inBattleId(battle, pa.attackerId);
        if (attacker) { attacker.gainedAdvThisRound = u.gainedAdvBefore; attacker.chargedThisTurn = u.chargedBefore; attacker.chargeAvecAvantage = u.avecAvantageBefore; if (u.advGained) campSpend(get, attacker, u.advGained); } // rend le +1 Avantage de la charge
        clearApproachMoves(attacker); // la charge est DÉFAITE (position d'avant restaurée) : aucune approche due (LDB 21 l.27)
        set({ facing: { ...u.facing }, battle: { ...battle, movementUsed: u.movementUsed, movedPreAction: u.movedPreAction, action: null, reachable: new Map(), preview: null } });
        fermer();
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      if (pa?.cleave) return get().fenetreFermer('frappeMortelle'); // annuler = terminer le balayage (sa sortie ferme l'offre, `fermerLEnchainement`)
      fermer();
    },
  }),

  /**
   * Défense réactive (héros attaqué par l'IA) : le jet d'attaque (`p.atk`) reste FIGÉ ; seul le jet
   * du défenseur se (re)joue. `jetValider('defense')` (reprise du tour IA) reste au store. PAS de « Subir » :
   * le RAW n'offre aucune non-défense volontaire (mêlée = Test opposé, LDB 13 l.123) — la résolution
   * non opposée est réservée aux cas IMPOSÉS (Surpris/Inconscient/Fuir/inanimé), traités hors de ce flux.
   */
  defense: () => makeRollFlow<PendingDefense>({
    key: 'pendingDefense',
    rolled: (p) => !!p.result,
    // La fenêtre ne se ferme que depuis SON étape, au curseur de la séquence de combat : les étapes qui la précèdent
    // (Critique, Déviation du coup d'avant) se jouent d'abord (#1765).
    cloture: (_p, s) => {
      const seq = s.pendingCascade;
      return seq?.purpose === 'combat' && seq.participants[seq.cursor]?.jet === 'defense' ? null : 'etapesDues';
    },
    actor: (s, p) => porteurParId(s, p.defenderId),
    // Résolveur UNIQUE (`caps.forced`) : seul le jet du défenseur se (re)joue (`p.atk` figé).
    caps: {
      forcer: true,
    },
    die: {
      read: (p) => (p.def ? deDuJet(p.def) : null),
      write: (s, p, actor, _g, tr) => {
        const att = porteurParId(s, p.attackerId);
        return att && actor ? { def: tr, result: finishDefenseResult(s, att, actor, p, tr, mountedDodgeMods(actor, catalogueDu(s))) } : null;
      },
      // Test opposé : le défenseur forcé l'emporte avec au moins DR +1 (LDB 17 l.68) — sauf annulation
      // mutuelle (#1000 : `opposedForcingCancelled`), le dé CHOISI restant posé.
      floorSL: (p) => plancherOpposeForce(p.atk.sl + sommeDesModificateursDR(p.atkCompo?.modsDR), opposedForcingCancelled(p)),
      teste: (s, p, actor) => actor && testeDeLaDefense(actor, p, catalogueDu(s)),
    },
    resolve: (s, p, actor, get, forced) => {
      const attacker = porteurParId(s, p.attackerId);
      if (!attacker || !actor) return null;
      if (forced) {
        const dd = p.result?.defenderDetail;
        if (!dd || !p.def) return null; // rien à forcer sans jet de défense
        // Second forçage du MÊME Test opposé (#1000) : ACCEPTÉ — le Point se dépense, le dé se pose, et
        // les DEUX garanties s'éteignent (`opposedForcingCancelled`, lue aussi par `forcedOpposedAtk` via
        // le `forced` que la fabrique posera juste après ce patch — transmis ici en avance).
        const cancelled = opposedForcingCancelled(p, true);
        const pForced: PendingDefense = { ...p, forcee: true };
        // Dé PAR DÉFAUT : « vous choisissez le résultat » (LDB 17 l.68) = LE MEILLEUR (`bestForcedRoll`,
        // policy-aware), jamais le dé raté courant. Le plancher est celui de `opposedForcedFloor` : la
        // garantie (LDB 17 l.68) si elle vit encore, RIEN si elle est annulée (#1000).
        const dDie = bestForcedRoll(p.def.target);
        const minimum = plancherOpposeForce(p.atk.sl + sommeDesModificateursDR(p.atkCompo?.modsDR), cancelled);
        const def2 = forcedTR({ porteur: actor.id, teste: testeDeLaDefense(actor, p, catalogueDu(s)) }, dDie, cibleBrute(p.def), Math.max(evaluateTest(dDie, cibleBrute(p.def)).sl, minimum), p.def.base);
        return { def: def2, result: finishDefenseResult(s, attacker, actor, pForced, def2, mountedDodgeMods(actor, catalogueDu(s))) };
      }
      // LDB 62 l.298-302
      const dodgeMods = mountedDodgeMods(actor, catalogueDu(s));
      const cat = get().catalogue;
      const def = rollMeleeDefender(actor, p.mode, battleRng(), dodgeMods, parryWeaponOf(actor, p), p.weapon, defenseSubOf(actor, p, cat), cat);
      return { def, result: finishDefenseResult(s, attacker, actor, p, def, dodgeMods) };
    },
    outcome: (p) => testOutcome(p.def),
    perdu: (p) => !!p.result?.hit,
    bonus: {
      guard: (p) => !!p.result?.defenderDetail,
      derive: (s, p, actor) => {
        const attacker = porteurParId(s, p.attackerId);
        if (!attacker) return null;
        const dd = p.result!.defenderDetail!;
        const def2 = bumpSL(hydrateAttackTR(dd, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return { def: def2, result: finishDefenseResult(s, attacker, actor, p, def2, mountedDodgeMods(actor, catalogueDu(s))) };
      },
    },
    // Inversion de Test (LDB 23 l.209 « Entraînement au Combat » : Corps à corps/Projectiles — CHOIX
    // du joueur, #558). Parade → Corps à corps ; Esquive → Esquive (compétence propre, hors périmètre
    // « Corps à corps/Projectiles » de l'Activité mais couverte par un jeton « tout Test », l.218) ;
    // substitution sociale (`mode:'social'`) exclue de tout skill spécifique — seul un jeton générique
    // (sans `skill`) peut s'y appliquer.
    reverse: {
      skillOf: (_s, p) => ({ skill: p.mode === 'parade' ? { id: 'corps-a-corps' } : p.mode === 'esquive' ? { id: 'esquive' } : undefined }),
      current: (p) => (p.def ? { roll: p.def.roll, cible: cibleBrute(p.def) } : null),
      evaluate: (s, p, actor, _get, tr) => {
        const attacker = porteurParId(s, p.attackerId); if (!attacker) return null;
        // `tr.success` = issue RÉELLE du dé renversé (voir attack.reverse.evaluate — jamais forcé).
        const def2 = hydrateTR({ roll: tr.roll, ...cibleMesuree(p.def!), base: p.def!.base, success: tr.success, sl: tr.sl });
        return { patch: { def: def2, result: finishDefenseResult(s, attacker, actor, p, def2, mountedDodgeMods(actor, catalogueDu(s))) }, issue: tr };
      },
    },
  }),

  /**
   * Incantation / Prière. Tout jet qui remplace `result` change le budget de Surincantation : l'allocation
   * retombe (`castRelance`, `overcastReset`), celle du moteur se refait (`surincantationDuMoteur`). Le JET INITIAL reste métier (`jetLancer('incantation')` : wards journalisés,
   * Surincantation automatique de l'IA, déclaration de Contre-sort ennemi) — le cycle
   * Chance/Pacte/Résilience/dé choisi vit ici.
   */
  incantation: () => makeRollFlow<PendingCast>({
    key: 'pendingCast',
    onRoll: lancerLIncantation,
    onCancel: renoncerALIncantation,
    // LDB 46 l.24 (#1031)
    refusDAnnuler: (s, p) => (p.result ? t('cs.castCancelLocked', { name: nomDuPorteurOuAbsence(s, p.casterId) }) : null),
    rolled: (p) => !!p.result,
    // Sort non lancé malgré un jet propre réussi (DR sous le NI) : la Résilience s'y ouvre. LDB 17 l.68, l.75
    perdu: (p) => !!p.result && !p.result.cast,
    // Le Contre-sort ouvert se résout avant l'incantation, LDB 46 l.156 ; l'Incantation Critique d'un Sort attend son
    // `critChoice`, LDB 46 l.28-32
    cloture: (p, s) => {
      if (s.pendingCounterspell) return 'contreSortDu';
      const spell = effectiveSpellOf(p, catalogueDu(s));
      return p.result?.isCritical && !p.critChoice && spell && !castInfoIsPrayer(spell) ? 'choixCritiqueDu' : null;
    },
    actor: (s, p) => porteurParId(s, p.casterId),
    // Résolveur UNIQUE (`caps.forced`) : jet normal (Relance Chance/Pacte) OU Résilience
    // (LDB 17 l.68) selon `forced` — plus de dérives `force`/`forceRoll` séparées. La localisation d'un
    // Projectile suit le dé inversé (LDB 46 l.156) : choisir le dé le re-dérive (socle + accesseur).
    // Picker : 11 → Incantation Critique seulement pour un sort (les Prières n'ont pas de Critique).
    caps: {
      forcer: true,
    },
    // ACCESSEUR DE DÉ : le d100 d'incantation ; `critable` faux pour une Prière (aucun Critique).
    die: {
      read: (p, _actor, _parent, s) => {
        if (!p.result || p.result.target <= 0) return null;
        const spell = effectiveSpellOf(p, catalogueDu(s ?? {}));
        return { roll: p.result.roll, cible: cibleDe(p.result), critable: !(spell && castInfoIsPrayer(spell)) };
      },
      write: (s, p, actor, _g, tr) => (actor ? jetDIncantationReecrit(s, p, actor, tr) : null),
      // Voie RÉSILIENCE : le point acheté fait PARTIR le sort (DR ≥ NI, LDB 17 l.75), et la Malepierre
      // (LDB 46 l.173, INCONDITIONNELLE) se re-calcule sur CE DR — celle figée au jet d'origine est périmée.
      resilience: (s, p, actor, _g, tr) => {
        const t = actorIn(s, p.targetId); const spell = effectiveSpellOf(p, catalogueDu(s));
        if (!actor || !t || !spell || !p.result) return null;
        const ni = castingNumberOf(spell, {}, [], actor, catalogueDu(s));
        const sl0 = withCastTestDRMods(actor, 'incantation', tr, { spell, sea: seaMagicContext(s) }, catalogueDu(s));
        const malepierreConsumed = malepierreDR(Math.max(0, sl0.sl), malepierreReserveOf(actor, catalogueDu(s)));
        const { sl } = bumpSL(sl0, malepierreConsumed);
        return castRelance(s, p, rederiveCastSL(actor, t, spell, { ...p.result, roll: tr.roll, sl, malepierreConsumed }, p.missile, Math.max(0, ni - sl), catalogueDu(s)));
      },
      teste: (s, p) => { const spell = effectiveSpellOf(p, catalogueDu(s)); return spell && { skill: castInfo(spell).skill }; }, // LDB 40 l.13 ; LDB 46 l.22-24
    },
    resolve: (s, p, actor, _get, forced) => {
      const target = actorIn(s, p.targetId);
      const spell = effectiveSpellOf(p, catalogueDu(s)); // NI ×2 si lecture au grimoire (LDB 47 l.21)
      if (!actor || !target || !spell) return null;
      if (forced) {
        // — Résilience « Je ne faillirai pas ! » (LDB 17 l.68) —
        const ni = castingNumberOf(spell, {}, [], actor, catalogueDu(s));
        // FENÊTRE PRÉ-JET : sans jet posé, la cible du dé choisi est celle que le jet naturel aurait
        // employée — `castTestTarget` (miroir de `resolveCasting`) avec le MÊME ward et la MÊME
        // Difficulté que la branche de jet normal ci-dessous. Jet posé : sa cible fait foi.
        const discreet = !!p.discreet && castInfoIsPrayer(spell) && !!regle('priere-conviction', catalogueDu(s));
        const cible = p.result ? (p.result.target > 0 ? cibleDe(p.result) : null) : castTestTarget(
          actor, spell,
          p.missile ? 'intermediaire' : discreetPrayerDifficulty('intermediaire', discreet),
          castContextMods(s, actor, target, spell, undefined, catalogueDu(s)).total + windsMagicModOf(s.battle), catalogueDu(s),
        );
        if (!cible) return null; // Compétence d'incantation non maîtrisée : rien à forcer
        const tgt = clampTarget(cible).target;
        // Dé PAR DÉFAUT = LE MEILLEUR (LDB 17 l.68 « vous choisissez le résultat »), jamais le dé raté
        // courant — plancher conservé : le sort PART (DR ≥ NI).
        const cDie = bestForcedRoll(tgt);
        const dr = withCastTestDRMods(actor, 'incantation', evaluateTest(cDie, cible), { spell, sea: seaMagicContext(s) }, catalogueDu(s)).sl;
        // Le jet posé (s'il existe) reste la base du re-dérivé — malepierre déjà consommée comprise. Sans jet posé, la
        // Malepierre se compte sur le DR du dé choisi, comme au jet. LDB 46 l.173
        const malepierreConsumed = p.result ? undefined : malepierreDR(Math.max(0, dr), malepierreReserveOf(actor, catalogueDu(s)));
        const force = forcedTR({ porteur: actor.id, teste: { skill: castInfo(spell).skill } }, cDie, cible, dr + (malepierreConsumed ?? 0));
        const cur = p.result ?? { cast: false, roll: force.roll, target: tgt, sl: force.sl, isCritical: false, isFumble: false, malepierreConsumed };
        // `Math.max(0, …)` : le DR du MEILLEUR dé suffit — un +1 fantôme au-dessus du maximum
        // nourrirait la Surincantation (LDB 47) sans rien dans la source pour le justifier.
        return castRelance(s, p, rederiveCastSL(actor, target, spell, { ...cur, roll: force.roll, target: tgt, sl: force.sl }, p.missile, Math.max(0, ni - force.sl), catalogueDu(s)));
      }
      // — Jet NORMAL (relance Chance/Pacte) : re-jet complet — wards recalculés (Sorcière LDB 42 + Aqshy LDB 48). —
      // Ward = pénalité « Sorcière » (LDB 42) + bonus conditionnel de Domaine (Aqshy près des flammes,
      // LDB 48) + bonus d'ENVIRONNEMENT (Vie/Ghyran +10 en zone rurale/sauvage, LDB 48 l.690).
      const ward = castContextMods(s, actor, target, spell, undefined, catalogueDu(s)).total + windsMagicModOf(s.battle);
      // « Prêchez, ma sœur ! » (LDB 40 l.40-42, option `priere-conviction`) : une Prière murmurée
      // subit une Difficulté d'un cran plus dure. Ne concerne QUE les Prières (`castInfoIsPrayer`).
      const discreet = !!p.discreet && castInfoIsPrayer(spell) && !!regle('priere-conviction', catalogueDu(s));
      const difficulty = discreetPrayerDifficulty('intermediaire', discreet);
      const res = p.missile
        ? resolveMagicMissile(actor, target, spell, battleRng(), ward, seaMagicContext(s), undefined, undefined, catalogueDu(s))
        : resolveCasting(actor, spell, battleRng(), difficulty, ward, seaMagicContext(s), undefined, undefined, undefined, catalogueDu(s));
      return castRelance(s, p, res);
    },
    // Issue CANONIQUE = d100 propre réussi (LDB 12 l.25-28) — relance/Pacte alignés sur le jet propre.
    outcome: (p) => cleanRollOutcome(p.result),
    // Inversion (LDB 12 l.42) : le Test de lancement du sort, qu'un jeton peut seul viser (Lustria 88 l.27).
    reverse: {
      skillOf: (s, p) => {
        const spell = effectiveSpellOf(p, catalogueDu(s));
        return spell ? { skill: castInfo(spell).skill, sort: spell.id } : null;
      },
      current: (p) => (p.result && p.result.target > 0 ? { roll: p.result.roll, cible: cibleDe(p.result) } : null),
      evaluate: (s, p, actor, _g, tr) => {
        const patch = jetDIncantationReecrit(s, p, actor, tr);
        return patch?.result ? { patch, issue: { roll: patch.result.roll, sl: patch.result.sl, success: tr.success } } : null;
      },
    },
    bonus: {
      // Chance « +1 DR » : peut franchir le NI, cumulable.
      derive: (s, p, actor) => {
        const target = actorIn(s, p.targetId);
        const spell = effectiveSpellOf(p, catalogueDu(s));
        const courant = p.result!;
        // Un refus d'incanter n'a pas de Test auquel ajouter le DR. LDB 17 l.24
        if (!target || !spell || courant.target <= 0) return null;
        const result = rederiveCastSL(actor, target, spell, courant, p.missile, 1, catalogueDu(s));
        return castRelance(s, p, courant.slPropre == null ? result : { ...result, slPropre: courant.slPropre + 1 });
      },
    },
  }),

  /**
   * Contre-sort (Dissipation, LDB 46 l.156) — flux MULTI : le jet d'incantation est figé (`p.cast`) ;
   * les contre-lanceurs éligibles ont chacun leur rangée, avec son PROPRE cycle Chance/+1 DR/Pacte/
   * Résilience. PLUSIEURS peuvent tenter contre la même incantation (#1040, cf. `jetValider('contreSort')`
   * dans `src/noyau/combatSlice.ts`) : `counterspellEngage` consomme l'essai du Round de chaque
   * chanteur au moment de SON jet, et `jetValider('contreSort')` (store) agrège les issues.
   */
  contreSort: () => makeRollFlow<PendingCounterspell, CounterParticipant>({
    key: 'pendingCounterspell',
    onCancel: laisserPasserLeContreSort,
    clotures: { valider: 'toujours' },
    // PORTE UNIQUE en phase de déclaration (#1042/#1059) : décliner s'y dit `passer` sur sa rangée ; ni laisser passer
    // ni appliquer avant que chacun ait déclaré (LDB 46 l.156), ni appliquer avant le jet de chaque rangée qui lance
    // tant que le Sort n'est pas dissipé (#3324).
    annulation: (p) => (counterspellDeclarePhase(p) ? 'declarationsDues' : null),
    cloture: (p, s) => (counterspellDeclarePhase(p) ? 'declarationsDues' : contreSortsDus(s, p).length ? 'jetNonLance' : null),
    // PARALLÈLE : chaque participant est un contre-lanceur (slot indépendant).
    multi: { slots: (p) => p.participants, idOf: (part) => part.id, replace: (p, parts) => ({ ...p, participants: parts }), refusDuSlot: refusDuContreSort },
    rolled: (part) => !!part.result,
    actor: (s, part) => porteurParId(s, part.id),
    // Le jet d'incantation ENNEMI vit dans `pendingCast` (figé) ; le participant oppose son Langue
    // (Magick). Jet NORMAL (RNG) ou Résilience (`forced`).
    resolve: (s, part, actor, get, forced) => {
      const pcCast = s.pendingCast?.result;
      if (!actor || !pcCast) return null;
      const { catalogue } = get();
      counterspellEngage(s, part, actor);
      const castT = castTestOf(pcCast, catalogue);
      // Test SOUTENU du groupe uni (`LDB 12 l.189` ; `CRB 024 l.144`) : le meneur lance
      // (`counterspellSoutienFor` — aucun soutien pour un lanceur seul, le pipeline aval est le MÊME).
      const soutien = counterspellSoutienFor(s, s.pendingCounterspell, part.id);
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : le Contre-sort l'emporte (dissipe). Rien à forcer si déjà dissipé.
        const cur = part.result;
        if (cur?.dispelled) return null;
        const value = counterspellValue(actor, catalogue) + (soutien?.bonus ?? 0);
        const roll = cur ? cur.counter.roll : 1; // 01 = jet propre garanti (LDB 17 l.68)
        // Le dé passé par la MÊME source de modificateurs que les deux autres voies (`castTestDRMods`),
        // puis planché : Test opposé → l'emporter d'au moins DR +1, minimum 1 (LDB 17 l.68).
        const policy = getTestPolicy(catalogue);
        const cible = cibleSoutenue(cibleDuTest(value, undefined, undefined, policy), soutien);
        const nat = withCastTestDRMods(actor, 'dissipation', evaluateTest(roll, cible, undefined, policy), undefined, catalogue);
        const sl = Math.max(nat.sl, cur?.counter.sl ?? 1, castT.sl + 1, 1);
        // `base` non fourni : la valeur NUE du chanteur est RELUE par `counterspellOutcomeFrom` — `value`
        // porte le Soutien du groupe uni (LDB 12 l.189), qui n'est pas un Niveau de Compétence.
        const counterT = forcedTR({ porteur: actor.id, teste: TEST_DU_CONTRE_SORT }, roll, cible, sl, undefined, policy);
        return { result: counterspellOutcomeFrom(actor, counterT, castT, catalogue) };
      }
      return { result: resolveCounterspell(actor, castT, battleRng(), {}, soutien, catalogue) };
    },
    // Issue CANONIQUE : le Contre-sort du contre-lanceur RÉUSSIT (son jet propre passe) → sinon Chance (LDB 12).
    outcome: (part) => testOutcome(part.result?.counter),
    perdu: (part) => !!part.result && !part.result.dispelled,
    caps: { forcer: true },
    // ACCESSEUR DE DÉ : le dé du Contre-sort vit dans `result.counter`. LDB 17 l.68 — « au lieu de lancer
    // les dés pour un Test, vous choisissez le résultat » ; Test opposé → « vous l'emportez avec au moins
    // DR +1 » (`resilience`). Un dé FIXÉ (option de confort) s'évalue au naturel, modificateurs propres
    // du Contre-sort compris (`castTestDRMods`, la même source que le jet RNG et que la Résilience).
    die: {
      read: (part) => part.result ? deDuJet(part.result.counter) : null,
      policy: (s) => getTestPolicy(catalogueDu(s)),
      write: (s, part, actor, get, tr) => {
        const pcCast = s.pendingCast?.result;
        if (!actor || !pcCast) return null;
        const { catalogue } = get();
        counterspellEngage(s, part, actor);
        const counterT = withCastTestDRMods(actor, 'dissipation', tr, undefined, catalogue);
        return { result: counterspellOutcomeFrom(actor, counterT, castTestOf(pcCast, catalogue), catalogue) };
      },
      // `tr` est la réussite achetée par le socle (`forcedTR`) : seul son DR se planche ici.
      resilience: (s, part, actor, get, tr) => {
        const pcCast = s.pendingCast?.result;
        if (!actor || !pcCast) return null;
        const { catalogue } = get();
        counterspellEngage(s, part, actor);
        const castT = castTestOf(pcCast, catalogue);
        const adj = withCastTestDRMods(actor, 'dissipation', tr, undefined, catalogue);
        return { result: counterspellOutcomeFrom(actor, bumpSL(tr, Math.max(adj.sl, castT.sl + 1, 1) - tr.sl), castT, catalogue) };
      },
      teste: () => TEST_DU_CONTRE_SORT,
    },
    bonus: {
      // Chance « +1 DR » : améliore le DR du Contre-sort, peut basculer l'opposition (LDB 17 l.24).
      derive: (s, part, actor) => {
        const pcCast = s.pendingCast?.result;
        const cur = part.result;
        if (!cur || !pcCast) return null;
        const cat = catalogueDu(s);
        const counterT = bumpSL(cur.counter);
        return { result: counterspellOutcomeFrom(actor, counterT, castTestOf(pcCast, cat), cat) };
      },
    },
  }),

  /**
   * Incantation OPPOSÉE (Fauche-démon → FM, Parole de Tzeentch → Intelligence) — flux MULTI : le jet
   * d'incantation est FIGÉ (`pendingCast.result`) ; chaque CIBLE oppose son Test, avec son propre cycle
   * Chance/+1 DR/Pacte/Résilience. `jetValider('opposition')` agrège (résisté + marge de DR par cible). Cible
   * IA = rangée témoin (jet auto-roulé à l'ouverture, openCastOpposition).
   */
  opposition: () => makeRollFlow<PendingCastOpposition, OppositionParticipant>({
    key: 'pendingCastOpposition',
    multi: { slots: (p) => p.participants, idOf: (part) => part.id, replace: (p, parts) => ({ ...p, participants: parts }) },
    rolled: (part) => !!part.result,
    // Chaque rangée INTERACTIVE a son jet ; une témoin n'en doit aucun (`jetValider('opposition')`).
    jetPose: (p) => oppositionsEnAttente(p).length === 0,
    // La clôture se montre refusée tant qu'une cible doit encore opposer son Test.
    clotures: { valider: 'toujours' },
    cloture: (p) => (oppositionsEnAttente(p).length ? 'oppositionsDues' : null),
    actor: (s, part) => porteurParId(s, part.id),
    resolve: (s, part, actor, _get, forced) => {
      const pcCast = s.pendingCast?.result;
      const pco = s.pendingCastOpposition;
      if (!actor || !pcCast || !pco) return null;
      const castT = castTestOf(pcCast, catalogueDu(s)); // l'incantation figée = l'« attaquant » de l'opposition
      const jet: JetDeTest = { porteur: actor.id, teste: pco.test };
      const oppVal = testValue(actor, pco.test, undefined, catalogueDu(s));
      // LDB 09 l.17 ; LDB 12 l.160.
      const oppBase = skillBaseValue(actor, pco.test, catalogueDu(s));
      if (forced?.sl != null) {
        // Résistance (Magie), LDB 10 l.1016-1020 : le Test pour résister au Sort réussit d'office —
        // la cible RÉSISTE (interprétation : « réussir le Test pour résister » = l'opposition est
        // tenue), DR imposé = Bonus d'Endurance (nourrit la marge).
        const oppose = forcedTR(jet, 1, cibleDuTest(oppVal), forced.sl, oppBase); // dé 01 → double=false
        return { result: { oppose, resisted: true, margin: Math.max(0, castT.sl - forced.sl) } };
      }
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : la cible force sa réussite → résiste (l'emporte).
        const cur = part.result;
        const roll = cur ? cur.oppose.roll : 1; // 01 = jet propre garanti (LDB 17 l.68)
        const sl = Math.max(cur?.oppose.sl ?? 1, castT.sl + 1, 1);
        const oppose = forcedTR(jet, roll, cibleDuTest(oppVal), sl, oppBase);
        return { result: { oppose, resisted: true, margin: Math.max(0, castT.sl - sl) } };
      }
      const oppose = { ...rollTest(jet, oppVal, 'intermediaire', battleRng()), base: oppBase };
      const o = resolveOpposed(castT, oppose);
      return { result: { oppose, resisted: o.winner !== 'attaquant', margin: Math.max(0, castT.sl - oppose.sl) } };
    },
    // Issue CANONIQUE : la cible RÉSISTE au sort (`resisted`) ; sinon le lanceur l'emporte → SA Chance (héros défenseur).
    outcome: (part) => sealOutcome(!!part.result?.resisted, part.result?.oppose.sl ?? 0, part.result?.oppose.roll ?? 0, part.result?.oppose.target ?? 0),
    // `resister` : « résister aux sorts » = la menace 'Magie' du talent (tag posé par openCastOpposition).
    caps: { forcer: true, resister: true },
    // ACCESSEUR DE DÉ : le dé de la cible vit dans `result.oppose`. LDB 17 l.68 — « vous choisissez le
    // résultat » ; Test opposé contre l'incantation FIGÉE → « vous l'emportez avec au moins DR +1 »
    // (`resilience` : la cible résiste). Un dé FIXÉ s'évalue au naturel — l'opposition tranche.
    die: {
      read: (part) => part.result ? deDuJet(part.result.oppose) : null,
      write: (s, _part, _actor, _get, tr) => {
        const pcCast = s.pendingCast?.result;
        if (!pcCast) return null;
        const castT = castTestOf(pcCast, catalogueDu(s));
        const o = resolveOpposed(castT, tr);
        return { result: { oppose: tr, resisted: o.winner !== 'attaquant', margin: Math.max(0, castT.sl - tr.sl) } };
      },
      // `tr` est la réussite achetée par le socle (`forcedTR`) : seul son DR se planche ici.
      resilience: (s, _part, _actor, _get, tr) => {
        const pcCast = s.pendingCast?.result;
        if (!pcCast) return null;
        const castT = castTestOf(pcCast, catalogueDu(s));
        const oppose = bumpSL(tr, Math.max(tr.sl, castT.sl + 1, 1) - tr.sl);
        return { result: { oppose, resisted: true, margin: Math.max(0, castT.sl - oppose.sl) } };
      },
      teste: (s) => s.pendingCastOpposition?.test,
    },
    bonus: {
      derive: (s, part, actor) => {
        const pcCast = s.pendingCast?.result;
        const cur = part.result;
        if (!cur || !pcCast || !actor) return null;
        const castT = castTestOf(pcCast, catalogueDu(s));
        const oppose = bumpSL(cur.oppose);
        const o = resolveOpposed(castT, oppose);
        return { result: { oppose, resisted: o.winner !== 'attaquant', margin: Math.max(0, castT.sl - oppose.sl) } };
      },
    },
  }),

  /**
   * Test Étendu (LDB 12 l.172-174) — flux multi SÉQUENTIEL : un Round à la fois, chacun son cycle
   * Chance/+1 DR/Pacte/Résilience. Ici `resolve` ne fait QUE le jet du Round ; le CUMUL du DR (et la
   * dépendance au total des Rounds précédents) vit dans `jetValider('testEtendu')` (store). Même fabrique
   * que le Contre-sort PARALLÈLE — seule la progression (un slot après l'autre) change.
   */
  testEtendu: () => makeRollFlow<PendingExtendedTest, ExtendedTestRound>({
    key: 'pendingExtendedTest',
    // La rangée range son jet avec sa cible mesurée (`jetPose`) ; un dé neuf s'évalue contre celle de son porteur
    // (`cibleDeLaRangee` : l'aidant, sinon le meneur, CRB 076 l.115).
    die: {
      read: (r, _a, p) => (r.result && p ? { roll: r.result.roll, cible: cibleDeLaRangee(p, r), critable: false } : null),
      write: (_s, _r, _a, _g, tr) => ({ result: jetPose(tr) }),
      teste: (_s, _r, _a, p) => testeDuTestEtendu(p),
    },
    multi: { slots: (p) => p.rounds, idOf: (r) => r.id, replace: (p, rounds) => ({ ...p, rounds }) },
    clotures: { annuler: 'toujours' },
    rolled: (r) => !!r.result,
    actor: (s, r, p) => (p ? porteurParId(s, porteurDeLaRangee(p, r)) : undefined),
    resolve: (_s, r, _actor, _get, forced, p) => {
      if (!p) return null;
      const jet: JetDeTest = { porteur: porteurDeLaRangee(p, r), teste: testeDuTestEtendu(p) };
      const cible = cibleDeLaRangee(p, r);
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : Round garanti réussi (dé MEILLEUR → DR max), LDB 17 l.68.
        const die = bestForcedRoll(clampTarget(cible).target);
        const f = forcedTR(jet, die, cible, evaluateTest(die, cible).sl);
        return { result: jetPose(f) };
      }
      // Cible déjà ajustée à la difficulté, rangée à l'ouverture.
      return { result: jetPose(jeterLeTest(jet, cible, battleRng())) };
    },
    outcome: (r) => testOutcome(r.result),
    caps: { forcer: true },
    bonus: {
      derive: (_s, r) => (estJete(r.result) ? { result: bumpSL(r.result) } : null),
    },
    // Inversion (LDB 12 l.42) du Round : le Test du Test étendu (Studieux LDB 11 l.55, Lecture rapide
    // LDB 10 l.634 sur Recherche ; jetons).
    reverse: {
      skillOf: (_s, _r, _a, _g, p) => ({ skill: p.skill, characteristic: p.characteristic }),
      current: (r, p) => (r.result ? { roll: r.result.roll, cible: cibleDeLaRangee(p, r) } : null),
      evaluate: (_s, _r, _a, _g, tr) => ({ patch: { result: jetPose(tr) }, issue: tr }),
    },
  }),

  /**
   * CASCADE séquentielle (jets de NUIT / VOYAGE) — flux multi SÉQUENTIEL générique : une étape à la
   * fois (l'étape courante = `participants[cursor]`), chacune son cycle Chance/+1 DR/Pacte/Résilience.
   * Le JET est kind-agnostique (Test « +0 » sur `step.target`, difficulté déjà appliquée) ; la
   * CONSÉQUENCE par `kind` + l'avancée du curseur vivent dans la clôture (`jetValider('cascade')` → `advanceCascade`,
   * noyau/cascade.ts), ouverte sur toute étape prête (`fermetureDeLEtape`). Même fabrique que le Test Étendu — seule la
   * sémantique d'étape change.
   */
  cascade: () => makeRollFlow<PendingCascade, CascadeStep>({
    key: 'pendingCascade',
    clotures: { valider: 'toujours' },
    cloture: fermetureDeLEtape,
    multi: { slots: (p) => p.participants, idOf: (st) => st.id, replace: (p, parts) => ({ ...p, participants: parts }), refusDuSlot: refusDuJetDEtape, sansRangee: toutResoudre },
    rolled: (st) => !!st.result,
    actor: (s, st) => (st.actorId ? porteurParId(s, st.actorId) : undefined),
    // ACCESSEUR DE DÉ de l'étape (une étape sans jet — `target` nul — n'en a pas). En Test OPPOSÉ,
    // l'issue reste celle de l'opposition contre le jet FIGÉ de l'attaquant. Aucun `base` ici : le
    // Niveau de Compétence du défenseur est imposé au SEUL point d'opposition (`opposedCascadeRoll`,
    // depuis `st.base`) — l'accesseur n'en est pas une seconde source (LDB 12 l.160).
    die: {
      read: (st) => (st.target != null && estJete(st.result) ? { roll: st.result.roll, cible: cibleDe(st), critable: false } : null),
      write: (_s, st, _a, _g, tr) => (st.target == null ? null : { result: evaluerEtape(st, st.target, tr) }),
      // Dé CHOISI au titre de la Résilience sur une étape OPPOSÉE : le DR est planché À EMPORTER
      // (LDB 17 l.68 « S'il s'agit d'un Test opposé, vous l'emportez avec au moins DR +1 ») — sans ce
      // plancher, la ré-opposition ci-dessus rendrait la réussite ACHETÉE au dé, donc au hasard.
      floorSL: (st) => { const opp = stepOpposedFreeze(st); return opp ? plancherOpposeForce(opp.aT.sl, false) : 1; },
      teste: (_s, st) => st.teste,
    },
    resolve: (_s, st, _actor, _get, forced) => {
      if (st.target == null) return null; // étape sans jet → rien à lancer
      if (forced?.sl != null) {
        // Résistance (Menace), LDB 10 l.1016-1020 : auto-succès du Test de l'étape (Contraction,
        // Exposition à la Corruption, Venin…) — DR IMPOSÉ = Bonus d'Endurance (pas de choix du dé). Un dé lu en
        // seuil n'est pas un Test : rien n'y est jeté.
        if (st.evaluation === 'seuil') { const r = reussiteForcee(1, cibleDe(st), forced.sl); return { result: { roll: 1, target: st.target, sl: r.sl, success: r.success } }; }
        const r = bumpSL(forcedTR(jetDeLEtape(st), 1, cibleDe(st), forced.sl), modificateurDeDRDeCascade(st));
        return { result: { roll: r.roll, target: st.target, sl: r.sl, success: r.success } };
      }
      if (forced) {
        // Résilience « Je ne faillirai pas ! » (LDB 17 l.68) : « au lieu de lancer les dés, vous
        // choisissez le résultat ». Le dé CHOISI passe par le socle (accesseur) ; ICI, le dé PAR
        // DÉFAUT (le MEILLEUR, policy-aware). Le choix doit RESTER une réussite. En Test
        // OPPOSÉ, le défenseur RÉSISTE (binaire, comme `disengage` forcé) — l'attaquant figé ne l'emporte plus.
        // Sur une étape BINAIRE (Terreur, Test de scène), le dé choisi ne change QUE le DR affiché :
        // `success` reste vrai — c'est la réussite achetée par le point de Résilience. Le dé FIXÉ, lui
        // (branche `forced.fixed` plus haut), n'achète rien : son issue est celle du dé, échec compris.
        // Mode SEUIL : aucun DR à maximiser — la Résilience achète la seule chose qu'un pourcentage
        // offre, la réussite, sur le dé le plus bas.
        if (st.evaluation === 'seuil') { const r = reussiteForcee(1, cibleDe(st), 0); return { result: { roll: 1, target: st.target, sl: r.sl, success: r.success } }; }
        const die = bestForcedRoll(st.target);
        const f = bumpSL(forcedTR(jetDeLEtape(st), die, cibleDe(st), evaluateTest(die, cibleDe(st)).sl), modificateurDeDRDeCascade(st));
        return { result: { roll: f.roll, target: st.target, sl: f.sl, success: f.success } };
      }
      if (st.evaluation === 'seuil') return { result: roulerDeEtape(st, battleRng()) };
      const t = jeterLeTest(jetDeLEtape(st), cibleDe(st), battleRng());
      // Test OPPOSÉ : l'issue success/sl du défenseur vient de `resolveOpposed(jetDéfenseur, aT figé)`
      // (l'attaquant garde son jet — calque `recover`/`disengage`), PAS de `roll ≤ target`. Le défenseur
      // RÉSISTE si l'attaquant ne l'emporte PAS (défenseur OU égalité). Simple sinon (réussite ≤ cible).
      return { result: evaluerEtape(st, st.target, t) };
    },
    outcome: (st) => testOutcome(st.result),
    // Inversion (LDB 12 l.42) sur une étape-Test : la Compétence et le contexte de l'étape. Un dé lu en
    // seuil n'est pas un Test.
    reverse: {
      skillOf: (_s, st) => (st.evaluation === 'seuil' ? null : requeteDEtape(st, st)),
      current: (st) => (st.target != null && !st.jet && estJete(st.result) ? { roll: st.result.roll, cible: cibleDe(st) } : null),
      evaluate: (_s, st, _a, _g, tr) => {
        if (st.target == null) return null;
        const result = evaluerEtape(st, st.target, hydrateTR({ ...tr, base: st.base }));
        return { patch: { result }, issue: { roll: result.roll, sl: result.sl, success: result.success } };
      },
    },
    // Résilience GLOBALE + Résistance (Menace) sur les étapes taguées `menace` (Contraction/Corruption/
    // Venin) ; `picker` (dé choisi) UNIQUEMENT sur une Peur de COMBAT (Test ÉTENDU, le DR
    // gagné dépend du dé, LDB 21 l.27) — pas sur une étape BINAIRE (Terreur/cible/Test de scène/nuit/opposé).
    caps: {
      forcer: true,
      resister: true,
    },
    bonus: {
      derive: (_s, st) => {
        if (!estJete(st.result)) return null;
        const opp = stepOpposedFreeze(st);
        // Chance « +1 DR » (LDB 17 l.24) sur un Test OPPOSÉ : on RE-OPPOSE le jet défenseur amélioré (+1 DR)
        // à l'attaquant FIGÉ (1ʳᵉ position) — le +1 peut FAIRE BASCULER l'issue (calque `disengage.bonus.derive`).
        // `bonusSL` (Piège-lame, LDB 62 l.280) s'AJOUTE en plus au DR du défenseur dans l'opposition (pas au
        // `sl` reporté, qui reste le DR propre +1).
        if (opp) {
          const def2 = bumpSL(hydrateTR({ ...st.result, base: st.base }));
          const o = resolveOpposed(opp.aT, bumpSL(def2, opp.bonusSL ?? 0));
          // La BRANCHE et le statu quo se lisent au socle (`opposedBranchSuccess`, LDB 12 l.160) : la Chance
          // peut amener à l'ÉGALITÉ, qui n'est une victoire pour personne.
          return {
            result: {
              roll: def2.roll, target: st.target!, sl: def2.sl,
              success: opposedBranchSuccess(o, opp.defenderMustWin),
              ...(o.winner === 'egalite' ? { statuQuo: true as const } : {}),
            },
          };
        }
        return bumpResultSL(st);
      },
    },
  }),

  /**
   * LOT DE DÉS D'UN ÉTAL (#1426) — flux multi PARALLÈLE dégénéré : les dés sont DÉJÀ TOMBÉS (le
   * générateur les a tirés à l'ouverture), chaque rangée n'offre donc que la POSE, jamais un
   * relancement. D'où `rolled: () => true` (aucune phase pré-jet, aucun bouton « Lancer ») et
   * `resolve: () => null` (rien à résoudre — le dé ne se re-jette pas, il se REMPLACE).
   *
   * Aucun acteur : ce sont des dés du MONDE. `actor` rend `undefined`, et c'est le sentinel
   * `WORLD_STEP_OWNER` qui porte la fenêtre (cf. `modalArbiter`) — même possession que toute étape de
   * monde. Le cycle d'influence (Chance/Pacte/Résilience) n'existe pas ici : on n'influence pas la
   * météo d'un étal, on la POSE ou on la subit.
   */
  etalLot: () => makeRollFlow<PendingEtalLot, EtalLotRow>({
    key: 'pendingEtalLot',
    clotures: { valider: 'toujours' },
    multi: { slots: (p) => p.participants, idOf: (r) => r.id, replace: (p, parts) => ({ ...p, participants: parts }) },
    rolled: () => true,
    actor: () => undefined,
    die: {
      read: (r) => ({ ...deDuJet({ roll: r.value, target: r.max }), max: r.max }),
      write: (_s, _r, _a, _g, tr) => ({ value: Math.max(1, Math.min(tr.roll, tr.target)) } as unknown as Partial<EtalLotRow>),
      teste: () => undefined, // un dé d'étal tombe, il ne teste rien
    },
    // La POSE passe par l'ACCESSEUR (`die.write` ci-dessus), jamais par ici : le socle réévalue le dé
    // saisi lui-même. `resolve` n'a donc rien à faire — le dé est déjà tombé, il ne se re-jette pas.
    resolve: () => null,
    // `caps.forced` OUVRE le geste de pose (`imposerLeResultat` y est gardé). La Résilience, elle, n'est pas
    // offerte : le flux ne déclare pas le verbe `forcerLaReussite` — on n'achète pas la marchandise d'un étal.
    caps: { forcer: true },
    // Un dé de lot ne REUSSIT ni n’ECHOUE : il tombe. L’issue est scellée neutre sur sa valeur —
    // le socle exige une issue, le domaine n’en a pas à donner.
    outcome: (r) => sealOutcome(true, 0, r.value, r.max),
  }),

  /**
   * DÉ D'ÉTAPE de cascade, sur une table ou nu (#942, #1508) : la seule étape COURANTE qui porte un dé (`deDEtape`). Un
   * tirage, pas un Test : ni influence (le flux n'en déclare aucune), ni issue (scellée neutre sur le dé), ni clôture —
   * la cascade valide l'étape (`jetValider('cascade')`). Le dé se tire (`tirerLeDeDEtape`) ou se POSE (`poserLeDeDEtape`), et se
   * re-pose tant que l'étape est courante.
   */
  cascadeTirage: () => makeRollFlow<PendingCascade, CascadeStep>({
    key: 'pendingCascade',
    multi: {
      slots: (p, s) => {
        const st = p.participants[p.cursor];
        return st && deDEtape(st, catalogueDu(s)) ? [st] : [];
      },
      idOf: (st) => st.id,
      replace: remplacerLEtape,
      refusDuSlot: refusDuDeDEtape,
    },
    rolled: (st, s) => deDEtape(st, catalogueDu(s))?.roll != null,
    actor: (s, st) => (st.actorId ? porteurParId(s, st.actorId) : undefined),
    die: {
      read: (st, _a, _p, s) => {
        const de = deDEtape(st, catalogueDu(s ?? {}));
        return de ? { ...deDuJet({ roll: de.roll ?? 0, target: de.max }), max: de.max } : null;
      },
      write: (s, st, _a, get, tr) => poserLeDeDEtape(s, get, st, tr.roll),
      teste: () => undefined, // un tirage, pas un Test
    },
    resolve: (s, st, _a, get) => tirerLeDeDEtape(s, get, st),
    caps: { forcer: true },
    outcome: (st, s) => {
      const de = deDEtape(st, catalogueDu(s));
      return sealOutcome(true, 0, de?.roll ?? 0, de?.max ?? 0);
    },
  }),

  /** MALADRESSE (LDB 14) de l'étape COURANTE (`jet:'maladresse'`) : le tirage sur le Tableau des Oups !, sans cible ni
   *  influence ; sa clôture applique les Oups ! (`jetValider('maladresse')`). */
  maladresse: () => makeRollFlow<PendingCascade, CascadeStep>({
    key: 'pendingCascade',
    multi: { slots: (p) => { const m = maladresseCourante(p); return m ? [m] : []; }, idOf: (st) => st.id, replace: remplacerLEtape, refusDuSlot: refusHorsDeLEtapeCourante },
    cloture: (p) => (maladresseCourante(p) ? null : 'sansJet'),
    rolled: (st) => !!st.maladresse?.result,
    actor: (s, st) => (st.actorId ? porteurParId(s, st.actorId) : undefined),
    resolve: (s, st) => (st.maladresse ? { maladresse: { ...st.maladresse, result: rollOups(battleRng(), catalogueDu(s)) } } : null),
    outcome: (st) => sealOutcome(true, 0, st.maladresse?.result?.roll ?? 0, 100),
  }),

  /**
   * Enfoncer une porte À PLUSIEURS (EDO 11 l.89-95) — flux multi PARALLÈLE (même fabrique que le
   * Contre-sort, métier = DÉGÂTS sur objet). Test : `valeurDEnfoncement` ; bilan du Round :
   * `bilanDuRound`, lu par `jetValider('enfoncerLaPorte')`.
   */
  enfoncerLaPorte: () => makeRollFlow<PendingForceDoor, ForceDoorParticipant>({
    key: 'pendingForceDoor',
    clotures: { valider: 'toujours', annuler: 'toujours' },
    die: roll3Die<ForceDoorParticipant, PendingForceDoor>((s, r, actor) => actor && testDEnfoncement(actor, armeDEnfoncement(actor, r), catalogueDu(s))),
    multi: { slots: (p) => p.participants, idOf: (r) => r.id, replace: (p, parts) => ({ ...p, participants: parts }) },
    rolled: (r) => !!r.result,
    actor: (s, r) => porteurParId(s, r.id),
    resolve: (s, r, actor, _get, forced, p) => {
      if (!actor || !p) return null;
      const arme = armeDEnfoncement(actor, r);
      const cat = catalogueDu(s);
      const value = valeurDEnfoncement(actor, arme, cat);
      const jet: JetDeTest = { porteur: actor.id, teste: testDEnfoncement(actor, arme, cat) };
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : DR maximal (dé MEILLEUR) → dégâts max (LDB 17 l.68).
        const cible = cibleDuTest(value);
        const die = bestForcedRoll(value);
        const f = forcedTR(jet, die, cible, evaluateTest(die, cible).sl);
        return { result: { roll: f.roll, target: value, sl: f.sl, damage: degatsDEnfoncement(actor, arme, f.sl, p.doorBE) } };
      }
      const t = rollTest(jet, value, 'intermediaire', battleRng());
      return { result: { roll: t.roll, target: t.target, sl: t.sl, damage: degatsDEnfoncement(actor, arme, t.sl, p.doorBE) } };
    },
    outcome: (r) => cleanRollOutcome(r.result), // d100 propre réussi (LDB 12 l.25-28)
    caps: { forcer: true },
    bonus: {
      // Chance « +1 DR » : +1 au DR → +1 dégât (avant réduction par le BE).
      derive: (_s, r, actor, p) => {
        if (!r.result || !p) return null;
        const t = bumpSL(r.result);
        return { result: { ...t, damage: degatsDEnfoncement(actor, armeDEnfoncement(actor, r), t.sl, p.doorBE) } };
      },
    },
  }),

  /**
   * Désengagement — Test opposé d'Esquive, ou de Représentation (Acrobaties) (LDB 15 l.43-68 ; CRB 035 l.49). Le JET INITIAL ouvre la phase (`ouvrirLeJet` :
   * choice → esquive) ; le jet du foe (`p.atk`) reste figé.
   * Issue BINAIRE (success/tie/fail) → pas de choix du dé.
   */
  desengagement: () => opposedBinaryFlow<PendingDisengage>({
    key: 'pendingDisengage',
    rolled: (p) => !!p.result,
    actorId: (p) => p.moverId,
    // Esquive (`mountedDodgeMods`), ou Représentation (Acrobaties), et la source du partant en Surnombre. LDB 15 l.49 ;
    // CRB 035 l.49
    rollActor: (s: Jeu & Partial<CatalogueDeLaPartie>, actor) => {
      const cat = catalogueDu(s);
      const enSurnombre = ligneDeRegle('desengagement', 'en-surnombre', undefined, cat);
      if (enSurnombre && !('sens' in enSurnombre)) throw new Error('Règle « desengagement » : la rangée « en-surnombre » en vigueur n’est pas une source de Désavantage.');
      const sources = enSurnombre && s.battle && surnombreSubi(s.battle.combatants, actor, cat) ? [enSurnombre] : [];
      if (!s.pendingDisengage?.parAcrobaties) return rollMeleeDefender(actor, 'esquive', battleRng(), mountedDodgeMods(actor, cat), undefined, undefined, undefined, cat, sources);
      const sujet = { skill: ACROBATIES };
      return { ...rollTest({ porteur: actor.id, teste: sujet }, testValue(actor, sujet, undefined, cat), 'intermediaire', battleRng(), 0, undefined, cat, sources), base: skillBaseValue(actor, sujet, cat) };
    },
    teste: (actor, s) => designeGaranti(testeDuDesengagement(actor, !!s.pendingDisengage?.parAcrobaties, catalogueDu(s)), actor.id),
    actorTR: (p) => p.def, putActorTR: (tr) => ({ def: tr }),
    foeTR: (p) => p.atk, // jet du foe FIGÉ (LDB 15 l.43-68)
    // « Esquiver » : au menu seulement, option fermée par `refusDEsquiveDeDesengagement`.
    ouvrirLeJet: (s, p) => (s.battle && p.phase === 'choix' && !p.refusEsquive ? { phase: 'esquive' } : null),
    // LDB 15 l.49, l.63
    refusDAnnuler: (s, p) => (p.phase !== 'choix' ? refusDeRenoncer(s, p.moverId) : null),
  }),

  /**
   * « Au Contact » — Test opposé de Corps à corps (LDB 62 l.176, Option « Longueur d'arme »). CALQUE
   * du Désengagement, sans phase de menu : le jet du foe (`p.atk`) reste FIGÉ ; seul le jet de Corps à corps du mover se (re)joue (Chance/+1 DR/Pacte/
   * Résilience). Issue BINAIRE (success/tie/fail) → la Résilience fait simplement l'emporter.
   */
  auContact: () => opposedBinaryFlow<PendingAuContact>({
    key: 'pendingAuContact',
    rolled: (p) => !!p.result,
    actorId: (p) => p.moverId,
    rollActor: (s, actor) => rollDisengageAttack(actor, battleRng(), catalogueDu(s)), // Corps à corps du mover (LDB 62 l.176)
    teste: (actor, s) => attackTestOf(actor, actor.weapons[0], 'melee', { cat: catalogueDu(s) }),
    actorTR: (p) => p.def, putActorTR: (tr) => ({ def: tr }),
    foeTR: (p) => p.atk,
    // LDB 62 l.176
    refusDAnnuler: (s, p) => (p.result ? refusDeRenoncer(s, p.moverId) : null),
  }),

  /**
   * Empoignade — Test opposé de FORCE (LDB 14 l.161). CALQUE EXACT d'Au Contact : le jet de Force du foe
   * (`p.atk`) reste FIGÉ ; seul le jet de Force de l'acteur (`p.def`) se (re)joue (Chance/+1 DR/Pacte/
   * Résilience). Issue BINAIRE (success/tie/fail) → la Résilience fait simplement l'emporter (Dégâts/Empêtré).
   */
  empoignade: () => opposedBinaryFlow<PendingGrapple>({
    key: 'pendingGrapple',
    rolled: (p) => !!p.result,
    actorId: (p) => p.actorId,
    rollActor: (s, actor) => rollGrappleForce(actor, battleRng(), catalogueDu(s)), // Force de l'acteur (LDB 14 l.161)
    teste: () => ({ characteristic: 'force' }), // LDB 14 l.161
    actorTR: (p) => p.def, putActorTR: (tr) => ({ def: tr }),
    foeTR: (p) => p.atk,
    // LDB 14 l.161
    refusDAnnuler: (s, p) => (p.result ? refusDeRenoncer(s, p.actorId) : null),
    // Ouverte pour « Briser » seul, la fenêtre ne lance le Test que son prix payable. LDB 14 l.161 ; LDB 85 l.405
    ouvrirLeJet: (s, p) => {
      const actor = s.battle && inBattleId(s.battle, p.actorId);
      const foe = s.battle && inBattleId(s.battle, p.foeId);
      return s.battle && actor && foe && !refusDuPrixDeLEmpoignade(s.battle, actor, foe, p.membre, catalogueDu(s)) ? {} : null;
    },
  }),

  /**
   * « Fuir » (LDB 15 l.63-66) — flux MULTI HÉTÉROGÈNE à 2 slots, un par ACTEUR :
   *  - `backstab` : le coup dans le dos du FRAPPEUR (Test de Corps à corps NON opposé, +20 dos tourné,
   *    `resolveBackstabAttack`) — son `AttackResult` COMPLET est porté par le slot et appliqué par
   *    l'applicateur canonique d'attaque (`jetValider('fuite')`), Critique et dépassement compris ;
   *  - `touche` : le Test de la fiche `fuite` du FUYARD, dû seulement si le coup lui a fait perdre des PB —
   *    échec appliqué par `jetValider('fuite')` (LDB 15 l.66).
   * Chaque slot porte SON cycle d'influence, et son `interactive` suit le contrôleur de SON acteur.
   * Le slot `touche` est RETIRÉ dès que le coup dans le dos est résolu sans Blessure (plus de jet dû).
   */
  fuite: () => makeRollFlow<PendingDisengage, FleeSlot>({
    key: 'pendingDisengage',
    multi: {
      slots: (p) => p.fuir?.participants ?? [],
      idOf: (slot) => slot.id,
      replace: (p, slots) => ({ ...p, fuir: { participants: prunedFleeSlots(slots) } }),
    },
    rolled: (slot) => (slot.kind === 'backstab' ? !!slot.result : !!slot.jet),
    // Le coup dans le dos est porté, puis le Test du fuyard quand il est dû (LDB 15 l.66) ; une rangée témoin se lance
    // à la clôture (`jetValider('fuite')`).
    jetPose: (p) => !!fleeBackstab(p)?.result && (!fleeToucheDu(p) || !!fleeTouche(p)?.jet || fleeTouche(p)?.interactive === false),
    actor: (s, slot) => porteurParId(s, slot.id),
    caps: {
      forcer: true,
    },
    // ACCESSEUR DE DÉ de CHAQUE slot — coup dans le dos (un double 11 y inflige un Coup Critique,
    // LDB 13 l.183) comme Test `fuite` (binaire : le dé en fixe le DR, jamais l'issue forcée).
    die: {
      read: (slot) => (slot.kind === 'backstab'
        ? (slot.result?.attackerDetail
          ? deDuJet(slot.result.attackerDetail, true)
          : null)
        : pick4(slot.jet)),
      teste: (s, slot, actor) => (slot.kind === 'touche' ? designeGaranti(slot.test, slot.test.label) : actor && attackTestOf(actor, backstabWeapon(actor, catalogueDu(s)), 'melee', { cat: catalogueDu(s) })),
      write: (s, slot, actor, get, tr, p) => {
        if (slot.kind === 'touche') return { jet: jetPose(tr) };
        const t = p ? actorIn(s, p.moverId) : undefined;
        return actor && t ? { result: rederivePassiveAttack(actor, t, backstabWeapon(actor, get().catalogue), tr, 'melee',
          { rng: battleRng(), fige: slot.result?.critLocation, catalogue: get().catalogue }, undefined, false, frozenDifficulty(slot.result?.attackerDetail)) } : null;
      },
    },
    resolve: (s, slot, actor, get, forced, p) => {
      if (!actor || !p) return null;
      if (slot.kind === 'touche') {
        // RAW LDB 17 l.68 : avant le jet (jet==null → dé par défaut) OU après un échec. Le choix du dé
        // vaut AUSSI ici (Test binaire : le dé fixe le DR affiché, l'issue forcée reste une réussite).
        const ligne = ligneDuTestNomme(actor, slot.test, get().catalogue);
        const jet = jetDuTestNomme(actor, slot.test);
        if (forced) { const f = forcedBinarySuccess(jet, slot.jet, cibleDe(ligne)); return f ? { jet: f } : null; }
        return { jet: jetPose(jetDeLaLigne(jet, ligne)) };
      }
      const target = actorIn(s, p.moverId); // le fuyard reçoit le coup
      if (!target) return null;
      const weapon = backstabWeapon(actor, get().catalogue); // Test de CORPS À CORPS (l.63) : arme de mêlée, jamais l'arc en main
      if (forced) {
        const ad = slot.result?.attackerDetail;
        if (!ad) return null; // rien à forcer avant le jet (la modale lance puis force)
        // Dé PAR DÉFAUT = LE MEILLEUR (LDB 17 l.68), jamais le dé raté courant.
        const bDie = bestForcedRoll(ad.target);
        const atk2 = forcedTR({ porteur: actor.id, teste: attackTestOf(actor, weapon, 'melee', { cat: catalogueDu(s) }) }, bDie, cibleBrute(ad), Math.max(evaluateTest(bDie, cibleBrute(ad)).sl, 1));
        return { result: rederivePassiveAttack(actor, target, weapon, atk2, 'melee',
          { rng: battleRng(), fige: slot.result?.critLocation, catalogue: get().catalogue }, undefined, false, frozenDifficulty(ad)) };
      }
      return { result: resolveBackstabAttack(actor, target, battleRng(), get().catalogue) };
    },
    outcome: (slot) => (slot.kind === 'backstab' ? testOutcome(slot.result?.attackerDetail) : testOutcome(slot.jet)),
    bonus: {
      // Chance « +1 DR » (LDB 17 l.24) : sur le coup dans le dos, le DR nourrit les Dégâts (re-dérivation
      // complète) ; sur le Test `fuite`, il réduit le nombre d'États Brisés (`broken = 1 + max(0,-sl)`) sans
      // toucher à `success`, qui reste dérivé du d100 (LDB 12 l.11).
      guard: (slot) => (slot.kind === 'backstab' ? !!slot.result?.attackerDetail : !!slot.jet),
      derive: (s, slot, actor, p) => {
        if (slot.kind === 'touche') return { jet: { ...slot.jet!, sl: slot.jet!.sl + 1 } };
        const target = p ? actorIn(s, p.moverId) : undefined;
        if (!target) return null;
        const atk2 = bumpSL(hydrateAttackTR(slot.result!.attackerDetail!, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return { result: rederivePassiveAttack(actor, target, backstabWeapon(actor, catalogueDu(s)), atk2, 'melee',
          { rng: battleRng(), fige: slot.result!.critLocation, catalogue: catalogueDu(s) }, undefined, false, frozenDifficulty(slot.result!.attackerDetail)) };
      },
    },
  }),

  /**
   * Battement (LDB 10 l.103 / AA 13 l.17) : Action, Test de Corps à corps NON opposé, jet MONO
   * d'attaquant influençable — l'issue métier
   * (`resolveBattement` dans `jetValider('battement')`, pas une attaque à Dégâts). Le jet de CC est figé ici ;
   * `caps.forced` autorise la Résilience (dé PAR DÉFAUT = DR max → retire le plus d'Avantage). PAS de
   * `picker` : l'Avantage retiré ne dépend que du DR (`battementRemoval`), aucun Coup Critique ni
   * localisation ne rend un dé PRÉCIS meilleur que le DR max — le choix du dé n'apporterait rien (≠ attaque).
   */
  battement: () => makeRollFlow<PendingBattement>({
    key: 'pendingBattement',
    clotures: { annuler: 'toujours' },
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.attackerId),
    caps: { forcer: true },
    resolve: (s, _p, actor) => {
      if (!actor) return null;
      return { result: rollManeuverAttacker(actor, 'capacite-de-combat', battleRng(), undefined, catalogueDu(s)) };
    },
    outcome: (p) => testOutcome(p.result),
    // Test de CC NON opposé. Résilience (dé PAR DÉFAUT = DR max, LDB 17 l.68) + Chance « +1 DR » par `bumpSL`
    // (success intact — le vieux `bonus` forçait `success:true` : bug, LDB 17 l.24 ; LDB 12 l.11) via la lentille.
    lens: {
      actorTR: (p) => p.result ?? null,
      applyRoll: (_s, _slot, _actor, _get, tr) => ({ result: tr }),
      dieTarget: (p, actor, s) => (p.result?.target != null ? cibleBrute(p.result) : cibleDe(ligneDAttaquantDeManoeuvre(actor, 'capacite-de-combat', undefined, catalogueDu(s ?? {})))),
      teste: (s, _p, actor) => attackTestOf(actor, undefined, 'melee', { cat: catalogueDu(s) }),
    },
    // Inversion (LDB 12 l.42) : le Test de Corps à corps du Battement (LDB 10 l.103) — jeton
    // d'Entraînement au Combat (LDB 23 l.209).
    reverse: {
      skillOf: (s, _p, actor) => attackTestOf(actor, undefined, 'melee', { cat: catalogueDu(s) }),
      current: (p) => (p.result ? { roll: p.result.roll, cible: cibleBrute(p.result) } : null),
      evaluate: (_s, p, _a, _g, tr) => ({
        patch: { result: hydrateTR({ roll: tr.roll, ...cibleMesuree(p.result!), base: p.result!.base, success: tr.success, sl: tr.sl }) },
        issue: tr,
      }),
    },
  }),

  /**
   * Distraire : Mouvement, Test OPPOSÉ du Test choisi du mover (`p.test`) contre celui du foe (`p.defRoll`, FIGÉ) ; seul
   * le jet du mover (`p.atk`) se (re)joue. Issue BINAIRE (success/tie/fail) → la Résilience fait simplement l'emporter.
   * L'issue métier (`resolveDistraire`) vit dans `jetValider('distraire')`. LDB 10 l.364 ; CRB 021 l.199 ; départage
   * LDB 12 l.160.
   */
  distraire: () => opposedBinaryFlow<PendingDistraire>({
    key: 'pendingDistraire',
    actorId: (p) => p.moverId,
    rollActor: (s, actor) => {
      const cat = catalogueDu(s);
      const sujet = { skill: garanti(s.pendingDistraire, actor.id, 'Distraire en attente').test };
      return { ...rollTest({ porteur: actor.id, teste: sujet }, testValue(actor, sujet, undefined, cat), 'intermediaire', battleRng()), base: skillBaseValue(actor, sujet, cat) };
    },
    teste: (actor, s) => ({ skill: garanti(s.pendingDistraire, actor.id, 'Distraire en attente').test }),
    actorTR: (p) => p.atk, putActorTR: (tr) => ({ atk: tr }), // mover = « attaquant » : son jet = `p.atk`
    foeTR: (p) => p.defRoll, // jet du foe FIGÉ
  }),

  /** Manœuvre de créature (Souffle/Vomi/Langue/Regard/Étreinte — LDB 85) qu'un héros active. Le jet
   *  INFLUENÇABLE est celui de l'ATTAQUANT (CC/CT) ; l'APPLICATION (jets des défenseurs + opposition)
   *  vit dans `jetValider('manoeuvre')`/`applyMan<X>`, pas ici. Un seul effort de souffle → un jet d'attaquant
   *  (LDB 85 l.318/445, relu influençable). Vomi : +40 d'attaquant (l.445) baked dans le jet. PAS de
   *  `picker` : le jet d'attaquant ne nourrit que le DR de l'OPPOSITION (`resolveManeuver` → `resolveOpposed`
   *  → marge), aucun Coup Critique ni localisation ne dépend du dé PRÉCIS (≠ attaque) → un dé
   *  choisi n'apporte rien de plus que le DR max de la Résilience par défaut. */
  manoeuvre: () => makeRollFlow<PendingManeuver>({
    key: 'pendingManeuver',
    clotures: { annuler: 'toujours' },
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.attackerId),
    caps: { forcer: true },
    resolve: (s, p, actor) => {
      if (!actor) return null;
      const cat = catalogueDu(s);
      return { result: rollManeuverAttacker(actor, statDeManoeuvre(actor, p, cat), battleRng(), maneuverAttackerDifficulty(p.kind), cat) };
    },
    outcome: (p) => testOutcome(p.result),
    // Test de CC/CT NON opposé (le dé ne nourrit que le DR d'OPPOSITION, aucun Critique). Résilience (dé
    // PAR DÉFAUT = DR max, LDB 17 l.68) + Chance « +1 DR » par `bumpSL` (success intact — LDB 17 l.24) via
    // la lentille — CALQUE `battement`. Cette lentille FOURNIT l'ACCESSEUR DE DÉ : le joueur CHOISIT son dé
    // (LDB 17 l.68, inconditionnel) et peut le FIXER (option de confort) ; la cible = combatValue(stat) +
    // Difficulté de la manœuvre, correcte avant le jet comme après.
    lens: {
      actorTR: (p) => p.result ?? null,
      applyRoll: (_s, _slot, _actor, _get, tr) => ({ result: tr }),
      dieTarget: (p, actor, s) => {
        if (p.result?.target != null) return cibleBrute(p.result);
        const cat = catalogueDu(s ?? {});
        return cibleDe(ligneDAttaquantDeManoeuvre(actor, statDeManoeuvre(actor, p, cat), maneuverAttackerDifficulty(p.kind), cat));
      },
      // Le Test de CC ou de CT de l'attaquant, le sujet de `rollManeuverAttacker`. LDB 85
      teste: (s, p, actor) => attackTestOf(actor, undefined, statDeManoeuvre(actor, p, catalogueDu(s)) === 'capacite-de-combat' ? 'melee' : 'distance', { cat: catalogueDu(s) }),
    },
  }),

  /** Course (LDB 15 l.41) : le Test de `p.test`, posé par l'ouvreur (`testDuCavalier`), Mouvement de la monture à cheval (LDB 14 l.179). */
  course: () => makeRollFlow<PendingRun>({
    key: 'pendingRun',
    // ACCESSEUR DE DÉ : le d100 du Test `course` ; la distance se REPROJETTE par `runFromTest` (engine).
    die: {
      read: (p) => pick4(p.result),
      write: (s, _p, actor, _g, tr) => (s.battle && actor ? { result: runFromTest(tr) } : null),
      teste: (_s, p) => designeGaranti(p.test, p.test.label),
    },
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.combatantId),
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      if (!s.battle || !actor) return null;
      if (forced) {
        if (p.result?.success) return null; // rien à forcer si déjà réussi
        const base = p.result;
        // RAW LDB 17 l.68 : avant le jet (result==null → on choisit 01) OU après un échec ; avant le jet,
        // la cible est celle que le dé aurait affrontée (`cibleDuTest`, la même que `rollTest`).
        const tr = forcedTR(jetDuTestNomme(actor, p.test), base?.roll ?? 1, base ? cibleBrute(base) : cibleDe(ligneDuTestNomme(actor, p.test, catalogueDu(s))), Math.max(0, base?.dr ?? 0));
        return { result: runFromTest(tr) };
      }
      return { result: runFromTest(jetDeLaLigne(jetDuTestNomme(actor, p.test), ligneDuTestNomme(actor, p.test, catalogueDu(s)))) };
    },
    outcome: (p) => sealOutcome(!!p.result?.success, p.result?.dr ?? 0, p.result?.roll ?? 0, p.result?.target ?? 0),
    // Chance « +1 DR » (LDB 17 l.24) : le porteur du DR est `dr` (PAS `sl`) → dérive BESPOKE (pas lentillée), dont
    // `distanceDeCourse` lit la distance (LDB 15 l.41). N'écrit PAS `success`, dérivé du d100 (LDB 12 l.11).
    bonus: {
      guard: (p) => !!p.result, // pas de +DR avant le jet
      derive: (_s, p) => {
        if (!p.result) return null;
        return { result: { ...p.result, dr: p.result.dr + 1 } };
      },
    },
  }),

  /** Chute VOLONTAIRE (LDB 15 l.82) : le Test de `p.test` — DR-driven comme `run` (Chance « +1 DR »
   *  = 1 m de chute en moins, pas binaire). Flux MULTI (EDO 01 l.231) : une rangée par TOMBANT, sa hauteur
   *  lue par `metresRetenus`. `part.attempt` (déclaration pré-jet, `jetRegler('chute', 'tenter', …)`) gate le jet : `false` =
   *  chute pleine SANS Test (jamais de `roll`) ; aucune rangée ne roule tant qu'une autre n'a pas déclaré
   *  (`phaseDeChute`). */
  chute: () => makeRollFlow<PendingFall, TombantParticipant>({
    key: 'pendingFall',
    multi: { slots: (p) => p.participants, idOf: (part) => part.id, replace: (p, parts) => ({ ...p, participants: parts }), refusDuSlot: refusDuJetDeChute },
    die: {
      read: (part) => pick4(part.result),
      write: (_s, part, _a, _g, tr, p) => ({ result: fallFromTest(tr, metresRetenus(p, part)) }),
      teste: (_s, _part, _a, p) => designeGaranti(p.test, p.test.label),
    },
    rolled: (part) => !!part.result,
    // Plus rien n'est dû : chaque tombant a déclaré, et chacun qui TENTE le Test l'a lancé (LDB 15 l.82).
    jetPose: (p) => rangeesDuesDeChute(p).length === 0,
    clotures: { valider: 'toujours' },
    cloture: (p) => (phaseDeChute(p) === 'choix' ? 'declarationsDues' : rangeesDuesDeChute(p).length ? 'jetNonLance' : null),
    actor: (s, part) => porteurParId(s, part.id),
    caps: { forcer: true },
    resolve: (s, part, actor, _get, forced, p) => {
      if (!actor || !p || part.attempt !== true || phaseDeChute(p) !== 'jet') return null;
      const metres = metresRetenus(p, part);
      if (forced) {
        if (part.result?.success) return null; // rien à forcer si déjà réussi
        const base = part.result;
        const tr = forcedTR(jetDuTestNomme(actor, p.test), base?.roll ?? 1, base ? cibleBrute(base) : cibleDe(ligneDuTestNomme(actor, p.test, catalogueDu(s))), Math.max(0, base?.dr ?? 0));
        return { result: fallFromTest(tr, metres) };
      }
      return { result: fallFromTest(jetDeLaLigne(jetDuTestNomme(actor, p.test), ligneDuTestNomme(actor, p.test, catalogueDu(s))), metres) };
    },
    outcome: (part) => sealOutcome(!!part.result?.success, part.result?.dr ?? 0, part.result?.roll ?? 0, part.result?.target ?? 0),
    // Chance « +1 DR » (LDB 17 l.24) réduit la chute d'1 m de plus (LDB 15 l.82 : « pour chaque DR, 1 m
    // de moins ») — porteur BESPOKE `dr`/`effectiveMetres` (comme `course`/`dr`), pas `sl`.
    bonus: {
      guard: (part) => !!part.result,
      derive: (_s, part, _actor, p) => {
        if (!part.result || !p) return null;
        const dr = part.result.dr + 1;
        return { result: { ...part.result, dr, effectiveMetres: Math.max(0, metresRetenus(p, part) - Math.max(0, dr)) } };
      },
    },
  }),

  /** Manœuvre navale = TEST D'ÉQUIPAGE (MDG 14) : chaque rôle tenu lance SON Test (multi-jets). PJ = interactif
   *  (Chance/+1 DR/Pacte/Résilience sur SON jet) ; marin PNJ = témoin (auto-roulé à l'ouverture). La SOMME des DR
   *  (essentiel ×2) + Moral nourrit la Progression — calculée à la confirmation (`jetValider('manoeuvreDuNavire')`). Forced
   *  (Résilience) = DR max du contributeur. Patron `forceDoor`. */
  manoeuvreDuNavire: () => makeRollFlow<PendingShipManeuver, ShipManeuverParticipant>(crewRoleFlowSpec('pendingShipManeuver')),

  /** TIR DE BATTERIE = Test d'équipage des Artilleurs (MDG 14 l.128) — JUMEAU de `shipManeuver` (mêmes
   *  `rollCrewRole`/`forceCrewRole`) ; le total (`maneuverCrewTotal`) = DR PARTAGÉ de la volée, appliqué par
   *  `jetValider('tirDeBatterie')`. Forced (Résilience) = DR max du contributeur. */
  tirDeBatterie: () => makeRollFlow<PendingShipBattery, ShipBatteryParticipant>(crewRoleFlowSpec('pendingShipBattery')),

  /** Étape-PARTICIPANTS d'une CASCADE (batch multi, seam de jet #275 Décision 4 cran 1) : UNE rangée par
   *  contributeur GÉNÉRIQUE de l'étape COURANTE (`pendingCascade.participants[cursor].participants`,
   *  `BatchParticipant`) — chaque participant lance un Test « +0 » sur sa cible EFFECTIVE bakée à la
   *  construction (`rollBatchParticipant` / `forceBatchParticipant` pour la Résilience). AUCUN concept de
   *  domaine : le flux ne connaît ni rôle ni navire, seule la LOCALISATION des slots diverge (au cursor,
   *  pas au top-level du pending). L'AGRÉGAT (`step.aggregate`) est calculé par `cascade.commitStep` à la
   *  validation de l'étape — ce flux ne fait QUE le jet individuel.
   *
   *  Étape OPPOSÉE (`meta.opposed`) : le jet d'adversaire est FIGÉ, jeté UNE fois par le producteur, et
   *  chaque rangée s'y oppose (LDB 13 l.67) — l'issue vient d'`opposedCascadeRoll`, jamais de
   *  `roll ≤ cible`, au premier jet comme à chaque influence (calque de l'étape MONO `cascade`). */
  cascadeEnBande: () => makeRollFlow<PendingCascade, BatchParticipant>({
    key: 'pendingCascade',
    // ACCESSEUR DE DÉ propre à ce flux (calque de l'étape MONO `cascade`) : un dé CHOISI/FIXÉ doit
    // écrire une issue COMPLÈTE. L'accesseur générique `roll3Die` n'écrit que `{roll,target,sl}` ;
    // la rangée porte SON verdict (`CascadeRoll.success`, lu par `outcome`), donc un `success` absent
    // vaudrait échec — la Résilience se dépenserait pour rien. Étape OPPOSÉE : on RÉ-OPPOSE le dé posé
    // au jet figé (le dé choisi doit peser sur l'opposition, pas sur un `roll ≤ cible` qui n'est pas
    // la règle du site) ; sinon l'issue est celle du dé.
    die: {
      read: (r: BatchParticipant) => (estJete(r.result) ? deDuJet(r.result) : null),
      write: (s: Jeu, r: BatchParticipant, _a: Combatant | undefined, _g: Get, tr: TestResult) =>
        ({ result: evaluerRangeeBatch(r, tr, currentStepFreeze(s)) }) as Partial<BatchParticipant>,
      // Même plancher que l'étape MONO : sur une bande OPPOSÉE, le dé choisi par la Résilience EMPORTE
      // l'opposition (LDB 17 l.68), il ne la retente pas.
      floorSL: (_r: BatchParticipant, _a: Combatant | undefined, p: PendingCascade) => {
        const opp = stepOpposedFreeze(p.participants[p.cursor]);
        return opp ? plancherOpposeForce(opp.aT.sl, false) : 1;
      },
      teste: (_s: Jeu, r: BatchParticipant) => r.teste,
    },
    multi: {
      slots: (p) => p.participants[p.cursor]?.participants ?? [],
      idOf: (r) => r.id,
      replace: (p, parts) => ({
        ...p,
        participants: p.participants.map((st, i) => (i === p.cursor ? { ...st, participants: parts } : st)),
      }),
    },
    rolled: (r) => !!r.result,
    actor: (s, r) => porteurParId(s, r.id),
    // Une bande met en jeu les mêmes règles qu'une étape seule, et chaque rangée les joue POUR ELLE :
    // Résilience (`forced`) et Résistance (Menace) (`resister`, LDB 10 l.1016-1020).
    caps: {
      forcer: true,
      // Le tag `menace` de la rangée (`PendingBase.menace`, posé à la construction par le producteur de
      // la bande — comme sur l'étape mono) ouvre le verbe ; `resolve` reçoit alors `{ sl: BE }`.
      resister: true,
    },
    // Le jet se lit sur la RANGÉE (cible bakée) : une rangée de monde (`WORLD_STEP_OWNER`, sans fiche) se lance
    // comme les autres, et `actor` absent ferme seul les influences (`fermetures`). #4243
    resolve: (s, r, _actor, _get, forced) => {
      if (refusSansJet(r) != null) return null; // ligne non tentable : ni jet, ni Résilience, ni Résistance (LDB 09 l.30 ; #2588 Q1)
      // Résistance (Menace), LDB 10 l.1016-1020 : auto-succès de CETTE rangée à DR IMPOSÉ (aucun dé,
      // aucune ré-opposition — calque de l'étape MONO) ; les autres rangées de la bande sont intactes.
      if (forced?.sl != null) {
        const f = bumpSL(forcedTR(jetDeLaRangee(r), 1, cibleDe(r), forced.sl), modificateurDeDRDeCascade(r));
        return { result: { roll: f.roll, target: r.target, sl: f.sl, success: f.success } };
      }
      // Résilience : le défenseur d'une opposition RÉSISTE (binaire, `forceBatchParticipant` rend
      // `success:true`) — l'attaquant figé ne l'emporte plus, comme sur l'étape MONO.
      return { result: forced ? forceBatchParticipant(r) : rollBatchParticipant(r, battleRng(), currentStepFreeze(s)) };
    },
    // La rangée PORTE son verdict (`CascadeRoll.success` — opposition comprise) : l'issue le LIT au
    // lieu de recomparer dé et cible, qui ne décrit qu'un Test simple.
    outcome: (r) => testOutcome(r.result),
    // Inversion (LDB 12 l.42) PAR RANGÉE : la Compétence de la rangée, le contexte de la bande. Rangée
    // immunisée (Détermination) ou témoin : rien à inverser.
    reverse: {
      skillOf: (s, r) => {
        const st = s.pendingCascade?.participants[s.pendingCascade.cursor];
        return !st || st.evaluation === 'seuil' ? null : requeteDEtape(st, r);
      },
      current: (r) => (!r.immune && estJete(r.result) ? { roll: r.result.roll, cible: cibleBrute(r.result) } : null),
      evaluate: (s, r, _a, _g, tr) => {
        const result = evaluerRangeeBatch(r, hydrateTR({ ...tr, base: r.base }), currentStepFreeze(s));
        return { patch: { result } as Partial<BatchParticipant>, issue: { roll: result.roll, sl: result.sl, success: result.success } };
      },
    },
    // Chance « +1 DR » (LDB 17 l.24) : sur une rangée OPPOSÉE, on RE-OPPOSE le jet amélioré au jet figé
    // (le +1 peut faire BASCULER l'issue) — sinon simple report du DR.
    bonus: {
      derive: (s, r) => {
        const opp = currentStepFreeze(s);
        if (!opp || !estJete(r.result)) return bumpResultSL(r);
        const def2 = bumpSL(hydrateTR({ ...r.result, base: r.base }));
        return { result: opposedCascadeRoll(def2, opp, r.target, r.base) };
      },
    },
  }),

  /** CHANSON DE MARIN (Talent, MDG 09 l.32-40) : Test de **Divertissement (Chant)** du chanteur — la
   *  chanson doit être CHOISIE au pré-jet (OptionChooser). Réussi → effet 3 min + DR sur l'équipage
   *  (`jetValider('chansonDeMarin')`). Résilience : 01 → DR max (durée maximale). */
  chansonDeMarin: () => makeRollFlow<PendingShanty>({
    key: 'pendingShanty',
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.singerId),
    caps: { forcer: true },
    resolve: (s, p, actor, get) => p.shantyId // chanson non choisie → pas de jet
      ? simpleTestResultResolve((_p, a) => valeurDeChanson(a, get().catalogue), 'intermediaire', TEST_DE_CHANSON)(s, p, actor)
      : null,
    outcome: (p) => testOutcome(p.result),
    // Chance/Résilience GLOBALES via la lentille `result` (LDB 17) : +1 DR = +1 min de chant (MDG 09 l.38, durée ∝ DR).
    lens: resultRollLens((_p, actor, s) => cibleDuTest(valeurDeChanson(actor, catalogueDu(s ?? {}))), TEST_DE_CHANSON),
  }),

  /** Focalisation (Test étendu de magie) — vaut en combat ET hors combat (`porteurParId`). */
  focalisation: () => makeRollFlow<PendingFocus>({
    key: 'pendingFocus',
    clotures: { annuler: 'toujours' },
    die: {
      read: (p) => (p.result?.target != null ? deDuJet({ roll: p.result.roll, target: p.result.target }) : null),
      // Un dé SAISI s'évalue au naturel, modificateurs propres du Test compris (`castTestDRMods`,
      // la même source que la voie naturelle `resolveFocus`).
      write: (s, p, actor, _g, tr) => {
        const spell = entreeDe('spells', p.spellId, catalogueDu(s));
        if (!p.result || !actor || !spell) return null;
        const adj = withCastTestDRMods(actor, 'focalisation', tr, { spell, sea: { atSea: seaMagicContext(s).atSea } }, catalogueDu(s));
        return { result: { ...p.result, roll: adj.roll, target: adj.target, sl: adj.sl, success: adj.success, dr: Math.max(0, adj.sl), ...critiqueEtMaladresseDeFocalisation(adj, spell, seaMagicContext(s).atSea, catalogueDu(s)) } };
      },
      teste: (s, p, actor) => { const spell = entreeDe('spells', p.spellId, catalogueDu(s)); return actor && spell ? testeDeFocalisation(actor, spell) : undefined; },
    },
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.casterId),
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      const spell = entreeDe('spells', p.spellId, catalogueDu(s));
      if (!actor || !spell) return null;
      if (forced) {
        const base = p.result;
        // RAW LDB 17 l.68 « vous choisissez le résultat » : sans enjeu de double, le choix
        // rationnel = LE MEILLEUR dé (`bestForcedRoll`, policy-aware) → DR MAXIMUM quand la cible du
        // Test est connue (post-échec) ; pré-jet (résultat synthétique sans cible), plancher DR 1.
        // Le dé passe par la MÊME source de modificateurs que les deux autres voies.
        const die = base?.target != null ? bestForcedRoll(base.target) : 1;
        const sea = { atSea: seaMagicContext(s).atSea };
        const teste = testeDeFocalisation(actor, spell);
        const valeur = focusValueOf(actor, spell, catalogueDu(s));
        const sl = base?.target != null
          ? forcedTR({ porteur: actor.id, teste: garanti(teste, actor.id, 'Focalisation du jet posé') }, die, cibleDe({ ...base, target: base.target }), Math.max(withCastTestDRMods(actor, 'focalisation', evaluateTest(die, cibleDe({ ...base, target: base.target })), { spell, sea }, catalogueDu(s)).sl, 1)).sl
          : teste && valeur != null
            ? forcedTR({ porteur: actor.id, teste }, die, cibleDuTest(valeur + windsMagicModOf(s.battle), 'intermediaire'), Math.max(base?.sl ?? 1, 1)).sl
            : Math.max(base?.sl ?? 1, 1);
        // `base?.malepierreConsumed` (déjà figé au Round précédent) est REPORTÉ : forcer le résultat
        // ne consomme ni ne restitue une seconde fois la réserve de malepierre.
        return { result: { dr: Math.max(base?.dr ?? 0, sl), success: true, isCritical: base?.isCritical ?? false, isFumble: false, roll: die, target: base?.target, sl, ...(base?.malepierreConsumed ? { malepierreConsumed: base.malepierreConsumed } : {}) } };
      }
      return { result: resolveFocus(actor, spell, battleRng(), 'intermediaire', seaMagicContext(s).atSea, windsMagicModOf(s.battle), undefined, undefined, catalogueDu(s)) };
    },
    outcome: (p) => sealOutcome((p.result?.dr ?? -1) > 0, p.result?.dr ?? 0, p.result?.roll ?? 0, p.result?.target ?? 0), // DR nul = raté (aucun DR gagné → rejouable)
    bonus: {
      derive: (_s, p) => ({ result: { ...p.result!, dr: p.result!.dr + 1 } }),
    },
  }),

  /** Dissipation permanente (LDB 46 l.158-160) : un Round du Test étendu de Langue (Magick). `value` porte
   *  déjà le Soutien « même Domaine ». Le DR cumule sur `caster.dispel` au confirm. Calque `focus`. */
  dissipation: () => makeRollFlow<PendingDispel>({
    key: 'pendingDispel',
    clotures: { annuler: 'toujours' },
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.casterId),
    caps: { forcer: true },
    resolve: simpleTestResultResolve((p) => p.value, 'intermediaire', TEST_DU_CONTRE_SORT),
    outcome: (p) => testOutcome(p.result), // Round réussi → pas de Chance ; le cumul gère le DR négatif
    // Chance « +1 DR » (`bumpSL`) + Résilience GLOBALES via la lentille `result` (LDB 17) ; cible = valeur de Langue (Magick),
    // le Test du Contre-sort (LDB 46 l.158-160).
    lens: resultRollLens((p) => cibleDuTest(p.value), TEST_DU_CONTRE_SORT),
  }),

  /** Entrée en Frénésie (LDB 21 l.31-35) : Test de FM. */
  frenesie: () => makeRollFlow<PendingFrenzy>({
    key: 'pendingFrenzy',
    die: resultDie<PendingFrenzy>(() => TEST_DE_FRENESIE),
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.combatantId),
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      if (!s.battle || !actor) return null;
      const jet: JetDeTest = { porteur: actor.id, teste: TEST_DE_FRENESIE };
      if (forced) return forcedBinaryResult(jet, p.result, cibleDe(ligneDeFrenesie(actor, catalogueDu(s)))); // Résilience (LDB 17 l.68)
      return { result: jetPose(jetDeLaLigne(jet, ligneDeFrenesie(actor, catalogueDu(s)))) };
    },
    outcome: (p) => testOutcome(p.result),
  }),

  /** Approche d'une source de Peur (LDB 21 l.27) : Test SEC de `p.test` pour oser se rapprocher —
   *  distinct du Test étendu qui VAINC la Peur (flux `psych`). */
  approche: () => makeRollFlow<PendingApproach>({
    key: 'pendingApproach',
    die: resultDie<PendingApproach>((p) => designeGaranti(p.test, p.test.label)),
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.combatantId),
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      if (!actor) return null;
      const jet = jetDuTestNomme(actor, p.test);
      if (forced) return forcedBinaryResult(jet, p.result, cibleDe(ligneDuTestNomme(actor, p.test, catalogueDu(s)))); // Résilience (LDB 17 l.68)
      return { result: jetPose(jetDeLaLigne(jet, ligneDuTestNomme(actor, p.test, catalogueDu(s)))) };
    },
    outcome: (p) => testOutcome(p.result),
    // Inversion (LDB 12 l.42) : le Test d'approche résiste à la Peur (LDB 21 l.27) — contexte `psych`
    // (ADE II 09 l.33).
    reverse: {
      skillOf: (_s, p) => ({ skill: p.test.skill, contexte: 'psych' }),
      current: (p) => (p.result?.target != null ? { roll: p.result.roll, cible: cibleBrute({ ...p.result, target: p.result.target }) } : null),
      evaluate: (_s, p, _a, _g, tr) => ({ patch: { result: { ...p.result!, roll: tr.roll, sl: tr.sl, success: tr.success } }, issue: tr }),
    },
  }),

  /** Bénédiction de Protection (LDB 41 l.142) : Test de Force Mentale Accessible (+20) qui DIFFÈRE la
   *  déclaration d'attaque d'un héros sur une cible bénie — succès → l'attaque est relancée ; échec →
   *  l'attaque n'a pas lieu (« choisir une cible ou une Action différente »). Frère du flux `approche`. */
  protection: () => makeRollFlow<PendingWard>({
    key: 'pendingWard',
    die: resultDie<PendingWard>(() => JET_DE_PROTECTION.test),
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.attackerId),
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      if (!actor) return null;
      // Résilience « Je ne faillirai pas ! » (LDB 17 l.68) : avant le jet (choisit 01) OU après un échec.
      if (forced) return forcedBinaryResult({ porteur: actor.id, teste: JET_DE_PROTECTION.test }, p.result, cibleDe(ligneDeProtection(actor, catalogueDu(s))));
      return simpleTestResultResolve((_p, a) => testValue(a, JET_DE_PROTECTION.test, undefined, catalogueDu(s)), JET_DE_PROTECTION.difficulty, JET_DE_PROTECTION.test)(s, p, actor);
    },
    outcome: (p) => testOutcome(p.result),
  }),

  /** Activité (LDB 23 interlude / EDOC voyage / MDG mer / ADE II 8 BATAILLE) : Test de Compétence
   *  dont l'issue est appliquée par `jetValider('activite')`. Cas SIMPLE (la vaste majorité) = un jet vs une
   *  cible. Cas de BATAILLE : Test COMBINÉ (Infiltration/Repérage, l.75/102 — un jet vs DEUX compétences,
   *  LDB 12 l.206) ou Test OPPOSÉ de « Tenez votre position » (l.161, l'ennemi a un jet FIGÉ). Le cycle
   *  Chance/Pacte/Résilience vit ICI ; l'application (Puissance/héros) vit dans `jetValider('activite')`. */
  activite: () => makeRollFlow<PendingActivity>({
    // ACCESSEUR DE DÉ — le d100 de l'Activité, quelle que soit sa forme : simple (une cible), COMBINÉ
    // (LDB 12 l.206 : UN dé confronté à DEUX valeurs → les deux issues se re-dérivent) ou OPPOSÉ de
    // « Tenez votre position » (l'ennemi garde son jet FIGÉ, seul le DR net se recalcule).
    die: {
      read: (p) => p.roll == null ? null
        : deDuJet({ roll: p.roll, ...cibleMesuree(p.forcee && p.ligne2 && p.ligne2.target < p.target ? p.ligne2 : p) }),
      // Le dé fixé d'un Test COMBINÉ jette ses deux Tests (LDB 12 l.206) : la fabrique jette le premier (`teste`).
      policy: politiqueDActivite,
      write: (s, p, _a, _g, tr) => lireDeDActivite(p, tr, politiqueDActivite(s, p)),
      resilience: (s, p, _a, _g, tr) => p.ligne2 == null
        ? lireDeDActivite(p, tr, politiqueDActivite(s, p))
        : lireLeCombine(evaluateCombinedTest(tr.roll, cibleDe(p.ligne), cibleDe(p.ligne2), politiqueDActivite(s, p)), true),
      teste: (_s, p) => p.teste,
    },
    key: 'pendingActivity',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.heroId),
    // Vrai Test joueur → Résilience GLOBALE (LDB 17 l.68, `caps.forced` + verbe `forcerLaReussite`) ; Chance
    // « +1 DR » (success intact). Cas simple + combiné/opposé unifiés dans `resolve`/`bonus` (pas de lentille :
    // le combiné/opposé porte deux issues, hors du cadre mono-jet de la lentille).
    // Le dé se CHOISIT (LDB 17 l.68, inconditionnel) via l'accesseur déclaré plus haut — `critable` reste
    // faux : un Test d'Activité/Scène n'a AUCUN Coup Critique (concept de COMBAT seul). Le dé PAR DÉFAUT
    // (`bestForcedRoll`, DR MAX) donne la meilleure issue (Succès Stupéfiant DR ≥ 6, l.208/217).
    caps: { forcer: true },
    resolve: (s, p, actor, _get, forced) => {
      // Cible EFFECTIVE d'un jet SIMPLE : celle de la ligne montée à l'ouverture (`p.ligne`, `rollLine`), que la
      // fenêtre rend — une source, bataille (`massBattleFlow.ts` `pendingDeBataille`) comme interlude
      // (`interludeFlow.ts`, `preJetDActivite`).
      const effTarget = p.ligne.target;
      const cible = cibleDe(p.ligne);
      if (p.ritualSpell) {
        // Rituel (Test étendu de Focalisation, `VDM 02 l.129-141`) : ce Round est un Round de
        // Focalisation — orchestré par `resolveFocus` (`engine/magic.ts`, malepierre/Talent/armure
        // inclus), pas le Test simple générique ci-dessous. `resolveFocus` n'expose aucune Résilience.
        if (forced || !actor) return null;
        const spell = entreeDe('spells', p.ritualSpell, catalogueDu(s));
        if (!spell) return null;
        const res = resolveFocus(actor, spell, battleRng(), p.difficulty, undefined, undefined, undefined, undefined, catalogueDu(s));
        return { roll: res.roll, target: res.target ?? effTarget, ...issueAgregee(res.success ? res.dr : res.sl ?? 0, res.success), ...(res.malepierreConsumed ? { malepierreConsumed: res.malepierreConsumed } : {}) };
      }
      const jet: JetDeTest = { porteur: p.heroId, teste: p.teste };
      const policy = politiqueDActivite(s, p);
      if (forced) {
        if (activityWon(p)) return null; // rien à forcer si DÉJÀ gagnée (combiné full / tenue tenue / simple réussi)
        // Résilience « vous choisissez le résultat » (LDB 17 l.68) : LE MEILLEUR dé (`bestForcedRoll`,
        // policy-aware) → DR MAXIMUM. En Test COMBINÉ, le jet forcé doit réussir les DEUX cibles → dé ≤
        // min(cibles) (`bestForcedRoll(min)`) → niveau `full` ; en tenue, le PJ l'emporte sur l'opposition.
        if (p.ligne2) {
          const die2 = bestForcedRoll(Math.min(effTarget, p.ligne2.target), policy);
          const c2 = cibleDe(p.ligne2);
          const a = forcedTR(jet, die2, cible, Math.max(evaluateTest(die2, cible, undefined, policy).sl, 1), undefined, policy);
          const b = forcedTR(secondTestDuCombine(p), die2, c2, Math.max(evaluateTest(die2, c2, undefined, policy).sl, 1), undefined, policy);
          return { roll: die2, ...cibleMesuree(a), success: a.success, sl: a.sl, success2: b.success, sl2: b.sl, combinedLevel: 'full' as const };
        }
        const die = bestForcedRoll(effTarget, policy);
        const f = forcedTR(jet, die, cible, Math.max(evaluateTest(die, cible, undefined, policy).sl, 1), undefined, policy);
        const primary = { roll: f.roll, ...cibleMesuree(f), success: f.success, sl: f.sl };
        if (p.battle === 'round' && p.enemyValue != null) return { ...primary, enemySL: Math.min(-1, (p.enemySL ?? 0)) };
        return primary;
      }
      // Test COMBINÉ (Infiltration/Repérage, l.75/102) : UN jet confronté aux DEUX valeurs (LDB 12 l.206 ;
      // le mod de SITUATION est déjà fondu dans `p.ligne`/`p.ligne2` par l'opener de bataille).
      // UN dé, DEUX Tests jetés (chacun observé sur ce même dé), puis lus ensemble.
      if (p.ligne2) {
        const c = jeterLeCombine(jet, secondTestDuCombine(p), d100(battleRng()), cible, cibleDe(p.ligne2), policy);
        return { roll: c.roll, ...cibleMesuree(c.a), sl: c.a.sl, success: c.a.success, sl2: c.b.sl, success2: c.b.success, combinedLevel: c.level };
      }
      // Test OPPOSÉ de « Tenez votre position » (l.161) : le PJ jette (`p.target` = mod fondu), l'ennemi a un
      // jet FIGÉ ; `holdVerdict` (→ `resolveOpposed`) tranche et donne le DR net de l'ennemi (`enemySL`,
      // positif = l'ennemi progresse) qui alimente le Point de rupture à la résolution.
      if (p.battle === 'round' && p.enemyValue != null) {
        const pt = jeterLeTest(jet, cible, battleRng(), undefined, policy);
        const v = holdVerdict(p, { roll: pt.roll, sl: pt.sl, success: pt.success }, policy);
        return { roll: pt.roll, ...cibleMesuree(pt), sl: pt.sl, success: v.held, enemySL: v.enemySL };
      }
      // Simple : d100 vs la cible EFFECTIVE (mod inclus) — renseigne `p.target` (interlude) sans jamais
      // l'écraser par une cible SANS mod (fin du « Menace relâchée » des Scènes simples).
      const t = bumpSL(jeterLeTest(jet, cible, battleRng(), undefined, policy), p.dr ?? 0, policy);
      return { roll: t.roll, ...cibleMesuree(t), sl: t.sl, success: t.success };
    },
    // Issue CANONIQUE = `activityWon` (la MÊME source que la narration/l'Appliquer) : combiné `full`
    // seulement (un `partial` = ÉCHEC GLOBAL RAW), tenue tenue (opposition), ou simple réussi. Le gating
    // Chance/Pacte/Résilience en DÉRIVE, sans prédicat `failed` séparé qui lirait skill-1.
    outcome: (p) => sealOutcome(activityWon(p), p.sl ?? 0, p.roll ?? 0, p.target ?? 0),
    bonus: {
      // Chance « +1 DR » (LDB 17 l.24) : `success` n'est jamais réécrit ici (il reste dérivé du d100, LDB 12 l.11).
      derive: (s, p) => {
        const policy = politiqueDActivite(s, p);
        const b = bumpSL({ ...cibleMesuree(p), roll: p.roll ?? 0, sl: p.sl, success: p.success }, 1, policy);
        const { sl } = b;
        const dr = b.drComptes !== p.drComptes ? { drComptes: b.drComptes } : {};
        // Combiné : +1 DR sur la 1ʳᵉ cible ; les réussites (donc le NIVEAU) restent INTACTES — on ré-affiche
        // le niveau depuis les réussites figées (`p.success`/`p.success2`), jamais depuis un re-jet numérique.
        if (p.ligne2) {
          const passed = (p.success ? 1 : 0) + (p.success2 ? 1 : 0);
          return { sl, ...dr, combinedLevel: passed === 2 ? 'full' as const : passed === 1 ? 'partial' as const : 'fail' as const };
        }
        // Tenue (Test OPPOSÉ) : +1 DR au PJ réduit d'autant le DR net de l'ennemi ; l'issue se RE-DÉRIVE
        // par le MÊME juge que le 1ᵉʳ jet (`holdVerdict` → `resolveOpposed`), jamais par une 2ᵉ règle.
        if (p.battle === 'round' && p.enemyValue != null) {
          const v = holdVerdict(p, { roll: p.roll ?? 0, sl, success: p.success }, policy);
          return { sl, ...dr, success: v.held, enemySL: v.enemySL };
        }
        // Simple : +1 DR, `success` INTACT (bumpSL ; LDB 17 l.24).
        return { sl, ...dr };
      },
    },
    // Inversion (LDB 12 l.42) : la Compétence du Test (Studieux LDB 11 l.55 et Lecture rapide LDB 10 l.634
    // sur Recherche, Sociable LDB 11 l.25 sur Ragot). Les jetons « pour votre prochaine aventure »
    // (LDB 23 l.209/218) ne valent que sur une Scène de bataille, jouée DANS l'aventure ; une Activité
    // se joue « Entre deux aventures » (LDB 23 l.5 ; ADE II 8 l.65). Un Test combiné (deux Tests sur un
    // dé, LDB 12 l.206) et un Round de Focalisation (`resolveFocus`) ne s'inversent pas.
    reverse: {
      skillOf: (_s, p) => (p.ligne2 || p.ritualSpell
        ? null
        : { skill: 'skill' in p.teste ? p.teste.skill : undefined, ...(p.battle === 'round' ? {} : { horsAventure: true as const }) }),
      current: (p) => (p.roll != null ? { roll: p.roll, cible: cibleDe(p) } : null),
      evaluate: (s, p, _a, _g, tr) => {
        const patch = lireDeDActivite(p, { ...tr, target: p.target }, politiqueDActivite(s, p));
        return { patch, issue: { roll: tr.roll, ...issueAgregee(tr.sl, activityWon({ ...p, ...patch })) } };
      },
    },
    touch: touchActors,
  }),

  /** Rechargement (LDB 62 l.335) : Test ÉTENDU de Projectiles — le DR se cumule à l'Appliquer. */
  rechargement: () => makeRollFlow<PendingReload>({
    key: 'pendingReload',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    // Vrai Test joueur → Résilience GLOBALE (LDB 17 l.68) via la lentille (`caps.forced` + verbe
    // `forcerLaReussite`) ; Chance « +1 DR » par `bumpSL` (success intact). Calque `heal`.
    caps: { forcer: true },
    resolve: simpleTestResolve((p) => p.skillValue, (p) => p.difficulty, testeDuRechargement), // Test étendu de Projectiles, valeur bakée
    outcome: (p) => rollOutcome(p),
    // Chance « +1 DR » (le Test étendu cumule le DR) + Résilience GLOBALE via la lentille plate ; le garde du
    // forceSuccess (déjà réussi → rien à forcer, LDB 17 l.68) vit dans `dieTarget` (→ null), pas dans `actorTR`.
    lens: flatRollLens((p) => p.success ? null : cibleDe(p), testeDuRechargement),
  }),

  /** Main ensanglantée (AA 07 l.117) : Test de Dextérité Accessible (+20) PAR ACTION, AVANT d'ouvrir une
   *  attaque avec l'arme tenue dans la main gatée. Vrai Test joueur → Résilience GLOBALE (LDB 17 l.68) via
   *  la lentille (`caps.forced` + verbe `forcerLaReussite`) ; Chance « +1 DR » par `bumpSL`. Calque `reload`.
   *  L'issue (RÉUSSITE → ouvre l'attaque ; ÉCHEC → `disarm` + Action consommée) vit dans `jetValider('mainEnsanglantee')`. */
  mainEnsanglantee: () => makeRollFlow<PendingHandGate>({
    key: 'pendingHandGate',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.attackerId),
    caps: { forcer: true },
    resolve: (_s, p) => jetPose(jetDeLaLigne({ porteur: p.attackerId, teste: TEST_DE_LA_MAIN }, p.ligne)) as Partial<PendingHandGate>, // ligne FIGÉE à l'ouverture
    outcome: (p) => rollOutcome(p),
    lens: flatRollLens((p) => p.success ? null : cibleDe(p), () => TEST_DE_LA_MAIN),
  }),

  /** « Se libérer » (Empêtré, Test opposé de Force, LDB 16 l.66) / « se rouler au sol » (En flammes,
   *  Athlétisme, LDB 16 l.84). */
  recuperation: () => makeRollFlow<PendingStateRecovery>({
    key: 'pendingStateRecovery',
    die: trDie<PendingStateRecovery>((p) => p.teste),
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    // Test opposé de héros (Force/Athlétisme) → Résilience GLOBALE (LDB 17 l.68) : le résolveur forcé
    // fait L'EMPORTER l'acteur sur la source FIGÉE (`p.opponentRoll`), calque `disengage`/`bargain`.
    caps: { forcer: true },
    resolve: (s, p, _actor, _get, forced) => {
      if (forced) {
        if (p.success) return null; // déjà réussi → rien à forcer
        // Cible du repli AVANT bornage (cf. `rollTest`) : valeur BAKÉE au pending, montée par `rollLine`.
        const cible = p.roll ? cibleBrute(p.roll) : cibleDe(rollLine({ valeur: p.skillValue, valeurEtrangere: true, difficulty: p.difficulty }, catalogueDu(s)));
        const die = bestForcedRoll(cible.valeur); // dé DR-MAX policy-aware (JAMAIS 01 en dur)
        const actorT = forcedTR({ porteur: p.actorId, teste: p.teste }, die, cible, Math.max(evaluateTest(die, cible).sl, p.requireSl ?? 1, 1), p.skillBase);
        if (p.opposition && p.opponentRoll) {
          const opp = resolveOpposed(actorT, p.opponentRoll); // re-oppose vs la source FIGÉE
          return { roll: actorT, netSL: Math.max(1, opp.netSL), success: true }; // l'emporte (DR +1 mini)
        }
        return { roll: actorT, netSL: Math.max(p.requireSl ?? 1, 1), success: true };
      }
      const actorT = { ...rollTest({ porteur: p.actorId, teste: p.teste }, p.skillValue, p.difficulty, battleRng()), base: p.skillBase };
      if (p.opposition) {
        // LDB 12 l.160 : les DEUX camps portent leur nue ET leur Difficulté (`resolveRecoverTest`), comme
        // la voie IA (`runEnemyAI`, `case 'liberation'`).
        const oppT = { ...rollTest(p.opposition.jet, p.opposition.value, p.opposition.difficulty, battleRng()), base: p.opposition.base };
        const opp = resolveOpposed(actorT, oppT);
        return { roll: actorT, opponentRoll: oppT, netSL: opp.netSL, success: opp.attackerWins };
      }
      const netSL = Math.max(0, actorT.sl);
      // ZI 02 l.176
      return { roll: actorT, netSL, success: p.requireSl != null ? actorT.success && netSL >= p.requireSl : actorT.success };
    },
    reresolve: (_s, p) => {
      const actorT = { ...rollTest({ porteur: p.actorId, teste: p.teste }, p.skillValue, p.difficulty, battleRng()), base: p.skillBase };
      if (p.opposition && p.opponentRoll) {
        const opp = resolveOpposed(actorT, p.opponentRoll); // la source garde son jet figé
        return { roll: actorT, netSL: opp.netSL, success: opp.attackerWins };
      }
      const netSL = Math.max(0, actorT.sl);
      return { roll: actorT, netSL, success: p.requireSl != null ? actorT.success && netSL >= p.requireSl : actorT.success };
    },
    outcome: (p) => sealOutcome(!!p.success, p.netSL ?? 0, p.roll?.roll ?? 0, p.roll?.target ?? 0),
    bonus: { derive: (_s, p) => ({ netSL: p.netSL + 1, success: p.requireSl != null ? (p.netSL + 1 >= p.requireSl) : p.success }) },
  }),

  /** Test de compétence interactif (Effet de scène `test`). `requireSL` = seuil de DR exigé. */
  test: () => makeRollFlow<PendingTest>({
    key: 'pendingTest',
    annulation: (p) => (p.cancellable ? null : 'nonOffert'),
    die: deDuTest,
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    touch: touchActors,
    caps: { forcer: true },
    resolve: (_s, p, actor, _get, forced) => {
      const jet: JetDeTest = { porteur: p.actorId, teste: designeGaranti(p.sujet ?? {}, p.actorId) };
      if (forced) {
        if (p.success) return null; // rien à forcer si déjà réussi
        // RAW LDB 17 l.68 « vous choisissez le résultat » : sans enjeu de double sur un Test de
        // compétence, le choix rationnel = LE MEILLEUR dé (`bestForcedRoll`, policy-aware) → DR MAXIMUM
        // (les talents à bonus de DR s'ajoutent comme sur un jet naturel, le seuil `requireSL` reste garanti).
        const die = bestForcedRoll(p.target);
        const issue = issueForceeDuTest(_s, p, actor, evaluateTest(die, cibleDe(p)));
        const f = forcedTR(jet, die, cibleDe(p), issue.sl);
        return { ...issue, roll: f.roll, sl: f.sl, forcee: true };
      }
      return issueDuDeDuTest(_s, p, actor, jeterLeTest(jet, cibleDe(p), battleRng()));
    },
    outcome: (p) => rollOutcome(p), // d100 propre réussi (LDB 12 l.11)
    bonus: {
      derive: (s, p, actor) => {
        if (p.roll == null) return null;
        const naturel = evaluateTest(p.roll, cibleDe(p));
        return issueApresLOutil(p, actor, bumpSL(naturel, p.sl - sommeDesModificateursDR(p.modsDR) + 1 - naturel.sl), catalogueDu(s));
      },
    },
    // Inversion de Test (LDB 23 l.209/218 « vous POUVEZ inverser » ; LDB 10 — Talents Sociable/
    // Studieux/Lecture rapide/Pharmacologie/Chat de gouttière/Noctambule/Pansement de fortune, MÊME
    // formule « vous pouvez ») : CHOIX du joueur (#558), offert par la rangée d'influence — jamais
    // automatique. `applyReverse` (engine/reverseToken.ts) tente le Talent (gratuit, illimité) PUIS le
    // jeton d'Activité (consommé) ; le dé renversé s'évalue comme le jet naturel (`issueDuDeDuTest`).
    reverse: {
      skillOf: (_s, p) => ({ ...p.sujet, ...(p.contexte ? { contexte: p.contexte } : {}) }),
      current: (p) => (p.roll != null ? { roll: p.roll, cible: cibleDe(p) } : null),
      evaluate: (s, p, actor, _get, tr) => {
        const issue = issueDuDeDuTest(s, p, actor, tr);
        return { patch: issue, issue };
      },
    },
  }),

  /** Sauvegarde d'Initiative d'une PANNE DE VAPEUR « Fuite de vapeur » (MDG 12 l.326-328) : la personne
   *  au moteur teste l'Initiative sous peine d'être ébouillantée. Vrai Test JOUEUR → Résilience GLOBALE
   *  (LDB 17 l.68) via la lentille plate ; Chance « +1 DR » par `bumpSL`. L'ébouillantage (échec) est
   *  appliqué par `jetValider('fuiteDeVapeur')`, qui reprend ensuite la boucle maritime. */
  fuiteDeVapeur: () => makeRollFlow<PendingSteamSave>({
    key: 'pendingSteamSave',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    caps: { forcer: true },
    resolve: simpleTestResolve((p) => p.skillValue, (p) => p.difficulty, () => TEST_DE_LA_FUITE_DE_VAPEUR),
    outcome: (p) => rollOutcome(p),
    lens: flatRollLens((p) => p.success ? null : cibleDe(p), () => TEST_DE_LA_FUITE_DE_VAPEUR), // rien à forcer si déjà réussi
  }),

  /** Exposition à une Influence corruptrice (LDB 19 l.23-75) ou seuil « Corrompu » (LDB 19 l.70) : le
   *  Test est celui du pending (`p.test`, posé par son producteur) ;
   *  le gain de Points dépend du niveau ET du DR (cf. corruptionGain) — la Chance « +1 DR » peut donc
   *  réduire le gain d'une exposition modérée/majeure. */
  corruption: () => makeRollFlow<PendingCorruption>({
    key: 'pendingCorruption',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.heroId),
    // Résistance (Menace) (LDB 10, `caps.resister`) : exposition → menace 'Corruption' ; seuil (échec =
    // mutation) → menace 'Mutation'. Résilience (LDB 17 l.68, `caps.forced`) : ce Test en est un comme
    // un autre. Test SIMPLE → aucun plancher opposé ; l'accesseur de dé vient de la lentille.
    caps: { forcer: true, resister: true },
    resolve: (_s, p, actor, get) => {
      if (!actor) return null;
      const ligne = ligneDuTestNomme(actor, p.test, get().catalogue);
      return jetPose(jetDeLaLigne(jetDuTestNomme(actor, p.test), ligne)) as Partial<PendingCorruption>;
    },
    outcome: (p) => rollOutcome(p),
    // Chance « +1 DR » (`bumpSL`, success intact), Résilience (LDB 17 l.68 — dé par défaut ET dé choisi,
    // l'accesseur étant dérivé d'`actorTR`/`applyRoll`) et Résistance (Menace) GLOBALES via la lentille :
    // le resist force l'auto-succès à DR = Bonus d'Endurance (LDB 10 l.1016-1020), cible = valeur du Test.
    lens: {
      actorTR: (p) => p.roll != null ? hydrateTR({ roll: p.roll, ...cibleMesuree({ ...p, target: p.target ?? 0 }), success: p.success ?? ISSUE_AVANT_LE_JET.success, sl: p.sl ?? ISSUE_AVANT_LE_JET.sl }) : null,
      applyRoll: (_s, _slot, _actor, _get, tr) => jetPose(tr),
      dieTarget: (p, actor, s) => cibleDe(ligneDuTestNomme(actor, p.test, catalogueDu(s ?? {}))),
      teste: (_s, p) => designeGaranti(p.test, p.test.label),
    },
  }),

  /** Évaluation (LDB 59 l.41) : révèle la qualité cachée + estime le prix. */
  evaluation: () => makeRollFlow<PendingAppraise>({
    key: 'pendingAppraise',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    touch: touchActors,
    // Vrai Test joueur → Résilience GLOBALE (LDB 17 l.68) via la lentille (`caps.forced` + verbe
    // `forcerLaReussite`) ; Chance « +1 DR » par `bumpSL` (success intact).
    caps: { forcer: true },
    resolve: (_s, p) => jetPose(jetDeLaLigne({ porteur: p.actorId, teste: testeDEvaluation(p) }, p.ligne)) as Partial<PendingAppraise>, // ligne FIGÉE à l'ouverture
    outcome: (p) => rollOutcome(p),
    lens: flatRollLens((p) => cibleDe(p), testeDEvaluation),
  }),

  /** Marchandage (LDB 59 l.43) : Test OPPOSÉ joueur vs opposant (marchand, vendeur de billet) — l'opposant garde son jet figé. */
  marchandage: () => makeRollFlow<PendingBargain>({
    key: 'pendingBargain',
    die: {
      ...trDie<PendingBargain>(() => MARCHANDAGE),
      // Test opposé vs un marchand FIGÉ : le plancher RAW est « l'emporter d'au moins DR +1 » (LDB 17 l.68).
      // `cancelled:false` STRUCTUREL : le marchand est figé, aucun verbe ne lui ouvre de forçage (#1000).
      floorSL: (p) => plancherOpposeForce(p.merchantRoll?.sl ?? 0, false),
      resilience: (_s, p, _a, _g, chosen) => {
        if (p.merchantRoll == null) return null;
        const tr = bargainPlayerTR(p, chosen);
        const result = resolveOpposed(tr, p.merchantRoll);
        return { roll: tr, result: { ...result, winner: 'attaquant' as const, attackerWins: true, netSL: Math.max(1, result.netSL), decidedBy: 'force' as const } };
      },
    },
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.playerId),
    touch: touchActors,
    // Test opposé de héros vs marchand FIGÉ → Résilience GLOBALE (LDB 17 l.68) : le résolveur forcé fait
    // L'EMPORTER le joueur sur le marchand figé (`p.merchantRoll`), calque `recover`/`disengage`.
    caps: { forcer: true },
    resolve: (_s, p, _actor, _get, forced) => {
      if (forced) {
        if (p.result?.attackerWins) return null; // le joueur l'emporte déjà → rien à forcer
        if (p.merchantRoll == null) return null; // pas de jet marchand figé (avant le 1er Lancer) → rien à opposer
        const cible = p.roll ? cibleBrute(p.roll) : cibleDuMarchandeur(p);
        const die = bestForcedRoll(cible.valeur); // dé DR-MAX policy-aware (JAMAIS 01 en dur)
        const player = bargainPlayerTR(p, forcedTR({ porteur: p.playerId, teste: MARCHANDAGE }, die, cible, Math.max(evaluateTest(die, cible).sl, 1)));
        const result = resolveOpposed(player, p.merchantRoll); // re-oppose vs le marchand FIGÉ
        // Résilience = le joueur l'emporte d'au moins un Degré (LDB 17 l.68).
        return { roll: player, result: { ...result, winner: 'attaquant' as const, attackerWins: true, netSL: Math.max(1, result.netSL), decidedBy: 'force' as const } };
      }
      const player = bargainPlayerTR(p, jeterLeTest({ porteur: p.playerId, teste: MARCHANDAGE }, cibleDuMarchandeur(p), battleRng()));
      // `opposant.valeur` = valeur NUE de l'opposant (aucun modificateur) — grandeur du départage à DR
      // égal (LDB 12 l.160), face à la nue du joueur posée par `bargainPlayerTR`. L'opposant n'a pas de fiche.
      const merchant = { ...rollTest({ porteur: null, teste: MARCHANDAGE }, p.opposant.valeur, 'intermediaire', battleRng()), base: p.opposant.valeur };
      return { roll: player, merchantRoll: merchant, result: resolveOpposed(player, merchant) };
    },
    reresolve: (_s, p) => {
      if (p.merchantRoll == null) return null;
      const player = bargainPlayerTR(p, jeterLeTest({ porteur: p.playerId, teste: MARCHANDAGE }, cibleDuMarchandeur(p), battleRng()));
      return { roll: player, result: resolveOpposed(player, p.merchantRoll) };
    },
    outcome: (p) => rollOutcome(p.roll),
    perdu: (p) => !p.result?.attackerWins,
    bonus: {
      derive: (_s, p) => {
        if (p.roll == null || p.merchantRoll == null) return null;
        const boosted = bargainPlayerTR(p, bumpSL(p.roll));
        return { roll: boosted, result: resolveOpposed(boosted, p.merchantRoll) };
      },
    },
  }),

  /** Soin de Guérison (LDB 09) — combat ⇄ hors combat (`porteurParId`). La Chirurgie (Test étendu
   *  multi-passes) a son propre flux `chirurgie` ci-dessous (une passe = une modale influençable). */
  soins: () => makeRollFlow<PendingHeal>({
    key: 'pendingHeal',
    // Hors combat, le premier jet, quel que soit le geste qui le pose, part de l'infirmerie (`lancerLActeDeSoin` : refus
    // de l'acte, tarif du PNJ, opération armée) ; son brouillon se change d'acte (`soins.mode`) et ne s'annule pas.
    premierJet: (get, set, p) => !!get().battle || lancerLActeDeSoin(get, set, p),
    annulation: (_p, s) => (s.battle ? null : 'acteAChanger'),
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.healerId),
    caps: { forcer: true },
    resolve: (s, p, actor) => jetDuSoin(s, p, actor),
    outcome: (p) => rollOutcome(p),
    // Résilience GLOBALE via la lentille plate ; le garde du forceSuccess (déjà réussi OU brouillon d'une opération, que le lancer arme :
    // rien à forcer) vit dans `dieTarget` (→ null), pas dans `actorTR` (qui sert aussi le `ajouterUnDR`).
    lens: flatRollLens((p) => (p.success || estOperation(p.mode)) ? null : cibleDe(p), (p) => testeDuSoin(p.test)),
    die: deDuSoin<PendingHeal>((p) => p.test, (p) => !p.success && !estOperation(p.mode)),
    // Inversion (LDB 23 l.209/218 ; LDB 10 l.899) : le Test déclaré, sous le contexte `bandages` quand une Guérison
    // engage des Bandages ; le dé renversé s'évalue comme `resolve`.
    reverse: {
      skillOf: (_s, p) => (p.test === 'guerison' ? { skill: { id: HEAL_SKILL }, ...(p.bandagesDe ? { contexte: 'bandages' as const } : {}) } : IDS_DU_TEST_DE_SOIN[p.test]),
      current: (p) => (p.roll != null ? { roll: p.roll, cible: cibleDe(p) } : null),
      evaluate: (s, p, actor, _get, tr) => {
        const issue = issueDuSoin(s, actor, p.test, tr);
        return { patch: issue, issue };
      },
    },
  }),

  /** Chirurgie — le Test de Médecine d'UNE passe (Test ÉTENDU, LDB 10 l.184 / 12 l.200). Calque
   *  `heal` : acteur = le chirurgien (héros → Chance/Pacte/Résilience ; PNJ → influence no-op). Ici
   *  `resolve` ne fait QUE le jet de la passe (DR = `sl`) ; le CUMUL du DR + 1d10 PB + Hémorragie +
   *  le Test d'infection vivent dans `jetValider('chirurgie')` (medicFlow), comme `jetValider('testEtendu')`. */
  chirurgie: () => makeRollFlow<PendingSurgery>({
    key: 'pendingSurgery',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.healerId),
    caps: { forcer: true },
    resolve: (s, p, actor) => jetDeSoin(s, p.healerId, cibleDe(p.ligne), actor, 'guerison'), // le chirurgien peut être un PNJ hors porteurParId : le jet se fait sans acteur live
    outcome: (p) => rollOutcome(p),
    // Résilience GLOBALE via la lentille plate ; le garde du forceSuccess (déjà réussi → rien à forcer)
    // vit dans `dieTarget` (→ null), pas dans `actorTR` (qui sert aussi le `ajouterUnDR`).
    lens: flatRollLens((p) => p.success ? null : cibleDe(p), () => testeDuSoin('guerison')),
    die: deDuSoin<PendingSurgery>(() => 'guerison', (p) => !p.success),
  }),
} satisfies Record<FlowKey, () => RollFlowHandlers>);

/** Les rangées INTERACTIVES d'une opposition au Sort encore sans jet : la clôture les attend (`jetValider('opposition')`). */
export const oppositionsEnAttente = (p: PendingCastOpposition): OppositionParticipant[] =>
  p.participants.filter((part) => part.interactive && !part.result);

/** Ce qui refuse le réglage venu d'une frontière (JSON d'un hôte, intention d'un siège) : un réglage que son flux ne
 *  déclare pas (`REGLAGES_DU_JET`), une rangée absente d'un réglage de rangée, ou posée sur un réglage de fenêtre, le
 *  réglage du monde au siège qui ne le tient pas (`refusDeDecisionDeGroupe`) ; `null` : il se joue. */
function refusDuReglage(s: Jeu, flux: unknown, reglage: unknown, pid: unknown): string | null {
  const declaration = declarationDuReglage(flux, reglage);
  if (!declaration) return t('jet.refus.reglageAbsent');
  if (typeof pid === 'string' ? declaration.portee !== 'rangee' : declaration.portee === 'rangee' && !declaration.toutes) return t('jet.refus.rangee');
  return declaration.qui === 'monde' ? refusDeDecisionDeGroupe(s) : null;
}

/** Ce qui ferme maintenant le réglage `reglage` du flux `flux`, sur la rangée `pid` d'un réglage de rangée : sa phase
 *  (`fermetureDeLaPhase`) jugée sur le lancer de son jet (`RollFlowHandlers.fermetures`, la fenêtre que lit
 *  `verbesOuverts`) — sur la fenêtre entière pour un réglage `horsDuJet`, que la rangée ait un jet ou non —, puis son
 *  offre (`DeclarationDuReglage.offre`) ; `null` : il se joue. */
export function fermetureDuReglage(get: Get<Jeu>, flux: FluxRegle, reglage: ReglageDuJet, pid?: string): FermetureDuJet | null {
  const declaration = garanti(declarationDuReglageNomme(flux, reglage), `${flux}.${reglage}`, 'réglage déclaré');
  const jugee = declaration.phase === 'horsDuJet' ? undefined : pid;
  return fermetureDeLaPhase(declaration.phase, FLOWS[flux].fermetures(get, jugee).lancer) ?? declaration.offre?.(get()) ?? null;
}

/** Le verbe qui règle un jet sur `get`/`set` : il refuse, et le dit, le réglage que son flux ne déclare pas
 *  (`refusDuReglage`) ou que sa phase ferme (`fermetureDuReglage`, `libelleDeLaFermeture`), sinon joue son corps
 *  (`corps`). */
export function creerReglageDuJet(get: Get, set: Set, corps: CorpsDesReglages): VerbeDeReglage {
  return {
    jetRegler: (...[flux, reglage, valeur, pid]) => {
      const refus = refusDuReglage(get(), flux, reglage, pid);
      if (refus) { refuserGeste(get, set, refus); return; }
      const fermeture = fermetureDuReglage(get, flux, reglage, pid);
      if (fermeture) { refuserGeste(get, set, libelleDeLaFermeture(fermeture)); return; }
      const corpsDuFlux = corps[flux] as unknown as Readonly<Record<string, (v: unknown, rangee?: string) => void>>;
      corpsDuFlux[reglage](valeur, pid);
    },
  };
}

/** Les rangées INTERACTIVES de Contre-sort qui lancent (`counterspellRolls`) sans avoir lancé, tant qu'aucune n'a
 *  dissipé le Sort (LDB 46 l.156) : la clôture les attend. */
const contreSortsDus = (s: Jeu, p: PendingCounterspell): CounterParticipant[] =>
  p.participants.some((x) => x.result?.dispelled) ? [] : p.participants.filter((x) => x.interactive && !x.result && counterspellRolls(s, p, x));

/** Les rangées que le réglage `toutes` de `declaration` a encore à régler sur CE siège (`influencesLocally`). */
export const rangeesAReglerIci = (s: Jeu, declaration: DeclarationDuReglage | null): readonly string[] =>
  (declaration?.toutes?.(s) ?? []).filter((id) => influencesLocally(s, id));

/** Le refus de la rangée de Contre-sort `pid` (`null` si elle lance maintenant) : phase de déclaration ouverte
 *  (`counterspellDeclarePhase`, #1042/#1059), Sort déjà dissipé par une AUTRE rangée (LDB 46 l.156 ; la rangée
 *  qui a dissipé garde son propre cycle), rangée qui ne lance pas (`counterspellRolls`, LDB 12 l.189). */
function refusDuContreSort(s: Jeu, pid: string): string | null {
  const pcs = s.pendingCounterspell;
  const part = pcs?.participants.find((x) => x.id === pid);
  if (!pcs || !part) return null;
  if (counterspellDeclarePhase(pcs)) return t('declaration.attenteFenetre');
  const dissipe = pcs.participants.find((x) => x.id !== pid && x.result?.dispelled);
  if (dissipe) return t('cs.refus.dejaDissipe', { name: nomDeLActeur(s, dissipe.id) });
  return counterspellRolls(s, pcs, part) ? null : t('cs.refus.neLancePas', { name: nomDeLActeur(s, pid) });
}

/** Consomme l'essai du Round (LDB 46 l.156) de CELUI qui chante, au moment de son jet, et pour un jet de GROUPE
 *  celui de CHAQUE uni (#1042 [entériné 2026-08-04]). Le refus de la rangée est `refusDuContreSort`. */
function counterspellEngage(s: Jeu, part: CounterParticipant, actor: Combatant): void {
  const pcs = s.pendingCounterspell;
  const grp = part.declared === 'soutenu' ? counterspellSoutenu(s, pcs) : null;
  for (const c of grp ? grp.unis : [actor]) c.dispelledThisRound = true;
}

/** L'étape de bande courante de la séquence, `null` hors d'elle. */
export function bandeCourante(s: Jeu) {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.participants && stepInteraction(etape) === 'batch' ? etape : null;
}

/** Ce que l'immunité de `porteur` écarte de son jet de Psychologie ouvert : le malus du Test de scène, que
 *  `openSkillTest` a porté à sa valeur et à sa cible, avec la ligne qui le dit ; sa rangée de la bande, réglée sans dé
 *  (le DR 0 ne sert qu'à faire avancer la bande). `null` : aucun jet à frapper. */
export function jetImmunise(s: Jeu, porteur: Combatant): { patch: Partial<Pick<Jeu, 'pendingTest' | 'pendingCascade'>>; ligne: EntreeDuJournal | null } | null {
  const test = s.pendingTest;
  if (test?.actorId === porteur.id && test.psychMod && test.roll == null) {
    const { target, clamped } = clampTarget(avecModificateur(cibleDe(test), -test.psychMod));
    const mods = test.mods?.filter((mod) => mod.ref?.category !== 'psychologies');
    const value = test.skillValue - test.psychMod;
    const immunite = { target, clamped, mods: mods?.length ? mods : undefined, psychMod: 0, psychDetail: undefined };
    // La dépense vaut pour ce jeteur : ni ses participants ni sa voie ne se règlent plus (réglages `participants`, `voie`). #6561
    const pc = s.pendingCascade;
    const etape = pc?.participants[pc.cursor];
    const fige = pc && etape?.jet === 'test' && candidatsDeLEtape(etape) && {
      ...pc,
      participants: pc.participants.map((st, i) => (i === pc.cursor ? (({ candidats: _candidats, voie: _voie, voies: _voies, ...sans }) => sans)(st) : st)),
    };
    return {
      patch: { pendingTest: { ...test, skillValue: value, ...immunite }, ...(fige ? { pendingCascade: fige } : {}) },
      ligne: ligneDeTexte(t('psy.determinationSocial', { name: nomDe(porteur) })),
    };
  }
  const pc = s.pendingCascade;
  const bande = bandeCourante(s);
  if (!pc || !bande || !(bande.psychologieDeCombat || bande.psychologieDeRencontre) || !bande.participants?.some((p) => p.id === porteur.id && !p.result)) return null;
  const participants = bande.participants.map((p) => (p.id === porteur.id ? { ...p, immune: true, result: { roll: p.target, target: p.target, ...issueAgregee(0, true) } } : p));
  return { patch: { pendingCascade: { ...pc, participants: pc.participants.map((st, i) => (i === pc.cursor ? { ...st, participants } : st)) } }, ligne: null };
}
