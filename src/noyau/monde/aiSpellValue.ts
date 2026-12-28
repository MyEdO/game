/**
 * Évaluateur générique de l'IA — PUR et déterministe : le coup d'arme, le Sort, la manœuvre et tout effet à la même
 * échelle, la Blessure-équivalent pour le camp de qui agit (l'unité d'`ai.ts`).
 *
 * La valeur d'un effet n'est PAS lue dans une catégorie : ses `GameOp` se mesurent sur qui les subit (`MESURE_DES_OPS`),
 * celles que sa fiche montre jouées ENSEMBLE sur un clone (`bienfaitDesOps`), pesées à la chance de chaque issue, × fiabilité
 * d'incantation (`landProb`, fourni par l'appelant) × opposition (Sorts de Contact/résistés, LDB 46 l.103-105).
 *
 * ZÉRO `battleRng()`/`rollTest`/entropie : le planning doit rester déterministe (coop/tests
 * reproductibles). Les magnitudes de dés sont des MOYENNES (`formulaExpectation`), jamais tirées.
 */
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import {
  Combatant,
  Weapon,
  sommeDesModificateursDR,
  type HitLocation,
  type EffectSource,
  type LigneDeSource,
  type Difficulty,
  DIFFICULTE_PAR_DEFAUT,
} from '../../engine/types';
import { bonus, effectiveChar, forceDuPorteur } from '../../engine/characteristics';
import { armourPhysiqueAt, bypassedAP, type ArmourBypass } from '../../engine/armourBypass';
import {
  attackTestOf,
  circonstancesDe,
  combatValue,
  attackModifiers,
  combineMods,
  elanDuTestDeCombat,
  psychDRAdjust,
  woundsFromHit,
  type AttackModOpts,
  partDeTailleDuCoup,
  combatBaseValue,
  defaultParryWeapon,
  defenseBaseValue,
  defenseTargetMods,
  defenseValue,
  ESQUIVE,
  esquiveSeule,
  isHelplessTarget,
} from '../../engine/combat';
import { avantagesGardes, couvreLeDesengagement, talentDamageBonus, transmetLElanAuRang } from '../../engine/combatFeatures/dispatch';
import { metHorsDeCombat } from '../../engine/etatsHorsDeCombat';
import { findWhirlpool } from '../../engine/seaPerils';
import { hullNavalTraits } from '../../engine/navalTraits';
import { armeSousLaConsequence, effectiveWeapon, effectiveWeaponDamage, supplementDeLaFrappe } from '../../engine/weaponDamage';
import {
  castInfo,
  castLandProbability,
  degatsDuProjectile,
  focalisationTestee,
  missileDamage,
  sortDesVoisins,
  sortDuProjectile,
  toucheParLIncantation,
} from '../../engine/magic';
import { garanti } from '../../lib/garanti';
import { maxBy } from '../../engine/pick';
import { overcastSourceOf } from '../../engine/overcast';
import { modulationDeLaFiche } from '../../engine/apportsDeLaFiche';
import { formulaExpectation, type Formula, type PerSL } from '../../engine/ops/formules';
import { opSansObjet } from '../../engine/ops/sansObjet';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import { demandesDeDes } from '../../engine/faitsDOp';
import {
  applyOps,
} from '../../engine/ops';
import { requiredTerrains, vientDeMagie } from '../../engine/ops/passifs';
import {
  caracDuCombattant,
  quantiteParDR,
  slBonus,
  valeurAuDR,
  type DrsDuCtx,
  valeurAuxDes,
  valeurSansTirage,
} from '../../engine/formule';
import {
  totalDuDe,
  type DiceSpec,
} from '../../engine/dice';
import {
  avecDR,
  avecSource,
  issueModulee,
  resolveOpposed,
  probabiliteDeReussite,
  cibleDuJetDeCombat,
  type Cible,
  type ModulationDuJet,
  cibleDuTest,
  bumpSL,
  contexteDuJet,
  evaluateTest,
  type TestResult,
} from '../../engine/tests';
import { issueDeMarge } from '../../engine/issueDeTest';
import { getTestPolicy } from '../../engine/testPolicy';
import { groupMatch, groupesDe } from '../../engine/groups';
import { testDuContact } from '../../engine/sortDeContact';
import {
  EMPTY_FLOW,
  evalCondition,
  flowHasFreeAttack,
  flowPorteUneOp,
  reecrireFlow,
  reecrireLesOps,
  spellOps,
  type Flow,
  type NoeudDeRepartition,
  spellEffectOps,
  issuesDuFlow,
  lierLesTirages,
  optionDOffice,
  repartitionHorsDuLancer,
  passagesDuFlow,
  walkFlow,
  type BrancheOuverte,
  type NoeudABranches,
  spellOpsVisees,
  type ConditionCtx,
  type FlowTest,
  type TriggeredEffect,
} from '../../engine/flowCore';
import { dieuDuLancement } from '../../engine/grimoire';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import {
  estOpDuCombattant,
  GENERIC_DUMMY,
  opIsBeneficial,
  opIsDamage,
  opIsHostileControl,
  spellIsOffensive,
  type NomDOpDuCombattant,
} from '../../engine/polariteDesOps';
import {
  combatConditionCtx,
  optionsAdmises,
  reponseDeLaCible,
  projectileFrappe,
} from '../combat/flowEval';
import type { faitsDuLieu } from '../faitsDuLieu';
import { propulsionEnJeu, ventSurLaCoque } from '../shipCrew';
import { shipManeuverParams } from '../shipManeuver';
import { designeGaranti } from '../ligneDeJet';
import { detruireLObjetVise, objetViseDOffice, type ObjetVise } from '../../engine/items/usure';
import { gabaritDObjet } from '../../engine/items/gabarit';
import { profilDArmeDuGabarit } from '../../engine/items/lots';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { detruitSonObjet, objetsDuSort } from '../../engine/objetsDuSort';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { contexteDeQuiSOppose, jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { chanceInterdite, contexteDesEtats, rawCombatTestBase, skillBaseValue, testValue, type SujetContextualise } from '../../engine/skills';
import { determinationDe, reserveALIA, valeurDeLaReserve } from '../../engine/talentEffects';
import { elanDe, poserLElan } from '../../engine/elan';
import { deSaReserve, type CoutDuChoix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { prixSurLElan } from '../../engine/creatureAttacks';
import { adversairesEngages } from '../combat/surnombre';
import { adversairesADesigner, moveEnv } from './combatGeometry';
import { SANS_VOILE } from './lineOfSight';
import { poserLesSols, type Scene, type SceneDeLaPartie } from './scene';
import { solPose, type PartDeZone } from './zones';
import { climbTraverseFor, distancesDeMarcheVers, placesAPortee, tileKey, type Pt } from './path';
import { meleeReachTiles } from '../../engine/engagement';
import { echelleDe } from '../../geometry/grid';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { joueLObjetVise } from '../../engine/faitsDOp';
import { mutationKindFor, mutationTableIdFor } from '../../engine/corruption';
import { mutationById, mutationSubTableFor, mutationTableDie, mutationTableRows, natureDeMutationDe } from '../../data/schemas/catalogue/mutations';
import { bordDe, vehiculeDeBord } from './shipPostes';
import {
  combatTestPenalty,
  cibleDuTesteur,
  isOutOfAction,
  canTakeAction,
  conditionGating,
  isActionLocked,
  raisonVerrouEtat,
  stacks,
  syncDerivedConditions,
  drContreLeSortQuiVise,
} from '../../engine/conditions';
import { dissipateSpell, dissiperLesPrieres, sortsQueDissipe } from '../../engine/dispel';
import { estNavire, voieEnVigueur } from '../../engine/coque';
import { navalTestTypeDR } from '../../engine/navalTraits';
import { sansEsquive } from '../../engine/jambes';
import { apercoit } from '../../engine/perception';
import { sourceDuCoup } from '../../engine/typesDeDegats';
import { incomingDamageNullified, traitsContre } from '../../engine/mitigation';
import { PSY } from '../../engine/psych/registry';
import {
  CALME,
  effectivePsychTraits,
  fearSourceFor,
  isFrenzied,
  isFrenzyCapable,
  isPsychImmune,
  sansPeurVs,
  sourceCombattant,
  vise,
} from '../../engine/psychology';
import { attackDRAdjust, craftTestDRAdjust, parryDRAdjust, qualityDamageStep, vsDefenseDRAdjust, weaponPassiveOps } from '../../engine/qualities/dispatch';
import { immunityTypes, traitSeesInDark, wardSaves } from '../../engine/traits/dispatch';
import { applyActiveEffect } from '../../engine/effetsActifs';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { toucheeDOffice } from '../../engine/structures';
import { sourceSuspended } from '../../engine/suspension';
import { RefIrresoluble, spawnEnemy } from './spawn';
import { sourceSansDe } from '../rollSeam';
import { effectSourcesOf, vuesDesAlliesAuContact, type TriggerSource } from '../triggeredEffects';
import {
  auraPosee,
  effetsDuRound,
  foisParRound,
  manqueDe,
  MESURE_DES_OPS,
  nullifieUnType,
  partDesFaces,
  POIDS_DE_LINCANTATION,
  PART_DUNE_GARDE,
  POIDS_DU_MOUVEMENT,
  POIDS_DUN_CRITIQUE,
  testDePsy,
  testsDuCombat,
  type TestAJauger,
  tireAuRound,
  VALEUR_DUN_TEST,
  voirDansLeNoir,
  type MesureDOp,
  type Mesurage,
  type PriseSurLeTour,
} from './mesureDesOps';
import { aurasDeLActeur } from './auras';
import { chefDeGuerreDe, COMMANDEMENT } from './commandTeam';
import { effectiveMovement, mouvementDeVol } from '../../engine/encumbrance';
import { METRES_PAR_POINT } from '../../engine/movement';
import { mesureDesFiches, surFichesFigees } from '../../engine/fichesFigees';
import { passiveMods } from '../../engine/trauma';

type SpellData = EntreeDuDataset<'spells'>;
type FlowDeSort = Flow<unknown>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
const AVG_DR = 1;
/** Le dé moyen des unités du jet de toucher. LDB 62 l.244, l.266 */
const UNITES_MOYENNES = 4.5;
/** DR MÉDIAN supposé pour l'échelle « +N DR » d'une op de sort scorée hors jet (PerSL), quel que soit le Test qu'elle lit. */
const MED_DR = 2;
/** Les DR que reçoit `applyOps`, celui de l'auteur compris (`OpsCtx.jetDeLAuteur`). */
type DrsDesOps = Pick<OpsCtx, 'issue' | 'drDIncantation' | 'drDOption' | 'jetDeLAuteur'>;
/** Les DR médians d'une réussite, sous la politique de Test de `cat`. */
export const drsMedians = memoParIdentite((cat: Catalogue) => {
  const policy = getTestPolicy(cat);
  const jet = evaluateTest(50 - 10 * MED_DR, cibleDuTest(50, undefined, 0, policy), undefined, policy, cat);
  return { issue: issueDeMarge(MED_DR), drDIncantation: MED_DR, drDOption: MED_DR, jetDeLAuteur: { ...bumpSL(jet, MED_DR - jet.sl, policy), teste: { characteristic: 'capacite-de-combat' } } } satisfies DrsDesOps;
});
/** Aversion au TIR AMI d'une ZdE : blesser/incapaciter un allié pèse FOIS-CECI un gain ennemi équivalent
 *  (>1 → l'IA ne nuke jamais son camp pour un gain marginal). Ressenti, latitude IA. */
export const FRIENDLY_FIRE_AVERSION = 2;

/** Garde NaN : une grandeur dérivée du moteur peut être NaN si les Caractéristiques d'un combattant de
 *  test sont absentes (`{} as never`). On retombe alors sur `fallback` (neutre) → scoring déterministe. */
export const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);

/** Les options d'une frappe attendue : celles de l'attaque, l'attaque gratuite ou supplémentaire, et les sources que sa
 *  monture donne au porteur (`sourcesDeMonture`) ; `nue` : sans le mal des effets à la touche. */
export type OptionsDeLaFrappe = AttackModOpts & { gratuite?: true; nue?: true; monture?: readonly LigneDeSource[] };

/** La cible du Test d'attaque attendu, sources d'Avantage comprises, et ce que la fiche de l'attaquant y apporte
 *  (`modulationDeLaFiche`, `null` si elle l'impose raté) ; `null` sur une valeur indéfinie. */
function attaqueAttendue(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue): { cible: Cible; modulation: ModulationDuJet | null; dOffice: boolean } | null {
  const val = uneFoisParFiche(attacker, ['valeur', opts.kind, weapon], cat, () => combatValue(attacker, opts.kind, weapon, cat));
  const m = attackModifiers(attacker, target, weapon, opts, cat);
  const targetVal = finite(val + combineMods(m.mods, cat), NaN);
  if (!Number.isFinite(targetVal)) return null;
  const cible = m.sources.reduce(avecSource, cibleDuJetDeCombat(targetVal, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR)));
  return { cible, modulation: modulationDeLaFiche(attacker, { teste: attackTestOf(attacker, weapon, opts.kind, { cat }) }, cible, cat, { monture: opts.monture }), dOffice: opts.kind === 'melee' && toucheeDOffice(target, opts.emplacement, cat) };
}

const chancesDeToucher = ({ cible, modulation, dOffice }: NonNullable<ReturnType<typeof attaqueAttendue>>, cat: Catalogue): number =>
  (dOffice ? 1 : modulation ? probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulation) : 0);

/**
 * Probabilité de TOUCHER (0..1) d'une attaque, dérivée de la valeur cible RAW (base + modificateurs
 * plafonnés par `combineMods`, comme la résolution) : la réussite du Test à cette cible (`probabiliteDeReussite`), ce que
 * la fiche de l'attaquant y apporte compris (`modulationDeLaFiche`), 0 si elle l'impose raté ; 1 contre une cible
 * `toucheeDOffice`.
 * PUR, sans dé.
 */
export function hitProbability(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  return attaque ? chancesDeToucher(attaque, cat) : NaN;
}

/**
 * Espérance de Blessures d'une attaque d'arme `attacker → target` (PUR, sans dé) : probabilité de
 * toucher, au Test opposé en mêlée (`chanceEnMelee`), × (Blessures d'un coup MOYEN et mal de ses effets à la touche), au DR moyen ajusté de la psychologie de l'attaquant envers la cible
 * (`psychDRAdjust`, comme le DR du Test d'attaque). Les Blessures réelles passent par `woundsFromHit` (BE + PA à
 * la localisation « corps », qualités d'arme) — MÊME résolveur que le combat, Dégâts en plus des Talents compris.
 * La part de Taille est celle de la touche (`partDeTailleDuCoup`), `gratuite` à l'attaque gratuite ou supplémentaire.
 * LDB 21 l.27, l.41 ; LDB 85 l.361 ; CRB 021 l.9, l.71, l.632, l.676 ; CRB 115 l.218-226
 */
export function expectedDamage(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue = catalogueDuProcessus()): number {
  return coupAttendu(attacker, target, weapon, opts, cat, !!opts.nue);
}

/** `expectedDamage` ; `nu` : sans le mal des effets à la touche ; mesuré une fois tant que les deux fiches sont figées. */
const coupAttendu = (attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue, nu: boolean): number =>
  mesureDesFiches(attacker, target, ['coup', weapon, opts, nu], cat, () => mesurerLeCoup(attacker, target, weapon, opts, cat, nu));

function mesurerLeCoup(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue, nu: boolean): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  if (!attaque) return NaN;
  const chance = (opts.kind === 'melee' ? chanceEnMelee(attacker, target, weapon, attaque, cat) : chancesDeToucher(attaque, cat)) * chanceDePasserLesSauvegardes(attacker, target, weapon, cat);
  const blessures = blessuresDUneTouche(attacker, target, weapon, attaque.modulation?.solde ?? 0, cat, opts.gratuite, opts.kind === 'melee' ? 0 : attaque.cible.dr);
  return chance * (blessures + (nu || !chance ? 0 : malALaTouche(attacker, target, weapon, blessures, opts, cat)));
}

/** La chance que les sauvegardes des Traits de `target` laissent passer une touche de `weapon`, aucune si sa fiche l'annule
 *  (`incomingDamageNullified`). LDB 85 l.98, l.134, l.278 ; CRB 115 l.88 */
function chanceDePasserLesSauvegardes(attacker: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue): number {
  const source = { ...sourceDuCoup(weapon, attacker, cat), magique: vientDeMagie(target, { weapon, caster: attacker }, cat) };
  return incomingDamageNullified(target, source, cat) ? 0
    : wardSaves([...(target.traits ?? []), ...traitsContre(target, source, cat)], cat, source.magique).reduce((n, seuil) => n * Math.max(0, Math.min(1, (seuil - 1) / 10)), 1);
}

/** Une issue d'un jet, et la part des dés qui la donnent. */
type PartDuDe = { issue: TestResult; part: number };
const memoDesIssues = memoParIdentite((_cat: Catalogue) => new Map<string, readonly PartDuDe[]>());

/** Les issues distinctes, DR et verdict, d'un jet contre `cible` modulé par `modulation`, et leur part des cent dés ; de deux
 *  jets, le meilleur. CRB 024 l.50-54 ; VDM 07 l.422 */
function issuesDuDe(cible: Cible, modulation: ModulationDuJet, cat: Catalogue): readonly PartDuDe[] {
  const memo = memoDesIssues(cat);
  const cle = JSON.stringify([cible, modulation]);
  const connues = memo.get(cle);
  if (connues) return connues;
  const policy = getTestPolicy(cat);
  const rang = (t: TestResult): number => t.sl + (t.success ? 0.5 : 0);
  const jets = Array.from({ length: 100 }, (_, i) => issueModulee(i + 1, cible, modulation, undefined, policy, cat)).sort((a, b) => rang(a) - rang(b));
  const parts = new Map<number, PartDuDe>();
  for (const [i, issue] of jets.entries()) {
    const part = modulation.deuxJets ? (2 * i + 1) / 10000 : 0.01;
    parts.set(rang(issue), { issue, part: part + (parts.get(rang(issue))?.part ?? 0) });
  }
  const issues = [...parts.values()];
  memo.set(cle, issues);
  return issues;
}

