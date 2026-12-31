/**
 * Résolution du Combat — Livre de base, chapitre « Combat » (p. 158-161).
 *
 * Étapes : 1) Toucher (Test opposé de Corps à corps / Test de Projectiles)
 *          2) Localisation (jet du toucher inversé)
 *          3) Dégâts = Dégâts d'arme + DR
 *          4) Application = Dégâts − (Bonus d'Endurance + PA de la localisation)
 */
import { lignesDuCiel } from './ciel';
import { groupAdvantage } from './advantagePool';
import { elanApresGain, elanDe, plafondDElan, type UniteDElan } from './elan';
import { DE_CENT, type DiceSpec } from './dice';
import { critiqueDie, critTableKeyFor } from '../data/schemas/catalogue/criticals';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { PlayerText } from '../i18n/playerText';
import { nomDe } from './nom';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { armeAuPalier, critiqueAuPalier } from './manoeuvreDuCoup';
import { acquisSuspendus, avecSesAcquis } from './suspension';
import { POLITIQUES_DU_COEUR } from './politiqueDuCoeur';
import {
  jeterLeDe,
  forcedTR,
  rejeuSansLaLigne,
  resolveOpposed,
  type OpposedResult,
  cibleDe,
  cibleDuTest,
  cibleDuJetDeCombat,
  bumpSL,
  sommeDesDRComptes,
  type MalusDuJet,
  type Cible,
  isDoubleRoll,
  opposedReasons,
  exactDifficultyFromModifier,
  cibleMesuree,
  hydrateTR,
  reussiteForcee,
  TestResult,
  type JetDeTest,
  type JetPose,
  type VerdictReason,
  type VainqueurOppose,
  reverseRoll,
  meilleureIssue,
  avecSource,
  evaluerLeDeChoisi,
  deTombe,
  type De,
  type Jeteur,
} from './tests';
import { jeterDOffice } from './relanceTenue';
import { EFFET_BATTU } from './effetsActifs';
import { adverseAuGroupe, campOf, type CampDeLaRencontre } from './relations';
import {
  bonus,
  bonusDeForce,
  bonusPassifDeForce,
  caracDeProfil,
  effectiveChar,
  forceDuPorteur,
  effectiveArmourAt,
} from './characteristics';
import { degatsDEnfoncement, mitigationDuCoup, woundsFromHit } from './woundsCalc';
import { immuniteAuCoup } from './immunites';
import { peutEtreEmpoigne } from './grapple';
import { isInanimate, isObjet, isStructure, structureEnduranceMult, structureTaille, structureImmune, siegeMultiplier, toucheeDOffice } from './structures';
import { competencesTenues } from './competencesTenues';
import { estNavire, isVehicle, seDeplace } from './coque';
import { effectiveSkillCharKey, skillBaseValue, sujetEmploye, type TestDesigne } from './skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { getTestPolicy } from './testPolicy';
import { catalogueDu } from './catalogueDu';
import { hullNavalTraits } from './navalTraits';
import { coeurDeLaPartie, entreeDe, libelleDe, entreeOfferteDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { ConsequenceDeManiement } from '../data/schemas/trappings.types';
import { regimeDesBlessures } from './regimeDesBlessures';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import type { PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { coteDeCoqueSchema } from '../data/schemas/grammaire/localisation';
import type { z } from 'zod';
import { defenseurImmobile, localisationDeLaCoque } from './shipBuild';
import {
  Combatant,
  HitLocation,
  type ItemInstance,
  Weapon,
  BodyShape,
  RangeBandId,
  modificateurDeDifficulte,
  avecDR,
  sommeDesModificateursDR,
  estLigneDeDR,
  montantDe,
  verser,
  CHAR_LABELS,
  type CharKey,
  type Difficulty,
  type LigneDeDR,
  type LigneDeModificateur,
  type LigneDeSource,
  type ModificateursDuTest,
  type ModLine,
  type Main,
} from './types';
import { hitLocationByShape, localisationTouchee } from './localisationDuCoup';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { maxBy } from './pick';
import {
  combatTestPenaltyParts,
  drDesEtats,
  drDesEffets,
  drPassifs,
  desavantageDesEtats,
  sourcesDAvantage,
  isMovementSkill,
  cannotDefend,
  conditionGating,
  tenuSansDefense,
  hasCondition,
  COND,
  activeCharTestModParts,
  activeCharTestDRParts,
  effetActif,
  opsPassivesDe,
  type EtatTestCtx,
  incomingAdvantage,
} from './conditions';
import { armeSousLaConsequence, effectiveWeaponDamage, effectiveWeapon } from './weaponDamage';
import { appliquerAtoutOptionnel } from './atoutsOptionnels';
import {
  couvertSansSpecialisation,
  maniementRetenu,
  opposeSansMainSecondaire,
  sansAugmentationDuGroupe,
  seLargue,
  speDuGroupe,
  type ManiementRetenu,
} from './weaponGroup';
import { profilDuPorteur } from './statblock';
import { cibleSansVue, drDePrise } from './sequellesDuTest';
import { perteDeLaMainPrincipale } from './bras';
import { groupMatch, groupesDe } from './groups';
import { sansEsquive } from './jambes';
import { traitCapability } from './traits/dispatch';
import { effectivelyHostile } from './relations';
import {
  amputationCombatPenalty,
  passiveTestModParts,
  montantDuTestMod,
  passivePartLine,
  passiveMods,
  skillModParts,
} from './trauma';
import type { CreatureAttack } from './creatureAttacks';
import { porteHorsDeSaTaille } from './wearPenalty';
import {
  possessionASaTaille,
  sizeGap,
  effectiveSize,
  frappeMortelleDeTaille,
  partDeTaille,
  SANS_PART_DE_TAILLE,
  type PartDeTaille,
  type SizeCategory,
  stepSize,
  forceOpposedOutcome,
  type IssuesSelonLaTaille,
} from './size';
import type { MitigationDesBlessures } from './faits';
import type { ChiffresDuCoup, EntreeDuCoup } from './journal';
import { paIgnoresParLaTouche, type JetPourToucher } from './items/armure';
import { activeLoadout } from './items/lots';
import { porteeDeTir } from './items/munitions';
import { mainsNuesDe, estUneVraieArme } from './items/armesDuPorteur';
import { buildWeapon, isUnarmed } from './items/arme';
import { damageArmour, casserLaPieceBaclee } from './items/usure';
import { fixeeALaMain } from './items/naissance';
import { isOffHandEligible } from './items/maniement';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { appliquerProfilDuTrait } from './items/profilEffectif';
import { qualityInstance } from '../data/schemas/catalogue/objets';
import { assautFausse, incomingAttackLines, type PassiveMod } from './ops/passifs';
import { blessuresApresAbsorption, incomingDamageNullified } from './mitigation';
import { sourceDuCoup } from './typesDeDegats';
import { afflictionsDe, isPsychImmune, PSY, psychImmuneToFrom, sourceCombattant, sousPeur, traitsToujoursEnvers, vise } from './psychology';
import {
  lignesDAttaqueDeLObjet, lignesDeParadeDeLObjet,
  qualityCritTriggered,
  parryDRAdjust,
  qualityDamageStep,
  craftTestDRAdjust,
  canFireWhileEngaged as qCanFireWhileEngaged,
  attackDRAdjust,
  vsDefenseDRAdjust,
  drContreLeRalenti,
  rapideParryMod,
  compteLEchecReussi,
  pareLesTirs,
  pareToutTir,
  protectriceQuiCompte,
  bouclierQuiCompte,
  bonusDOpposition,
  estDefensive,
  sansBouclier,
  rangedOpposeWeapon,
  resolveQualities,
  ajoutALInitiativeEnCombat,
  initiativeAdjust,
  qualiteACapacite,
  estUnObjetMagique,
  type ObjetQuiProtege,
  inversionsDeLArme,
} from './qualities/dispatch';
import { RULE_REF, RANGEES_DE_REGLE } from './ruleRefs';
import { ligneDeRegle, ligneDeValeur, ligneParSeuil, rangeesDeRegle, refDeRegle } from './reglesChiffrees';
import { spellEffectOps } from './flowCore';
import {
  offHandPenalty,
  talentDamageBonus,
  isSlayer,
  talentRangedAPIgnore,
  defautsIgnoresDe,
  penaliteDeLocalisationVisee,
  type CirconstancesDuCoup,
  reglesIgnorees,
  sniperRangeAdjust,
  formesParantesADeuxArmes,
} from './combatFeatures/dispatch';
import { armePlusLongue, isEngagedWith } from './engagement';
import { hullHitAdjust } from './shipMelee';
import {
  jeuDeCritique,
  critiquesDuCoup,
  relanceLaLocalisation,
  estUnCoupCritique,
  type CauseCoupCritique,
  type CompteDesCritiques,
  type OrigineCritique,
} from './critical';
import { capacitesDeLArmureA } from './pieceDArmure';
import { objetSourceDeLArme } from './weaponLoad';
import { garanti } from '../lib/garanti';

/** Jet de la seconde frappe du Maniement de deux armes : le lancer du tableau des Critiques que la Blessure critique
 *  infligée a tiré (`lancerDuTableau`, gardé par la porte quand il se tire deux fois) ; sans lui, le dé qui reste à lancer :
 *  celui de la table ; sans Localisation (objet inanimé, `isInanimate`), celui du Test. LDB 10 l.769 ;
 *  LDB 18 l.53 ; #1595 c.6229550544 ; #1667. */
export function lancerDeLaSecondeMain(
  touche: Pick<AttackResult, 'critical' | 'lancerDuTableau' | 'critLocation' | 'location'>,
  mainRoll: number,
  cat: Catalogue = catalogueDuProcessus(),
): { lancer: number } | { de: DiceSpec } {
  if (!touche.critical) return { lancer: reverseRoll(mainRoll) };
  if (touche.lancerDuTableau != null) return { lancer: touche.lancerDuTableau };
  const lieu = touche.critLocation && touche.critLocation !== 'aTirer' ? touche.critLocation : touche.location;
  return { de: lieu ? critiqueDie(jeuDeCritique(false, cat), critTableKeyFor(lieu), cat) : DE_CENT };
}

// ── Localisation des coups — FOYER UNIQUE data-driven (`src/data/localisation.json`) ──────────────
// Une coque encaisse un coup comme tout Combattant ; ses localisations sont celles de sa table (`tables-de-coque.json`).

/** Gréement d'un bateau — choisit la colonne de Localisation (MDG 59-70). */
export type ShipRig = 'avirons' | 'voile' | 'mixte';
/** Tableau de Localisation humanoïde (LDB 13 l.137-145) — un dé déjà INVERSÉ (1..100). */
export function hitLocation(reversed: number, cat: Catalogue = catalogueDuProcessus()): HitLocation {
  return hitLocationByShape(reversed, 'humanoide', cat);
}

export { locationLabel } from './types';

/** Main ensanglantée (AA 46 l.49) : la main tenant `weaponUid` est-elle « ensanglantée » (marqueur
 *  `handGates`, op `handGate`) ? Renvoie la main gatée (`'main'`/`'secondaire'`) — qui impose un Test de
 *  Dextérité (+20) AVANT l'Action, Échec → `disarm` — ou `null`. Sa durée est l'État que
 *  porte le marqueur (`GateDeMain.tantQue`), dont la sortie le lève (`sortirEtats`) : sa seule présence suffit ici. PUR — SOURCE UNIQUE des deux chemins (joueur/IA). */
export function attackHandGate(c: Combatant, weaponUid?: string): Main | null {
  if (!c.handGates?.length) return null;
  const lo = activeLoadout(c);
  // Main tenant l'arme : uid EXPLICITE → le slot correspondant (une arme NATURELLE/montée hors loadout →
  // `null`, jamais « tenue en main ») ; uid ABSENT (auto-choix joueur / IA) → main directrice par défaut.
  const hand: Main | null = weaponUid == null ? 'main'
    : weaponUid === lo?.secondaire ? 'secondaire' : weaponUid === lo?.main ? 'main' : null;
  if (hand && c.handGates.some((g) => g.main === hand)) return hand;
  // Une arme à deux mains implique aussi la main secondaire. CRB 038 l.132
  const arme = c.weapons.find((w) => weaponUid != null ? w.uid === weaponUid : w.hand === hand);
  return arme?.hands === 2 ? c.handGates[0]?.main ?? null : null;
}

/** Une Spé acceptée pour couvrir le Groupe d'une arme : celle de son Groupe, ou celle du maniement alternatif retenu
 *  (`maniementRetenu`), qui porte sa conséquence. Consommé par `matchGroupSpec`. */
interface SpecAcceptance { spec: string; maniement?: ManiementRetenu }

/** Contexte d'un Test de combat : le catalogue lu, et l'opposition d'une attaque par l'arme (Test de défense). */
interface ContexteDuTest { readonly cat: Catalogue; readonly enOpposition?: boolean }

/** Pénalité de main secondaire, Ambidextre comprise, qu'évite en opposition une Spé `opposeSansMainSecondaire`, en
 *  points de Compétence : un DR en vaut dix ; 0 hors opposition ou hors main secondaire. LDB 62 l.149 ; LDB 14 l.78 ;
 *  CRB 024 l.65 */
function penaliteEviteeEnOpposition(c: Combatant, weapon: Weapon, ctx: ContexteDuTest): number {
  if (!ctx.enOpposition || weapon.hand !== 'secondaire') return 0;
  const l = penaliteDeParadeSecondaire(c, ctx.cat);
  return l ? -(estLigneDeDR(l) ? l.dr * 10 : montantDe(l)) : 0;
}

/** LDB 09 l.156, l.421. LDB 62 l.178, l.186-190. AA 53 l.9, AA 59 l.7. CRB 086 l.104-118 */
function acceptableSpecs(c: Combatant, weapon: Weapon, ctx: ContexteDuTest): SpecAcceptance[] {
  const maniement = maniementRetenu(c, weapon, weapon.hands, ctx.cat, penaliteEviteeEnOpposition(c, weapon, ctx));
  if (maniement) return [{ spec: maniement.groupe, maniement }];
  const gid = groupeDeLArme(weapon, ctx.cat); // id de Groupe d'arme (`WeaponGroupData.id`). AA 78 l.44-59 ; AA 79 l.5
  return gid ? [{ spec: gid }] : [];
}

/** Compétence d'un Test d'Arme selon le mode d'attaque (Corps à corps / Projectiles). */
export function weaponSkillId(kind: 'melee' | 'distance'): 'corps-a-corps' | 'projectiles' {
  return kind === 'melee' ? 'corps-a-corps' : 'projectiles';
}

/** Spé du combattant qui couvre le Groupe de l'arme (`acceptableSpecs`), ou sa Compétence imprimée sans Spécialisation pour un
 *  Groupe `couvertSansSpecialisation`, ses Augmentations et la conséquence du maniement qui l'ouvre ; `null` si aucune Spé
 *  du `skillId` de `kind` ne la couvre. CRB 115 l.260 */
function matchGroupSpec(c: Combatant, weapon: Weapon, kind: 'melee' | 'distance', ctx: ContexteDuTest): { advances: number; spec: string | undefined; maniement?: ManiementRetenu } | null {
  const matching = competencesTenues(c).filter((s) => s.id === weaponSkillId(kind));
  for (const w of acceptableSpecs(c, weapon, ctx)) {
    const sk = matching.find((s) => s.spec === w.spec) ?? (couvertSansSpecialisation(w.spec, ctx.cat) ? matching.find((s) => s.spec === undefined) : undefined);
    if (sk) return { advances: sk.advances, spec: sk.spec, maniement: w.maniement };
  }
  return null;
}

/** Caractéristique SUR LAQUELLE se résout un Test de combat : CC/CT, ou la Résolution ALTERNATIVE
 *  déclarée par l'arme (bélier → Force, ADE II 29 l.124). SOURCE UNIQUE — la sélection de Compétence
 *  (`combatSkillPick`) et tout écran qui décompose la Caractéristique du jet (`volatileCharLines`)
 *  lisent la MÊME formule. */
export function combatCharKey(kind: 'melee' | 'distance', weapon?: Weapon): CharKey {
  return weapon?.resolveChar ?? (kind === 'melee' ? 'capacite-de-combat' : 'capacite-de-tir');
}

/** L'arme exige la Spé de son Groupe ; sinon (sans Groupe, ou sans spécialisation imprimée) elle se teste sur la
 *  meilleure Spé du porteur. LDB 85 l.31-33 */
const groupeExige = (weapon: Weapon): boolean => !!weapon.subType && !weapon.sansSpecialisation;

/** Compétence RETENUE pour un Test de combat : Caractéristique testée + Spé du Groupe de l'arme
 *  (LDB 62 l.136-137) et ses Augmentations. Aucun modificateur — SÉLECTION pure, partagée par la
 *  valeur NUE (`combatBaseValue`) et la somme des modificateurs (`combatValueMods`). `consequence` : celle du
 *  maniement retenu (`manieAussi`), ou, `sansAugmentation`, celle du Groupe maniée sans Augmentation dans sa Spé
 *  (`GroupeDArme.sansAugmentation`), Test sur la Caractéristique seule. LDB 62 l.137 ; LDB 62 l.149 ; CRB 086 l.19 */
function combatSkillPick(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined, ctx: ContexteDuTest): { charKey: CharKey; skill?: RefDesignee; advances: number; consequence?: ConsequenceDeManiement; sansAugmentation?: true } {
  // Résolution ALTERNATIVE déclarée par l'arme (bélier → Force, ADE II 29 l.124) : Caractéristique BRUTE,
  // aucune Compétence associée (comme l'Empoignade) — court-circuite CC/CT et la Spé du Groupe.
  if (weapon?.resolveChar) return { charKey: weapon.resolveChar, advances: 0 };
  const charKey = combatCharKey(kind, weapon);
  // TOS 15 l.57, l.157-159 ; AA 85 l.30
  if (weapon?.valeurDeTest !== undefined) return { charKey, advances: acquisSuspendus(c) ? 0 : weapon.valeurDeTest - (c.characteristics[charKey] ?? 0) };
  const skillId = weaponSkillId(kind);
  // Tout PNJ à son arme de tir, `[entériné 2026-12-22]` ; créature du Bestiaire sans Compétences imprimées à toute arme.
  // LDB 85 l.9 ; CRB 103 l.19 ; MyEdO/game#7417 ; #6968
  const profil = c.porteurDeFiche?.parcours || c.porteurDeFiche?.statblock ? undefined : profilDuPorteur(c.porteurDeFiche, ctx.cat);
  const sansPenalite = weapon?.valeurAuMoins !== undefined || (kind === 'distance' && !!c.porteurDeFiche) || (!!profil && !profil.skills?.length);
  const sansAugmentation = (w: Weapon, skill?: RefDesignee) => {
    if (sansPenalite) return { charKey, ...(skill ? { skill } : {}), advances: 0 };
    const consequence = sansAugmentationDuGroupe(w, ctx.cat);
    return { charKey, ...(skill ? { skill } : {}), advances: 0, sansAugmentation: true as const, ...(consequence ? { consequence } : {}) };
  };
  // Arme inhabituelle non maîtrisée : carac brute (ACE 93 l.17-21).
  if (weapon && weaponUnmastered(c, weapon)) return groupeExige(weapon) ? sansAugmentation(weapon) : { charKey, advances: 0 };
  const matching = competencesTenues(c).filter((s) => s.id === skillId);
  if (!weapon || !groupeExige(weapon)) {
    if (matching.length === 0) return { charKey, advances: 0 };
    const meilleure = Math.max(0, ...matching.map((s) => s.advances));
    // La Spé `opposeSansMainSecondaire` que l'arme ouvre se désigne quand elle donne le meilleur Test.
    const evitee = weapon ? penaliteEviteeEnOpposition(c, weapon, ctx) : 0;
    const maniement = weapon && kind === 'melee' ? maniementRetenu(c, weapon, weapon.hands, ctx.cat, evitee) : undefined;
    const parante = maniement && opposeSansMainSecondaire(maniement.groupe, ctx.cat) ? speDuGroupe(c, maniement.groupe, ctx.cat) : undefined;
    if (maniement && parante && parante.advances + evitee > meilleure) return { charKey, skill: { id: skillId, spec: maniement.groupe }, advances: parante.advances };
    return { charKey, skill: { id: skillId }, advances: meilleure };
  }
  if (matching.length === 0) return sansAugmentation(weapon);
  const m = matchGroupSpec(c, weapon, kind, ctx);
  if (!m) return sansAugmentation(weapon, { id: skillId });
  return { charKey, skill: { id: skillId, ...(m.spec ? { spec: m.spec } : {}) }, advances: m.advances, ...(m.maniement ? { consequence: m.maniement } : {}) };
}

/**
 * Valeur de Compétence de combat NUE (Caractéristique + avances de la *bonne* Spécialisation), au sens
 * de `LDB 09 l.17` : c'est la grandeur du départage à DR égal (`LDB 12 l.160`), insensible à l'Avantage,
 * aux États et aux effets actifs — ceux-ci voyagent dans `combatValueMods`.
 *
 * RAW : Corps à corps et Projectiles étant Groupées, les Augmentations ne comptent QUE pour la
 * Spécialisation correspondant au Groupe de l'arme tenue (exemple Sigrid, LDB 09 l.44 : sans la
 * Spé adéquate on teste sur la Caractéristique brute). `weapon` omis (créatures, Piétinement,
 * affichage générique) → comportement historique : meilleure Spé disponible.
 */
export function combatBaseValue(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined, ctx: ContexteDuTest): number {
  const { cat } = ctx;
  const p = combatSkillPick(c, kind, weapon, ctx);
  const auMoins = weapon?.valeurAuMoins ?? 0; // TT 11 l.382
  // FORMULE UNIQUE : `skillBaseValue` (Caractéristique effective + Augmentations), avec la
  // Caractéristique IMPOSÉE par le combat (CC/CT, ou celle de la résolution alternative de l'arme).
  // Quand la Spé retenue n'est pas désignable par sa `spec` (meilleure Spé disponible, Spé absente,
  // arme non maîtrisée, carac brute), seules ses Augmentations retenues s'ajoutent à cette carac.
  return Math.max(auMoins, p.skill?.spec != null
    ? skillBaseValue(c, { skill: p.skill, characteristic: p.charKey }, cat)
    : effectiveChar(c, p.charKey, cat) + (conditionGating(c, cat).augmentationsIgnorees ? 0 : p.advances));
}

/**
 * Modificateurs FONDUS dans la valeur de combat, en SOMME : ceux de la Compétence (`skillModParts`) et mods de Test
 * char-QUALIFIÉS d'effets ACTIFS (`activeCharTestModParts`). Ils vivent DANS la valeur et ne transitent JAMAIS par `combineMods`
 * (plafond « Combiner les Difficultés », LDB 14 l.89-94) — les y verser les amputerait à −30.
 * #193 : pénalité de récupération « Tests effectués avec ce bras » (Épaule luxée, LDB/AA) — scopée à
 * l'arme tenue dans CETTE main (`weaponHand`), jamais l'autre. Inerte si `weapon` absent (créature sans
 * arme, Piétinement…) ou si aucun effet ne porte `testModHand`.
 */
export function combatValueMods(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return combatValueModParts(c, kind, weapon, cat).reduce((s, p) => s + p.value, 0);
}

/** Les MÊMES modificateurs, en composantes NOMMÉES (libellé + renvoi Codex de l'entité émettrice) —
 *  SOURCE UNIQUE dont `combatValueMods` est la Σ : l'écran qui rebase une valeur de combat sur sa
 *  valeur NUE (`combatBaseValue`) annonce l'écart au lieu de le fondre (#1178, `ReloadModal`). */
export function combatValueModParts(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  if (weapon?.resolveChar) return []; // carac BRUTE (ADE II 29 l.124) : aucun mod de Test char-qualifié
  const charKey = kind === 'melee' ? 'capacite-de-combat' : 'capacite-de-tir';
  // Le bonus d'une arme ne vaut qu'aux coups portés avec elle. VDM 78 l.52
  const autreArme = ({ src }: PassiveMod) => src?.category === 'trappings' && src.id !== weapon?.trappingId && c.weapons.some((w) => w.trappingId === src.id);
  return [
    ...skillModParts(c, { id: weaponSkillId(kind), ...(weapon?.subType ? { spec: weapon.subType } : {}) }, undefined, cat, (m) => !autreArme(m)),
    ...passiveTestModParts(c, charKey, {}, cat).map((m) => passivePartLine(m, montantDuTestMod(m), cat)),
    ...activeCharTestModParts(c, charKey, { weaponHand: weapon?.hand }, cat),
  ];
}

/** Valeur de combat FONDUE = valeur NUE + ses modificateurs (identité `base + modificateurs`). */
export function combatValue(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return combatBaseValue(c, kind, weapon, { cat }) + combatValueMods(c, kind, weapon, cat);
}

/**
 * Ids du Test d'attaque affiché (menteur si codé en dur indépendamment de `combatValue`, #203+) :
 * une Résolution ALTERNATIVE déclarée par l'arme (bélier → Force, ADE II 29 l.124) résout sur la
 * Caractéristique nommée, PAS Corps à corps/Projectiles — le libellé doit suivre `combatValue`,
 * SOURCE UNIQUE des deux (jamais un binaire `kind` recalculé séparément). La Spé nommée est celle que
 * `combatSkillPick` retient pour le jet, sinon le Groupe que l'arme demande (LDB 85 l.387 ; LDB 62 l.182).
 */
export function attackTestOf(c: Combatant, weapon: Weapon | undefined, kind: 'melee' | 'distance', ctx: ContexteDuTest): TestDesigne {
  if (weapon?.resolveChar) return { characteristic: weapon.resolveChar };
  const spec = combatSkillPick(c, kind, weapon, ctx).skill?.spec ?? (weapon && groupeExige(weapon) ? acceptableSpecs(c, weapon, ctx)[0]?.spec : undefined);
  return { skill: { id: weaponSkillId(kind), ...(spec ? { spec } : {}) } };
}

/** Libellé du Test d'attaque : `testSkillLabel` des ids d'`attackTestOf`. */
export function attackTestLabel(c: Combatant, weapon: Weapon | undefined, kind: 'melee' | 'distance', cat: Catalogue = catalogueDuProcessus()): PlayerText {
  return testSkillLabel(attackTestOf(c, weapon, kind, { cat }), cat);
}

/**
 * Arme INHABITUELLE non maîtrisée (ACE 93 l.19 « Entraînement avec une arme inhabituelle » :
 * « pour véritablement maîtriser une telle arme, il faut avoir la patience d'échouer et de recommencer
 * indéfiniment ») : tant que le trapping `requiresMastery` de l'arme tenue n'est pas dans
 * `c.masteredWeapons`, le porteur est traité comme SANS la Compétence du Groupe — carac brute
 * (mécanique de la Spé manquante, LDB 09 l.44) et Défauts contextuels du Groupe (LDB 62 l.144-145).
 * Lue par `combatValue` et `hasWeaponGroupSkill` ; inerte sur les armes hors inventaire (créatures).
 */
export function weaponUnmastered(c: Combatant, weapon: Weapon): boolean {
  const it = objetSourceDeLArme(c, weapon);
  if (!it?.requiresMastery) return false;
  return !(it.trappingId != null && (c.masteredWeapons ?? []).includes(it.trappingId));
}

/**
 * Le combattant possède-t-il la Spécialisation (de Corps à corps / Projectiles) qui couvre le **Groupe** de l'arme
 * (LDB 62 l.136-137) sans pénalité : celle du Groupe, ou un maniement alternatif (`manieAussi`) qui ne lui fait perdre
 * aucune qualité ni ne pèse sur le DR. Un maniement pénalisé (Ingénierie par Poudre noire, LDB 62 l.186 ; CRB 086 l.118)
 * n'est PAS « la Spé du Groupe » : la Qualification d'Arme d'équipe (AA 79 l.3-22, `hasCrewSkill`) le distingue. Faux
 * pour une arme sans Groupe (`subType`) ou INHABITUELLE non maîtrisée (ACE 93 l.17-21).
 */
export function hasWeaponGroupSkill(c: Combatant, weapon: Weapon, kind: 'melee' | 'distance', cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!weapon.subType || weaponUnmastered(c, weapon)) return false;
  const gid = groupeDeLArme(weapon, cat);
  if (gid && speDuGroupe(c, gid, cat)) return true;
  const m = matchGroupSpec(c, weapon, kind, { cat });
  return !!m && !m.maniement?.removeQualities?.length && !m.maniement?.removeType && !m.maniement?.dr;
}

/** `c` manie-t-il `weapon` sans Augmentation dans la Spé de son Groupe (`combatSkillPick`) : sur la Caractéristique seule,
 *  sous la conséquence du Groupe (`GroupeDArme.sansAugmentation`), qu'en jette `effectiveWeapon`. LDB 62 l.137 ;
 *  LDB 62 l.178-182 ; CRB 086 l.19 ; CRB 086 l.104-114 */
export function manieSansAugmentation(c: Combatant, weapon: Weapon, kind: 'melee' | 'distance', cat: Catalogue = catalogueDuProcessus()): boolean {
  return combatSkillPick(c, kind, weapon, { cat }).sansAugmentation === true;
}

/** `c` ne peut tenter aucun Test de Projectiles à `weapon` : ni la Spé de son Groupe, ni un Groupe qui se manie sans Augmentation.
 *  LDB 62 l.178 ; LDB 62 l.333 ; MDG 57 l.9-11 ; CRB 086 l.104 */
export const tirInterdit = (c: Combatant, weapon: Weapon, cat: Catalogue): boolean =>
  weapon.type === 'distance' && manieSansAugmentation(c, weapon, 'distance', cat) && !sansAugmentationDuGroupe(weapon, cat);

/** Mode de défense STRUCTUREL. `substituee` : une autre Compétence défend à la place de Corps à corps, en mêlée seule
 *  (`SubstitutionJetee`). LDB 09 l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 */
export type DefenseMode = 'parade' | 'esquive' | 'substituee';
/** Les modes qui défendent une attaque : Parade et Esquive, hors Compétence substituée. */
export type ModeDeDefenseArmee = Exclude<DefenseMode, 'substituee'>;
/** Les lignes de contexte d'une défense, par mode (`defenseEnv`) : figées à la création de l'attente, lues par
 *  `defenseModifiers` pour le mode choisi. `sansAllonge` : l'attaquant ignore la règle de l'arme plus longue ;
 *  `autrePartie` : l'attaquant. LDB 14 l.79, l.182 ; LDB 43 l.204 ; CRB 024 l.31 ; CRB 021 l.336 */
export type LignesDeDefense = Record<ModeDeDefenseArmee, LigneDeModificateur[]> & { sansAllonge?: true } & Pick<EtatTestCtx, 'autrePartie'>;
/** Ce qu'une défense `substituee` jette : une Compétence, ou une Caractéristique seule (op `defenseParCaracteristique`). LDB 09 l.207 ; VDM 67 l.19 */
export type SujetSubstitue = RefDesignee | { readonly characteristic: CharKey; readonly id?: undefined };

/** Le Test que désigne `sujet`. */
export const testeSubstitue = (sujet: SujetSubstitue): TestDesigne => (sujet.id === undefined ? { characteristic: sujet.characteristic } : { skill: sujet });

/** Une défense par Compétence substituée : la valeur nue, le nom et la référence de `competence`, celui qui la jette à la
 *  place de la cible (`par`, absent quand elle se défend elle-même) et les lignes de DR de son Test.
 *  LDB 09 l.207, l.287 ; CRB 021 l.262 ; DPG 28 l.23 ; EW 19 l.116 */
export interface SubstitutionJetee {
  readonly base: number;
  readonly label: string;
  readonly competence: SujetSubstitue;
  readonly par?: Combatant;
  readonly modsDR?: readonly LigneDeDR[];
}

/** La défense de `defender` substituée par `competence` : sa valeur nue (`skillBaseValue`) et son nom.
 *  LDB 09 l.207, l.287 ; CRB 021 l.262 */
export function substitutionJetee(defender: Combatant, competence: SujetSubstitue, cat: Catalogue = catalogueDuProcessus()): SubstitutionJetee {
  if (competence.id === undefined) return { base: skillBaseValue(defender, competence, cat), label: CHAR_LABELS[competence.characteristic], competence };
  const employe = sujetEmploye(defender, { skill: competence }, cat);
  return { base: skillBaseValue(defender, employe, cat), label: refLabel('skills', garanti(employe.skill, competence.id, 'Compétence substituée'), undefined, cat), competence: { ...competence } }; // #2097
}

/** Contexte d'une Parade : l'arme oppose une attaque. LDB 62 l.149 */
const EN_OPPOSITION = { enOpposition: true } as const;

/** Arme de parade du défenseur : la déclarée (`uid`) qu'il tient, sinon celle qui pare le mieux (`meilleureParade`), sinon ses
 *  Mains nues, sous la conséquence de son maniement (`combatSkillPick`). LDB 13 l.123 ; LDB 62 l.28, l.137 ; CRB 086 l.19, l.69 */
export function defaultParryWeapon(c: Combatant, cat: Catalogue = catalogueDuProcessus(), uid: string | undefined = undefined): Weapon {
  const maniee = (w: Weapon) => armeSousLaConsequence(w, combatSkillPick(c, 'melee', w, { ...EN_OPPOSITION, cat }).consequence);
  const declaree = uid ? c.weapons.find((x) => x.uid === uid) : undefined;
  const melee = c.weapons.filter((x) => x.type === 'melee'), armes = melee.filter((x) => !isUnarmed(x));
  return meilleureParade(c, (declaree ? [declaree] : armes.length ? armes : melee).map(maniee), cat) ?? maniee(mainsNuesDe(c, cat));
}

/** Celle de `armes` dont la Parade de `c` vaut le plus, la première à valeur égale : sa valeur modifiée, dix points par DR.
 *  Le bonus de `bonusDOpposition` n'y compte pas : il vaut pour toute arme tenue. Lecture maison (#2755). LDB 12 l.94 ; LDB 62 l.149 */
function meilleureParade(c: Combatant, armes: readonly Weapon[], cat: Catalogue): Weapon | undefined {
  if (armes.length < 2) return armes[0];
  return maxBy(armes, (w) => {
    const { mods, modsDR } = defenseModifiers(c, 'parade', undefined, w, cat);
    return defenseValue(c, 'parade', w, undefined, cat) + combineMods(mods, cat) + 10 * (sommeDesModificateursDR(modsDR) + parryDRAdjust(w, undefined, cat));
  })?.item;
}

/**
 * Valeur de défense NUE (Parade = Corps à corps avec l'arme parante ; Esquive = Agilité + avances ;
 * Substituée = celle de `sub`), au sens de
 * `LDB 09 l.17` : grandeur du départage à DR égal (`LDB 12 l.160`). Les pénalités de mobilité et les
 * effets actifs voyagent dans `defenseValueMods`. `weapon` (arme du défenseur) n'est utilisé qu'en Parade,
 * pour aligner la Spé de Corps à corps sur l'arme tenue.
 */
export function defenseBaseValue(c: Combatant, mode: DefenseMode, weapon: Weapon | undefined = undefined, sub: SubstitutionJetee | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (mode === 'substituee') return sub?.base ?? 0;
  if (mode === 'parade') return combatBaseValue(c, 'melee', weapon ?? defaultParryWeapon(c, cat), { ...EN_OPPOSITION, cat });
  return skillBaseValue(c, { skill: { id: 'esquive' }, characteristic: 'agilite' }, cat);
}

/**
 * Modificateurs FONDUS dans la valeur de défense, en SOMME. Ils vivent DANS la valeur et ne transitent
 * JAMAIS par `combineMods` (plafond « Combiner les Difficultés », LDB 14 l.89-94).
 */
export function defenseValueMods(c: Combatant, mode: DefenseMode, weapon: Weapon | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sub: SubstitutionJetee | undefined = undefined): number {
  return defenseValueModParts(c, mode, weapon, cat, sub).reduce((s, p) => s + p.value, 0);
}

/** Les MÊMES modificateurs, en composantes NOMMÉES — SOURCE UNIQUE dont `defenseValueMods` est la Σ,
 *  sur le patron de `combatValueModParts`. Parade : ceux de la valeur de Corps à corps. Esquive :
 *  `skillMod` d'Esquive (`skillModParts`, séquelles de jambe LDB 18 l.218/227/283), `testMod` passifs
 *  d'Agilité, effets actifs d'Agilité (Esquive = Test de déplacement, #193) — sommés (LDB 14 l.93). Substituée : les
 *  mêmes, de la Compétence de `sub`. */
export function defenseValueModParts(c: Combatant, mode: DefenseMode, weapon: Weapon | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sub: SubstitutionJetee | undefined = undefined): ModLine[] {
  if (mode === 'parade') return combatValueModParts(c, 'melee', weapon ?? defaultParryWeapon(c, cat), cat);
  const competence = mode === 'esquive' ? ESQUIVE : sub?.competence;
  if (!competence) return [];
  const carac = mode === 'esquive' ? 'agilite' : competence.id === undefined ? competence.characteristic : effectiveSkillCharKey(c, sujetEmploye(c, { skill: competence }, cat), undefined, cat);
  return [
    ...(competence.id === undefined ? [] : skillModParts(c, competence, undefined, cat)),
    ...passiveTestModParts(c, carac, {}, cat).map((m) => passivePartLine(m, montantDuTestMod(m), cat)),
    ...activeCharTestModParts(c, carac, { movement: competence.id !== undefined && isMovementSkill(competence.id, cat) }, cat),
  ].filter((l) => l.value !== 0);
}

/** Valeur de défense FONDUE = valeur NUE + ses modificateurs (identité `base + modificateurs`). */
export function defenseValue(c: Combatant, mode: DefenseMode, weapon: Weapon | undefined = undefined, sub: SubstitutionJetee | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return defenseBaseValue(c, mode, weapon, sub, cat) + defenseValueMods(c, mode, weapon, cat, sub);
}

/**
 * Sujet du Test de défense projeté avec la rangée (LDB 13 l.161-167). En Parade, la même arme
 * que dans `defenseBaseValue` désigne le Test de mêlée et sa spécialité.
 */
export function defenseTestOf(c: Combatant, mode: DefenseMode, weapon: Weapon | undefined = undefined, competence: SujetSubstitue | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): SujetDuJet {
  if (mode === 'substituee') return competence ? testeSubstitue(competence) : {};
  return testDeDefenseArmee(c, mode, weapon, cat);
}

/** Ce que la garde de `c` (`defensiveStance`) ajoute à son Test de défense `teste`, `null` s'il teste une autre Compétence.
 *  LDB 13 l.110 ; CRB 034 l.43 */
const ligneDeLaGarde = (c: Combatant, teste: SujetDuJet, cat: Catalogue): LigneDeModificateur | null =>
  (c.defensiveStance !== undefined && teste.skill?.id === c.defensiveStance ? ligneDeRegle('sur-la-defensive', 'sur-la-defensive', undefined, cat) : null);

/** Les lignes de la garde de `c` à un Test de défense `teste` que ne monte pas `defenseModifiers`, chacune dans sa colonne.
 *  LDB 13 l.110 ; CRB 034 l.43 */
export function colonnesDeLaGarde(c: Combatant, teste: SujetDuJet, cat: Catalogue): { surLaCible?: ModLine[]; surLeDR?: LigneDeDR[] } {
  const out: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(out, ligneDeLaGarde(c, teste, cat));
  return { ...(out.mods.length ? { surLaCible: out.mods } : {}), ...(out.modsDR.length ? { surLeDR: out.modsDR } : {}) };
}

/** La Compétence du Test d'Esquive. LDB 13 l.161-167 */
export const ESQUIVE = { id: 'esquive' } as const;

/** Test d'une défense Parade ou Esquive, la même arme que `defenseBaseValue`. LDB 13 l.161-167 */
function testDeDefenseArmee(c: Combatant, mode: ModeDeDefenseArmee, weapon: Weapon | undefined, cat: Catalogue): TestDesigne {
  return mode === 'parade' ? attackTestOf(c, weapon ?? defaultParryWeapon(c, cat), 'melee', { ...EN_OPPOSITION, cat }) : { skill: { ...ESQUIVE } };
}

/** Détail d'un jet (pour l'affichage : base, modificateurs, cible, d100 et DR). */
// Le modificateur étiqueté (`ModLine`) est défini dans `types.ts` — FORME UNIQUE, lisible des
// collecteurs d'États comme du moteur de combat sans cycle d'import ; ré-exporté ici pour les
// lecteurs historiques (une définition, deux chemins d'import).
export type { ModLine } from './types';

/** Degré de masquage d'une ligne de jet à l'écran, jamais une donnée de règle : `'value'` cache la cible seule, le dé
 *  et le DR restent montrés ; `'roll'` cache la ligne entière (#990). Rendu par la ligne de jet. */
export type RollMask = 'value' | 'roll';

/**
 * SECONDE LECTURE d'une ligne de jet (Test COMBINÉ, `LDB 12 l.202-208`) — DÉFINITION UNIQUE, partagée
 * par le jet RÉSOLU (`RollBreakdown.second` : le verdict de la seconde valeur) et le pré-jet
 * (`PendingRoll.second` : sa seule cible, le dé n'étant pas tombé). Rendue sous la ligne qu'elle prolonge — un seul dé, deux lectures.
 */
export interface SecondReadLine {
  label: string;
  base?: number;
  target: number;
  difficulty?: Difficulty;
  /** Issue de CETTE lecture — absente avant le jet (la ligne n'annonce alors que sa cible). */
  sl?: number;
  success?: boolean;
}

/** Le jet d'une pièce de bordée (MDG 73 l.73) : il n'est pas un Test, le Test d'équipage (son DR, son issue) en tient
 *  lieu ; il n'a donc pas de Difficulté propre. */
export type JetDePiece = Omit<RollBreakdown, 'difficulty'> & { piece: true };

/** Le jet d'une pièce de bordée dont le dé est tombé sur `roll`, à l'issue de son Test d'équipage. MDG 73 l.73 */
export const jetDePiece = (issue: Pick<TestResult, 'sl' | 'success'>, roll: number): JetDePiece =>
  ({ piece: true, label: 'Tir de batterie', base: 0, modifier: 0, target: 0, roll, ...issue });

/** Le jet d'une attaque sur son résultat : le détail d'un Test, ou le jet d'une pièce de bordée. */
const detailDuJet = (jet: RollBreakdown | JetDePiece): Pick<AttackResult, 'attackerDetail' | 'jetDePiece'> =>
  ('piece' in jet ? { jetDePiece: jet } : { attackerDetail: jet });

/** Le détail d'un jet : sa forme rangée (`JetPose` : dé, cible mesurée — dont l'écrêtage, seule source de la chip
 *  « plafond/plancher » —, verdict, DR) et ce qui l'a composé ; le verdict est `evaluateTest` (LDB 12 l.25-28). */
export interface RollBreakdown extends JetPose {
  /** Intitulé du jet : 'Corps à corps' / 'Parade' / 'Esquive' / 'Projectiles'. */
  label: string;
  /** SEUIL PUR (#1426) : le jet décrit est un POURCENTAGE (`dé ≤ nombre visé`), pas un Test — présent,
   *  il PORTE le verdict que la ligne rend, sans ✓±DR (#2389, `noyau/pendings.LectureDuDe`). Absent = Test. */
  seuil?: { reussite: string; echec: string };
  /** Difficulté du Test — NATURE du jet, pas un modificateur circonstanciel : elle se lit
   *  sur la LIGNE (texte + valeur) et n'entre JAMAIS dans `mods` (#1072). Sa
   *  valeur reste comprise dans `modifier`/`target`. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle
   *  (`DifficultyComposition.difficultyCombined`) : présent ⇒ `difficulty` est la DÉCLARÉE et
   *  l'affichage compose « Combinée (+30) ». DÉRIVÉ — aucun site ne le pose à la main. */
  difficultyCombined?: number;
  /** COMPOSITION du palier quand il est DÉRIVÉ d'une combinaison de circonstances (`LDB 14 l.89-94`,
   *  mode plafonné de `rollLine`) : ces lignes ne sont PLUS dans `mods` — le palier les porte, et son
   *  popover les détaille. Absente = Difficulté déclarée, `mods` porte tout. */
  difficultyParts?: ModLine[];
  /** Mode de défense STRUCTUREL (≠ libellé d'affichage) — renseigné sur le jet du DÉFENSEUR pour que
   *  le moteur branche sur la nature de la défense (Esquive = Test de Déplacement) sans matcher le texte. */
  mode?: DefenseMode;
  /** La Compétence d'une défense `substituee` (`SubstitutionJetee.competence`). LDB 09 l.207, l.287 ; CRB 021 l.262 */
  competenceSubstituee?: SujetSubstitue;
  /** Valeur de Compétence/Caractéristique de base (avant modificateurs) — la valeur TESTÉE dont la
   *  ligne rend « base + modificateurs = cible ». En COMBAT elle porte encore les modificateurs de la
   *  VALEUR (`combatValueMods`/`defenseValueMods`) : elle n'est donc pas le Niveau de Compétence nu. */
  base: number;
  /** Niveau de Compétence NU du jet décrit (`LDB 09 l.17`) — la SEULE grandeur du départage à DR égal
   *  (`LDB 12 l.160`). Reconduite du `TestResult` que ce détail décrit : un jet réhydraté de ce détail
   *  (`hydrateTR`) retrouve ainsi sa nue au lieu de reprendre `base`, qui n'en est pas une en combat.
   *  Absente quand le producteur du jet n'en pose pas (jet non opposable : piétinement, tir dévié). */
  nue?: number;
  /** Somme des modificateurs appliqués (Avantage, viser, États, portée, Atouts…). */
  modifier: number;
  /** Détail étiqueté des modificateurs (somme = `modifier` quand renseigné). */
  mods?: ModLine[];
  /** Modificateurs appliqués au DR du jet. */
  modsDR?: LigneDeDR[];
  /** Z5c — RAISON du verdict de CETTE ligne quand la comparaison des DR ne le dit pas seule
   *  (départage d'un Test opposé, LDB 12 l.160). Posée par le résolveur du Test opposé sur la ligne
   *  concernée ; la ligne de jet en rend la phrase. Absente = rien à expliquer. */
  decided?: VerdictReason;
  /** SECONDE LECTURE du MÊME dé — Test COMBINÉ (`LDB 12 l.202-208`, verbatim l.206 : « Faire un seul
   *  Test, en comparant donc un unique jet de pourcentage avec la valeur de ces deux Compétences »).
   *  ZONE d'affichage de la ligne, DÉRIVÉE par le socle qui a évalué (`noyau/cascade.secondReadOf`) :
   *  aucune surface ne recompare le dé. Absente = la ligne n'a qu'une lecture (le cas de tous les
   *  jets ordinaires). */
  second?: SecondReadLine;
}

/** Ce qui ôte au coup toute prise sur sa cible : MDG 68 l.41, l.49 ; ADE II 29 l.187, l.191 ; LDB 85 l.98, l.278 ; LDB 47 l.356 ;
 *  LDB 85 l.134 ; LDB 85 l.174, CRB 115 l.142 ; LDB 14 l.157 ; LDB 62 l.76, AA 78 l.58, #4202 ; CRB 025 l.25, #6166 ; VDM 69 l.50. */
export type SansPrise = 'coque-bloquee' | 'structure-immune' | 'sauvegarde' | 'bouclier-anti-fleches' | 'ethere' | 'immunite' | 'empoignade' | 'sans-degats' | 'destin' | 'renvoi';

/** La nouvelle Localisation d'un coup : à tirer à la porte des jets, ou connue. LDB 18 l.53 ; AA 45 l.11 ; LDB 17 l.68 */
export type NouvelleLocalisation = HitLocation | 'aTirer';

/** Ce que la dérivation d'une touche reçoit : la nouvelle Localisation qu'une dérivation d'avant du même jet portait, si
 *  le coup vient de face, le côté de la coque d'où il vient, l'emplacement de coque qu'il vise, et le catalogue. LDB 17 l.68 ;
 *  ADE3 27 l.15 ; #1595 c.6226467544 ; EER 014 l.49 ; EDOC 047 l.25. */
export interface DerivationDeTouche {
  fige?: NouvelleLocalisation;
  deFace?: boolean;
  cote?: z.output<typeof coteDeCoqueSchema>;
  /** Sa localisation, et la pièce que l'attaquant y a choisie (`ItemInstance.uid`). EW 19 l.126-131 */
  emplacement?: { readonly id: string; readonly piece?: string };
  catalogue?: Catalogue;
}

/** La dérivation d'une touche qui peut être un tir : son auteur dit s'il vient de face. ADE3 27 l.15 */
export type DerivationDeTir = DerivationDeTouche & Required<Pick<DerivationDeTouche, 'deFace'>>;

/** Un terme de PA externe d'un coup : son montant, aux `localisations` qu'il couvre (absentes : toutes),
 *  `magique` s'il vient d'un objet magique. Donnée sérialisable, voyage avec la touche. LDB 62 l.294 ; CRB 087 l.34, l.38 ;
 *  ADE II 21 l.383 */
export interface PaExterne { montant: number; localisations?: HitLocation[]; magique?: true }

/** Le terme de PA de l'objet `o` opposé au coup. LDB 62 l.294 ; CRB 087 l.34, l.38 ; ADE II 21 l.383 */
const paDOppositionDe = ({ arme, pa, localisations }: ObjetQuiProtege, cat: Catalogue): PaExterne =>
  ({ montant: pa, ...(localisations ? { localisations } : {}), ...(estUnObjetMagique(arme, cat) ? { magique: true as const } : {}) });

/** La somme des termes de `termes` qui couvrent `loc`. */
export const paExterneA = (termes: readonly PaExterne[] | undefined, loc: HitLocation | undefined): number =>
  (termes ?? []).reduce((n, t) => (!t.localisations || (loc !== undefined && t.localisations.includes(loc)) ? n + t.montant : n), 0);

/** La part magique de cette somme. ADE II 21 l.383 */
const paMagiqueExterneA = (termes: readonly PaExterne[] | undefined, loc: HitLocation | undefined): number =>
  paExterneA(termes?.filter((t) => t.magique), loc);

/** Ce que disent d'un coup la touche et le manque. */
interface CoupPorte {
  attackerRoll: number;
  defenderRoll?: number;
  netSL: number;
  location?: HitLocation;
  /** L'emplacement de coque touché (`localisations-de-coque.json`), où porte le Critique. EDOC 047 l.25 ; EER 014 l.49, l.62 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** La nouvelle Localisation du coup, due dès sa naissance (`naitreLaTouche`) : `aTirer`, choisie, ou tirée ; lue
   *  par `localisationRelanceeDe` et `localisationATirer` seuls ; absente = Localisation de touche.
   *  LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; LDB 17 l.68 ; #1595 c.6226467544. */
  critLocation?: NouvelleLocalisation;
  /** Le coup est un tir venu de face : relu à la Localisation du Critique (`woundsAtCritLocation`). ADE3 27 l.15 */
  tirDeFace?: true;
  damage?: number; // dégâts bruts (avant mitigation)
  woundsLost?: number; // Blessures du coup, non plafonnées aux PB — LDB 13 l.159
  /** Dégâts de la touche encaissés par un TIERS (Martyr, LDB 43 l.107) : la cible n'en reçoit aucun, ni à la
   *  Localisation du Critique (`woundsAtCritLocation`) ni en surcroît de Déviation (LDB 63 l.30). Posé une fois,
   *  il voyage avec la touche : un coup qui ré-entre après une fenêtre ne les transfère pas deux fois. */
  degatsTransferes?: boolean;
  /** PA externes du coup appliqués aux Dégâts (`paExterneA`) : PA d'opposition, Tir sûr en négatif, chacun à ses
   *  localisations — permet de recalculer les Blessures à la localisation RE-TIRÉE d'un Coup Critique
   *  (`woundsAtCritLocation`, LDB 18 l.55). */
  paExterne?: PaExterne[];
  /** Coup Critique (LDB 13 l.183 ; LDB 62 l.246) — jamais le dépassement, compté par `critiquesDuCoup`. */
  critical: boolean;
  /** Le Coup Critique vient d'un palier de la manœuvre du coup (`critiqueAuPalier`). AA 85 l.15 */
  critiqueAuPalier?: true;
  /** Retenir ses coups effectif sur CE coup (`profilDuCoup`). LDB 18 l.30 ; AA 45 l.37, l.39. */
  retenu?: true;
  /** Ce qui change les Dégâts de CE coup (`AttackOptions.dmgProxy`), touché ou manqué : LDB 14 l.181 ; CRB 115 l.220. */
  dmgProxy?: AttackOptions['dmgProxy'];
  /** Blessures critiques INFLIGÉES par CE coup, écrites à l'application (`appliquerLesCritiques`).
   *  LDB 18 l.17 ; AA 45 l.21 ; LDB 63 l.30. */
  critiques?: number;
  /** Dé nu du tableau des Critiques du Coup Critique de CE coup (`critiqueDie`), quand une table l'a tiré.
   *  LDB 10 l.769 ; LDB 18 l.53. */
  lancerDuTableau?: number;
  /** #1595 c.6221792068 Q2. */
  sansPrise?: SansPrise;
  /** Les incidents du coup que le journal dit avec lui (`coupApplique`), posés par les modifiers de touche et la
   *  cause du coup. LDB 14 l.104, l.114. */
  incidents?: readonly IncidentDuCoup[];
  /** SAUVEGARDE « 1d10 ≥ Indice » de CE coup, DÉCIDÉE (LDB 85 l.98, LDB 85 l.278, LDB 47 l.408) — posée
   *  par la porte (étape de dé), jamais par le moteur. Sa présence dit que le dé est tombé : le registre
   *  de touche APPLIQUE l'issue au lieu d'en redemander un, et un coup qui repasse par le registre après
   *  une autre fenêtre (Déviation) ne rejoue pas la sauvegarde. */
  sauvegarde?: { sauve: boolean };
  /** Le dé qui rattrape ce coup manqué est tombé (`coupManqueRattrape`), la touche refaite ou non. VDM 78 l.89 */
  rattrape?: true;
  /** Le Destin dépensé ou gardé par la cible avant les Dégâts de CE coup, DÉCIDÉ à sa fenêtre (`pendingFateSave`), jamais
   *  par le moteur : jumeau de `sauvegarde`, le registre de touche applique l'issue à la ré-entrée. CRB 025 l.25 ; #6166 */
  destin?: { nie: boolean };
  /** Les Blessures que l'objet porté de la cible retranche de CE coup, TIRÉES à la porte (étape de dé), jamais par le
   *  moteur : jumelles de `sauvegarde`, le registre de touche ne redemande pas de dé. ADE II 21 l.479 */
  absorption?: number;
  /** Le Test qui amortit CE coup est tombé, ses Dégâts retranchés (`amortirLeCoup`) : jumeau de `sauvegarde`, le registre de
   *  touche ne le redemande pas. VDM 69 l.50 */
  amortiParTest?: true;
  /** Le Bonus d'Endurance que la cible compte une seconde fois contre CE coup, son amorti consommé. LSS 42 l.65 */
  amorti?: number;
  /** Les Blessures que l'attaquant rend à la cible par CE coup, son report consommé. DSLF 024 l.11 */
  report?: number;
  /** +1 Avantage gagné par l'attaquant (true) ou le défenseur (false), null = aucun. */
  advantageTo: Exclude<VainqueurOppose, 'egalite'> | null;
  defenderDefeated: boolean;
  /** Détail du jet d'attaque (cible, d100, DR) — pour la modale. */
  attackerDetail?: RollBreakdown;
  /** Le jet d'une pièce de bordée, à la place du détail d'un Test (`JetDePiece`). */
  jetDePiece?: JetDePiece;
  /** Détail du jet de défense en Test opposé (cible, d100, DR) — absent si non opposé. */
  defenderDetail?: RollBreakdown;
  /** L'échange contre la cible visée `cibleId`, sa défense comprise, d'un tir porté sur un autre. LDB 14 l.104, l.114 ; CRB 036 l.203 */
  echangeVise?: AttackResult & { cibleId: string };
  /** Qui a jeté la défense à la place de la cible (`SubstitutionJetee.par`). DPG 28 l.23 */
  opposant?: string;
  /** Frappe Mortelle (LDB 14 l.9 / 85 l.299) : touche de mêlée réussie d'un attaquant plus grand
   *  → balayage possible vers un autre adversaire à portée. Orchestré par le store/combat/. */
  cleave?: boolean;
  /** Arme avec laquelle le défenseur a PARÉ (mode parade uniquement) — sert aux Critiques du Test
   *  opposé (Piège-lame, LDB 62 l.276) et à la Maladresse défensive d'une arme Dangereuse. */
  parryWeapon?: Weapon;
  /** Cible Inconsciente — règle optionnelle « mort-auto » (LDB 16 l.113) : en CORPS À CORPS, la cible
   *  est tuée automatiquement. Le store applique la mise hors de combat MORTELLE par le chemin des morts
   *  normales (finalizeHeroDeath → Destin possible). Absent/false = comportement « critique » (RAW). */
  autoKill?: boolean;
  /** La munition que ce coup a tirée, une unité, relevée avant son décompte (`consumeAmmo`) ; un long feu la rend
   *  (`garderLeCoup`). DPG 27 l.17 */
  munition?: ItemInstance;
  /** Ce que le coup a fait, que l'hôte rédige (`coupAuJet`, `coupApplique`) ; le gain de la cible d'un coup manqué
   *  revient au noyau (`coupDApresLElan`). */
  issue: Exclude<IssueDuCoup, { genre: 'rateEtAvantage' }>;
  /** La conséquence que le mode de touche déclare à l'après-coup (`modificateursDeTouche`). CRB 021 l.592 ; CRB 021 l.195 */
  suiteDuMode?: SuiteDuMode;
  /** Les Défauts d'armure que l'attaquant ignore avec l'arme du coup (`defautsIgnoresDe`). CRB 021 l.676 */
  defautsIgnores?: readonly string[];
  /** La touche n'est pas portée par un Test d'attaque de son auteur : frappe passive du défenseur, portée par son Test de
   *  défense gagné (`toucheDuTestDeDefense`), ou touche sans jet propre (`ToucheSansJet`). LDB 10 l.1033 ; AA 86 l.79 */
  frappePassive?: true;
  /** Le défenseur a pris l'Avantage de l'attaquant : il n'inflige aucun Dégât sur ce coup. LDB 10 l.1008 ; AA 86 l.93 */
  renverse?: true;
}

declare const NEE: unique symbol;
/** Un coup qui touche, né par `naitreLaTouche`, relance de sa Localisation tranchée. LDB 18 l.53, l.55 ; AA 45 l.5, l.11 */
export interface CoupQuiTouche extends CoupPorte { hit: true; readonly [NEE]: true }
// eslint-disable-next-line murs/marques -- #2763 : la réunion de la touche et du manque, pas un second nom de la marque : `as CoupQuiTouche` reste refusé.
export type AttackResult = CoupQuiTouche | (CoupPorte & { hit: false });

/** Fait naître une touche, sa nouvelle Localisation tranchée : `relance`, ou celle de la touche (`gardee`). LDB 18 l.53, l.55 ; AA 45 l.5, l.11 */
export const naitreLaTouche = (coup: Omit<CoupPorte, 'critLocation'>, relance: NouvelleLocalisation | 'gardee'): CoupQuiTouche =>
  // eslint-disable-next-line murs/marques -- #2763 : l'unique cast de la marque, `naitreLaTouche` est son seul constructeur.
  ({ ...coup, ...(relance === 'gardee' ? {} : { critLocation: relance }), hit: true }) as CoupQuiTouche;

/** Les conséquences qu'un mode de touche laisse à l'après-coup du coup qui l'a consommé. CRB 021 l.191, l.195, l.592 */
export type SuiteDuMode = 'repousseAuBouclier' | 'repoussePerturbante' | 'desarmement' | 'battement' | 'coupBas';

/** Reprend un jet de combat (attaque ou défense) avant ses modificateurs de DR pour une nouvelle résolution. */
export function hydrateAttackTR(d: Parameters<typeof hydrateTR>[0] & Pick<RollBreakdown, 'modsDR'>, cat: Catalogue): TestResult {
  return bumpSL(hydrateTR(d), -sommeDesDRComptes(d, d.modsDR), getTestPolicy(cat));
}

/** Détail d'AFFICHAGE d'un jet de combat. La valeur nue voyage AVEC lui (`nue`, lue sur le
 *  `TestResult` décrit) : sans elle, tout jet réhydraté du détail (Chance, dé posé, ré-opposition)
 *  reprendrait `base` — la valeur TESTÉE — et rouvrirait le départage mixte (`LDB 12 l.160`). */
const bd = (label: string, base: number, t: TestResult, c: AttackComposition, cat: Catalogue, mode?: DefenseMode): RollBreakdown => {
  // La Difficulté n'est PAS recomposée ici : elle est POSÉE par qui a roulé le jet, avec les
  // modificateurs qui ont fait la cible. `bd` la relaie — un détail d'affichage ne redécide rien.
  const compte = bumpSL(t, sommeDesDRComptes(t, c.modsDR), getTestPolicy(cat));
  return {
    label,
    ...(mode ? { mode } : {}),
    base,
    ...(t.base != null ? { nue: t.base } : {}),
    modifier: t.target - base,
    mods: c.mods, difficulty: c.difficulty,
    ...(c.difficultyCombined != null ? { difficultyCombined: c.difficultyCombined } : {}),
    ...(c.difficultyParts ? { difficultyParts: c.difficultyParts } : {}),
    ...(c.modsDR ? { modsDR: c.modsDR } : {}),
    ...cibleMesuree(compte),
    roll: compte.roll,
    success: compte.success,
    sl: compte.sl,
  };
};
export const DEFENSE_LABEL: Record<'parade' | 'esquive', string> = { parade: t('valeur.parade'), esquive: t('valeur.esquive') };

/**
 * La combinaison des modificateurs d'un Test : la famille `circonstance` entre dans les deux sommes plafonnées
 * (`combat-plafond-bonus-difficulte`/`-malus`, règles optionnelles du `4e`), la famille `jet` (ressources et États du
 * jeteur, Soutien) s'ajoute hors plafond ; le `5e` combine sans plafond. LDB 14 l.48, l.89-94 ; LDB 16 l.11, l.13 ;
 * LDB 12 l.189 ; CRB 024 l.63
 */
export function combineMods(mods: ModLine[], cat: Catalogue = catalogueDuProcessus()): number {
  let pos = 0;
  let neg = 0;
  let free = 0;
  for (const m of mods) {
    if (m.famille !== 'circonstance') free += m.value;
    else if (m.value >= 0) pos += m.value;
    else neg += m.value;
  }
  const capBonus = regleActive('combat-plafond-bonus-difficulte', cat) ?? Number.POSITIVE_INFINITY;
  const capMalus = regleActive('combat-plafond-malus-difficulte', cat) ?? Number.POSITIVE_INFINITY;
  return free + Math.min(capBonus, pos) + Math.max(-capMalus, neg);
}

/** Les modificateurs négatifs d'un jet de combat : ceux que sa valeur a fondus (`dansLaValeur`), ce que ceux de sa cible
 *  lui ôtent une fois combinés (`combineMods`), et ses DR, comptés après le dé. CRB 021 l.652 ; CRB 024 l.58-75 */
function malusDeCombat(m: Pick<ModificateursDuTest, 'mods' | 'modsDR'>, dansLaValeur: readonly ModLine[], cat: Catalogue): MalusDuJet {
  const negatif = (n: number, v: number): number => n + Math.min(0, v);
  return {
    valeur: dansLaValeur.reduce((n, l) => negatif(n, l.value), 0) + combineMods(m.mods, cat) - combineMods(m.mods.filter((l) => l.value > 0), cat),
    dr: 0,
    apresLeDe: m.modsDR.reduce((n, l) => negatif(n, l.dr), 0),
  };
}

/** Ce que les modificateurs pesant sur la CIBLE DU d100 (le nombre visé) font de la Difficulté d'un
 *  jet de combat — forme UNIQUE, lue par le pré-jet (`noyau/rollSeam.ts`, monteur canonique) comme
 *  par le post-jet (`bd`). « Cible » désigne ici le NOMBRE visé, jamais l'adversaire. */
export interface DifficultyComposition {
  /** Difficulté à AFFICHER : le palier composé quand il tombe sur un cran de l'échelle, la déclarée sinon. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle (`LDB 14` n'en
   *  nomme pas) : l'AFFICHAGE en compose « Combinée (+30) ». Présent ⇒ `difficulty` est la DÉCLARÉE et
   *  ne doit JAMAIS s'afficher seule. */
  difficultyCombined?: number;
  /** Composition du palier (circonstances + écart du plafond) : ces lignes ne sont PLUS dans `mods`. */
  difficultyParts?: ModLine[];
  /** Ce qui reste en CHIPS — hors table (`LDB 14 l.48`), plus l'écart du plafond quand rien n'est composé. */
  mods: ModLine[];
  /** Combinaison PLAFONNÉE des seules circonstances (`LDB 14 l.89-94`) — 0 sans circonstance. */
  circCombined: number;
}

/** La Difficulté d'un jet réduite à ce qui la NOMME : le cran de l'échelle, plus le modificateur RÉEL
 *  quand la composition n'en atteint aucun. DÉRIVÉE de `DifficultyComposition` — même paire, mêmes noms
 *  de champs : ce que le moteur transporte est ce que l'affichage met en mots (`noyau/difficultyText`). */
export type DifficultyShown = Pick<DifficultyComposition, 'difficulty' | 'difficultyCombined'>;

/** La Difficulté d'un jet de combat composée de ce qui pèse sur sa cible. LDB 14 l.48, l.89-94 ; LDB 13 l.118 ; CRB 024 l.58-63 */
export function composeDifficulty(declared: Difficulty, surLaCible: ModLine[], cat: Catalogue = catalogueDuProcessus()): DifficultyComposition {
  const circonstances = surLaCible.filter((m) => m.famille === 'circonstance');
  const circBrut = circonstances.reduce((s, m) => s + m.value, 0);
  const circCombined = combineMods(circonstances, cat);
  // L'amputation du plafond est une LIGNE : sans elle, elle ne serait imputable à personne.
  const ecretage: ModLine[] = circCombined === circBrut
    ? []
    : [{ label: 'plafond Difficultés', value: circCombined - circBrut, famille: 'circonstance', ref: RULE_REF['combiner-les-difficultes'] }];
  if (!circonstances.length || !entreeOfferteDe('regles', 'combiner-les-difficultes', cat) || modificateurDeDifficulte(declared, '4e') !== 0) {
    return { difficulty: declared, mods: [...surLaCible, ...ecretage], circCombined };
  }
  const parts = [...circonstances, ...ecretage];
  const mods = surLaCible.filter((m) => m.famille !== 'circonstance');
  const cran = exactDifficultyFromModifier(circCombined);
  return cran
    ? { difficulty: cran, difficultyParts: parts, mods, circCombined }
    : { difficulty: declared, difficultyCombined: circCombined, difficultyParts: parts, mods, circCombined };
}

/** Difficulté d'un jet de COMBAT composée par ce qui pèse sur sa cible : Intermédiaire à la source
 *  (`LDB 13 l.118`), puis la table (`LDB 14 l.89-94`). SEUL point d'entrée des résolveurs — ils
 *  composent avec les modificateurs qui ont RÉELLEMENT fait la cible, une fois. */
export type AttackComposition = DifficultyComposition & { modsDR?: LigneDeDR[] };

export function composeAttack({ mods, modsDR }: ModificateursDuTest, cat: Catalogue = catalogueDuProcessus()): AttackComposition {
  return { ...composeDifficulty('intermediaire', mods, cat), ...(modsDR.length ? { modsDR } : {}) };
}

/**
 * COMPTEUR des re-dérivations qui ont RECOMPOSÉ faute de composition transportée (#1153 L4) — sonde
 * partagée, patron `ANONYMES`/`REPLIS_DEUX_CIBLES`. Un site de re-dérivation qui oublie le transport
 * retombe dans le défaut d'origine (Difficulté d'une attaque qui change parce qu'on dépense sa
 * Chance) : le repli reste possible — un appel direct hors flux doit rester résoluble — mais il ne
 * peut plus être SILENCIEUX. Inerte en PROD hors journal.
 */
export const REDERIVATIONS = { recomposees: 0 };

/** Repli du transport : compose depuis le contexte APPAUVRI du re-jet, et le DIT. */
function compoDeRepli(mods: ModificateursDuTest, site: string, cat: Catalogue): AttackComposition {
  REDERIVATIONS.recomposees += 1;
  console.error(`[combat] ${site} : re-dérivation SANS Difficulté transportée — recomposée depuis un contexte appauvri (ni distance, ni env, ni flanc/dos). Passer \`frozenDifficulty(detail d'origine)\` au call-site.`);
  return composeAttack(mods, cat);
}

/**
 * REPREND la Difficulté d'un jet DÉJÀ résolu (`RollBreakdown`) pour la transporter telle quelle vers
 * une re-dérivation (#1153 L4) — Chance « +1 DR », dé choisi, Résilience, touche déviée. Dépenser un
 * point ne rejoue pas les circonstances : re-composer depuis le contexte appauvri du re-jet (sans
 * distance, sans env, sans flanc/dos) changerait la Difficulté AFFICHÉE d'une attaque déjà tranchée.
 * `circCombined` se relit de la composition portée (les `difficultyParts` en SONT la somme).
 */
export function frozenDifficulty(d: RollBreakdown): AttackComposition;
export function frozenDifficulty(d: RollBreakdown | undefined): AttackComposition | undefined;
export function frozenDifficulty(d: RollBreakdown | undefined): AttackComposition | undefined {
  if (!d) return undefined;
  const parts = d.difficultyParts;
  return {
    difficulty: d.difficulty,
    ...(d.difficultyCombined != null ? { difficultyCombined: d.difficultyCombined } : {}),
    ...(parts ? { difficultyParts: parts } : {}),
    mods: d.mods ?? [],
    ...(d.modsDR ? { modsDR: d.modsDR } : {}),
    circCombined: (parts ?? []).reduce((s, m) => s + m.value, 0),
  };
}

/** Liste commune des modificateurs de cible en défense pour le pré-jet (`previewDefense`),
 *  le jet (`rollMeleeDefender`) et le détail résolu (`combineOpposed`).
 *  LDB 62 l.296-300 ; CRB 086 l.47 ; CRB 036 l.142, l.144 ; CRB 021 l.336 ; LSS 10 l.55 */
export function defenseTargetMods(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  parryWeapon: Weapon | undefined = undefined,
  vsWeapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  sub: SubstitutionJetee | undefined = undefined,
): ModificateursDuTest {
  const mods = defenseModifiers(defender, mode, defenseEnv, parryWeapon, cat, sub, vsWeapon);
  if (mode === 'parade' && getTestPolicy(cat).inversion === 'avantage') verser(mods, ...inversionsALaParade(parryWeapon, vsWeapon, cat));
  const rapide = mode === 'parade' ? rapideParryMod(vsWeapon, parryWeapon, cat) : 0;
  if (rapide) mods.mods.push({ label: 'Rapide', value: rapide, famille: 'jet', ref: RULE_REF.rapide });
  if (mode === 'parade' && parryWeapon) mods.mods.push(...lignesDeParadeDeLObjet(parryWeapon, cat));
  if (mode === 'parade' && vsWeapon && !defenseEnv?.sansAllonge && armePlusLongue(parryWeapon, vsWeapon)) verser(mods, ligneDeRegle('allonge-longueur-d-arme', 'parade-arme-plus-longue', undefined, cat));
  return mods;
}

/** Les inversions que l'arme `parryWeapon` donne à sa parade, contre une attaque de mêlée. LSS 10 l.55 */
export const inversionsALaParade = (parryWeapon: Weapon | undefined, vsWeapon: Weapon | undefined, cat: Catalogue): LigneDeSource[] =>
  (vsWeapon?.type === 'melee' ? inversionsDeLArme(parryWeapon, 'paradeDuDefenseur', { attaquant: undefined, cible: null }, cat) : []);

/** LDB 62 l.170 ; LDB 62 l.28, l.156 */
export function weaponReachPenalty(attackerWeapon: Weapon, targetMelee: Weapon | undefined, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return regleActive('combat-longueur-arme', cat) && armePlusLongue(targetMelee, attackerWeapon) ? ligneDeRegle('allonge-longueur-d-arme', 'arme-plus-longue', undefined, cat) : null;
}

/**
 * DR psychologique de l'attaquant contre `target`, porté par l'`attackDR` de chaque Psychologie active, nul sous
 * immunité (`isPsychImmune`) ; appliqué une fois à `atkSL` par résolution d'attaque. LDB 21 l.21, l.27, l.41, l.75,
 * l.81 ; LDB 17 l.59 ; CRB 041 l.39
 */
export function psychDRAdjust(attacker: Combatant, target: Combatant | null, cat: Catalogue = catalogueDuProcessus()): number {
  if (!target || isPsychImmune(attacker, undefined, cat)) return 0;
  const psy = afflictionsDe(attacker, cat);
  // Siège unique de l'immunité de canal, partagé avec `fearSourceFor`. LDB 21 l.41, l.75
  const fearCancelled = psychImmuneToFrom(attacker, sourceCombattant(target), PSY.peur, cat);
  let dr = 0;
  // CRB 041 l.39
  const toujours = traitsToujoursEnvers(attacker, sourceCombattant(target), cat);
  for (const d of toujours) if (d.attackDR?.vs === 'group') dr += d.attackDR.amount;
  // LDB 21 l.27
  const dejaComptees = new Set<string>();
  for (const p of psy) {
    const entree = entreeDe('psychologies', p.type, cat);
    const adr = entree?.attackDR;
    if (!adr || (adr.vs === 'group' && entree.enversLaCibleToujours)) continue;
    const applies = adr.vs === 'source'
      ? p.sourceId === target.id && sousPeur(p) && !dejaComptees.has(p.type)
      : adr.vs === 'group'
        ? !!p.active && !!p.cible && vise(p.cible, sourceCombattant(target), 'appartenance', attacker, cat) // LDB 21 l.41 ; #3045
        : !!p.active; // 'any' : Amour/Camaraderie (défense), dès lors qu'actif
    if (!applies || (adr.amount < 0 && fearCancelled)) continue; // malus de Peur effacé par Haine/Amour
    if (adr.vs === 'source') dejaComptees.add(p.type);
    dr += adr.amount;
  }
  return dr;
}

/** Lignes de mod des ÉTATS d'un combattant — SOURCE UNIQUE des trois producteurs (attaque, défense,
 *  Test de combat « brut »). Chaque composante de la pénalité arrive NOMMÉE et liée au Codex
 *  (`combatTestPenaltyParts`) : le gagnant du pool non-cumul porte le nom de SON État (« −30 Brisé »),
 *  le sort et le symptôme qui stackent gardent chacun leur ligne. `[]` si rien ne pèse. `ctx` = le Test
 *  courant (Compétence, sens, maladie), contre lequel se lisent les pénalités restreintes. */
export function conditionModLines(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return combatTestPenaltyParts(c, ctx, cat);
}

/** Le moteur ne lit pas la partie : une source à Condition s'y verse au dé, par le noyau (`modulerLeJet`). */
const SANS_ETAT_DE_PARTIE = (): boolean => false;

/** Contexte d'une attaque pour `attackModifiers` : une distance mesurée (`distanceTiles`, en cases) voyage avec
 *  l'échelle de sa scène (`metresPerTile`, `sceneMetresPerTile`), LDB 15 l.12. */
export type AttackModOpts = { kind: 'melee' | 'distance'; location?: HitLocation | null; emplacement?: DerivationDeTouche['emplacement']; env?: LigneDeModificateur[]; flankRear?: boolean;
  /** Un tiers s'oppose au coup à la place de la cible (`SubstitutionJetee.par`). DPG 28 l.23 ; EW 19 l.116 */
  oppose?: boolean;
  /** Le solde d'Avantage du jet, tombé ou attendu (`soldeDuTest`), que lit la Localisation visée ; absent avant lui. */
  solde?: number;
  /** Le jet n'est pas tombé : l'Avantage que l'État de la cible donnera d'ici là compte (`avantageDeLAssaut`). */
  aVenir?: true }
  & ({ distanceTiles?: undefined } | { distanceTiles: number; metresPerTile: number; resolveTrapping: TrappingResolver });

/** `c` vise-t-il `cible` : sa visée vaut contre elle seule quand elle retient sa cible. LDB 14 l.61 ; CRB 036 l.175 */
export const viseLaCible = (c: Combatant, cible: Combatant | null): boolean =>
  (typeof c.aiming === 'object' ? c.aiming.cible === cible?.id : !!c.aiming);

/** Les circonstances de l'attaque de `c` contre `cible` à l'arme `weapon`, son jet au solde d'Avantage `solde`. CRB 021 l.9, l.71, l.101, l.175, l.632 */
export const circonstancesDe = (c: Combatant, cible: Combatant | null, solde: number | undefined, weapon: Weapon): CirconstancesDuCoup =>
  ({ charge: !!c.chargedThisTurn || !!weapon.enCharge, visee: viseLaCible(c, cible), avantage: (solde ?? 0) > 0 });

/** La Localisation que vise l'attaque : le corps, quand le coup bas armé la porte à mains nues, sinon `declaree`.
 *  CRB 021 l.191 */
export const localisationDuCoup = (c: Combatant, weapon: Weapon, declaree: HitLocation | null | undefined): HitLocation | undefined =>
  (c.modeDeTouche === 'coupBas' && isUnarmed(weapon) ? 'corps' : declaree ?? undefined);

/** La ligne d'une attaque qui vise `lieu`, Localisation d'un corps ou emplacement d'une coque, ou, sans `lieu`, qui frappe un
 *  véhicule en marche, ce que les Talents de l'attaquant en laissent ; `null` sans pénalité, dont une créature plus grande de
 *  deux catégories et un navire frappé en mêlée. LDB 14 l.73 ; LDB 76 l.39 ; LDB 10 ; EDOC 047 l.5 ; MDG 68 l.47 ;
 *  CRB 036 l.179 ; CRB 021 l.101, l.175 ; HEPG 42 l.69 ; EW 20 l.72 */
export function ligneDeLocalisationVisee(
  attacker: Combatant, target: Combatant | null, weapon: Weapon, lieu: string | undefined, solde: number | undefined, cat: Catalogue,
): LigneDeModificateur | null {
  if (weapon.critiqueChoisi || (target && weapon.type === 'melee' && estNavire(target, cat) && !defenseurImmobile(target, cat))) return null;
  if (target && !isVehicle(target) && (sizeGap(target.size, attacker.size, cat) >= 2 || assautFausse(target, weapon.type, 'localisationAuChoix', cat))) return null;
  if (lieu && target && isVehicle(target) && hullNavalTraits(target, cat).some(({ id }) => entreeDe('navalTraits', id, cat)?.viseeLevee?.id === lieu)) return null;
  const l = ligneDeRegle('viser-une-localisation', lieu ? 'localisation' : 'vehicule-en-marche', {
    ajuste: (mod) => penaliteDeLocalisationVisee(attacker, mod, weapon.type, lieu, weapon, circonstancesDe(attacker, target, solde, weapon), cat, target ?? undefined),
  }, cat);
  return l && montantDe(l) ? l : null;
}

/** Les lignes que le service d'une pièce pose à son tir (`armeServie`), seul ou en bordée. MDG 58 l.25 ; ADE II 29 l.124 ; DPG 27 l.7 ; DPG 29 l.38 */
export function lignesDuService(weapon: Weapon, cat: Catalogue): LigneDeModificateur[] {
  const { crewedTohitPenalty, crewTeamIncomplete, servantsManquants, nacelleInstable } = weapon;
  return [
    crewedTohitPenalty ? { label: 'Sous-effectif (Défaut redoublé)', value: crewedTohitPenalty, famille: 'jet', ref: { category: 'qualities', id: 'arme-d-equipe' } } satisfies ModLine : null,
    crewTeamIncomplete ? ligneDeRegle('equipe-incomplete-machine-de-guerre', 'equipe-incomplete', undefined, cat) : null,
    servantsManquants ? ligneDeRegle('servants-manquants', 'par-servant', { ajuste: (parServant) => parServant * servantsManquants }, cat) : null,
    nacelleInstable ? ligneDeRegle('nacelle-instable', 'tir', undefined, cat) : null,
  ].filter((l) => l !== null);
}

/** La peine du Test d'attaque que porte la manœuvre déclarée de `weapon`, à l'échelle du cœur. AA 85 l.28 ; CRB 024 l.67-75 */
function ligneDeLaManoeuvre({ manoeuvre }: Weapon, cat: Catalogue): LigneDeModificateur | null {
  if (!manoeuvre?.difficulty) return null;
  const coeur = coeurDeLaPartie(cat);
  const mod = modificateurDeDifficulte(manoeuvre.difficulty, coeur);
  const ligne = { label: manoeuvre.label, famille: 'circonstance' as const, ref: { category: 'maneuvers' as const, id: manoeuvre.id } };
  return POLITIQUES_DU_COEUR[coeur].echelle === 'dr' ? { ...ligne, dr: mod } : { ...ligne, value: mod };
}

/**
 * Modificateurs étiquetés d'un Test d'attaque (source UNIQUE : le moteur les somme pour le jet,
 * l'UI les affiche), rangés par colonne : la valeur et le DR. Les valeurs des règles chiffrées se lisent dans leur
 * fiche (`ligneDeRegle`), de valeur ou de DR selon la rangée en vigueur : Avantage (LDB 14 l.213), portée
 * (LDB 14 l.54-84 ; CRB 036 l.158), Viser (LDB 14 l.61 ; CRB 036 l.160), Précise (LDB 62 l.290), Localisation visée
 * (LDB 14 l.73 ; CRB 036 l.179), Cible vulnérable (LDB 14 l.64).
 */
export function attackModifiers(
  attacker: Combatant,
  target: Combatant | null,
  weapon: Weapon,
  opts: AttackModOpts,
  cat: Catalogue = catalogueDuProcessus(),
): ModificateursDuTest {
  if (seLargue(weapon, cat)) target = null; // DPG 27 l.115
  const out: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(out, advantageModLine(attacker, cat, avantageCompteAuTest(attacker, { attaque: opts.kind }, cat) + (opts.aVenir && target ? avantageDeLAssaut(attacker, target, opts.kind, cat) : 0)));
  const teste = attackTestOf(attacker, weapon, opts.kind, { cat });
  const etat: EtatTestCtx = { skill: teste.skill, characteristic: weapon.resolveChar ?? (opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat'), attaque: opts.kind, ...(target ? { autrePartie: target.id, vsGroups: groupesDe(target, cat) } : {}) };
  out.mods.push(...conditionModLines(attacker, etat, cat));
  verser(out, ...drDesEffets(attacker, etat, cat), ...drDesEtats(attacker, etat, cat), ...drPassifs(attacker, etat, cat), ...desavantageDesEtats(attacker, etat, cat), ...sourcesDAvantage(attacker, { ...teste, attaque: opts.kind }, SANS_ETAT_DE_PARTIE, cat));
  if (attacker.nextActionPenalty) out.mods.push({ label: 'Maladresse (Round précédent)', value: attacker.nextActionPenalty, famille: 'jet', ref: RULE_REF['maladresse-tableau-des-oups'] });
  // Amputation (LDB 18 l.249/261) : pénalité CONTEXTUELLE à l'arme — s'applique ssi l'arme implique la main blessée.
  out.modsDR.push(...drDePrise(attacker, weapon));
  if (target && opts.kind === 'melee') out.sources.push(...cibleSansVue(target));
  const amp = amputationCombatPenalty(attacker, weapon, cat);
  if (amp) out.mods.push({ label: 'Amputation', value: amp, famille: 'jet', ref: RULE_REF.amputation });
  // LDB 21 l.21, l.27, l.41 : `psychDRAdjust`.
  if (opts.kind === 'distance') {
    // Portée RÉSOLUE à l'usage (jet `{bf}` → BF×N ; mètres fixes inchangés) + modificateur de la munition tirée.
    const rangeM = opts.distanceTiles == null ? null : porteeDeTir(opts.resolveTrapping, attacker, weapon, cat);
    const band = opts.distanceTiles != null && rangeM != null ? bandeDuCoup(opts.distanceTiles, rangeM, opts.metresPerTile, attacker, target, cat, reglesIgnorees(attacker, weapon, cat)) : null;
    const sansPorteeAuContact = !!target && isEngagedWith(attacker, target, cat) && qualiteACapacite(weapon, 'sansModificateurDePorteeAuContact', cat) !== undefined; // CRB 086 l.254
    if (band && !sansPorteeAuContact) {
      const sansPenalite = qualiteACapacite(weapon, 'sansPenaliteDePortee', cat) !== undefined; // LSS 32 l.43
      const l = ligneDeRegle('portee-d-une-arme', band, { ajuste: (mod) => (sansPenalite ? Math.max(0, mod) : sniperRangeAdjust(attacker, band, mod, cat)) }, cat); // LDB 10 ; CRB 021 l.604
      if (l && montantDe(l)) verser(out, l);
    }
    if (viseLaCible(attacker, target)) verser(out, ligneDeRegle('viser', 'viser', undefined, cat));
    const pointage = attacker.pointage?.arme === weapon.uid ? qualiteACapacite(weapon, 'pointage', cat) : undefined;
    if (pointage && attacker.pointage) out.mods.push({ label: pointage.qualite.def.key, value: attacker.pointage.mod, famille: 'jet', ref: pointage.qualite.ref });
    // Salve (Aux Armes p.126) : la pénalité par tir SUPPLÉMENTAIRE du Round est celle de la qualité.
    const salve = qualiteACapacite(weapon, 'salvo', cat)?.qualite;
    const suivants = (salve?.caps?.salvo?.parTirSuivant ?? 0) * (attacker.shotsThisTurn ?? 0);
    if (salve && suivants) out.mods.push({ label: `${salve.def.key} (tir suivant)`, value: suivants, famille: 'jet', ref: salve.ref });
    // Une Nuée ignore la Taille (LDB 85 l.253) ; son bonus au tir est une op de son trait.
    const ignorees = reglesIgnorees(attacker, weapon, cat);
    if (target) verser(out, ...incomingAttackLines(target, 'distance', { attaquant: attacker, deja: opts.env, sansCouvert: ignorees.has('cible-sous-couverture') }, cat));
    if (target && !target.swarm && !ignorees.has('taille-cible-au-tir')) verser(out, ligneDeTailleAuTir(attacker, target, cat)); // Tireur d'élite (LDB 10)
  } else if (target) {
    if (attacker.elanDeCharge) verser(out, ligneDeRegle('charge-en-avantage-de-groupe', 'premier-test-de-corps-a-corps', undefined, cat)); // AA 84 l.89
    verser(out, ...incomingAttackLines(target, 'melee', { attaquant: attacker, flankRear: opts.flankRear, deja: opts.env }, cat));
    // Option « Longueur d'Arme » (LDB 62 l.170).
    verser(out, weaponReachPenalty(weapon, target.weapons?.find((w) => w.type === 'melee'), cat));
    const immobile = opts.oppose ? undefined : defenseurImmobile(target, cat);
    if (immobile) out.modsDR.push({ label: t('ecran.jet.defenseurImmobile', { dr: avecSigne(immobile.dr) }), dr: -immobile.dr, famille: 'circonstance', ref: { category: 'tablesDeCoque', id: immobile.table } }); // DPG 28 l.23
  }
  // Le plus petit, mêlée ET tir (LDB 85 l.366), sauf le tir sur une coque dont la Taille est déclarée (EW 19 l.118).
  // Une Nuée ignore TOUTES les règles de Taille (l.253).
  if (target && !attacker.swarm && !target.swarm && !(opts.kind === 'distance' && target.size && isVehicle(target)) && sizeGap(attacker.size, target.size, cat) < 0) verser(out, ligneDeRegle('taille-modificateurs-en-combat', 'plus-petit', undefined, cat));
  out.mods.push(...lignesDAttaqueDeLObjet(weapon, { attaquant: attacker, cible: target }, cat));
  if (getTestPolicy(cat).inversion === 'avantage') verser(out, ...inversionsDeLArme(weapon, 'attaque', { attaquant: attacker, cible: target }, cat));
  verser(out, ...lignesDuService(weapon, cat));
  const visee = opts.emplacement?.id ?? localisationDuCoup(attacker, weapon, opts.location);
  // SWC 05 l.49-51 ; EDOC 047 l.5 ; AA 77 l.5
  if (visee || (opts.kind === 'melee' && target && isVehicle(target) && seDeplace(target) && !defenseurImmobile(target, cat))) verser(out, ligneDeLocalisationVisee(attacker, target, weapon, visee, opts.solde, cat));
  verser(out, ligneDArmeHorsDeSaTaille(attacker, weapon, cat));
  verser(out, ligneDeLaManoeuvre(weapon, cat));
  // Main secondaire (LDB 14 l.78 ; CRB 036 l.170) ; Ambidextre la réduit via le registre combatFeatures.
  if (weapon.hand === 'secondaire') verser(out, penaliteDeMainSecondaire(attacker, cat, opts.kind));
  // AA 55 l.15 : la retenue du gantelet compte au DR quand sa rangée en vigueur est de DR.
  if (!weapon.resolveChar) out.modsDR.push(...activeCharTestDRParts(attacker, opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat', { weaponHand: weapon.hand, deuxMains: weapon.hands === 2 }, cat));
  const tested = combatSkillPick(attacker, opts.kind, weapon, { cat }); // LDB 62 l.178
  out.mods.push(...lignesDuCiel(attacker.ciel, { ck: opts.kind === 'distance' ? 'capacite-de-tir' : 'capacite-de-combat', skill: tested.skill }, cat)); // EDOC 052 l.35 ; MDG 63 l.26
  // DR du maniement hors de la Spé du Groupe. CRB 086 l.114 ; CRB 086 l.118
  const groupe = groupeDeLArme(weapon, cat);
  if (tested.consequence?.dr && groupe) out.modsDR.push({ label: libelleDe('weaponGroups', groupe, cat), dr: tested.consequence.dr, famille: 'jet', ref: { category: 'weaponGroups', id: groupe } });
  // Modificateurs WEAPON-CONTEXTUELS dérivés de la SCÈNE (couvert / obscurité / météo au TIR /
  // mouvement / tir-mêlée), calculés côté state (combat/) et injectés ici — la table de
  // Difficultés de Combat n'est pas exhaustive.
  if (opts.env) verser(out, ...opts.env);
  if (opts.kind === 'melee' && target && effetActif(target, EFFET_BATTU)) verser(out, { label: t('ecran.jet.battue'), famille: 'circonstance', ref: RULE_REF.battement, sens: 'avantage', cause: 'talents/battement' }); // CRB 021 l.63
  return out;
}

/** La ligne de Taille de la cible d'un tir : celle de sa catégorie quand la fiche en vigueur la chiffre, sinon celle de
 *  sa Taille Monstrueuse ou comparée à celle du tireur. LDB 14 l.116-129 ; CRB 036 l.157 ; CRB 115 l.206-216 */
function ligneDeTailleAuTir(attacker: Combatant, target: Combatant, cat: Catalogue): LigneDeModificateur | null {
  const taille = effectiveSize(target.size);
  const absolue = ligneDeRegle('taille-cible-au-tir', taille, undefined, cat);
  if (absolue) return montantDe(absolue) ? absolue : null;
  if (taille === 'monstrueuse') return ligneDeRegle('taille-cible-au-tir', 'monstrueux', undefined, cat);
  const ecart = sizeGap(target.size, attacker.size, cat);
  return ecart > 0 ? ligneDeRegle('taille-cible-au-tir', 'plus-grand', undefined, cat)
    : ecart < 0 ? ligneDeRegle('taille-cible-au-tir', 'plus-petit', undefined, cat) : null;
}

/** Surnombre en mêlée (LDB 14 l.56/63/108) : `attackers` inclut l'attaquant courant. Renvoyé en `ModLine`
 *  pour injection via `env`. */
export function outnumberMod(attackers: number, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return ligneParSeuil('superiorite-numerique', attackers, cat);
}

/** « Tirer dans le tas » (LDB 14 l.104) : `group` inclut la cible elle-même. */
export function crowdMod(group: number, cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  return ligneParSeuil('tirer-dans-le-tas', group, cat);
}

/** Pénalité de main secondaire aux attaques de `c`, Ambidextre comprise : celle que l'attaque applique et
 *  que la fiche affiche, déduction faite des rangs rachetés ; `null` sans pénalité. LDB 14 l.78 ; LDB 10 ; LDB 18 l.261 ;
 *  CRB 036 l.170 ; CRB 021 l.25 ; CRB 038 l.280 */
export function penaliteDeMainSecondaire(c: Combatant, cat: Catalogue = catalogueDuProcessus(), mode: Weapon['type'] | 'parade' = 'melee'): LigneDeModificateur | null {
  const cle = mode === 'parade' ? 'parade-main-secondaire' : 'main-secondaire';
  const l = ligneDeRegle('main-secondaire', cle, { ajuste: (mod) => offHandPenalty(c, mod, cat) }, cat);
  if (!l || !montantDe(l)) return null;
  const perte = perteDeLaMainPrincipale(c, cat);
  if (!perte?.reeducationMainSecondaire || (perte.crb && mode === 'distance')) return l;
  const reste = montantDe(l) + perte.reeducationMainSecondaire * (estLigneDeDR(l) ? 1 : 5);
  if (reste >= 0) return null;
  return estLigneDeDR(l) ? { ...l, dr: reste } : { ...l, value: reste };
}

/** Pénalité de main secondaire d'une Parade, Ambidextre comprise ; `null` sans pénalité. LDB 62 l.149 ; LDB 14 l.78 */
function penaliteDeParadeSecondaire(defender: Combatant, cat: Catalogue): LigneDeModificateur | null {
  return penaliteDeMainSecondaire(defender, cat, 'parade');
}

/** Les deux armes à une main que tient `c`, celle de la main principale et celle de la main secondaire, chacune maniable
 *  de la main secondaire ; `undefined` sans paire. LDB 14 l.136 ; CRB 036 l.209 */
export function paireTenue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): { principale: Weapon; secondaire: Weapon } | undefined {
  const principale = c.weapons.find((w) => w.hand === 'main');
  const secondaire = c.weapons.find((w) => w.hand === 'secondaire');
  const maniable = (w: Weapon): boolean => {
    const objet = objetSourceDeLArme(c, w);
    return objet ? isOffHandEligible(objet, cat) : w.type === 'melee' ? (w.hands ?? 1) === 1 : qCanFireWhileEngaged(w, cat);
  };
  return principale && secondaire && maniable(principale) && maniable(secondaire) ? { principale, secondaire } : undefined;
}

/** L'arme de la main principale de `c`, une arme de profil sans main à défaut. */
const armePrincipale = (c: Combatant): Weapon | undefined => c.weapons.find((w) => w.hand === 'main') ?? c.weapons.find((w) => w.hand === undefined);

/** La Caractéristique d'Initiative de `c` en combat contre les adversaires qu'il a dans `tous` : sa base, ses Traits, l'ajout
 *  de son arme principale et ce que valent ces adversaires (`initiativeContre`).
 *  LDB 13 l.29 ; CRB 033 l.29 ; ADE II 21 l.222 ; SHP 06 l.23 */
export function initiativeEnCombat(c: Combatant, tous: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): number {
  const contre = passiveMods(c, cat).reduce((n, { op }) => (op.op === 'initiativeContre'
    && tous.some((x) => effectivelyHostile(c, x) && groupMatch(op.groupe.id, groupesDe(x, cat), cat)) ? n + op.amount : n), 0);
  return caracDeProfil(c, 'initiative', cat) + ajoutALInitiativeEnCombat(armePrincipale(c), cat) + contre;
}

/** Le bonus d'Initiative de combat (`initiativeAdjust`) de l'arme principale (`armePrincipale`) de `c` ; nul quand `c` tient
 *  une paire (`paireTenue`). CRB 086 l.224 ; M3 de #6968 */
export function bonusDInitiativeDeLArme(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const arme = armePrincipale(c);
  if (!arme || paireTenue(c, cat)) return 0;
  return initiativeAdjust(arme, cat);
}

/** L'arme `arme` de `c` porte-t-elle la Parade : capacité `parade` de ses qualités, ou forme que nomme une capacité
 *  `paradeADeuxArmes` de `c` quand l'arme est de sa paire tenue (`paireTenue`) ou compte pour deux (`compteDouble`). CRB 086 l.246 ; CRB 021 l.232 ;
 *  DPG 34 l.45 */
export function porteLaParade(c: Combatant, arme: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (resolveQualities(arme, cat).some((r) => r.caps?.parade)) return true;
  const forme = objetSourceDeLArme(c, arme)?.shape?.id;
  if (!forme || !formesParantesADeuxArmes(c, cat).includes(forme)) return false;
  if (resolveQualities(arme, cat).some((r) => r.caps?.compteDouble)) return true;
  const paire = paireTenue(c, cat);
  return !!paire && (paire.principale.uid === arme.uid || paire.secondaire.uid === arme.uid);
}

/** Pénalité de main secondaire d'une Parade, que lèvent une arme qui porte la Parade (`porteLaParade`) et la Spé possédée
 *  retenue (`combatSkillPick`) quand son Groupe est `opposeSansMainSecondaire`. LDB 62 l.149 ; LDB 14 l.78 ; CRB 086 l.246 */
function parryPenalty(defender: Combatant, weapon: Weapon | undefined, cat: Catalogue): LigneDeModificateur | null {
  if (!weapon || weapon.hand !== 'secondaire') return null;
  if (porteLaParade(defender, weapon, cat)) return null;
  if (opposeSansMainSecondaire(combatSkillPick(defender, 'melee', weapon, { ...EN_OPPOSITION, cat }).skill?.spec, cat)) return null;
  return penaliteDeParadeSecondaire(defender, cat);
}

/** La pénalité de l'arme `w` que `c` manie hors de sa Taille, sauf pour une arme naturelle ou sans Taille
 *  (`Weapon.natural`, `Weapon.sizeless`) et quand une pièce portée hors de sa Taille la lui retire déjà à tous les Tests
 *  (`porteHorsDeSaTaille`). ADE II 12 l.7, l.108 */
function ligneDArmeHorsDeSaTaille(c: Combatant, w: Weapon, cat: Catalogue): LigneDeModificateur | null {
  if (w.natural || w.sizeless || possessionASaTaille(w.sizeFor, c.size) || porteHorsDeSaTaille(c, cat)) return null;
  return ligneDeRegle('possession-pas-a-sa-taille', 'possession-pas-a-sa-taille', undefined, cat);
}

/** Modificateurs étiquetés d'un Test de défense, rangés par colonne, les lignes de contexte du mode (`defenseEnv`)
 *  comprises ; la table des modificateurs d'attaque n'y entre pas. LDB 14 l.79, l.82, l.182. LDB 62 l.149 ;
 *  CRB 024 l.31 ; CRB 036 l.151 */
export function defenseModifiers(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  weapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  sub: SubstitutionJetee | undefined = undefined,
  vsWeapon: Weapon | undefined = undefined, // DPG 34 l.143
): ModificateursDuTest {
  const out: ModificateursDuTest = { mods: [], modsDR: [...(sub?.modsDR ?? [])], sources: [] };
  verser(out, advantageModLine(defender, cat, avantageCompteAuTest(defender, sub ? { skill: sub.competence.id } : mode === 'parade' ? { attaque: 'melee' } : {}, cat)));
  const etat: EtatTestCtx = {
    ...(sub
      ? sub.competence.id === undefined ? { characteristic: sub.competence.characteristic } : { skill: sub.competence, characteristic: effectiveSkillCharKey(defender, sujetEmploye(defender, { skill: sub.competence }, cat), undefined, cat) }
      : { skill: mode === 'parade' ? { id: weaponSkillId('melee'), spec: testDeDefenseArmee(defender, mode, weapon, cat).skill?.spec } : mode === 'esquive' ? { id: 'esquive' } : undefined, characteristic: defenseTestChar(mode) ?? undefined }),
    ...(vsWeapon?.type === 'melee' ? { contexte: 'oppositionDeMelee' as const } : {}), autrePartie: defenseEnv?.autrePartie,
  };
  out.mods.push(...conditionModLines(defender, etat, cat));
  verser(out, ...drDesEffets(defender, etat, cat));
  if (mode === 'parade') verser(out, ...drDesEtats(defender, etat, cat), ...drPassifs(defender, etat, cat), ...desavantageDesEtats(defender, etat, cat));
  if (mode !== 'substituee') verser(out, ...sourcesDAvantage(defender, testDeDefenseArmee(defender, mode, weapon, cat), SANS_ETAT_DE_PARTIE, cat));
  verser(out, ligneDeLaGarde(defender, defenseTestOf(defender, mode, weapon, sub?.competence, cat), cat));
  if (mode !== 'substituee') verser(out, ...(defenseEnv?.[mode] ?? []));
  if (mode === 'parade') {
    verser(out, parryPenalty(defender, weapon, cat));
    const parante = weapon ?? defaultParryWeapon(defender, cat);
    verser(out, ligneDArmeHorsDeSaTaille(defender, parante, cat));
    // LDB 18 l.249 l.261
    const amp = weapon ? amputationCombatPenalty(defender, weapon, cat) : 0;
    if (amp) out.mods.push({ label: 'Amputation', value: amp, famille: 'jet', ref: RULE_REF.amputation });
    // AA 55 l.15
    out.modsDR.push(...drDePrise(defender, parante));
    if (!parante.resolveChar) out.modsDR.push(...activeCharTestDRParts(defender, 'capacite-de-combat', { weaponHand: parante.hand, deuxMains: parante.hands === 2 }, cat));
  }
  if (mode !== 'substituee' && defender.dualStrikeDefensePenalty) out.mods.push({ label: 'Maniement deux armes', value: defender.dualStrikeDefensePenalty, famille: 'jet', ref: RULE_REF['combat-deux-armes'] }); // LDB 10 l.769
  out.mods.push(...lignesDuCiel(defender.ciel, { ck: defenseTestChar(mode), skill: defenseTestSkill(mode) }, cat)); // EDOC 052 l.35 ; MDG 63 l.26
  return out;
}

/** Compétence RÉELLE d'un mode de défense (Parade = Corps à corps, Esquive = Esquive) — clé du canal de
 *  Précipitations (MDG 63 l.28-41). Une Compétence substituée n'en désigne aucune. */
function defenseTestSkill(mode: DefenseMode): RefDesignee | undefined {
  return mode === 'parade' ? { id: 'corps-a-corps' } : mode === 'esquive' ? { id: 'esquive' } : undefined;
}

/** Le jet est-il le Test d'attaque, ou un Test de défense de Corps à corps ? LDB 13 l.183 ; LDB 62 l.246. */
function testDArmeOuDeCorpsACorps(b: Pick<RollBreakdown, 'mode'>): boolean {
  return !b.mode || b.mode === 'parade';
}

/** Caractéristique RÉELLE d'un mode de défense (Parade = Test de CC, Esquive = Agilité) — pour le canal météo
 *  « Tests physiques » (EDOC 052 l.35). Une Compétence substituée n'en désigne aucune : `null`. */
function defenseTestChar(mode: DefenseMode): CharKey | null {
  return mode === 'parade' ? 'capacite-de-combat' : mode === 'esquive' ? 'agilite' : null;
}

/** LA ligne d'AVANTAGE d'un porteur (`LDB 14 l.213`), ou `null`
 *  sans Avantage ou quand l'entrée effective de la règle ne chiffre aucun point (CRB 037 l.13) — SOURCE UNIQUE de sa mise en ligne, partagée par les Tests de combat « bruts »
 *  (`baseTestModLines`, ci-dessous) et par tout Test HORS arène que la règle dit « approprié »
 *  (Middenball NADJ 65 l.9 : « en utilisant les règles habituelles relatives à l'Avantage »).
 *  Réutiliser ; ne jamais recalculer la valeur au site. Famille : celle de la rangée (`LDB 14 l.48`). */
export function advantageModLine(c: Pick<Combatant, 'advantage'>, cat: Catalogue = catalogueDuProcessus(), comptes = 0): ModLine | null {
  const points = elanDe(c) + comptes;
  return points ? ligneDeValeur('avantage', 'par-point', { ajuste: (parPoint) => parPoint * points }, cat) : null;
}

/** L'Avantage que gagnera `c` à attaquer `cible` à la portée `attaque`, avant son jet (`incomingAdvantage`) ; en Avantage de
 *  groupe, aucun ne pèse sur le jet. LDB 14 l.202 ; LDB 16 l.125 ; AA 84 l.11 */
function avantageDeLAssaut(c: Combatant, cible: Combatant, attaque: Weapon['type'], cat: Catalogue): number {
  const gain = incomingAdvantage(cible, attaque, cat);
  return !gain || groupAdvantage(cat) ? 0 : elanApresGain(elanDe(c), gain, plafondDElan(c, cat), 'contenu', c, cat) - elanDe(c);
}

/** L'Avantage que `c` compte sans l'avoir gagné à un Test de la portée `attaque`, ou de la Compétence `skill`
 *  (`avantageCompte.attaque`). TT 11 l.358, l.438 */
export function avantageCompteAuTest(c: Combatant, { skill, attaque = skill === weaponSkillId('melee') ? 'melee' : skill === weaponSkillId('distance') ? 'distance' : undefined }: { skill?: string; attaque?: Exclude<PorteeDAssaut, 'all'> }, cat: Catalogue): number {
  return attaque ? passiveMods(c, cat).reduce((n, { op }) => n + (op.op === 'avantageCompte' && (op.attaque === 'all' || op.attaque === attaque) ? op.amount : 0), 0) : 0;
}

/** Les Compétences et les Caractéristiques que teste un Test de combat, celles des attaques et des défenses. LDB 14 l.44-48 */
const COMPETENCES_DE_COMBAT: readonly string[] = [weaponSkillId('melee'), weaponSkillId('distance'), 'esquive'];
const CARACTERISTIQUES_DE_COMBAT: readonly CharKey[] = ['capacite-de-combat', 'capacite-de-tir'];

/** La ligne d'Avantage de `c` au Test déclenché `test` quand c'est un Test de combat, vide sinon. LDB 14 l.213 */
export function elanDuTestDeCombat(c: Combatant, { skill, characteristic }: Pick<SujetDuJet, 'skill' | 'characteristic'>, cat: Catalogue): ModLine[] {
  const deCombat = skill ? COMPETENCES_DE_COMBAT.includes(skill.id) : characteristic !== undefined && CARACTERISTIQUES_DE_COMBAT.includes(characteristic);
  const elan = deCombat ? advantageModLine(c, cat, avantageCompteAuTest(c, { skill: skill?.id }, cat)) : null;
  return elan ? [elan] : [];
}

/** Modificateurs de BASE d'un Test de combat « brut » (hors Atouts d'arme et bonus de cible), en lignes
 *  NOMMÉES : Avantage ×10, pénalité d'États, ciel subi (`lignesDuCiel`).
 *  MÊME nomenclature que `attackModifiers`/`defenseModifiers` — une modale de Test opposé « brut »
 *  (Empoignade, Au Contact, Désengagement) affiche ainsi ses modificateurs au lieu d'un +N anonyme.
 *  `ck` = la Caractéristique RÉELLE du Test brut (Empoignade → Force, Désengagement/coup dans le dos →
 *  CC) : la météo n'arrive que si elle est physique (LISTE maison `physicalTestChars`). `ctx` = le Test
 *  tel que l'appelant le déclare : `ctx.skill`, la Compétence lancée (Au Contact, Désengagement :
 *  `weaponSkillId('melee')`), absente pour un Test de Caractéristique (Empoignade, `GRAPPLE_TEST_CTX`) —
 *  lue par les États (`conditionModLines`) ET par les Précipitations, comme `attackModifiers`/`defenseModifiers`. */
export function baseTestModLines(c: Combatant, ck: CharKey | undefined = undefined, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return [...conditionModLines(c, ctx, cat), ...lignesDuRound(c, ck, ctx.skill, cat)];
}

/** Les lignes de `baseTestModLines` hors des États, qu'un canal de valeur qui les compte déjà (`RollLineCombat` `test`) ne
 *  porte pas : Avantage, météo, Précipitations. LDB 14 l.213 ; EDOC 052 l.35 ; MDG 63 l.26 */
export function lignesDuRound(c: Combatant, ck: CharKey | undefined, skill: RefDesignee | undefined, cat: Catalogue): ModLine[] {
  const elan = advantageModLine(c, cat, avantageCompteAuTest(c, { skill: skill?.id }, cat));
  return [...(elan ? [elan] : []), ...lignesDuCiel(c.ciel, { ck, skill }, cat)];
}

/** Somme des modificateurs de base d'un Test de combat « brut » — la VALEUR que roule le résolveur.
 *  SOURCE UNIQUE partagée avec `baseTestModLines` (l'affichage et le jet ne peuvent pas diverger).
 *  Réutiliser ; ne pas recalculer l'Avantage au site. */
export function baseTestMods(c: Combatant, ck: CharKey | undefined = undefined, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return baseTestModLines(c, ck, ctx, cat).reduce((s, l) => s + l.value, 0);
}

export interface AttackOptions {
  defense?: DefenseMode | 'aucune';
  /** La Compétence substituée à la défense, et qui la jette. LDB 09 l.207 ; CRB 021 l.262 ; DPG 28 l.23 */
  sub?: SubstitutionJetee;
  /** Localisation visée (Difficile −20 au Test, LDB 14 l.73 ; sinon localisation = jet inversé). */
  location?: HitLocation;
  /** Emplacement de coque visé (`localisations-de-coque.json`), au même malus. EDOC 047 l.5 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** Le côté de la coque d'où vient l'attaque. EER 014 l.49 */
  cote?: DerivationDeTouche['cote'];
  /** Modificateurs dérivés de la scène (couvert/obscurité/météo/mouvement/tir-mêlée), injectés par combat/environnement. */
  env?: LigneDeModificateur[];
  /** Lignes de contexte de la défense, par mode (`defenseEnv`), injectées par combat/environnement. */
  defenseEnv?: LignesDeDefense;
  /** Ce qui change les DÉGÂTS du coup sans toucher au jet : en Charge montée, la Force (Bonus `sb`) et la Taille de la
   *  MONTURE (LDB 14 l.181) ; `gratuite`, une attaque gratuite ou supplémentaire (CRB 115 l.220). */
  dmgProxy?: { sb?: number; size?: Combatant['size']; gratuite?: true };
  /** « Retenir vos coups », déclaré avant le jet : LDB 18 l.30 ; AA 45 l.37, l.39 (`peutRetenirSesCoups`). */
  withhold?: boolean;
  /** L'attaque frappe par le FLANC ou le DERRIÈRE de la cible (facing établi par combat/) : active le
   *  bonus SUPPLÉMENTAIRE d'Assourdi (+10, LDB 16 l.29) dans `meleeAttackerBonus`. Absent = de face. */
  flankRear?: boolean;
  /** Bouclier du binôme du défenseur (`bouclierDuBinome`, noyau) : il compte à sa défense (`protectriceQuiCompte`,
   *  `bouclierQuiCompte`). ZI 44 l.55 */
  bouclierDuBinome?: Weapon;
}

export { blessuresApresAbsorption, woundsFromHit };

/** Atout Pistolet (LDB « Les armes » LDB 62 l.282 : « Vous pouvez utiliser cette arme pour attaquer
 *  en Combat rapproché »). Seule une arme à distance possédant cet Atout peut tirer en étant
 *  Engagé / au contact ; les autres armes à distance (arc, arbalète…) ne le peuvent pas. */
export function canFireWhileEngaged(weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  return qCanFireWhileEngaged(weapon, cat);
}

/** Choisit l'arme adaptée à la distance de la cible : au CONTACT (Combat rapproché) on privilégie
 *  une arme de mêlée — une arme à distance n'y tire qu'avec l'Atout Pistolet (LDB 62 l.282) ; à
 *  DISTANCE on privilégie une arme à distance. Dernier recours : la première arme. `undefined` si
 *  `weapons` est vide (structure/décor sans arme, ex. une porte survolée en combat — #203/régression
 *  écran noir) : à l'appelant de décider (aucune arme à afficher/tirer n'est un cas légitime).*/
export function attackWeapon(weapons: Weapon[], targetAdjacent: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  if (targetAdjacent) {
    return weapons.find((w) => w.type === 'melee') ?? weapons.find((w) => canFireWhileEngaged(w, cat)) ?? weapons[0];
  }
  return weapons.find((w) => w.type === 'distance') ?? weapons[0];
}

/** `attackWeapon` pour un ATTAQUANT en train d'agir (attaque/tir choisi ou évalué) : un tel combattant
 *  a TOUJOURS au moins une arme — `unarmedWeapon` en dernier recours (LDB 62 l.28).
 *  Échoue fort (jamais un cast de complaisance) si l'invariant est violé — ce combattant ne devrait
 *  jamais atteindre ce point sans arme. */
export function assertAttackWeapon(weapons: Weapon[], targetAdjacent: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const w = attackWeapon(weapons, targetAdjacent, cat);
  if (!w) throw new Error('assertAttackWeapon : combattant sans arme (invariant mains-nues/arme générique violé)');
  return w;
}

/** Jet de l'ATTAQUANT seul (`attackModifiers` : Précise, Viser, Avantage, États) — n'inclut
 *  PAS le jet de défense : sert au flux par modale (jet figé, appelé UNE fois). */
export function rollMeleeAttacker(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  de: De,
  location: HitLocation | undefined = undefined,
  env: LigneDeModificateur[] = [],
  flankRear: boolean | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  emplacement: DerivationDeTouche['emplacement'] = undefined,
): TestResult {
  const atkVal = combatValue(attacker, 'melee', weapon, cat);
  const m = attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement, env, flankRear }, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'melee', cat), malus: malusDeCombat(m, combatValueModParts(attacker, 'melee', weapon, cat), cat) };
  const cible = cibleDuJetDeCombat(atkVal, 'intermediaire', combineMods(m.mods, cat));
  return jeterLAttaque(jet, de, cible, combatBaseValue(attacker, 'melee', weapon, { cat }), defender, 'melee', m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160
}

/** Le jet d'attaque de `c` à l'arme `w`, sous le contexte des deux armes quand il frappe des deux. LDB 10 l.761 ; DPG 34 l.45 */
export const jetDAttaque = (c: Combatant, w: Weapon, kind: 'melee' | 'distance', cat: Catalogue): Pick<JetDeTest, 'porteur' | 'teste' | 'contexte' | 'arme'> & { teste: TestDesigne } =>
  ({ porteur: c.id, teste: attackTestOf(c, w, kind, { cat }), arme: w, ...(w.desDeuxArmes ? { contexte: 'desDeuxArmes' } : {}) });

/** La portée d'un coup contre une cible sans défense : le tir à bout portant s'y distingue. CRB 036 l.183 */
export type PorteeDuCoup = 'melee' | 'distance' | 'bout-portant' | 'lointaine';

/** L'attaque de portée `portee` que porte un Test contre `cible`, à la Localisation `visee` s'il y en a une. LDB 10 l.477 ; LDB 11 l.81 */
export const attaqueDuTest = (portee: PorteeDuCoup, cible: Pick<Combatant, 'id'>, visee?: HitLocation | null): NonNullable<JetDeTest['attaque']> =>
  ({ mode: portee === 'melee' ? 'melee' : 'distance', contre: cible.id, ...(visee ? { visee } : {}), ...(portee === 'lointaine' ? { auLoin: true } : {}) });

/** Le d100 `de` de l'attaque `jetDuPorteur` contre `cible`, de valeur nue `base`, observé une fois, la cible portant les
 *  sources `sources` de ses modificateurs (`attackModifiers`) ; contre une cible `isHelplessTarget`, selon la règle
 *  `cible-sans-defense` (`auResultatChoisi`), à la Localisation `visee` s'il y en a une. LDB 12 l.160, LDB 16 l.113 ; CRB 024 l.50-54 ; CRB 036 l.183 */
export function jeterLAttaque(jetDuPorteur: JetDeTest, de: De, cibleNue: Cible, base: number, defender: Combatant, portee: PorteeDuCoup, sources: readonly LigneDeSource[], cat: Catalogue = catalogueDuProcessus(), visee: HitLocation | undefined = undefined): TestResult {
  const jet: JetDeTest = { ...jetDuPorteur, attaque: attaqueDuTest(portee, defender, visee) };
  const cible = sources.reduce(avecSource, cibleNue);
  const tire = deTombe(de, jet, cible);
  if (!isHelplessTarget(defender, cat)) return { ...jeterLeDe(jet, tire, cible), base };
  if (auResultatChoisi(cat)) return { ...jeterLeDe(jet, deAuChoixContre(defender, portee, cat) ? resultatChoisi(jet, cible, defender, visee, cat) : tire, cible), base };
  return { ...(tire.ecarte === undefined ? {} : { deEcarte: tire.ecarte }), ...forcedTR(jet, tire.roll, cible, { plancher: 0 }, base), isDouble: true };
}

/** Le dé que l'attaquant choisit contre `defender` sans défense : la réussite au meilleur DR, Critique compris, à une
 *  Localisation que `defender` a, `visee` ou celle du dé. CRB 036 l.183 ; EERC 030 l.39 ; lecture A47 de #6165 */
function resultatChoisi(jet: JetDeTest, cible: Cible, defender: Combatant, visee: HitLocation | undefined, cat: Catalogue): number {
  const absentes = localisationsAbsentes(defender, cat);
  const rang = (r: number): [number, number, number, number] => {
    const e = evaluerLeDeChoisi(jet, r, cible, undefined, undefined, cat);
    const lieu = visee ?? localisationTouchee(reverseRoll(r), defender, cat);
    return [e.success ? 1 : 0, absentes.has(lieu) ? 0 : 1, e.isDouble ? 1 : 0, e.sl];
  };
  let choisi = 1;
  for (let r = 2; r <= 100; r++) {
    const [a, b] = [rang(r), rang(choisi)];
    const i = a.findIndex((n, k) => n !== b[k]);
    if (i >= 0 && a[i] > b[i]) choisi = r;
  }
  return choisi;
}

/** Le Test de défense de `defender` avant son dé (Parade = Corps à corps, Esquive = Agilité + avances ;
 *  « Sur la défensive »). Sa cible porte les valeurs et les sources de la composition entière de la défense
 *  (`defenseTargetMods`), que l'aperçu et la ligne résolue lisent ; `modsDR` : ses DR, hors de la cible. CRB 024 l.50-54, l.58-63 */
export function testDuDefenseur(
  defender: Combatant,
  mode: DefenseMode,
  defenseEnv: LignesDeDefense | undefined = undefined,
  parryWeapon: Weapon | undefined = defaultParryWeapon(defender), // arme de parade choisie (spé + pénalité main 2nde)
  vsWeapon: Weapon | undefined = undefined, // LDB 62 l.296-300
  sub: SubstitutionJetee | undefined = undefined, // la Compétence substituée (mode 'substituee')
  cat: Catalogue = catalogueDuProcessus(),
): { jet: JetDeTest; cible: Cible; base: number; modsDR: readonly LigneDeDR[] } {
  const defVal = defenseValue(defender, mode, parryWeapon, sub, cat);
  const teste = mode !== 'substituee' ? testDeDefenseArmee(defender, mode, parryWeapon, cat) : sub && testeSubstitue(sub.competence);
  if (!teste) throw new Error('testDuDefenseur : défense substituée sans Compétence');
  const m = defenseTargetMods(defender, mode, defenseEnv, parryWeapon, vsWeapon, cat, sub);
  const mods = combineMods(m.mods, cat);
  // La Parade est un Test de Corps à corps fait en combat, l'Esquive non. CRB 036 l.72-74
  const cible = mode === 'parade' ? cibleDuJetDeCombat(defVal, 'intermediaire', mods) : cibleDuTest(defVal, 'intermediaire', mods);
  return {
    jet: { porteur: defender.id, teste, enDefense: true, ...(mode === 'parade' ? { arme: parryWeapon } : {}), ...(defenseEnv?.autrePartie !== undefined ? { autrePartie: defenseEnv.autrePartie } : {}), malus: malusDeCombat(m, defenseValueModParts(defender, mode, parryWeapon, cat, sub), cat) },
    cible: m.sources.reduce(avecSource, cible), base: defenseBaseValue(defender, mode, parryWeapon, sub, cat), modsDR: m.modsDR, // LDB 12 l.160
  };
}

/** Ce qui règle la défense, hors de qui se défend et comment (`testDuDefenseur`). */
type ReglagesDeDefense = Parameters<typeof testDuDefenseur> extends [Combatant, DefenseMode, ...infer R] ? R : never;

/** Jet du DÉFENSEUR seul (`testDuDefenseur`), le SEUL relancé par un point de Chance ; son DR compte au Test opposé
 *  (`combineOpposed`), comme celui de l'attaque. */
export function rollMeleeDefender(defender: Combatant, mode: DefenseMode, de: De, ...[defenseEnv, parryWeapon, vsWeapon, sub, cat]: ReglagesDeDefense): TestResult {
  const { jet, cible, base } = testDuDefenseur(defender, mode, defenseEnv, parryWeapon, vsWeapon, sub, cat);
  return { ...jeterLeDe(jet, de, cible, undefined, undefined, cat), base };
}

/** Contexte du Test de Force d'Empoignade : il implique un déplacement (LDB 16 l.64). */
export const GRAPPLE_TEST_CTX: EtatTestCtx = { movement: true };

/** Ce que la Taille impose au Test opposé de Force de `attaquant` contre `defenseur`, chacun compté de ses crans
 *  (`tailleEnForceOpposee`) ; `undefined` à Tailles égales. LDB 85 l.378 ; CRB 115 l.242 ; ZI 49 l.81 */
export function issuesSelonLaTaille(attaquant: Combatant, defenseur: Combatant, cat: Catalogue): IssuesSelonLaTaille | undefined {
  const [a, d] = [attaquant, defenseur].map((c) => stepSize(c.size, passiveMods(c, cat).reduce((n, { op }) => (op.op === 'tailleEnForceOpposee' ? n + op.crans : n), 0)));
  const issues: IssuesSelonLaTaille = { attaquant: forceOpposedOutcome(a, d, cat), defenseur: forceOpposedOutcome(d, a, cat) };
  return issues.attaquant === 'normal' && issues.defenseur === 'normal' ? undefined : issues;
}

/** Arme du coup dans le dos d'une Fuite : c'est un **Test de Corps à corps** (LDB 15 l.63) → l'arme de
 *  MÊLÉE du frappeur, et les mains nues à défaut (arc en main : on frappe, on ne tire pas — `attackWeapon`
 *  ne convient pas, son dernier repli rend `weapons[0]`, fût-il une arme à distance). SOURCE UNIQUE : la
 *  spec du flux et l'application du résultat doivent voir la MÊME arme que le résolveur. */
export function backstabWeapon(foe: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon {
  return effectiveWeapon(foe.weapons.find((w) => w.type === 'melee') ?? mainsNuesDe(foe, cat), undefined, cat);
}

/** Arme de MÊLÉE de la main principale de `c`, la plus forte non Défensive ; Mains nues si cette main est
 *  vide. LDB 10 l.498 ; LDB 14 l.137 ; LDB 85 l.33-35, l.47 ; #1595 c.6237601266 (feuilles 2b, 2c). */
export function armeDeMainPrincipale(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const force = forceDuPorteur(c, cat);
  const tenues = c.weapons.filter((w) => w.type === 'melee' && w.hand !== 'secondaire' && !estDefensive(w, cat));
  return tenues.reduce<Weapon | undefined>((m, w) => (m && effectiveWeaponDamage(m, force, cat) >= effectiveWeaponDamage(w, force, cat) ? m : w), undefined) ?? mainsNuesDe(c, cat);
}

const objetTenu = (w: Weapon): boolean => estUneVraieArme(w) && w.derivedFromItem == null;

/** ADE II 12 l.93 */
const peutTomber = (cible: Combatant, w: Weapon, resolveTrapping: TrappingResolver, cat: Catalogue): boolean => objetTenu(w) && !fixeeALaMain(cible, w, resolveTrapping, cat);

/** L'arme tenue que `cible` perd au mode de touche `desarmement` : celle de la parade, sinon celle de la main, même
 *  Défensive ou à distance ; une arme de profil peut ne pas préciser sa main. CRB 021 l.195 */
export function armeDeLaParadeOuDeLaMain(cible: Combatant, parade: Weapon | undefined, resolveTrapping: TrappingResolver, cat: Catalogue): Weapon | undefined {
  const tenues = cible.weapons.filter((w) => w.mountSide === undefined && objetTenu(w));
  const arme = parade ?? tenues.find((w) => w.hand === 'main') ?? tenues.find((w) => w.hand === undefined);
  return arme && arme.mountSide === undefined && peutTomber(cible, arme, resolveTrapping, cat) ? arme : undefined;
}

/** L'arme tenue que `cible` perd à l'action `desarmer` : la principale, sinon une autre arme tenue. LDB 10 l.306 */
export function armeADesarmer(cible: Combatant, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const arme = armeDeMainPrincipale(cible, cat);
  if (peutTomber(cible, arme, resolveTrapping, cat)) return arme;
  return cible.weapons.find((w) => w.mountSide === undefined && peutTomber(cible, w, resolveTrapping, cat));
}

/** Arme d'une attaque gratuite, construite depuis sa manœuvre : libellé (`def.label`), NOM unique de la
 *  gratuite lu par tous les écrans ; groupe d'armes (`def.subType`) ; Dégâts de la manœuvre (`def.damage`),
 *  sinon l'Indice de l'instance du trait (BF inclus). STAMPE `attackKind` → la pose/Condition lit le champ
 *  STABLE, pas le nom. SOURCE UNIQUE du résolveur, de l'application et de l'IA. Arme NATURELLE (`natural`) :
 *  ADE II 12 l.7-108. Les ajustements de l'instance (`profilDArme`) s'y appliquent. LDB 85 l.9 ; LDB 85 l.387 ;
 *  LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405 */
export function freeAttackWeapon(gratuite: CreatureAttack, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const { def } = gratuite;
  const w = buildWeapon({
    label: def.label, attackKind: def.kind, natural: true, ...(def.subType ? { subType: def.subType.id } : {}),
    damage: def.damage ? { ...def.damage } : { plusBF: false, flat: gratuite.bonus, ...(gratuite.bfInclus ? { bfInclus: true as const } : {}), ...(gratuite.talentsInclus ? { talentsInclus: gratuite.talentsInclus } : {}) },
    uid: `gratuite-${gratuite.cle}`, // #2907
    ...(gratuite.qualites ? { qualities: gratuite.qualites.map(qualityInstance) } : {}),
  });
  return appliquerProfilDuTrait(w, { damage: w.damage, traitsConferes: def.confere, ajustements: gratuite.profilDArme }, cat); // ZI 15 l.19
}

/** Ce qui pèse sur le Test de Corps à corps de `foe` qui frappe `fuyard` dans le dos à l'arme `weapon` : ce qui pèse sur
 *  toute attaque, et le dos tourné. LDB 15 l.63 */
export function compositionDuCoupDansLeDos(foe: Combatant, fuyard: Combatant, weapon: Weapon, cat: Catalogue): ModificateursDuTest {
  const lignes = attackModifiers(foe, fuyard, weapon, { kind: 'melee' }, cat);
  verser(lignes, ligneDeRegle('fuite', 'dos-tourne', undefined, cat));
  return lignes;
}

/** Combine un jet d'attaque et un jet de défense DÉJÀ obtenus en AttackResult
 *  (Test opposé). drAdjust : Défensive (déf.) +1 DR / À Enroulement (att.) -1 DR,
 *  en Parade uniquement. */
export function finishMelee(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode,
  derivation: DerivationDeTouche,
  location: HitLocation | undefined = undefined,
  env: LigneDeModificateur[] = [],
  defenseEnv: LignesDeDefense | undefined = undefined,
  dmgProxy: AttackOptions['dmgProxy'] | undefined = undefined, // Charge montée : Force+Taille de la monture (LDB 14 l.181), attaque gratuite (CRB 115 l.220)
  parryWeapon: Weapon | undefined = defaultParryWeapon(defender), // arme de parade choisie (spé + Atouts + pénalité main 2nde)
  withhold = false, // LDB 18 l.30 ; AA 45 l.37, l.39
  sub: SubstitutionJetee | undefined = undefined, // la Compétence substituée, et qui la jette
  compo: AttackComposition | undefined = undefined, // Difficulté FIGÉE par la résolution d'origine (#1153 L4) ; absente = composée ici
  bouclierDuBinome: Weapon | undefined = undefined, // ZI 44 l.55
  cat: Catalogue = catalogueDuProcessus(),
  compoDefense: AttackComposition | undefined = undefined, // la même, du jet du défenseur
): AttackResult {
  const atkBd = bd(attackTestLabel(attacker, weapon, 'melee', cat), combatValue(attacker, 'melee', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement: derivation.emplacement, env, solde: atk.soldeDAvantage, oppose: !!sub?.par }, cat), cat), cat);
  return combineOpposed(attacker, defender, weapon, atk, def, defenseMode, atkBd, derivation, { location, dmgProxy, parryWeapon, defenseEnv, withhold, sub, bouclierDuBinome, compoDefense }, cat);
}

/** Le départage du Test opposé d'un coup, ajustements de DR hors lignes compris.
 *  LDB 12 l.160 ; LDB 62 l.221, l.238, l.329 */
function departagerLeCoup(
  attacker: Combatant, defender: Combatant, weapon: Weapon,
  { atk, atkBd, def, defBd, jeteur, mode, parryWeapon, bouclierDuBinome }: { atk: TestResult; atkBd: RollBreakdown; def: TestResult; defBd: RollBreakdown; jeteur: Combatant; mode: DefenseMode; parryWeapon: Weapon | undefined; bouclierDuBinome: Weapon | undefined },
  cat: Catalogue,
): OpposedResult {
  const atkSL = attackTestDR(attacker, defender, weapon, atkBd, cat);
  const bouclierNul = assautFausse(defender, weapon.type, 'bouclierSansEffet', cat); // HEPG 42 l.69
  const defSL = defBd.sl + vsDefenseDRAdjust(weapon, cat) + drContreLeRalenti(attacker) + bonusDOpposition(bouclierNul ? sansBouclier(jeteur, cat) : jeteur, mode, bouclierNul ? undefined : bouclierDuBinome, weapon.type, cat)
    + (mode === 'parade' ? parryDRAdjust(parryWeapon, weapon, cat) + craftTestDRAdjust(parryWeapon, defBd.success, cat) : 0);
  const policy = getTestPolicy(cat);
  const auDR = (t: TestResult, ligne: RollBreakdown, dr: number) => bumpSL(t, sommeDesDRComptes(t, ligne.modsDR) + dr - ligne.sl, policy);
  return resolveOpposed(auDR(atk, atkBd, atkSL), auDR(def, defBd, defSL), policy);
}

/** Le jet d'attaque de l'échange `res` rejoué sans la ligne `ligne` (`rejeuSansLaLigne`), s'il touche alors `defender`, sa
 *  défense figée comprise ; `null` sinon. LDB 14 l.114 ; CRB 036 l.203 */
export function toucheSansLaLigne(
  attacker: Combatant, defender: Combatant, weapon: Weapon, res: AttackResult, ligne: Parameters<typeof rejeuSansLaLigne>[1], bouclierDuBinome: Weapon | undefined, cat: Catalogue,
): TestResult | null {
  const { attackerDetail: ad, defenderDetail: defBd, parryWeapon } = res;
  if (!ad) return null;
  const pose = hydrateAttackTR(ad, cat);
  const atk = { ...rejeuSansLaLigne(pose, ligne, getTestPolicy(cat)), base: pose.base };
  const atkBd = bd(ad.label, ad.base, atk, frozenDifficulty(ad), cat);
  // LDB 14 l.13 ; CRB 024 l.81
  if (!defBd) return atkBd.success ? atk : null;
  return departagerLeCoup(attacker, defender, weapon, { atk, atkBd, def: hydrateAttackTR(defBd, cat), defBd, jeteur: defender, mode: defBd.mode!, parryWeapon, bouclierDuBinome }, cat).attackerWins ? atk : null;
}

/**
 * Cœur PARTAGÉ du Test OPPOSÉ — à partir des jets d'attaque/défense DÉJÀ obtenus + du breakdown
 * d'attaque `atkBd` (libellé « Corps à corps » vs « Projectiles », construit par l'appelant avec SES
 * mods : la mêlée via `finishMelee`, le tir DÉFENDU via `resolveRanged`). Ajustements de DR hors lignes :
 * `vsDefenseDRAdjust`, `bonusDOpposition`, `parryDRAdjust`, `craftTestDRAdjust`, `attackTestDR` ;
 * `protectriceQuiCompte` et `bouclierQuiCompte` aux dégâts.
 * LDB 62 l.221, l.238, l.294, l.329 ; LDB 12 l.160 ; CRB 087 l.34
 */
function combineOpposed(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode,
  atkBd: ReturnType<typeof bd>,
  derivation: DerivationDeTouche,
  opts: { location?: HitLocation; dmgProxy?: AttackOptions['dmgProxy']; parryWeapon?: Weapon; defenseEnv?: LignesDeDefense; withhold?: boolean; sub?: SubstitutionJetee; bouclierDuBinome?: Weapon; compoDefense?: AttackComposition },
  cat: Catalogue,
): AttackResult {
  const { location, dmgProxy } = opts;
  const jeteur = opts.sub?.par ?? defender;
  const parryWeapon = opts.parryWeapon ?? defaultParryWeapon(defender, cat);
  if (weapon.type === 'melee') [atk, atkBd] = sansEchecDeLArme(weapon, attacker, atk, atkBd, cat);
  const defLabel = defenseMode === 'substituee' ? (opts.sub?.label ?? DEFENSE_LABEL.parade)
    : defenseMode === 'parade' ? t('step.sujetPrecision', { sujet: DEFENSE_LABEL.parade, precision: parryWeapon.label }) : DEFENSE_LABEL.esquive;
  // Difficulté de la DÉFENSE : mêmes modificateurs que le jet réellement roulé (`defenseTargetMods`,
  // Rapide compris) — sans lui, la ligne résolue annoncerait une Difficulté que la cible contredit. Son DR compté
  // (`modsDR`) est celui qu'oppose la défense. CRB 024 l.58-75
  let defBd = { ...bd(defLabel, defenseValue(jeteur, defenseMode, parryWeapon, opts.sub, cat), def, opts.compoDefense ?? composeAttack(defenseTargetMods(jeteur, defenseMode, opts.defenseEnv, parryWeapon, weapon, cat, opts.sub), cat), cat, defenseMode), ...(opts.sub ? { competenceSubstituee: opts.sub.competence } : {}) };
  if (defenseMode === 'parade') [def, defBd] = sansEchecDeLArme(parryWeapon, jeteur, def, defBd, cat);
  const opposant = opts.sub?.par && { opposant: opts.sub.par.id };
  const opp = departagerLeCoup(attacker, defender, weapon, { atk, atkBd, def, defBd, jeteur, mode: defenseMode, parryWeapon, bouclierDuBinome: opts.bouclierDuBinome }, cat);
  const usedParry = defenseMode === 'parade' ? parryWeapon : undefined; // arme de parade (Critiques opposés / Piège-lame)
  // Z5c — la RAISON du départage (LDB 12 l.160) va sur la LIGNE du camp qu'elle explique : le
  // résolveur la dit une fois, l'affichage n'a rien à déduire ni à recomparer.
  // L'annotation exige aussi l'égalité des DR AFFICHÉS (`atkBd.sl`/`defBd.sl`) : les ajustements hors lignes
  // (`atkSL`, `defSL`) n'y paraissent pas. #1152
  const [atkWhy, defWhy] = atkBd.sl === defBd.sl ? opposedReasons(opp) : [undefined, undefined];
  const atkLine = atkWhy ? { ...atkBd, decided: atkWhy } : atkBd;
  // CRB 036 l.72-74 ; CRB 038 l.57-59
  const retenu = opts.withhold && jeuDeCritique(false, cat) === 'crb' && peutRetenirSesCoups(effectiveWeapon(weapon, undefined, cat), cat);
  const defLine = defWhy ? { ...defBd, decided: defWhy } : defBd;
  if (opp.winner === 'defenseur') {
    return {
      hit: false,
      attackerRoll: atk.roll,
      defenderRoll: def.roll,
      netSL: opp.netSL,
      critical: false,
      advantageTo: 'defenseur',
      defenderDefeated: false,
      attackerDetail: atkLine,
      defenderDetail: defLine,
      parryWeapon: usedParry,
      ...opposant,
      ...(retenu ? { retenu: true as const } : {}),
      ...(dmgProxy ? { dmgProxy } : {}),
      issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) },
    };
  }
  if (opp.winner === 'egalite') {
    // Statu quo (LDB 12 l.160) : personne ne l'emporte.
    return {
      hit: false,
      attackerRoll: atk.roll,
      defenderRoll: def.roll,
      netSL: 0,
      critical: false,
      advantageTo: null,
      defenderDefeated: false,
      attackerDetail: atkLine,
      defenderDetail: defLine,
      parryWeapon: usedParry,
      ...opposant,
      ...(retenu ? { retenu: true as const } : {}),
      ...(dmgProxy ? { dmgProxy } : {}),
      issue: { genre: 'echangeNeutre', attaquant: nomDe(attacker), cible: nomDe(defender) },
    };
  }
  const critical = atk.isDouble && atkBd.success;
  // LDB 62 l.294 ; CRB 087 l.34 ; ZI 44 l.55
  const bouclierNul = assautFausse(defender, weapon.type, 'bouclierSansEffet', cat); // HEPG 42 l.69
  const protectrice = defenseMode === 'parade' && !bouclierNul ? protectriceQuiCompte(parryWeapon, opts.bouclierDuBinome, weapon.type, cat) : undefined;
  const bouclier = defenseMode === 'substituee' || bouclierNul ? undefined : bouclierQuiCompte(defender, opts.bouclierDuBinome, weapon.type, cat);
  const oppose = bouclier && bouclier.pa > (protectrice?.pa ?? 0) ? bouclier : protectrice;
  const res = applyHit(attacker, defender, weapon, atkLine, opp.netSL, critical, { ...derivation, catalogue: cat },
    localisationDuCoup(attacker, weapon, location), dmgProxy, oppose && paDOppositionDe(oppose, cat), opts.withhold);
  res.defenderRoll = def.roll;
  res.defenderDetail = defLine;
  res.parryWeapon = usedParry;
  Object.assign(res, opposant);
  if (res.hit && frappeMortelleDeTaille({ size: dmgProxy?.size ?? attacker.size, swarm: attacker.swarm }, defender.size, cat)) res.cleave = true; // Frappe Mortelle (LDB 85 l.362/253) ; charge montée → Taille de la monture
  return res;
}

