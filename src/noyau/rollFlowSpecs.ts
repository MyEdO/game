/**
 * Specs des flux de jet différé (cf. `rollFlow.ts` pour le cycle de vie générique).
 *
 * Chaque entrée de `FLOWS` déclare la partie MÉTIER d'un flux (comment résoudre le jet, quand il
 * est relançable, comment la Chance « +1 DR » et la Résilience re-dérivent le résultat) ; le store
 * câble les handlers générés sous les noms canoniques (`jetLancer('soins')`, `jetRelancer('soins')`…) ; le corps
 * de « Appliquer » (`CloturesDuJet`) et l'undo d'« Annuler » (`onCancel`) restent métier.
 *
 * Fidélité : chaque `resolve`/`derive` reprend À L'IDENTIQUE le code historique du store
 * (références RAW en place). Ne rien y « simplifier » sans citer la source.
 */
import { relanceContre } from '../engine/activeFlags';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { NomDeDonnee } from '../i18n/playerText';
import { porteeDeTir, type TrappingResolver } from '../engine/items';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { bouclierDuBinomeEnDefense, bouclierDuBinomeEnJeu, surnombreSubi } from './combat/surnombre';
import type { IdDeRangee } from './designations';
import type {
  IssueOpposee,
  PendingShipManeuver,
  ShipManeuverParticipant,
  PendingShipBattery,
  ShipBatteryParticipant,
  PendingShanty,
  PendingTest,
  PendingHeal,
  PendingSurgery,
  PendingCorruption,
  PendingAttack,
  PendingDefense,
  PendingCast,
  PendingDisengage,
  FleeSlot,
  FleeBackstabSlot,
  PendingExtendedTest,
  ExtendedTestRound,
  PendingForceDoor,
  PendingEtalLot,
  EtalLotRow,
  ForceDoorParticipant,
  PendingCastOpposition,
  OppositionParticipant,
  PendingCascade,
  CascadeRoll,
  CascadeStep,
  CascadeStepMeta,
  BatchParticipant,
} from './pendings';
import { fleeBackstab, fleeTouche, fleeToucheDu } from './pendings';
import { cloturer, comptePorteursDeSuite, MAIN_RENDUE } from './combatEffects';
import type { PendingActivity } from './interludeFlow';
import type { Combatant, ReverseQuery, Weapon } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { getTestPolicy } from '../engine/testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { soinSansTest, HEAL_SKILL, IDS_DU_TEST_DE_SOIN, type TestDeSoin } from '../engine/healing';
import type { MenaceId } from '../engine/menace';
import type { FermetureDuJet, RaisonDuRefus } from '../engine/journal';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { FLOW_VERBS, NOM_DU_VERBE_DE_JET, fluxAccepte, rangeeFacultative, viseUneRangee, type FlowKey, type FluxDuVerbe, type RollVerb } from './flowVerbs';
import { refuserGeste } from './refusVisible';
import {
  deDuJet,
  FERMETURES_DITES,
  makeRollFlow,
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
  type FluxRegle,
  type ReglageDuJet,
  type VerbeDeReglage,
} from './reglagesDuJet';
import { TestOutcome } from '../engine/testOutcome';
import { inversionsALaParade, type RollBreakdown } from '../engine/combat';
import { battleRng } from './battleRng';
import { plageNaturelle } from '../engine/dice';
import { touchActors } from './combatOrParty';
import { defenseDuPilote } from './airVoyageFlow';
import { actorIn, inBattleId, porteurParId } from './monde/combatants';
import { arreterLeTestEtendu } from './testsDeScene';
import { paresseux } from '../lib/paresseux';
import { garanti } from '../lib/garanti';
import { zoneEnPose } from './targetingHolder';
import { nomEnVue } from './visionDuGroupe';
import {
  lancerLAttaque,
  lancerLIncantation,
  renoncerALIncantation,
  resolveDualSecond,
  resoudreLAttaqueEnAttente,
  attackWeaponOf,
  firedWeapon,
  effectiveSpellOf,
  disengageOutcome,
  jetNaturelDIncantation,
  clearApproachMoves,
  overcastReset,
  surincantationDuMoteur,
  defenseEnv,
  previewAttack,
  previewCast,
  ligneDeDefense,
  victimeDuTir,
} from './combatFlow';
import {
  bestDefenseMode,
} from './combatManeuvers';
import { bus, EVT } from './bus';
import { campSpend, rendreLAttaqueAchetee } from './combat/advantagePool';
import { provenanceDuCoup } from './planDeNavire';
import { ACROBATIES, testeDuDesengagement } from './combat/desengagement';
import { sceneMetresPerTile } from '../geometry/grid';
import {
  REDERIVATIONS,
  attackTestOf,
  paireTenue,
  rederivePassiveAttack,
  attaqueSansOpposition,
  tueDOffice,
  resolveBackstabAttack,
  backstabWeapon,
  finishMelee,
  finishRanged,
  rollMeleeDefender,
  defaultParryWeapon,
  defenseTestOf,
  frozenDifficulty,
  hydrateAttackTR,
  type AttackResult,
  substitutionJetee,
  type SubstitutionJetee,
  deAuChoixContre,
  porteeDuTir,
} from '../engine/combat';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { inversionsDeLArme, lignesDuTestALObjet, lignesDuTestRateALObjet } from '../engine/qualities/dispatch';
import { groupesDesPresents } from './personneChoisie';
import {
  clampTarget,
  rollTest,
  resolveOpposed,
  bumpSL,
  type TestResult,
  evaluateTest,
  evaluerLeDeChoisi,
  bestForcedRoll,
  forcedTR,
  hydrateTR,
  cibleDuTest,
  cibleMesuree,
  type CibleMesuree,
  jetPose,
  type JetPose,
  ISSUE_AVANT_LE_JET,
  avecModificateur,
  avecSource,
  estJete,
  refusSansJet,
  type EchecSansJet,
  jeterLeTest,
  jeterLeD100,
  jeterLeDe,
  type CeQueTeste,
  type JetDeTest,
  type Cible,
  type DR,
  type Verdict,
  auDRRequis,
  issueAgregee,
  cibleDe,
  contexteDuJet,
  drCompte,
  sommeDesDRComptes,
  deciderLeTest,
  verdictNaturel,
  type VerdictDuJet,
  relireContre,
  relancer,
} from '../engine/tests';
import { sommeDesModificateursDR, type Difficulty } from '../engine/types';
import { ligneDeRegle, type TestNomme } from '../engine/reglesChiffrees';
import { forceCrewRole, manoeuvreSansTest } from './shipManeuver';
import {
  deDEtape,
  poserLeDeDEtape,
  refusDuDeDEtape,
  tirerLeDeDEtape,
  refusDuJetDEtape,
  toutResoudre,
  rollBatchParticipant,
  forceBatchParticipant,
  avecLaSeconde,
  avecLaSecondeInversee,
  drDuJetDeCascade,
  opposedCascadeRoll,
  stepOpposedFreeze,
  roulerDeEtape,
  jetDeLEtape,
  jetDeLaRangee,
  jeterLEtape,
  deciderLEtape,
  issueEntiere,
  stepInteraction,
  stepReady,
  sortirDeLHote,
  annulerLEtapeCourante,
} from './cascade';
import type { IssueDuDe } from '../engine/reverseToken';
import { drDuCritiqueDeNavire } from '../engine/shipCritical';
import { designeDuSujet, designeGaranti, malusDeLaLigne, malusDeLaLigneDeCombat, rollLine, type RollLineParts } from './ligneDeJet';
import { armeDEnfoncement, testDEnfoncement, valeurDEnfoncement } from './enfoncerUnePorte';
import { degatsDEnfoncement } from '../engine/woundsCalc';
import { TEST_DE_CHANSON, valeurDeChanson } from './shipCrew';
import {
  testValue,
  skillBaseValue,
  type TestDesigne,
  sujetEmploye,
} from '../engine/skills';
import { candidatsDeLEtape } from './rollSeam';
import {
  resolveMagicMissile,
  resolveCasting,
  rederiveCastSL,
  testDuLancement,
  withCastTestDRMods,
  castTestDRModsInconditionnels,
  castTestOf,
  castTestTarget,
  castAfterCrit,
  castInfoIsPrayer,
  incantationCritique,
  reserveAuDr,
  malepierreDR,
  malepierreReserveOf,
  estUneRune,
  castingNumberOf,
  castInfo,
  type CastResult,
} from '../engine/magic';
import { aiDriven, refusDeDecisionDeGroupe } from './netOwnership';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { blessuresContreDREnAttente } from './reglagesDIncantation';
import { payerLUsage } from './consumableFlow';
import { estOperation, roundSansTest, soinAEngager, soinSansAcces } from './acteDeSoin';
import { lancerLActeDeSoin } from './medicFlow';
import { crewRoleValue, rollCrewRole } from '../engine/crewMorale';
import { cibleDeLaRangee, porteurDeLaRangee, rangeesDuRoundCourant } from './progresEtendu';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { campDeNature } from '../engine/relations';
import { effetAgissant } from '../engine/suspension';
import { entreeDeFait } from '../engine/faits';
import { ev, journaliser, prolonger } from './combatLog';
import {
  chancesDuJet,
  seuilDuJet,
} from './soldeDuJet';
import type { EntreeDuJournal } from '../engine/journal';

/** L'échange de `p` contre la cible visée, d'où part toute re-dérivation de l'attaque. LDB 14 l.116 */
export const echangeDe = (p: Pick<PendingAttack, 'result'>): AttackResult | null => p.result?.echangeVise ?? p.result;

/** Re-dérive une attaque FIGÉE avec un jet d'attaquant modifié (Chance +1 DR / Résilience / dé
 *  choisi) : Test opposé si un défenseur a joué, attaque passive sinon — partagé attaque/force.
 *  La Difficulté VOYAGE avec le résultat d'origine (`frozenDifficulty`) : ce re-jet n'a plus le
 *  contexte (distance, env, flanc/dos) qui l'a composée, et dépenser un point ne la change pas. Rend `vise`, l'échange
 *  contre la cible visée (`echangeDe`), sans dé, et `patch`, qui rend sa victime (`victimeDuTir`) au RNG de bataille : à
 *  n'appeler que du geste joué. LDB 14 l.106, l.116 */
export function rederiveAttack(resolveTrapping: TrappingResolver, s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, p: PendingAttack, atk2: TestResult, cat: Catalogue): { vise: AttackResult; patch: () => Pick<PendingAttack, 'victimId'> & { result: AttackResult } } {
  const { scene } = s;
  const combatants = s.battle?.combatants;
  const provenance = provenanceDuCoup(s, attacker, target);
  // L'arme FIGÉE au jet prime : `Combatant.weapons` ne porte que le loadout ACTIF, donc un uid seul
  // peut être introuvable et rendre la main à l'auto-choix (un tir au contact redeviendrait une frappe).
  const weapon = p.weapon ?? firedWeapon(resolveTrapping, scene, attacker, target, p.weaponUid, combatants, p.harpoonRopeCut, undefined, cat);
  const r = echangeDe(p)!;
  const compo = frozenDifficulty(r.attackerDetail);
  const { dmgProxy } = r;
  const retenu = p.withhold || s.battle?.coupsRetenus;
  const lieu = p.localisationAuPalier ?? p.location ?? undefined;
  let vise: AttackResult;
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
    // Mode et arme de parade viennent du jet du DÉFENSEUR (figés dans son détail), les lignes de contexte de la
    // défense de la résolution (`defenseEnv`) — jamais un défaut forgé.
    // LDB 18 l.30 ; AA 07 l.59
    const mode = dd.mode ?? bestDefenseMode(target, cat);
    // La Compétence substituée vient du jet de défense figé. LDB 09 l.207, l.287 ; DPG 28 l.23
    const sub = r.opposant !== undefined ? defenseDuPilote({ ...s, catalogue: cat }, garanti(inBattleId(s.battle, r.opposant), r.opposant, 'pilote opposé'), target)
      : dd.competenceSubstituee && substitutionJetee(target, dd.competenceSubstituee, cat);
    const binome = combatants ? bouclierDuBinomeEnDefense(scene, combatants, target, cat) : undefined;
    vise = weapon.type === 'distance'
      ? finishRanged(resolveTrapping, attacker, target, weapon, atk2, def, mode, { fige: r.critLocation, ...provenance, emplacement: p.emplacement }, p.distanceTiles, lieu, [], r.parryWeapon, p.defenseEnv, sceneMetresPerTile(scene), compo, retenu, binome, cat)
      : finishMelee(attacker, target, weapon, atk2, def, mode, { fige: r.critLocation, ...provenance, emplacement: p.emplacement }, lieu, [], p.defenseEnv, dmgProxy, r.parryWeapon, retenu, sub, compo, binome, cat);
  } else vise = rederivePassiveAttack(attacker, target, weapon, atk2, weapon.type === 'distance' ? 'distance' : 'melee',
    { fige: r.critLocation, ...provenance, emplacement: p.emplacement, catalogue: cat }, lieu, retenu, compo, dmgProxy);
  return { vise, patch: () => {
    const { res, victim } = victimeDuTir(s, attacker, target, weapon, vise, { dansLeTas: p.dansLeTas, siege: p.siege, withhold: retenu, lieu: p.localisationAuPalier, posee: p });
    return { result: res, victimId: victim?.id };
  } };
}

/** Arme avec laquelle cette Défense pare : la DÉCLARÉE (réglage `defense.armeDeParade`), sinon celle de `defaultParryWeapon`. Lue par le jet et par sa fenêtre,
 *  et par les sites qui figent les lignes de contexte de la Parade (`defenseEnv`) avant que l'attente existe. */
export function parryWeaponOf(defender: Combatant, p: Pick<PendingDefense, 'parryWeaponUid'>, cat: Catalogue): Weapon {
  return defaultParryWeapon(defender, cat, p.parryWeaponUid);
}

/** Délègue à `finishRanged` ou `finishMelee` selon le type de l'arme figée dans `p.weapon`.
 *  `p.distanceTiles` alimente le breakdown Projectiles. `parryWeaponOf` fournit l'arme de parade, `p.defenseEnv` les
 *  lignes de contexte figées à l'ouverture.
 *  LDB 14 l.40, LDB 14 l.44, LDB 62 l.296 */
function finishDefenseResult(s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, jeteur: Combatant, p: PendingDefense, def: TestResult): AttackResult {
  const metresPerTile = sceneMetresPerTile(s.scene);
  const defender = cibleDeLaDefense(s, p) ?? jeteur;
  const binome = bouclierDuBinomeEnJeu(s, defender, catalogueDu(s));
  const cat = catalogueDu(s);
  const sub = defenseSubOf(s, jeteur, p);
  const parry = parryWeaponOf(jeteur, p, cat);
  const atk = forcedOpposedAtk(p, def);
  // LDB 18 l.53 ; AA 07 l.32 ; ADE3 27 l.15
  const tirage = { fige: p.result?.critLocation ?? p.critLocation, ...provenanceDuCoup(s, attacker, defender) };
  // La Difficulté de l'attaque a été FIGÉE à l'ouverture de la fenêtre (`atkCompo`) : le jet est
  // antérieur, et son contexte (flanc/dos notamment) ne voyage pas jusqu'ici.
  return p.weapon.type === 'distance'
    ? finishRanged(objetDuNarratif(s.campaignNarratif, cat), attacker, defender, p.weapon, atk, def, p.mode, tirage, p.distanceTiles, p.location ?? undefined, p.env ?? [], parry, p.defenseEnv, metresPerTile, p.atkCompo, !!p.withhold, binome, cat)
    : finishMelee(attacker, defender, p.weapon, atk, def, p.mode, tirage, p.location ?? undefined, p.env ?? [], p.defenseEnv, p.dmgProxy, parry, !!(p.withhold || s.battle?.coupsRetenus), sub, p.atkCompo, binome, cat);
}

/** Le coup de l'attaque figée de `p` contre `defender` qui renonce à s'opposer (`attaqueSansOpposition`), de bout portant
 *  ou non selon la portée du tir (`porteeDuTir`). CRB 036 l.187 */
