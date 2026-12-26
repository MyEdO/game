/**
 * Évaluateur de SORT générique de l'IA — PUR et déterministe (module FEUILLE : importe seulement
 * `engine/*`, `./spawn` (spawnEnemy), `../combat/flowEval` (combatConditionCtx) et la donnée ; JAMAIS `ai.ts`,
 * `combatFlow` ou le store → pas de cycle).
 *
 * Principe (cf. plan « les casters jouent tout leur arsenal ») : la valeur d'un sort n'est PAS lue
 * dans une catégorie — c'est la Σ de la valeur de ses `GameOp` appliqués à l'endroit visé, × fiabilité
 * d'incantation (`landProb`, fourni par l'appelant) × opposition (Sorts de Contact/résistés,
 * LDB 46 l.103-105). L'échelle est « Blessures-équivalent pour mon camp » (l'unité déjà employée par `ai.ts`).
 *
 * ZÉRO `battleRng()`/`rollTest`/entropie : le planning doit rester déterministe (coop/tests
 * reproductibles). Les magnitudes de dés sont des MOYENNES (`formulaExpectation`), jamais tirées.
 */
import { recoitLaCorruption } from '../../engine/corruption';
import { blessuresDExposition } from '../../engine/passifsDePrivation';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import {
  Combatant,
  Weapon,
  sommeDesModificateursDR,
  type EffectSource,
  type LigneDeSource,
  type Difficulty,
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
  weaponSkillId,
  woundsFromHit,
  type AttackModOpts,
  partDeTailleDuCoup,
} from '../../engine/combat';
import { talentDamageBonus } from '../../engine/combatFeatures/dispatch';
import { armeSousLaConsequence, effectiveWeaponDamage, supplementDeLaFrappe } from '../../engine/weaponDamage';
import { degatsDuProjectile, missileDamage, sortDesVoisins, sortDuProjectile, toucheParLIncantation } from '../../engine/magic';
import { garanti } from '../../lib/garanti';
import { maxBy } from '../../engine/pick';
import { overcastSourceOf } from '../../engine/overcast';
import { modulationDeLaFiche } from '../../engine/apportsDeLaFiche';
import {
  formulaExpectation,
  opSansObjet,
  type Formula,
  type GameOp,
  type OpsCtx,
  demandesDeDes,
  applyOps,
} from '../../engine/ops';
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
  avecSource,
  probabiliteDeReussite,
  cibleDuJetDeCombat,
  type Cible,
  type ModulationDuJet,
  cibleDuTest,
  bumpSL,
  evaluateTest,
} from '../../engine/tests';
import { issueDeMarge } from '../../engine/issueDeTest';
import { getTestPolicy } from '../../engine/testPolicy';
import { groupMatch, groupesDe } from '../../engine/groups';
import { testDuContact } from '../../engine/sortDeContact';
import {
  EMPTY_FLOW,
  evalCondition,
  reecrireFlow,
  spellOps,
  type Flow,
  type NoeudDeRepartition,
  spellEffectOps,
  issuesDuFlow,
  optionDOffice,
  repartitionHorsDuLancer,
  passagesDuFlow,
  walkFlow,
  type BrancheOuverte,
  type FlowTest,
  type NoeudABranches,
  spellOpsVisees,
  type ConditionCtx,
} from '../../engine/flowCore';
import { dieuDuLancement } from '../../engine/grimoire';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import { GENERIC_DUMMY, opIsBeneficial, opIsDamage, opIsHostileControl, spellIsOffensive } from '../../engine/polariteDesOps';
import {
  combatConditionCtx,
  optionsAdmises,
  reponseDeLaCible,
  projectileFrappe,
} from '../combat/flowEval';
import type { faitsDuLieu } from '../faitsDuLieu';
import {
  detruireLObjetVise,
  objetViseDOffice,
  type ObjetVise,
  gabaritDObjet,
  profilDArmeDuGabarit,
} from '../../engine/items';
import { detruitSonObjet, objetsDuSort } from '../../engine/objetsDuSort';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { chanceInterdite, effectiveSkillCharKey, rawCombatTestBase, testValue } from '../../engine/skills';
import { valeurDeLaReserve } from '../../engine/talentEffects';
import { psychResolution } from '../../engine/psychology';
import { elanDe, poserLElan } from '../../engine/elan';
import { determinationDe } from '../../engine/talentEffects';
import { deSaReserve, type CoutDuChoix } from '../../data/schemas/grammaire/mecanique';
import { prixSurLElan } from '../../engine/creatureAttacks';
import { adversairesEngages } from '../combat/surnombre';
import { adversairesADesigner } from './combatGeometry';
import { SANS_VOILE } from './lineOfSight';
import type { Scene } from './scene';
import { vehiculeDeBord } from './shipPostes';
import {
  etatExige,
  tenuSansDefense,
  combatTestPenalty,
  drDesEffets,
  drPassifs,
  isOutOfAction,
} from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { RefIrresoluble, spawnEnemy } from './spawn';
import { sourceSansDe } from '../rollSeam';

type SpellData = EntreeDuDataset<'spells'>;
type FlowDeSort = Flow<unknown>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
const AVG_DR = 1;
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
 *  monture donne au porteur (`sourcesDeMonture`). */
export type OptionsDeLaFrappe = AttackModOpts & { gratuite?: true; monture?: readonly LigneDeSource[] };

/** La cible du Test d'attaque attendu, sources d'Avantage comprises, et ce que la fiche de l'attaquant y apporte
 *  (`modulationDeLaFiche`, `null` si elle l'impose raté) ; `null` sur une valeur indéfinie. */
function attaqueAttendue(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue): { cible: Cible; modulation: ModulationDuJet | null } | null {
  const val = combatValue(attacker, opts.kind, weapon, cat);
  const m = attackModifiers(attacker, target, weapon, opts, cat);
  const targetVal = finite(val + combineMods(m.mods, cat), NaN);
  if (!Number.isFinite(targetVal)) return null;
  const cible = m.sources.reduce(avecSource, cibleDuJetDeCombat(targetVal, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR)));
  return { cible, modulation: modulationDeLaFiche(attacker, { teste: attackTestOf(attacker, weapon, opts.kind, { cat }) }, cible, cat, { monture: opts.monture }) };
}

const chancesDeToucher = ({ cible, modulation }: { cible: Cible; modulation: ModulationDuJet | null }, cat: Catalogue): number =>
  (modulation ? probabiliteDeReussite(cible, getTestPolicy(cat), cat, modulation) : 0);

/**
 * Probabilité de TOUCHER (0..1) d'une attaque, dérivée de la valeur cible RAW (base + modificateurs
 * plafonnés par `combineMods`, comme la résolution) : la réussite du Test à cette cible (`probabiliteDeReussite`), ce que
 * la fiche de l'attaquant y apporte compris (`modulationDeLaFiche`), 0 si elle l'impose raté.
 * PUR, sans dé.
 */
export function hitProbability(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  return attaque ? chancesDeToucher(attaque, cat) : NaN;
}

/**
 * Espérance de Blessures d'une attaque d'arme `attacker → target` (PUR, sans dé) : probabilité de
 * toucher × Blessures d'un coup MOYEN, au DR moyen ajusté de la psychologie de l'attaquant envers la cible
 * (`psychDRAdjust`, comme le DR du Test d'attaque). Les Blessures réelles passent par `woundsFromHit` (BE + PA à
 * la localisation « corps », qualités d'arme) — MÊME résolveur que le combat, Dégâts en plus des Talents compris.
 * La part de Taille est celle de la touche (`partDeTailleDuCoup`), `gratuite` à l'attaque gratuite ou supplémentaire.
 * LDB 21 l.27, l.41 ; LDB 85 l.361 ; CRB 021 l.9, l.71, l.632, l.676 ; CRB 115 l.218-226
 */