/** Les `issues` d'un jet fait avec `arme`, ses Tests ratés au DR que ses Qualités leur donnent. LDB 60 l.58 */
function issuesDeLArme(issues: readonly PartDuDe[], arme: Weapon | undefined, cat: Catalogue): readonly PartDuDe[] {
  const dr = craftTestDRAdjust(arme, false, cat);
  return dr ? issues.map(({ issue, part }) => ({ issue: issue.success ? issue : bumpSL(issue, dr, getTestPolicy(cat)), part })) : issues;
}

/** Les défenses de `cible` contre l'arme de mêlée `weapon` : la Parade et l'Esquive qui lui restent, à leur cible modifiée.
 *  CRB 021 l.9 ; CRB 021 l.63 */
function defensesAttendues(cible: Combatant, weapon: Weapon, cat: Catalogue): { base: number; issues: readonly PartDuDe[] }[] {
  return (['parade', 'esquive'] as const).filter((mode) => !(mode === 'parade' ? esquiveSeule(cible, cat) : sansEsquive(cible))).flatMap((mode) => {
    const parante = mode === 'parade' ? defaultParryWeapon(cible, cat) : undefined;
    const m = defenseTargetMods(cible, mode, undefined, parante, weapon, cat);
    const [seule, base] = uneFoisParFiche(cible, ['defense', mode], cat, () => [defenseValue(cible, mode, parante, undefined, cat), defenseBaseValue(cible, mode, parante, undefined, cat)]);
    const valeur = seule + combineMods(m.mods, cat);
    if (!Number.isFinite(valeur)) return [];
    const duTest = (mode === 'parade' ? cibleDuJetDeCombat : cibleDuTest)(valeur, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR));
    const visee = avecDR(m.sources.reduce(avecSource, duTest), vsDefenseDRAdjust(weapon, cat) + (mode === 'parade' ? parryDRAdjust(parante, weapon, cat) : 0));
    const modulation = modulationDeLaFiche(cible, { teste: mode === 'parade' ? attackTestOf(cible, parante, 'melee', { enOpposition: true, cat }) : { skill: ESQUIVE }, enDefense: true }, visee, cat);
    return modulation ? [{ base, issues: issuesDeLArme(issuesDuDe(visee, modulation, cat), parante, cat) }] : [];
  });
}

/** La chance qu'un coup de mêlée passe la meilleure des défenses de sa cible au Test opposé ; acquise contre qui ne se défend
 *  pas. LDB 12 l.160 ; LDB 13 l.161-167 ; CRB 036 l.183 */
function chanceEnMelee(attacker: Combatant, target: Combatant, weapon: Weapon, attaque: NonNullable<ReturnType<typeof attaqueAttendue>>, cat: Catalogue): number {
  if (!attaque.modulation) return 0;
  if (isHelplessTarget(target, cat)) return 1;
  const policy = getTestPolicy(cat);
  const base = uneFoisParFiche(attacker, ['base', weapon], cat, () => combatBaseValue(attacker, 'melee', weapon, { cat }));
  const coups = issuesDeLArme(issuesDuDe(avecDR(attaque.cible, psychDRAdjust(attacker, target, cat) + attackDRAdjust(weapon, false, cat)), attaque.modulation, cat), weapon, cat);
  const contre = (defense: ReturnType<typeof defensesAttendues>[number]): number => coups.reduce((n, coup) => n + coup.part * defense.issues.reduce((k, d) =>
    k + (resolveOpposed({ ...coup.issue, base }, { ...d.issue, base: defense.base }, policy).attackerWins ? d.part : 0), 0), 0);
  const chances = uneFoisParFiche(target, ['defenses', weapon], cat, () => defensesAttendues(target, weapon, cat)).map(contre);
  return chances.length ? Math.min(...chances) : chancesDeToucher(attaque, cat);
}

/** Le mal attendu des effets à la touche de l'arme et de la fiche de `attacker` sur `target` qui perd `blessures`, mesurés au coup
 *  nu : aucun effet à la touche n'en appelle un autre. Une attaque gratuite accordée se joue à part. */
function malALaTouche(attacker: Combatant, target: Combatant, weapon: Weapon, blessures: number, opts: OptionsDeLaFrappe, cat: Catalogue): number {
  const effets = effectSourcesOf(attacker, ('resolveTrapping' in opts ? opts.resolveTrapping : undefined) ?? ((id) => entreeDe('trappings', id, cat)), weapon, cat).flatMap((s) => s.effects)
    .filter((e) => e.trigger === 'onHit' && (e.attackType ?? weapon.type) === weapon.type && !flowHasFreeAttack(e.flow));
  if (!effets.length) return 0;
  const recues = Math.max(0, Math.round(finite(blessures, 0)));
  const ctx: OpEvalCtx = { refEnemy: target, horizon: HORIZON_DE_BENEFICE, catalogue: cat, coupNu: true, touche: { woundsDealt: recues, blessuresRecues: recues, location: 'corps', issue: issueDeMarge(AVG_DR) } };
  return effets.reduce((n, { on, flow }) => n + (on === 'soi' || on === 'victime' ? bienfaitDuFlow(attacker, flow, on, target, ctx) : 0), 0);
}

/** Les Blessures d'un coup MOYEN qui touche, son jet au solde d'Avantage `solde`, à la part de Taille d'une attaque
 *  `gratuite` ou non, et au DR `drAccorde` que son jet reçoit sans s'opposer ; NaN sans Dégâts lisibles. */
function blessuresDUneTouche(attacker: Combatant, target: Combatant, weapon: Weapon, solde: number, cat: Catalogue, gratuite?: true, drAccorde = 0): number {
  const { bf, passif } = uneFoisParFiche(attacker, ['forceDuPorteur'], cat, () => forceDuPorteur(attacker, cat));
  const dr = AVG_DR + drAccorde + psychDRAdjust(attacker, target, cat) + attackDRAdjust(weapon, true, cat);
  const { dmgDR, bonus: deLArme } = qualityDamageStep(weapon, { effDR: dr, units: UNITES_MOYENNES, charged: !!attacker.chargedThisTurn, coup: { attaquant: attacker, cible: target } }, [], cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + dmgDR + deLArme
    + talentDamageBonus(attacker, weapon, circonstancesDe(attacker, target, solde, weapon), cat), NaN);
  if (!Number.isFinite(totalDamage)) return NaN;
  const taille = partDeTailleDuCoup(attacker, target, weapon, { sb: Number.isFinite(bf) ? bf : 0, size: attacker.size, gratuite }, cat);
  return safeWounds(weapon, target, totalDamage * taille.multiplicateur + taille.ajout, attacker, cat);
}

export function safeWounds(weapon: Weapon, target: Combatant, totalDamage: number, attaquant: Combatant | undefined, cat: Catalogue): number {
  return finite(woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, attaquant, cat, 0, AVG_DR), 0);
}

/**
 * Une cible est NEUTRALISÉE quand elle ne peut plus nuire : hors de combat, ou sous un État qui ne lui laisse que la fuite
 * (`isActionLocked`). À terre ou à 0 Blessure, elle se bat encore. LDB 16 l.35, l.52, l.113 ; LDB 18 l.15 ; CRB 038 l.9 ;
 * CRB 042 l.67, l.109, l.131
 */
export function isNeutralized(h: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return isOutOfAction(h, cat) || isActionLocked(h, cat);
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────
// Évaluateur de sort générique (op-driven)
// ─────────────────────────────────────────────────────────────────────────────────────────────────

/** K ≈ 3 Rounds : horizon de bénéfice d'un buff (borne le bénéfice marginal). */
export const HORIZON_DE_BENEFICE = 3;
/** Contexte de scoring d'UNE op : ennemi de référence (cible des buffs offensifs) + horizon de buff ; `drDOption` : les DR
 *  alloués à l'échelle du Sort, `MED_DR` sans lui ; `formeChoisie` : la forme retenue (`formesAuChoix`) ; `arrivee` : ce que
 *  vaut la meilleure case où une téléportation porte le lanceur ; `sourceSpellId` : le Sort dont l'op est l'effet, que juge `opSansObjet` ; `lieu` : le monde et le lieu
 *  des acteurs, que lisent ses Conditions. */
export interface OpEvalCtx { refEnemy: Combatant | null; horizon: number; catalogue?: Catalogue; drDOption?: number; formeChoisie?: string; arrivee?: number; sourceSpellId?: string; lieu?: Lieu;
  /** Les combattants de la bataille, d'où une manœuvre tire ceux qu'elle fait frapper et ses adversaires Engagés. #7491 */
  combatants?: readonly Combatant[];
  /** La scène du combat, où se mesurent les adversaires qu'une manœuvre désigne. HEPG 30 */
  scene?: Scene | null;
  /** Un frappeur a-t-il encore l'Action que sa frappe lui prend (`sansAction`) ? Tous, sans elle. SWC 05 l.141 */
  aSonAction?: (c: Combatant) => boolean;
  /** L'arme de choc du véhicule de l'auteur contre sa cible (`armeDeChoc`). SWC 05 l.73 */
  choc?: Weapon;
  /** Les effets que joue la venue de ce qu'invoque l'effet mesuré ; `unSeulOrdre` : l'effet ne lui laisse qu'un ordre. */
  auxInvoques?: readonly TriggeredEffect[];
  unSeulOrdre?: true;
  /** L'Indice de la manœuvre qui joue l'op (`{indiceOf}`). */
  indice?: number;
  /** Ne compter que les coups, sans leurs effets à la touche. */
  coupNu?: true;
  /** Ne compter que les ops de Dégâts (`opIsDamage`) ; les choix et les cibles se décident sur tout l'effet. */
  degatsSeuls?: true;
  /** L'objet de la cible que vise le Sort (`objetViseSur`), et les cases de la zone qu'il pose. */
  objet?: string;
  pose?: readonly PartDeZone[];
  /** Le lanceur se tient hors de la zone que ses effets posent. */
  horsDeSaZone?: boolean;
  /** Les ops sont des passifs que leur sujet porte, non des effets qu'il reçoit. */
  passifs?: true;
  /** Les faits de la touche dont l'op est la suite, que lisent ses Conditions. */
  touche?: Pick<OpsCtx, 'woundsDealt' | 'blessuresRecues' | 'location' | 'issue'>;
  /** Combien de fois l'effet se rejoue pendant la mesure ; une sans lui. */
  fois?: number;
  /** Les pions de l'État qui joue l'op (`{stacks:'self'}`). */
  stacks?: number;
  /** Les tables et les effets d'un porteur dont une mesure est en cours : le même ne s'y ajoute pas. */
  enCours?: readonly string[]; }
type Lieu = ReturnType<typeof faitsDuLieu>;
/** Les DR que lisent les échelles sous `ctx`. */
export const drsAttendus = ({ drDOption = MED_DR, catalogue }: Pick<OpEvalCtx, 'drDOption' | 'catalogue'>): DrsDesOps => ({ ...drsMedians(catalogueDu({ catalogue })), drDOption });
/** Un dé à sa moyenne. */
const deMoyen = (d: DiceSpec): number => totalDuDe(d, d.n * (d.sides + 1) / 2);

/** Ce que vaut `f` pour `auteur`, la réserve lue sur `vehicule`, un dé à sa moyenne. EW 18 l.7-9 */
const valeurAuVehicule = (f: Formula, auteur: Combatant, vehicule: Combatant, drs: DrsDuCtx, cat: Catalogue): number =>
  valeurAuxDes(f, { ...caracDuCombattant(auteur, cat), reserve: caracDuCombattant(vehicule, cat).reserve }, deMoyen, cat, undefined, undefined, undefined, undefined, drs);

/** `ctx`, toutes les ops comptées. */
const toutLEffet = <C extends object>(ctx: C): C => ({ ...ctx, degatsSeuls: undefined });
/** Contexte de scoring d'UN sort lancé : ajoute la fiabilité d'incantation `landProb` (fournie). */
export interface SpellEvalCtx extends OpEvalCtx { landProb: number }
/** Qui un Projectile atteint au-delà de sa cible : les autres combattants de sa Zone, la cible du rebond suivant depuis
 *  `de`, hors de celles déjà touchées, et son Souffle. LDB 48 l.252 ; CRB 071 l.207 ; CRB 070 l.467 */
export interface SuitesDeLaTouche {
  voisins?: readonly Combatant[];
  rebond?: (de: Combatant, touchees: readonly string[]) => Combatant | undefined;
  /** Ce que vaut l'attaque de Souffle du sort centrée sur la cible (`valeurDeLaZone`). LDB 47 l.509 ; CRB 070 l.443 */
  souffle?: number;
}
/** Endroit où le sort est lancé : sur soi, sur une unité, ou en ZdE couvrant `covered`. */
export type SpellPlacement =
  | { kind: 'self' }
  | { kind: 'unit'; subject: Combatant } & SuitesDeLaTouche
  | { kind: 'area'; covered: Combatant[] };

/** PA « corps » statiques de la cible (≥0) — calque la mitigation de l'op `wounds` (ops/blessures.ts). */
const bodyPA = (target: Combatant, cat: Catalogue): number => Math.max(0, armourPhysiqueAt(target, 'corps', cat));
/** PA du corps qui restent à la cible sous un coup qui en ignore `bypass`. */
const mitigationDuCorps = (target: Combatant, bypass: ArmourBypass | undefined, cat: Catalogue): number =>
  Math.max(0, bodyPA(target, cat) - bypassedAP(target, 'corps', bypass, bodyPA(target, cat), cat));
/** Dégâts moyens du Projectile magique de `spell` aux Dégâts `degats` : au DR moyen, sans pas de Surincantation. */
export const degatsMoyensDuSort = (caster: Combatant, spell: SpellData, degats: number, cat: Catalogue): number =>
  finite(degatsDuProjectile(caster, degats, AVG_DR, 0, overcastSourceOf(spell), cat), degats);

/** Composante de Projectile magique (flag `missile`, hors `GameOp`) : ses Dégâts au DR moyen, sans pas de Surincantation
 *  (`degatsDuProjectile`), et ceux de son option, mitigés BE/PA selon `ignoreBE`/`bypass` (LDB 46 l.99-101), 1 Blessure au moins dès qu'il frappe,
 *  comme `evaluateMissile` (CRB 036 l.48). 0 si non-missile, ou si l'objet que le sort détruit n'est pas porté. */
function missileComponent(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx): number {
  if (target && spell.cibleObjet && objetViseSur(caster, target, spell, cat)?.lieu !== 'surLui') return 0;
  return frappeDuProjectile(caster, target, spell, cat, drs);
}

/** Ce que le Projectile de `spell` fait à `target` qu'il frappe. */
function frappeDuProjectile(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
  const md = toucheParLIncantation(spell) ? missileDamage(spell, caster, cat, target ?? undefined) : null;
  if (!md || (target && !projectileFrappe(caster, spell, target, undefined, cat))) return 0;
  let dmg = degatsMoyensDuSort(caster, spell, md.damage, cat) + slBonus(drs, spell.damageParDR);
  if (target) dmg -= (md.ignoreBE ? 0 : finite(bonus(effectiveChar(target, 'endurance', cat)), 0)) + mitigationDuCorps(target, md.bypass, cat);
  return Math.max(1, dmg);
}

/** L'objet de `target` que `spell` viserait d'office (`objetViseDOffice`). CRB 071 l.444 */
const objetViseSur = (caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue): ObjetVise | undefined =>
  (spell.cibleObjet ? objetViseDOffice(objetsDuSort(caster, target, spell, drsMedians(cat), cat), frappeDuProjectile(caster, target, spell, cat) >= target.wounds.current) : undefined);

/** Ce que perd `target` à voir détruit l'objet qu'elle tient : l'attaque qu'elle n'a plus, sur l'horizon. LDB 48 l.423 ;
 *  CRB 071 l.444 */
function perteDeLObjetTenu(caster: Combatant, target: Combatant, spell: SpellData, horizon: number, cat: Catalogue): number {
  const vise = detruitSonObjet(spell) ? objetViseSur(caster, target, spell, cat) : undefined;
  if (vise?.lieu !== 'tenu') return 0;
  const sansLui = structuredClone(target);
  detruireLObjetVise(sansLui, vise.uid, cat);
  return horizon * Math.max(0, bestAttackEV(target, caster, cat) - bestAttackEV(sansLui, caster, cat));
}

/** Sortie BRUTE (Blessures, sans escompte de réussite) d'UNE op de DÉGÂTS (`wounds`/`reduceToZero`/
 *  `banish`) sur `target` ; 0 pour toute autre op. Gates de Groupe (`onlyGroups`) honorés ; `indice` : celui de la
 *  manœuvre qui joue l'op (`{indiceOf}`) ; `stacks` : les pions de l'État qui la joue. */
function damageOpOutput(op: GameOp, caster: Combatant, target: Combatant | null, cat: Catalogue, drs: DrsDuCtx, indice: number | undefined = undefined, sort: SpellData | undefined = undefined, stacks: number | undefined = undefined): number {
  if (op.op === 'wounds') {
    if (target && op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    let dmg = finite(formulaExpectation(op.amount, caster, cat, target ?? GENERIC_DUMMY(cat), indice, stacks), 0) + slBonus(drs, op.parDR);
    // LDB 46 l.101
    if (op.projectile) return sort ? frappeDuProjectile(caster, target, sortDuProjectile(sort, op, dmg), cat, drs) : 0;
    // `wounds` d'`applyOps` (`engine/ops/blessures.ts`) IGNORE BE+PA par DÉFAUT — on ne déduit que si explicitement `false`.
    if (target) dmg -= (op.ignoreTB === false ? finite(bonus(effectiveChar(target, 'endurance', cat)), 0) : 0) + (op.ignoreAP === false || op.bypassArmour ? mitigationDuCorps(target, op.bypassArmour, cat) : 0);
    return Math.max(op.min ?? 0, dmg);
  }
  if (op.op === 'reduceToZero') return target ? Math.max(0, target.wounds.current) : 0;
  if (op.op === 'banish') {
    if (!target) return 0;
    if (op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    return Math.max(0, target.wounds.current);
  }
  return 0;
}

/** Les Blessures que `ops` fait perdre à `sujet`, à leur espérance. */
export const blessuresAttendues = (ops: readonly GameOp[], sujet: Combatant, cat: Catalogue): number =>
  ops.reduce((n, op) => n + damageOpOutput(op, sujet, sujet, cat, drsMedians(cat)), 0);

/** Les ops « à la cible » des effets `effets` d'un sort ; s'il tue ou suspend la mort, celles seules que ses Conditions ouvrent contre `cible`. LDB 42 l.94, l.110 ; LDB 48 l.546 ; CRB 067 l.93, l.107 ; CRB 071 l.139 */
function opsSurLaCible(caster: Combatant, cible: Combatant, effets: FlowDeSort | undefined, cat: Catalogue, lieu?: Lieu): GameOp[] {
  const ops = spellOps(effets, 'target');
  if (!effets || !ops.some((o) => o.op === 'kill' || o.op === 'deathWard' || (o.op === 'wounds' && o.projectile))) return ops;
  return spellOps(reecrireFlow(effets, brancheOuverte(combatConditionCtx(cible, { caster, catalogue: cat }, lieu), cat)), 'target');
}

/** Le Flow joué par `auteur` sur `cible`, chaque valeur qu'il tire une fois liée à son espérance. MDG 15 l.245 */
const tiragesAttendus = <F>(flow: F, auteur: Combatant, cible: Combatant | null, cat: Catalogue): F =>
  lierLesTirages(flow, (de) => Math.max(0, Math.round(finite(formulaExpectation(de, auteur, cat, cible ?? GENERIC_DUMMY(cat)), 0))));

/** Le sort de `caster` sur `cible`, ses tirages liés et chaque corps répété de ses effets joué autant de fois que l'attendent les DR
 *  `drs`. #6231 */
function sortDeplie(caster: Combatant, sort: SpellData, cible: Combatant | null, cat: Catalogue, drs: DrsDuCtx): SpellData {
  if (!sort.effects) return sort;
  const spell = { ...sort, effects: tiragesAttendus(sort.effects, caster, cible, cat) };
  if (walkFlow(spell.effects, (n) => (n.kind === 'repeter' ? 'stop' : undefined))) return spell;
  return { ...spell, effects: reecrireFlow(spell.effects, (n) => (n.kind === 'repeter' ? { kind: 'sequence', etapes: passagesDuFlow(n, valeurAuDR(n.fois, caster, drs, cat)) } : n)) };
}

/** La branche qu'ouvre `cc` à un `si`, tout autre nœud tel quel. */
const brancheOuverte = (cc: ConditionCtx, cat: Catalogue) => (f: FlowDeSort): FlowDeSort =>
  f.kind === 'si' ? (evalCondition(f.condition, cc, cat) ? f.alors : f.sinon ?? EMPTY_FLOW) : f;

/** Ce que l'attribut du Dieu Sombre qui sert `spell` (`gods.json › effects`) fait à `cible` qui n'y résiste pas. CRB 074 */
function malDuDieu(caster: Combatant, cible: Combatant, spell: SpellData, ctx: OpEvalCtx, cat: Catalogue): number {
  const riders = entreeDe('gods', dieuDuLancement(caster, spell, cat), cat)?.effects?.filter((e) => e.trigger === 'onHit') ?? [];
  if (!riders.length) return 0;
  const durable = !!spell.duration && spell.duration.kind !== 'instant';
  const cc = { ...combatConditionCtx(cible, { caster, catalogue: cat }, ctx.lieu), sortEnJeu: { durable, protecteur: spell.protection === true } };
  return Math.max(0, -bienfaitDesOps(caster, cible, riders.flatMap(({ flow }: { flow: FlowDeSort }) => spellOpsVisees(reecrireFlow(flow, brancheOuverte(cc, cat)), 'target')), ctx));
}

/**
 * Sortie de DÉGÂTS BRUTE d'un sort (sans escompte de réussite) sur `target` : composante Projectile
 * (flag) + Σ des ops de dégâts à la cible. Réutilisé par `spellActionValue` (ZdE) et la sentinelle
 * « sort invisible ». `target` null = pas de mitigation (estimation prudente).
 */
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
  let total = missileComponent(caster, target, spell, cat, drs);
  const { effects } = sortDeplie(caster, spell, target, cat, drs);
  let projectile = 0; // une seule branche du Flow émet
  for (const op of target ? opsSurLaCible(caster, target, effects, cat) : spellOps(effects, 'target')) {
    const sortie = damageOpOutput(op, caster, target, cat, drs, undefined, spell);
    if (op.op === 'wounds' && op.projectile) projectile = Math.max(projectile, sortie);
    else total += sortie;
  }
  return total + projectile;
}

/**
 * MAL total qu'un sort inflige à UNE cible (Blessures-équivalent) : le Projectile et ses effets sur elle, à la chance de chaque
 * issue. Sert la PÉNALITÉ DE TIR AMI d'une ZdE et la létalité attendue. HORS `on:caster` (effets du lanceur, pas un mal à la
 * cible) et hors escompte de réussite (l'appelant ×landProb).
 */
export function spellTargetHarm(caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), drDOption: number = MED_DR, lieu?: Lieu): number {
  const drs = drsAttendus({ drDOption, catalogue: cat });
  const ctx: OpEvalCtx = { refEnemy: null, horizon: horizonDuSort(spell, caster, HORIZON_DE_BENEFICE, cat), catalogue: cat, drDOption, lieu, sourceSpellId: spell.id };
  const { effects } = sortDecide(caster, sortDeplie(caster, spell, target, cat, drs), [target], ctx);
  const frappe = missileComponent(caster, target, spell, cat, drs);
  const touchee = { ...ctx, ...faitsDeLaFrappe(frappe, target) };
  // Il ne désigne pas les siens à un mal.
  return frappe + Math.max(0, -bienfaitDesEffets(caster, target, issuesDesEffets(caster, target, effects, touchee), touchee, 'cible'))
    + (effectivelyHostile(caster, target) ? valeurDesRepartitions(caster, effects, [target], touchee) : 0);
}

/** Les faits que lisent les Conditions d'un effet après une frappe qui inflige `blessures` à `cible`. */
const faitsDeLaFrappe = (blessures: number, cible: Combatant): Pick<OpEvalCtx, 'touche'> =>
  (blessures > 0 ? { touche: { woundsDealt: Math.min(Math.round(blessures), Math.max(0, cible.wounds.current)), blessuresRecues: Math.round(blessures) } } : {});

/** MAL des ops `ops` de `caster` sur UNE cible (Blessures-équivalent) : ce que lui coûtent, jouées ensemble, celles qui ne la
 *  servent pas ; `lieu` : le monde et le lieu que lisent leurs Conditions ; `indice` : celui de la manœuvre qui les joue
 *  (`{indiceOf}`). */
export const harmOfOps = (caster: Combatant, target: Combatant, ops: readonly GameOp[], cat: Catalogue, lieu: Lieu | undefined, indice?: number): number =>
  malDesOps(caster, target, ops, { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, lieu, indice });

/** `harmOfOps` sous `ctx`. */
const malDesOps = (caster: Combatant, target: Combatant, ops: readonly GameOp[], ctx: OpEvalCtx): number =>
  Math.max(0, -bienfaitDesOps(caster, target, ops.filter((op) => !opIsBeneficial(op, catalogueDu(ctx))), ctx));

/** Mal de la touche de la manœuvre `def` sur `target`, à l'Indice `indice`. Lu par la valeur d'une manœuvre de zone et par la
 *  létalité d'une touche suspendue. */
export const malDeLaManoeuvre = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'effects'>, target: Combatant, indice: number, cat: Catalogue, lieu: Lieu | undefined): number =>
  harmOfOps(attacker, target, (def.effects ?? []).flatMap((e) => spellEffectOps(e.flow)), cat, lieu, indice);