export function coupSansOpposition(s: Pick<Jeu, 'scene' | 'battle' | 'facing' | 'campaignNarratif'> & Partial<CatalogueDeLaPartie>, attacker: Combatant, defender: Combatant, p: PendingDefense): AttackResult {
  const cat = catalogueDu(s);
  const portee = p.weapon.type === 'distance' ? porteeDuCoup(s, attacker, defender, p, p.weapon, cat) : 'melee';
  return attaqueSansOpposition(attacker, defender, p.weapon, p.atk, portee, { fige: p.critLocation, ...provenanceDuCoup(s, attacker, defender), catalogue: cat }, p.location ?? undefined, !!(p.withhold || s.battle?.coupsRetenus), p.atkCompo, p.dmgProxy);
}

/** Le jet posé `t` rejeté pour `jet`, sur la même cible. LDB 12 l.40 */
const rejeter = (jet: JetDeTest, t: JetPose & Pick<TestResult, 'base'>, cat: Catalogue): TestResult =>
  relancer(() => jeterLeTest(jet, cibleDe({ ...t, drDAvantage: undefined }), battleRng(), t.base, undefined, cat));

/** Ce que devient l'étape `st` quand son jet figé (`meta.opposed.aT`) se rejette : son `meta`, et la lecture d'un jet de défenseur
 *  contre lui ; `null` sans jet figé. LDB 48 l.197 ; LDB 12 l.160 */
function rejeterLeJetFige(s: Partial<CatalogueDeLaPartie>, st: Pick<CascadeStep, 'meta'>): { meta: CascadeStepMeta; relire: (r: CascadeRoll, target: number, base?: number) => CascadeRoll } | null {
  const opp = st.meta?.opposed;
  if (!opp?.attackerId || !opp.test) return null;
  const { attackerId: porteur, test: teste } = opp;
  const cat = catalogueDu(s);
  const aT = rejeter({ porteur, teste }, opp.aT, cat);
  const selonLeJeteur = opp.selonLeJeteur && Object.fromEntries(Object.entries(opp.selonLeJeteur).map(([jeteur, t]) =>
    [jeteur, relireContre({ ...t, roll: aT.roll, deNaturel: aT.deNaturel }, cibleDe({ ...t, drDAvantage: undefined }), t.base ?? t.target, cat)]));
  const meta = { ...st.meta, opposed: { ...opp, aT, ...(selonLeJeteur ? { selonLeJeteur } : {}) } };
  const face = stepOpposedFreeze({ meta })!;
  return { meta, relire: (r, target, base) => opposedCascadeRoll(hydrateTR({ ...r, base }), face, target, base) };
}

/** Le coup de l'attaque figée de `p` contre `defender`, qu'aucune défense n'oppose : le jet tel qu'il est tombé. LDB 14 l.40 ;
 *  LDB 16 l.113 */
export function coupNonOppose(s: Pick<Jeu, 'scene' | 'battle' | 'facing' | 'campaignNarratif'> & Partial<CatalogueDeLaPartie>, attacker: Combatant, defender: Combatant, p: PendingDefense): AttackResult {
  const cat = catalogueDu(s);
  const portee = p.weapon.type === 'distance' ? porteeDuCoup(s, attacker, defender, p, p.weapon, cat) : 'melee';
  const res = rederivePassiveAttack(attacker, defender, p.weapon, p.atk, p.weapon.type === 'distance' ? 'distance' : 'melee', { fige: p.critLocation, ...provenanceDuCoup(s, attacker, defender), catalogue: cat }, p.location ?? undefined, !!p.withhold, p.atkCompo, p.dmgProxy);
  return res.hit && tueDOffice(defender, portee, cat) ? { ...res, autoKill: true } : res;
}

/** Le tir de `p`, qu'aucune défense n'oppose, rejeté sur `visee`, qu'il visait : il la touche, la manque ou dévie de nouveau.
 *  LDB 48 l.197 ; LDB 14 l.116 */
function rejeterLeTir(get: Get, p: PendingDefense, attacker: Combatant, visee: Combatant): Partial<PendingDefense> {
  const { catalogue: cat } = get();
  const jet: JetDeTest = { porteur: attacker.id, teste: attackTestOf(attacker, p.weapon, 'distance', { cat }), attaque: { mode: 'distance', contre: visee.id } };
  const { res, victim, defenseEnv: lignes } = relancer(() =>
    resolveDualSecond(get, attacker, visee, p.weapon, jeterLeD100(jet, cibleDe(p.atk), battleRng(), cat)));
  const { attackerDetail: ad, defenderDetail: dd } = res;
  return {
    defenderId: (victim ?? visee).id, atk: ad ? hydrateAttackTR(ad, cat) : p.atk, atkCompo: frozenDifficulty(ad), defenseEnv: lignes, result: res,
    critLocation: res.critLocation, def: dd ? hydrateAttackTR(dd, cat) : null,
  };
}

/** La portée du tir de `attaquant` sur `cible` à l'arme `arme`, à la distance figée par `p`. CRB 036 l.183 */
const porteeDuCoup = (s: Pick<Jeu, 'scene' | 'campaignNarratif'>, attaquant: Combatant, cible: Combatant, p: Pick<PendingAttack, 'distanceTiles'>, arme: Weapon, cat: Catalogue): ReturnType<typeof porteeDuTir> =>
  porteeDuTir(p.distanceTiles, porteeDeTir(objetDuNarratif(s.campaignNarratif, cat), attaquant, arme, cat), sceneMetresPerTile(s.scene), attaquant, cible, cat, reglesIgnorees(attaquant, arme, cat));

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

/** Plancher de DR du jet forcé d'une étape ou d'une rangée de cascade `p` : à emporter contre le jet figé `opposed`, sinon
 *  le DR exigé `requis`, au moins 1 ; `meta.modificateurDR` s'y ajoute après. LDB 17 l.68 ; LDB 12 l.92-94 */
function plancherDeCascade(p: Pick<CibleMesuree, 'sources'> & Pick<CascadeStep, 'meta'>, opposed: ReturnType<typeof stepOpposedFreeze>, requis = 0): number {
  const mod = p.meta?.modificateurDR;
  return (opposed ? plancherOpposeForce(opposed.aT.sl, false) : Math.max(requis, 1)) - (typeof mod === 'number' ? drCompte(p, mod) : 0);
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

/** Celui que touche le coup de la défense `p` : la coque dont le pilote s'oppose, sinon qui se défend. DPG 28 l.23 */
export const cibleDeLaDefense = (s: Jeu, p: Pick<PendingDefense, 'cibleId' | 'defenderId'>): Combatant | undefined => porteurParId(s, p.cibleId ?? p.defenderId);

/** La défense de `defender` dans `p` par une Compétence substituée, celle du pilote de la coque visée comprise ; `undefined`
 *  hors du mode `substituee`. LDB 09 l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
export function defenseSubOf(s: Jeu & Partial<CatalogueDeLaPartie>, defender: Combatant, p: PendingDefense): SubstitutionJetee | undefined {
  if (p.mode !== 'substituee' || !p.competenceSubstituee) return undefined;
  return p.cibleId === undefined ? substitutionJetee(defender, p.competenceSubstituee, catalogueDu(s)) : defenseDuPilote(s, defender, garanti(cibleDeLaDefense(s, p), p.cibleId, 'coque attaquée'));
}

/** Ce que teste la défense de `defender` dans `p` : la Compétence substituée, sinon Parade ou Esquive (`defenseTestOf`,
 *  la même source que `rollMeleeDefender`). LDB 13 l.161-167 ; LDB 09 l.207/287 */
function testeDeLaDefense(defender: Combatant, p: PendingDefense, cat: Catalogue): TestDesigne {
  return designeGaranti(defenseTestOf(defender, p.mode, parryWeaponOf(defender, p, cat), p.competenceSubstituee, cat), defender.id);
}

/** Ce que teste l'attaque `p` de `actor` sur `target` : l'arme FIGÉE au jet fait foi, jamais un re-choix qui pourrait
 *  basculer mêlée/distance. Spécialisation comprise, LDB 23 l.209 */
function testeDeLAttaque(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingAttack, actor: Combatant, target: Combatant): TestDesigne {
  const weapon = armeDuJet(s, p, actor, target);
  return attackTestOf(actor, weapon, weapon.type === 'distance' ? 'distance' : 'melee', { cat: catalogueDu(s) });
}

/** L'arme du jet d'attaque `p` : celle qu'il a figée, sinon celle qu'il emploiera. */
const armeDuJet = (s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingAttack, actor: Combatant, target: Combatant): Weapon =>
  p.weapon ?? firedWeapon(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, actor, target, p.weaponUid, s.battle?.combatants, p.harpoonRopeCut, undefined, catalogueDu(s));

/** L'échange de l'attaque en attente `p`, jeté en entier ; `null` hors combat ou attaque refusée. */
function resoudreLAttaque(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingAttack, actor: Combatant, target: Combatant, get: Get): Partial<PendingAttack> | null {
  const { battle } = s;
  if (!battle) return null;
  const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, battle, actor, target, p, get().catalogue);
  const r = resoudreLAttaqueEnAttente(get, actor, target, arme, p);
  // MÊME gel que `jetLancer('attaque')` : l'OBJET arme réellement tiré (jamais l'uid, qui porte le choix du
  // joueur et discrimine l'attaque naturelle) — sans lui, toute re-dérivation re-passe par
  // `pickAttackWeaponList`, qui reprend la MÊLÉE dès qu'elle est à portée (`mount.ts`).
  return r ? { result: r.res, victimId: r.victim?.id, weapon: r.weapon, defenseEnv: r.defenseEnv, localisationAuPalier: undefined } : null;
}

/** Ce que teste le soin `test` : Guérison, ou Dextérité. LDB 09 */
const testeDuSoin = (test: TestDeSoin): TestDesigne => designeGaranti(IDS_DU_TEST_DE_SOIN[test], test);

/** Jet d'un Test de Guérison ou de Dextérité de soin (`FLOWS.soins`, `FLOWS.chirurgie`) par le soigneur `porteur` : le dé
 *  contre la cible figée du pending (avant bornage). */
function jetDeSoin(porteur: string, cible: Cible, test: TestDeSoin): IssueDuDe & CibleMesuree {
  return patchDeLIssue(jeterLeTest({ porteur, teste: testeDuSoin(test) }, cible, battleRng()));
}

/** Le jet du soin déclaré `p` (`FLOWS.soins`). */
export const jetDuSoin = (p: PendingHeal): IssueDuDe & CibleMesuree => jetDeSoin(p.healerId, cibleDuSoin(p), p.test);

/** La cible du dé du soin déclaré `p`. */
const cibleDuSoin = (p: PendingHeal): Cible => cibleDuTest(p.skillValue, p.difficulty);

/** Le seuil que le soin déclaré `p` annoncera (`seuilDuJet`) et sa probabilité (0 à 1) de réussite, tels que son dé les
 *  rend (`jetDuSoin`, `chancesDuJet`), ce que son porteur a pris avant lui compris (`prisesEnAttente`). CRB 024 l.50-54 ; CRB 021 l.652 */
export function viseeDuSoinDeclare(s: Jeu, p: PendingHeal): { seuil: number; chances: number } {
  const jet = { porteur: p.healerId, teste: testeDuSoin(p.test) };
  const cible = (FLOWS.soins.prisesEnAttente(() => ({ ...s, pendingHeal: p }))?.sources ?? []).reduce(avecSource, cibleDuSoin(p));
  return { seuil: seuilDuJet(s, jet, cible), chances: chancesDuJet(s, jet, cible) };
}

/** Le patch d'une issue de dé sur un pending qui range son jet à plat : son dé, son DR, son verdict et sa cible mesurée,
 *  dont les composantes absentes effacent celles du jet remplacé. */
const patchDeLIssue = (tr: JetPose): IssueDuDe & CibleMesuree => ({
  drComptes: undefined, drDAvantage: undefined, drDeSequelle: undefined, drDeReussite: undefined, deNaturel: undefined, deEcarte: undefined, soldeDAvantage: undefined, echecImpose: undefined,
  ...cibleMesuree(tr), roll: tr.roll, sl: tr.sl, success: tr.success,
});

/** Accesseur du dé fixé d'un Test de soin : lit le jet posé (sinon la cible, tant qu'il reste à forcer) et réécrit
 *  l'issue (`patchDeLIssue`). */
function deDuSoin<P extends PendingBase & { roll: number | null; target: number; clamped?: number; sl: DR; success: Verdict }>(test: (p: P) => TestDeSoin, aForcer: (p: P) => boolean) {
  return {
    read: (p: P): ForcedPick | null => (p.roll != null ? deDuJet({ roll: p.roll, ...cibleMesuree(p) }) : aForcer(p) ? { roll: bestForcedRoll(cibleDe(p).valeur), cible: cibleDe(p), critable: false } : null),
    write: (_s: Jeu, _p: P, _actor: Combatant | undefined, _get: Get, tr: TestResult) => patchDeLIssue(tr) as Partial<P>,
    teste: (_s: Jeu, p: P) => testeDuSoin(test(p)),
  };
}

/** Le nom de l'acteur `id` du jet tel que le groupe le connaît (`nomEnVue`, #4017). */
const nomDeLActeur = (s: Jeu, id: string): NomDeDonnee => garanti(nomEnVue(s, id), id, 'acteur du jet');
/** Le nom en vue du porteur `id`, ou son absence nommée quand il n'est plus au combat. */
const nomDuPorteurOuAbsence = (s: Jeu, id: string): NomDeDonnee => (actorIn(s, id) ? nomDeLActeur(s, id) : nomOuAbsence(undefined, 'combattant', id));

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

/** Le Test qu'une inversion vise sur une étape de cascade : ce que la rangée teste (`teste`), la menace et le Trait
 *  Psychologique qu'elle résiste, et le contexte que l'étape déclare (`CascadeStepCore.contexte`). */
function requeteDEtape(st: CascadeStep, rangee: { teste?: CeQueTeste; menace?: MenaceId; psych?: string }): ReverseQuery {
  const t = rangee.teste;
  return { skill: t?.skill, ...(t?.characteristic ? { characteristic: t.characteristic } : {}), ...contexteDuJet({ contexte: st.contexte, psych: rangee.psych, menace: rangee.menace ?? st.menace }) };
}

// ── Les verbes de jet du noyau : un par verbe de `VERBES_DE_JET`, le flux en premier argument ──

/** Les verbes de jet du noyau (`NOM_DU_VERBE_DE_JET`) : chacun joue son verbe sur le flux `flux` qui l'accepte
 *  (`FluxDuVerbe`), sur la rangée `pid` d'un flux à plusieurs jets (`viseUneRangee`). `jetImposerLeResultat` pose le dé
 *  `lancer`, `jetDeciderLIssue` l'issue `issue` ; `jetAnnuler` et `jetValider` agissent sur la fenêtre entière, sans rangée. */
export interface VerbesDeJet {
  [NOM_DU_VERBE_DE_JET.lancer]: (flux: FluxDuVerbe<'lancer'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.gagnerUnAvantage]: (flux: FluxDuVerbe<'gagnerUnAvantage'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.jouerSansMalus]: (flux: FluxDuVerbe<'jouerSansMalus'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.jouerLeModificateur]: (flux: FluxDuVerbe<'jouerLeModificateur'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.relancer]: (flux: FluxDuVerbe<'relancer'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.imposerLaRelance]: (flux: FluxDuVerbe<'imposerLaRelance'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.ajouterUnDR]: (flux: FluxDuVerbe<'ajouterUnDR'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.pactiser]: (flux: FluxDuVerbe<'pactiser'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.forcerLaReussite]: (flux: FluxDuVerbe<'forcerLaReussite'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.imposerLeResultat]: (flux: FluxDuVerbe<'imposerLeResultat'>, roll: number, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.deciderLIssue]: (flux: FluxDuVerbe<'deciderLIssue'>, issue: VerdictDuJet, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.annuler]: (flux: FluxDuVerbe<'annuler'>) => void;
  [NOM_DU_VERBE_DE_JET.inverser]: (flux: FluxDuVerbe<'inverser'>, pid?: IdDeRangee) => void;
  [NOM_DU_VERBE_DE_JET.valider]: (flux: FluxDuVerbe<'valider'>) => void;
}

/** Le corps de la clôture de chaque flux qui se clôt : sa seule entrée est `jetValider`. */
export type CloturesDuJet = { readonly [F in FluxDuVerbe<'valider'>]: () => void };

/** Le geste PRÉ-ARMÉ de la Résilience avant le jet (LDB 17 l.68) : « au lieu de lancer les dés », le forçage se passe
 *  du dé quand le flux le sait ; sinon le jet du flux tombe d'abord, par son verbe `lancer` quand il l'accepte, puis il
 *  est forcé. */