export function expectedDamage(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  if (!attaque) return NaN;
  return chancesDeToucher(attaque, cat) * blessuresDUneTouche(attacker, target, weapon, attaque.modulation?.solde ?? 0, cat, opts.gratuite);
}

/** Les Blessures d'un coup MOYEN qui touche, son jet au solde d'Avantage `solde`, à la part de Taille d'une attaque
 *  `gratuite` ou non ; NaN sans Dégâts lisibles. */
function blessuresDUneTouche(attacker: Combatant, target: Combatant, weapon: Weapon, solde: number, cat: Catalogue, gratuite?: true): number {
  const { bf, passif } = forceDuPorteur(attacker, cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + AVG_DR + psychDRAdjust(attacker, target, cat)
    + talentDamageBonus(attacker, weapon, circonstancesDe(attacker, target, solde, weapon), cat), NaN);
  if (!Number.isFinite(totalDamage)) return NaN;
  const taille = partDeTailleDuCoup(attacker, target, weapon, { sb: Number.isFinite(bf) ? bf : 0, size: attacker.size, gratuite }, cat);
  return safeWounds(weapon, target, totalDamage * taille.multiplicateur + taille.ajout, attacker, cat);
}

export function safeWounds(weapon: Weapon, target: Combatant, totalDamage: number, attaquant: Combatant | undefined, cat: Catalogue): number {
  return finite(woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, attaquant, cat, 0, AVG_DR), 0);
}

// Dangerosité d'un ÉTAT infligé (« Blessures espérées ») : lue en DONNÉE sur `etats.json` (`aiThreat`,
// clé = l'`id` de l'op:'condition'). État connu sans aiThreat → 1 (contrôle mineur) ; id hors registre : `etatExige` lève.

/**
 * Une cible est NEUTRALISÉE (au sol/inconsciente/0 PB encore là) : aucun intérêt tactique à s'acharner
 * tant qu'une menace DEBOUT existe, sauf contre qui un effet tient sans défense pour un temps (op `sansDefense`). Lue en
 * DONNÉE (États + Blessures). CRB 036 l.183
 */
export function isNeutralized(h: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const cond = h.conditions ?? [];
  return (cond.some((c) => c.id === 'a-terre' || c.id === 'inconscient') && !tenuSansDefense(h, cat)) || h.wounds.current <= 0;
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
  scene?: Scene | null }
type Lieu = ReturnType<typeof faitsDuLieu>;
/** Les DR que lisent les échelles sous `ctx`. */
export const drsAttendus = ({ drDOption = MED_DR, catalogue }: Pick<OpEvalCtx, 'drDOption' | 'catalogue'>): DrsDesOps => ({ ...drsMedians(catalogueDu({ catalogue })), drDOption });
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

/** PA « corps » statiques de la cible (≥0) — calque la mitigation de l'op `wounds` (ops.ts). */
const bodyPA = (target: Combatant, cat: Catalogue): number => Math.max(0, armourPhysiqueAt(target, 'corps', cat));
/** PA du corps qui restent à la cible sous un coup qui en ignore `bypass`. */
const mitigationDuCorps = (target: Combatant, bypass: ArmourBypass | undefined, cat: Catalogue): number =>
  Math.max(0, bodyPA(target, cat) - bypassedAP(target, 'corps', bypass, bodyPA(target, cat), cat));
/** Blessures réellement RÉCUPÉRABLES par un soin (PB manquants, ≥0). */
const missingWounds = (c: Combatant): number => Math.max(0, c.wounds.max - c.wounds.current);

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
  let dmg = degatsMoyensDuSort(caster, spell, md.damage, cat) + slBonus(drs, spell.damagePerSL);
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
 *  manœuvre qui joue l'op (`{indiceOf}`). */
