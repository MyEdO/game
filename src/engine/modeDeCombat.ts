/** L’arme et le mode d’une attaque ou d’une défense. */
import { CHAR_LABELS } from './difficultes';
import { type UniteDElan } from './elan';
import type { PlayerText } from '../i18n/playerText';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { acquisSuspendus } from './suspension';
import { TestResult, type JetPose } from './tests';
import { type VerdictReason, type VainqueurOppose } from './testOppose';
import { effectiveChar } from './characteristics';
import { competencesTenues } from './competencesTenues';
import { effectiveSkillCharKey, skillBaseValue, sujetEmploye, type TestDesigne } from './skills';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ConsequenceDeManiement } from '../data/schemas/trappings.types';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { coteDeCoqueSchema } from '../data/schemas/grammaire/localisation';
import type { z } from 'zod';
import {
  Combatant,
  HitLocation,
  type ItemInstance,
  Weapon,
  BodyShape,
  estLigneDeDR,
  montantDe,
  type CharKey,
  type Difficulty,
  type LigneDeDR,
  type LigneDeModificateur,
  type ModLine,
} from './types';
import { isMovementSkill, conditionGating, activeCharTestModParts, type EtatTestCtx } from './porteeDUnTest';
import { armeSousLaConsequence } from './weaponDamage';
import {
  couvertSansSpecialisation,
  maniementRetenu,
  opposeSansMainSecondaire,
  sansAugmentationDuGroupe,
  speDuGroupe,
  type ManiementRetenu,
} from './weaponGroup';
import { profilDuPorteur } from './statblock';
import { perteDeLaMainPrincipale } from './bras';
import { passiveTestModParts, montantDuTestMod, passivePartLine, skillModParts } from './trauma';
import { type SizeCategory } from './size';
import type { MitigationDesBlessures } from './faits';
import { mainsNuesDe } from './items/armesDuPorteur';
import { type PassiveMod } from './ops/passifs';
import { estUnObjetMagique, type ObjetQuiProtege, parryDRAdjust } from './qualities/dispatch';
import { ligneDeRegle } from './reglesChiffrees';
import { offHandPenalty } from './combatFeatures/dispatch';
import { objetSourceDeLArme } from './weaponLoad';
import { garanti } from '../lib/garanti';
import { combineMods, defenseModifiers, defenseTestChar, sujetDEsquive } from './modificateursDAttaque';
import { isUnarmed } from './items/arme';
import { maxBy } from './pick';
import { sommeDesModificateursDR } from './lignesDeModificateur';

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
  const gid = groupeDeLArme(weapon, ctx.cat); // id de Groupe d'arme (`WeaponGroupData.id`). AA 78 l.42-57 ; AA 79 l.5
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
export function combatSkillPick(c: Combatant, kind: 'melee' | 'distance', weapon: Weapon | undefined, ctx: ContexteDuTest): { charKey: CharKey; skill?: RefDesignee; advances: number; consequence?: ConsequenceDeManiement; sansAugmentation?: true } {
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

/** Ce contre quoi une défense se joue : l'arme dont le défenseur pare, celle qui le frappe, et les lignes de contexte du
 *  mode, et qui le frappe. LDB 13 l.161-167 ; LDB 14 l.79, l.82, l.182 ; LDB 62 l.296-300 ; VDM 67 l.19 */
export interface ContexteDeDefense { parryWeapon?: Weapon; vsWeapon?: Weapon; defenseEnv?: LignesDeDefense; attaquant?: Combatant }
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
export const EN_OPPOSITION = { enOpposition: true } as const;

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
    return defenseValue(c, 'parade', w, undefined, cat) + combineMods(mods, cat) + 10 * sommeDesModificateursDR([...modsDR, ...parryDRAdjust(w, undefined, cat)]);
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
  return skillBaseValue(c, sujetDEsquive(c, cat), cat);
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
  const competence = mode === 'esquive' ? sujetDEsquive(c, cat).skill : sub?.competence;
  if (!competence) return [];
  const carac = mode === 'esquive' ? defenseTestChar(c, mode, cat) : competence.id === undefined ? competence.characteristic : effectiveSkillCharKey(c, sujetEmploye(c, { skill: competence }, cat), undefined, cat);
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

/** La Compétence du Test d'Esquive. LDB 13 l.161-167 */
export const ESQUIVE = { id: 'esquive' } as const;

/** Test d'une défense Parade ou Esquive, la même arme que `defenseBaseValue`. LDB 13 l.161-167 */
export function testDeDefenseArmee(c: Combatant, mode: ModeDeDefenseArmee, weapon: Weapon | undefined, cat: Catalogue): TestDesigne {
  return mode === 'parade' ? attackTestOf(c, weapon ?? defaultParryWeapon(c, cat), 'melee', { ...EN_OPPOSITION, cat }) : { skill: sujetDEsquive(c, cat).skill };
}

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
export const detailDuJet = (jet: RollBreakdown | JetDePiece): Pick<AttackResult, 'attackerDetail' | 'jetDePiece'> =>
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
 *  LDB 85 l.134 ; LDB 85 l.174, CRB 115 l.142 ; LDB 14 l.157 ; LDB 62 l.76, AA 78 l.56, #4202 ; CRB 025 l.25, #6166 ; VDM 69 l.50. */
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
export const paDOppositionDe = ({ arme, pa, localisations }: ObjetQuiProtege, cat: Catalogue): PaExterne =>
  ({ montant: pa, ...(localisations ? { localisations } : {}), ...(estUnObjetMagique(arme, cat) ? { magique: true as const } : {}) });

/** La somme des termes de `termes` qui couvrent `loc`. */
export const paExterneA = (termes: readonly PaExterne[] | undefined, loc: HitLocation | undefined): number =>
  (termes ?? []).reduce((n, t) => (!t.localisations || (loc !== undefined && t.localisations.includes(loc)) ? n + t.montant : n), 0);

/** La part magique de cette somme. ADE II 21 l.383 */
export const paMagiqueExterneA = (termes: readonly PaExterne[] | undefined, loc: HitLocation | undefined): number =>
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
  /** Le Coup Critique vient d'un palier de la manœuvre du coup (`critiqueAuPalier`) ou de sa munition (`critiqueDeCoque`). AA 85 l.15 ; MSRC 39 l.177 */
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
  /** Frappe Mortelle (LDB 14 l.9 / LDB 85 l.362) : touche de mêlée réussie d'un attaquant plus grand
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
/** Le résultat d'un coup, qu'il touche ou manque. */
// eslint-disable-next-line murs/marques -- #2763 : la réunion de la touche et du manque, pas un second nom de la marque : `as CoupQuiTouche` reste refusé.
export type AttackResult = CoupQuiTouche | (CoupPorte & { hit: false });

/** Fait naître une touche, sa nouvelle Localisation tranchée : `relance`, ou celle de la touche (`gardee`). LDB 18 l.53, l.55 ; AA 45 l.5, l.11 */
export const naitreLaTouche = (coup: Omit<CoupPorte, 'critLocation'>, relance: NouvelleLocalisation | 'gardee'): CoupQuiTouche =>
  // eslint-disable-next-line murs/marques -- #2763 : l'unique cast de la marque, `naitreLaTouche` est son seul constructeur.
  ({ ...coup, ...(relance === 'gardee' ? {} : { critLocation: relance }), hit: true }) as CoupQuiTouche;

/** Les conséquences qu'un mode de touche laisse à l'après-coup du coup qui l'a consommé. CRB 021 l.191, l.195, l.592 */
export type SuiteDuMode = 'repousseAuBouclier' | 'repoussePerturbante' | 'desarmement' | 'battement' | 'coupBas';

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
export function penaliteDeParadeSecondaire(defender: Combatant, cat: Catalogue): LigneDeModificateur | null {
  return penaliteDeMainSecondaire(defender, cat, 'parade');
}

/** Les choix et circonstances sous lesquels une attaque se résout. */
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
   *  `bouclierQuiCompte`). ZI 44 l.53 */
  bouclierDuBinome?: Weapon;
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
  /** L'Amélioration qui fragilise l'emplacement touché, et le facteur des Dégâts (`fragiliteDuLieu`). MSRC 39 l.137 */
  fragile?: { amelioration: string; facteur: number };
  coque?: 'petites-armes' | 'taille';
  /** Le Type de Dégâts dont l'Immunité de la cible annule le coup (`immuniteAuCoup`). LDB 85 l.174 ; CRB 115 l.142 */
  immunite?: string;
  /** La cible est l'attaquant : il se touche lui-même. LDB 14 l.34 */
  surSoi?: true;
}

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