/** Attaque de mêlée sans défense, à partir d'un jet d'attaque déjà obtenu. LDB 16 l.135 ; LDB 16 l.113 ;
 *  LDB 15 l.63 */
export function resolveMeleePassive(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  derivation: DerivationDeTouche,
  location?: HitLocation,
  env: LigneDeModificateur[] = [],
  dmgProxy?: AttackOptions['dmgProxy'], // Charge montée : Force+Taille de la monture (LDB 14 l.181), attaque gratuite (CRB 115 l.220)
  withhold = false, // LDB 18 l.30 ; AA 45 l.37, l.39
  compo?: AttackComposition, // Difficulté FIGÉE par l'orchestrateur (#1153 L4) ; absente = composée ici
): AttackResult {
  const cat = catalogueDu(derivation);
  const atkBd = bd(attackTestLabel(attacker, weapon, 'melee', cat), combatValue(attacker, 'melee', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location, emplacement: derivation.emplacement, env, solde: atk.soldeDAvantage }, cat), cat), cat);
  return passiveOutcome(attacker, defender, weapon, atk, atkBd, 'melee', derivation, location, dmgProxy, withhold);
}

/** DR du Test d'ATTAQUE, ajustements compris : SOURCE UNIQUE du Test opposé (`combineOpposed`) et de
 *  l'attaque passive (`passiveOutcome`). LDB 60 l.22/58 ; LDB 62 l.321/286 ; LDB 21 */