function damageOpOutput(op: GameOp, caster: Combatant, target: Combatant | null, cat: Catalogue, drs: DrsDuCtx, indice: number | undefined = undefined, sort: SpellData | undefined = undefined): number {
  if (op.op === 'wounds') {
    if (target && op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    let dmg = finite(formulaExpectation(op.amount, caster, cat, target ?? GENERIC_DUMMY(cat), indice), 0) + slBonus(drs, op.perSL);
    // LDB 46 l.101
    if (op.projectile) return sort ? frappeDuProjectile(caster, target, sortDuProjectile(sort, op, dmg), cat, drs) : 0;
    // `wounds` d'`applyOps` (`engine/ops.ts`) IGNORE BE+PA par DÉFAUT — on ne déduit que si explicitement `false`.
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

/** Le sort de `caster`, chaque corps répété de ses effets joué autant de fois que l'attendent les DR `drs`. #6231 */
function sortDeplie(caster: Combatant, spell: SpellData, cat: Catalogue, drs: DrsDuCtx): SpellData {
  if (!spell.effects || walkFlow(spell.effects, (n) => (n.kind === 'repeter' ? 'stop' : undefined))) return spell;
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
  return riders.flatMap(({ flow }: { flow: FlowDeSort }) => spellOpsVisees(reecrireFlow(flow, brancheOuverte(cc, cat)), 'target')).reduce((n, op) => n + opValue(op, caster, cible, ctx), 0);
}

/**
 * Sortie de DÉGÂTS BRUTE d'un sort (sans escompte de réussite) sur `target` : composante Projectile
 * (flag) + Σ des ops de dégâts à la cible. Réutilisé par `spellActionValue` (ZdE) et la sentinelle
 * « sort invisible ». `target` null = pas de mitigation (estimation prudente).
 */
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
  let total = missileComponent(caster, target, spell, cat, drs);
  const { effects } = sortDeplie(caster, spell, cat, drs);
  let projectile = 0; // une seule branche du Flow émet
  for (const op of target ? opsSurLaCible(caster, target, effects, cat) : spellOps(effects, 'target')) {
    const sortie = damageOpOutput(op, caster, target, cat, drs, undefined, spell);
    if (op.op === 'wounds' && op.projectile) projectile = Math.max(projectile, sortie);
    else total += sortie;
  }
  return total + projectile;
}

/**
 * MAL total qu'un sort inflige à UNE cible (Blessures-équivalent) : dégâts (`expectedSpellOutput`) PLUS la
 * menace des ÉTATS/contrôle hostiles posés sur la cible (op `condition`, `charMod<0`, `castPenalty`…). Sert
 * la PÉNALITÉ DE TIR AMI d'une ZdE (alliés couverts), SYMÉTRIQUE au mal fait aux ennemis — l'ancien calcul ne
 * comptait QUE les dégâts, donc une ZdE de CONTRÔLE/débuff n'avait aucune pénalité d'ami (l'IA KO ses alliés).
 * HORS `on:caster` (effets du lanceur, pas un mal à la cible) et hors escompte de réussite (l'appelant ×landProb).
 */
export function spellTargetHarm(caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), drDOption: number = MED_DR, lieu?: Lieu): number {
  return attenduDuLanceur(spell, caster, target, cat, (sort) => {
    const { effects } = sortDecide(caster, sortDeplie(caster, sort, cat, drsAttendus({ drDOption, catalogue: cat })), [target], { refEnemy: null, horizon: 1, catalogue: cat, drDOption });
    return missileComponent(caster, target, sort, cat, drsAttendus({ drDOption, catalogue: cat })) + harmOfOps(caster, target, opsSurLaCible(caster, target, effects, cat, lieu), cat, undefined, drDOption);
  });
}

/** Ce que `mesure` rend du Sort `spell` à chaque issue des Tests que son lanceur y jette, à sa chance (`chanceDuTest`). HEPG 36 l.29 */
function attenduDuLanceur(spell: SpellData, caster: Combatant, cible: Combatant, cat: Catalogue, mesure: (spell: SpellData) => number): number {
  const { effects } = spell;
  let test: FlowTest | undefined;
  if (effects) walkFlow(effects, (n) => { if (n.kind !== 'test' || n.test.jeteur !== 'auteur') return undefined; test = n.test; return 'stop'; });
  if (!effects || !test) return mesure(spell);
  const jete = test;
  const { joue, difficulty } = resoudreFlowTest(jete, { cc: combatConditionCtx(cible, { caster, catalogue: cat }), sujet: caster, catalogue: cat });
  const issue = (reussi: boolean | undefined): number => attenduDuLanceur({ ...spell, effects: reecrireFlow(effects, (n) => (n.kind !== 'test' || n.test !== jete ? n : reussi === undefined ? EMPTY_FLOW : reussi ? n.reussite : n.echec)) }, caster, cible, cat, mesure);
  if (!joue) return issue(undefined);
  const chance = chanceDuTest(jete, caster, cible, difficulty, cat);
  return chance * issue(true) + (1 - chance) * issue(false);
}

/** Ce que l'IA compte, en Blessures-équivalent, d'une Corruption à qui la reçoit (`recoitLaCorruption`). */
const MENACE_DE_LA_CORRUPTION = 2.5;

/** MAL des ops `ops` de `caster` sur UNE cible (Blessures-équivalent) : leurs Dégâts et la menace de leur contrôle hostile ;
 *  `indice` : celui de la manœuvre qui les joue (`{indiceOf}`). Lu par `spellTargetHarm` et par l'estimation d'une touche
 *  de manœuvre. */
export function harmOfOps(caster: Combatant, target: Combatant, ops: readonly GameOp[], cat: Catalogue, indice: number | undefined = undefined, drDOption: number = MED_DR): number {
  let harm = 0;
  for (const op of ops) {
    if (opIsDamage(op)) harm += damageOpOutput(op, caster, target, cat, drsAttendus({ drDOption, catalogue: cat }), indice);
    else if (opIsHostileControl(op, cat)) harm += opValue(op, caster, target, { refEnemy: null, horizon: 1, catalogue: cat, drDOption });
    else if (op.op === 'corruptionExposure' && op.easeSteps === undefined && recoitLaCorruption(target, cat)) harm += MENACE_DE_LA_CORRUPTION;
  }
  return harm;
}

/** Mal de la touche de la manœuvre `def` sur `target`, à l'Indice `indice`. Lu par la valeur d'une manœuvre de zone et par la
 *  létalité d'une touche suspendue. */
export const malDeLaManoeuvre = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'effects'>, target: Combatant, indice: number, cat: Catalogue): number =>
  harmOfOps(attacker, target, (def.effects ?? []).flatMap((e) => spellEffectOps(e.flow)), cat, indice);

/** Mal de la fumée que pose la manœuvre `def` sur `target` qui s'y trouve : un contrôle mineur, et sa Suffocation. LDB 85 l.329 ;
 *  CRB 115 l.48 */
export const malDeLaFumee = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'suffocation'>, target: Combatant, cat: Catalogue): number =>
  1 + (def.suffocation ? opValue({ op: 'suffocate', durationRounds: 1 }, attacker, target, { refEnemy: null, horizon: 1, catalogue: cat }) : 0);

/** Les Blessures qu'un soin des `ops` rendrait à `subject` au-delà de celles qui lui manquent. */
export function soinPerdu(ops: readonly GameOp[], subject: Combatant, cat: Catalogue): number {
  const rendues = ops.reduce((n, op) => n + (op.op === 'heal' ? finite(formulaExpectation(op.amount, subject, cat, subject), 0) : 0), 0);
  return Math.max(0, rendues - missingWounds(subject));
}

/** La valeur d'une op dont rien ici ne mesure l'effet. */
const FORFAIT_D_OP = 2;

/** Σ EV de la meilleure arme de `c` contre `foe` (réutilise `expectedDamage`). 0 sans arme. */
export function bestAttackEV(c: Combatant, foe: Combatant | null, cat: Catalogue): number {
  const target = foe ?? GENERIC_DUMMY(cat);
  let best = 0;
  for (const w of c.weapons ?? []) {
    const ev = finite(expectedDamage(c, target, w, { kind: w.type }, cat), 0);
    if (ev > best) best = ev;
  }
  return best;
}

/** Clone PROFOND de `c` avec `ops` appliquées (charMod/augment/octroi/pose…) — déterministe, chaque dé demandé lu à sa
 *  face `naturel`, la moyenne par défaut. Sert au BÉNÉFICE MARGINAL d'un buff (delta réel de l'EV d'attaque) et à la frappe espérée
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops`, connue de la manœuvre ; `drs` : les DR que
 *  lisent ses échelles, et la cible du Sort. */
export function cloneSousLesOps(
  c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), drs: DrsDesOps & { formeChoisie?: string; victime?: Combatant } = {},
  naturel: (de: DiceSpec) => number = (de) => Math.round(de.n * (de.sides + 1) / 2),
): Combatant {
  const clone = structuredClone(c);
  const des = new Map<string, number>();
  const ctx = { idNeuf: fabriqueLocale('simulation'), caster: c, auteurId: c.id, source, catalogue: cat, onTempsDeMaladie: () => {}, ...drs, des };
  for (let demandes = demandesDeDes(ops, clone, { ...ctx }); demandes.length; demandes = demandesDeDes(ops, clone, { ...ctx }).filter((d) => !des.has(d.cle))) {
    for (const { cle, spec } of demandes) des.set(cle, totalDuDe(spec, naturel(spec)));
  }
  applyOps(clone, [...ops], ctx);
  return clone;
}

/** Bénéfice MARGINAL d'un buff de combat sur `subject` (générique, AUCUNE liste de carac) : `horizon ×
 *  Δ(meilleure EV d'attaque AVEC l'op − SANS)`. Un buff qui n'améliore pas le combat → ≈0 → non lancé. */
function marginalBuff(subject: Combatant, op: GameOp, ctx: OpEvalCtx, cat: Catalogue): number {
  const before = bestAttackEV(subject, ctx.refEnemy, cat);
  const after = bestAttackEV(sousLOp(subject, op, ctx, cat), ctx.refEnemy, cat);
  return ctx.horizon * Math.max(0, after - before);
}

/** Ce que l'op `op` ôte à l'équipement de `subject`, sur l'horizon : l'attaque qu'il n'a plus contre `caster`, et celle que `caster` y gagne
 *  sur lui. LDB 48 l.423 ; VDM 05 l.411 */