function auJetDu(h: RollFlowHandlers, flux: FlowKey, get: Get, set: Set, pid?: string): (forcer: () => boolean) => void {
  return (forcer) => {
    if (forcer()) return;
    if (fluxAccepte(flux, 'lancer')) h.lancer(get, set, pid);
    forcer();
  };
}

/** Ce qui refuse le geste de jet `verbe` venu d'une frontière (JSON d'un hôte, intention d'un siège) : un flux qui
 *  ne l'accepte pas, une rangée absente sur un flux à plusieurs jets (hors `rangeeFacultative`), ou posée sur un flux à
 *  un jet ; `null` : il se joue. */
function refusDuGesteDeJet(verbe: RollVerb, flux: unknown, pid: unknown): RaisonDuRefus | null {
  if (!fluxAccepte(flux, verbe)) return { motif: 'gesteAbsent' };
  if (typeof pid === 'string') return viseUneRangee(flux, verbe) ? null : { motif: 'gesteHorsDeSaRangee' };
  return !viseUneRangee(flux, verbe) || rangeeFacultative(flux, verbe) ? null : { motif: 'gesteHorsDeSaRangee' };
}

/** Joue `corps`, qui clôt la fenêtre de `h`, puis l'issue des Tests qu'elle portait (`issuesDesTests`) ; une fenêtre
 *  qui porte encore ses jets les garde pour sa prochaine clôture. MSRC 16 l.152 ; LDB 17 l.81 */