function attackTestDR(attacker: Combatant, defender: Combatant, weapon: Weapon, atk: RollBreakdown, cat: Catalogue): number {
  return atk.sl + craftTestDRAdjust(weapon, atk.success, cat) + attackDRAdjust(weapon, atk.success, cat) + psychDRAdjust(attacker, defender, cat);
}

/** Ce jet d'attaque compte-t-il le DR d'un défenseur qui ne jette pas (`attackModifiers`) ? DPG 28 l.23 */
const contreUnImmobile = (atk: RollBreakdown): boolean => !!atk.modsDR?.some((l) => l.ref?.category === 'tablesDeCoque');

/** Issue d'un jet d'attaque NON opposé dont le breakdown est composé : SOURCE UNIQUE de la résolution
 *  passive (`resolveMeleePassive`, `resolveRanged`) et de sa re-dérivation (`rederivePassiveAttack`). */
function passiveOutcome(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  atkBd: RollBreakdown,
  kind: 'melee' | 'distance',
  derivation: DerivationDeTouche,
  location?: HitLocation,
  dmgProxy?: AttackOptions['dmgProxy'],
  withhold = false,
): AttackResult {
  const cat = catalogueDu(derivation);
  if (kind === 'melee') [atk, atkBd] = sansEchecDeLArme(weapon, attacker, atk, atkBd, cat);
  const dOffice = !atkBd.success && kind === 'melee' && toucheeDOffice(defender, derivation.emplacement, cat);
  const dr = Math.max(dOffice ? 0 : -Infinity, attackTestDR(attacker, defender, weapon, atkBd, cat));
  // DPG 28 l.23 ; EW 19 l.116 ; LDB 13 l.125 ; LDB 15 l.63 ; arbitrage A6 du 2026-10-13 (#1765, commentaire 6142721431).
  if (contreUnImmobile(atkBd) ? dr <= 0 : !atkBd.success && !dOffice) return {
    hit: false,
    attackerRoll: atk.roll,
    attackerDetail: atkBd,
    netSL: dr,
    critical: false,
    advantageTo: null,
    defenderDefeated: false,
    ...(dmgProxy ? { dmgProxy } : {}),
    issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) },
  };
  const res = applyHit(attacker, defender, weapon, atkBd, dr, atk.isDouble && atkBd.success, derivation, localisationDuCoup(attacker, weapon, location), dmgProxy, undefined, withhold);
  if (kind === 'melee' && res.hit && frappeMortelleDeTaille({ size: dmgProxy?.size ?? attacker.size, swarm: attacker.swarm }, defender.size, cat)) res.cleave = true; // LDB 85 l.362/253 ; LDB 14 l.181
  return res;
}

