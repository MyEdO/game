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
import { ELAN_NUL } from '../../engine/elan';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { tableTotale } from '../../lib/tableTotale';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { Combatant, Weapon, ArmourPoints, CHAR_KEYS, sommeDesModificateursDR, type EffectSource } from '../../engine/types';
import { bonus, effectiveChar, blessuresPosees, forceDuPorteur } from '../../engine/characteristics';
import { armourPhysiqueAt } from '../../engine/armourBypass';
import { combatValue, attackModifiers, combineMods, psychDRAdjust, woundsFromHit, type AttackModOpts } from '../../engine/combat';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { missileDamage } from '../../engine/magic';
import { formulaExpectation, applyOps, opSansObjet, type Formula, type GameOp } from '../../engine/ops';
import { slBonus, type DrsDuCtx } from '../../engine/formule';
import { makeRNG } from '../../engine/dice';
import { probabiliteDeReussite, cibleDuJetDeCombat } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import type { SizeCategory } from '../../engine/size';
import { groupMatch, groupesDe } from '../../engine/groups';
import { evalCondition, spellOps, spellOpsVisees } from '../../engine/flowCore';
import { combatConditionCtx } from '../combat/flowEval';
import { etatExige } from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { RefIrresoluble, spawnEnemy } from './spawn';

type SpellData = EntreeDuDataset<'spells'>;

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
const AVG_DR = 1;
/** DR MÉDIAN supposé pour l'échelle « +N DR » d'une op de sort scorée hors jet (PerSL), quel que soit le Test qu'elle lit. */
const MED_DR = 2;
const DRS_MEDIANS: DrsDuCtx = { sl: MED_DR, drDIncantation: MED_DR };
/** Graine du RNG de `cloneSousLesOps`, semé à neuf à chaque clone : le score d'un buff ne dépend ni de
 *  l'ordre des évaluations, ni des dés de la partie. */
const GRAINE_DU_CLONE = 1;

/** Garde NaN : une grandeur dérivée du moteur peut être NaN si les Caractéristiques d'un combattant de
 *  test sont absentes (`{} as never`). On retombe alors sur `fallback` (neutre) → scoring déterministe. */
export const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);

/**
 * Probabilité de TOUCHER (0..1) d'une attaque, dérivée de la valeur cible RAW (base + modificateurs
 * plafonnés par `combineMods`, comme la résolution) : la réussite du Test à cette cible (`probabiliteDeReussite`).
 * PUR, sans dé.
 */
export function hitProbability(attacker: Combatant, target: Combatant, weapon: Weapon, opts: AttackModOpts, cat: Catalogue = catalogueDuProcessus()): number {
  const val = combatValue(attacker, opts.kind, weapon, cat);
  const m = attackModifiers(attacker, target, weapon, opts, cat);
  const targetVal = finite(val + combineMods(m.mods, cat), NaN);
  if (!Number.isFinite(targetVal)) return NaN;
  const policy = getTestPolicy(cat);
  return probabiliteDeReussite(cibleDuJetDeCombat(targetVal, 'intermediaire', 0, policy, sommeDesModificateursDR(m.modsDR)), policy, cat);
}

/**
 * Espérance de Blessures d'une attaque d'arme `attacker → target` (PUR, sans dé) : probabilité de
 * toucher × Blessures d'un coup MOYEN, au DR moyen ajusté de la psychologie de l'attaquant envers la cible
 * (`psychDRAdjust`, comme le DR du Test d'attaque). Les Blessures réelles passent par `woundsFromHit` (BE + PA à
 * la localisation « corps », qualités d'arme) — MÊME résolveur que le combat. LDB 21 l.27, l.41
 */
export function expectedDamage(attacker: Combatant, target: Combatant, weapon: Weapon, opts: AttackModOpts, cat: Catalogue = catalogueDuProcessus()): number {
  const p = hitProbability(attacker, target, weapon, opts, cat);
  if (!Number.isFinite(p)) return NaN;
  const { bf, passif } = forceDuPorteur(attacker, cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + AVG_DR + psychDRAdjust(attacker, target, cat), NaN);
  if (!Number.isFinite(totalDamage)) return NaN;
  return p * safeWounds(weapon, target, totalDamage, attacker.size, cat);
}