/** Mal de la fumée que pose la manœuvre `def` sur `target` qui s'y trouve : un contrôle mineur, et sa Suffocation. LDB 85 l.329 ;
 *  CRB 115 l.48 */
export const malDeLaFumee = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'suffocation'>, target: Combatant, cat: Catalogue, lieu: Lieu | undefined): number =>
  1 + (def.suffocation ? harmOfOps(attacker, target, [{ op: 'suffocate', durationRounds: 1 }], cat, lieu) : 0);

/** Les Blessures qu'un soin des `ops` rendrait à `subject` au-delà de celles qui lui manquent. */
export function soinPerdu(ops: readonly GameOp[], subject: Combatant, cat: Catalogue): number {
  const rendues = ops.reduce((n, op) => n + (op.op === 'heal' ? finite(formulaExpectation(op.amount, subject, cat, subject), 0) : 0), 0);
  return Math.max(0, rendues - manqueDe(subject));
}

/** Σ EV de la meilleure arme de `c` contre `foe` (réutilise `expectedDamage`). 0 sans arme. */
export function bestAttackEV(c: Combatant, foe: Combatant | null, cat: Catalogue): number {
  return meilleurCoup(c, foe ?? GENERIC_DUMMY(cat), cat);
}

/** Le meilleur coup attendu de `c` sur `foe`, d'une `sorte` d'arme ou de toutes, sans ses effets à la touche s'il est `nu`. */
const meilleurCoup = (c: Combatant, foe: Combatant, cat: Catalogue, { sorte, nu = false }: { sorte?: 'melee' | 'distance'; nu?: boolean } = {}): number =>
  Math.max(0, ...(c.weapons ?? []).filter((w) => !sorte || w.type === sorte).map((w) => finite(coupAttendu(c, foe, effectiveWeapon(w, { cible: foe }, cat), { kind: w.type }, cat, nu), 0)));

/** Clone PROFOND de `c` avec `ops` appliquées (charMod/augment/octroi/pose…) — déterministe, chaque dé demandé lu à sa
 *  face `naturel`, la moyenne par défaut. Sert la force que des ops donnent ou ôtent (`forceEnCombat`) et la frappe espérée
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops` ; `lancer` : les DR que lisent ses échelles, l'auteur
 *  et l'autre combattant, clonés eux aussi, les Rounds de l'effet, le lieu touché et les pions de l'État qui les joue. */
export function cloneSousLesOps(
  c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  { auteur, victime, rounds, location = 'corps', ...drs }: DrsDesOps & { formeChoisie?: string; auteur?: Combatant; victime?: Combatant; rounds?: number; location?: HitLocation; sourceSpellId?: string; stacks?: number; objet?: string } = {},
  naturel: (de: DiceSpec) => number = (de) => Math.round(de.n * (de.sides + 1) / 2),
): Combatant {
  const clone = structuredClone(c);
  const autre = (x: Combatant | undefined): Combatant | undefined => (x && x.id !== c.id ? structuredClone(x) : x && clone);
  const caster = autre(auteur) ?? clone;
  const des = new Map<string, number>();
  const ctx = { idNeuf: fabriqueLocale('simulation'), caster, auteurId: caster.id, victime: autre(victime), source, catalogue: cat, location, defaultDurationRounds: rounds, onTempsDeMaladie: () => {}, onTestImpose: () => {}, ...drs, des };
  for (let demandes = demandesDeDes(ops, clone, { ...ctx }); demandes.length; demandes = demandesDeDes(ops, clone, { ...ctx }).filter((d) => !des.has(d.cle))) {
    for (const { cle, spec } of demandes) des.set(cle, totalDuDe(spec, naturel(spec)));
  }
  applyOps(clone, [...ops], ctx);
  return clone;
}

/** Les attaques gratuites d'un Round que `c` tire de la Frénésie où il est, ou peut entrer. LDB 21 l.31-33 */
const attaquesDeFrenesie = (c: Combatant, cat: Catalogue): number =>
  (isFrenzied(c) || isFrenzyCapable(c, cat) ? (entreeDe('psychologies', PSY.frenesie, cat)?.passive ?? []).filter((o) => o.op === 'grantFreeAttack').length : 0);

/** Le poids par Round d'une incantation sûre de réussir : `POIDS_DE_LINCANTATION` la compte à une chance sur deux. */
const FORCE_DUNE_INCANTATION_ACQUISE = 2 * POIDS_DE_LINCANTATION;

/** Ce que vaut par Round l'incantation de `c` : la chance moyenne de lancer le Sort le plus facile de chacun de ses Domaines,
 *  de moitié celle de le focaliser quand il l'est, au poids d'une incantation à une chance sur deux ; hors du Sort `juge`, dont
 *  l'effet se mesure. LDB 46 l.22-24, l.130 ; VDM 15 l.407 */
function forceDeLIncantation(c: Combatant, juge: string | undefined, cat: Catalogue): number {
  const faciles = new Map<string | undefined, SpellData>();
  for (const id of c.spells ?? []) {
    const sort = entreeDe('spells', id, cat);
    if (!sort || sort.isRitual || sort.id === juge || sourceSuspended(c, { category: 'spells', id }) || (castInfo(sort).requireNI && sort.cn === null)) continue;
    const facile = faciles.get(sort.domain?.id);
    if (!facile || (sort.cn ?? 0) < (facile.cn ?? 0)) faciles.set(sort.domain?.id, sort);
  }
  const chances = [...faciles.values()].map((sort) => {
    const lance = castLandProbability(c, sort, { env: {} }, cat);
    const skill = sort.cn ? focalisationTestee(c, sort, cat) : null;
    return skill ? (lance + chanceDuTest({ skill }, c, c, 'intermediaire', cat)) / 2 : lance;
  });
  return chances.length ? FORCE_DUNE_INCANTATION_ACQUISE * chances.reduce((n, p) => n + p, 0) / chances.length : 0;
}

/** Ce que vaut par Round l'Action que la fiche de `c` lui permet face à `adverse` : son meilleur coup donné ou son incantation, au
 *  seul corps à corps pour un frénétique ; d'une `sorte`, ce qu'il fait au corps à corps, ou sans lui. LDB 21 l.33 */
function actionParRound(c: Combatant, adverse: Combatant, { coupNu: nu, sourceSpellId }: OpEvalCtx, cat: Catalogue, sorte?: 'melee' | 'distance'): number {
  if (!canTakeAction(c, cat) || isActionLocked(c, cat)) return 0;
  const { interdit } = conditionGating(c, cat);
  const furieux = isFrenzied(c);
  const coup = Math.max(0, ...(furieux ? ['melee'] as const : ['melee', 'distance'] as const).filter((s) => !interdit.has(s) && (!sorte || s === sorte)).map((s) => meilleurCoup(c, adverse, cat, { sorte: s, nu })));
  return (1 + attaquesDeFrenesie(c, cat)) * (!furieux && sorte !== 'melee' && coup < FORCE_DUNE_INCANTATION_ACQUISE ? Math.max(coup, forceDeLIncantation(c, sourceSpellId, cat)) : coup);
}

/** Le Mouvement d'une manœuvre de la coque `c` sous le vent du jour et de ses effets, ses avaries et sa charge comptées ; aucun à qui coule.
 *  MDG 13 l.68-75, l.262-298 */
function mouvementDeLaCoque(c: Combatant, lieu: Lieu | undefined, cat: Catalogue): number {
  const etat = { travelPlan: null, vessel: null, ...lieu?.voyage, catalogue: cat };
  const allure = shipManeuverParams(c, voieEnVigueur(c, undefined, cat), cat, propulsionEnJeu(() => etat, c).propulsion.id, ventSurLaCoque(etat, c));
  return allure.propulsionBloquee || isOutOfAction(c, cat) ? 0 : allure.baseM * allure.facteurDeVitesse;
}

/** Ce que vaut par Round le Mouvement de `c`. */
function mouvementParRound(c: Combatant, lieu: Lieu | undefined, cat: Catalogue): number {
  if (estNavire(c, cat)) return POIDS_DU_MOUVEMENT * mouvementDeLaCoque(c, lieu, cat);
  const marche = finite(effectiveMovement(c, cat), 0);
  const vol = (mouvementDeVol(c, cat) ?? 0) / METRES_PAR_POINT.marche;
  return POIDS_DU_MOUVEMENT * Math.max(marche, Math.min(vol, 2 * marche));
}

type CorpsPose = Combatant & { pos: Pt };

/** Les cases que `c` parcourt en un Round de marche, ou de vol. */
const casesParRound = (c: Combatant, scene: Scene, cat: Catalogue): number =>
  porteeEnCases(mouvementDeVol(c, cat) ?? effectiveMovement(c, cat) * METRES_PAR_POINT.marche, echelleDe(scene));

/** Les Rounds de marche, ou de vol, qui séparent `c` d'un contact d'`adverse` sur `scene`, `Infinity` sans route. */
function approcheDe(c: Combatant, adverse: Combatant, scene: Scene, combatants: readonly Combatant[], cat: Catalogue): number {
  if (!c.pos || !adverse.pos) return 0;
  const parRound = casesParRound(c, scene, cat);
  if (mouvementDeVol(c, cat) != null) return distanceEntre(echelleDe(scene), c.pos, adverse.pos) / parRound;
  const places = placesAPortee(scene, c, { ...adverse, pos: adverse.pos }, meleeReachTiles(c.weapons, echelleDe(scene)), cat);
  const cases = distancesDeMarcheVers(scene, places, moveEnv(scene, { combatants }, c, cat), cat).vers(tileKey(c.pos.x, c.pos.y, c.pos.z ?? 0));
  return cases === undefined ? Infinity : cases && cases / parRound;
}

/** Ce que vaut de plus par Round à `c` de frapper `cible` au contact. */
const attraitDuContact = (c: Combatant, cible: Combatant, cat: Catalogue): number =>
  Math.max(0, meilleurCoup(c, cible, cat, { sorte: 'melee' }) - meilleurCoup(c, cible, cat, { sorte: 'distance' }));
const prefereLeContact = (c: Combatant, cible: Combatant, cat: Catalogue): boolean => attraitDuContact(c, cible, cat) > 0;

/** Ce que valent à `c` les Rounds de contact qu'il gagne sur `rounds`, son approche passée d'`avant` à `apres` Rounds. */
const contactGagne = (c: Combatant, cible: Combatant, rounds: number, [avant, apres]: readonly [avant: number, apres: number], cat: Catalogue): number =>
  (Math.min(rounds, avant) - Math.min(rounds, apres)) * attraitDuContact(c, cible, cat);