function affaiblissement(caster: Combatant, subject: Combatant, op: GameOp, ctx: OpEvalCtx, cat: Catalogue): number {
  const apres = sousLOp(subject, op, ctx, cat);
  const perte = (avant: number, reste: number): number => Math.max(0, avant - reste);
  return ctx.horizon * (perte(bestAttackEV(subject, caster, cat), bestAttackEV(apres, caster, cat)) + perte(bestAttackEV(caster, apres, cat), bestAttackEV(caster, subject, cat)));
}

const sousLOp = (subject: Combatant, op: GameOp, ctx: OpEvalCtx, cat: Catalogue): Combatant =>
  cloneSousLesOps(subject, [op], undefined, cat, { ...drsAttendus(ctx), formeChoisie: ctx.formeChoisie, victime: ctx.refEnemy ?? subject });

/** Le DR que ses effets actifs ajoutent à la meilleure défense de `c`. CRB 021 l.9 */
const drDeDefense = (c: Combatant, cat: Catalogue): number =>
  Math.max(...(['esquive', weaponSkillId('melee')] as const).map((skill) => sommeDesModificateursDR([...drDesEffets(c, { skill }, cat), ...drPassifs(c, { skill }, cat)])));

/** Le bénéfice du bonus `op` aux Tests de `subject`, sur ses Rounds, l'horizon d'un buff au plus : l'EV d'attaque qu'il lui donne,
 *  et celle qu'il retire à l'ennemi de référence, dont chaque DR de défense baisse la chance de toucher (`chanceDeLOppose`). */
function gainDuBonusAuxTests(subject: Combatant, op: Extract<GameOp, { op: 'testMod' }>, ctx: OpEvalCtx, cat: Catalogue): number {
  const rounds = op.jusquALaFinDuProchainTour ? 1 : finite(op.durationRounds === undefined ? NaN : formulaExpectation(op.durationRounds, subject, cat, subject), ctx.horizon);
  const horizon = Math.min(ctx.horizon, Math.max(0, rounds));
  const avec = sousLOp(subject, op, ctx, cat);
  const defense = ctx.refEnemy ? (chanceDeLOppose(10 * drDeDefense(avec, cat), 10 * drDeDefense(subject, cat)) - 0.5) * bestAttackEV(ctx.refEnemy, subject, cat) : 0;
  return horizon * (Math.max(0, bestAttackEV(avec, ctx.refEnemy, cat) - bestAttackEV(subject, ctx.refEnemy, cat)) + Math.max(0, defense));
}

/** Valeur d'une INVOCATION alliée ≈ `count × (Blessures + ½ EV d'attaque)` de la créature invoquée
 *  (durabilité + sortie). Sa fiche sort de `spawnEnemy` (déterministe sans extras) ; une réf qui ne
 *  se résout pas vaut un proxy borné. */
function summonValue(op: Extract<GameOp, { op: 'summon' }>, caster: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const drs = drsAttendus(ctx);
  const deMoyen = (d: DiceSpec): number => totalDuDe(d, d.n * (d.sides + 1) / 2);
  const parDR = op.countPerSL && { ...op.countPerSL, amount: valeurAuDR(op.countPerSL.amount, caster, drs, cat) };
  const count = Math.max(1, Math.round(finite(valeurAuxDes(op.count, caster, deMoyen, cat, undefined, undefined, undefined, undefined, drs), 1)) + slBonus(drs, parDR));
  const caracteristiquesFixees = Object.fromEntries(Object.entries(op.caracteristiques ?? {}).map(([k, f]) => [k, valeurSansTirage(f, caster, cat)]));
  try {
    const c = spawnEnemy({ ref: op.creature.id }, '__ai-eval__', { x: 0, y: 0 }, sourceSansDe, { caracteristiquesFixees }, cat);
    return count * ((c.wounds?.max ?? 6) + 0.5 * bestAttackEV(c, ctx.refEnemy, cat));
  } catch (e) {
    if (e instanceof RefIrresoluble) return count * 6;
    throw e;
  }
}

/**
 * Valeur (≥0, échelle « Blessures-équivalent ») d'UNE op pour le camp du lanceur, `subject` = la cible
 * effective de l'op (un ennemi pour les dégâts/contrôle, un allié/soi pour soin/buff). EXHAUSTIF par
 * classification : ce que l'op chiffre (`opChiffree`), sinon un forfait signé de sa polarité
 * (`opIsBeneficial`/`opIsHostileControl`), jamais un défaut faux silencieux.
 */
export function opValue(op: GameOp, caster: Combatant, subject: Combatant, ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  return opChiffree(op, caster, subject, ctx) ?? (opIsBeneficial(op, cat) || opIsHostileControl(op, cat) ? FORFAIT_D_OP : 0);
}