export function safeWounds(weapon: Weapon, target: Combatant, totalDamage: number, attackerSize: SizeCategory | undefined, cat: Catalogue): number {
  return finite(woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, attackerSize, cat), 0);
}

// Dangerosité d'un ÉTAT infligé (« Blessures espérées ») : lue en DONNÉE sur `etats.json` (`aiThreat`,
// clé = l'`id` de l'op:'condition'). État connu sans aiThreat → 1 (contrôle mineur) ; id hors registre : `etatExige` lève.

/**
 * Une cible est NEUTRALISÉE (au sol/inconsciente/0 PB encore là) : aucun intérêt tactique à s'acharner
 * tant qu'une menace DEBOUT existe. Lue en DONNÉE (États + Blessures), sans nom en dur.
 */
export function isNeutralized(h: Combatant): boolean {
  const cond = h.conditions ?? [];
  return cond.some((c) => c.id === 'a-terre' || c.id === 'inconscient') || h.wounds.current <= 0;
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────
// Évaluateur de sort générique (op-driven)
// ─────────────────────────────────────────────────────────────────────────────────────────────────

/** Cible neutre STABLE pour `bestAttackEV` quand aucun ennemi de référence n'existe (carac. moyennes). */
const DUMMY_SANS_BLESSURES: Omit<Combatant, 'wounds'> = {
  id: '__ai-dummy__', label: 'cible', kind: 'ennemi',
  characteristics: tableTotale(CHAR_KEYS, () => 30),
  advantage: ELAN_NUL, conditions: [], weapons: [], armour: {} as ArmourPoints,
  skills: [], talents: [], movement: 4,
};
const GENERIC_DUMMY = memoParIdentite((cat: Catalogue): Combatant => ({
  ...DUMMY_SANS_BLESSURES, wounds: blessuresPosees(DUMMY_SANS_BLESSURES, undefined, undefined, cat),
}));

/** K ≈ 3 Rounds : horizon de bénéfice d'un buff (borne le bénéfice marginal). */
export const HORIZON_DE_BENEFICE = 3;
/** Contexte de scoring d'UNE op : ennemi de référence (cible des buffs offensifs) + horizon de buff. */
export interface OpEvalCtx { refEnemy: Combatant | null; horizon: number; catalogue?: Catalogue }
/** Contexte de scoring d'UN sort lancé : ajoute la fiabilité d'incantation `landProb` (fournie). */
export interface SpellEvalCtx extends OpEvalCtx { landProb: number }
/** Endroit où le sort est lancé : sur soi, sur une unité, ou en ZdE couvrant `covered`. */
export type SpellPlacement =
  | { kind: 'self' }
  | { kind: 'unit'; subject: Combatant }
  | { kind: 'area'; covered: Combatant[] };

/** PA « corps » statiques de la cible (≥0) — calque la mitigation de l'op `wounds` (ops.ts). */
const bodyPA = (target: Combatant, cat: Catalogue): number => Math.max(0, armourPhysiqueAt(target, 'corps', cat));
/** Blessures réellement RÉCUPÉRABLES par un soin (PB manquants, ≥0). */
const missingWounds = (c: Combatant): number => Math.max(0, c.wounds.max - c.wounds.current);

/** Composante de Projectile magique (flag `missile`, hors `GameOp`) : `Dégâts + BFM + DR moyen`, mitigée
 *  BE/PA selon `ignoreBE/ignorePA` (LDB 46 l.99-101), plancher 0. 0 si non-missile (ou pas de cible). */
function missileComponent(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue): number {
  const md = missileDamage(spell);
  if (!md) return 0;
  const bfm = finite(bonus(effectiveChar(caster, 'force-mentale', cat)), 0);
  let dmg = md.damage + bfm + AVG_DR;
  if (target) dmg -= (md.ignoreBE ? 0 : finite(bonus(effectiveChar(target, 'endurance', cat)), 0)) + (md.ignorePA ? 0 : bodyPA(target, cat));
  return Math.max(0, dmg);
}

/** Sortie BRUTE (Blessures, sans escompte de réussite) d'UNE op de DÉGÂTS (`wounds`/`reduceToZero`/
 *  `banish`) sur `target` ; 0 pour toute autre op. Gates de Groupe (`onlyGroups`) honorés. */
function damageOpOutput(op: GameOp, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  if (op.op === 'wounds') {
    if (target && op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    let dmg = finite(formulaExpectation(op.amount, caster, cat, target ?? GENERIC_DUMMY(cat)), 0) + slBonus(DRS_MEDIANS, op.perSL);
    // `wounds` d'`applyOps` (`engine/ops.ts`) IGNORE BE+PA par DÉFAUT — on ne déduit que si explicitement `false`.
    if (target) dmg -= (op.ignoreTB === false ? finite(bonus(effectiveChar(target, 'endurance', cat)), 0) : 0) + (op.ignoreAP === false ? bodyPA(target, cat) : 0);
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

/**
 * Sortie de DÉGÂTS BRUTE d'un sort (sans escompte de réussite) sur `target` : composante Projectile
 * (flag) + Σ des ops de dégâts à la cible. Réutilisé par `spellActionValue` (ZdE) et la sentinelle
 * « sort invisible ». `target` null = pas de mitigation (estimation prudente).
 */
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue): number {
  let total = missileComponent(caster, target, spell, cat);
  for (const op of spellOps(spell.effects, 'target')) total += damageOpOutput(op, caster, target, cat);
  return total;
}

/**
 * MAL total qu'un sort inflige à UNE cible (Blessures-équivalent) : dégâts (`expectedSpellOutput`) PLUS la
 * menace des ÉTATS/contrôle hostiles posés sur la cible (op `condition`, `charMod<0`, `castPenalty`…). Sert
 * la PÉNALITÉ DE TIR AMI d'une ZdE (alliés couverts), SYMÉTRIQUE au mal fait aux ennemis — l'ancien calcul ne
 * comptait QUE les dégâts, donc une ZdE de CONTRÔLE/débuff n'avait aucune pénalité d'ami (l'IA KO ses alliés).
 * HORS `on:caster` (effets du lanceur, pas un mal à la cible) et hors escompte de réussite (l'appelant ×landProb).
 */
export function spellTargetHarm(caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus()): number {
  let harm = expectedSpellOutput(caster, target, spell, cat);
  for (const op of spellOps(spell.effects, 'target')) {
    if (opIsDamage(op)) continue; // déjà dans expectedSpellOutput
    if (opIsHostileControl(op, cat)) harm += opValue(op, caster, target, { refEnemy: null, horizon: 1, catalogue: cat });
  }
  return harm;
}

/** Σ EV de la meilleure arme de `c` contre `foe` (réutilise `expectedDamage`). 0 sans arme. */
function bestAttackEV(c: Combatant, foe: Combatant | null, cat: Catalogue): number {
  const target = foe ?? GENERIC_DUMMY(cat);
  let best = 0;
  for (const w of c.weapons ?? []) {
    const ev = finite(expectedDamage(c, target, w, { kind: w.type }, cat), 0);
    if (ev > best) best = ev;
  }
  return best;
}

/** Clone PROFOND de `c` avec `ops` appliquées (charMod/augment/octroi/pose…) — déterministe (RNG semé à neuf,
 *  `GRAINE_DU_CLONE`). Sert au BÉNÉFICE MARGINAL d'un buff (delta réel de l'EV d'attaque) et à la frappe espérée
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops`, connue de la manœuvre. */
export function cloneSousLesOps(c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const clone = structuredClone(c);
  applyOps(clone, [...ops], { idNeuf: fabriqueLocale('simulation'), caster: c, auteurId: c.id, rng: makeRNG(GRAINE_DU_CLONE), source, catalogue: cat });
  return clone;
}

/** Bénéfice MARGINAL d'un buff de combat sur `subject` (générique, AUCUNE liste de carac) : `horizon ×
 *  Δ(meilleure EV d'attaque AVEC l'op − SANS)`. Un buff qui n'améliore pas le combat → ≈0 → non lancé. */
function marginalBuff(subject: Combatant, op: GameOp, ctx: OpEvalCtx, cat: Catalogue): number {
  const before = bestAttackEV(subject, ctx.refEnemy, cat);
  const after = bestAttackEV(cloneSousLesOps(subject, [op], undefined, cat), ctx.refEnemy, cat);
  return ctx.horizon * Math.max(0, after - before);
}

/** Valeur d'une INVOCATION alliée ≈ `count × (Blessures + ½ EV d'attaque)` de la créature invoquée
 *  (durabilité + sortie). Sa fiche sort de `spawnEnemy` (déterministe sans extras) ; une réf qui ne
 *  se résout pas vaut un proxy borné. */
function summonValue(op: Extract<GameOp, { op: 'summon' }>, caster: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const count = Math.max(1, Math.round(finite(formulaExpectation(op.count, caster, cat), 1)));
  try {
    const c = spawnEnemy({ ref: op.creature.id }, '__ai-eval__', { x: 0, y: 0 }, undefined, cat);
    return count * ((c.wounds?.max ?? 6) + 0.5 * bestAttackEV(c, ctx.refEnemy, cat));
  } catch (e) {
    if (e instanceof RefIrresoluble) return count * 6;
    throw e;
  }
}

/** Montant d'une op à quantité de base et quantité par DR (`perSL`) : son signe est celui de la quantité posée, une
 *  Formule à son espérance sur la cible neutre. */
function montantSigne(op: { amount: Formula; perSL?: { amount: number } }, cat: Catalogue): number {
  const cible = GENERIC_DUMMY(cat);
  return formulaExpectation(op.amount, cible, cat, cible) + (op.perSL?.amount ?? 0);
}

/** Une op est-elle de DÉGÂTS directs ? */
export function opIsDamage(op: GameOp): boolean {
  return op.op === 'wounds' || op.op === 'reduceToZero' || op.op === 'banish';
}

/** Une op est-elle BÉNÉFIQUE ? (data-driven, par `op` — pas de nom de sort.) Couvre octrois, soins et toute op
 *  à montant SIGNÉ lue à son signe. Sert le DÉFAUT signé de `opValue` (longue traîne des ops) et la polarité
 *  d'un sort (`spellAffinity`). #6023 #6035 */
export function opIsBeneficial(op: GameOp, cat: Catalogue): boolean {
  switch (op.op) {
    case 'heal': case 'healCaster': case 'cureCriticalWound': case 'cureDisease':
    case 'reduceDiseaseDays': case 'suppressSymptom': case 'preventInfection': case 'aideMedicale': case 'removeCondition': case 'endPsych':
    case 'grantTalent': case 'grantTrait': case 'augmentWeapon': case 'grantWeapon':
    case 'grantNaturalWeapon': case 'gainAdvantage': case 'topUpAdvantage':
    case 'freeReroll': case 'critTwice': case 'ignoreStatePenalties': case 'suppressPsych':
    case 'noBreath': case 'noHunger': case 'weatherWard': case 'deathWard': case 'castWard': case 'arrowWard':
    case 'domeWard': case 'attackWardFM': case 'martyr': case 'giveTrapping':
    case 'lifeSteal': case 'grantFreeAttack': case 'mitigateIncoming': case 'removePsychTrait':
    case 'grantCareerSkill': case 'grantCareerTalent':
      return true;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) > 0;
    case 'charMod': return op.mod > 0;
    case 'skillMod': case 'deitySkillMod': return op.mod > 0;
    case 'testMod': case 'diseaseTestMod': return op.amount > 0;
    case 'gainResource': return montantSigne(op, cat) > 0;
    case 'corruption': return montantSigne(op, cat) < 0;
    case 'ap': return montantSigne({ amount: op.amount }, cat) > 0;
    case 'castPenalty': return (op.mod ?? 0) > 0 && !op.blocked && !op.maxZeroDR;
    default: return false;
  }
}

/** Une op est-elle HOSTILE sans dégât direct ? (État, op à montant SIGNÉ lue à son signe, suffocation,
 *  maladie, poussée…). Les dégâts (`opIsDamage`) sont exclus ici. #6023 #6035 */
export function opIsHostileControl(op: GameOp, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (op.op) {
    case 'condition': return true;
    case 'corruption': return montantSigne(op, cat) > 0;
    case 'suffocate': case 'exposeDisease': case 'contractDisease':
    case 'damageArmour': case 'damageWornGear': case 'deityBan': case 'prayerForAction': case 'push':
    case 'senseLoss': case 'loseTurn': case 'breakBlade': case 'armourPierce': case 'suppressTalents':
      return true;
    case 'skillDRBonus': return montantSigne({ amount: op.bonus }, cat) < 0;
    case 'charMod': return op.mod < 0;
    case 'skillMod': case 'deitySkillMod': return op.mod < 0;
    case 'testMod': case 'diseaseTestMod': return op.amount < 0;
    case 'gainResource': return montantSigne(op, cat) < 0;
    case 'ap': return montantSigne({ amount: op.amount }, cat) < 0;
    case 'castPenalty': return (op.mod ?? 0) < 0 || op.blocked === true || op.maxZeroDR === true;
    default: return false;
  }
}

/**
 * Valeur (≥0, échelle « Blessures-équivalent ») d'UNE op pour le camp du lanceur, `subject` = la cible
 * effective de l'op (un ennemi pour les dégâts/contrôle, un allié/soi pour soin/buff). EXHAUSTIF par
 * classification ; aucun défaut faux silencieux (longue traîne → `opIsBeneficial`/`opIsHostileControl`).
 */
export function opValue(op: GameOp, caster: Combatant, subject: Combatant, ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  // Une op sans objet sur le sujet (rien à soigner, à retirer, à guérir) ne change pas sa fiche : elle ne vaut rien.
  if (opSansObjet(subject, op, { catalogue: cat })) return 0;
  switch (op.op) {
    // DÉGÂTS — sur un ennemi.
    case 'wounds': case 'reduceToZero': case 'banish':
      return damageOpOutput(op, caster, subject, cat);
    // SOIN — sur un allié/soi (plafonné aux PB manquants) ; `perSL` estimé à `MED_DR`, comme les dégâts.
    case 'heal':
      return Math.min(finite(formulaExpectation(op.amount, caster, cat, subject), 0) + slBonus(DRS_MEDIANS, op.perSL), missingWounds(subject));
    case 'healCaster':
      return Math.min(finite(formulaExpectation(op.amount, caster, cat, subject), 0), missingWounds(subject));
    case 'cureCriticalWound':
      return 4 * (op.count ?? 1);
    // BUFF de combat GÉNÉRIQUE — bénéfice marginal réel (delta d'EV d'attaque).
    case 'charMod':
      return op.mod > 0 ? marginalBuff(subject, op, ctx, cat) : Math.abs(op.mod) / 10;
    case 'skillMod':
      return op.mod > 0 ? marginalBuff(subject, op, ctx, cat) : Math.abs(op.mod) / 10;
    case 'augmentWeapon': case 'grantWeapon': case 'grantNaturalWeapon':
    case 'gainAdvantage': case 'topUpAdvantage': case 'grantFreeAttack':
      return marginalBuff(subject, op, ctx, cat);
    // CONTRÔLE hostile.
    case 'condition':
      etatExige(op.id.id, cat);
      return entreeDe('etats', op.id.id, cat)?.aiThreat ?? 1;
    case 'testMod':
      return op.amount < 0 ? Math.abs(op.amount) / 10 : 0;
    case 'castPenalty': case 'suffocate': case 'damageArmour': case 'damageWornGear':
      return 2.5;
    case 'corruption':
      return formulaExpectation(op.amount, caster, cat, subject) !== 0 ? 2.5 : 0;
    // BÉNÉFICE allié NON-combat.
    case 'removeCondition': case 'endPsych': case 'suppressPsych': case 'ignoreStatePenalties':
      return 2;
    case 'ap':
      return Math.abs(finite(formulaExpectation(op.amount, caster, cat, subject), 0));
    case 'gainResource':
      return 3 * Math.abs(op.amount);
    // INVOCATION — un démon « hors de contrôle » (allyOfCaster=false) ne vaut rien pour le lanceur.
    case 'summon':
      return op.allyOfCaster === false ? 0 : summonValue(op, caster, ctx, cat);
    // FORME DE COMBAT alternative (lycanthrope — op `transform`) : bénéfice = amélioration RÉELLE d'EV
    // d'attaque de la forme (charMod, delta du clone transformé) × horizon + ~2 par Trait hybride accordé
    // (attaque/Peur/armure). Le coût de 2 Actions est absorbé (buff PERSISTANT sur tout le combat) ; le gate
    // d'applicabilité (déjà transformé) empêche le spam. `endTransform` (reprendre sa forme) → jamais un gain.
    case 'transform':
      return marginalBuff(subject, op, ctx, cat) + op.ops.filter((o) => o.op === 'grantTrait').length * 2;
    case 'endTransform':
      return 0;
    // DÉFAUT signé (longue traîne) — jamais de défaut faux silencieux.
    default:
      return opIsBeneficial(op, cat) ? 2 : opIsHostileControl(op, cat) ? 2 : 0;
  }
}

/** Polarité d'un sort, DATA-DRIVEN (jamais un nom) : OFFENSIF s'il est un Projectile magique OU si ses ops
 *  VISÉES (`spellOpsVisees`) portent une op de DÉGÂT ou de CONTRÔLE hostile sur la cible. Sinon BÉNÉFIQUE
 *  (soin/buff/invocation). Sert l'énumération (cibles ennemies vs alliées) de l'IA. #6035 */
export function spellIsOffensive(spell: SpellData, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (spell.missile === true) return true;
  return spellOpsVisees(spell.effects, 'target').some((o) => opIsDamage(o) || opIsHostileControl(o, cat));
}

/** Escompte d'OPPOSITION (RAW Sorts de Contact/résistés, LDB 46 l.103-105), déterministe : un Sort de
 *  Contact frappe via un Test opposé (CC lanceur vs meilleure défense de la cible) ; un Sort résisté
 *  réussit ~½ ; un sort non opposé, ou dont la garde `opposed.garde` est fermée pour (lanceur, cible), passe
 *  à coup sûr (×1), comme à `openCastOpposition`. #6035 */
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const opp = spell.opposed;
  if (!opp) return 1;
  if (opp.garde && target && !evalCondition(opp.garde, combatConditionCtx(target, { caster, catalogue: cat }), cat)) return 1;
  if (opp.kind === 'resist') return 0.5;
  if (!target) return 0.5;
  const cc = effectiveChar(caster, 'capacite-de-combat', cat);
  const def = Math.max(effectiveChar(target, 'capacite-de-combat', cat), effectiveChar(target, 'agilite', cat));
  if (!Number.isFinite(cc) || !Number.isFinite(def)) return 0.5;
  return Math.max(0.1, Math.min(0.95, 0.5 + (cc - def) / 200));
}

/**
 * Valeur d'un SORT lancé à `placement` : `(Σ_op opValue + composante missile) × landProb ×
 * oppositionDiscount`. Route chaque op par son `on` (`caster` → le lanceur ; `target` → le(s) sujet(s)
 * du placement). Pour une ZdE, somme sur `covered`. PUR, déterministe.
 */
export function spellActionValue(caster: Combatant, spell: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  const opCtx: OpEvalCtx = { refEnemy: ctx.refEnemy, horizon: ctx.horizon, catalogue: cat };
  const targetSubjects = placement.kind === 'self' ? [caster]
    : placement.kind === 'unit' ? [placement.subject]
      : placement.covered;
  const tgtOps = spellOps(spell.effects, 'target');
  let raw = 0;
  // Par sujet : DÉGÂTS (Projectile + ops de dégâts) via `expectedSpellOutput` (couverture réelle d'une
  // ZdE = Σ sur les couverts) + valeur des ops NON-dégât « à la cible » (contrôle/soin/buff). Une op de dégât ou
  // de contrôle hostile qui frappe le camp du lanceur (lui-même compris) est un coût : jamais comptée comme un gain. #6035
  for (const s of targetSubjects) {
    const sonCamp = !effectivelyHostile(caster, s);
    if (!sonCamp) raw += expectedSpellOutput(caster, s, spell, cat);
    for (const op of tgtOps) {
      if (opIsDamage(op) || (sonCamp && opIsHostileControl(op, cat))) continue; // dégâts : déjà comptés par expectedSpellOutput
      raw += opValue(op, caster, s, opCtx);
    }
  }
  // Ops « au lanceur » (invocation, vol de vie, auto-buff) — appliquées une seule fois, sous la même règle.
  for (const op of spellOps(spell.effects, 'caster')) {
    if (opIsDamage(op) || opIsHostileControl(op, cat)) continue;
    raw += opValue(op, caster, caster, opCtx);
  }
  const primary = targetSubjects[0] ?? null;
  return raw * ctx.landProb * oppositionDiscount(spell, caster, primary, cat);
}