/** Ce que vaut à `apres`, sur `rounds` Rounds, son approche d'`adverse` au lieu de celle d'`avant`. */
function routeOuverte(avant: Combatant, apres: Combatant, adverse: Combatant, rounds: number, ctx: OpEvalCtx, cat: Catalogue): number {
  const { scene, combatants = [] } = ctx;
  if (!scene || !prefereLeContact(apres, adverse, cat)) return 0;
  return contactGagne(apres, adverse, rounds, [uneFoisParDecision([avant, adverse], ['approche'], ctx, () => approcheDe(avant, adverse, scene, combatants, cat)), approcheDe(apres, adverse, scene, combatants, cat)], cat);
}

/** Ce qu'une fiche passe à pied et qu'une autre ne passe pas : ses terrains d'élection, ses arêtes et son vol. */
const passages = (c: Combatant, cat: Catalogue): string => JSON.stringify([requiredTerrains(c, cat), climbTraverseFor(c.traits, cat), mouvementDeVol(c, cat) != null]);

/** Ce que vaut par Round une fiche face à un adversaire : son Action et son Mouvement, le coup qu'elle reçoit de lui en moins. */
const forceEnCombat = (c: Combatant, adverse: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  actionParRound(c, adverse, ctx, cat) - meilleurCoup(adverse, c, cat, { nu: ctx.coupNu }) + mouvementParRound(c, ctx.lieu, cat);

/** L'op prend-elle sur le Tour de qui la subit ? */
const prendSurLeTour = (op: GameOp): boolean => estOpDuCombattant(op) && typeof MESURE_DES_OPS[op.op] === 'object';

/** Ce que porte une fiche et que son coup ni son Mouvement ne montrent ; `tours` : ses effets qui prennent sur son Tour à chaque Round. */
interface PortHorsDuCoup { tours: readonly TriggeredEffect[]; sources: readonly TriggerSource[]; auras: ReturnType<typeof aurasDeLActeur>; passifs: readonly GameOp[]; immunites: readonly string[]; voit: boolean }
function portHorsDuCoup(c: Combatant, cat: Catalogue): PortHorsDuCoup {
  const portees = effectSourcesOf(c, (id) => entreeDe('trappings', id, cat), undefined, cat);
  const surSonTour = (e: TriggeredEffect): boolean => e.on === 'soi' && tireAuRound(e) && flowPorteUneOp(e.flow, prendSurLeTour);
  return {
    tours: portees.flatMap((s) => s.effects.filter(surSonTour)),
    sources: portees.flatMap((s) => {
      // Le retrait de l'État par lui-même se compte dans sa durée (`roundsDeLEtat`), et ce qu'il prend sur le Tour dans `tours`.
      const effects = s.effects.map((e) => (surSonTour(e) ? { ...e, flow: reecrireLesOps(e.flow, (op) => (prendSurLeTour(op) ? null : op)) } : e)).filter((e) => tireAuRound(e) && flowPorteUneOp(e.flow, (op) => op.op !== 'removeCondition' || s.key !== `cond:${op.id?.id}`));
      return effects.length ? [{ ...s, effects }] : [];
    }),
    auras: aurasDeLActeur(c, cat),
    passifs: [...passiveMods(c, cat).map(({ op }) => op), ...(c.weapons ?? []).flatMap((w) => weaponPassiveOps(w, cat))].filter((op) => op.op !== 'aura' && estOpDuCombattant(op) && typeof MESURE_DES_OPS[op.op] !== 'string'),
    immunites: immunityTypes(c.traits, cat),
    voit: traitSeesInDark(c.traits, cat),
  };
}

/** Ce que vaut pour `porteur`, sur `rounds` Rounds, ce que porte sa fiche et que `sans`, son autre état, n'a pas : les effets que
 *  tire chaque Round, les auras, les passifs que la fiche ne montre pas, les immunités à des Dégâts et la vue. */
function acquisDe(porteur: Combatant, sien: PortHorsDuCoup, sans: PortHorsDuCoup, auteur: Combatant, rounds: number, ctx: OpEvalCtx): number {
  const nouveaux = <T>(les: readonly T[], autres: readonly T[], cle: (x: T) => string): T[] => {
    const connus = new Set(les.length ? autres.map(cle) : []);
    return les.filter((x) => !connus.has(cle(x)));
  };
  const mesurer = (en: readonly string[], stacks?: number): Mesurage =>
    mesurage(auteur, porteur, rounds, { ...ctx, touche: undefined, passifs: undefined, stacks, enCours: [...ctx.enCours ?? [], ...en] });
  const effets = nouveaux(sien.sources, sans.sources, (s) => JSON.stringify([s.key.replace(/:\d+/, ''), s.stacks, s.effects])).reduce((n, { key, stacks, effects }) => {
    const cle = cleDUnPorteur(porteur, key);
    return ctx.enCours?.includes(cle) ? n : n + effetsDuRound(effects, mesurer([cle], stacks));
  }, 0);
  const auras = nouveaux(sien.auras, sans.auras, ({ aura }) => JSON.stringify(aura)).reduce((n, { aura }) => n + auraPosee(aura, mesurer([])), 0);
  const passifs = nouveaux(sien.passifs, sans.passifs, (op) => JSON.stringify(op));
  const immunites = nouveaux(sien.immunites, sans.immunites, (type) => type).length ? nullifieUnType(mesurer([])) : 0;
  return effets + auras + immunites + (passifs.length ? mesurer([]).desPassifs(passifs) : 0) + (sien.voit && !sans.voit ? voirDansLeNoir(mesurer([])) : 0);
}

/** Une op en jeu, et les Rounds qu'elle dure. */
interface OpEnJeu { op: GameOp; rounds: number }

/** Ce qu'ôtent par Round au Tour de `sujet` les `prises` posées par `auteur` et les `tours` que ses propres effets lui prennent, chacun
 *  à la chance de son issue : de son Action comme de son Mouvement, la plus forte seule ; `inactif` : rien ne lui en reste. */
function priseSurLeTour(auteur: Combatant, sujet: Combatant, prises: readonly GameOp[], tours: readonly TriggeredEffect[], ctx: OpEvalCtx, cat: Catalogue): { ote: number; inactif: boolean } {
  if (!prises.length && !tours.length) return { ote: 0, inactif: false };
  const resteSous = (ops: readonly GameOp[], de: Combatant): { action: number; immobile: number } => {
    const m = mesurage(de, sujet, 1, ctx);
    const restes = ops.map((op) => (MESURE_DES_OPS[op.op as NomDOpDuCombattant] as PriseSurLeTour).tour(op, m));
    return { action: Math.min(m.action(), ...restes.map((x) => x.action)), immobile: restes.some((x) => x.immobile) ? 1 : 0 };
  };
  const pleine = mesurage(auteur, sujet, 1, ctx).action();
  const restes = [resteSous(prises, auteur), ...tours.map((effet) => {
    const part = Math.min(1, foisParRound(effet, mesurage(sujet, sujet, 1, ctx)));
    return issuesDeLaManoeuvre({ effects: [effet as TriggeredEffect & { on: 'soi' }] }, sujet, sujet, elanDe(sujet), cat, ctx).reduce((n, { poids, ops }) => {
      const reste = resteSous(ops.filter((o) => prendSurLeTour(o.op)).map((o) => o.op), sujet);
      return { action: n.action - part * poids * (pleine - reste.action), immobile: n.immobile + part * poids * reste.immobile };
    }, { action: pleine, immobile: 0 });
  })];
  const action = Math.min(...restes.map((x) => x.action));
  return { ote: pleine - action + Math.max(...restes.map((x) => x.immobile)) * mouvementParRound(sujet, ctx.lieu, cat), inactif: pleine > 0 && action <= 0 };
}

/** La clé de la source `source` de `c` dans `OpEvalCtx.enCours`. */
const cleDUnPorteur = (c: Combatant, source: string): string => `${c.id}|${source}`;

/** Le mal de la Peur ou de la Terreur que `source` inspire à `c`. LDB 21 l.41-56 ; LDB 10 l.1051 */
function malDeLaPeur(c: Combatant, source: Combatant, rounds: number, ctx: OpEvalCtx, cat: Catalogue): number {
  const s = sourceCombattant(source);
  const subie = fearSourceFor(c, s, undefined, cat);
  if (!subie) return 0;
  const test = sansPeurVs(c, s, cat) ? testDePsy(subie.kind, true, source, cat) : undefined;
  return (test ? 1 - chanceDuTest(test, c, source, test.difficulty, cat) : 1)
    * Math.max(0, -bienfaitDesOps(source, c, [{ op: 'beginPsych', psychType: { id: subie.kind }, indice: subie.indice, sourceId: source.id }], { ...ctx, passifs: undefined, touche: undefined, horizon: rounds }));
}

/** Les Tests d'équipage qu'un combat demande à la coque `c` : la manœuvre, et la batterie de qui porte des pièces. MDG 14 l.13 */
const testsDEquipage = (c: Combatant, cat: Catalogue): readonly string[] => (estNavire(c, cat) ? ['manoeuvre', ...(c.postes?.length ? ['batterie'] : [])] : []);

/** Ce que valent pour `c` les Tests d'un combat face à `adverse` (`testsDuCombat`, `testsDEquipage`), à la part des combats qui
 *  les demandent. */
const valeurDesTests = (c: Combatant, adverse: Combatant, cat: Catalogue): number =>
  testsDEquipage(c, cat).reduce((n, type) => n + VALEUR_DUN_TEST * navalTestTypeDR(c, type, cat) / 10, 0)
    + testsDuCombat(c, adverse, cat).reduce((n, test) => {
      const facilite = aisance(testAttendu(c, test, test.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat));
      const auContreSort = test.contexte === 'dissipation' ? sommeDesModificateursDR(drContreLeSortQuiVise(c, cat)) / 10 : 0;
      return n + VALEUR_DUN_TEST * ((test.psych && isPsychImmune(c, undefined, cat) ? Math.max(1, facilite) : facilite) + auContreSort);
    }, 0);

/** Ce que `c` apporte par Round aux siens face à `adverse` : le DR ou la valeur que leur prête son Chef de guerre, la retraite
 *  qu'il leur couvre et l'élan qu'il leur transmet, et celui que leur rang lui garde. LDB 10 l.279, l.1085 ; CRB 021 l.228, l.720 */
function apportAuxSiens(c: Combatant, adverse: Combatant, { combatants = [] }: OpEvalCtx, cat: Catalogue): number {
  const parLeNiveau = chefDeGuerreDe(c, cat, 'niveauAuDR'), parLaValeur = chefDeGuerreDe(c, cat, 'resiste');
  const [couvre, transmet] = [couvreLeDesengagement(c, cat), transmetLElanAuRang(c, cat)];
  const gardes = avantagesGardes(c, cat);
  if (!parLeNiveau && !parLaValeur && !couvre && !transmet && !gardes) return 0;
  const siens = combatants.filter((a) => a.id !== c.id && campOf(a) === campOf(c) && !isOutOfAction(a, cat));
  const leMieux = (gain: (a: Combatant) => number): number => Math.max(0, ...siens.map((a) => finite(gain(a))));
  const pousse = (a: Combatant): Combatant => { const apres = structuredClone(a); poserLElan(apres, elanDe(a) + 1); return apres; };
  return VALEUR_DUN_TEST * siens.length * (parLeNiveau?.niveau ?? 0) / 10
    + (parLaValeur ? VALEUR_DUN_TEST * leMieux((a) => skillBaseValue(c, COMMANDEMENT, cat) - skillBaseValue(a, CALME, cat)) / 100 : 0)
    + (couvre ? PART_DUNE_GARDE * leMieux((a) => meilleurCoup(adverse, a, cat)) : 0)
    + (transmet ? PART_DUNE_GARDE * leMieux((a) => meilleurCoup(pousse(a), adverse, cat) - meilleurCoup(a, adverse, cat)) : 0)
    + (gardes && siens.length ? PART_DUNE_GARDE * Math.min(gardes, Math.max(1, elanDe(c))) * Math.max(0, meilleurCoup(pousse(c), adverse, cat) - meilleurCoup(c, adverse, cat)) : 0);
}

const cleDuTraitPsy = ({ type, cible }: ReturnType<typeof effectivePsychTraits>[number]): string => JSON.stringify([type, cible]);

/** Ce que vaut par Round, à la chance qu'il s'éveille, un Trait psychologique que `c` porte envers `adverse` hors de
 *  ceux `connus`. LDB 21 l.27, l.41 */
function eveilDesTraitsPsy(c: Combatant, connus: ReadonlySet<string>, adverse: Combatant, forceDe: (c: Combatant) => number, cat: Catalogue): number {
  return effectivePsychTraits(c, cat).reduce((n, t) => {
    const { type, cible } = t;
    if (!cible || connus.has(cleDuTraitPsy(t)) || !vise(cible, sourceCombattant(adverse), 'appartenance', c, cat)) return n;
    const test = testDePsy(type, false, adverse, cat);
    const eveille: Combatant = { ...c, psychState: [...c.psychState ?? [], { type, cible, active: true }] };
    return n + (1 - chanceDuTest(test, c, adverse, test.difficulty, cat)) * (forceDe(eveille) - forceDe(c));
  }, 0);
}

/** Ce que chaque décision a déjà mesuré : le rang de chaque fiche lue, et chaque mesure sous les rangs de ses fiches et ce qu'elle
 *  lit d'autre ; la décision est celle que nomme le lieu lu pour elle (`OpEvalCtx.lieu`). */
const forcesDeLaDecision = memoParIdentite((_lieu: Lieu) => ({ rangs: new Map<Combatant, number>(), mesures: new Map<string, unknown>() }));

/** `mesurer`, une fois pour la fiche `c` tant qu'elle est figée (`surFichesFigees`), sous ce que `lu` nomme. */
const uneFoisParFiche = <T>(c: Combatant, lu: readonly unknown[], cat: Catalogue, mesurer: () => T): T => mesureDesFiches(c, c, lu, cat, mesurer);

/** `mesurer`, une fois par décision pour ces `fiches` et ce que `lu` nomme. */
function uneFoisParDecision<T>(fiches: readonly Combatant[], lu: readonly unknown[], { lieu }: Pick<OpEvalCtx, 'lieu'>, mesurer: () => T): T {
  if (!lieu) return mesurer();
  const { rangs, mesures } = forcesDeLaDecision(lieu);
  for (const c of fiches) if (!rangs.has(c)) rangs.set(c, rangs.size);
  const cle = JSON.stringify([...fiches.map((c) => rangs.get(c)), ...lu]);
  if (!mesures.has(cle)) mesures.set(cle, mesurer());
  return mesures.get(cle) as T;
}

/** Ce que lit, en combat, une Condition jugée sur `sujet` sous un effet d'`auteur`, aux `faits` de son issue
 *  (`combatConditionCtx`) ; ses alliés au contact se relèvent à la lecture. */
const ceQueLitUneCondition = (sujet: Combatant, auteur: Combatant, faits: DrsDesOps & OpEvalCtx['touche'], { combatants = [], scene = null, lieu }: Pick<OpEvalCtx, 'lieu' | 'combatants' | 'scene'>, cat: Catalogue): ConditionCtx =>
  uneFoisParDecision([sujet, auteur], ['condition', faits], { lieu }, () => ({
    ...combatConditionCtx(sujet, { ...faits, round: 1, caster: auteur, catalogue: cat }, lieu),
    get alliesAuContact() { return vuesDesAlliesAuContact(scene, combatants, sujet, cat); },
  }));

/** La force de la fiche `c` telle qu'elle est. */
const forceActuelle = (c: Combatant, adverse: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  mesureDesFiches(c, adverse, ['force', ctx.coupNu, ctx.sourceSpellId], cat, () => forceEnCombat(c, adverse, ctx, cat));

/** L'adversaire de référence de `sujet` sous un effet de `auteur` : l'auteur pour qui lui est hostile, sinon celui de la
 *  décision. */
const adverseDe = (auteur: Combatant, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue): Combatant =>
  (effectivelyHostile(auteur, sujet) ? auteur : ctx.refEnemy ?? GENERIC_DUMMY(cat));

/** Les Rounds que dure l'op pour la décision : les siens, sinon ceux du contexte, `ctx.horizon` au plus ; `liberations` : les effets
 *  posés avec elle qui retirent un État (`liberationsPosees`). */
function roundsDeLOp(op: GameOp, auteur: Combatant, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue, liberations: readonly TriggeredEffect[]): number {
  if (op.op === 'loseTurn' || 'jusquALaFinDuProchainTour' in op || 'jusquALaFinDuTourDuPorteur' in op) return Math.min(1, ctx.horizon);
  const propres = 'durationRounds' in op ? op.durationRounds : 'rounds' in op ? op.rounds : undefined;
  const dits = propres === undefined ? ctx.horizon : Math.min(ctx.horizon, Math.max(0, finite(formulaExpectation(propres, auteur, cat, sujet), ctx.horizon)));
  const id = op.op === 'condition' ? op.id.id : op.op === 'removeCondition' ? op.id?.id ?? sujet.conditions[0]?.id : undefined;
  if (id === undefined) return dits;
  const porte = sujet.conditions.find((c) => c.id === id);
  if ((op.op === 'condition' && (op.unlockBy || op.lockedUntil)) || (porte && raisonVerrouEtat(porte, sujet, cat))) return dits;
  const poses = op.op === 'condition' ? Math.max(0, finite(formulaExpectation(op.value ?? 1, auteur, cat, sujet, ctx.indice, ctx.stacks), 1)) + slBonus(drsAttendus(ctx), op.valueParDR) : 0;
  return Math.min(dits, roundsDeLEtat(id, (porte?.value ?? 0) + poses, sujet, ctx, cat, liberations));
}

/** Les effets que posent les `ops` sur qui les subit, et qui lui retirent en combat l'un des États qu'elles posent (`retire`). */
const liberationsPosees = (ops: readonly GameOp[]): { liberations: TriggeredEffect[]; retire: (op: GameOp) => boolean } => {
  const poses = new Set(ops.flatMap((o) => (o.op === 'condition' ? [o.id.id] : [])));
  const retire = (op: GameOp): boolean => op.op === 'removeCondition' && !!op.id && poses.has(op.id.id);
  return { retire, liberations: poses.size ? ops.flatMap((o) => (o.op === 'effetsDeclenches' ? o.effects.filter((e) => e.on === 'soi' && tireAuRound(e) && flowPorteUneOp(e.flow, retire)) : [])) : [] };
};

/** Les Rounds que `sujet` garde les `pions` de l'État `id`, au rythme où ses propres effets les retirent, et les `liberations`
 *  posées avec lui. LDB 16 */
function roundsDeLEtat(id: string, pions: number, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue, liberations: readonly TriggeredEffect[]): number {
  return uneFoisParDecision([sujet], ['rounds', id, pions, liberations], ctx, () => {
    const porteur: Combatant = { ...sujet, conditions: [...sujet.conditions.filter((c) => c.id !== id), { id, value: pions }] };
    const siens = (entreeDe('etats', id, cat)?.effects ?? []).filter((e) => e.on === 'soi' && tireAuRound(e)).map((e) => ({ e, fois: 1 / (typeof e.tousLes === 'number' ? e.tousLes : 1) }));
    const retires = [...siens, ...liberations.map((e) => ({ e, fois: Math.min(1, foisParRound(e, mesurage(sujet, sujet, 1, ctx))) }))].reduce((n, { e: { flow }, fois }) =>
      n + fois * issuesDeLaManoeuvre({ effects: [{ on: 'soi', flow }] }, porteur, porteur, 0, cat, ctx).reduce((k, { poids, ops }) =>
        k + poids * Math.min(pions, ops.reduce((q, { op }) => q + (op.op === 'removeCondition' && op.id?.id === id
          ? op.all ? pions : finite(formulaExpectation(op.value ?? 1, porteur, cat), 0) + slBonus(drsAttendus(ctx), op.valueParDR) : 0), 0)), 0), 0);
    return retires > 0 ? Math.max(1, pions / retires) : Infinity;
  });
}

/** Les Blessures que `clone` a de plus que `sujet` ; aucune à qui n'`agit` plus, qu'elles ne servent pas. */
function blessuresGagnees(clone: Combatant, sujet: Combatant, agit: boolean): number {
  const gagnees = Math.max(clone.wounds.current, 0) - sujet.wounds.current;
  return agit ? gagnees : Math.min(0, gagnees);
}

/** Combien de pions de l'État `id` mettent `c` hors de combat par ses propres effets, `Infinity` quand aucun compte n'y suffit. */
function pionsFatals(id: string, c: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const effects = (entreeDe('etats', id, cat)?.effects ?? []).filter((e) => e.on === 'soi' && tireAuRound(e));
  const met = (pions: number): boolean => {
    const porteur: Combatant = { ...c, conditions: [...c.conditions.filter((e) => e.id !== id), { id, value: pions }] };
    return effects.some(({ flow }) => issuesDeLaManoeuvre({ effects: [{ on: 'soi', flow }] }, porteur, porteur, 0, cat, ctx).some(({ ops }) => ops.some(({ op }) => op.op === 'condition' && metHorsDeCombat(op.id.id))));
  };
  return uneFoisParDecision([c], ['pionsFatals', id], ctx, () => {
    let [sauf, fatal] = [0, 1];
    while (fatal <= PIONS_D_UN_ETAT && !met(fatal)) [sauf, fatal] = [fatal, fatal * 2];
    if (fatal > PIONS_D_UN_ETAT) return Infinity;
    while (fatal - sauf > 1) { const milieu = (sauf + fatal) >> 1; if (met(milieu)) fatal = milieu; else sauf = milieu; }
    return fatal;
  });
}
/** Au-delà, aucun compte ne se cherche plus. */
const PIONS_D_UN_ETAT = 256;

/** La part déjà comptée du plus proche des seuils où ses États coulent la coque `c` ; aucune hors d'un navire. MDG 13 l.672-674 */
const partCoulee = (c: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  (estNavire(c, cat) ? Math.min(1, Math.max(0, ...c.conditions.map(({ id }) => stacks(c, id, cat) / pionsFatals(id, c, ctx, cat)))) : 0);
/** Les Blessures de la coque `c` que l'eau embarquée n'a pas noyées, toutes perdues quand elle coule ; aucune hors d'un navire. */
const blessuresAFlot = (c: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  (!estNavire(c, cat) || isOutOfAction(c, cat) ? 0 : c.wounds.max * (1 - partCoulee(c, ctx, cat)));

/** Ce que les `effets` ajoutent à la fiche de `sujet`, joués ensemble sur un clone à chaque échéance : la force gagnée, chaque
 *  Round qu'ils durent, ce que les `prises` laissent de son Tour, et les Blessures. */
function gainDeLaFiche(auteur: Combatant, sujet: Combatant, effets: readonly OpEnJeu[], prises: readonly OpEnJeu[], ctx: OpEvalCtx, cat: Catalogue): number {
  if (!effets.length && !prises.length) return 0;
  const adverse = adverseDe(auteur, sujet, ctx, cat);
  return uneFoisParDecision([auteur, sujet, adverse], ['gain', effets, prises, ctx.horizon, ctx.sourceSpellId, ctx.formeChoisie, ctx.objet, ctx.drDOption, ctx.passifs, ctx.coupNu, ctx.fois, ctx.stacks, ctx.enCours], ctx, () =>
    surFichesFigees([auteur, sujet, adverse], () => gainSousLesEffets(auteur, sujet, adverse, effets, prises, ctx, cat)));
}

/** Ce que la charge qu'il peut encore faire ajoute au coup de `c` sur `adverse`. */
const apportDeLaCharge = (c: Combatant, adverse: Combatant, cat: Catalogue): number =>
  (c.engagedWith?.length || c.chargedThisTurn ? 0 : meilleurCoup({ ...c, chargedThisTurn: true }, adverse, cat, { sorte: 'melee' }) - meilleurCoup(c, adverse, cat, { sorte: 'melee' }));

/** Une fiche et ce qu'elle porte hors de son coup. */
interface FichePortee { c: Combatant; port: PortHorsDuCoup }

/** Ce que vaut de plus, sur `rounds` Rounds, la fiche `apres` d'un combattant que sa fiche `avant` : la force et ce qu'elle apporte aux siens
 *  chaque Round, ce que portent l'une et l'autre, la Peur subie et inspirée, et, `auxTests`, les Tests du combat. `prises` : ce
 *  qu'ôtent par Round au Tour d'une fiche les effets `tours` ; `coup` : le contexte où se mesure le coup. */
function ecartDesFiches(auteur: Combatant, adverse: Combatant, avant: FichePortee, apres: FichePortee, rounds: number, ctx: OpEvalCtx, cat: Catalogue,
  { auxTests, coup = ctx, prises }: { auxTests: boolean; coup?: OpEvalCtx; prises?: (c: Combatant, tours: readonly TriggeredEffect[]) => number }): number {
  const peurs = (c: Combatant): { subie: string; inspiree: string } => {
    const lue = (de: Combatant, par: Combatant): string => JSON.stringify([fearSourceFor(de, sourceCombattant(par), undefined, cat), sansPeurVs(de, sourceCombattant(par), cat)]);
    return { subie: lue(c, adverse), inspiree: lue(adverse, c) };
  };
  const mesureDesTests = (c: Combatant): number => (ctx.coupNu ? 0 : valeurDesTests(c, adverse, cat));
  const traitsPsyDe = (c: Combatant): Set<string> => new Set(effectivePsychTraits(c, cat).map(cleDuTraitPsy));
  const craintes = mesureDesFiches(avant.c, adverse, ['peurs'], cat, () => peurs(avant.c)), redoutes = peurs(apres.c);
  const traitsPsy = uneFoisParFiche(avant.c, ['traitsPsy'], cat, () => traitsPsyDe(avant.c));
  const desTours = (c: Combatant, tours: readonly TriggeredEffect[]): number => priseSurLeTour(auteur, c, [], tours, coup, cat).ote;
  const forceAvant = (c: Combatant): number => forceEnCombat(c, adverse, coup, cat) - desTours(c, avant.port.tours);
  const forceApres = (c: Combatant): number => forceEnCombat(c, adverse, coup, cat) - (prises ?? desTours)(c, apres.port.tours);
  return rounds * (forceApres(apres.c) - (forceActuelle(avant.c, adverse, coup, cat) - desTours(avant.c, avant.port.tours))
      + eveilDesTraitsPsy(apres.c, traitsPsy, adverse, forceApres, cat) - eveilDesTraitsPsy(avant.c, traitsPsyDe(apres.c), adverse, forceAvant, cat)
      + apportAuxSiens(apres.c, adverse, ctx, cat) - apportAuxSiens(avant.c, adverse, ctx, cat))
    + (auxTests ? mesureDesTests(apres.c) - mesureDesFiches(avant.c, adverse, ['tests', ctx.coupNu], cat, () => mesureDesTests(avant.c)) : 0)
    + (ctx.scene && passages(apres.c, cat) !== passages(avant.c, cat) ? routeOuverte(avant.c, apres.c, adverse, rounds, ctx, cat) : 0)
    + acquisDe(apres.c, apres.port, avant.port, auteur, rounds, ctx) - acquisDe(avant.c, avant.port, apres.port, auteur, rounds, ctx)
    + (redoutes.subie === craintes.subie ? 0 : malDeLaPeur(avant.c, adverse, rounds, ctx, cat) - malDeLaPeur(apres.c, adverse, rounds, ctx, cat))
    + (redoutes.inspiree === craintes.inspiree ? 0 : malDeLaPeur(adverse, apres.c, rounds, ctx, cat) - malDeLaPeur(adverse, avant.c, rounds, ctx, cat));
}

/** `gainDeLaFiche` face à `adverse`. */
function gainSousLesEffets(auteur: Combatant, sujet: Combatant, adverse: Combatant, effets: readonly OpEnJeu[], prises: readonly OpEnJeu[], ctx: OpEvalCtx, cat: Catalogue): number {
  // La touche reposerait l'État à chaque Round.
  const auCoupNu = effets.some(({ op }) => op.op === 'condition') ? { ...ctx, coupNu: true as const } : ctx;
  const source: EffectSource | undefined = ctx.sourceSpellId ? { kind: 'sort', id: ctx.sourceSpellId } : undefined;
  const port = uneFoisParFiche(sujet, ['port'], cat, () => portHorsDuCoup(sujet, cat));
  const dejaPris = priseSurLeTour(auteur, sujet, [], port.tours, auCoupNu, cat).ote;
  /** Ce que les prises ôtent au Tour de `c`, qui porte `tours`, de la fin du Round `debut` à celle du Round `fin`. */
  const prisesEntre = (c: Combatant, tours: readonly TriggeredEffect[], debut: number, fin: number): { ote: number; inactif: boolean } => {
    const bornes = [...new Set([...prises.map((p) => p.rounds).filter((x) => x > debut && x < fin), fin])].sort((a, b) => a - b);
    return bornes.reduce<{ ote: number; inactif: boolean }>((n, borne, i) => {
      const { ote, inactif } = priseSurLeTour(auteur, c, prises.filter((p) => p.rounds >= borne).map((p) => p.op), tours, auCoupNu, cat);
      return { ote: n.ote + (borne - (bornes[i - 1] ?? debut)) * ote, inactif: n.inactif && inactif };
    }, { ote: 0, inactif: true });
  };
  let total = 0, passes = 0, inactif = true, blesse: Combatant | undefined;
  for (const rounds of [...new Set(effets.map((e) => e.rounds))].sort((a, b) => a - b)) {
    const encore = effets.filter((e) => e.rounds >= rounds).map((e) => e.op);
    const clone = cloneSousLesOps(sujet, ctx.passifs ? [] : encore, source, cat, { ...drsAttendus(ctx), formeChoisie: ctx.formeChoisie, sourceSpellId: ctx.sourceSpellId, stacks: ctx.stacks, objet: ctx.objet, auteur, victime: adverse, rounds });
    if (clone.loadouts && encore.some(({ op }) => op === 'maxWeaponHands')) recomputeLoadout(clone, cat);
    if (ctx.passifs) applyActiveEffect(clone, { label: '', bonus: 0, duration: { scale: 'permanent' }, passive: encore as OpPassive[] }, [], cat);
    if (ctx.passifs && encore.some(({ op }) => op === 'condition')) syncDerivedConditions(clone, cat);
    const duree = rounds - passes;
    blesse ??= clone;
    total += surFichesFigees([clone], () => {
      const porte = portHorsDuCoup(clone, cat);
      inactif &&= prisesEntre(clone, porte.tours, passes, rounds).inactif;
      return ecartDesFiches(auteur, adverse, { c: sujet, port }, { c: clone, port: porte }, duree, ctx, cat,
        { auxTests: passes === 0, coup: auCoupNu, prises: (c, tours) => (duree > 0 ? prisesEntre(c, tours, passes, rounds).ote / duree : 0) })
        + (passes === 0 && encore.some(({ op }) => op === 'grantTalent') ? apportDeLaCharge(clone, adverse, cat) - apportDeLaCharge(sujet, adverse, cat) : 0);
    });
    passes = rounds;
  }
  if (blesse) total += blessuresGagnees(blesse, sujet, canTakeAction(blesse, cat) && !(inactif && passes >= ctx.horizon)) + blessuresAFlot(blesse, ctx, cat) - blessuresAFlot(sujet, ctx, cat);
  const dernier = Math.max(0, ...prises.map((p) => p.rounds));
  if (dernier > passes) total += (dernier - passes) * dejaPris - prisesEntre(sujet, port.tours, passes, dernier).ote;
  return total;
}

/** Le mal que fait à la coque `sujet`, à la part des Rounds où il la prend, le tourbillon `id` : sa course, et ses Dégâts. MDG 13 l.524-535 */
const malDuTourbillon = (id: string, auteur: Combatant, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  PART_DUNE_GARDE * ctx.horizon * (mouvementParRound(sujet, ctx.lieu, cat) - bienfaitDesOps(auteur, sujet, [{ op: 'wounds', amount: garanti(findWhirlpool(id, cat), id, 'tourbillon').ic }], ctx));

/** Le BIENFAIT des `ops` de `auteur` pour qui les subit, en Blessures-équivalent, négatif quand elles le desservent : chacune à
 *  sa mesure (`MESURE_DES_OPS`), celles de la fiche ensemble (`gainDeLaFiche`). Une op sans objet n'y change rien. */
function bienfaitDesOps(auteur: Combatant, sujet: Combatant, ops: readonly GameOp[], ctx: OpEvalCtx): number {
  if (ctx.degatsSeuls) return bienfaitDesOps(auteur, sujet, ops.filter(opIsDamage), toutLEffet(ctx));
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const surFiche: OpEnJeu[] = [], prises: OpEnJeu[] = [];
  const auxInvoques = ops.flatMap((o) => (o.op === 'effetsDeclenches' ? o.effects.filter((e) => e.on === 'invocation' && e.trigger === 'onCastResolved') : []));
  const unSeulOrdre = ops.some(ordreUnique);
  const { liberations, retire } = liberationsPosees(ops);
  let total = 0;
  for (const posee of ops) {
    // La fin de l'État qu'elles posent se compte dans sa durée (`roundsDeLEtat`).
    const op = liberations.length && posee.op === 'effetsDeclenches' ? { ...posee, effects: posee.effects.map((e) => (liberations.includes(e) ? { ...e, flow: reecrireLesOps(e.flow, (o) => (retire(o) ? null : o)) } : e)) } : posee;
    if (opSansObjet(sujet, op, { ...drs, ...ctx.touche, catalogue: cat, sourceSpellId: ctx.sourceSpellId, objet: ctx.objet })) continue;
    if (!estOpDuCombattant(op)) {
      if (op.op === 'shipCritical' && estNavire(sujet, cat)) total -= POIDS_DUN_CRITIQUE * finite(formulaExpectation(op.count, auteur, cat, sujet), 1);
      if (op.op === 'perilDeMer' && 'tourbillon' in op && op.tourbillon && estNavire(sujet, cat)) total -= malDuTourbillon(op.tourbillon.id, auteur, sujet, ctx, cat);
      if (ctx.objet !== undefined && joueLObjetVise(op)) surFiche.push({ op, rounds: ctx.horizon });
      continue;
    }
    const mesure = MESURE_DES_OPS[op.op] as MesureDOp<NomDOpDuCombattant>;
    const table = op.op === 'rollTable' ? op.table?.id : undefined;
    // La fin d'un État en cours de mesure se compte dans sa durée (`roundsDeLEtat`).
    if (mesure === 'horsCombat' || (table && ctx.enCours?.includes(table)) || (op.op === 'removeCondition' && op.id && ctx.enCours?.includes(cleDUnPorteur(sujet, `cond:${op.id.id}`)))) continue;
    const rounds = roundsDeLOp(op, auteur, sujet, ctx, cat, liberations);
    // Un modificateur qu'un seul jet consomme sert un Round.
    if (mesure === 'fiche') surFiche.push('usage' in op && op.usage ? { op: { ...op, usage: undefined }, rounds: 1 } : { op, rounds });
    const reste = typeof mesure === 'object' ? (mesure as PriseSurLeTour).reste : mesure === 'fiche' ? undefined : mesure as (op: GameOp, m: Mesurage) => number | GameOp;
    if (typeof mesure === 'object') prises.push({ op, rounds });
    const mesuree = reste?.(op, mesurage(auteur, sujet, rounds, { ...ctx, ...(auxInvoques.length ? { auxInvoques } : {}), ...(unSeulOrdre ? { unSeulOrdre } : {}), ...(table ? { enCours: [...ctx.enCours ?? [], table] } : {}) }));
    if (typeof mesuree === 'object') surFiche.push({ op: mesuree, rounds });
    else total += finite(mesuree ?? 0, 0);
  }
  return total + gainDeLaFiche(auteur, sujet, surFiche, prises, ctx, cat);
}

/** Ce que vaut pour `auteur`, sur `rounds` Rounds, que les approches passent de l'une à l'autre des deux que rend `approches` :
 *  les Rounds de contact qu'y gagne chacun des siens, ceux de l'autre camp déduits quand leur cible fuit le contact. */
function contactsGagnes(auteur: Combatant, rounds: number, { combatants = [], scene }: OpEvalCtx, cat: Catalogue, approches: (c: CorpsPose, cible: CorpsPose, adverses: readonly CorpsPose[]) => readonly [avant: number, apres: number]): number {
  const enJeu = combatants.filter((c): c is CorpsPose => !!c.pos && !isOutOfAction(c, cat));
  return enJeu.reduce((total, c) => {
    const adverses = enJeu.filter((a) => effectivelyHostile(c, a));
    const cible = maxBy(adverses, (a) => -distanceEntre(echelleDe(scene), c.pos, a.pos))?.item;
    if (!cible || !prefereLeContact(c, cible, cat)) return total;
    const adverse = effectivelyHostile(auteur, c);
    return adverse && prefereLeContact(cible, c, cat) ? total : total + (adverse ? -1 : 1) * contactGagne(c, cible, rounds, approches(c, cible, adverses), cat);
  }, 0);
}

/** `contactsGagnes` par une porte ouverte de l'auteur au centre de `ctx.pose`. TOS 28 l.31 */
function contactsParLaPorte(auteur: Combatant, rounds: number, ctx: OpEvalCtx, cat: Catalogue): number {
  const { scene, pose } = ctx, ici = auteur.pos;
  if (!scene || !pose?.length || !ici) return 0;
  const echelle = echelleDe(scene), la = { ...ici, x: pose.reduce((n, p) => n + p.x, 0) / pose.length, y: pose.reduce((n, p) => n + p.y, 0) / pose.length };
  return contactsGagnes(auteur, rounds, ctx, cat, (c, cible, adverses) => {
    const jusquA = (p: Pt): number => Math.min(...adverses.map((a) => distanceEntre(echelle, p, a.pos)));
    const direct = distanceEntre(echelle, c.pos, cible.pos), parRound = casesParRound(c, scene, cat);
    return [direct / parRound, Math.min(direct, distanceEntre(echelle, c.pos, ici) + jusquA(la), distanceEntre(echelle, c.pos, la) + jusquA(ici)) / parRound];
  });
}

/** `contactsGagnes` par le `terrain` posé sur les cases de `ctx.pose`. */
function contactsParLeSol(auteur: Combatant, terrain: string, rounds: number, ctx: OpEvalCtx, cat: Catalogue): number {
  const { scene, pose, combatants = [] } = ctx;
  if (!scene || !pose) return 0;
  const pavee = poserLesSols(scene, [...((scene as SceneDeLaPartie).solsPoses?.poses ?? []), solPose({ terrain: { id: terrain } }, pose)]);
  return contactsGagnes(auteur, rounds, ctx, cat, (c, cible) => [
    uneFoisParDecision([c, cible], ['approche'], ctx, () => approcheDe(c, cible, scene, combatants, cat)), approcheDe(c, cible, pavee, combatants, cat),
  ]);
}

/** Les instruments d'une mesure (`Mesurage`) sous `ctx`. */
function mesurage(auteur: Combatant, sujet: Combatant, rounds: number, ctx: OpEvalCtx): Mesurage {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const adverse = adverseDe(auteur, sujet, ctx, cat);
  const durant: OpEvalCtx = { ...ctx, horizon: rounds, passifs: undefined };
  /** Ce que vaut au sujet d'être devenu `autre`. */
  const devenu = (autre: Combatant): number => surFichesFigees([auteur, sujet, adverse, autre], () =>
    ecartDesFiches(auteur, adverse, { c: sujet, port: uneFoisParFiche(sujet, ['port'], cat, () => portHorsDuCoup(sujet, cat)) }, { c: autre, port: portHorsDuCoup(autre, cat) }, rounds, ctx, cat, { auxTests: true }));
  const sur = (qui: Combatant): OpEvalCtx => (qui === sujet ? durant : { ...durant, refEnemy: sujet });
  return {
    auteur, sujet, adverse, rounds, cat, juge: ctx.sourceSpellId, arrivee: ctx.arrivee ?? 0, horsDeSaZone: !!ctx.horsDeSaZone, fois: ctx.fois ?? 1, perdues: ctx.touche?.woundsDealt ?? 0,
    acheveAuCombat: entreeDe('spells', ctx.sourceSpellId, cat)?.duration?.kind === 'rounds',
    attendu: (f, parDR) => finite(formulaExpectation(f, auteur, cat, sujet, ctx.indice, ctx.stacks), 0) + slBonus(drs, parDR),
    auVehicule: (f) => valeurAuVehicule(f, auteur, sujet, drs, cat),
    coup: (de, sur, sorte) => meilleurCoup(de, sur, cat, { sorte, nu: ctx.coupNu }),
    action: (sorte) => mesureDesFiches(sujet, adverse, ['action', sorte, ctx.coupNu, ctx.sourceSpellId], cat, () => actionParRound(sujet, adverse, ctx, cat, sorte)),
    degats: (op) => damageOpOutput(op, auteur, sujet, cat, drs, ctx.indice, entreeDe('spells', ctx.sourceSpellId, cat), ctx.stacks),
    desOps: (ops, qui = sujet, fois = ctx.fois) => bienfaitDesOps(auteur, qui, ops, { ...sur(qui), fois }),
    desPassifs: (passifs, qui = sujet) => bienfaitDesOps(auteur, qui, passifs, { ...sur(qui), passifs: true }),
    surLaFiche: (op) => gainDeLaFiche(auteur, sujet, [{ op, rounds }], [], ctx, cat),
    duFlow: (flow, on, cible, blessures = 0, fois = ctx.fois) => bienfaitDuFlow(sujet, flow, on, cible, { ...durant, refEnemy: adverse, fois, ...faitsDeLaFrappe(Math.ceil(blessures), sujet) }),
    inspire: (id) => (ctx.combatants ?? [adverse]).some((c) => effectivelyHostile(c, sujet) && !isOutOfAction(c, cat) && fearSourceFor(sujet, sourceCombattant(c), undefined, cat)?.kind === id),
    montrePar: ({ test: _test, ...op }) => {
      const voyant = { ...sujet, passifsProjetes: [...sujet.passifsProjetes ?? [], { op }] } as Combatant;
      return (ctx.combatants ?? [adverse]).find((c) => effectivelyHostile(c, sujet) && !isOutOfAction(c, cat) && !apercoit(sujet, c, cat, 'adversaire') && apercoit(voyant, c, cat, 'adversaire'));
    },
    reussite: (test, jeteur, difficulty) => chanceDuTest(test, jeteur, auteur, difficulty, cat),
    reussiteDuFlow: (test, jeteur) => {
      const { joue, difficulty } = resoudreFlowTest(test, { cc: ceQueLitUneCondition(jeteur, auteur, drs, ctx, cat), sujet: jeteur, catalogue: cat });
      return joue ? chanceDuTest(test, jeteur, auteur, difficulty, cat) : 1;
    },
    tient: (si, qui = sujet) => evalCondition(si, ceQueLitUneCondition(qui, auteur, drs, ctx, cat), cat),
    dansLeNoir: () => ctx.lieu?.duCorps(sujet).eclairage === 'noir',
    partCoulee: () => (estNavire(sujet, cat) ? partCoulee(sujet, ctx, cat) : undefined),
    equipage: () => (ctx.combatants ?? []).filter((c) => c.id !== sujet.id && sujet.crewIds?.includes(c.id) && !isOutOfAction(c, cat)),
    invocation: (op) => summonValue(op, auteur, ctx, cat),
    dissipee: (op) => {
      const vises = sortsQueDissipe(op, sujet, cat);
      if (!vises.length && !op.prieres) return 0;
      const libere = structuredClone(sujet);
      for (const { spellId, casterId } of vises) dissipateSpell([libere], spellId, casterId, [], cat);
      if (op.prieres) dissiperLesPrieres(libere, [], cat);
      return devenu(libere);
    },
    mutationAttendue: (op) => uneFoisParDecision([auteur, sujet, adverse], ['mutation', op, rounds, ctx.sourceSpellId], ctx, () => {
      const deLaTable = (table: string): number => mutationTableRows(table, cat).reduce((n, r) => {
        const sousTable = mutationSubTableFor(table, garanti(mutationById(r.id, cat), r.id, 'mutation de la rangée'), cat);
        return n + partDesFaces(r, mutationTableDie(table, cat)) * (sousTable ? deLaTable(sousTable)
          : devenu(cloneSousLesOps(sujet, [{ ...op, table: { id: table } } as GameOp], undefined, cat, { auteur, rounds }, (de) => Math.min(r.min, de.n * de.sides))));
      }, 0);
      if (op.table) return deLaTable(op.table.id);
      const { entries, die } = natureDeMutationDe(sujet.species, cat);
      return entries.reduce((n, r) => n + partDesFaces(r, die) * deLaTable(mutationTableIdFor(mutationKindFor(sujet.species, r.min, cat), undefined, cat)), 0);
    }),
    objet: ctx.objet,
    routePar: (terrain) => contactsParLeSol(auteur, terrain, rounds, ctx, cat),
    routeParLaPorte: () => contactsParLaPorte(auteur, rounds, ctx, cat),
    prevoitPourLui: () => {
      const voit = (c: Combatant): boolean => !!ctx.lieu?.duCorps(c, { lanceur: adverse }).regarde({ vers: 'caster' });
      return voit(auteur) && !voit(sujet);
    },
  };
}

/** Le bienfait, pour `porteur`, du Flow qu'il joue : sur lui-même (`soi`), ou contre `cible` (`victime`), dont le mal est son
 *  gain ; chaque issue à sa chance. */
const bienfaitDuFlow = (porteur: Combatant, flow: Flow, on: 'soi' | 'victime', cible: Combatant, ctx: OpEvalCtx): number =>
  issuesDeLaManoeuvre({ effects: [{ on, flow }] }, porteur, cible, elanDe(porteur), catalogueDu(ctx), ctx).reduce((n, { poids, ops }) =>
    n + poids * parSujet(ops).reduce((k, { sujet, ops: siennes }) => k + (on === 'victime' && sujet.id !== porteur.id ? -1 : 1) * bienfaitDesOps(porteur, sujet, siennes, ctx), 0), 0);

/** Les ops attendues `ops`, rangées par qui les subit. */
function parSujet(ops: readonly OpAttendue[]): { sujet: Combatant; ops: GameOp[] }[] {
  const rangs = new Map<string, { sujet: Combatant; ops: GameOp[] }>();
  for (const { op, sujet } of ops) rangs.set(sujet.id, { sujet, ops: [...(rangs.get(sujet.id)?.ops ?? []), op] });
  return [...rangs.values()];
}

const venu = ({ camp = 'lanceur' }: Extract<GameOp, { op: 'summon' }>): number => ({ lanceur: 1, adverse: -1, neutre: 0 })[camp];
/** L'op ne laisse-t-elle à l'invoqué qu'un ordre, après quoi il disparaît ? LDB 50 l.43 ; ADE3 64 l.23 */
const ordreUnique = (op: GameOp): boolean => op.op === 'donnerUnOrdre' && !!op.once;
/** Ce que vaut à l'auteur la créature qu'invoque l'op, à l'espérance des Tests qui lui sont imposés à sa venue (`auxInvoques`), en moins
 *  quand elle le combat : ses Blessures et la moitié de son coup, son seul coup quand elle n'obéit qu'une fois. LDB 50 l.43 */
function valeurDeLInvoque(op: Extract<GameOp, { op: 'summon' }>, invoque: Combatant, caster: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const coup = bestAttackEV(invoque, ctx.refEnemy, cat), fiche = (invoque.wounds?.max ?? 6) + 0.5 * coup;
  const venue = venu(op) === 1 && ctx.unSeulOrdre ? coup : venu(op) * fiche;
  if (venu(op) === 1 || !ctx.auxInvoques?.length) return venue;
  return issuesDeLaManoeuvre({ effects: ctx.auxInvoques.map(({ flow }) => ({ on: 'victime', flow })) }, caster, invoque, elanDe(caster), cat, ctx)
    .reduce((n, { poids, ops }) => n + poids * (!ops.some((o) => o.op.op === 'allegeance' && !o.duLanceur) ? venue : ops.some((o) => ordreUnique(o.op)) ? coup : fiche), 0);
}

/** Valeur d'une INVOCATION ≈ `count ×` celle de la créature invoquée (`valeurDeLInvoque`). Sa fiche sort de `spawnEnemy` (déterministe sans extras) ; une réf qui ne
 *  se résout pas vaut un proxy borné. */
function summonValue(op: Extract<GameOp, { op: 'summon' }>, caster: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const drs = drsAttendus(ctx);
  const parDR = op.countParDR && { ...op.countParDR, amount: valeurAuDR(op.countParDR.amount, caster, drs, cat) };
  const count = Math.max(1, Math.round(finite(valeurAuxDes(op.count, caster, deMoyen, cat, undefined, undefined, undefined, undefined, drs), 1)) + slBonus(drs, parDR));
  const caracteristiquesFixees = Object.fromEntries(Object.entries(op.characteristics ?? {}).map(([k, f]) => [k, valeurSansTirage(f, caster, cat)]));
  try {
    const c = spawnEnemy({ ref: op.creature.id }, '__ai-eval__', { x: 0, y: 0 }, sourceSansDe, { caracteristiquesFixees }, cat);
    return count * valeurDeLInvoque(op, c, caster, ctx, cat);
  } catch (e) {
    if (e instanceof RefIrresoluble) return venu(op) * count * 6;
    throw e;
  }
}

/**
 * Valeur (≥0, échelle « Blessures-équivalent ») d'UNE op bien placée sur `subject` (un ennemi pour les dégâts et le contrôle, un
 * allié ou soi pour le soin et le renfort) : le mal d'une op hostile, le bienfait de toute autre (`bienfaitDesOps`).
 */
export function opValue(op: GameOp, caster: Combatant, subject: Combatant, ctx: OpEvalCtx): number {
  const bienfait = bienfaitDesOps(caster, subject, [op], ctx);
  return Math.max(0, opIsDamage(op) || opIsHostileControl(op, catalogueDu(ctx)) ? -bienfait : bienfait);
}

/** Chance estimée de gagner un Test opposé, sur les deux valeurs testées. */
export const chanceDeLOppose = (attaque: number, defense: number): number =>
  !Number.isFinite(attaque) || !Number.isFinite(defense) ? 0.5 : Math.max(0.1, Math.min(0.95, 0.5 + (attaque - defense) / 200));

/** La chance approchée qu'un contact de `auteur`, sans arme, passe la meilleure défense de `cible`. LDB 46 l.103-105 */
const chanceAuContact = (auteur: Combatant, cible: Combatant, cat: Catalogue): number =>
  chanceDeLOppose(effectiveChar(auteur, 'capacite-de-combat', cat), Math.max(effectiveChar(cible, 'capacite-de-combat', cat), effectiveChar(cible, 'agilite', cat)));

/** Le Test `sujet` de `c` à `difficulty`, tel que son jet le lit : sa cible, ses États, ses effets et `plus` compris, et ce que sa
 *  fiche y apporte (`modulationDeLaFiche`, `null` si elle l'impose raté). */
function testAttendu(c: Combatant, sujet: SujetContextualise, difficulty: Difficulty, cat: Catalogue, plus: { points?: number; dr?: number } = {}): { cible: Cible; modulation: ModulationDuJet | null } {
  const teste = designeGaranti(sujet, c.id);
  const etats = { ...contexteDesEtats(c, sujet, undefined, cat), skill: sujet.skill?.id };
  const cible = cibleDuTesteur(c, sujet, difficulty, cat, { ...plus, valeur: rawCombatTestBase(c, sujet, undefined, cat) + combatTestPenalty(c, etats, cat) });
  return { cible, modulation: modulationDeLaFiche(c, { teste, ...contexteDuJet(sujet) }, cible, cat) };
}

/** L'aisance d'un Test attendu, en part de réussite, chaque DR et chaque Avantage au jet comptés pour dix points ; aucune à celui
 *  que la fiche impose raté. */
const aisance = ({ cible, modulation }: ReturnType<typeof testAttendu>): number =>
  (modulation ? cible.valeur / 100 + (cible.dr + modulation.dr + (modulation.reussite ?? 0) + modulation.solde) / 10 : 0);

/** La chance que le Test `ft` de `jeteur`, sous l'auteur du Flow, soit réussi (`testAttendu`) : au DR exigé
 *  (`probabiliteDeReussite`), ou, opposé à l'auteur, approchée (`chanceDeLOppose`). */
export function chanceDuTest(ft: TestAJauger, jeteur: Combatant, auteur: Combatant, difficulty: Difficulty, cat: Catalogue): number {
  if (ft.opposed) {
    const { attacker, attackerSkill, drDeLAttaquant, value: valeur } = ft.opposed;
    const contre = { characteristic: attacker, skill: attackerSkill };
    const accorde = drDeLAttaquant === undefined ? 0 : valeurAuDR(drDeLAttaquant, auteur, drsMedians(cat), cat);
    const face = (c: Combatant, sujet: SujetContextualise, autre: SujetContextualise, dr?: number): number =>
      100 * aisance(testAttendu(c, { ...sujet, contexte: sujet.contexte ?? contexteDeQuiSOppose(autre, cat).contexte ?? 'oppose' }, difficulty, cat, { dr }));
    return chanceDeLOppose(face(jeteur, ft, contre), valeur === undefined ? face(auteur, contre, ft, accorde) : valeur + 10 * accorde);
  }
  const accordes = (ft.drAjoutes ?? []).filter(({ when }) => !when || evalCondition(when, combatConditionCtx(jeteur, { caster: auteur, catalogue: cat }), cat)).reduce((n, { dr }) => n + dr, 0);
  const { cible, modulation } = testAttendu(jeteur, ft, difficulty, cat, { points: elanDuTestDeCombat(jeteur, ft, cat).reduce((n, l) => n + l.value, 0), dr: accordes });
  return modulation ? probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulation, ft.drRequis ?? 0) : 0;
}

/** `f`, ses Conditions de tête jugées sous `cc`, celles d'un Test imbriqué laissées à son issue. */
const sousLIssue = (f: Flow, cc: ConditionCtx, cat: Catalogue): Flow =>
  f.kind === 'sequence' ? { ...f, etapes: f.etapes.map((e) => sousLIssue(e, cc, cat)) } : f.kind === 'si' ? sousLIssue(brancheOuverte(cc, cat)(f as FlowDeSort) as Flow, cc, cat) : f;

/** Les issues du Test `ft` de `jeteur` opposé au jet réussi d'`auteur`, une par DR net, à sa part des dizaines des deux dés ;
 *  `chocDR` : le DR que le jet gardé y gagne (`drBonusDeLAttaquant`). SWC 05 l.125-135 */
function issuesDeLOppose(ft: FlowTest & Pick<Required<FlowTest>, 'opposed'>, jeteur: Combatant, auteur: Combatant, cc: ConditionCtx, chocDR: number, cat: Catalogue): { net: number; gagne: boolean; poids: number }[] {
  const { attacker, attackerSkill, drBonusDeLAttaquant, value: valeur } = ft.opposed;
  const sien = testValue(jeteur, ft, undefined, cat), adverse = valeur ?? testValue(auteur, { characteristic: attacker, skill: attackerSkill }, undefined, cat);
  const duJeteur = ft.deImpose && evalCondition(ft.deImpose.when, cc, cat) ? [ft.deImpose.de / 10] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const reussies = Array.from({ length: Math.max(1, Math.floor(adverse / 10)) }, (_, d) => d);
  const parts = new Map<number, number>();
  for (const a of reussies) for (const d of duJeteur) {
    const net = Math.floor(sien / 10) - d - (Math.floor(adverse / 10) - a + (drBonusDeLAttaquant ? chocDR : 0));
    parts.set(net, (parts.get(net) ?? 0) + 1 / (reussies.length * duJeteur.length));
  }
  return [...parts].map(([net, poids]) => ({ net, gagne: net > 0 || (net === 0 && sien > adverse), poids }));
}

/** L'automate paie-t-il de la Chance d'`auteur` l'`option` d'un choix joué sur `cible` : il en a les `points`, et sa valeur
 *  mesurée, ce qui nuit aux siens en moins, passe celle de `repli`, l'option d'office. Un héros la garde à son joueur. #7492 ; LDB 17 l.21 */
export function vautSaChance(option: { flow?: Flow }, repli: { flow?: Flow }, points: number, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): boolean {
  if (!reserveALIA(auteur) || valeurDeLaReserve(auteur, 'fortune') < points || chanceInterdite(auteur, undefined, cat)) return false;
  const adversaires = [cible, ...adversairesEngages({ active: auteur, battle: { combatants: plateau.combatants ?? [] } }, cat), ...(plateau.combatants ?? [])];
  const ctx: OpEvalCtx = { ...toutLEffet(plateau), catalogue: cat, refEnemy: adversaires.find((c) => effectivelyHostile(auteur, c) && !isOutOfAction(c, cat)) ?? null, horizon: HORIZON_DE_BENEFICE };
  const mesure = valeurDesAttendues(auteur, ctx);
  const valeur = (flow: Flow | undefined): number => (flow ? issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow }] }, auteur, cible, elan, cat, plateau) : [])
    .reduce((n, { poids, ops }) => n + poids * mesure(ops.map((o) => ({ ...o, defavorable: true }))), 0);
  return valeur(option.flow) > valeur(repli.flow);
}