/** Cible sans défense possible face à une attaque. LDB 16 l.113 ; CRB 036 l.183 */
export const isHelplessTarget = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => tenuSansDefense(c, cat);

/** L'attaque contre une cible sans défense prend-elle le résultat choisi : règle `cible-sans-defense`, entrée effective de
 *  `cat`. LDB 16 l.113 ; CRB 036 l.183 */
const auResultatChoisi = (cat: Catalogue): boolean => entreeDe('regles', 'cible-sans-defense', cat)?.resultatChoisi === true;

/** Le coup part-il de corps à corps ou à bout portant ? CRB 036 l.183 */
const dePres = (portee: PorteeDuCoup): boolean => portee === 'melee' || portee === 'bout-portant';

/** Le dé d'une attaque de portée `portee` contre `defender` est-il au choix de l'attaquant : cible sans défense, de corps à
 *  corps ou à bout portant, sous la règle `cible-sans-defense` au résultat choisi. CRB 036 l.183 */
export const deAuChoixContre = (defender: Combatant, portee: PorteeDuCoup, cat: Catalogue = catalogueDuProcessus()): boolean =>
  dePres(portee) && isHelplessTarget(defender, cat) && auResultatChoisi(cat);

/** `defender` peut-il renoncer à s'opposer à l'attaque, et compter sans défense : règle `cible-sans-defense`. CRB 036 l.187 */
export const defenseRenoncable = (cat: Catalogue): boolean => entreeDe('regles', 'cible-sans-defense', cat)?.defenseRenoncable === true;