/** Ce que l'op chiffre d'elle-même (`opValue`) ; `null` pour la longue traîne, dont rien ici ne mesure l'effet. */
export function opChiffree(op: GameOp, caster: Combatant, subject: Combatant, ctx: OpEvalCtx): number | null {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  // Une op sans objet sur le sujet (rien à soigner, à retirer, à guérir) ne change pas sa fiche : elle ne vaut rien.
  if (opSansObjet(subject, op, { ...drs, catalogue: cat, sourceSpellId: ctx.sourceSpellId })) return 0;
  switch (op.op) {
    // DÉGÂTS — sur un ennemi.
    case 'wounds': case 'reduceToZero': case 'banish':
      return damageOpOutput(op, caster, subject, cat, drs, undefined, entreeDe('spells', ctx.sourceSpellId, cat));
    // SOIN — sur un allié/soi (plafonné aux PB manquants) ; `perSL` estimé à `MED_DR`, comme les dégâts.
    case 'heal':
      return Math.min(finite(formulaExpectation(op.amount, caster, cat, subject), 0) + slBonus(drs, op.perSL), op.perdues ? blessuresDExposition(subject, op.perdues) : missingWounds(subject));
    case 'healCaster':
      return Math.min(finite(formulaExpectation(op.amount, caster, cat, subject), 0), missingWounds(subject));
    case 'cureCriticalWound':
      return 4 * (op.count ?? 1);
    // BUFF de combat GÉNÉRIQUE — bénéfice marginal réel (delta d'EV d'attaque).
    case 'charMod': {
      const mod = finite(formulaExpectation(op.mod, caster, cat, subject), 0);
      return mod > 0 ? marginalBuff(subject, { ...op, mod }, ctx, cat) : Math.abs(mod) / 10;
    }
    case 'skillMod':
      return op.mod > 0 ? marginalBuff(subject, op, ctx, cat) : Math.abs(op.mod) / 10;
    case 'augmentWeapon':
      if (opIsHostileControl(op, cat)) return FORFAIT_D_OP + affaiblissement(caster, subject, op, ctx, cat);
      return marginalBuff(subject, op, ctx, cat);
    case 'objetPerdu':
      return op.objet === undefined ? null : FORFAIT_D_OP + affaiblissement(caster, subject, op, ctx, cat);
    case 'grantWeapon': case 'grantNaturalWeapon':
    case 'gainAdvantage': case 'topUpAdvantage': case 'avantageCompte': case 'grantFreeAttack':
      return marginalBuff(subject, op, ctx, cat);
    // MÉTAMORPHOSE — l'attaque de la forme et les Blessures qu'elle ajoute. LDB 48 l.23
    case 'polymorph':
      return marginalBuff(subject, op, ctx, cat) + Math.max(0, sousLOp(subject, op, ctx, cat).wounds.current - subject.wounds.current);
    // TÉLÉPORTATION — le lanceur vaut sa meilleure arrivée ; sur autrui, un déplacement sans valeur connue.
    case 'teleport':
      return subject.id === caster.id ? ctx.arrivee ?? 0 : 2;
    // CONTRÔLE hostile.
    case 'condition':
      etatExige(op.id.id, cat);
      return entreeDe('etats', op.id.id, cat)?.aiThreat ?? 1;
    case 'testMod': {
      const montant = finite(formulaExpectation(op.amount, caster, cat, subject), 0);
      return montant < 0 ? -montant / (op.unite === 'dr' ? 1 : 10) : gainDuBonusAuxTests(subject, op, ctx, cat);
    }
    case 'beginPsych': {
      const echec = psychResolution(op.type.id, cat).failCondition;
      return echec ? entreeDe('etats', echec, cat)?.aiThreat ?? 1 : null;
    }
    case 'blessureCritique': case 'fracturer':
      return 4;
    case 'kill': case 'allegeance':
      return Math.max(1, subject.wounds.current);
    case 'consacrerLeCorps': case 'ouvrageEnCours':
      return 0;
    case 'ranimer':
      return subject.dead ? Math.max(1, finite(formulaExpectation(op.blessures, caster, cat, subject), 1)) : 0;
    case 'castPenalty': case 'oublierLeSort': case 'charDamage': case 'interruptFocus': case 'suffocate': case 'damageArmour': case 'damageWornGear':
      return 2.5;
    case 'echecDExposition':
      return op.retire ? 0 : 2.5;
    case 'corruption':
      return recoitLaCorruption(subject, cat) && formulaExpectation(op.amount, caster, cat, subject) !== 0 ? MENACE_DE_LA_CORRUPTION : 0;
    // BÉNÉFICE allié NON-combat.
    case 'removeCondition': case 'endPsych': case 'suppressPsych': case 'ignoreStatePenalties':
      return 2;
    case 'ap':
      return Math.abs(finite(formulaExpectation(op.amount, caster, cat, subject), 0));
    case 'gainResource':
      return 3 * Math.abs(op.amount);
    // INVOCATION — un démon « hors de contrôle » (camp autre que le sien) ne vaut rien pour le lanceur.
    case 'summon':
      return (op.camp ?? 'lanceur') !== 'lanceur' ? 0 : summonValue(op, caster, ctx, cat);
    // FORME DE COMBAT alternative (lycanthrope — op `transform`) : bénéfice = amélioration RÉELLE d'EV
    // d'attaque de la forme (charMod, delta du clone transformé) × horizon + ~2 par Trait hybride accordé
    // (attaque/Peur/armure). Le coût de 2 Actions est absorbé (buff PERSISTANT sur tout le combat) ; le gate
    // d'applicabilité (déjà transformé) empêche le spam. `endTransform` (reprendre sa forme) → jamais un gain.
    case 'transform':
      return marginalBuff(subject, op, ctx, cat) + op.ops.filter((o) => o.op === 'grantTrait').length * 2;
    case 'endTransform': case 'deplacerLaZone': case 'donnerUnOrdre': case 'reveler': case 'bruit': case 'feuDuDecor': case 'agrandirLeDecor': case 'porteDuDecor': case 'poserLEtatDuLieu': case 'concevoir': case 'prixFeint': case 'horsDuMonde':
      return 0;
    default:
      return null;
  }
}

/** Chance estimée de gagner un Test opposé, sur les deux valeurs testées. */
export const chanceDeLOppose = (attaque: number, defense: number): number =>
  !Number.isFinite(attaque) || !Number.isFinite(defense) ? 0.5 : Math.max(0.1, Math.min(0.95, 0.5 + (attaque - defense) / 200));

/** La chance approchée qu'un coup de `auteur` passe la meilleure défense de `cible`. LDB 46 l.103-105 */
const chanceEnMelee = (auteur: Combatant, cible: Combatant, cat: Catalogue): number =>
  chanceDeLOppose(effectiveChar(auteur, 'capacite-de-combat', cat), Math.max(effectiveChar(cible, 'capacite-de-combat', cat), effectiveChar(cible, 'agilite', cat)));

/** La chance que le Test `ft` de `jeteur`, sous l'auteur du Flow, soit réussi : au DR exigé (`probabiliteDeReussite`), ou, opposé
 *  à l'auteur, approchée (`chanceDeLOppose`). */
export function chanceDuTest(ft: FlowTest, jeteur: Combatant, auteur: Combatant, difficulty: Difficulty, cat: Catalogue): number {
  if (ft.opposed) {
    const { attacker, attackerSkill, attackerSL, valeur } = ft.opposed;
    const accorde = attackerSL === undefined ? 0 : 10 * valeurAuDR(attackerSL, auteur, drsMedians(cat), cat);
    return chanceDeLOppose(testValue(jeteur, ft, undefined, cat), (valeur ?? testValue(auteur, { characteristic: attacker, skill: attackerSkill }, undefined, cat)) + accorde);
  }
  const penalite = combatTestPenalty(jeteur, { characteristic: effectiveSkillCharKey(jeteur, ft, undefined, cat) }, cat) + elanDuTestDeCombat(jeteur, ft, cat).reduce((n, l) => n + l.value, 0);
  const accordes = (ft.bonusSL ?? []).filter(({ when }) => !when || evalCondition(when, combatConditionCtx(jeteur, { caster: auteur, catalogue: cat }), cat)).reduce((n, { dr }) => n + dr, 0);
  const policy = getTestPolicy(cat);
  return probabiliteDeReussite(cibleDuTest(rawCombatTestBase(jeteur, ft, undefined, cat), difficulty, penalite, policy, accordes), policy, cat, undefined, ft.requireSL ?? 0);
}

/** L'automate paie-t-il de la Chance d'`auteur` l'`option` d'un choix joué sur `cible` : il en a les `points`, et sa valeur
 *  mesurée, ce qui nuit aux siens en moins, passe celle de `repli`, l'option d'office. Un héros la garde à son joueur. #7492 ; LDB 17 l.21 */
export function vautSaChance(option: { flow?: Flow }, repli: { flow?: Flow }, points: number, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): boolean {
  if ((auteur.kind === 'heros' && !auteur.aiControlled) || valeurDeLaReserve(auteur, 'fortune') < points || chanceInterdite(auteur, undefined, cat)) return false;
  const adversaires = [cible, ...adversairesEngages({ active: auteur, battle: { combatants: plateau.combatants ?? [] } }, cat), ...(plateau.combatants ?? [])];
  const ctx: OpEvalCtx = { ...plateau, catalogue: cat, refEnemy: adversaires.find((c) => effectivelyHostile(auteur, c) && !isOutOfAction(c, cat)) ?? null, horizon: HORIZON_DE_BENEFICE };
  const mesure = valeurDUneOp(auteur, ctx);
  const valeur = (flow: Flow | undefined): number => (flow ? issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow }] }, auteur, cible, elan, cat, plateau) : [])
    .reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + (o.op.op === 'grantFreeAttack' || opChiffree(o.op, auteur, o.sujet, ctx) !== null ? mesure({ ...o, defavorable: true }) : 0), 0), 0);
  return valeur(option.flow) > valeur(repli.flow);
}

/** Les points de Destin ou de Détermination de `payeur`, dont se paie `cout` (`deSaReserve`). */
const reserveDuCout = (payeur: Combatant, cout: CoutDuChoix | undefined): number => (cout?.en === 'fate' ? payeur.fate ?? 0 : determinationDe(payeur));