/** Les points de Destin ou de Détermination de `payeur`, dont se paie `cout` (`deSaReserve`). */
const reserveDuCout = (payeur: Combatant, cout: CoutDuChoix | undefined): number => (cout?.en === 'fate' ? payeur.fate ?? 0 : determinationDe(payeur));

/** Une branche de `flow` lit-elle le DR du Test qui l'ouvre ? */
const litLeDRDuTest = (flow: Flow): boolean =>
  !walkFlow(flow, (n) => (n.kind === 'si' && n.condition.kind === 'slThreshold' && n.condition.de === undefined ? 'stop' : undefined));

/** La Formule `f`, le DR du Test qu'elle lit compté à l'échec médian ; ce que joue plus tard un Flow ou un passif n'en lit rien. */
const formuleDEchec = (f: unknown): unknown => {
  if (!f || typeof f !== 'object' || 'kind' in f || 'op' in f || 'trigger' in f) return f;
  if ('dr' in f && f.dr === true) return -MED_DR;
  return Array.isArray(f) ? f.map(formuleDEchec) : Object.fromEntries(Object.entries(f).map(([k, v]) => [k, formuleDEchec(v)]));
};

/** Une branche d'échec, ses parts par DR d'échec comptées en DR, au DR médian de l'IA. */
const auDRDeLEchec = memoParIdentite((echec: Flow): Flow => reecrireLesOps(echec, (op) =>
  Object.fromEntries(Object.entries(op).map(([k, v]) => [k, (v as PerSL | undefined)?.enCasDEchec ? { ...v, enCasDEchec: false } : formuleDEchec(v)])) as GameOp) as Flow);