/** Le coup de portée `portee` tue `defender` d'office : règle `combat-cible-sans-defense-letale` de corps à corps ou à bout
 *  portant sous la règle `cible-sans-defense` au résultat choisi, sinon règle `combat-cible-inconsciente` de corps à corps.
 *  `sansDefense` : la cible est sans défense, un renoncement compris. LDB 16 l.113 ; CRB 036 l.185, l.187 */
export function tueDOffice(defender: Combatant, portee: PorteeDuCoup, cat: Catalogue = catalogueDuProcessus(), sansDefense = isHelplessTarget(defender, cat)): boolean {
  if (!sansDefense || !dePres(portee)) return false;
  return auResultatChoisi(cat) ? regleActive('combat-cible-sans-defense-letale', cat) === true : portee === 'melee' && regleActive('combat-cible-inconsciente', cat) === 'mort-auto';
}

/** `defender` peut-il s'opposer à un coup de mêlée ? Un OBJET INANIMÉ (structure de siège, véhicule-coque, affût inerte)
 *  n'a ni CC/Ag, ni Parade, ni Esquive. */
export const seDefend = (defender: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => !cannotDefend(defender, cat) && !isInanimate(defender);

/** Les d100 tombés d'un coup : celui de l'attaquant, celui du défenseur qui s'oppose, et ce que jette chacun s'il relance
 *  d'office (`jeterDOffice`), sans fenêtre pour le faire. */
export interface DesDuCoup { attaque: De; defense?: De; relanceDAttaque?: Jeteur; relanceDeDefense?: Jeteur }

/** Le jet d'attaque de mêlée de `attacker` que `lire` lit au dé `de`, relancé d'office au dé de `relance` (`jeterDOffice`). TT 11 l.104 */
export const attaqueDeMeleeDOffice = (attacker: Combatant, weapon: Weapon, cat: Catalogue, de: De, relance: Jeteur | undefined, lire: (de: De) => TestResult): TestResult =>
  jeterDOffice(attacker, 'attaque', attackTestOf(attacker, weapon, 'melee', { cat }).skill?.id, cat, de, relance, lire);

/** Le jet de défense de `defender` au dé `de`, que nulle fenêtre ne tient (`rollMeleeDefender`, `jeterDOffice`), inversé d'office
 *  quand l'arme de sa parade l'offre et qu'il y gagne. TT 11 l.100 ; LSS 10 l.55 */
export const defenseDOffice = (
  defender: Combatant, mode: DefenseMode, de: De, relance: Jeteur | undefined, defenseEnv: LignesDeDefense | undefined, parryWeapon: Weapon | undefined,
  vsWeapon: Weapon | undefined, sub: SubstitutionJetee | undefined, cat: Catalogue,
): TestResult => {
  const lire = (d: De) => rollMeleeDefender(defender, mode, d, defenseEnv, parryWeapon, vsWeapon, sub, cat);
  const jet = jeterDOffice(defender, 'defense', mode === 'substituee' ? sub?.competence.id : testDeDefenseArmee(defender, mode, parryWeapon, cat).skill?.id, cat, de, relance, lire);
  if (mode !== 'parade' || getTestPolicy(cat).inversion === 'avantage' || !inversionsALaParade(parryWeapon, vsWeapon, cat).length) return jet;
  const inverse = lire(reverseRoll(jet.roll));
  return meilleureIssue(inverse, jet) ? inverse : jet;
};

/** Résout une attaque de mêlée (Test opposé de Corps à corps) sur ses dés tombés `des` ; voie instantanée. */
export function resolveMelee(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  des: DesDuCoup,
  opts: AttackOptions = {},
  cat: Catalogue = catalogueDuProcessus(),
): AttackResult {
  weapon = appliquerAtoutOptionnel(weapon, undefined, cat);
  // Seul un tiers défend un OBJET INANIMÉ (`SubstitutionJetee.par`).
  const jeteur = opts.sub?.par ?? defender;
  const defenseMode = seDefend(jeteur, cat) ? opts.defense ?? 'parade' : 'aucune';
  const atk = attaqueDeMeleeDOffice(attacker, weapon, cat, des.attaque, des.relanceDAttaque, (de) => rollMeleeAttacker(attacker, defender, weapon, de, opts.location, opts.env, opts.flankRear, cat, opts.emplacement));
  const autoKill = tueDOffice(defender, 'melee', cat);
  let res: AttackResult;
  // Difficulté COMPOSÉE ICI, une fois, avec les mods COMPLETS (flanc/dos compris — `rollMeleeAttacker`
  // les a déjà pesés sur la cible) : les deux branches la reçoivent FIGÉE, aucune ne la recompose
  // d'un contexte plus pauvre (#1153 L4).
  const compo = composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'melee', location: opts.location, emplacement: opts.emplacement, env: opts.env, flankRear: opts.flankRear, solde: atk.soldeDAvantage, oppose: !!opts.sub?.par }, cat), cat);
  if (defenseMode === 'aucune') {
    res = resolveMeleePassive(attacker, defender, weapon, atk, { catalogue: cat, cote: opts.cote, emplacement: opts.emplacement }, opts.location, opts.env, opts.dmgProxy, opts.withhold, compo);
  } else {
    const def = defenseDOffice(jeteur, defenseMode, garanti(des.defense, jeteur.id, 'dé de sa défense'), des.relanceDeDefense, opts.defenseEnv, defaultParryWeapon(jeteur, cat), weapon, opts.sub, cat);
    res = finishMelee(attacker, defender, weapon, atk, def, defenseMode, { catalogue: cat, cote: opts.cote, emplacement: opts.emplacement }, opts.location, opts.env, opts.defenseEnv, opts.dmgProxy, defaultParryWeapon(defender, cat), opts.withhold, opts.sub, compo, opts.bouclierDuBinome, cat);
  }
  if (autoKill && toucheAvecPrise(res)) res.autoKill = true;
  return res;
}