/** Les branches que l'IA attend d'un nœud du Flow d'`auteur` joué sur `cible` : la Condition jugée, le Test à sa chance, la
 *  première option admise d'un choix que ses `elan` ou sa Détermination paient, ou que sa Chance paie (`vautSaChance`), et qui n'exige aucun
 *  autre prix, la dernière à défaut. #7491 */
function branchesAttendues(n: Exclude<NoeudABranches, { kind: 'pourChaque' | 'repartition' }>, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): BrancheOuverte[] {
  if (n.kind === 'choix') {
    const payable = (option: (typeof n.options)[number]): boolean => {
      const points = option.cout?.points ?? 0;
      const payeur = n.par ? cible : auteur;
      const reserve = deSaReserve(option.cout) ? reserveDuCout(payeur, option.cout) : elan;
      return !option.prix && typeof points === 'number'
        && (option.cout?.en === 'fortune' ? vautSaChance(option, optionDOffice(n.options), points, auteur, cible, elan, plateau, cat) : points <= reserve);
    };
    return [{ flow: optionsAdmises(n.options, auteur, cible, cat, plateau.lieu).find(payable)?.flow, poids: 1 }];
  }
  if (n.kind === 'repeter') return [{ flow: { kind: 'sequence', etapes: passagesDuFlow(n, valeurAuDR(n.fois, auteur, drsMedians(cat), cat)) }, poids: 1 }];
  const cc = combatConditionCtx(cible, { caster: auteur, catalogue: cat }, plateau.lieu);
  if (n.kind === 'si') return [{ flow: evalCondition(n.condition, cc, cat) ? n.alors : n.sinon, poids: 1 }];
  const jeteur = jeteurDuTest(n.test, cible, auteur);
  const { joue, difficulty } = resoudreFlowTest(n.test, { cc, sujet: jeteur, catalogue: cat });
  if (!joue) return [{ flow: undefined, poids: 1 }];
  const chance = chanceDuTest(n.test, jeteur, auteur, difficulty, cat);
  const duSien = jeteur.id === auteur.id;
  return [{ flow: n.reussite, poids: chance, defavorable: !duSien }, { flow: n.echec, poids: 1 - chance, defavorable: duSien }];
}

/** Une op qu'une issue joue, sur son sujet, sous un Flow qui vise `cible` ; `defavorable` : dans une branche qui dessert
 *  l'auteur. */
interface OpAttendue { op: GameOp; sujet: Combatant; cible: Combatant; defavorable: boolean }

/** Les Blessures espérées des frappes que `op` accorde sous une manœuvre d'`auteur` contre `cible` : celles de `sujet`, ou de
 *  chacun du bord de l'auteur, à la meilleure arme de mêlée tenue ou à celle du catalogue ; sur le jet de l'auteur, la
 *  touche est acquise. Une riposte (`sujet` autre que l'auteur, hors `frappeurs`) compte en moins. SWC 05 ; HEPG 30 ; TOS 29 */
function valeurDesFrappes(op: Extract<GameOp, { op: 'grantFreeAttack' }>, auteur: Combatant, { sujet, cible }: Pick<OpAttendue, 'sujet' | 'cible'>, combatants: readonly Combatant[], cat: Catalogue): number {
  const bord = op.frappeurs && vehiculeDeBord(combatants, auteur, cat);
  const frappeurs = op.frappeurs ? combatants.filter((c) => bord && !isOutOfAction(c, cat) && vehiculeDeBord(combatants, c, cat)?.id === bord.id) : [sujet];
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

/** Le plateau où l'IA cherche les adversaires d'un nœud `pourChaque`. */
type PlateauDeLIA = Pick<OpEvalCtx, 'combatants' | 'scene' | 'lieu'>;

/** Les adversaires que le nœud `pourChaque` `n` d'`auteur` atteint : les Engagés, ou les meilleurs que son choix désigne
 *  (`parValeurAttendue`), au DR médian. HEPG 30 */
function visesParLeNoeud(n: Extract<Flow, { kind: 'pourChaque' }>, auteur: Combatant, cible: Combatant, { combatants = [], scene = null, lieu }: PlateauDeLIA, cat: Catalogue): Combatant[] {
  if (typeof n.qui !== 'object') return adversairesEngages({ active: auteur, battle: { combatants } }, cat).filter((c) => !isOutOfAction(c, cat));
  const { nombre, portee, ...qui } = n.qui.auChoix;
  const quantite = (f: Formula): number => Math.max(0, Math.round(valeurAuxDes(f, auteur, (de) => totalDuDe(de, de.n * (de.sides + 1) / 2), cat, undefined, undefined, undefined, undefined, drsMedians(cat))));
  const designables = adversairesADesigner({ scene, combatants, voile: SANS_VOILE }, auteur, { ...qui, portee: portee === undefined ? undefined : quantite(portee) }, cible, cat);
  return [...(qui.autourDeLaCible ? [cible] : []), ...parValeurAttendue(n.faire, auteur, designables, { catalogue: cat, combatants, scene, lieu }).slice(0, quantite(nombre))];
}

/** Les `candidats` de la meilleure à la moins bonne valeur attendue du sous-Flow `faire` d'`auteur` joué contre chacun. */
export function parValeurAttendue(faire: Flow, auteur: Combatant, candidats: readonly Combatant[], ctx: PlateauDeLIA & Pick<OpEvalCtx, 'catalogue'>): Combatant[] {
  const cat = catalogueDu(ctx);
  return candidats.map((c) => {
    const mesure = valeurDUneOp(auteur, { ...ctx, refEnemy: c, horizon: HORIZON_DE_BENEFICE });
    const issues = issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow: faire }] }, auteur, c, elanDe(auteur), cat, ctx);
    return { c, valeur: issues.reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + mesure(o), 0), 0) };
  }).sort((x, y) => y.valeur - x.valeur).map(({ c }) => c);
}

/** Ce que lit d'une manœuvre sa valeur attendue ; un geste offert n'en porte que les effets, sans prix. */
type ManoeuvrePesee = Pick<ManeuverDef, 'defense' | 'stat' | 'coutEnAvantage' | 'modeDAvantage'> & { effects?: readonly { on?: NonNullable<ManeuverDef['effects']>[number]['on']; flow: Flow }[] };

/** Ce que l'IA attend de la manœuvre `def` jouée par `auteur` sur `cible` (lui-même sur soi), `elan` lui restant une fois le
 *  prix payé : chaque issue, à sa chance ; `plateau`, d'où `pourChaque` tire les adversaires Engagés ou désignés. #7491 */