/** Les branches que l'IA attend d'un nœud du Flow d'`auteur` joué sur `cible` : la Condition jugée, le Test à sa chance, la
 *  première option admise d'un choix que ses `elan` ou sa Détermination paient, ou que sa Chance paie (`vautSaChance`), et qui n'exige aucun
 *  autre prix, la dernière à défaut. #7491 */
function branchesAttendues(n: Exclude<NoeudABranches, { kind: 'pourChaque' | 'repartition' }>, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): BrancheOuverte[] {
  // EW 18 l.9
  if (n.kind === 'quantite') {
    const defaut = Math.round(valeurAuVehicule(n.defaut, auteur, cible, drsMedians(cat), cat));
    return [{ flow: lierLesTirages({ choisie: { tire: n.tire, de: defaut }, puis: n.puis }, () => defaut).puis, poids: 1 }];
  }
  if (n.kind === 'choix') {
    const payable = (option: (typeof n.options)[number]): boolean => {
      const points = option.cout?.points ?? 0;
      const payeur = n.par ? cible : auteur;
      const reserve = deSaReserve(option.cout) ? reserveDuCout(payeur, option.cout) : elan;
      return !option.price && typeof points === 'number'
        && (option.cout?.en === 'fortune' ? vautSaChance(option, optionDOffice(n.options), points, auteur, cible, elan, plateau, cat) : points <= reserve);
    };
    return [{ flow: optionsAdmises(n.options, auteur, cible, cat, plateau.lieu).find(payable)?.flow, poids: 1 }];
  }
  if (n.kind === 'repeter') return [{ flow: { kind: 'sequence', etapes: passagesDuFlow(n, valeurAuDR(n.fois, auteur, drsMedians(cat), cat)) }, poids: 1 }];
  const cc = ceQueLitUneCondition(cible, auteur, { ...drsMedians(cat), ...plateau.touche }, plateau, cat);
  if (n.kind === 'si') return [{ flow: evalCondition(n.condition, cc, cat) ? n.alors : n.sinon, poids: 1 }];
  const jeteur = jeteurDuTest(n.test, cible, auteur);
  const { joue, difficulty } = resoudreFlowTest(n.test, { cc, sujet: jeteur, catalogue: cat });
  if (!joue) return [{ flow: undefined, poids: 1 }];
  const { opposed } = n.test, duSien = jeteur.id === auteur.id;
  if (opposed && (opposed.drBonusDeLAttaquant || litLeDRDuTest(n.reussite) || litLeDRDuTest(n.echec))) {
    const coque = vehiculeDeBord(plateau.combatants ?? [], auteur, cat);
    const chocDR = coque ? hullNavalTraits(coque, cat).reduce((somme, { id }) => somme + (entreeDe('navalTraits', id, cat)?.choc?.drDuConducteur ?? 0), 0) : 0;
    return issuesDeLOppose({ ...n.test, opposed }, jeteur, auteur, cc, chocDR, cat)
      .flatMap(({ net, gagne, poids }) => {
        const lue = { ...cc, issue: issueDeMarge(net) };
        return [{ flow: sousLIssue(n.reussite, lue, cat), poids: gagne ? poids : 0, defavorable: !duSien }, { flow: sousLIssue(n.echec, lue, cat), poids: gagne ? 0 : poids, defavorable: duSien }];
      });
  }
  const chance = chanceDuTest(n.test, jeteur, auteur, difficulty, cat);
  const echec = auDRDeLEchec(litLeDRDuTest(n.echec)
    ? reecrireFlow(n.echec as FlowDeSort, brancheOuverte(ceQueLitUneCondition(cible, auteur, { ...drsMedians(cat), ...plateau.touche, issue: issueDeMarge(-MED_DR) }, plateau, cat), cat)) as Flow : n.echec);
  return [{ flow: n.reussite, poids: chance, defavorable: !duSien }, { flow: echec, poids: 1 - chance, defavorable: duSien }];
}