type RangeeDeRegleData = NonNullable<EntreeDuDataset<'regles'>['rangees']>[number];

/** Bande de portée applicable : la première rangée en vigueur de `portee-d-une-arme` (`LDB 62 l.194-204`,
 *  `LDB 14 l.50-86` ; `CRB 086 l.126`) dont le plafond, en mètres ou en facteur de la Portée `rangeM`, contient la
 *  distance ; `undefined` au-delà. Une arme qui ignore la règle (`ignorees`, `reglesIgnorees`) n'a que sa Portée : la
 *  rangée au plafond d'une Portée, jusqu'à elle. LDB 62 l.101 ; CRB 086 l.198
 *  `cible` en vol pour un `tireur` au sol (`Combatant.altitude`) : la rangée suivante, aucune après la dernière. LDB 85 l.437
 *  `metresPerTile` = échelle de la Scène (`sceneMetresPerTile`), LDB 15 l.12. */
function rangeBandAt(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined, cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees> | undefined,
): RangeeDeRegleData | undefined {
  const m = distanceTiles * metresPerTile;
  const rangees = rangeesDeRegle('portee-d-une-arme', cat);
  const cran = (cible?.altitude ?? 0) > 0 && (tireur.altitude ?? 0) <= 0 ? 1 : 0;
  if (ignorees?.has('portee-d-une-arme')) return !cran && m <= rangeM ? rangees.find((b) => b.plafond === 1) : undefined;
  const rang = rangees.findIndex((b) => m <= (b.plafondMetres ?? rangeM * b.plafond!));
  return rang < 0 ? undefined : rangees[rang + cran];
}

/** Nom de la bande de portée — pour l'affichage. */
export function rangeBandName(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined, cat: Catalogue = catalogueDuProcessus(),
): string | null {
  return rangeBandAt(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, undefined)?.label ?? null;
}

/** id STABLE de la bande de portée courante (≠ libellé) ; null si hors de portée. */
export function rangeBandId(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined,
  cat: Catalogue = catalogueDuProcessus(), ignorees: ReturnType<typeof reglesIgnorees> | undefined = undefined,
): RangeBandId | null {
  return (rangeBandAt(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees)?.id as RangeBandId | undefined) ?? null;
}

/** La bande dont un tir prend ses modificateurs et ses Dégâts : celle de sa distance, à bout portant contre une cible sans
 *  défense, hors du résultat choisi (`auResultatChoisi`) ; null si hors de portée. LDB 16 l.113 ; CRB 036 l.183 */
function bandeDuCoup(
  distanceTiles: number, rangeM: number, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Combatant | null, cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees>,
): RangeBandId | null {
  const bande = rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees);
  return bande && cible && isHelplessTarget(cible, cat) && !auResultatChoisi(cat) ? 'bout-portant' : bande;
}

/** Le tir est-il REFUSÉ car la cible est plus PROCHE que la bande minimale autorisée de l'arme (machines de
 *  siège ADE II 29 l.142/144 : « à Bout Portant » / « distance inférieure à leur Portée Courte ») ? C'est
 *  un REFUS, pas un malus. `false` si l'arme n'a pas de minimale, ou si la cible est HORS de portée (autre
 *  gate) — on ne refuse QUE parce qu'elle est trop proche. */
export function belowMinRangeBand(
  distanceTiles: number, rangeM: number, minBand: RangeBandId, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'> | null | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const cur = rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat);
  if (cur == null) return false; // hors de portée : géré ailleurs, pas « trop proche »
  const ordre: readonly RangeBandId[] = RANGEES_DE_REGLE['portee-d-une-arme'];
  return ordre.indexOf(cur) < ordre.indexOf(minBand);
}

/** L'arme arrose-t-elle en jet (capacité `jet`) ? EW 19 l.66 */
export const enJet = (weapon: Pick<Weapon, 'qualities'>, cat: Catalogue): boolean => resolveQualities(weapon, cat).some((r) => r.caps?.jet);

/** Les Dégâts de l'arme de `attaquant` au jet `roll` gagné de `dr`. LDB 13 l.153 ; LDB 62 l.242, l.264 */
export function degatsAuDR(attaquant: Combatant, arme: Weapon, roll: number, dr: number, cat: Catalogue): number {
  const { dmgDR, bonus: plus } = qualityDamageStep(arme, { effDR: dr, units: roll % 10, charged: !!attaquant.chargedThisTurn }, [], cat);
  return effectiveWeaponDamage(arme, { bf: bonusDeForce(attaquant, cat), passif: bonusPassifDeForce(attaquant, cat) }, cat) + Math.max(0, dmgDR) + plus;
}

/**
 * Modes de défense AUTORISÉS contre une attaque à DISTANCE. Défaut RAW : AUCUN (LDB 13 l.135, le tir
 * est un Test de Projectiles non opposé). Trois exceptions, indépendantes (le défenseur choisit parmi
 * les modes obtenus) :
 *  - Parade : bouclier/arme **Protectrice 2+**, projectile en Ligne de Vue (LDB 62 l.294), ou bouclier du binôme
 *    `bouclierDuBinome` Protectrice 2+ (ZI 44 l.55) ;
 *  - Parade : tireur **Engagé** avec sa cible (tir au contact) → « n'importe quelle Corps à corps » (LDB 14 l.44) ;
 *  - Esquive : tir à **Bout Portant** (LDB 14 l.40), ou bouclier qui compte (`bouclierQuiCompte`) de 2 PA ou plus, à
 *    toute portée (CRB 087 l.36).
 * Une arme en jet (`enJet`) n'offre que l'Esquive, à toute portée (EW 19 l.66) ; une arme dont une qualité porte
 * `sansOpposition` n'offre que la Parade d'une arme qui pare tout tir (`pareToutTir`).
 * `[]` = tir non défendable → résolution non opposée habituelle.
 */