export function issuesDeLaManoeuvre(def: Pick<ManoeuvrePesee, 'effects'>, auteur: Combatant, cible: Combatant, elan: number, cat: Catalogue, plateau: PlateauDeLIA = {}): { poids: number; ops: OpAttendue[] }[] {
  return (def.effects ?? []).reduce<{ poids: number; ops: OpAttendue[] }[]>((debuts, e) => {
    const vise = e.on === 'soi' ? auteur : cible;
    // La cible de chaque nœud d'un sous-Flow joué contre un adversaire Engagé. HEPG 30
    const sousFlow = new Map<object, Combatant>();
    const contre = (adversaire: Combatant, faire: Flow): Flow => {
      const flow = structuredClone(faire);
      walkFlow(flow, (n) => { sousFlow.set(n.kind === 'effet' ? n.effet : n, adversaire); return undefined; });
      return flow;
    };
    const suites = issuesDuFlow(e.flow, (n) => (n.kind === 'pourChaque'
      ? [{ flow: { kind: 'sequence', etapes: visesParLeNoeud(n, auteur, vise, plateau, cat).map((c) => contre(c, n.faire)) }, poids: 1 }]
      : n.kind === 'repartition' ? repartitionHorsDuLancer() : branchesAttendues(n, auteur, sousFlow.get(n) ?? vise, elan, plateau, cat)));
    return debuts.flatMap((d) => suites.map((s) => ({
      poids: d.poids * s.poids,
      ops: [...d.ops, ...s.feuilles.flatMap(({ effet, defavorable }) => {
        const sienne = sousFlow.get(effet) ?? vise;
        return effet.ops.map((op) => ({ op, sujet: effet.on === 'caster' ? auteur : sienne, cible: sienne, defavorable }));
      })],
    })));
  }, [{ poids: 1, ops: [] }]);
}

/** La valeur attendue de la manœuvre `def` d'`auteur` sur les `cibles` qu'elle atteint, l'unité d'`opValue` : la somme de
 *  leurs issues à leur chance, moins le tort fait aux siens (`tortAuxSiens`) et l'Avantage qu'elle coûte. Une op nuisible au camp de l'auteur compte en moins dans une branche qui le dessert, et
 *  pour rien ailleurs (#6035) ; une frappe accordée, son espérance (`valeurDesFrappes`). `elan` : son Avantage dépensable ; `indice` : celui de la manœuvre. #7491 */
export function valeurDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number; indice?: number }): number {
  const cat = catalogueDu(ctx);
  const prix = prixSurLElan(def, ctx.elan);
  return attenduDeLaManoeuvre(def, auteur, cibles, ctx.elan - prix, ctx, valeurDUneOp(auteur, ctx)) - tortAuxSiens(def, auteur, cibles, ctx) - valeurDeLElan(auteur, prix, ctx, cat);
}

/** La mesure d'une op qu'une issue d'`auteur` joue (`OpAttendue`), l'unité d'`opValue`. */
const valeurDUneOp = (auteur: Combatant, ctx: OpEvalCtx & { indice?: number }) => ({ op, sujet, cible, defavorable }: OpAttendue): number => {
  const cat = catalogueDu(ctx);
  if (op.op === 'grantFreeAttack') return valeurDesFrappes(op, auteur, { sujet, cible }, ctx.combatants ?? [], cat);
  const nuit = opIsDamage(op) || opIsHostileControl(op, cat);
  if (effectivelyHostile(auteur, sujet)) return nuit ? harmOfOps(auteur, sujet, [op], cat, ctx.indice) : 0;
  if (!nuit) return opValue(op, auteur, sujet, ctx);
  return defavorable ? -harmOfOps(auteur, sujet, [op], cat, ctx.indice) : 0;
};

/** La somme de `mesure` sur les ops que la manœuvre `def` d'`auteur` joue sur chacune des `cibles`, chaque issue à sa chance,
 *  et chaque touche à celle de passer la défense qu'elle rencontre. */
function attenduDeLaManoeuvre(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], elan: number, ctx: OpEvalCtx, mesure: (o: OpAttendue) => number): number {
  const cat = catalogueDu(ctx);
  return cibles.reduce((total, cible) => total + (def.defense && def.stat ? chanceEnMelee(auteur, cible, cat) : 1)
    * issuesDeLaManoeuvre(def, auteur, cible, elan, cat, ctx).reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + mesure(o), 0), 0), 0);
}

/** Le tort attendu (`harmOfOps`) que la manœuvre `def` d'`auteur` fait à ceux des siens qu'elle atteint parmi `cibles`, hors
 *  de lui-même. CRB 115 l.374 */
function tortAuxSiens(def: ManoeuvrePesee, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number; indice?: number }): number {
  const cat = catalogueDu(ctx);
  const siens = cibles.filter((c) => c.id !== auteur.id && !effectivelyHostile(auteur, c));
  return attenduDeLaManoeuvre(def, auteur, siens, ctx.elan - prixSurLElan(def, ctx.elan), ctx, ({ op, sujet }) => (sujet.id === auteur.id ? 0 : harmOfOps(auteur, sujet, [op], cat, ctx.indice)));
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
 *  `openCastOpposition`. LDB 46 l.103-105 ; #6035 */
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): number {
  return chanceDeToucher(spell, caster, target, cat) * (resisteAuSort(spell, caster, target, cat, lieu) ? 0.5 : 1);
}

function resisteAuSort({ opposed }: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue, lieu?: Lieu): boolean {
  return !!opposed && (!opposed.garde || !target || evalCondition(opposed.garde, combatConditionCtx(target, { caster, catalogue: cat }, lieu), cat));
}

function chanceDeToucher(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const test = target && testDuContact(caster, target, spell, cat);
  if (!test) return 1;
  return test === 'simple' ? Math.max(0.1, Math.min(0.95, effectiveChar(caster, 'capacite-de-combat', cat) / 100)) : chanceEnMelee(caster, target, cat);
}

/** Le mal que les suites d'un Projectile sur `subject` font au camp adverse, moins celui qu'elles font au sien. LDB 48 l.252 ;
 *  CRB 071 l.207 ; CRB 070 l.443, l.467 ; LDB 47 l.340, l.509 */
function valeurDesSuites(caster: Combatant, spell: SpellData, subject: Combatant, suites: SuitesDeLaTouche, cat: Catalogue, lieu?: Lieu): number {
  const signe = (c: Combatant): number => (effectivelyHostile(caster, c) ? 1 : -FRIENDLY_FIRE_AVERSION);
  let total = suites.souffle ?? 0;
  if (spell.voisins) for (const v of suites.voisins ?? []) {
    total += signe(v) * spellTargetHarm(caster, v, sortDesVoisins(spell, spell.voisins), cat, undefined, lieu);
  }
  const chaine = spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'chain' }> => o.op === 'chain');
  if (!chaine || !suites.rebond) return total;
  const sauts = finite(formulaExpectation(chaine.maxBounces, caster, cat), 0);
  const touchees = [subject.id];
  for (let i = 0, de = subject, sort = spell; i < sauts; i++) {
    const blessuresRecues = Math.round(expectedSpellOutput(caster, de, sort, cat));
    const apres = { ...de, wounds: { ...de.wounds, current: Math.max(0, de.wounds.current - blessuresRecues) } };
    if (!evalCondition(chaine.si, combatConditionCtx(apres, { caster, blessuresRecues, catalogue: cat }, lieu), cat)) break;
    const suivante = suites.rebond(de, touchees);
    if (!suivante) break;
    sort = { ...sort, damage: valeurSansTirage(sort.damage ?? 0, caster, cat) + (chaine.degatsParSaut ?? 0) };
    total += signe(suivante) * expectedSpellOutput(caster, suivante, sort, cat);
    touchees.push(suivante.id);
    de = suivante;
  }
  return total;
}

/** Valeur des effets `flow` joués par `caster` sur `sujets`, ses ops « au lanceur » et ses répartitions comptées une fois. Une op de dégât ou
 *  de contrôle hostile qui frappe le camp du lanceur (lui-même compris) est un coût : jamais comptée comme un gain. #6035 */