/** Une op qu'une issue joue, sur son sujet, sous un Flow qui vise `cible` ; `defavorable` : dans une branche qui dessert
 *  l'auteur ; `duLanceur` : de la passe de l'auteur. */
interface OpAttendue { op: GameOp; sujet: Combatant; cible: Combatant; defavorable: boolean; duLanceur: boolean }

/** Les Blessures espérées des frappes que `op` accorde sous une manœuvre d'`auteur` contre `cible` : celles de `sujet`, ou de
 *  chacun du bord de l'auteur, à la meilleure arme de mêlée tenue ou à celle du catalogue, ou de son véhicule, à son arme de
 *  `choc` ; sur le jet de l'auteur, la touche est acquise. Une riposte (`sujet` autre que l'auteur, hors `frappeurs`) compte en
 *  moins. SWC 05 ; HEPG 30 ; TOS 29 */
function valeurDesFrappes(op: Extract<GameOp, { op: 'grantFreeAttack' }>, auteur: Combatant, { sujet, cible }: Pick<OpAttendue, 'sujet' | 'cible'>, { combatants = [], aSonAction = () => true, choc }: Pick<OpEvalCtx, 'combatants' | 'aSonAction' | 'choc'>, cat: Catalogue): number {
  const bord = op.frappeurs || op.weapon === 'choc' ? bordDe(combatants, auteur, cat) : undefined;
  if (op.weapon === 'choc') return bord && choc && effectivelyHostile(auteur, cible) ? finite(blessuresDUneTouche({ ...bord.vehicule, size: cible.size }, cible, choc, 0, cat), 0) : 0;
  const frappeurs = (op.frappeurs ? ((op.frappeurs === 'attelage' ? bord?.betes : bord?.gens) ?? []).filter((c) => !isOutOfAction(c, cat)) : [sujet]).filter((c) => !op.sansAction || aSonAction(c));
  const riposte = !op.frappeurs && sujet.id !== auteur.id;
  const vise = riposte ? auteur : cible;
  if (!effectivelyHostile(auteur, riposte ? sujet : cible)) return 0;
  const supplement = supplementDeLaFrappe(op, auteur, cat);
  const duCatalogue = typeof op.weapon === 'object' ? gabaritDObjet(op.weapon.objet.id, undefined, undefined, cat) : null;
  const espere = (c: Combatant): number => Math.max(0, ...(duCatalogue ? [profilDArmeDuGabarit(duCatalogue, cat)] : c.weapons).filter((w) => w.type === 'melee').map((w) => {
    const arme = armeSousLaConsequence({ ...w, ...(op.enCharge ? { enCharge: true as const } : {}) }, supplement);
    return finite(op.surLeJetDeLAuteur ? blessuresDUneTouche(c, vise, arme, 0, cat) : expectedDamage(c, vise, arme, { kind: 'melee' }, cat), 0);
  }));
  const total = frappeurs.reduce((n, c) => n + espere(c), 0);
  return riposte ? -total : total;
}

/** Le plateau où l'IA cherche les adversaires d'un nœud `pourChaque`, et les faits que lisent les Conditions. */
type PlateauDeLIA = Pick<OpEvalCtx, 'combatants' | 'scene' | 'lieu' | 'touche'>;

/** Les adversaires que le nœud `pourChaque` `n` d'`auteur` atteint : les Engagés, ou les meilleurs que son choix désigne
 *  (`parValeurAttendue`), au DR médian. HEPG 30 */
function visesParLeNoeud(n: Extract<Flow, { kind: 'pourChaque' }>, auteur: Combatant, cible: Combatant, { combatants = [], scene = null, lieu }: PlateauDeLIA, cat: Catalogue): Combatant[] {
  if (typeof n.who !== 'object') return adversairesEngages({ active: auteur, battle: { combatants } }, cat).filter((c) => !isOutOfAction(c, cat));
  const { count: nombre, range: portee, ...qui } = n.who.auChoix;
  const quantite = (f: Formula): number => Math.max(0, Math.round(valeurAuxDes(f, auteur, deMoyen, cat, undefined, undefined, undefined, undefined, drsMedians(cat))));
  const designables = adversairesADesigner({ scene, combatants, voile: SANS_VOILE }, auteur, { ...qui, portee: portee === undefined ? undefined : quantite(portee) }, cible, cat);
  return [...(qui.autourDeLaCible ? [cible] : []), ...parValeurAttendue(n.faire, auteur, designables, { catalogue: cat, combatants, scene, lieu }).slice(0, quantite(nombre))];
}

/** Les `candidats` de la meilleure à la moins bonne valeur attendue du sous-Flow `faire` d'`auteur` joué contre chacun. */
export function parValeurAttendue(faire: Flow, auteur: Combatant, candidats: readonly Combatant[], ctx: PlateauDeLIA & Pick<OpEvalCtx, 'catalogue'>): Combatant[] {
  const cat = catalogueDu(ctx);
  return candidats.map((c) => {
    const mesure = valeurDesAttendues(auteur, { ...ctx, refEnemy: c, horizon: HORIZON_DE_BENEFICE });
    const issues = issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow: faire }] }, auteur, c, elanDe(auteur), cat, ctx);
    return { c, valeur: issues.reduce((n, { poids, ops }) => n + poids * mesure(ops), 0) };
  }).sort((x, y) => y.valeur - x.valeur).map(({ c }) => c);
}

/** Ce que lit d'une manœuvre sa valeur attendue ; un geste offert n'en porte que les effets, sans prix. */
type ManoeuvrePesee = Pick<ManeuverDef, 'defense' | 'stat' | 'coutEnAvantage' | 'modeDAvantage'> & { effects?: readonly { on?: NonNullable<ManeuverDef['effects']>[number]['on']; flow: Flow }[] };

/** Ce que l'IA attend de la manœuvre `def` jouée par `auteur` sur `cible` (lui-même sur soi), `elan` lui restant une fois le
 *  prix payé : chaque issue, à sa chance ; `plateau`, d'où `pourChaque` tire les adversaires Engagés ou désignés. #7491 */
export function issuesDeLaManoeuvre(def: Pick<ManoeuvrePesee, 'effects'>, auteur: Combatant, cible: Combatant, elan: number, cat: Catalogue, plateau: PlateauDeLIA = {}): { poids: number; ops: OpAttendue[] }[] {
  return (def.effects ?? []).reduce<{ poids: number; ops: OpAttendue[] }[]>((debuts, e) => {
    const vise = e.on === 'soi' ? auteur : e.on === 'sonVehicule' ? vehiculeDeBord(plateau.combatants ?? [], auteur, cat) : cible;
    if (!vise) return debuts;
    // La cible de chaque nœud d'un sous-Flow joué contre un adversaire Engagé. HEPG 30
    const sousFlow = new Map<object, Combatant>();
    const contre = (adversaire: Combatant, faire: Flow): Flow => {
      const flow = structuredClone(faire);
      walkFlow(flow, (n) => { sousFlow.set(n.kind === 'effet' ? n.effet : n, adversaire); return undefined; });
      return flow;
    };
    const branchesDe = (n: Parameters<typeof branchesAttendues>[0]): BrancheOuverte[] => {
      const adversaire = sousFlow.get(n);
      const branches = branchesAttendues(n, auteur, adversaire ?? vise, elan, plateau, cat);
      return adversaire ? branches.map((b) => (b.flow ? { ...b, flow: contre(adversaire, b.flow) } : b)) : branches;
    };
    const suites = issuesDuFlow(tiragesAttendus(e.flow, auteur, vise, cat), (n) => (n.kind === 'pourChaque'
      ? [{ flow: { kind: 'sequence', etapes: visesParLeNoeud(n, auteur, vise, plateau, cat).map((c) => contre(c, n.faire)) }, poids: 1 }]
      : n.kind === 'repartition' ? repartitionHorsDuLancer() : branchesDe(n)));
    return debuts.flatMap((d) => suites.map((s) => ({
      poids: d.poids * s.poids,
      ops: [...d.ops, ...s.feuilles.flatMap(({ effet, defavorable }) => {
        const sienne = sousFlow.get(effet) ?? vise;
        return effet.ops.map((op) => ({ op, sujet: effet.on === 'caster' ? auteur : sienne, cible: sienne, defavorable, duLanceur: effet.on === 'caster' }));
      })],
    })));
  }, [{ poids: 1, ops: [] }]);
}

/** La valeur attendue de la manœuvre `def` d'`auteur` sur les `cibles` qu'elle atteint, l'unité d'`opValue` : la somme de
 *  leurs issues à leur chance, moins le tort fait aux siens (`tortAuxSiens`) et l'Avantage qu'elle coûte. Une op nuisible au camp de l'auteur compte en moins dans une branche qui le dessert, et
 *  pour rien ailleurs (#6035) ; une frappe accordée, son espérance (`valeurDesFrappes`). `elan` : son Avantage dépensable ; `indice` : celui de la manœuvre. #7491 */
export function valeurDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number }): number {
  const cat = catalogueDu(ctx);
  const prix = prixSurLElan(def, ctx.elan);
  return attenduDeLaManoeuvre(def, auteur, cibles, ctx.elan - prix, ctx, valeurDesAttendues(auteur, ctx)) - tortAuxSiens(def, auteur, cibles, ctx) - valeurDeLElan(auteur, prix, ctx, cat);
}

/** Ce que valent pour `auteur` les ops d'une issue (`OpAttendue`), l'unité d'`opValue` : les frappes accordées à leur espérance,
 *  et, sur chacun, le bienfait des autres jouées ensemble, compté en moins sur un adversaire. */