export function rangedDefenseModes(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  distanceTiles: number | undefined,
  los: boolean,
  metresPerTile: number,
  bouclierDuBinome: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ('parade' | 'esquive')[] {
  if (cannotDefend(defender, cat) || defenseurImmobile(defender, cat)) return []; // LDB 16 ; EW 19 l.116
  if (enJet(weapon, cat)) return sansEsquive(defender) ? [] : ['esquive']; // EW 19 l.66
  if (resolveQualities(weapon, cat).some((r) => r.caps?.sansOpposition)) return los && (defender.weapons ?? []).some((w) => pareToutTir(w, cat)) ? ['parade'] : []; // CRB 086 l.212 ; HEPG 30 l.51
  const modes = new Set<'parade' | 'esquive'>();
  if (isEngagedWith(attacker, defender)) modes.add('parade'); // tireur Engagé (LDB 14 l.44) : toute Corps à corps
  else if (los && (rangedOpposeWeapon(defender.weapons, cat) || pareLesTirs(bouclierDuBinome, cat))) modes.add('parade'); // bouclier Protectrice 2+ en Ligne de Vue (LDB 62 l.294) ; ZI 44 l.55
  if (porteeDuTir(distanceTiles, porteeDeTir(resolveTrapping, attacker, weapon, cat), metresPerTile, attacker, defender, cat, reglesIgnorees(attacker, weapon, cat)) === 'bout-portant')
    modes.add('esquive'); // Bout Portant (LDB 14 l.40)
  if ((bouclierQuiCompte(defender, bouclierDuBinome, weapon.type, cat)?.pa ?? 0) >= 2) modes.add('esquive'); // CRB 087 l.36
  if (sansEsquive(defender)) modes.delete('esquive');
  return [...modes];
}

/** `defender` ne s'oppose à une Melee Attack que par l'Esquive : Bestial, ou battu. LDB 85 l.59 ; CRB 115 l.23 ; CRB 021 l.63 */
export const esquiveSeule = (defender: Combatant, cat: Catalogue): boolean => traitCapability(defender, 'bestial', cat) || !!effetActif(defender, EFFET_BATTU);

/** Meilleure défense AUTO contre un tir (cible NON-héros, ou résolution synchrone) : parmi les modes
 *  RAW autorisés (`rangedDefenseModes`), celui de plus haute valeur effective. `undefined` = aucune
 *  défense → tir non opposé. La Parade utilise l'arme Protectrice 2+ si présente, sinon la main. */
export function bestRangedDefense(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  distanceTiles: number | undefined,
  los: boolean,
  metresPerTile: number,
  bouclierDuBinome: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { mode: 'parade' | 'esquive'; parryWeapon?: Weapon; bouclierDuBinome?: Weapon } | undefined {
  const modes = rangedDefenseModes(resolveTrapping, attacker, defender, weapon, distanceTiles, los, metresPerTile, bouclierDuBinome, cat);
  if (!modes.length) return undefined;
  const parryWeapon = defaultParryWeapon(defender, cat, rangedOpposeWeapon(defender.weapons, cat)?.uid);
  const valOf = (m: 'parade' | 'esquive') => defenseValue(defender, m, m === 'parade' ? parryWeapon : undefined, undefined, cat);
  const best = maxBy(modes, valOf)!.item; // `modes` non vide (garde ci-dessus) ; first-max = mode le plus défensif.
  return best === 'parade' ? { mode: best, parryWeapon, bouclierDuBinome } : { mode: best, bouclierDuBinome };
}

/** Résout une attaque à distance (Test de Projectiles, non opposé). */
export function resolveRanged(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  des: DesDuCoup,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  defense: { mode: ModeDeDefenseArmee; parryWeapon?: Weapon; defenseEnv?: LignesDeDefense; bouclierDuBinome?: Weapon } | undefined,
  metresPerTile: number,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  modsDR: LigneDeDR[] | undefined = undefined,
  provenance: Pick<DerivationDeTir, 'deFace' | 'cote'>, // ADE3 27 l.15 ; EER 014 l.49
  cat: Catalogue = catalogueDuProcessus(),
  emplacement: DerivationDeTouche['emplacement'] = undefined, // EDOC 047 l.5
): AttackResult {
  weapon = appliquerAtoutOptionnel(weapon, undefined, cat);
  const atkVal = combatValue(attacker, 'distance', weapon, cat);
  const rangeM = porteeDeTir(resolveTrapping, attacker, weapon, cat);
  const ignorees = reglesIgnorees(attacker, weapon, cat);
  if (distanceTiles != null && rangeM != null && rangeBandId(distanceTiles, rangeM, metresPerTile, attacker, defender, cat, ignorees) == null)
    return { hit: false, attackerRoll: 0, netSL: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: { genre: 'horsDePortee', attaquant: nomDe(attacker) } };
  const avantLeJet = { kind: 'distance' as const, location, emplacement, distanceTiles, env, metresPerTile, resolveTrapping };
  const m = attackModifiers(attacker, defender, weapon, avantLeJet, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'distance', cat), malus: malusDeCombat(avecDR(m, modsDR ?? []), combatValueModParts(attacker, 'distance', weapon, cat), cat) };
  const portee = porteeDuTir(distanceTiles, rangeM, metresPerTile, attacker, defender, cat, ignorees);
  const atk = jeterLAttaque(jet, des.attaque, cibleDuJetDeCombat(atkVal, 'intermediaire', combineMods(m.mods, cat)), combatBaseValue(attacker, 'distance', weapon, { cat }), defender, portee, m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160 ; LDB 16 l.113
  const atkBd = bd(attackTestLabel(attacker, weapon, 'distance', cat), atkVal, atk, composeAttack(avecDR(attackModifiers(attacker, defender, weapon, { ...avantLeJet, solde: atk.soldeDAvantage }, cat), modsDR ?? []), cat), cat);
  // Tir DÉFENDU (RAW : Protectrice 2+ LDB 62 l.294 / Bout Portant 14 l.40 / tireur Engagé 14 l.41) →
  // Test OPPOSÉ, cœur partagé avec la mêlée (`combineOpposed`). L'Inconscient ne se défend pas.
  if (defense && !isHelplessTarget(defender, cat)) {
    const def = defenseDOffice(defender, defense.mode, garanti(des.defense, defender.id, 'dé de sa défense'), des.relanceDeDefense, defense.defenseEnv, defense.parryWeapon ?? defaultParryWeapon(defender, cat), weapon, undefined, cat);
    return combineOpposed(attacker, defender, weapon, atk, def, defense.mode, atkBd, { ...provenance, catalogue: cat, emplacement }, { location, parryWeapon: defense.parryWeapon, defenseEnv: defense.defenseEnv, withhold, bouclierDuBinome: defense.bouclierDuBinome }, cat);
  }
  const res = passiveOutcome(attacker, defender, weapon, atk, atkBd, 'distance', { ...provenance, catalogue: cat, emplacement }, location, undefined, withhold);
  if (toucheAvecPrise(res) && tueDOffice(defender, portee, cat)) res.autoKill = true;
  return res;
}

/** La portée d'un tir à `distanceTiles` cases d'une arme de Portée `rangeM` : bout portant dans sa première bande, lointaine
 *  à Portée Longue ou Extrême. LDB 11 l.81 */
export function porteeDuTir(
  distanceTiles: number | undefined, rangeM: number | null | undefined, metresPerTile: number, tireur: Pick<Combatant, 'altitude'>, cible: Pick<Combatant, 'altitude'>,
  cat: Catalogue, ignorees: ReturnType<typeof reglesIgnorees>,
): PorteeDuCoup {
  const bande = distanceTiles != null && rangeM != null ? rangeBandId(distanceTiles, rangeM, metresPerTile, tireur, cible, cat, ignorees) : null;
  return bande === 'bout-portant' ? 'bout-portant' : bande === 'longue' || bande === 'extreme' ? 'lointaine' : 'distance';
}

/** `arme` au tir `tir`, ses Dégâts ajustés de l'Indice de son Tir de zone : plus à Bout portant, moins à Portée Extrême ; une
 *  arme sans Portée tire à Bout portant. Sans `tir`, l'arme hors de toute bande. AA 49 l.15, l.19 ; MDG 58 l.35-37 */
export function armeALaBandeDuTir(
  arme: Weapon, tir: { distanceTiles: number | undefined; rangeM: number | null; metresPerTile: number; ignorees: ReturnType<typeof reglesIgnorees>; tireur: Pick<Combatant, 'altitude'>; cible: Combatant } | null, cat: Catalogue,
): Weapon {
  const { degatsDeBande = 0, ...reste } = arme;
  const nue = degatsDeBande ? armeSousLaConsequence(reste, { damageBonus: -degatsDeBande }) : arme;
  const deZone = tir && tir.distanceTiles != null && nue.type === 'distance' ? resolveQualities(nue, cat).find((q) => q.caps?.areaFire) : undefined;
  if (!tir || tir.distanceTiles == null || !deZone) return nue;
  const bande = tir.rangeM == null ? 'bout-portant' : bandeDuCoup(tir.distanceTiles, tir.rangeM, tir.metresPerTile, tir.tireur, tir.cible, cat, tir.ignorees);
  const damageBonus = (deZone.indice ?? 1) * (bande === 'bout-portant' ? 1 : bande === 'extreme' ? -1 : 0);
  return damageBonus ? { ...armeSousLaConsequence(nue, { damageBonus }), degatsDeBande: damageBonus } : nue;
}

/** Jet d'attaque FIGÉ d'un TIR (Test de Projectiles, mods de portée/Taille/État inclus) — mirror de
 *  `rollMeleeAttacker` pour la défense réactive : l'IA fige son tir, le héros oppose ensuite sa défense. */
export function rollRangedAttacker(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  de: De,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  metresPerTile: number,
  cat: Catalogue = catalogueDuProcessus(),
): TestResult {
  const m = attackModifiers(attacker, defender, weapon, { kind: 'distance', location, distanceTiles, env, metresPerTile, resolveTrapping }, cat);
  const jet: JetDeTest = { ...jetDAttaque(attacker, weapon, 'distance', cat), malus: malusDeCombat(m, combatValueModParts(attacker, 'distance', weapon, cat), cat) };
  const cible = cibleDuJetDeCombat(combatValue(attacker, 'distance', weapon, cat), 'intermediaire', combineMods(m.mods, cat));
  const portee = porteeDuTir(distanceTiles, porteeDeTir(resolveTrapping, attacker, weapon, cat), metresPerTile, attacker, defender, cat, reglesIgnorees(attacker, weapon, cat));
  return jeterLAttaque(jet, de, cible, combatBaseValue(attacker, 'distance', weapon, { cat }), defender, portee, m.sources, cat, localisationDuCoup(attacker, weapon, location)); // LDB 12 l.160
}

/** Test OPPOSÉ d'un TIR DÉFENDU (RAW Protectrice 2+/Bout Portant/tireur Engagé) à partir des jets
 *  d'attaque/défense DÉJÀ obtenus — mirror de `finishMelee` pour le tir : construit le breakdown
 *  « Projectiles » (mods de portée) puis délègue au cœur partagé `combineOpposed`. */
export function finishRanged(
  resolveTrapping: TrappingResolver,
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  def: TestResult,
  defenseMode: DefenseMode, // le tir n'ouvre que Parade/Esquive (cf. rangedDefenseModes) — une défense substituée n'y parvient jamais
  derivation: DerivationDeTir,
  distanceTiles: number | undefined,
  location: HitLocation | undefined,
  env: LigneDeModificateur[] | undefined,
  parryWeapon: Weapon | undefined,
  defenseEnv: LignesDeDefense | undefined,
  metresPerTile: number,
  compo: AttackComposition | undefined = undefined, // Difficulté FIGÉE par le jet d'origine (#1153 L4) ; absente = composée ici
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  bouclierDuBinome: Weapon | undefined = undefined, // ZI 44 l.55
  cat: Catalogue = catalogueDuProcessus(),
  compoDefense: AttackComposition | undefined = undefined, // la même, du jet du défenseur
): AttackResult {
  const atkBd = bd(attackTestLabel(attacker, weapon, 'distance', cat), combatValue(attacker, 'distance', weapon, cat), atk, compo ?? composeAttack(attackModifiers(attacker, defender, weapon, { kind: 'distance', location, emplacement: derivation.emplacement, distanceTiles, env, metresPerTile, resolveTrapping, solde: atk.soldeDAvantage }, cat), cat), cat);
  return combineOpposed(attacker, defender, weapon, atk, def, defenseMode, atkBd, derivation, { location, parryWeapon, defenseEnv, withhold, bouclierDuBinome, compoDefense }, cat);
}

/**
 * Touche « accidentelle » de Projectiles sur une autre victime que la cible (Tir dans la mêlée, LDB 14 l.114 ; Tirer
 * dans le tas, LDB 14 l.104) : la touche `atk` que le jet d'origine aurait eue (`rejeuSansLaLigne`), sans le DR des
 * lignes de DR de son origine, que son détail compte. LDB 13 l.183 ; LDB 14 l.13, l.114 ; CRB 024 l.81 ; CRB 036 l.72
 */
export function resolveStrayRangedHit(
  attacker: Combatant,
  victim: Combatant,
  weapon: Weapon,
  atk: TestResult,
  derivation: DerivationDeTir,
  /** Ligne du tir d'ORIGINE : sa Difficulté est TRANSPORTÉE (c'est le même jet), et ce qui sépare
   *  la cible de `atk` de la cible d'origine devient une ligne NOMMÉE — sans quoi la touche déviée
   *  afficherait une cible chargée sans rien pour l'expliquer (#1153 L4). */
  origine: RollBreakdown,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  lieu?: HitLocation, // AA 85 l.13
): AttackResult {
  const cat = catalogueDu(derivation);
  const base = combatValue(attacker, 'distance', weapon, cat);
  const src = frozenDifficulty(origine);
  const porte = src.circCombined + src.mods.reduce((s, m) => s + m.value, 0);
  const devie = atk.target - (atk.clamped ?? 0) - base - porte;
  const compo: AttackComposition = {
    ...src,
    mods: devie ? [...src.mods, { label: 'Tir dévié', value: devie, famille: 'jet', ref: refDeRegle('tir-dans-un-combat-au-corps-a-corps') }] : src.mods,
  };
  const atkBd = bd(`${attackTestLabel(attacker, weapon, 'distance', cat)} (dévié)`, base, atk, compo, cat);
  return applyHit(attacker, victim, weapon, atkBd, Math.max(0, atkBd.sl), atk.isDouble && origine.success, derivation, lieu, undefined, undefined, withhold);
}

/**
 * Touche dont le jet pour toucher est DÉJÀ POSÉ (`atkBd`) : pièce d'une bordée (MDG 73 l.73), tourbillon
 * (DPG 21 l.203). `lieu` : la Localisation d'un coup sans dé (EW 18 l.41), qui n'a pas de double. Réussi → `applyHit` à la Localisation `lieu`, celle du dé par défaut ; Critique : LDB 13 l.183, MDG 70 l.5.
 */
export function toucheAuJetPose(attacker: Combatant, defender: Combatant, weapon: Weapon, atkBd: RollBreakdown | JetDePiece, dr: number, derivation: DerivationDeTir, withhold = false, dmgProxy?: AttackOptions['dmgProxy'], lieu?: HitLocation): AttackResult {
  // Arbitrage A6 du 2026-10-13 (#1765, commentaire 6142721431).
  if (!atkBd.success) return { hit: false, attackerRoll: atkBd.roll, ...detailDuJet(atkBd), netSL: dr, critical: false, advantageTo: null, defenderDefeated: false, issue: { genre: 'manque', attaquant: nomDe(attacker), cible: nomDe(defender) } };
  return applyHit(attacker, defender, weapon, atkBd, dr, !lieu && isDoubleRoll(atkBd.roll), derivation, lieu, dmgProxy, undefined, withhold);
}

/** Touche d'une frappe passive, portée par le Test de défense GAGNÉ (`defBd`) au DR du Test opposé. Le
 *  double de la défense est le Critique d'`applyCoupCritiqueSec` (LDB 14 l.3). LDB 10 l.1033 ; LDB 85 l.71 ;
 *  AA 86 l.79 ; LDB 13 l.123, l.151, l.183 ; LDB 62 l.246 ; #1595 c.6234104573. */
export function toucheDuTestDeDefense(defenseur: Combatant, attaquant: Combatant, arme: Weapon, defBd: RollBreakdown, dr: number, derivation: DerivationDeTouche): AttackResult {
  return { ...applyHit(defenseur, attaquant, arme, defBd, dr, false, derivation, undefined, { gratuite: true }), frappePassive: true };
}

/** LDB 18 l.30 ; AA 45 l.39 ; AA 41 l.5 ; CRB 038 l.57-59 */
export function peutRetenirSesCoups(weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  return regimeDesBlessures(cat).regime === 'ldb' || (weapon.type === 'melee' && !weaponInflictsFlames(weapon));
}

/** Cause du Coup Critique d'une touche d'arme (LDB 13 l.183 ; LDB 62 l.246 ; AA 85 l.15) — le double prime.
 *  LDB 85 l.98 ; #1595 c.6229550544. */
export function causeDuCoupCritique(res: Pick<AttackResult, 'critical' | 'attackerRoll' | 'sansPrise' | 'critiqueAuPalier'>): CauseCoupCritique | null {
  if (!res.critical || res.sansPrise) return null;
  return isDoubleRoll(res.attackerRoll) ? 'double' : res.critiqueAuPalier ? 'palier' : 'empaleuse';
}

/** La cible après `n` Déviations à `loc`, puis sa pièce Bâclée cassée sous `casse`, sur une COPIE. Sous `usee`, chaque
 *  Déviation use sa pièce, même menacée d’un dé. LDB 63 l.19, l.21, l.32 ; LDB 60 l.50 ; ADE3 27 l.25 ;
 *  #1595 c.6228496170 Q1. */
export function apresDeviations(
  cible: Combatant, loc: HitLocation, n: number, opts: { casse?: boolean; usee?: boolean } = {}, cat: Catalogue = catalogueDuProcessus(),
): Combatant {
  if (n === 0 && !opts.casse) return cible;
  const copie = structuredClone(cible);
  for (let i = 0; i < n; i++) damageArmour(copie, loc, cat, opts.usee);
  if (opts.casse) casserLaPieceBaclee(copie, loc, cat);
  return copie;
}

/** L'armure que `cible` porte à `lieu` ignore-t-elle cette Blessure critique d'un coup au jet `jet`
 *  (`critiquesIgnores`) ? LDB 63 l.76 ; ADE II 21 l.341 ; #1595 c.6221792068 Q3, c.6228496170 Q3, Q4a. */
export function critiqueIgnore(
  { origine, relance }: { origine: OrigineCritique; relance: boolean }, jet: number, cible: Combatant, lieu: HitLocation, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  return capacitesDeLArmureA(cible, lieu, cat).some(({ critiquesIgnores: motif }) =>
    (motif === 'jetImpair' && relance && estUnCoupCritique(origine) && jet % 2 === 1) || (motif === 'avantZeroBlessure' && cible.wounds.current > 0));
}

/** Le compte sans les Blessures critiques que l'armure ignore, chacune à sa Localisation (`porteurA`, absente tant qu'elle
 *  reste à tirer). */
export function sansLesCritiquesIgnores(
  compte: CompteDesCritiques, jet: number, porteurA: (origine: OrigineCritique) => { cible: Combatant; lieu: HitLocation } | undefined, cat: Catalogue = catalogueDuProcessus(),
): CompteDesCritiques {
  return { ...compte, critiques: compte.critiques.filter(({ origine }) => {
    const porteur = porteurA(origine);
    return !porteur || !critiqueIgnore({ origine, relance: compte.relance }, jet, porteur.cible, porteur.lieu, cat);
  }) };
}

/** Le compte sans son Coup Critique : ses autres Blessures critiques restent. */
const sansLeCoupCritique = (compte: CompteDesCritiques): CompteDesCritiques =>
  ({ ...compte, critiques: compte.critiques.filter((c) => !estUnCoupCritique(c.origine)) });

/** Le coup touche AVEC PRISE (`sansPrise` absent) : seul un tel coup porte ses Blessures et son Critique.
 *  LDB 85 l.98, l.278 ; LDB 14 l.157 ; #1595 c.6221792068 Q2. */
export function toucheAvecPrise(res: Pick<AttackResult, 'hit' | 'sansPrise'>): boolean {
  return res.hit && !res.sansPrise;
}

/** Le coup touche et n'est pas IGNORÉ (sauvegarde, projectile détruit, Destin dépensé, coup renvoyé) : il porte ses effets de touche,
 *  même sans prise. LDB 85 l.98, l.278 ; LDB 47 l.356 ; LDB 85 l.75, l.417 ; LDB 14 l.157 ; CRB 025 l.25. */
export function toucheNonIgnoree(res: Pick<AttackResult, 'hit' | 'sansPrise'>): boolean {
  return res.hit && res.sansPrise !== 'sauvegarde' && res.sansPrise !== 'bouclier-anti-fleches' && res.sansPrise !== 'destin' && res.sansPrise !== 'renvoi';
}

/** La nouvelle Localisation connue du coup, choisie ou tirée ; celle d'un coup sans prise n'est pas lue.
 *  LDB 18 l.53, l.55 ; AA 45 l.5 ; LDB 85 l.98 ; LDB 14 l.157. */
export function localisationRelanceeDe(res: Pick<AttackResult, 'hit' | 'sansPrise' | 'critLocation'>): HitLocation | undefined {
  return toucheAvecPrise(res) && res.critLocation !== 'aTirer' ? res.critLocation : undefined;
}

/** Le coup doit-il encore tirer sa nouvelle Localisation ? LDB 18 l.53 ; AA 45 l.11 ; LDB 85 l.98 ; LDB 14 l.157. */
export function localisationATirer(res: Pick<AttackResult, 'hit' | 'sansPrise' | 'critLocation'>): boolean {
  return toucheAvecPrise(res) && res.critLocation === 'aTirer';
}

/** Le compte d'un coup après ses Déviations. `coupCritique` : avant tout filtre, LDB 60 l.50. `lieuATirer` : le lieu et
 *  les Blessures sont ceux de la touche, que la nouvelle Localisation remplacera. LDB 18 l.53, l.55. */
export interface CompteDuCoup { compte: CompteDesCritiques; lieu: HitLocation; lieuDuDouble?: HitLocation; lieuATirer?: true; coupCritique: boolean }

/** CRB 038 l.45+51+53 ; LDB 18 l.53+55 ; AA 45 l.5+11 */
export function lieuxDuCoup(location: HitLocation | undefined, relancee: HitLocation | undefined, cat: Catalogue): Pick<CompteDuCoup, 'lieu' | 'lieuDuDouble'> {
  if (relancee && jeuDeCritique(false, cat) === 'crb') return { lieu: location ?? 'corps', lieuDuDouble: relancee };
  return { lieu: relancee ?? location ?? 'corps' };
}

/** Les Localisations que `cible` n'a pas (op passive `localisationAbsente`). EERC 030 l.39 ; EDOC 084 l.51 */
export function localisationsAbsentes(cible: Combatant, cat: Catalogue): ReadonlySet<HitLocation> {
  return new Set(opsPassivesDe(cible, cat).flatMap((op) => (op.op === 'localisationAbsente' ? op.localisations : [])));
}

/** Le coup a-t-il raté sur une Localisation absente, son Test réussi : ni échec au jet, ni défaite. EERC 030 l.39 */
export function rateSurLocalisationAbsente(res: Pick<AttackResult, 'issue'>): boolean {
  return 'lieu' in res.issue;
}

/** Touché ou raté, le coup attend-il sa nouvelle Localisation : elle reste à tirer, sur une cible à qui il en manque une ?
 *  Jamais au cœur 5e, où le coup garde la sienne (`lieuxDuCoup`). LDB 18 l.53, l.55 ; CRB 038 l.51-53 */
export function toucheATrancher(res: Parameters<typeof localisationATirer>[0], cible: Combatant, cat: Catalogue): boolean {
  return localisationATirer(res) && jeuDeCritique(false, cat) !== 'crb' && localisationsAbsentes(cible, cat).size > 0;
}

/** Le coup `res` jugé à sa Localisation finale : il rate sur une Localisation absente de `cible`, sans Avantage pour
 *  personne ; une Localisation encore à tirer ne le juge pas. EERC 030 l.39 ; EDOC 084 l.51 ; LDB 18 l.53 */
export function jugerLaLocalisation(res: AttackResult, attaquant: Combatant, cible: Combatant, cat: Catalogue): AttackResult {
  if (!res.hit || !res.location) return res;
  const absentes = localisationsAbsentes(cible, cat);
  if (!absentes.size || toucheATrancher(res, cible, cat)) return res;
  const { lieu } = lieuxDuCoup(res.location, localisationRelanceeDe(res), cat);
  if (!absentes.has(lieu)) return res;
  return {
    ...res, hit: false, netSL: 0, critical: false, damage: 0, woundsLost: 0, autoKill: false, cleave: false, sansPrise: undefined,
    advantageTo: null, defenderDefeated: false,
    issue: { genre: 'localisationAbsente', attaquant: nomDe(attaquant), cible: nomDe(cible), lieu, ...(cible.bodyShape ? { forme: cible.bodyShape } : {}) },
  };
}


/** Le compte d'une touche d'arme après `n` Déviations (`usee` : `apresDeviations`), au jet comme à l'application ; ne tire rien.
 *  LDB 18 l.44, l.53, l.55 ; LDB 63 l.19, l.21, l.30, l.32, l.76 ; LDB 60 l.50 ; AA 45 l.43 ;
 *  #1595 c.6221792068 Q3, c.6228496170 Q1. */
export function compteDuCoup(
  res: AttackResult, arme: Weapon, attaquant: Combatant | undefined, cible: Combatant, n: number, cat: Catalogue = catalogueDuProcessus(), usee = false,
): CompteDuCoup {
  const coup = { coupCritique: causeDuCoupCritique(res), prise: toucheAvecPrise(res), current: cible.wounds.current };
  const relancee = localisationRelanceeDe(res);
  const aTirer = localisationATirer(res);
  const lieux: Pick<CompteDuCoup, 'lieu' | 'lieuDuDouble' | 'lieuATirer'> = {
    ...lieuxDuCoup(res.location, relancee, cat), ...(aTirer && jeuDeCritique(false, cat) !== 'crb' ? { lieuATirer: true } : {}),
  };
  const { lieu, lieuDuDouble } = lieux;
  const devie = apresDeviations(cible, lieu, n, { usee }, cat);
  let blessures = coup.prise ? (res.woundsLost ?? 0) : 0;
  if (relancee && !lieuDuDouble) {
    blessures = woundsAtCritLocation(res, arme, attaquant, apresDeviations(cible, lieu, n, { casse: true, usee }, cat), lieu, cat);
  } else if (coup.prise && n > 0 && !res.degatsTransferes) {
    const dmg = res.damage ?? 0;
    const pa = paExterneA(res.paExterne, lieu);
    const magiques = paMagiqueExterneA(res.paExterne, lieu);
    const apres = woundsFromHit(arme, devie, lieu, dmg, pa, 1, attaquant, cat, magiques, res.netSL);
    const avant = woundsFromHit(arme, cible, lieu, dmg, pa, 1, attaquant, cat, magiques, res.netSL);
    blessures += Math.max(0, apres - avant);
  }
  blessures = blessuresApresAbsorption(blessures, res);
  const compte = critiquesDuCoup(cible, { ...coup, touche: true, relance: relancee !== undefined || aTirer, blessures }, undefined, cat);
  // CRB 038 l.57
  if (res.retenu && regimeDesBlessures(cat).regime === 'crb') {
    return { compte: { ...compte, critiques: [] }, ...lieux, coupCritique: false };
  }
  // CRB 038 l.51-53 ; EDOC 084 l.51
  if (lieuDuDouble && localisationsAbsentes(cible, cat).has(lieuDuDouble)) {
    return { compte: sansLeCoupCritique(compte), ...lieux, coupCritique: false };
  }
  const coupCritique = compte.critiques.some((c) => estUnCoupCritique(c.origine));
  return {
    compte: sansLesCritiquesIgnores(compte, res.attackerRoll, (origine) => {
      const duCoupCritique = estUnCoupCritique(origine);
      if (aTirer && (lieux.lieuATirer || duCoupCritique)) return undefined;
      return lieuDuDouble && duCoupCritique ? { cible, lieu: lieuDuDouble } : { cible: devie, lieu };
    }, cat),
    ...lieux, coupCritique,
  };
}

/** Le coup tel qu'il s'appliquera, Empoignade déclarée comprise ; un coup déjà sans prise n'empoigne pas. LDB 14 l.157 ;
 *  LDB 85 l.98 ; #1595 c.6230022636 ; #6166. */
export function coupAApplique(res: AttackResult, grapple: boolean | undefined, cible: Pick<Combatant, 'bodyShape' | 'inert'>): AttackResult {
  return grapple && toucheAvecPrise(res) && peutEtreEmpoigne(cible) ? { ...res, woundsLost: 0, autoKill: false, sansPrise: 'empoignade' } : res;
}

/** L'entrée de journal du coup `res` sur ses chiffres, au jet comme à l'application ; une Structure n'a pas de Localisation. AA 77 l.13 */
function entreeDuCoup(res: Pick<AttackResult, 'issue' | 'incidents' | 'sansPrise' | 'emplacement'>, { lieu, ...reste }: ChiffresDuCoup): EntreeDuCoup {
  const incidents = res.incidents?.length ? { incidents: res.incidents } : {};
  if (!('mitigation' in res.issue)) return { sorte: 'coup', issue: res.issue, ...incidents };
  const chiffres: ChiffresDuCoup = { ...(lieu !== undefined && !isStructure({ bodyShape: res.issue.forme }) ? { lieu } : {}), ...reste };
  return { sorte: 'coup', issue: res.issue, chiffres: { ...chiffres, ...(res.emplacement ? { emplacement: res.emplacement } : {}) }, ...(res.sansPrise ? { sansPrise: res.sansPrise } : {}), ...incidents };
}

/** Le coup au jet `res` tel que l'appelant le passe : son entrée de journal et `compteDuCoup`, sans les
 *  `runHitModifiers` de l'application (`src/noyau/combat/hitModifiers.ts`). LDB 18 l.44 ; AA 45 l.43. */
export function coupAuJet(
  cible: Combatant, res: AttackResult, arme: Weapon, attaquant: Combatant, cat: Catalogue = catalogueDuProcessus(),
): { entree: EntreeDuCoup; compte: CompteDesCritiques } {
  const { compte, lieu, lieuDuDouble, lieuATirer } = compteDuCoup(res, arme, attaquant, cible, 0, cat);
  const relance = !lieuDuDouble && localisationRelanceeDe(res) !== undefined;
  const location = relance ? lieu : res.location;
  const chiffres: ChiffresDuCoup = { ...(location && !lieuATirer ? { lieu: location } : {}), relance: lieuATirer ? 'aTirer' : relance, critique: compte.critiques.length > 0, degats: res.damage ?? 0, blessures: compte.blessures };
  return { entree: entreeDuCoup(res, chiffres), compte };
}

/** L'arme inflige-t-elle l'État *En flammes* (un onHitEffect posant la Condition `en-flammes`, ex. Épée
 *  ardente de Rhuin) ? Une telle arme NE peut PAS Retenir ses coups (AA 45 l.39). */
export function weaponInflictsFlames(weapon: Weapon): boolean {
  return (weapon.onHitEffects ?? []).some((e) =>
    spellEffectOps(e.flow).some((o) => o.op === 'condition' && o.id.id === COND.enFlammes),
  );
}

/** Le profil de l'arme pour CE coup, sans muter l'objet partagé — SOURCE UNIQUE d'`applyHit` et de
 *  `woundsAtCritLocation`. `retenu` = Retenir ses coups effectif (`AttackResult.retenu`).
 *  LDB 62 l.133 ; LDB 18 l.30 ; AA 45 l.37, l.39 ; AA 41 l.5. */
export function profilDuCoup(weapon: Weapon, retenu: boolean, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const w = effectiveWeapon(weapon, undefined, cat); // LDB 62 l.133 ; enchantements : recomputeLoadout (applyEnchants).
  if (!retenu || regimeDesBlessures(cat).regime === 'ldb') return w;
  // `resolveQualities` (avec Groupe) énumère propre+FAMILLE avant filtrage — sinon une qualité retirée
  // portée par la FAMILLE (ex. Dévastatrice de Poudre noire) survivrait au retrait (elle est absente de la liste
  // propre de l'arme, `resolveQualities` la réinjecterait). `noFamilyQualities` bloque cette ré-injection
  // SANS effacer `subType`/`weaponGroup` — `combatValue` doit voir la MÊME Spé (Retenir ses coups ne
  // change pas la compétence maniée).
  const kept = resolveQualities(w, cat)
    .filter((r) => !r.caps?.withheldOnRestraint)
    .map((r) => r.instance);
  return { ...w, qualities: kept, noFamilyQualities: true };
}

/** Qui frappe qui, gelés au jet par `nomDe` ; `sort` quand le coup est un Sort. LDB 46 l.30 ; CRB 025 l.25 */
export interface CampsDuCoup { attaquant: PlayerText; cible: PlayerText; sort?: { id: string } }

/** Termes d'une touche que l'application ne change pas. MDG 68 l.41, l.49 ; AA 77 l.7 ; ADE II 29 l.183 ; LDB 46 l.30. */
export interface ToucheDuCoup extends CampsDuCoup {
  genre: 'touche';
  forme?: BodyShape;
  mitigation: MitigationDesBlessures;
  /** AA 77 l.7 */
  structure?: { be: number; mult: number; taille: SizeCategory; tailleAttaquant: SizeCategory };
  /** `siegeMultiplier` du coup quand il dépasse 1. ADE II 29 l.183 */
  siege?: number;
  coque?: 'petites-armes' | 'taille';
  /** Le Type de Dégâts dont l'Immunité de la cible annule le coup (`immuniteAuCoup`). LDB 85 l.174 ; CRB 115 l.142 */
  immunite?: string;
  /** La cible est l'attaquant : il se touche lui-même. LDB 14 l.34 */
  surSoi?: true;
}

/** L'issue d'un combat, lue au camp du groupe. LDB 13 l.19 ; CRB 033 l.19 */
export type IssueDuCamp = 'victoire' | 'defaite' | 'fuite';
/** L'issue de chaque camp d'une bataille, neutres exclus : celle du groupe, toujours. MyEdO/game#5210 */
export type IssuesDesCamps = Readonly<{ groupe: IssueDuCamp } & Partial<Record<CampDeLaRencontre, IssueDuCamp>>>;

/** Ce que le coup a fait. EERC 030 l.39 ; LDB 62 l.270 ; CRB 021 l.63 ; CRB 021 l.592 ; CRB 021 l.195 ; LDB 10 l.1008 */
export type IssueDuCoup =
  | ToucheDuCoup
  | (CampsDuCoup & { genre: 'manque' | 'echangeNeutre' | 'battement' | 'repousseAuBouclier' | 'desarmement' | 'coupBas' | 'renversement' | 'sansDefense' })
  | (CampsDuCoup & { genre: 'localisationAbsente'; lieu: HitLocation; forme?: BodyShape })
  | (CampsDuCoup & { genre: 'rateEtAvantage'; unite: UniteDElan; n: number })
  | (CampsDuCoup & { genre: 'repoussement'; metres: number; bloque: boolean })
  | { genre: 'horsDePortee'; attaquant: PlayerText };

/** Ce qui arrive avec le coup ; les noms sont ceux du coup, seul le Martyr nomme un tiers. LDB 14 l.104, l.114 ; LDB 43 l.107 */
export type IncidentDuCoup =
  | { genre: 'tirDansLeTas'; reussiteDueAuBonus: boolean }
  | { genre: 'tirDevieDansLaMelee' }
  | { genre: 'riposte' | 'reactionDeBouclier' | 'reveil' }
  | { genre: 'martyr'; pretre: PlayerText }
  | { genre: 'renvoi'; sur?: PlayerText };

/** Le jet pour toucher de l'attaque `res`, tel qu'une autre cible du même coup le subit. LDB 62 l.252 ; AA 49 l.17 */
export const jetPourToucherDe = (res: Pick<AttackResult, 'attackerRoll' | 'critical' | 'defautsIgnores'>): JetPourToucher =>
  ({ roll: res.attackerRoll, critical: !!res.critical, ...(res.defautsIgnores ? { defautsIgnores: res.defautsIgnores } : {}) });

/** Une touche sans attaque, à ses Dégâts `degats` sur `lieu`, au jet `jet` : son entrée de journal, ses Blessures à perdre.
 *  LDB 14 l.30, l.34 ; LDB 13 l.159 ; MDG 58 l.29 ; AA 79 l.38 */
export function coupSansJet(arme: Weapon, attaquant: Combatant, cible: Combatant, lieu: HitLocation, degats: number, jet: JetPourToucher, cat: Catalogue): { entree: EntreeDuCoup; blessures: number } {
  const blessures = woundsFromHit(arme, cible, lieu, degats, -paIgnoresParLaTouche(cible, lieu, arme, jet, cat), 1, attaquant, cat);
  const immunite = immuniteAuCoup(cible, arme, cat);
  const issue: ToucheDuCoup = { genre: 'touche', attaquant: nomDe(attaquant), cible: nomDe(cible), forme: cible.bodyShape, mitigation: mitigationDuCoup(arme, cible, lieu, attaquant, cat), ...(cible.id === attaquant.id ? { surSoi: true } : {}), ...(immunite ? { immunite } : {}) };
  return { entree: entreeDuCoup({ issue, ...(immunite ? { sansPrise: 'immunite' as const } : {}) }, { lieu, relance: false, critique: false, degats }), blessures };
}

/** L'entrée du coup porté à une cible sans défense. LDB 16 l.113 */
export const coupSansDefense = (attaquant: Combatant, cible: Combatant): EntreeDuCoup =>
  ({ sorte: 'coup', issue: { genre: 'sansDefense', attaquant: nomDe(attaquant), cible: nomDe(cible) } });

/** L'entrée de la touche d'un Projectile magique au jet d'incantation : sa Localisation, ses Dégâts, ses Blessures, la
 *  marque Critique de l'incantation. LDB 46 l.30 ; LDB 18 l.53 */
export function coupDuProjectile(m: { issue: ToucheDuCoup; location?: HitLocation; damage?: number; woundsLost?: number; isCritical?: boolean }): EntreeDuCoup {
  return entreeDuCoup(m, { ...(m.location ? { lieu: m.location } : {}), relance: false, critique: !!m.isCritical, degats: m.damage ?? 0, blessures: m.woundsLost ?? 0 });
}

/** L'entrée de journal d'un coup APPLIQUÉ : Localisation, Blessures et Blessures critiques infligées (`critiques`)
 *  telles que l'application les a écrites. LDB 18 l.53, l.55 ; LDB 63 l.32. */
export function coupApplique(res: AttackResult): EntreeDuCoup {
  return entreeDuCoup(res, {
    ...(res.location ? { lieu: res.location } : {}),
    relance: res.location !== undefined && localisationRelanceeDe(res) === res.location,
    critique: (res.critiques ?? 0) > 0,
    degats: res.damage ?? 0,
    blessures: res.woundsLost ?? 0,
  });
}

/** Les Dégâts que les objets portés de `c` ajoutent au coup de `w` : les PA de sa Localisation la mieux protégée, une fois
 *  par op (`weaponDamageMod.plusPA`). DPG 34 l.125 */
function degatsDesPAPortes(c: Combatant, w: Weapon, cat: Catalogue): number {
  const n = passifsDesObjetsPortes(c, cat).flatMap((p) => p.ops)
    .filter((op) => op.op === 'weaponDamageMod' && op.plusPA === w.type && (!op.chargeGated || !!c.chargedThisTurn)).length;
  return n && n * Math.max(...LOCALISATIONS_DE_COUP.map((l) => effectiveArmourAt(c, l, cat)));
}

/** Le jet `jet` de Corps à corps de `c` fait avec l'arme `w` et sa ligne `ligne` : raté, il compte comme réussi à 0 DR quand elle
 *  le veut (`compteLEchecReussi`). DPG 34 l.109 */
function sansEchecDeLArme<L extends RollBreakdown>(w: Weapon | undefined, c: Combatant, jet: TestResult, ligne: L, cat: Catalogue): [TestResult, L] {
  if (!w || ligne.success || !compteLEchecReussi(w, cat)) return [jet, ligne];
  const { drComptes: _dr, ...reste } = ligne;
  const reussi = reussiteForcee(jetDAttaque(c, w, 'melee', cat), jet.roll, cibleDe(jet), { impose: 0 }, jet.base, undefined, cat);
  return [reussi, { ...reste, ...cibleMesuree(reussi), success: reussi.success, sl: reussi.sl } as L];
}

/** Ce que la Taille ajoute aux Dégâts du coup de `attacker` sur `defender` à l'arme `weapon`, seul calcul de la touche
 *  (`applyHit`) et de l'IA (`expectedDamage`) ; `coup` : le Bonus de Force et la Taille du coup, et s'il est gratuit ou
 *  supplémentaire. Rien pour une Nuée, ni contre elle, ni contre une coque. LDB 85 l.253, l.360-361 ; CRB 115 l.218-226, l.308 ;
 *  MDG 68 l.51 */
export function partDeTailleDuCoup(attacker: Combatant, defender: Combatant, weapon: Weapon, coup: { sb: number; size: Combatant['size']; gratuite: boolean | undefined }, cat: Catalogue): PartDeTaille {
  if (attacker.swarm || defender.swarm || hullHitAdjust(coup.size, weapon, defender, cat)) return SANS_PART_DE_TAILLE;
  return partDeTaille(coup.size, defender.size, { bf: coup.sb, normal: weapon.type === 'melee' && !coup.gratuite }, cat);
}

/** Un passif de `defender`, ou d'une zone qui le couvre, fait-il un Coup critique du coup que lui porte `attacker` au jet `roll`
 *  (`critOnRoll.subi`) ? TT 11 l.200 */
const critiqueSubi = (attacker: Combatant, defender: Combatant, roll: number, cat: Catalogue): boolean =>
  [...passiveMods(defender, cat), ...(defender.passifsProjetes ?? [])].some(({ op }) => op.op === 'critOnRoll' && !!op.subi && roll % op.mod === op.equals
    && op.subi.some((g) => groupMatch(g, groupesDe(attacker, cat), cat)));

function applyHit(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atkBd: RollBreakdown | JetDePiece,
  dr: number,
  critical: boolean,
  derivation: DerivationDeTouche,
  forcedLoc?: HitLocation,
  dmgProxy?: AttackOptions['dmgProxy'],
  paDOpposition: PaExterne | undefined = undefined, // LDB 62 l.294 ; CRB 087 l.34
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
): AttackResult {
  const cat = catalogueDu(derivation);
  defender = avecSesAcquis(defender); // AA 85 l.30
  const auPalier = critiqueAuPalier(weapon, atkBd.sl); // AA 85 l.15
  weapon = armeAuPalier(weapon, atkBd.sl, cat);
  // LDB 18 l.30 ; AA 45 l.37, l.39.
  const effective = effectiveWeapon(weapon, undefined, cat);
  const withholding = withhold && peutRetenirSesCoups(effective, cat);
  const immunite = immuniteAuCoup(defender, effective, cat); // LDB 85 l.174 ; CRB 115 l.142
  const retenue = withholding ? regimeDesBlessures(cat).regime : undefined;
  weapon = profilDuCoup(weapon, withholding, cat);
  // Un OBJET INANIMÉ (structure/véhicule/affût) n'a PAS de Tableau de Localisation → aucune localisation
  // (l'affichage omet alors le membre, et le résolveur de Blessures l'ignore déjà : armure 0 partout).
  const loc = isInanimate(defender) ? undefined : (forcedLoc ?? localisationTouchee(reverseRoll(atkBd.roll), defender, cat));
  const tiree = localisationDeLaCoque(defender, atkBd.roll, derivation.cote, cat);
  const imposee = isVehicle(defender) ? entreeDe('trappings', weapon.munition, cat)?.sousLaFlottaison : undefined; // DPG 30 l.151
  const emplacement = imposee ? { id: imposee.id } : derivation.emplacement ?? (tiree && { id: tiree });
  // Coup Critique (LDB 13 l.183 ; LDB 62 l.246). Le compte des Blessures critiques, dépassement compris,
  // vit dans `critiquesDuCoup` (#1595 c.6220635824).
  const empale = atkBd.success && testDArmeOuDeCorpsACorps(atkBd) && qualityCritTriggered(weapon, atkBd.roll, cat);
  const isCritical = (critical || empale || auPalier || critiqueSubi(attacker, defender, atkBd.roll, cat) || !!weapon.critiqueChoisi) && !withholding && !weapon.sansCritique; // LDB 18 l.30 ; AA 45 l.37 ; DPG 21 l.203
  // Éthéré (LDB 85 l.134) : « ne peut être blessée que par les Attaques magiques » — une attaque
  // non magique (créature non Magique/Démoniaque, arme non magique) passe au travers : 0 Blessure.
  const dmgSize = dmgProxy?.size ?? attacker.size; // Taille servant aux règles de DÉGÂTS (Atouts conférés + ×N)
  // MDG 68 l.41, l.49, l.51, l.53-72.
  const hullAdj = hullHitAdjust(dmgSize, weapon, defender, cat);
  const hullBlocked = !!hullAdj && 'blocked' in hullAdj;
  // AA 77 l.7
  const beMult = structureEnduranceMult(weapon, defender, attacker.size, cat);
  const siege = siegeMultiplier(weapon, defender, cat);
  const mitigation = mitigationDuCoup(weapon, defender, loc, attacker, cat);
  const touche: ToucheDuCoup = {
    genre: 'touche', attaquant: nomDe(attacker), cible: nomDe(defender), forme: defender.bodyShape, mitigation,
    ...(beMult > 1 && mitigation.be === 'deduit' ? { structure: { be: bonus(effectiveChar(defender, 'endurance', cat)), mult: beMult, taille: effectiveSize(structureTaille(defender, cat)), tailleAttaquant: effectiveSize(attacker.size) } } : {}),
    ...(siege > 1 ? { siege } : {}),
    ...(hullBlocked ? { coque: hullAdj.blocked === 'petites-armes' ? 'petites-armes' as const : 'taille' as const } : {}),
    ...(immunite ? { immunite } : {}),
  };
  if (incomingDamageNullified(defender, sourceDuCoup(weapon, attacker, cat), cat)) {
    return jugerLaLocalisation(naitreLaTouche({
      attackerRoll: atkBd.roll, ...detailDuJet(atkBd), netSL: dr, location: loc, ...(emplacement ? { emplacement } : {}),
      damage: 0, woundsLost: 0, critical: isCritical, ...(withholding ? { retenu: true as const } : {}), sansPrise: 'ethere', advantageTo: 'attaquant', defenderDefeated: false,
      issue: touche,
    }, 'gardee'), attacker, defender, cat);
  }
  // Charge montée (LDB 14 l.181) : DÉGÂTS calculés avec la Force (Bonus) et la Taille de la MONTURE.
  let sb = dmgProxy?.sb ?? bonusDeForce(attacker, cat);
  // Tueur (LDB 10) : « utilisez le Bonus d'Endurance de votre adversaire comme votre Bonus de Force
  // s'il est plus élevé ; déterminez toujours ce point avant toute autre règle ».
  if (isSlayer(attacker, cat)) sb = Math.max(sb, bonus(effectiveChar(defender, 'endurance', cat)));
  const weaponDmg = effectiveWeaponDamage(weapon, { bf: sb, passif: bonusPassifDeForce(attacker, cat) }, cat); // Dégâts réduits par l'usure de l'arme (LDB 62 l.133)
  const units = atkBd.roll % 10; // dé des unités (LDB 62 l.242/264) ; « 00 » → 0
  // Dévastatrice (max(DR, unités)) / Percutante (+unités), annulés par Inoffensive ; Atouts conférés
  // par la Taille (attaquant plus grand, LDB 85 l.360) fusionnés via `extra` (qualityDamageStep).
  // Épuisante (LDB 62 l.317) : Percutante/Dévastatrice de l'arme inertes hors Charge (`charged`).
  const taille = retenue === 'aa' ? SANS_PART_DE_TAILLE : partDeTailleDuCoup(attacker, defender, weapon, { sb, size: dmgSize, gratuite: dmgProxy?.gratuite }, cat); // AA 45 l.39
  const { dmgDR, bonus: dmgBonus } = qualityDamageStep(weapon, { effDR: dr, units, charged: !!attacker.chargedThisTurn || !!weapon.enCharge, coup: { attaquant: attacker, cible: defender } }, retenue === 'crb' ? [] : [...taille.atouts], cat);
  let damage = weaponDmg + Math.max(0, dmgDR) + dmgBonus;
  damage += talentDamageBonus(attacker, weapon, circonstancesDe(attacker, defender, atkBd.soldeDAvantage, weapon), cat);
  damage += degatsDesPAPortes(attacker, weapon, cat);
  // LDB 85 l.361 ; ordre vis-à-vis de l'encaisse : séquence LDB 13 l.149-163 (étape 3 Dégâts, étape 4 encaisse).
  damage = damage * taille.multiplicateur + taille.ajout;
  // LDB 63 l.84, l.88 ; LDB 63 l.76 ; CRB 021 l.676 ; #1595 c.6225326419 R2.
  const tirDeFace = weapon.type === 'distance' && !!derivation.deFace; // ADE3 27 l.15
  const defautsIgnores = defautsIgnoresDe(attacker, weapon, cat);
  const ignoredAP = loc ? paIgnoresParLaTouche(defender, loc, weapon, { roll: atkBd.roll, critical: isCritical, defautsIgnores, tirDeFace }, cat) : 0;
  // Tir sûr (LDB 10) : ignore niveau PA de la cible au tir.
  const sureShot = weapon.type === 'distance' ? talentRangedAPIgnore(attacker, cat) : 0;
  const paExterne: PaExterne[] = [...(paDOpposition ? [paDOpposition] : []), ...(sureShot ? [{ montant: -sureShot }] : [])];
  // Coque bloquée (MDG 68) : petites armes (l.605) / case « – » du tableau des Tailles (l.614) →
  // AUCUNE Blessure ni Critique de navire ; sinon plancher 0 pour une coque (un coup faible ricoche).
  // LDB 62 l.76 ; AA 78 l.58 ; #4202.
  const sansDegats = 'aucun' in weapon.damage;
  const sansPrise: SansPrise | undefined = hullBlocked ? 'coque-bloquee'
    : immunite ? 'immunite'
    : sansDegats ? 'sans-degats'
    : isStructure(defender) && structureImmune(weapon, defender, cat) ? 'structure-immune' : undefined;
  // EDO 80 l.13-17
  const armeDeBris = weapon.unarmed ? undefined : weapon;
  if (isObjet(defender) && !sansDegats) damage = degatsDEnfoncement(attacker, armeDeBris, dr, 0, defender.wounds.current);
  // MDG 56 l.39
  const lieuDesPA = isVehicle(defender) ? 'corps' : loc;
  const woundsLost = hullBlocked || immunite || sansDegats ? 0
    : isObjet(defender) ? degatsDEnfoncement(attacker, armeDeBris, dr, bonus(effectiveChar(defender, 'endurance', cat)), defender.wounds.current)
    // MDG 68 l.49, l.53-72 ; LDB 13 l.159-163.
    : woundsFromHit(weapon, defender, lieuDesPA, damage - (hullAdj && 'extraTB' in hullAdj ? hullAdj.extraTB : 0), paExterneA(paExterne, lieuDesPA) - ignoredAP, hullAdj ? 0 : 1, attacker, cat, paMagiqueExterneA(paExterne, loc), dr);
  const newWounds = defender.wounds.current - woundsLost;
  const defeated = newWounds <= 0;
  // LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; #1595 c.6226467544.
  const coupCritique = causeDuCoupCritique({ critical: isCritical, attackerRoll: atkBd.roll, sansPrise, ...(auPalier ? { critiqueAuPalier: true } : {}) });
  const relance = relanceLaLocalisation(defender, { coupCritique, prise: !sansPrise, current: defender.wounds.current }, undefined, cat);
  return jugerLaLocalisation(naitreLaTouche({
    attackerRoll: atkBd.roll,
    ...detailDuJet(atkBd),
    netSL: dr,
    location: loc,
    ...(emplacement ? { emplacement } : {}),
    damage: sansDegats ? 0 : damage,
    woundsLost,
    ...(paExterne.length ? { paExterne } : {}),
    ...(tirDeFace ? { tirDeFace } : {}),
    ...(defautsIgnores.length ? { defautsIgnores } : {}),
    critical: isCritical,
    ...(auPalier && isCritical ? { critiqueAuPalier: true as const } : {}),
    ...(withholding ? { retenu: true as const } : {}),
    ...(dmgProxy ? { dmgProxy } : {}),
    ...(sansPrise ? { sansPrise } : {}),
    advantageTo: 'attaquant',
    defenderDefeated: defeated,
    issue: touche,
  }, relance ? derivation.fige ?? (weapon.critiqueChoisi && loc ? loc : 'aTirer') : 'gardee'), attacker, defender, cat);
}

/** Blessures non critiques à la Localisation relancée (`CompteDesCritiques.relance`) ; queue d'`applyHit`.
 *  LDB 18 l.53, l.55 ; LDB 62 l.133 ; LDB 63 l.84, l.88. */
export function woundsAtCritLocation(
  res: AttackResult, weapon: Weapon, attaquant: Combatant | undefined, defender: Combatant, location: HitLocation, cat: Catalogue = catalogueDuProcessus(),
): number {
  // AA 77 l.13
  if (isStructure(defender)) throw new Error(`woundsAtCritLocation : ${defender.label} est une Structure — AA 77 l.13.`);
  return res.degatsTransferes || (!res.damage && !res.woundsLost) ? 0 // LDB 62 l.270
    : blessuresALaLocalisation({ ...res, critical: true }, weapon, attaquant, defender, location, cat);
}

/** Les Blessures des Dégâts `res.damage` du coup sur `defender`, à `location`. LDB 62 l.133 ; LDB 63 l.84, l.88 */
function blessuresALaLocalisation(
  res: AttackResult, weapon: Weapon, attaquant: Combatant | undefined, defender: Combatant, location: HitLocation, cat: Catalogue,
): number {
  const profil = profilDuCoup(armeAuPalier(weapon, res.attackerDetail?.sl ?? 0, cat), !!res.retenu, cat);
  const ignoredAP = paIgnoresParLaTouche(defender, location, profil, { ...jetPourToucherDe(res), tirDeFace: res.tirDeFace }, cat);
  return woundsFromHit(profil, defender, location, res.damage ?? 0, paExterneA(res.paExterne, location) - ignoredAP, 1, attaquant, cat, paMagiqueExterneA(res.paExterne, location), res.netSL);
}

/** Le coup `res`, ses Dégâts réduits de `retires` par le Test de `defender` ; à 0, il ne blesse pas. VDM 69 l.50 */
export function amortirLeCoup(res: AttackResult, retires: number, weapon: Weapon, attaquant: Combatant, defender: Combatant, cat: Catalogue): AttackResult {
  const amorti: AttackResult = { ...res, amortiParTest: true, damage: Math.max(0, (res.damage ?? 0) - Math.max(0, retires)) };
  return amorti.damage ? { ...amorti, woundsLost: blessuresALaLocalisation(amorti, weapon, attaquant, defender, res.location ?? 'corps', cat) }
    : { ...amorti, woundsLost: 0, sansPrise: 'sans-degats' };
}

/** Deux combattants au cœur 4e : Initiative décroissante, puis Agilité décroissante ; `0` pour une égalité exacte. LDB 13 l.31 */
export const comparerEn4e = (a: Combatant, b: Combatant, cat: Catalogue): number =>
  (b.initiative ?? caracDeProfil(b, 'initiative', cat)) - (a.initiative ?? caracDeProfil(a, 'initiative', cat)) || caracDeProfil(b, 'agilite', cat) - caracDeProfil(a, 'agilite', cat);

/** Type d'OUVERTURE d'un combat, dérivé du RÉSULTAT de surprise déjà résolu (État Surpris posé par
 *  applySurprise au démarrage) — PAS de l'intention `enc.surprise` (un guetteur peut résister).
 *  'ambush' = un héros est surpris (on nous tombe dessus) ; 'assault' = un ennemi est surpris (on les
 *  prend par surprise) ; 'combat' = personne. L'embuscade prime (alarme dominante). */
export function combatOpening(combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): 'ambush' | 'assault' | 'combat' {
  if (combatants.some((c) => campOf(c) === 'groupe' && hasCondition(c, COND.surpris, cat))) return 'ambush';
  if (combatants.some((c) => adverseAuGroupe(campOf(c)) && hasCondition(c, COND.surpris, cat))) return 'assault';
  return 'combat';
}

/**
 * Re-dérive une attaque NON opposée (tir OU mêlée passive) à partir d'un jet d'attaque DÉJÀ figé
 * — pour la Chance « +1 DR » (LDB 17 l.24) : le DR voulu est porté par `atk.sl`, on NE relance PAS
 * le d100 (le succès reste celui du jet propre) et on recalcule uniquement les Dégâts.
 */
export function rederivePassiveAttack<K extends 'melee' | 'distance'>(
  attacker: Combatant,
  defender: Combatant,
  weapon: Weapon,
  atk: TestResult,
  kind: K,
  derivation: [K] extends ['melee'] ? DerivationDeTouche : DerivationDeTir,
  location?: HitLocation,
  withhold = false, // LDB 18 l.30 ; AA 45 l.37
  compo?: AttackComposition, // Difficulté FIGÉE par la résolution d'origine (#1153 L4)
  dmgProxy?: AttackOptions['dmgProxy'], // LDB 14 l.181
): AttackResult {
  const cat = catalogueDu(derivation);
  // La composition FIGÉE par la résolution d'origine est TRANSPORTÉE : re-composer ici depuis un
  // contexte appauvri (ni distance, ni env, ni flanc/dos) annoncerait une autre Difficulté et
  // laisserait l'écart en chip « autres » — dépenser sa Chance ne change pas la Difficulté du jet.
  const atkBd = bd(attackTestLabel(attacker, weapon, kind, cat), combatValue(attacker, kind, weapon, cat), atk, compo ?? compoDeRepli(attackModifiers(attacker, defender, weapon, { kind, location, emplacement: derivation.emplacement, solde: atk.soldeDAvantage }, cat), 'rederivePassiveAttack', cat), cat);
  return passiveOutcome(attacker, defender, weapon, atk, atkBd, kind, derivation, location, dmgProxy, withhold);
}

/** Issue de l'attaque figée `atk`, de portée `portee`, contre `defender` qui renonce à s'y opposer : il compte sans
 *  défense, au résultat choisi de corps à corps ou à bout portant (`cible-sans-defense`) ; au-delà, le jet figé vaut sans
 *  opposition. CRB 036 l.183-187 */
export function attaqueSansOpposition(
  attacker: Combatant, defender: Combatant, weapon: Weapon, atk: TestResult, portee: PorteeDuCoup, derivation: DerivationDeTir,
  location?: HitLocation, withhold = false, compo?: AttackComposition, dmgProxy?: AttackOptions['dmgProxy'],
): AttackResult {
  const cat = catalogueDu(derivation);
  const kind = weapon.type === 'distance' ? 'distance' : 'melee';
  const cible = cibleDe(atk);
  const test: JetDeTest = jetDAttaque(attacker, weapon, kind, cat);
  const jet = dePres(portee) && auResultatChoisi(cat)
    ? { ...evaluerLeDeChoisi(test, resultatChoisi(test, cible, defender, localisationDuCoup(attacker, weapon, location), cat), cible, atk.base, undefined, cat), ...(atk.soldeDAvantage ? { soldeDAvantage: atk.soldeDAvantage } : {}) } : atk;
  const res = rederivePassiveAttack(attacker, defender, weapon, jet, kind, derivation, location, withhold, compo, dmgProxy);
  return res.hit && tueDOffice(defender, portee, cat, true) ? { ...res, autoKill: true } : res;
}