function valeurDesEffets(caster: Combatant, flow: FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat };
  const hostile = (op: GameOp): boolean => opIsDamage(op) || opIsHostileControl(op, cat);
  let raw = 0;
  const parCible = flow && reecrireFlow(flow, (n): FlowDeSort => {
    if (n.kind !== 'repartition') return n;
    if (n.effets) raw += valeurDeLaRepartition(caster, { ...n, effets: n.effets }, sujets, opCtx);
    return EMPTY_FLOW;
  });
  for (const s of sujets) {
    const sonCamp = !effectivelyHostile(caster, s);
    for (const op of opsSurLaCible(caster, s, parCible, cat, ctx.lieu)) if (!sonCamp || !hostile(op)) raw += opValue(op, caster, s, opCtx);
  }
  for (const op of spellOps(parCible, 'caster')) if (!hostile(op)) raw += opValue(op, caster, caster, opCtx);
  return raw;
}

/** Les effets `flow` tels qu'une cible `sujet` désignée par `caster` les reçoit : ses choix tranchés, chaque `si` réduit à la
 *  branche qu'il joue. */
const effetsSurLaDesignee = (caster: Combatant, flow: FlowDeSort, sujet: Combatant, ctx: OpEvalCtx): FlowDeSort => {
  const cat = catalogueDu(ctx);
  const cc = combatConditionCtx(sujet, { ...drsAttendus(ctx), caster, catalogue: cat }, ctx.lieu);
  return reecrireFlow(garanti(effetsDecides(caster, flow, [sujet], ctx), 'repartition', 'effets sur la cible désignée'),
    brancheOuverte(cc, cat));
};

/** De `cibles`, celle où les effets `flow` d'une répartition valent le plus pour `caster`, la première à égalité ; aucune s'ils
 *  n'y valent rien. */
export function meilleureCible(caster: Combatant, flow: FlowDeSort, cibles: readonly Combatant[], ctx: OpEvalCtx): Combatant | undefined {
  const mieux = maxBy(cibles, (c) => valeurDesEffets(caster, effetsSurLaDesignee(caster, flow, c, ctx), [c], ctx));
  return mieux && mieux.value > 0 ? mieux.item : undefined;
}

/** Combien de fois `lanceur` désigne, à la répartition `n` d'un lancer de DR `drs`. VDM 06 l.427 */
export function nombreDeDesignations(n: Pick<NoeudDeRepartition<unknown>, 'nombre' | 'parDR'>, drs: DrsDuCtx, lanceur: Combatant, cat: Catalogue): number {
  const referent = caracDuCombattant(lanceur, cat);
  return Math.floor(formulaExpectation(n.nombre ?? 0, lanceur, cat) + quantiteParDR(n.parDR, drs, referent, cat));
}

/** Valeur des désignations d'une répartition parmi `sujets` : la somme des meilleures valeurs marginales, chacune jugée sur la
 *  cible telle que les précédentes la laissent. */
function valeurDeLaRepartition(caster: Combatant, n: NoeudDeRepartition<unknown> & { effets: FlowDeSort }, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const total = nombreDeDesignations(n, drs, caster, cat);
  let restants = sujets.filter((s) => !n.parmi || evalCondition(n.parmi, combatConditionCtx(s, { ...drs, caster, catalogue: cat }, ctx.lieu), cat));
  let somme = 0;
  for (let rang = 0; rang < total; rang++) {
    const cible = meilleureCible(caster, n.effets, restants, ctx);
    if (!cible) break;
    const joues = effetsSurLaDesignee(caster, n.effets, cible, ctx);
    somme += valeurDesEffets(caster, joues, [cible], ctx);
    restants = [...restants.filter((s) => s !== cible), ...(n.distinctes ? [] : [cloneSousLesOps(cible, spellOps(joues, 'target'), undefined, cat, drs)])];
  }
  return somme;
}

/** De `options`, celle dont les effets (`flowDe`) valent le plus pour `caster` sur `sujets` ; à égalité, la première. */
export function meilleureOption<O>(caster: Combatant, options: readonly O[], flowDe: (o: O) => FlowDeSort | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): O {
  const valeur = (o: O): number => valeurDesEffets(caster, effetsDecides(caster, flowDe(o), sujets, ctx), sujets, ctx);
  return garanti(maxBy(options, valeur)?.item ?? options[0], 'choix', 'option ouverte');
}

/** Les effets `flow`, chaque nœud `choix` réduit à la meilleure de ses options admises, ou à celle que prend la cible qui le tranche. */
function effetsDecides<F extends FlowDeSort>(caster: Combatant, flow: F | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): F | undefined {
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

/**
 * Valeur d'un SORT lancé à `placement` : `(Σ_op opValue + composante missile) × landProb ×
 * oppositionDiscount`. Route chaque op par son `on` (`caster` → le lanceur ; `target` → le(s) sujet(s)
 * du placement). Pour une ZdE, somme sur `covered` ; un Test du lanceur y pèse sa chance (`attenduDuLanceur`). PUR, déterministe.
 */
export function spellActionValue(caster: Combatant, spell: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cible = placement.kind === 'unit' ? placement.subject : placement.kind === 'area' ? placement.covered[0] : undefined;
  return attenduDuLanceur(spell, caster, cible ?? caster, catalogueDu(ctx), (sort) => valeurDUneIssue(caster, sort, placement, ctx));
}

function valeurDUneIssue(caster: Combatant, sort: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  const spell = sortDeplie(caster, sort, cat, drsAttendus(ctx));
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id };
  const targetSubjects = placement.kind === 'self' ? [caster]
    : placement.kind === 'unit' ? [placement.subject]
      : placement.covered;
  const decide = sortDecide(caster, spell, targetSubjects, opCtx);
  // Une op de dégât ou de contrôle hostile qui frappe le camp du lanceur (lui-même compris) est un coût : jamais comptée comme un gain. #6035
  const touches = targetSubjects.filter((s) => effectivelyHostile(caster, s))
    .reduce((n, s) => n + missileComponent(caster, s, decide, cat, drsAttendus(ctx)) + perteDeLObjetTenu(caster, s, decide, opCtx.horizon, cat) + malDuDieu(caster, s, decide, opCtx, cat), 0);
  const raw = touches + valeurDesEffets(caster, decide.effects, targetSubjects, opCtx)
    + (placement.kind === 'unit' ? valeurDesSuites(caster, decide, placement.subject, placement, cat, ctx.lieu) : 0);
  const primary = targetSubjects[0] ?? null;
  return raw * ctx.landProb * oppositionDiscount(spell, caster, primary, cat, ctx.lieu);
}

/** Valeur NETTE d'une ZdE qui couvre `adverses` et `siens`, le lanceur compris : un Sort offensif vaut ce qu'il fait aux
 *  premiers, moins le mal fait aux seconds (`spellTargetHarm`, `FRIENDLY_FIRE_AVERSION`) ; un Sort bénéfique vaut ce qu'il
 *  fait aux siens. */
export function valeurNetteDeZone(caster: Combatant, spell: SpellData, adverses: Combatant[], siens: Combatant[], ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  if (!spellIsOffensive(spell, cat)) return spellActionValue(caster, spell, { kind: 'area', covered: siens }, ctx);
  const decide = sortDecide(caster, spell, adverses, ctx);
  const tirAmi = siens.reduce((n, a) => n + ctx.landProb * finite(spellTargetHarm(caster, a, decide, cat, ctx.drDOption, ctx.lieu), 0), 0);
  return spellActionValue(caster, decide, { kind: 'area', covered: adverses }, ctx) - FRIENDLY_FIRE_AVERSION * tirAmi;
}