const valeurDesAttendues = (auteur: Combatant, ctx: OpEvalCtx) => (ops: readonly OpAttendue[]): number => {
  const cat = catalogueDu(ctx);
  const nuit = (op: GameOp): boolean => opIsDamage(op) || opIsHostileControl(op, cat);
  const frappes = ops.reduce((n, { op, ...o }) => n + (op.op === 'grantFreeAttack' && !ctx.degatsSeuls ? valeurDesFrappes(op, auteur, o, ctx, cat) : 0), 0);
  const mesurees = ops.filter(({ op, sujet, defavorable }) => op.op !== 'grantFreeAttack' && (defavorable || effectivelyHostile(auteur, sujet) || !nuit(op)));
  return parSujet(mesurees).reduce((n, { sujet, ops: siennes }) => n + (effectivelyHostile(auteur, sujet) ? -1 : 1) * bienfaitDesOps(auteur, sujet, siennes, ctx), frappes);
};

/** La somme de `mesure` sur les ops que la manœuvre `def` d'`auteur` joue sur chacune des `cibles`, chaque issue à sa chance,
 *  et chaque touche à celle de passer la défense qu'elle rencontre. */
function attenduDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], elan: number, ctx: OpEvalCtx, mesure: (ops: readonly OpAttendue[]) => number): number {
  const cat = catalogueDu(ctx);
  return cibles.reduce((total, cible) => total + (def.defense && def.stat ? chanceAuContact(auteur, cible, cat) : 1)
    * issuesDeLaManoeuvre(def, auteur, cible, elan, cat, ctx).reduce((n, { poids, ops }) => n + poids * mesure(ops), 0), 0);
}

/** Le tort attendu (`malDesOps`) que la manœuvre `def` d'`auteur` fait à ceux des siens qu'elle atteint parmi `cibles`, hors
 *  de lui-même. CRB 115 l.374 */
function tortAuxSiens(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number }): number {
  const siens = cibles.filter((c) => c.id !== auteur.id && !effectivelyHostile(auteur, c));
  return attenduDeLaManoeuvre(def, auteur, siens, ctx.elan - prixSurLElan(def, ctx.elan), ctx, (ops) => parSujet(ops).reduce((n, { sujet, ops: siennes }) => n + (sujet.id === auteur.id ? 0 : malDesOps(auteur, sujet, siennes, { ...ctx, refEnemy: null })), 0));
}

/** Ce que coûte à `c` la perte de `avantage` : la frappe espérée qu'il lui retire, sur l'horizon d'un buff. */
function valeurDeLElan(c: Combatant, avantage: number, ctx: OpEvalCtx, cat: Catalogue): number {
  if (avantage <= 0) return 0;
  const sans = structuredClone(c);
  poserLElan(sans, Math.max(0, elanDe(c) - avantage));
  return ctx.horizon * Math.max(0, bestAttackEV(c, ctx.refEnemy, cat) - bestAttackEV(sans, ctx.refEnemy, cat));
}

/** La probabilité, déterministe, que le Sort `spell` de `caster` passe les Tests que sa cible lui oppose : celui de Contact
 *  (`testDuContact`), la Capacité de Combat du lanceur contre la meilleure de la CC et de l'Agilité de la cible, ou seule
 *  quand il est simple ; et la résistance de la cible (`opposed`), une chance sur deux tant que sa garde est ouverte, comme à
 *  `oppositionDue` (`contactDuSort.ts`). LDB 46 l.103-105 ; #6035 */
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): number {
  return chanceDeToucher(spell, caster, target, cat) * (resisteAuSort(spell, caster, target, cat, lieu) ? 0.5 : 1);
}

function resisteAuSort({ opposed }: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): boolean {
  return !!opposed && (!opposed.garde || !target || evalCondition(opposed.garde, combatConditionCtx(target, { caster, catalogue: cat }, lieu), cat));
}

function chanceDeToucher(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const test = target && testDuContact(caster, target, spell, cat);
  if (!test) return 1;
  return test === 'simple' ? Math.max(0.1, Math.min(0.95, effectiveChar(caster, 'capacite-de-combat', cat) / 100)) : chanceAuContact(caster, target, cat);
}

/** Le mal que les suites d'un Projectile sur `subject` font au camp adverse, moins celui qu'elles font au sien. LDB 48 l.252 ;
 *  CRB 071 l.207 ; CRB 070 l.443, l.467 ; LDB 47 l.340, l.509 */
function valeurDesSuites(caster: Combatant, spell: SpellData, subject: Combatant, suites: SuitesDeLaTouche, cat: Catalogue, lieu?: Lieu): number {
  const signe = (c: Combatant): number => (effectivelyHostile(caster, c) ? 1 : -FRIENDLY_FIRE_AVERSION);
  let total = suites.souffle ?? 0;
  if (spell.voisins) for (const v of suites.voisins ?? []) {
    const sort = sortDesVoisins(spell, spell.voisins);
    total += signe(v) * uneFoisParDecision([caster, v], ['mal', sort], { lieu }, () => spellTargetHarm(caster, v, sort, cat, undefined, lieu));
  }
  const chaine = spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'chain' }> => o.op === 'chain');
  if (!chaine || !suites.rebond) return total;
  const sauts = finite(formulaExpectation(chaine.maxBounces, caster, cat), 0);
  const touchees = [subject.id];
  for (let i = 0, de = subject, sort = spell; i < sauts; i++) {
    const blessuresRecues = Math.round(expectedSpellOutput(caster, de, sort, cat));
    const apres = { ...de, wounds: { ...de.wounds, current: Math.max(0, de.wounds.current - blessuresRecues) } };
    if (!evalCondition(chaine.when, combatConditionCtx(apres, { caster, blessuresRecues, catalogue: cat }, lieu), cat)) break;
    const suivante = suites.rebond(de, touchees);
    if (!suivante) break;
    sort = { ...sort, damage: valeurSansTirage(sort.damage ?? 0, caster, cat) + (chaine.degatsParSaut ?? 0) };
    total += signe(suivante) * expectedSpellOutput(caster, suivante, sort, cat);
    touchees.push(suivante.id);
    de = suivante;
  }
  return total;
}

/** Le Flow hors de ses répartitions, que le lanceur désigne au lancer (`valeurDesRepartitions`). */
const horsDesRepartitions = memoParIdentite((flow: FlowDeSort): FlowDeSort => reecrireFlow(flow, (n): FlowDeSort => (n.kind === 'repartition' ? EMPTY_FLOW : n)));

/** Ce que valent pour `caster` les répartitions de `flow`, désignées parmi `sujets`. */
function valeurDesRepartitions(caster: Combatant, flow: FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  let valeur = 0;
  if (flow) walkFlow(flow, (n) => {
    if (n.kind !== 'repartition') return undefined;
    if (n.effects) valeur += valeurDeLaRepartition(caster, { ...n, effects: n.effects }, sujets, ctx);
    return 'ignorer';
  });
  return valeur;
}

/** Les issues des effets `flow` de `caster` sur `sujet`, hors de ses répartitions. */
const issuesDesEffets = (caster: Combatant, sujet: Combatant, flow: FlowDeSort | undefined, ctx: OpEvalCtx): ReturnType<typeof issuesDeLaManoeuvre> =>
  issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow: horsDesRepartitions(flow ?? EMPTY_FLOW) as Flow }] }, caster, sujet, elanDe(caster), catalogueDu(ctx), ctx);

/** Le bienfait pour qui les subit des `issues` des effets de `caster` sur `sujet`, chacune à sa chance : ceux de leur `passe` de
 *  cible, ou de celle du lanceur. */
const bienfaitDesEffets = (caster: Combatant, sujet: Combatant, issues: ReturnType<typeof issuesDeLaManoeuvre>, ctx: OpEvalCtx, passe: 'cible' | 'lanceur'): number =>
  issues.reduce((n, { poids, ops }) => n + poids * bienfaitDesOps(caster, passe === 'lanceur' ? caster : sujet, ops.filter((o) => o.duLanceur === (passe === 'lanceur')).map((o) => o.op), ctx), 0);

/** Valeur des effets `flow` joués par `caster` sur `sujets`, ses ops « au lanceur » et ses répartitions comptées une fois : le
 *  bienfait de chacun, compté en moins sur un adversaire. #6035 */
function valeurDesEffets(caster: Combatant, flow: FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const opCtx: OpEvalCtx = { ...ctx, catalogue: catalogueDu(ctx) };
  const issues = sujets.map((s) => issuesDesEffets(caster, s, flow, opCtx));
  return sujets.reduce((n, s, i) => n + (effectivelyHostile(caster, s) ? -1 : 1) * bienfaitDesEffets(caster, s, issues[i], opCtx, 'cible'), valeurDesRepartitions(caster, flow, sujets, opCtx))
    + bienfaitDesEffets(caster, sujets[0] ?? caster, issues[0] ?? issuesDesEffets(caster, caster, flow, opCtx), opCtx, 'lanceur');
}

/** Les effets `flow` tels qu'une cible `sujet` désignée par `caster` les reçoit : ses choix tranchés, chaque `si` réduit à la
 *  branche qu'il joue. */
const effetsSurLaDesignee = (caster: Combatant, flow: FlowDeSort, sujet: Combatant, ctx: OpEvalCtx): FlowDeSort => {
  const cat = catalogueDu(ctx);
  const cc = ceQueLitUneCondition(sujet, caster, drsAttendus(ctx), ctx, cat);
  return reecrireFlow(garanti(effetsDecides(caster, flow, [sujet], ctx), 'repartition', 'effets sur la cible désignée'),
    brancheOuverte(cc, cat));
};

/** De `cibles`, celle où les effets `flow` d'une répartition valent le plus pour `caster`, la première à égalité ; aucune s'ils
 *  n'y valent rien. */
export function meilleureCible(caster: Combatant, flow: FlowDeSort, cibles: readonly Combatant[], ctx: OpEvalCtx): Combatant | undefined {
  const entier = toutLEffet(ctx);
  const mieux = maxBy(cibles, (c) => valeurDesEffets(caster, effetsSurLaDesignee(caster, flow, c, entier), [c], entier));
  return mieux && mieux.value > 0 ? mieux.item : undefined;
}

/** Combien de fois `lanceur` désigne, à la répartition `n` d'un lancer de DR `drs`. VDM 06 l.427 */
export function nombreDeDesignations(n: Pick<NoeudDeRepartition<unknown>, 'count' | 'parDR'>, drs: DrsDuCtx, lanceur: Combatant, cat: Catalogue): number {
  const referent = caracDuCombattant(lanceur, cat);
  return Math.floor(formulaExpectation(n.count ?? 0, lanceur, cat) + quantiteParDR(n.parDR, drs, referent, cat));
}

/** Valeur des désignations d'une répartition parmi `sujets` : la somme des meilleures valeurs marginales, chacune jugée sur la
 *  cible telle que les précédentes la laissent. */
function valeurDeLaRepartition(caster: Combatant, n: NoeudDeRepartition<unknown> & { effects: FlowDeSort }, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const total = nombreDeDesignations(n, drs, caster, cat);
  let restants = sujets.filter((s) => !n.parmi || evalCondition(n.parmi, combatConditionCtx(s, { ...drs, caster, catalogue: cat }, ctx.lieu), cat));
  let somme = 0;
  for (let rang = 0; rang < total; rang++) {
    const cible = meilleureCible(caster, n.effects, restants, ctx);
    if (!cible) break;
    const joues = effetsSurLaDesignee(caster, n.effects, cible, ctx);
    somme += valeurDesEffets(caster, joues, [cible], ctx);
    restants = [...restants.filter((s) => s !== cible), ...(n.distinctes ? [] : [cloneSousLesOps(cible, spellOps(joues, 'target'), undefined, cat, drs)])];
  }
  return somme;
}

/** De `options`, celle dont les effets (`flowDe`) valent le plus pour `caster` sur `sujets` ; à égalité, la première. */
export function meilleureOption<O>(caster: Combatant, options: readonly O[], flowDe: (o: O) => FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): O {
  const entier = toutLEffet(ctx);
  const valeur = (o: O): number => valeurDesEffets(caster, effetsDecides(caster, flowDe(o), sujets, entier), sujets, entier);
  return garanti(maxBy(options, valeur)?.item ?? options[0], 'choix', 'option ouverte');
}

const porteUnChoix = (flow: FlowDeSort): boolean => !walkFlow(flow, (n) => (n.kind === 'choix' ? 'stop' : undefined));

/** Les effets `flow`, chaque nœud `choix` réduit à la meilleure de ses options admises, ou à celle que prend la cible qui le
 *  tranche ; chacun jugé sur les `sujets` tels que les choix précédents d'une même séquence les laissent. */
function effetsDecides<F extends FlowDeSort>(caster: Combatant, flow: F | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): F | undefined {
  if (flow?.kind === 'sequence') {
    let courants = sujets;
    return { ...flow, etapes: flow.etapes.map((etape, i) => {
      const decidee = effetsDecides(caster, etape, courants, ctx) ?? EMPTY_FLOW;
      if (porteUnChoix(etape) && flow.etapes.slice(i + 1).some(porteUnChoix)) courants = courants.map((s) => cloneSousLesOps(s, spellOps(decidee, 'target'), undefined, catalogueDu(ctx), drsAttendus(ctx)));
      return decidee;
    }) } as F;
  }
  return flow && reecrireFlow(flow as FlowDeSort, (n) => {
    if (n.kind !== 'choix') return n;
    const admises = optionsAdmises(n.options, caster, sujets[0], catalogueDu(ctx), ctx.lieu);
    const payable = ({ cout }: (typeof admises)[number]): boolean => !deSaReserve(cout) || (typeof cout?.points === 'number' && cout.points <= reserveDuCout(sujets[0], cout));
    return (n.par && sujets[0] ? reponseDeLaCible(admises.filter(payable), caster, sujets[0]) : meilleureOption(caster, admises, (o) => o.flow, sujets, ctx)).flow ?? EMPTY_FLOW;
  }) as F;
}

/** Le sort `spell` sous les décisions de `caster` sur `sujets` (`effetsDecides`). */
const sortDecide = (caster: Combatant, spell: SpellData, sujets: readonly Combatant[], ctx: OpEvalCtx): SpellData =>
  ({ ...spell, effects: effetsDecides(caster, spell.effects, sujets, ctx) });

/** Les Rounds où les effets de `spell` comptent pour la décision : sa durée, `horizon` au plus ; un Sort instantané ne borne pas les
 *  siens. LDB 47 l.311 */
function horizonDuSort({ duration }: SpellData, caster: Combatant, horizon: number, cat: Catalogue): number {
  return duration?.kind === 'rounds' ? Math.min(horizon, Math.max(1, finite(formulaExpectation(duration.value, caster, cat), horizon))) : horizon;
}

/**
 * Valeur d'un SORT lancé à `placement` : `(effets signés + composante missile) × landProb × oppositionDiscount`, chaque op sur
 * qui elle vise (`caster` → le lanceur ; `target` → le(s) sujet(s) du placement). Pour une ZdE, somme sur `covered`. PUR,
 * déterministe.
 */
export function spellActionValue(caster: Combatant, sort: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  const targetSubjects = placement.kind === 'self' ? [caster]
    : placement.kind === 'unit' ? [placement.subject]
      : placement.covered;
  const spell = sortDeplie(caster, sort, targetSubjects[0] ?? null, cat, drsAttendus(ctx));
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id, horizon: horizonDuSort(spell, caster, ctx.horizon, cat), ...(targetSubjects[0] ? { objet: objetViseSur(caster, targetSubjects[0], spell, cat)?.uid } : {}), horsDeSaZone: ctx.horsDeSaZone ?? !targetSubjects.some((s) => s.id === caster.id) };
  const decide = sortDecide(caster, spell, targetSubjects, opCtx);
  const touches = targetSubjects.filter((s) => effectivelyHostile(caster, s))
    .reduce((n, s) => n + missileComponent(caster, s, decide, cat, drsAttendus(ctx)) + (ctx.degatsSeuls ? 0 : perteDeLObjetTenu(caster, s, decide, opCtx.horizon, cat)) + malDuDieu(caster, s, decide, opCtx, cat), 0);
  const frappe = targetSubjects[0] ? missileComponent(caster, targetSubjects[0], decide, cat, drsAttendus(ctx)) : 0;
  const raw = touches + valeurDesEffets(caster, decide.effects, targetSubjects, { ...opCtx, ...(targetSubjects[0] ? faitsDeLaFrappe(frappe, targetSubjects[0]) : {}) })
    + (placement.kind === 'unit' ? valeurDesSuites(caster, decide, placement.subject, placement, cat, ctx.lieu) : 0);
  const primary = targetSubjects[0] ?? null;
  return raw * ctx.landProb * oppositionDiscount(spell, caster, primary, cat, ctx.lieu);
}

/** Le bienfait pour `sujet` des effets que `spell` joue sur lui. */
function bienfaitSur(caster: Combatant, sujet: Combatant, spell: SpellData, ctx: OpEvalCtx, cat: Catalogue): number {
  const deplie = sortDeplie(caster, spell, sujet, cat, drsAttendus(ctx));
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id, horizon: horizonDuSort(spell, caster, ctx.horizon, cat) };
  return bienfaitDesEffets(caster, sujet, issuesDesEffets(caster, sujet, deplie.effects, opCtx), opCtx, 'cible');
}

/** Valeur NETTE d'une ZdE qui couvre `adverses` et `siens`, le lanceur compris : un Sort offensif vaut ce qu'il fait aux
 *  premiers et ce qu'il rend aux seconds, moins le mal qu'il leur fait (`spellTargetHarm`, `FRIENDLY_FIRE_AVERSION`) ; un Sort
 *  bénéfique vaut ce qu'il fait aux siens, moins ce qu'il rend aux adversaires. */
export function valeurNetteDeZone(caster: Combatant, spell: SpellData, adverses: Combatant[], siens: Combatant[], ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  if (!spellIsOffensive(spell, cat)) return spellActionValue(caster, spell, { kind: 'area', covered: [...siens, ...adverses] }, ctx);
  const decide = sortDecide(caster, spell, adverses, ctx);
  const surLesSiens = siens.reduce((n, a) => {
    const mal = finite(spellTargetHarm(caster, a, decide, cat, ctx.drDOption, ctx.lieu), 0);
    return n + (mal > 0 ? -FRIENDLY_FIRE_AVERSION * mal : Math.max(0, bienfaitSur(caster, a, decide, ctx, cat)));
  }, 0);
  return spellActionValue(caster, decide, { kind: 'area', covered: adverses }, { ...ctx, horsDeSaZone: !siens.some((a) => a.id === caster.id) }) + ctx.landProb * surLesSiens;
}