export function cloreLesJets(h: RollFlowHandlers, get: Get, set: Set, corps: () => void): void {
  const issues = h.issuesDesTests(get);
  const avant = comptePorteursDeSuite(get());
  corps();
  if (issues.length && !h.issuesDesTests(get).length) cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, issues);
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
  const simple = (verbe: Exclude<RollVerb, 'lancer' | 'imposerLeResultat' | 'deciderLIssue' | 'forcerLaReussite' | 'annuler' | 'valider'>) =>
    (flux: FlowKey, pid?: string) => jouer(verbe, flux, pid, (h, _f, rangee) => h[verbe](get, set, rangee));
  return {
    [NOM_DU_VERBE_DE_JET.lancer]: (flux, pid) => jouer('lancer', flux, pid, (h, f, rangee) => {
      if (rangee !== undefined || !rangeeFacultative(f, 'lancer')) h.lancer(get, set, rangee);
      else h.lancerSansRangee(get, set, FLOW_VERBS[f].kind === 'multi' && FLOW_VERBS[f].pidIsActor);
    }),
    [NOM_DU_VERBE_DE_JET.gagnerUnAvantage]: simple('gagnerUnAvantage'),
    [NOM_DU_VERBE_DE_JET.jouerSansMalus]: simple('jouerSansMalus'),
    [NOM_DU_VERBE_DE_JET.jouerLeModificateur]: simple('jouerLeModificateur'),
    [NOM_DU_VERBE_DE_JET.relancer]: simple('relancer'),
    [NOM_DU_VERBE_DE_JET.imposerLaRelance]: simple('imposerLaRelance'),
    [NOM_DU_VERBE_DE_JET.ajouterUnDR]: simple('ajouterUnDR'),
    [NOM_DU_VERBE_DE_JET.pactiser]: simple('pactiser'),
    [NOM_DU_VERBE_DE_JET.deciderLIssue]: (flux, issue, pid) => jouer('deciderLIssue', flux, pid, (h, _f, rangee) => h.deciderLIssue(get, set, issue, rangee)),
    [NOM_DU_VERBE_DE_JET.inverser]: simple('inverser'),
    [NOM_DU_VERBE_DE_JET.forcerLaReussite]: (flux, pid) => jouer('forcerLaReussite', flux, pid, (h, f, rangee) => h.forcerLaReussite(get, set, rangee, auJetDu(h, f, get, set, rangee))),
    [NOM_DU_VERBE_DE_JET.imposerLeResultat]: (flux, roll, pid) => jouer('imposerLeResultat', flux, pid, (h, _f, rangee) => h.imposerLeResultat(get, set, roll, rangee)),
    [NOM_DU_VERBE_DE_JET.annuler]: (flux) => jouer('annuler', flux, undefined, (h) => h.annuler(get, set)),
    [NOM_DU_VERBE_DE_JET.valider]: (flux) => jouer('valider', flux, undefined, (h) => {
      const fermeture = h.fermetures(get).valider;
      if (!fermeture) cloreLesJets(h, get, set, clotures[flux]);
      else if (FERMETURES_DITES.has(fermeture)) refuserGeste(get, set, { motif: 'jetFerme', fermeture });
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
        const role = entreeDe('crewRoles', r.roleId, cat);
        const used = actor && role && crewRoleValue(actor, role, r.navigation, r.sense, cat).used;
        return die.write(s, r, actor, get, used ? bumpSL(tr, drCompte(tr, drDuCritiqueDeNavire(critiquesDuNavire(s, p), used.id, cat))) : tr, p);
      },
    },
    actor: (s, r) => porteurParId(s, r.id),
    clotures: { annuler: 'toujours' },
    caps: { forcer: true },
    resolve: (s, r, actor, get, forced, p) => {
      if (!actor || !p || refusSansJet(r) != null) return null; // LDB 09 l.30 ; #2588 Q1
      const critiques = critiquesDuNavire(s, p);
      if (!forced) return rollCrewRole(actor, r.roleId, r.navigation, battleRng(), r.cumul, r.sense, critiques, get().catalogue, r.contexte);
      const rr = forceCrewRole(actor, r.roleId, r.navigation, r.cumul, r.sense, critiques, get().catalogue, r.contexte);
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

/** L'issue du dé `tr` de l'Activité `p`, les DR de la période (`p.dr`) comptés : SOURCE UNIQUE du dé jeté, fixé, choisi,
 *  forcé et inversé. CRB 046 l.29 */
function lireDeDActivite(s: Partial<CatalogueDeLaPartie>, p: PendingActivity, tr: JetPose): IssueDuDe & CibleMesuree {
  return patchDeLIssue(bumpSL(tr, drCompte(tr, p.dr ?? 0), getTestPolicy(catalogueDu(s))));
}

// ── Fabriques d'ISSUE CANONIQUE (cf. `TestOutcome`) — les DEUX formes récurrentes, écrites UNE fois.
//    Chaque flux passe SON champ de résultat ; les cas particuliers (attaque/opposition/DR de Course/
//    Focalisation…) gardent leur `outcome` explicite en dessous. ──

/** Choke-point PARTAGÉ du scellement (#275 Décision 2) : reconstruit l'issue exigée par `TestOutcome.seal` depuis les
 *  formes hétérogènes de résultat des flux. `detail` transite TEL QUEL quand le flux
 *  possède un vrai `RollBreakdown` (attaque/défense/piétinement…) — jamais fabriqué de toutes pièces. */
const sealOutcome = (won: boolean, sl: number, roll = 0, target = 0, detail?: RollBreakdown, echecImpose?: true): TestOutcome =>
  TestOutcome.seal({ roll, target, success: won, sl, echecImpose }, detail);

/** Issue d'un Test dont le résultat est déjà un `{ success, sl }` (jet simple ou opposé résolu) : la
 *  réussite RÉELLE + son Degré. Couvre défense/désengagement/agrippe/battement/manœuvre/psy/dissipation… */
const testOutcome = (r: { roll?: number | null; target?: number; success?: boolean; sl?: number; echecImpose?: true } | null | undefined): TestOutcome =>
  sealOutcome(!!r?.success, r?.sl ?? 0, r?.roll ?? 0, r?.target ?? 0, undefined, r?.echecImpose);

/** Issue d'un Test dont on lit le verdict NATUREL (`verdictNaturel`, LDB 12 l.25-28 ; CRB 038 l.302) + son DR — les
 *  flux qui gatent la Chance sur le jet propre (soin/évaluation/marchandage/corruption…). */
const rollOutcome = (r: ({ roll?: number | null; sl?: number | null; target?: number } & Omit<CibleMesuree, 'target'>) | null | undefined): TestOutcome =>
  r?.roll != null
    ? sealOutcome(verdictNaturel({ ...r, roll: r.roll, target: r.target ?? 0 }), r.sl ?? 0, r.roll, r.target ?? 0, undefined, r.echecImpose)
    : sealOutcome(false, r?.sl ?? 0, 0, r?.target ?? 0);

/** Le Sort est parti sans rien à jeter : ni Test, ni Localisation d'un Projectile. ADE II 04 l.459, l.465 */
const sortSansJet = (p: PendingCast): boolean => !!p.result?.sansTest && !p.missile;

/** Issue d'un Test dont le résultat est un `{ roll, target, sl }` SANS champ `success` (réussite propre
 *  = `verdictNaturel`, LDB 12 l.25-28 ; CRB 038 l.302) : incantation, enfoncement de porte, Test d'équipage — un résultat absent = échec. */
const cleanRollOutcome = (r: ({ roll: number; sl?: number } & CibleMesuree) | EchecSansJet | null | undefined): TestOutcome =>
  estJete(r) ? sealOutcome(verdictNaturel(r), r.sl ?? 0, r.roll, r.target, undefined, r.echecImpose) : sealOutcome(false, 0);

/** Réussite forcée d'un Test BINAIRE (Résilience « Je ne faillirai pas ! », LDB 17 l.68) : le jet rangé
 *  forcé — avant le jet (dé 01, contre `cible`, la cible AVANT bornage du Test du flux), ou après un échec
 *  (réussite au DR de son dé, planché à 0, contre la cible du jet posé) — ou `null` si le Test est DÉJÀ
 *  réussi. Construit par `forcedTR` sur le jet `jet`, qui borne et mesure. Lu par Fuir, sur le `jet` de son slot. */
const forcedBinarySuccess = (jet: JetDeTest, r: ({ success?: boolean; roll?: number; sl?: number } & Partial<CibleMesuree>) | null | undefined, cible: Cible) => {
  if (r?.success) return null;
  const posee = r?.roll != null && r.target != null ? cibleDe({ ...r, target: r.target, drDAvantage: undefined }) : null;
  return jetPose(forcedTR(jet, r?.roll ?? 1, posee ?? cible, { plancher: 0 }));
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
 *  `actorTR` reconstruit le TestResult, `applyRoll` re-projette le jet (`patchDeLIssue`, identiques d'un flux à
 *  l'autre) ; seuls `dieTarget` (cible du dé forcé ; `null` = déjà réussi → rien à forcer) et ce que le jet teste
 *  (`teste`) varient. Soin/Chirurgie/Rechargement/Évaluation. Chance « +1 DR » par `bumpSL` (success intact),
 *  Résilience LDB 17 l.68. */
const flatRollLens = <P extends import('./rollFlowFactory').PendingBase & { roll: number | null; target: number; clamped?: number; sl: DR; success: Verdict }>(
  dieTarget: (p: P) => Cible | null,
  teste: (p: P, actor: Combatant, cat: Catalogue) => CeQueTeste,
): RollFlowLens<P> => ({
  actorTR: (p) => p.roll != null ? hydrateTR({ roll: p.roll, ...cibleMesuree(p), success: p.success, sl: p.sl }) : null,
  applyRoll: (_s, _slot, _actor, _get, tr) => patchDeLIssue(tr) as Partial<P>,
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
const refusDeRenoncer = (s: Jeu, porteurId: string): RaisonDuRefus =>
  ({ motif: 'renoncementEngage', qui: nomDuPorteurOuAbsence(s, porteurId) });

/** Fabrique PARTAGÉE des Tests opposés BINAIRES (issue success/tie/fail) où SEUL le jet de l'ACTEUR se
 *  (re)joue tandis que le foe reste FIGÉ — le jet de l'acteur est l'« attaquant » du Test opposé
 *  (`resolveOpposed`/`disengageOutcome`) : Désengagement (Esquive). Chance « +1 DR »
 *  re-oppose (lentille `bumpSL`) ; Résilience « Je ne faillirai pas ! » = l'emporter (issue 'reussite'). LDB 12 l.160 ; LDB 17 l.68 */
function opposedBinaryFlow<P extends import('./rollFlowFactory').PendingBase & { result: IssueOpposee | null }>(cfg: {
  key: RollFlowSpec<P>['key'];
  actorId: (p: P) => string;
  rollActor: (s: Jeu & Partial<CatalogueDeLaPartie>, actor: Combatant) => TestResult;
  /** Ce que teste le jet de l'ACTEUR, le même sujet que `rollActor`. */
  teste: (actor: Combatant, s: Jeu & Partial<CatalogueDeLaPartie>) => CeQueTeste;
  /** Jet de l'ACTEUR : lecture (`p.def`) et pose. */
  actorTR: (p: P) => TestResult | null | undefined;
  putActorTR: (tr: TestResult) => Partial<P>;
  /** Jet FIGÉ du foe (`p.atk`) : lecture et pose, son porteur, et ce qu'il teste. */
  foeTR: (p: P) => TestResult | null | undefined;
  putFoeTR: (tr: TestResult) => Partial<P>;
  foeId: (p: P) => string;
  foeTeste: (foe: Combatant, s: Jeu & Partial<CatalogueDeLaPartie>) => CeQueTeste;
  /** Le jet a-t-il été lancé ? Défaut : le jet de l'acteur est posé. */
  rolled?: (p: P) => boolean;
  /** Refus de l'annulation (`RollFlowSpec.refusDAnnuler`). */
  refusDAnnuler?: RollFlowSpec<P>['refusDAnnuler'];
  /** L'acte se choisit sans jet, et ce qui ferme alors sa clôture (`RollFlowSpec`). */
  sansJet?: RollFlowSpec<P>['sansJet'];
  cloture?: RollFlowSpec<P>['cloture'];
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
    ...(cfg.sansJet ? { sansJet: cfg.sansJet } : {}),
    ...(cfg.cloture ? { cloture: cfg.cloture } : {}),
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
    jetEnFace: (s, p) => {
      const foe = cfg.foeTR(p);
      const { foeId } = cfg;
      if (!foe) return null;
      return {
        porteur: foeId(p), fermeture: null,
        rejeter: () => {
          const adversaire = porteurParId(s, foeId(p));
          if (!adversaire) return null;
          const patch = cfg.putFoeTR(rejeter({ porteur: adversaire.id, teste: cfg.foeTeste(adversaire, s) }, foe, catalogueDu(s)));
          const jet = cfg.actorTR(p);
          return { ...patch, ...(jet ? opposedPatch({ ...p, ...patch }, jet) : {}) };
        },
      };
    },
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

/** Chemin NORMAL d'un Test simple dont le jet vit sous `result` (`resultRollLens`). Un flux à branche `forced`/`bonus`
 *  garde ces branches et ne délègue QUE son chemin normal. */
const simpleTestResultResolve = <P extends PendingBase>(
  value: (p: P, actor: Combatant) => number,
  difficulty: Difficulty | ((p: P) => Difficulty),
  teste: CeQueTeste,
) => (s: Jeu & Partial<CatalogueDeLaPartie>, p: P, actor: Combatant | undefined): Partial<P> | null => {
  const r = simpleRoll(p, actor, value, difficulty, () => teste, catalogueDu(s));
  return r ? ({ result: r } as unknown as Partial<P>) : null;
};

/** ACCESSEUR DE DÉ (`RollFlowSpec.die`) du jet d'un PARTICIPANT rangé sous `result` à 3 champs ({roll,target,sl}), qui
 *  teste `teste` : une forme, jamais une résolution (`makeRollFlow` évalue le dé saisi et re-dérive le DR). Un flux à
 *  `lens` n'a rien à déclarer (le socle dérive l'accesseur de `actorTR`/`applyRoll`). */
const roll3Die = <Slot extends PendingBase & { result?: ({ roll: number; sl: number } & CibleMesuree) | EchecSansJet | null }, P extends PendingBase>(
  teste: NonNullable<RollFlowSpec<P, Slot>['die']>['teste'],
) => ({
  read: (r: Slot) => (estJete(r.result) ? deDuJet(r.result) : null),
  write: (_s: Jeu, _r: Slot, _a: Combatant | undefined, _g: Get, tr: TestResult) =>
    ({ result: { roll: tr.roll, sl: tr.sl, ...cibleMesuree(tr) } } as unknown as Partial<Slot>),
  teste,
} as NonNullable<RollFlowSpec<P, Slot>['die']>);

/** Le coup que porte à la porte `p` le jet `t` de `actor`, à la rangée `r`. EDO 11 l.91-95 */
const coupDEnfoncement = (s: Jeu & Partial<CatalogueDeLaPartie>, r: ForceDoorParticipant, actor: Combatant, p: PendingForceDoor, t: TestResult): Pick<ForceDoorParticipant, 'result'> =>
  ({ result: { ...cibleMesuree(t), roll: t.roll, sl: t.sl, damage: degatsDEnfoncement(actor, armeDEnfoncement(actor, r, catalogueDu(s)), t.sl, p.doorBE, p.doorB) } });

/** Issue du Test de scène `p` depuis son issue d'avant l'outil `avant` : les lignes de l'outil du porteur (`p.itemUid`) à
 *  tout Test (`lignesDuTestALObjet`, ADE II 04 l.168) et au Test raté au seuil (`lignesDuTestRateALObjet`, LDB 60 l.22,
 *  l.58), puis le seuil `requireSL` (`auDRRequis`). SOURCE UNIQUE de l'issue d'un dé (`issueDuDeDuTest`) et de la Chance. */
function issueApresLOutil(s: Jeu, p: PendingTest, actor: Combatant | undefined, avant: TestResult, cat: Catalogue): Pick<PendingTest, 'sl' | 'success' | 'sousLeDR' | 'modsDR'> {
  const outil = p.itemUid ? actor?.items?.find((i) => i.uid === p.itemUid) : undefined;
  const lignes = [
    ...(actor ? lignesDuTestALObjet(outil, () => groupesDesPresents(s, actor), cat) : []),
    ...lignesDuTestRateALObjet(outil, auDRRequis(avant, p.requireSL), cat),
  ];
  const apres = bumpSL(avant, sommeDesDRComptes(avant, lignes));
  const success = auDRRequis(apres, p.requireSL);
  return { sl: apres.sl, success, sousLeDR: apres.success && !success ? true : undefined, modsDR: lignes.length ? lignes : undefined };
}

/** Le jet du Test de scène `p`, par son acteur, `null` sans sujet (Test d'équipage). */
const jetDuTestDeScene = (p: PendingTest): JetDeTest | null => {
  const teste = designeDuSujet(p.sujet);
  return teste ? { porteur: p.actorId, teste, ...contexteDuJet(p) } : null;
};

/** Issue d'avant l'outil d'un dé `d` du Test de scène `p` : Capricieux (MSRC 15 l.160-170). */
const avantLOutil = (p: PendingTest, d: TestResult): TestResult => bumpSL(d, drCompte(d, p.capriciousDR ?? 0));

/** Issue EFFECTIVE d'un dé `d` du Test de scène `p` (évalué contre `p.target`) — SOURCE UNIQUE du jet naturel, du dé
 *  imposé et de l'inversion : issue d'avant l'outil (`avantLOutil`), puis l'outil et le seuil (`issueApresLOutil`). */
function issueDuDeDuTest(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingTest, actor: Combatant | undefined, d: TestResult) {
  return { roll: d.roll, ...issueApresLOutil(s, p, actor, avantLOutil(p, d), catalogueDu(s)) };
}

/** Issue d'une réussite FORCÉE `d` (LDB 17 l.68) du Test de scène `p` — SOURCE UNIQUE du dé par défaut de la Résilience et
 *  du dé qu'on choisit après elle : son DR d'avant l'outil (`avantLOutil`), au plancher `plancherDuTest`. */
function issueForceeDuTest(p: PendingTest, d: TestResult): Partial<PendingTest> {
  return { ...patchDeLIssue(avantLOutil(p, d)), sousLeDR: undefined, modsDR: undefined };
}

/** Le plancher de DR d'une réussite forcée du Test de scène `p` : le seuil `requireSL`, au moins 1, Capricieux compris. */
const plancherDuTest = (p: PendingTest): number => Math.max(p.requireSL, 1) - drCompte(p, p.capriciousDR ?? 0);

/** Jet APLATI sur le pending du Test de scène, qui teste son sujet : le dé imposé s'écrit par son issue effective
 *  (`issueDuDeDuTest`), le dé choisi après la Résilience par son issue forcée (`issueForceeDuTest`). Sans sujet (Test
 *  d'équipage), le dé n'est pas un Test du porteur (`jetDuDe` nul). */
const deDuTest = {
  read: (p: PendingTest) => (p.roll != null ? deDuJet({ roll: p.roll, ...cibleMesuree(p) }) : null),
  write: (s: Jeu, p: PendingTest, actor: Combatant | undefined, _g: Get, tr: TestResult): Partial<PendingTest> => {
    return { ...patchDeLIssue(tr), ...issueDuDeDuTest(s, p, actor, tr) };
  },
  resilience: (_s: Jeu, p: PendingTest, _actor: Combatant | undefined, _g: Get, tr: TestResult): Partial<PendingTest> => issueForceeDuTest(p, tr),
  floorSL: plancherDuTest,
  teste: (_s: Jeu, p: PendingTest) => designeDuSujet(p.sujet),
};

/** Le Sort que lance le jet de `p`, avant toute Surincantation : un jet refait la remet à zéro (`overcastReset`). */
const sortDuJet = (s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast) => effectiveSpellOf({ ...p, ...overcastReset() }, porteurParId(s, p.casterId), catalogueDu(s));

/** Patch d'un jet d'incantation qui remplace `result` : le budget de Surincantation a changé, l'allocation
 *  retombe (`overcastReset`) et le moteur la refait pour le lanceur qu'il conduit (`surincantationDuMoteur`). */
function castRelance(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast, result: CastResult): Partial<PendingCast> {
  const caster = porteurParId(s, p.casterId);
  const spell = sortDuJet(s, p);
  const plan = caster && spell ? surincantationDuMoteur(s, p, caster, spell, result, p.critChoice) : {};
  return { result, ...overcastReset(), ...plan };
}

/** Le jet `jet` posé à la place de celui de l'incantation, à re-dériver (`rederiveCastSL`) : sa cible mesurée et son DR,
 *  aucun de ceux du jet qu'il remplace. CRB 024 l.58-63 */
const lancerRepose = (jet: TestResult, base: number | undefined, malepierreConsumed: number | undefined): CastResult =>
  ({ cast: false, isCritical: false, isFumble: false, roll: jet.roll, ...cibleMesuree(jet), sl: jet.sl, base, malepierreConsumed });

/** Le jet d'incantation `p` de `actor` avec `n` DR de plus ; `null` sans cible, sort ou jet, ou quand un refus d'incanter n'a
 *  pas de Test auquel ajouter le DR. LDB 17 l.24, l.26 ; ADE II 04 l.452 */
export function incantationAvecDR(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast, actor: Combatant, n: number): Partial<PendingCast> | null {
  const cat = catalogueDu(s);
  const target = actorIn(s, p.targetId);
  const spell = sortDuJet(s, p);
  const courant = p.result;
  if (!target || !spell || !courant || courant.target <= 0) return null;
  const { sea, env, missile } = jetNaturelDIncantation(s, p, actor, target, spell, cat);
  const result = rederiveCastSL(actor, target, spell, courant, missile, n, sea, env, cat, p.rituel?.niMods);
  return castRelance(s, p, courant.slPropre == null ? result : { ...result, slPropre: courant.slPropre + n });
}

/** Le lanceur de l'incantation en attente perd `n` Blessures contre `n` DR (`blessuresContreDREnAttente`), et l'objet qui l'offre
 *  se décharge. ADE II 04 l.452 */
export function perdreDesBlessuresContreDR(get: Get, set: Set, n: number): void {
  const pc = garanti(get().pendingCast, 'pendingCast', 'Blessures contre DR');
  const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'Blessures contre DR');
  const { objet, pouvoir } = garanti(blessuresContreDREnAttente(get()), pc.spellId, 'Blessures contre DR');
  const lignes: EntreeDuJournal[] = pouvoir ? payerLUsage(get, set, lanceur, objet).suites : [];
  const suite = incantationAvecDR(get(), pc, lanceur, n);
  crochetsDeBlessure(get, set).onPerteHorsCoup(lanceur, { blessures: n, lieu: 'corps', auteur: lanceur.id, mitigation: 'sans', ...(pouvoir ? { source: { entite: pouvoir.src } } : {}) }, lignes);
  set({ ...touchActors(get()), pendingCast: { ...pc, ...suite } });
  journaliser(get, set, lignes, 'etat', { actorId: lanceur.id });
}

/** Le lanceur conduit par le moteur perd le moins de Blessures qui font passer son Sort échoué, s'il lui en reste une.
 *  ADE II 04 l.452 */
function blessuresDuMoteurContreDR(get: Get, set: Set): void {
  const pc = get().pendingCast;
  const lanceur = pc && actorIn(get(), pc.casterId);
  if (!pc?.result || !lanceur || !aiDriven(get(), lanceur) || castAfterCrit(pc.result, pc.critChoice)) return;
  const max = Math.min(blessuresContreDREnAttente(get())?.max ?? 0, lanceur.wounds.current - 1);
  for (let n = 1; n <= max; n++) if (incantationAvecDR(get(), pc, lanceur, n)?.result?.cast) return perdreDesBlessuresContreDR(get, set, n);
}

/** Le jet d'incantation `p` de `actor` réécrit au Test naturel `tr` (dé choisi, fixé ou inversé), ses modificateurs propres
 *  et la Malepierre recomptés, au plancher du NI pour la Résilience ; `null` sans cible, sort ou jet. LDB 17 l.68, l.75 ;
 *  LDB 46 l.173 */
export function jetDIncantationReecrit(s: Jeu & Partial<CatalogueDeLaPartie>, p: PendingCast, actor: Combatant, tr: TestResult, resilience = false): Partial<PendingCast> | null {
  const cat = catalogueDu(s);
  const t = actorIn(s, p.targetId); const spell = sortDuJet(s, p);
  if (!t || !spell || !p.result) return null;
  const { sea, env, missile } = jetNaturelDIncantation(s, p, actor, t, spell, cat);
  const adj = withCastTestDRMods(actor, 'incantation', tr, { spell, sea, env }, cat);
  const malepierreConsumed = adj.success && !estUneRune(spell) ? malepierreDR(Math.max(0, adj.sl), malepierreReserveOf(actor, cat)) : 0;
  const jet = malepierreConsumed ? bumpSL(adj, malepierreConsumed, getTestPolicy(cat)) : adj;
  const plancher = resilience && castInfo(spell).requireNI ? Math.max(0, garanti(castingNumberOf(spell, env, p.rituel?.niMods, actor, cat), spell.id, 'NI du Sort incanté') - reserveAuDr(actor, spell, cat) - jet.sl) : 0;
  return castRelance(s, p, rederiveCastSL(actor, t, spell, lancerRepose(jet, p.result.base, malepierreConsumed), missile, plancher, sea, env, cat, p.rituel?.niMods));
}

/** Pourquoi l'Annuler d'avant le jet est refusé, `null` s'il est offert : la 2ᵉ frappe d'un Maniement de deux armes
 *  (LDB 10 l.767-773) ; une Charge dont la cible a répondu (LDB 15 l.35 ; LDB 10 l.500) ; la frappe d'un héros qu'un autre
 *  conduit (`ActiveEffect.allegeance`), dont son joueur ne tient que le jet. Lu par `refusDAnnuler` et par
 *  la fenêtre (`fenetreDAttaque`). */
export function refusDAnnulerLAttaque(s: Jeu, pa: PendingAttack): RaisonDuRefus | null {
  if (pa.result) return null;
  if (pa.dualSecond) return { motif: 'secondCoupImpose' };
  if (pa.fromCharge && !pa.chargeUndo) return { motif: 'chargeEngagee' };
  const attaquant = inBattleId(s.battle, pa.attackerId);
  if (attaquant && campDeNature(attaquant) === 'groupe' && effetAgissant(attaquant, 'allegeance')) return { motif: 'pasLaMain', qui: nomDe(attaquant) };
  return null;
}

/** Ce que teste le Test Étendu `p` : sa Compétence, sinon sa Caractéristique. LDB 12 l.42 */
export const testeDuTestEtendu = (p: PendingExtendedTest): TestDesigne => designeGaranti({ skill: p.skill, characteristic: p.characteristic }, p.actorId);

/** Ligne du Test `test` que nomme une fiche (`testDeRegle`), sur l'acteur vivant : lue par le résolveur et par la
 *  fenêtre de la Course, de l'Approche, de la Chute, de la Fuite et de la Corruption. */
export function ligneDuTestNomme(actor: Combatant, test: TestNomme, cat: Catalogue = catalogueDuProcessus()): RollLineParts {
  return rollLine({ actor, test, difficulty: test.difficulty }, cat);
}

/** Le d100 du battle RNG jeté pour `jet` contre la cible d'une ligne (`rollLine`) : la cible que la fenêtre annonce est
 *  celle du jet. */
const jetDeLaLigne = (jet: JetDeTest, ligne: RollLineParts): TestResult => jeterLeTest(jet, cibleDe(ligne), battleRng());

/** Le jet du Test que nomme une fiche (`TestNomme`), jeté par `actor`. */
const jetDuTestNomme = (actor: Combatant, test: TestNomme, menace?: MenaceId): JetDeTest => ({ porteur: actor.id, teste: designeGaranti(test, test.label), ...contexteDuJet({ contexte: test.contexte, menace }) });

/** Le handler de chaque flux de `FLOW_VERBS`, sous sa clé (`FlowKey`) : un flux sans handler, une clé hors flux ne
 *  compilent pas. */
export const FLOWS = paresseux({
  /**
   * Attaque (modale différée). Le JET INITIAL reste métier (`jetLancer('attaque')` : +1 Avantage si cible
   * Sonnée, annulation hors portée/LdV, victime de déviation dans la mêlée) — comme `jetValider('attaque')`.
   * Le cycle Chance/Pacte/Résilience/dé choisi vit ICI, identique à tous les flux.
   */
  attaque: () => makeRollFlow<PendingAttack>({
    attaque: true,
    key: 'pendingAttack',
    issueDejaJouee: () => true,
    malus: (s, p, actor, _p, get) => {
      const cible = actor && actorIn(s, p.targetId);
      return cible && s.battle ? malusDeLaLigneDeCombat(previewAttack(get, actor, cible, p.location ?? undefined, {
        dansLeTas: p.dansLeTas, tirImmobile: p.tirImmobile, weaponUid: p.weaponUid, harpoonRopeCut: p.harpoonRopeCut, tirIndirect: p.siege, emplacement: p.emplacement,
        weapon: attackWeaponOf(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, s.battle, actor, cible, p, catalogueDu(s)),
      }), catalogueDu(s)) : undefined;
    },
    onRoll: lancerLAttaque,
    rolled: (p) => !!p.result,
    actor: (s, p) => porteurParId(s, p.attackerId),
    // Résolveur UNIQUE (`caps.forced`) : jet normal (`resoudreLAttaque`) OU Résilience (LDB 17 l.68) selon `forced`.
    // Dé choisi (`picker`) : le d100 de l'attaquant — son inverse donne la localisation (LDB 13 l.142).
    caps: {
      forcer: true,
    },
    // ACCESSEUR DE DÉ : le d100 de l'attaquant (son inverse donne la localisation, LDB 13 l.142).
    die: {
      read: (p, _a, _p, s) => {
        const ad = echangeDe(p)?.attackerDetail;
        return ad ? { ...deDuJet(hydrateAttackTR(ad, catalogueDu(s ?? {}))), roll: p.result!.attackerRoll } : null;
      },
      write: (s, p, actor, get, tr) => {
        const t = actorIn(s, p.targetId);
        return actor && t ? rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s, actor, t, p, tr, get().catalogue).patch() : null;
      },
      // Test opposé : « vous l'emportez avec au moins DR +1 » (LDB 17 l.68) — cf. INVARIANT de `resolve`.
      floorSL: (p) => plancherOpposeForce(echangeDe(p)?.defenderDetail?.sl ?? 0, false)
        - sommeDesModificateursDR(echangeDe(p)?.attackerDetail?.modsDR),
      teste: (s, p, actor) => { const t = actorIn(s, p.targetId); return actor && t ? testeDeLAttaque(s, p, actor, t) : undefined; },
      contexte: (s, p) => { const t = actorIn(s, p.targetId); return t && p.weapon && relanceContre(t, p.weapon.type) ? { relanceOfferte: { apres: 'echec' } } : {}; },
      jetRelance: 'attaque',
      auChoix: (s, p) => {
        const [attaquant, cible, cat] = [porteurParId(s, p.attackerId), actorIn(s, p.targetId), catalogueDu(s)];
        if (!attaquant || !cible || !p.weapon) return false;
        const portee = p.weapon.type === 'distance' ? porteeDuCoup(s, attaquant, cible, p, p.weapon, cat) : 'melee';
        return deAuChoixContre(cible, portee, cat);
      },
    },
    resolve: (s, p, actor, get, forced) => {
      const target = actorIn(s, p.targetId);
      if (!actor || !target) return null;
      if (forced) {
        const { attackerDetail: ad, defenderDetail } = echangeDe(p) ?? {};
        if (!ad) return null; // rien à forcer sans jet d'attaque
        // INVARIANT (#1000) : ce forçage-ci porte TOUJOURS sa garantie, car un `pendingAttack` ne vit
        // jamais face à une défense déjà forcée — `jetValider('defense')` résout le coup sans reposer le slot
        // (`combatSlice.resoudreLeCoup`, #5636). Un chemin qui rouvrirait l'attaque après la fenêtre devra
        // composer `opposedForcingCancelled`.
        const defSL = defenderDetail?.sl ?? 0;
        // Dé PAR DÉFAUT : « vous choisissez le résultat » (LDB 17 l.68) = LE MEILLEUR (`bestForcedRoll`,
        // policy-aware), jamais le dé raté courant. Test opposé : « vous l'emportez avec au moins DR +1 ».
        const aDie = bestForcedRoll(ad.target);
        const minimum = plancherOpposeForce(defSL, false) - sommeDesModificateursDR(ad.modsDR);
        const atk2 = forcedTR({ porteur: actor.id, teste: testeDeLAttaque(s, p, actor, target) }, aDie, cibleDe({ ...hydrateAttackTR(ad, get().catalogue), drDAvantage: undefined }), { plancher: minimum }, ad.nue);
        return rederiveAttack(objetDuNarratif(s.campaignNarratif, get().catalogue), s, actor, target, p, atk2, get().catalogue).patch();
      }
      return resoudreLAttaque(s, p, actor, target, get);
    },
    // LDB 17 l.23 ; LDB 12 l.40 ; LDB 14 l.116
    reresolve: (s, p, actor, get) => {
      const target = actorIn(s, p.targetId);
      if (!target || !s.battle) return null;
      const { attackerDetail, defenderDetail } = echangeDe(p) ?? {};
      if (!attackerDetail || !defenderDetail) return resoudreLAttaque(s, p, actor, target, get);
      const cat = catalogueDu(s);
      const pose = hydrateAttackTR(attackerDetail, cat);
      const atk2 = jeterLeTest({ porteur: actor.id, teste: testeDeLAttaque(s, p, actor, target) }, cibleDe(pose), battleRng(), pose.base, undefined, cat);
      return { ...rederiveAttack(objetDuNarratif(s.campaignNarratif, cat), s, actor, target, { ...p, victimId: undefined, localisationAuPalier: undefined }, atk2, cat).patch(), localisationAuPalier: undefined };
    },
    // 2ᵉ frappe du Maniement de deux armes : un jet IMPOSÉ (d100 inversé), engagé dès que la cible est choisie.
    // LDB 10 l.767-773
    jetImpose: (p) => !!p.dualSecond,
    // Issue CANONIQUE : l'attaquant l'emporte (`attackerDetail.success`) contre la cible visée (LDB 17 l.23) ; le jet imposé compte réussi.
    outcome: (p) => {
      const ad = echangeDe(p)?.attackerDetail;
      return sealOutcome(!!p.dualSecond || !!ad?.success, ad?.sl ?? 0, ad?.roll ?? 0, ad?.target ?? 0, ad);
    },
    perdu: (p) => !!p.result && !echangeDe(p)!.hit,
    bonus: {
      guard: (p) => !!p.result?.attackerDetail,
      derive: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor) => {
        const target = actorIn(s, p.targetId);
        if (!target) return null;
        const ad = echangeDe(p)!.attackerDetail!;
        const atk2 = bumpSL(hydrateAttackTR(ad, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s, actor, target, p, atk2, catalogueDu(s)).patch();
      },
    },
    // Inversion de Test (LDB 23 l.209 « Entraînement au Combat » : Corps à corps/Projectiles — CHOIX
    // du joueur, #558).
    reverse: {
      skillOf: (s, p, actor) => {
        const target = actorIn(s, p.targetId); if (!target) return null;
        // la COMPÉTENCE réellement lancée, LDB 23 l.209 ; DPG 21 l.205
        const cat = catalogueDu(s);
        const parLArme = inversionsDeLArme(armeDuJet(s, p, actor, target), 'attaque', { attaquant: actor, cible: target }, cat).length > 0; // DPG 34 l.103
        return { ...testeDeLAttaque(s, p, actor, target), parLArme, ...(p.tourbillon && paireTenue(actor, cat) ? { contexte: 'tourbillonADeuxArmes' as const } : {}) };
      },
      current: (p, _p, s) => {
        const ad = echangeDe(p)?.attackerDetail;
        return ad ? hydrateAttackTR(ad, catalogueDu(s)) : null;
      },
      evaluate: (s: Jeu & Partial<CatalogueDeLaPartie>, p, actor, _get, tr) => {
        const target = actorIn(s, p.targetId); if (!target) return null;
        const ad = echangeDe(p)!.attackerDetail!;
        // `tr.success` = issue RÉELLE du dé renversé (le jeton, libre, peut ne PAS convertir un échec
        // — ni forcer un succès, `forcedTR`) ; seule la voie Talent (gate stricte échec→succès dans
        // `applyReverse`) garantit `tr.success:true` par construction.
        const atk2 = { ...tr, base: hydrateAttackTR(ad, catalogueDu(s)).base };
        const { vise, patch } = rederiveAttack(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s, actor, target, p, atk2, catalogueDu(s));
        return { patch, issue: { ...tr, sl: vise.attackerDetail?.sl ?? tr.sl } };
      },
    },
    refusDAnnuler: refusDAnnulerLAttaque,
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
        if (attacker) attacker.aiming = pa.coutPaye.visee; // CRB 036 l.175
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
        if (attacker) { attacker.gainedAdvThisRound = u.gainedAdvBefore; attacker.chargedThisTurn = u.chargedBefore; attacker.chargeAvecAvantage = u.avecAvantageBefore; attacker.aiming = u.visee; }
        const rendu = attacker && u.advGained ? campSpend(get, attacker, u.advGained) : null; // rend le +1 Avantage de la charge
        clearApproachMoves(attacker); // la charge est DÉFAITE (position d'avant restaurée) : aucune approche due (LDB 21 l.27)
        const log = attacker && rendu ? prolonger(get(), battle.log, [ev('detail', entreeDeFait(attacker, rendu), attacker.id)]) : battle.log;
        set({ facing: { ...u.facing }, battle: { ...battle, log, movementUsed: u.movementUsed, movedPreAction: u.movedPreAction, action: null, reachable: new Map(), preview: null } });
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
   * du défenseur se (re)joue. `jetValider('defense')` (reprise du tour IA) reste au store. Qui
   * renonce à s'opposer (`renonce`) ne jette rien, et le flux ne garde que sa clôture. LDB 13 l.123 ; CRB 036 l.187
   */
  defense: () => makeRollFlow<PendingDefense>({
    key: 'pendingDefense',
    issueDejaJouee: () => true,
    malus: (s, p, actor) => {
      const cat = catalogueDu(s);
      return actor && malusDeLaLigneDeCombat(ligneDeDefense(actor, {
        mode: p.mode, parryWeapon: parryWeaponOf(actor, p, cat), vsWeapon: p.weapon, defenseEnv: p.defenseEnv, sub: defenseSubOf(s, actor, p),
      }, cat), cat);
    },
    rolled: (p) => !!p.result,
    sansJet: (p) => !!p.renonce,
    actor: (s, p) => porteurParId(s, p.defenderId),
    // Résolveur UNIQUE (`caps.forced`) : seul le jet du défenseur se (re)joue (`p.atk` figé).
    caps: {
      forcer: true,
    },
    die: {
      read: (p) => (p.def ? deDuJet(p.def) : null),
      write: (s, p, actor, _g, tr) => {
        const att = porteurParId(s, p.attackerId);
        return att && actor ? { def: tr, result: finishDefenseResult(s, att, actor, p, tr) } : null;
      },
      // Test opposé : le défenseur forcé l'emporte avec au moins DR +1 (LDB 17 l.68) — sauf annulation
      // mutuelle (#1000 : `opposedForcingCancelled`), le dé CHOISI restant posé.
      floorSL: (p) => plancherOpposeForce(p.atk.sl + sommeDesDRComptes(p.atk, p.atkCompo?.modsDR), opposedForcingCancelled(p)),
      teste: (s, p, actor) => actor && testeDeLaDefense(actor, p, catalogueDu(s)),
      contexte: () => ({ enDefense: true }),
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
        const minimum = plancherOpposeForce(p.atk.sl + sommeDesDRComptes(p.atk, p.atkCompo?.modsDR), cancelled);
        const def2 = forcedTR({ porteur: actor.id, teste: testeDeLaDefense(actor, p, catalogueDu(s)) }, dDie, cibleDe({ ...p.def, drDAvantage: undefined }), { plancher: minimum }, p.def.base);
        return { def: def2, result: finishDefenseResult(s, attacker, actor, pForced, def2) };
      }
      // LDB 62 l.298-302
      const cat = get().catalogue;
      const def = rollMeleeDefender(actor, p.mode, battleRng(), p.defenseEnv, parryWeaponOf(actor, p, cat), p.weapon, defenseSubOf(s, actor, p), cat);
      return { def, result: finishDefenseResult(s, attacker, actor, p, def) };
    },
    outcome: (p) => testOutcome(p.def),
    jetEnFace: (s, p, _p, get) => {
      const cat = catalogueDu(s);
      const [att, def] = [porteurParId(s, p.attackerId), porteurParId(s, p.defenderId)];
      return {
        porteur: p.attackerId,
        fermeture: attaquantForce(p) ? 'jetImpose' : p.suite.mode === 'pilotee' && p.suite.pa.rerolled ? 'dejaRelance' : null,
        rejeter: () => {
          if (!att || !def) return null;
          const visee = p.viseeId ? porteurParId(s, p.viseeId) : undefined;
          if (visee) return rejeterLeTir(get, p, att, visee);
          const mode = p.weapon.type === 'distance' ? 'distance' : 'melee';
          const suite: PendingDefense = { ...p, atk: rejeter({ porteur: att.id, teste: attackTestOf(att, p.weapon, mode, { cat }), attaque: { mode, contre: def.id } }, p.atk, cat) };
          const result = p.def ? finishDefenseResult(s, att, def, suite, p.def) : p.result ? coupNonOppose(s, att, def, suite) : null;
          return { atk: suite.atk, result };
        },
      };
    },
    perdu: (p) => !!p.result?.hit,
    bonus: {
      guard: (p) => !!p.result?.defenderDetail,
      derive: (s, p, actor) => {
        const attacker = porteurParId(s, p.attackerId);
        if (!attacker) return null;
        const dd = p.result!.defenderDetail!;
        const def2 = bumpSL(hydrateAttackTR(dd, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return { def: def2, result: finishDefenseResult(s, attacker, actor, p, def2) };
      },
    },
    // Inversion de Test (LDB 23 l.209 « Entraînement au Combat » : Corps à corps/Projectiles — CHOIX
    // du joueur, #558). Parade → Corps à corps ; Esquive → Esquive (compétence propre, hors périmètre
    // « Corps à corps/Projectiles » de l'Activité mais couverte par un jeton « tout Test », l.218) ;
    // une Compétence substituée (`mode: 'substituee'`) exclue de tout skill spécifique — seul un jeton générique
    // (sans `skill`) peut s'y appliquer.
    reverse: {
      skillOf: (s, p, actor) => {
        const cat = catalogueDu(s);
        return {
          skill: p.mode === 'parade' ? { id: 'corps-a-corps' } : p.mode === 'esquive' ? { id: 'esquive' } : undefined,
          parLArme: p.mode === 'parade' && inversionsALaParade(parryWeaponOf(actor, p, cat), p.weapon, cat).length > 0, // LSS 10 l.55
        };
      },
      current: (p) => p.def ?? null,
      evaluate: (s, p, actor, _get, tr) => {
        const attacker = porteurParId(s, p.attackerId); if (!attacker) return null;
        // `tr.success` = issue RÉELLE du dé renversé (voir attack.reverse.evaluate — jamais forcé).
        const def2 = { ...tr, base: p.def!.base };
        return { patch: () => ({ def: def2, result: finishDefenseResult(s, attacker, actor, p, def2) }), issue: tr };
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
    malus: (s, p, actor) => {
      const cat = catalogueDu(s);
      const target = actorIn(s, p.targetId); const spell = effectiveSpellOf(p, actor, cat);
      if (!actor || !target || !spell) return undefined;
      const { mods } = previewCast(s, p, actor, target, spell, null, cat);
      const { sea, env } = jetNaturelDIncantation(s, p, actor, target, spell, cat);
      return { ...malusDeLaLigne({ mods }, cat), dr: 0, apresLeDe: Math.min(0, castTestDRModsInconditionnels(actor, 'incantation', { spell, sea, env }, cat)) };
    },
    onRoll: (get, set) => {
      lancerLIncantation(get, set);
      blessuresDuMoteurContreDR(get, set);
    },
    onCancel: renoncerALIncantation,
    // LDB 47 l.15, l.28
    clotures: { annuler: (p) => !!zoneEnPose({ pendingCast: p, pendingSiegeAim: null, pendingZoneADeplacer: null }) },
    colereAuCorps: true,
    // LDB 46 l.24 (#1031) ; ADE II 04 l.181
    refusDAnnuler: (s, p) => (p.rituel ? { motif: 'rituelEntame', qui: nomDuPorteurOuAbsence(s, p.casterId) } // VDM 02 l.391
      : p.vents || (p.result && (!sortSansJet(p) || p.counterspellRouted)) ? { motif: 'castCancelLocked', qui: nomDuPorteurOuAbsence(s, p.casterId) } : null),
    rolled: (p) => !!p.result && !sortSansJet(p),
    sansJet: sortSansJet,
    // Sort non lancé malgré un jet propre réussi (DR sous le NI) : la Résilience s'y ouvre. LDB 17 l.68, l.75
    perdu: (p) => !!p.result && !p.result.cast,
    // L'Incantation Critique d'un Sort attend son `critChoice`, LDB 46 l.28-32
    cloture: (p, s) => {
      const spell = sortDuJet(s, p);
      return p.result && !p.critChoice && spell && incantationCritique(p.result, spell, catalogueDu(s)) ? 'choixCritiqueDu' : null;
    },
    // Le Contre-sort joué fige le jet du lanceur : son influence précède l'opposition. LDB 46 l.156 ; fiche
    // `user-doctrine-declaration-avant-jets` ; décision #6586 du 2026-12-10
    jetFige: (p) => !!p.counterspellRouted,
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
      read: (p, actor, _parent, s) => {
        if (!s || !actor || !p.result || p.result.target <= 0) return null;
        const target = actorIn(s, p.targetId); const spell = sortDuJet(s, p);
        if (!target || !spell) return null;
        const { difficulty, extraMod, sources } = jetNaturelDIncantation(s, p, actor, target, spell, catalogueDu(s));
        const cible = castTestTarget(actor, spell, difficulty, extraMod, catalogueDu(s), sources);
        return cible && { roll: p.result.roll, cible, critable: !castInfoIsPrayer(spell) };
      },
      write: (s, p, actor, _g, tr) => (actor ? jetDIncantationReecrit(s, p, actor, tr) : null),
      // Voie RÉSILIENCE : le point acheté fait PARTIR le sort (DR ≥ NI, LDB 17 l.75).
      resilience: (s, p, actor, _g, tr) => (actor ? jetDIncantationReecrit(s, p, actor, tr, true) : null),
      // LDB 40 l.13 ; LDB 46 l.22-24 ; ADE II 04 l.465
      teste: (s, p) => {
        const spell = sortDuJet(s, p);
        const info = spell && castInfo(spell);
        return info && !info.sansTest ? { skill: info.skill } : undefined;
      },
      composeSonDR: true,
      contexte: (s, p, actor) => { const spell = sortDuJet(s, p); return actor && spell ? testDuLancement(actor, spell, catalogueDu(s)) : {}; },
      jetRelance: 'incantation',
    },
    resolve: (s, p, actor, _get, forced) => {
      const target = actorIn(s, p.targetId);
      const spell = sortDuJet(s, p); // NI ×2 si lecture au grimoire (LDB 47 l.21)
      if (!actor || !target || !spell) return null;
      // La relance se rejette au contexte du jet naturel ; le dé choisi s'évalue contre sa cible, jet posé ou non.
      const { difficulty, extraMod, sources, sea, env, missile } = jetNaturelDIncantation(s, p, actor, target, spell, catalogueDu(s));
      if (forced) {
        // — Résilience « Je ne faillirai pas ! » (LDB 17 l.68) —
        const ni = castInfo(spell).requireNI ? garanti(castingNumberOf(spell, env, p.rituel?.niMods, actor, catalogueDu(s)), spell.id, 'NI du Sort incanté') - reserveAuDr(actor, spell, catalogueDu(s)) : 0;
        const cible = p.result && p.result.target <= 0 ? null : castTestTarget(actor, spell, difficulty, extraMod, catalogueDu(s), sources);
        if (!cible) return null; // Compétence d'incantation non maîtrisée : rien à forcer
        const tgt = clampTarget(cible).target;
        // Dé PAR DÉFAUT = LE MEILLEUR (LDB 17 l.68 « vous choisissez le résultat »), jamais le dé raté
        // courant — plancher conservé : le sort PART (DR ≥ NI).
        const cDie = bestForcedRoll(tgt);
        const dr = withCastTestDRMods(actor, 'incantation', evaluateTest(cDie, cible), { spell, sea, env }, catalogueDu(s)).sl;
        // Le jet posé (s'il existe) reste la base du re-dérivé — malepierre déjà consommée comprise. Sans jet posé, la
        // Malepierre se compte sur le DR du dé choisi, comme au jet. LDB 46 l.173
        const choisi = forcedTR({ porteur: actor.id, ...testDuLancement(actor, spell, catalogueDu(s)) }, cDie, cible, { impose: dr }, undefined, undefined, catalogueDu(s));
        const malepierreConsumed = p.result || estUneRune(spell) ? undefined : malepierreDR(Math.max(0, choisi.sl), malepierreReserveOf(actor, catalogueDu(s)));
        const force = malepierreConsumed ? bumpSL(choisi, malepierreConsumed) : choisi;
        // `Math.max(0, …)` : le DR du MEILLEUR dé suffit — un +1 fantôme au-dessus du maximum
        // nourrirait la Surincantation (LDB 47) sans rien dans la source pour le justifier.
        return castRelance(s, p, rederiveCastSL(actor, target, spell, lancerRepose(force, p.result?.base, p.result ? p.result.malepierreConsumed : malepierreConsumed), missile, Math.max(0, ni - force.sl), sea, env, catalogueDu(s), p.rituel?.niMods));
      }
      // — Jet NORMAL (relance Chance/Pacte) : re-jet complet. LDB 17 l.23 —
      const res = missile
        ? resolveMagicMissile(actor, target, spell, battleRng(), extraMod, sea, undefined, env, catalogueDu(s), sources)
        : resolveCasting(actor, spell, battleRng(), difficulty, extraMod, sea, undefined, env, p.rituel?.niMods, catalogueDu(s), sources);
      return castRelance(s, p, res);
    },
    // Issue CANONIQUE = d100 propre réussi (LDB 12 l.25-28) — relance/Pacte alignés sur le jet propre.
    outcome: (p) => cleanRollOutcome(p.result),
    // Inversion (LDB 12 l.42) : le Test de lancement du sort, qu'un jeton peut seul viser (Lustria 88 l.27).
    reverse: {
      skillOf: (s, p) => {
        const spell = sortDuJet(s, p);
        return spell ? { skill: castInfo(spell).skill, sort: spell.id } : null;
      },
      // Des DR que le jet compte, sa cible inversée ne garde que ceux des effets du porteur : `jetDIncantationReecrit` y
      // remet les modificateurs propres au Test.
      current: ({ result }) => (result && result.target > 0 ? { roll: result.roll, ...cibleMesuree({ ...result, drComptes: result.drDeSequelle }) } : null),
      evaluate: (s, p, actor, _g, tr) => {
        const patch = jetDIncantationReecrit(s, p, actor, tr);
        return patch?.result ? { patch: () => patch, issue: { roll: patch.result.roll, sl: patch.result.sl, success: tr.success } } : null;
      },
    },
    bonus: {
      // Chance « +1 DR » : peut franchir le NI, cumulable.
      derive: (s, p, actor) => {
        return incantationAvecDR(s, p, actor, 1);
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
      const jet: JetDeTest = { porteur: actor.id, teste: pco.test, enDefense: true, ...contexteDuJet(pco) };
      const oppVal = testValue(actor, { ...pco.test, ...contexteDuJet(pco), adversaire: porteurParId(s, garanti(s.pendingCast, part.id, 'sort auquel la cible s’oppose').casterId) }, undefined, catalogueDu(s));
      // LDB 09 l.17 ; LDB 12 l.160.
      const oppBase = skillBaseValue(actor, sujetEmploye(actor, pco.test, catalogueDu(s)), catalogueDu(s));
      if (forced?.decidee) {
        // L'issue décidée d'office tranche l'opposition : la cible résiste, ou non. LDB 10 l.1016-1020 ; CRB 021 l.514
        const oppose = deciderLeTest(jet, cibleDuTest(oppVal), forced.decidee, oppBase);
        return { result: { oppose, resisted: oppose.success, margin: Math.max(0, castT.sl - oppose.sl) } };
      }
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : la cible force sa réussite → résiste (l'emporte).
        const cur = part.result;
        const roll = cur ? cur.oppose.roll : 1; // 01 = jet propre garanti (LDB 17 l.68)
        const oppose = forcedTR(jet, roll, cibleDuTest(oppVal), { plancher: Math.max(cur?.oppose.sl ?? 1, castT.sl + 1, 1) }, oppBase);
        return { result: { oppose, resisted: true, margin: Math.max(0, castT.sl - oppose.sl) } };
      }
      const oppose = { ...rollTest(jet, oppVal, 'intermediaire', battleRng()), base: oppBase };
      const o = resolveOpposed(castT, oppose);
      return { result: { oppose, resisted: o.winner !== 'attaquant', margin: Math.max(0, castT.sl - oppose.sl) } };
    },
    // Issue CANONIQUE : la cible RÉSISTE au sort (`resisted`) ; sinon le lanceur l'emporte → SA Chance (héros défenseur).
    outcome: (part) => sealOutcome(!!part.result?.resisted, part.result?.oppose.sl ?? 0, part.result?.oppose.roll ?? 0, part.result?.oppose.target ?? 0, undefined, part.result?.oppose.echecImpose),
    // Le tag `menace` 'Magie' est posé par `openCastOpposition`.
    caps: { forcer: true, deciderLIssue: true },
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
      contexte: (_s, _part, _a, p) => contexteDuJet(p),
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
    // DPG 21 l.145
    reverse: {
      skillOf: (s) => { const pco = s.pendingCastOpposition; return pco && { ...pco.test, ...contexteDuJet(pco) }; },
      current: (part) => (part.result ? { roll: part.result.oppose.roll, ...cibleMesuree(part.result.oppose) } : null),
      evaluate: (s, part, _actor, _get, tr) => {
        const pcCast = s.pendingCast?.result;
        if (!pcCast || !part.result) return null;
        const castT = castTestOf(pcCast, catalogueDu(s));
        const oppose = { ...part.result.oppose, ...tr };
        const resisted = resolveOpposed(castT, oppose).winner !== 'attaquant';
        return { patch: () => ({ result: { oppose, resisted, margin: Math.max(0, castT.sl - oppose.sl) } }), issue: { roll: tr.roll, ...issueAgregee(tr.sl, resisted) } };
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
    // Un Round clos a joué l'issue de ses jets à sa propre clôture. LDB 12 l.174
    issueDejaJouee: (r, p) => !rangeesDuRoundCourant(p).includes(r),
    clotures: { annuler: 'toujours' },
    onCancel: arreterLeTestEtendu,
    rolled: (r) => !!r.result,
    actor: (s, r, p) => (p ? porteurParId(s, porteurDeLaRangee(p, r)) : undefined),
    resolve: (_s, r, _actor, _get, forced, p) => {
      if (!p) return null;
      const jet: JetDeTest = { porteur: porteurDeLaRangee(p, r), teste: testeDuTestEtendu(p), ...contexteDuJet(p) };
      const cible = cibleDeLaRangee(p, r);
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : Round garanti réussi (dé MEILLEUR → DR max), LDB 17 l.68.
        const die = bestForcedRoll(clampTarget(cible).target);
        return { result: jetPose(forcedTR(jet, die, cible, { plancher: 1 })) };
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
    // LDB 10 l.635 sur Recherche ; jetons).
    reverse: {
      skillOf: (_s, _r, _a, _g, p) => ({ skill: p.skill, characteristic: p.characteristic }),
      current: (r) => r.result ?? null,
      evaluate: (_s, _r, _a, _g, tr) => ({ patch: () => ({ result: jetPose(tr) }), issue: tr }),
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
    issueDejaJouee: () => true,
    clotures: { valider: 'toujours', annuler: 'toujours' },
    cloture: fermetureDeLEtape,
    annulation: (p) => { const e = p.participants[p.cursor]; return !e?.annulable ? 'nonOffert' : e.result ? 'jetLance' : null; },
    onCancel: (get, set) => annulerLEtapeCourante(get, set),
    multi: { slots: (p) => p.participants, idOf: (st) => st.id, replace: (p, parts) => ({ ...p, participants: parts }), refusDuSlot: refusDuJetDEtape, sansRangee: toutResoudre },
    rolled: (st) => !!st.result,
    actor: (s, st) => (st.actorId ? porteurParId(s, st.actorId) : undefined),
    // ACCESSEUR DE DÉ de l'étape (une étape sans jet — `target` nul — n'en a pas). En Test OPPOSÉ,
    // l'issue reste celle de l'opposition contre le jet FIGÉ de l'attaquant. Aucun `base` ici : le
    // Niveau de Compétence du défenseur est imposé au SEUL point d'opposition (`opposedCascadeRoll`,
    // depuis `st.base`) — l'accesseur n'en est pas une seconde source (LDB 12 l.160).
    die: {
      read: (st) => (st.target != null && estJete(st.result) ? { roll: st.result.roll, cible: cibleDe(st), critable: false } : null),
      // Le dé fixé jette aussi la seconde lecture d'un Test combiné, sur le même dé. LDB 12 l.206
      write: (_s, st, _a, _g, tr) => {
        if (st.target == null) return null;
        return { result: drDuJetDeCascade(st, st.evaluation === 'seuil' ? tr : avecLaSeconde(jetDeLEtape(st), st, tr, jeterLeDe), stepOpposedFreeze(st)) };
      },
      // Le dé choisi par la Résilience réussit les deux lectures d'un Test combiné. LDB 17 l.68 ; LDB 12 l.206
      resilience: (_s, st, _a, _g, tr) => {
        if (st.target == null) return null;
        const t = st.evaluation === 'seuil' ? tr : avecLaSeconde(jetDeLEtape(st), st, tr, evaluerLeDeChoisi);
        return t.secondeLecture?.success === false ? null : { result: drDuJetDeCascade(st, t, stepOpposedFreeze(st)) };
      },
      // Dé CHOISI au titre de la Résilience sur une étape OPPOSÉE : le DR est planché À EMPORTER
      // (LDB 17 l.68 « S'il s'agit d'un Test opposé, vous l'emportez avec au moins DR +1 ») — sans ce
      // plancher, la ré-opposition ci-dessus rendrait la réussite ACHETÉE au dé, donc au hasard.
      floorSL: (st) => plancherDeCascade(st, stepOpposedFreeze(st), st.requireSL),
      teste: (_s, st) => st.teste,
    },
    resolve: (_s, st, _actor, _get, forced) => {
      if (st.target == null) return null; // étape sans jet → rien à lancer
      // Un dé lu en seuil n'est pas un Test : aucune issue à décider.
      if (forced?.decidee) return st.evaluation === 'seuil' ? null : { result: deciderLEtape(jetDeLEtape(st), st, forced.decidee) };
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
        if (st.evaluation === 'seuil') return { result: { roll: 1, target: st.target, ...issueAgregee(0, true) } };
        // Test combiné : le dé réussit les deux lectures, au plus bas des deux cibles. LDB 12 l.206
        const die = bestForcedRoll(Math.min(st.target, st.second?.target ?? st.target));
        // Une étape à DR exigé rend au moins `requireSL` DR. LDB 17 l.68 ; LDB 12 l.92-94
        return { result: drDuJetDeCascade(st, jeterLEtape(jetDeLEtape(st), st, die, { plancher: plancherDeCascade(st, stepOpposedFreeze(st), st.requireSL) })) };
      }
      if (st.evaluation === 'seuil') return { result: roulerDeEtape(st, battleRng()) };
      const jet = jetDeLEtape(st);
      const t = jeterLEtape(jet, st, jeterLeD100(jet, cibleDe(st), battleRng()));
      // Test OPPOSÉ : l'issue success/sl du défenseur vient de `resolveOpposed(jetDéfenseur, aT figé)`
      // (l'attaquant garde son jet — calque `recover`/`disengage`), PAS de `roll ≤ target`. Le défenseur
      // RÉSISTE si l'attaquant ne l'emporte PAS (défenseur OU égalité). Simple sinon (réussite ≤ cible).
      return { result: drDuJetDeCascade(st, t, stepOpposedFreeze(st)) };
    },
    // Étape OPPOSÉE : l'issue est le jet propre, la perte de l'opposition est `perdu` (`RollInfluenceView`). LDB 12 l.13, l.160 ; LDB 17 l.68
    outcome: (st) => (stepOpposedFreeze(st) ? cleanRollOutcome(st.result) : testOutcome(issueEntiere(st))),
    perdu: (st) => estJete(st.result) && (!st.result.success || !!st.result.statuQuo),
    jetEnFace: (s, st) => {
      const porteur = st.meta?.opposed?.test && st.meta.opposed.attackerId;
      if (!porteur) return null;
      return {
        porteur, fermeture: null,
        rejeter: () => {
          const neuf = rejeterLeJetFige(s, st);
          return neuf && { meta: neuf.meta, ...(estJete(st.result) ? { result: neuf.relire(st.result, st.target!, st.base) } : {}) };
        },
      };
    },
    // Inversion (LDB 12 l.42) sur une étape-Test : la Compétence et le contexte de l'étape. Un dé lu en
    // seuil n'est pas un Test.
    reverse: {
      skillOf: (_s, st) => (st.evaluation === 'seuil' ? null : requeteDEtape(st, st)),
      current: (st) => (st.target != null && !st.jet && estJete(st.result) ? st.result : null),
      evaluate: (_s, st, _a, _g, tr) => {
        if (st.target == null || !estJete(st.result)) return null;
        const result = drDuJetDeCascade(st, hydrateTR({ ...avecLaSecondeInversee(tr, st.result), base: st.base }), stepOpposedFreeze(st));
        return { patch: () => ({ result }), issue: { roll: result.roll, sl: result.sl, success: result.success } };
      },
    },
    // Résilience GLOBALE + issue décidée sur les étapes que vise un usage de séance ; `picker` (dé choisi) UNIQUEMENT sur une Peur de COMBAT (Test ÉTENDU, le DR
    // gagné dépend du dé, LDB 21 l.27) — pas sur une étape BINAIRE (Terreur/cible/Test de scène/nuit/opposé).
    caps: {
      forcer: true,
      deciderLIssue: true,
    },
    bonus: {
      derive: (_s, st, actor) => {
        if (!estJete(st.result) || !actor) return null;
        const opp = stepOpposedFreeze(st);
        // Chance « +1 DR » (LDB 17 l.24) sur un Test OPPOSÉ : on RE-OPPOSE le jet défenseur amélioré (+1 DR)
        // à l'attaquant FIGÉ (1ʳᵉ position) — le +1 peut FAIRE BASCULER l'issue (calque `disengage.bonus.derive`).
        // `bonusSL` (Piège-lame, LDB 62 l.280) s'AJOUTE en plus au DR du défenseur dans l'opposition (pas au
        // `sl` reporté, qui reste le DR propre +1).
        const jet = bumpSL(st.result);
        return { result: opp ? opposedCascadeRoll(hydrateTR({ ...jet, base: st.base }), opp, st.target!, st.base) : jet };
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
      read: (r) => { const plage = plageNaturelle(r.spec); return { ...deDuJet({ roll: r.value, target: plage.max }), max: plage.max, tirage: { des: { n: r.spec.n, sides: r.spec.sides }, plage } }; },
      write: (_s, _r, _a, _g, tr) => ({ value: tr.roll }),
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
    outcome: (r) => sealOutcome(true, 0, r.value, plageNaturelle(r.spec).max),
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
        return de ? { ...deDuJet({ roll: de.roll ?? 0, target: de.tirage.plage.max }), tirage: de.tirage } : null;
      },
      write: (s, st, _a, get, tr) => poserLeDeDEtape(s, get, st, tr.roll),
      teste: () => undefined, // un tirage, pas un Test
    },
    resolve: (s, st, _a, get) => tirerLeDeDEtape(s, get, st),
    caps: { forcer: true },
    outcome: (st, s) => {
      const de = deDEtape(st, catalogueDu(s));
      return sealOutcome(true, 0, de?.roll ?? 0, de?.tirage.plage.max ?? 0);
    },
  }),

  /**
   * Enfoncer une porte À PLUSIEURS (EDO 11 l.89-95) — flux multi PARALLÈLE (même fabrique que le
   * Contre-sort, métier = DÉGÂTS sur objet). Test : `valeurDEnfoncement` ; bilan du Round :
   * `bilanDuRound`, lu par `jetValider('enfoncerLaPorte')`.
   */
  enfoncerLaPorte: () => makeRollFlow<PendingForceDoor, ForceDoorParticipant>({
    key: 'pendingForceDoor',
    clotures: { valider: 'toujours', annuler: 'toujours' },
    die: {
      ...roll3Die<ForceDoorParticipant, PendingForceDoor>((s, r, actor) => actor && testDEnfoncement(actor, armeDEnfoncement(actor, r, catalogueDu(s)), catalogueDu(s))),
      write: (s, r, actor, _get, tr) => (actor && s.pendingForceDoor ? coupDEnfoncement(s, r, actor, s.pendingForceDoor, tr) : {}),
    },
    multi: { slots: (p) => p.participants, idOf: (r) => r.id, replace: (p, parts) => ({ ...p, participants: parts }) },
    rolled: (r) => !!r.result,
    actor: (s, r) => porteurParId(s, r.id),
    resolve: (s, r, actor, _get, forced, p) => {
      if (!actor || !p) return null;
      const cat = catalogueDu(s);
      const arme = armeDEnfoncement(actor, r, cat);
      const value = valeurDEnfoncement(actor, arme, cat);
      const jet: JetDeTest = { porteur: actor.id, teste: testDEnfoncement(actor, arme, cat) };
      if (forced) {
        // Résilience « Je ne faillirai pas ! » : DR maximal (dé MEILLEUR) → dégâts max (LDB 17 l.68).
        const cible = cibleDuTest(value);
        const die = bestForcedRoll(value);
        const f = forcedTR(jet, die, cible, { plancher: 1 }, undefined, undefined, cat);
        return coupDEnfoncement(s, r, actor, p, f);
      }
      return coupDEnfoncement(s, r, actor, p, rollTest(jet, value, 'intermediaire', battleRng()));
    },
    outcome: (r) => cleanRollOutcome(r.result), // d100 propre réussi (LDB 12 l.25-28)
    caps: { forcer: true },
    bonus: {
      // Chance « +1 DR » : +1 au DR → +1 dégât (avant réduction par le BE).
      derive: (s, r, actor, p) => {
        if (!r.result || !p) return null;
        const t = bumpSL(r.result);
        return { result: { ...t, damage: degatsDEnfoncement(actor, armeDEnfoncement(actor, r, catalogueDu(s)), t.sl, p.doorBE, p.doorB) } };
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
    // Esquive (lignes d'Esquive de `defenseEnv`, sans attaquant), ou Représentation (Acrobaties), et la source du partant
    // en Surnombre. LDB 15 l.49 ; CRB 035 l.49
    rollActor: (s: Jeu & Partial<CatalogueDeLaPartie>, actor) => {
      const cat = catalogueDu(s);
      const enSurnombre = ligneDeRegle('desengagement', 'en-surnombre', undefined, cat);
      if (enSurnombre && !('sens' in enSurnombre)) throw new Error('Règle « desengagement » : la rangée « en-surnombre » en vigueur n’est pas une source de Désavantage.');
      const sources = enSurnombre && s.battle && surnombreSubi(s.battle.combatants, actor, cat) ? [enSurnombre] : [];
      if (!s.pendingDisengage?.parAcrobaties) {
        const { parade, esquive } = defenseEnv(s, actor, undefined, undefined);
        return rollMeleeDefender(actor, 'esquive', battleRng(), { parade, esquive: [...esquive, ...sources] }, undefined, undefined, undefined, cat);
      }
      const sujet = { skill: ACROBATIES };
      return { ...rollTest({ porteur: actor.id, teste: sujet }, testValue(actor, sujet, undefined, cat), 'intermediaire', battleRng(), 0, undefined, cat, sources), base: skillBaseValue(actor, sujet, cat) };
    },
    teste: (actor, s) => designeGaranti(testeDuDesengagement(actor, !!s.pendingDisengage?.parAcrobaties, catalogueDu(s)), actor.id),
    actorTR: (p) => p.def, putActorTR: (tr) => ({ def: tr }),
    foeTR: (p) => p.atk, // jet du foe FIGÉ (LDB 15 l.43-68)
    putFoeTR: (tr) => ({ atk: tr }), foeId: (p) => p.foeId,
    foeTeste: (foe, s) => attackTestOf(foe, foe.weapons[0], 'melee', { cat: catalogueDu(s) }),
    // « Esquiver » : au menu seulement, option fermée par `refusDEsquiveDeDesengagement`.
    ouvrirLeJet: (s, p) => (s.battle && p.phase === 'choix' && !p.refusEsquive ? { phase: 'esquive' } : null),
    // L'Esquive fermée, restent le sacrifice et la Fuite, que règle `jetRegler`. LDB 15 l.47, l.49, l.61
    sansJet: (p) => p.phase === 'choix' && p.refusEsquive !== undefined,
    cloture: (p) => (p.phase === 'choix' ? 'jetNonLance' : null),
    // LDB 15 l.49, l.63
    refusDAnnuler: (s, p) => (p.phase !== 'choix' ? refusDeRenoncer(s, p.moverId) : null),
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
    issueDejaJouee: (slot) => slot.kind === 'backstab',
    multi: {
      slots: (p) => p.fuir?.participants ?? [],
      idOf: (slot) => slot.id,
      replace: (p, slots) => ({ ...p, fuir: { participants: prunedFleeSlots(slots) } }),
    },
    malus: (s, slot, actor) => (actor && slot.kind === 'touche' ? malusDeLaLigne(ligneDuTestNomme(actor, slot.test, catalogueDu(s)), catalogueDu(s)) : undefined),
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
      read: (slot, _a, _p, s) => (slot.kind === 'backstab'
        ? (slot.result?.attackerDetail
          ? deDuJet(hydrateAttackTR(slot.result.attackerDetail, catalogueDu(s ?? {})), true)
          : null)
        : slot.jet ? deDuJet(slot.jet) : null),
      floorSL: (slot) => 1 - (slot.kind === 'backstab' ? sommeDesModificateursDR(slot.result?.attackerDetail?.modsDR) : 0),
      teste: (s, slot, actor) => (slot.kind === 'touche' ? designeGaranti(slot.test, slot.test.label) : actor && attackTestOf(actor, backstabWeapon(actor, catalogueDu(s)), 'melee', { cat: catalogueDu(s) })),
      write: (s, slot, actor, get, tr, p) => {
        if (slot.kind === 'touche') return { jet: jetPose(tr) };
        const t = p ? actorIn(s, p.moverId) : undefined;
        return actor && t ? { result: rederivePassiveAttack(actor, t, backstabWeapon(actor, get().catalogue), tr, 'melee',
          { fige: slot.result?.critLocation, catalogue: get().catalogue }, undefined, false, frozenDifficulty(slot.result?.attackerDetail), slot.result?.dmgProxy) } : null;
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
        const atk2 = forcedTR({ porteur: actor.id, teste: attackTestOf(actor, weapon, 'melee', { cat: catalogueDu(s) }) }, bDie, cibleDe({ ...hydrateAttackTR(ad, get().catalogue), drDAvantage: undefined }), { plancher: 1 }, ad.nue);
        return { result: rederivePassiveAttack(actor, target, weapon, atk2, 'melee',
          { fige: slot.result?.critLocation, catalogue: get().catalogue }, undefined, false, frozenDifficulty(ad), slot.result?.dmgProxy) };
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
        if (slot.kind === 'touche') return { jet: bumpSL(slot.jet!) };
        const target = p ? actorIn(s, p.moverId) : undefined;
        if (!target) return null;
        const atk2 = bumpSL(hydrateAttackTR(slot.result!.attackerDetail!, catalogueDu(s)), 1, getTestPolicy(catalogueDu(s)));
        return { result: rederivePassiveAttack(actor, target, backstabWeapon(actor, catalogueDu(s)), atk2, 'melee',
          { fige: slot.result!.critLocation, catalogue: catalogueDu(s) }, undefined, false, frozenDifficulty(slot.result!.attackerDetail), slot.result!.dmgProxy) };
      },
    },
  }),

  /** Manœuvre navale = TEST D'ÉQUIPAGE (MDG 14) : chaque rôle tenu lance SON Test (multi-jets). PJ = interactif
   *  (Chance/+1 DR/Pacte/Résilience sur SON jet) ; marin PNJ = témoin (auto-roulé à l'ouverture). La SOMME des DR
   *  (essentiel ×2) + Moral nourrit la Progression — calculée à la confirmation (`jetValider('manoeuvreDuNavire')`). Forced
   *  (Résilience) = DR max du contributeur. Patron `forceDoor`. */
  manoeuvreDuNavire: () => makeRollFlow<PendingShipManeuver, ShipManeuverParticipant>({ ...crewRoleFlowSpec('pendingShipManeuver'), sansJet: (_p, s) => manoeuvreSansTest(s) }),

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
      read: (r: BatchParticipant) => (estJete(r.result) ? { roll: r.result.roll, cible: cibleDe(r), critable: false } : null),
      // Comme l'étape MONO : le dé fixé jette la seconde lecture d'un Test combiné ; celui de la Résilience les réussit
      // toutes deux. LDB 12 l.206 ; LDB 17 l.68
      write: (s: Jeu, r: BatchParticipant, _a: Combatant | undefined, _g: Get, tr: TestResult) =>
        ({ result: drDuJetDeCascade(r, avecLaSeconde(jetDeLaRangee(r), r, tr, jeterLeDe), currentStepFreeze(s)) }),
      resilience: (s: Jeu, r: BatchParticipant, _a: Combatant | undefined, _g: Get, tr: TestResult) => {
        const t = avecLaSeconde(jetDeLaRangee(r), r, tr, evaluerLeDeChoisi);
        return t.secondeLecture?.success === false ? null : { result: drDuJetDeCascade(r, t, currentStepFreeze(s)) };
      },
      // Même plancher que l'étape MONO : sur une bande OPPOSÉE, le dé choisi par la Résilience EMPORTE
      // l'opposition (LDB 17 l.68), il ne la retente pas.
      floorSL: (r: BatchParticipant, _a: Combatant | undefined, p: PendingCascade) => plancherDeCascade(r, stepOpposedFreeze(p.participants[p.cursor])),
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
    // Un seul jet figé fait face à toutes les rangées : rejeté, il les relit toutes. LDB 13 l.67
    jetEnFace: (s, _r, p) => {
      const st = p.participants[p.cursor];
      const porteur = st?.meta?.opposed?.test && st.meta.opposed.attackerId;
      if (!porteur) return null;
      return {
        porteur, fermeture: st.relanceImposee ? 'dejaRelance' : null,
        rejeterPourTous: (payeur) => {
          const neuf = rejeterLeJetFige(s, st);
          const relues = neuf && st.participants!.map((r) => (estJete(r.result) ? { ...r, result: neuf.relire(r.result, r.target, r.base) } : r));
          return relues && { participants: p.participants.map((x) => (x === st ? { ...st, meta: neuf.meta, participants: relues, relanceImposee: payeur } : x)) };
        },
      };
    },
    // Une bande met en jeu les mêmes règles qu'une étape seule, et chaque rangée les joue POUR ELLE :
    // Résilience (`forced`) et issue décidée (`deciderLIssue`, LDB 10 l.1016-1020).
    caps: {
      forcer: true,
      // La menace et le contexte de la rangée, posés à la construction par le producteur de la bande comme sur l'étape
      // mono, ouvrent le verbe.
      deciderLIssue: true,
    },
    // Le jet se lit sur la RANGÉE (cible bakée) : une rangée de monde (`WORLD_STEP_OWNER`, sans fiche) se lance
    // comme les autres, et `actor` absent ferme seul les influences (`fermetures`). #4243
    resolve: (s, r, _actor, _get, forced) => {
      if (refusSansJet(r) != null) return null; // ligne non tentable : ni jet, ni Résilience, ni issue décidée (LDB 09 l.30 ; #2588 Q1)
      if (forced?.decidee) return { result: deciderLEtape(jetDeLaRangee(r), r, forced.decidee) };
      // Résilience : le défenseur d'une opposition RÉSISTE (binaire, `forceBatchParticipant` rend
      // `success:true`) — l'attaquant figé ne l'emporte plus, comme sur l'étape MONO.
      const opposed = currentStepFreeze(s);
      return { result: forced ? forceBatchParticipant(r, plancherDeCascade(r, opposed)) : rollBatchParticipant(r, battleRng(), opposed) };
    },
    // Rangée d'une étape OPPOSÉE : comme l'étape mono. LDB 12 l.13, l.160 ; LDB 17 l.68
    outcome: (r, s) => (currentStepFreeze(s) ? cleanRollOutcome(r.result) : testOutcome(issueEntiere(r))),
    perdu: (r) => estJete(r.result) && (!r.result.success || !!r.result.statuQuo),
    // Inversion (LDB 12 l.42) PAR RANGÉE : la Compétence de la rangée, le contexte de la bande. Rangée
    // immunisée (Détermination) ou témoin : rien à inverser.
    reverse: {
      skillOf: (s, r) => {
        const st = s.pendingCascade?.participants[s.pendingCascade.cursor];
        return !st || st.evaluation === 'seuil' ? null : requeteDEtape(st, r);
      },
      current: (r) => (!r.immune && estJete(r.result) ? r.result : null),
      evaluate: (s, r, _a, _g, tr) => {
        if (!estJete(r.result)) return null;
        const result = drDuJetDeCascade(r, hydrateTR({ ...avecLaSecondeInversee(tr, r.result), base: r.base }), currentStepFreeze(s));
        return { patch: () => ({ result } as Partial<BatchParticipant>), issue: { roll: result.roll, sl: result.sl, success: result.success } };
      },
    },
    // Chance « +1 DR » (LDB 17 l.24) : sur une rangée OPPOSÉE, on RE-OPPOSE le jet amélioré au jet figé
    // (le +1 peut faire BASCULER l'issue) — sinon simple report du DR.
    bonus: {
      derive: (s, r, actor) => {
        if (!estJete(r.result) || !actor) return null;
        const opp = currentStepFreeze(s);
        const jet = bumpSL(r.result);
        return { result: opp ? opposedCascadeRoll(hydrateTR({ ...jet, base: r.base }), opp, r.target, r.base) : jet };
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

  /** Activité (LDB 23 interlude / EDOC voyage / MDG mer) : Test de Compétence dont l'issue est appliquée par
   *  `jetValider('activite')` — un jet vs une cible. Le cycle Chance/Pacte/Résilience vit ICI ; l'application vit dans
   *  `jetValider('activite')`. */
  activite: () => makeRollFlow<PendingActivity>({
    issueDejaJouee: () => true,
    die: {
      read: (p) => (p.roll == null ? null : deDuJet({ roll: p.roll, ...cibleMesuree(p.ligne) })), // `lireDeDActivite` recompte ses DR
      write: (s, p, _a, _g, tr) => lireDeDActivite(s, p, tr),
      floorSL: (p) => 1 - drCompte(p, p.dr ?? 0),
      teste: (_s, p) => p.teste,
    },
    key: 'pendingActivity',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.heroId),
    // Vrai Test joueur → Résilience GLOBALE (LDB 17 l.68, `caps.forced` + verbe `forcerLaReussite`) ; Chance
    // « +1 DR ». Le dé se CHOISIT (LDB 17 l.68) via l'accesseur déclaré plus haut — `critable` reste faux : un Test
    // d'Activité n'a AUCUN Coup Critique (concept de COMBAT seul).
    caps: { forcer: true },
    resolve: (s, p, _actor, _get, forced) => {
      // Cible EFFECTIVE : celle de la ligne montée à l'ouverture (`p.ligne`, `rollLine`, `preJetDActivite`), que la
      // fenêtre rend.
      const effTarget = p.ligne.target;
      const cible = cibleDe(p.ligne);
      const jet: JetDeTest = { porteur: p.heroId, teste: p.teste, ...contexteDuJet(p) };
      if (forced) {
        if (p.success) return null; // rien à forcer si DÉJÀ réussie
        // Résilience « vous choisissez le résultat » (LDB 17 l.68) : LE MEILLEUR dé (`bestForcedRoll`) → DR MAXIMUM.
        const die = bestForcedRoll(effTarget);
        return lireDeDActivite(s, p, forcedTR(jet, die, cible, { plancher: 1 - drCompte(p, p.dr ?? 0) }));
      }
      // d100 vs la cible EFFECTIVE (mod inclus) — renseigne `p.target` sans jamais l'écraser par une cible SANS mod.
      return lireDeDActivite(s, p, jeterLeTest(jet, cible, battleRng(), undefined, undefined, catalogueDu(s)));
    },
    outcome: (p) => testOutcome(p),
    bonus: {
      // Chance « +1 DR » (LDB 17 l.24) : `success` n'est jamais réécrit ici (il reste dérivé du d100, LDB 12 l.11).
      derive: (_s, p) => {
        const b = bumpSL({ ...cibleMesuree(p), roll: p.roll ?? 0, sl: p.sl, success: p.success }, 1);
        return { sl: b.sl, ...(b.drComptes !== p.drComptes ? { drComptes: b.drComptes } : {}) };
      },
    },
    // Inversion (LDB 12 l.42) : la Compétence du Test (Studieux LDB 11 l.55 et Lecture rapide LDB 10 l.635
    // sur Recherche, Sociable LDB 11 l.25 sur Ragot). Une Activité se joue « Entre deux aventures » (LDB 23 l.5) :
    // aucun jeton « pour votre prochaine aventure » n'y vaut (LDB 23 l.209/218).
    reverse: {
      skillOf: (_s, p) => ({ skill: 'skill' in p.teste ? p.teste.skill : undefined, horsAventure: true as const }),
      // Sans les DR de la période, que `lireDeDActivite` recompte.
      current: (p, _p, s) => (p.roll != null ? bumpSL({ ...cibleMesuree({ ...p, target: p.target ?? 0 }), roll: p.roll, sl: p.sl ?? 0, success: p.success }, -drCompte(p, p.dr ?? 0), getTestPolicy(catalogueDu(s))) : null),
      evaluate: (s, p, _a, _g, tr) => {
        const patch = lireDeDActivite(s, p, tr);
        return { patch: () => patch, issue: patch };
      },
    },
    touch: touchActors,
  }),

  /** Test de compétence interactif (Effet de scène `test`). `requireSL` = seuil de DR exigé. */
  test: () => makeRollFlow<PendingTest>({
    key: 'pendingTest',
    issueDejaJouee: () => true,
    annulation: (p) => (p.cancellable ? null : 'nonOffert'),
    die: deDuTest,
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.actorId),
    touch: touchActors,
    caps: { forcer: true, deciderLIssue: true },
    resolve: (_s, p, actor, _get, forced) => {
      const jet = garanti(jetDuTestDeScene(p), p.actorId, 'sujet du Test de scène');
      if (forced?.decidee) return { ...patchDeLIssue(deciderLeTest(jet, cibleDe(p), forced.decidee)), sousLeDR: undefined, modsDR: undefined };
      if (forced) {
        if (p.success) return null; // rien à forcer si déjà réussi
        // RAW LDB 17 l.68 « vous choisissez le résultat » : sans enjeu de double sur un Test de
        // compétence, le choix rationnel = LE MEILLEUR dé (`bestForcedRoll`, policy-aware) → DR MAXIMUM
        // (les talents à bonus de DR s'ajoutent comme sur un jet naturel, le seuil `requireSL` reste garanti).
        const die = bestForcedRoll(p.target);
        return issueForceeDuTest(p, forcedTR(jet, die, cibleDe(p), { plancher: plancherDuTest(p) }));
      }
      return deDuTest.write(_s, p, actor, _get, jeterLeTest(jet, cibleDe(p), battleRng()));
    },
    outcome: (p) => rollOutcome(p), // d100 propre réussi (LDB 12 l.11)
    bonus: {
      derive: (s, p, actor) => {
        if (p.roll == null || !actor) return null;
        const pose = { ...p, roll: p.roll };
        const jet = hydrateTR({ ...pose, success: verdictNaturel(pose) });
        return issueApresLOutil(s, p, actor, bumpSL(jet, 1 - sommeDesDRComptes(p, p.modsDR)), catalogueDu(s));
      },
    },
    // Inversion de Test (LDB 23 l.209/218 « vous POUVEZ inverser » ; LDB 10 — Talents Sociable/
    // Studieux/Lecture rapide/Pharmacologie/Chat de gouttière/Noctambule/Pansement de fortune, MÊME
    // formule « vous pouvez ») : CHOIX du joueur (#558), offert par la rangée d'influence — jamais
    // automatique. `applyReverse` (engine/reverseToken.ts) tente le Talent (gratuit, illimité) PUIS le
    // jeton d'Activité (consommé) ; le dé renversé s'évalue comme le jet naturel (`issueDuDeDuTest`).
    reverse: {
      skillOf: (_s, p) => ({ ...p.sujet, ...contexteDuJet(p) }),
      current: (p) => (p.roll != null ? { roll: p.roll, ...cibleMesuree(p) } : null),
      evaluate: (s, p, actor, _get, tr) => {
        const issue = issueDuDeDuTest(s, p, actor, tr);
        return { patch: () => issue, issue };
      },
    },
  }),

  /** Exposition à une Influence corruptrice (LDB 19 l.23-75) ou seuil « Corrompu » (LDB 19 l.70) : le
   *  Test est celui du pending (`p.test`, posé par son producteur) ;
   *  le gain de Points dépend du niveau ET du DR (cf. corruptionGain) — la Chance « +1 DR » peut donc
   *  réduire le gain d'une exposition modérée/majeure. */
  corruption: () => makeRollFlow<PendingCorruption>({
    key: 'pendingCorruption',
    malus: (s, p, actor) => actor && malusDeLaLigne(ligneDuTestNomme(actor, p.test, catalogueDu(s)), catalogueDu(s)),
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.heroId),
    // Issue décidée (LDB 10, `caps.deciderLIssue`) : exposition → menace 'Corruption' ; seuil (échec =
    // mutation) → menace 'Mutation'. Résilience (LDB 17 l.68, `caps.forced`) : ce Test en est un comme
    // un autre. Test SIMPLE → aucun plancher opposé ; l'accesseur de dé vient de la lentille.
    caps: { forcer: true, deciderLIssue: true },
    resolve: (_s, p, actor, get) => {
      if (!actor) return null;
      const ligne = ligneDuTestNomme(actor, p.test, get().catalogue);
      return jetPose(jetDeLaLigne(jetDuTestNomme(actor, p.test, p.menace), ligne)) as Partial<PendingCorruption>;
    },
    outcome: (p) => rollOutcome(p),
    // Chance « +1 DR » (`bumpSL`, success intact), Résilience (LDB 17 l.68 — dé par défaut ET dé choisi,
    // l'accesseur étant dérivé d'`actorTR`/`applyRoll`) et issue décidée (LDB 10 l.1016-1020) GLOBALES via la lentille :
    // cible = valeur du Test.
    lens: {
      actorTR: (p) => p.roll != null ? hydrateTR({ roll: p.roll, ...cibleMesuree({ ...p, target: p.target ?? 0 }), success: p.success ?? ISSUE_AVANT_LE_JET.success, sl: p.sl ?? ISSUE_AVANT_LE_JET.sl }) : null,
      applyRoll: (_s, _slot, _actor, _get, tr) => patchDeLIssue(tr),
      dieTarget: (p, actor, s) => cibleDe(ligneDuTestNomme(actor, p.test, catalogueDu(s ?? {}))),
      teste: (_s, p) => designeGaranti(p.test, p.test.label),
    },
    // DPG 34 l.337
    reverse: {
      skillOf: (_s, p) => ({ skill: p.test.skill, ...contexteDuJet(p) }),
      current: ({ roll, target, ...p }) => (roll == null ? null : { roll, ...cibleMesuree({ ...p, target: target ?? 0 }) }),
      evaluate: (_s, _p, _actor, _get, tr) => ({ patch: () => jetPose(tr) as Partial<PendingCorruption>, issue: tr }),
    },
  }),

  /** Soin de Guérison (LDB 09) — combat ⇄ hors combat (`porteurParId`). La Chirurgie (Test étendu
   *  multi-passes) a son propre flux `chirurgie` ci-dessous (une passe = une modale influençable). */
  soins: () => makeRollFlow<PendingHeal>({
    key: 'pendingHeal',
    // CRB 042 l.57 ; LDB 67 l.13
    sansJet: (p, s) => soinSansTest(p.test, catalogueDu(s), p.roll, p.mode) || soinAEngager(p) || soinSansAcces(s, p) || roundSansTest(s, p),
    cloture: (p, s) => (soinAEngager(p) || soinSansAcces(s, p) ? 'nonOffert' : null),
    // Hors combat, le premier jet, quel que soit le geste qui le pose, part de l'infirmerie (`lancerLActeDeSoin` : refus
    // de l'acte, tarif du PNJ, opération armée) ; son brouillon se change d'acte (`soins.mode`) et ne s'annule pas.
    premierJet: (get, set, p) => !!get().battle || lancerLActeDeSoin(get, set, p),
    annulation: (_p, s) => (s.battle ? null : 'acteAChanger'),
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.healerId),
    caps: { forcer: true },
    resolve: (_s, p) => jetDuSoin(p),
    outcome: (p) => rollOutcome(p),
    // Résilience GLOBALE via la lentille plate ; le garde du forceSuccess (déjà réussi OU brouillon d'une opération, que le lancer arme :
    // rien à forcer) vit dans `dieTarget` (→ null), pas dans `actorTR` (qui sert aussi le `ajouterUnDR`).
    lens: flatRollLens((p) => (p.success || estOperation(p.mode)) ? null : cibleDe(p), (p) => testeDuSoin(p.test)),
    die: deDuSoin<PendingHeal>((p) => p.test, (p) => !p.success && !estOperation(p.mode)),
    // Inversion (LDB 23 l.209/218 ; LDB 10 l.899) : le Test déclaré, sous le contexte `bandages` quand une Guérison
    // engage des Bandages ; le dé renversé s'évalue comme `resolve`.
    reverse: {
      skillOf: (_s, p) => (p.test === 'guerison' ? { skill: { id: HEAL_SKILL }, ...(p.fourniture && p.mode !== 'remede' ? { contexte: 'bandages' as const } : {}) } : IDS_DU_TEST_DE_SOIN[p.test]),
      current: (p) => (p.roll != null ? { roll: p.roll, ...cibleMesuree(p) } : null),
      evaluate: (_s, _p, _actor, _get, tr) => ({ patch: () => patchDeLIssue(tr), issue: tr }),
    },
  }),

  /** CRB 038 l.27+88 ; LDB 10 l.184. Le verdict est appliqué dans medicFlow. */
  chirurgie: () => makeRollFlow<PendingSurgery>({
    key: 'pendingSurgery',
    rolled: (p) => p.roll != null,
    actor: (s, p) => porteurParId(s, p.healerId),
    caps: { forcer: true },
    resolve: (_s, p) => jetDeSoin(p.healerId, cibleDe(p.ligne), p.test ?? 'guerison'),
    outcome: (p) => rollOutcome(p),
    // Résilience GLOBALE via la lentille plate ; le garde du forceSuccess (déjà réussi → rien à forcer)
    // vit dans `dieTarget` (→ null), pas dans `actorTR` (qui sert aussi le `ajouterUnDR`).
    lens: flatRollLens((p) => p.success ? null : cibleDe(p), (p) => testeDuSoin(p.test ?? 'guerison')),
    die: deDuSoin<PendingSurgery>((p) => p.test ?? 'guerison', (p) => !p.success),
  }),
} satisfies Record<FlowKey, () => RollFlowHandlers>);

/** Les rangées INTERACTIVES d'une opposition au Sort encore sans jet : la clôture les attend (`jetValider('opposition')`). */
export const oppositionsEnAttente = (p: PendingCastOpposition): OppositionParticipant[] =>
  p.participants.filter((part) => part.interactive && !part.result);

/** Ce qui refuse le réglage venu d'une frontière (JSON d'un hôte, intention d'un siège) : un réglage que son flux ne
 *  déclare pas (`REGLAGES_DU_JET`), une rangée absente d'un réglage de rangée, ou posée sur un réglage de fenêtre, le
 *  réglage du monde au siège qui ne le tient pas (`refusDeDecisionDeGroupe`) ; `null` : il se joue. */
function refusDuReglage(s: Jeu, flux: unknown, reglage: unknown, pid: unknown): RaisonDuRefus | null {
  const declaration = declarationDuReglage(flux, reglage);
  if (!declaration) return { motif: 'reglageAbsent' };
  if (typeof pid === 'string' ? declaration.portee !== 'rangee' : declaration.portee === 'rangee') return { motif: 'gesteHorsDeSaRangee' };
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
 *  (`refusDuReglage`) ou que sa phase ferme (`fermetureDuReglage`), sinon joue son corps
 *  (`corps`). */
export function creerReglageDuJet(get: Get, set: Set, corps: CorpsDesReglages): VerbeDeReglage {
  return {
    jetRegler: (...[flux, reglage, valeur, pid]) => {
      const refus = refusDuReglage(get(), flux, reglage, pid);
      if (refus) { refuserGeste(get, set, refus); return; }
      const fermeture = fermetureDuReglage(get, flux, reglage, pid);
      if (fermeture) { refuserGeste(get, set, { motif: 'jetFerme', fermeture }); return; }
      const corpsDuFlux = corps[flux] as unknown as Readonly<Record<string, (v: unknown, rangee?: string) => void>>;
      corpsDuFlux[reglage](valeur, pid);
    },
  };
}

/** L'étape de bande courante de la séquence, `null` hors d'elle. */
export function bandeCourante(s: Jeu) {
  const etape = s.pendingCascade?.participants[s.pendingCascade.cursor];
  return etape?.participants && stepInteraction(etape) === 'batch' ? etape : null;
}

/** Ce que l'immunité de `porteur` écarte de son jet de Psychologie ouvert : le malus du Test de scène, que
 *  `openSkillTest` a porté à sa valeur et à sa cible ; sa rangée de la bande, réglée sans dé
 *  (le DR 0 ne sert qu'à faire avancer la bande). `null` : aucun jet à frapper. */
export function jetImmunise(s: Jeu, porteur: Combatant): { patch: Partial<Pick<Jeu, 'pendingTest' | 'pendingCascade'>> } | null {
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
    return { patch: { pendingTest: { ...test, skillValue: value, ...immunite }, ...(fige ? { pendingCascade: fige } : {}) } };
  }
  const pc = s.pendingCascade;
  const bande = bandeCourante(s);
  if (!pc || !bande || !(bande.psychologieDeCombat || bande.psychologieDeRencontre) || !bande.participants?.some((p) => p.id === porteur.id && !p.result)) return null;
  const participants = bande.participants.map((p) => (p.id === porteur.id ? { ...p, immune: true, result: { roll: p.target, target: p.target, ...issueAgregee(0, true) } } : p));
  return { patch: { pendingCascade: { ...pc, participants: pc.participants.map((st, i) => (i === pc.cursor ? { ...st, participants } : st)) } } };
}
