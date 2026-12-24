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
import { Combatant, Weapon, sommeDesModificateursDR, type EffectSource } from '../../engine/types';
import { bonus, effectiveChar, forceDuPorteur } from '../../engine/characteristics';
import { armourPhysiqueAt } from '../../engine/armourBypass';
import {
  attackTestOf,
  circonstancesDe,
  combatValue,
  attackModifiers,
  combineMods,
  psychDRAdjust,
  woundsFromHit,
  type AttackModOpts,
} from '../../engine/combat';
import { talentDamageBonus } from '../../engine/combatFeatures/dispatch';
import { effectiveWeaponDamage } from '../../engine/weaponDamage';
import { missileDamage } from '../../engine/magic';
import { garanti } from '../../lib/garanti';
import { maxBy } from '../../engine/pick';
import { formulaExpectation, applyOps, opSansObjet, type GameOp } from '../../engine/ops';
import { caracDuCombattant, quantiteParDR, slBonus, valeurSansTirage, type DrsDuCtx } from '../../engine/formule';
import { makeRNG, type RNG } from '../../engine/dice';
import { avecSource, probabiliteDeReussite, cibleDuJetDeCombat, type Cible } from '../../engine/tests';
import { issueDeMarge } from '../../engine/issueDeTest';
import { soldeDuTest } from '../../engine/reverseToken';
import { getTestPolicy } from '../../engine/testPolicy';
import { groupMatch, groupesDe } from '../../engine/groups';
import { testDuContact } from '../../engine/sortDeContact';
import { EMPTY_FLOW, evalCondition, reecrireFlow, spellOps, type Flow, type NoeudDeRepartition } from '../../engine/flowCore';
import { GENERIC_DUMMY, opIsBeneficial, opIsDamage, opIsHostileControl, spellIsOffensive } from '../../engine/polariteDesOps';
import { combatConditionCtx, optionsAdmises } from '../combat/flowEval';
import { etatExige } from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { RefIrresoluble, spawnEnemy } from './spawn';

type SpellData = EntreeDuDataset<'spells'>;
type FlowDeSort = Flow<unknown>;

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
const AVG_DR = 1;
/** DR MÉDIAN supposé pour l'échelle « +N DR » d'une op de sort scorée hors jet (PerSL), quel que soit le Test qu'elle lit. */
const MED_DR = 2;
const DRS_MEDIANS: DrsDuCtx = { issue: issueDeMarge(MED_DR), drDIncantation: MED_DR, drDOption: MED_DR };
/** Aversion au TIR AMI d'une ZdE : blesser/incapaciter un allié pèse FOIS-CECI un gain ennemi équivalent
 *  (>1 → l'IA ne nuke jamais son camp pour un gain marginal). Ressenti, latitude IA. */
const FRIENDLY_FIRE_AVERSION = 2;
/** Graine du RNG de `cloneSousLesOps`, semé à neuf à chaque clone : le score d'un buff ne dépend ni de
 *  l'ordre des évaluations, ni des dés de la partie. */
const GRAINE_DU_CLONE = 1;

/** Garde NaN : une grandeur dérivée du moteur peut être NaN si les Caractéristiques d'un combattant de
 *  test sont absentes (`{} as never`). On retombe alors sur `fallback` (neutre) → scoring déterministe. */
export const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);

/** La cible du Test d'attaque attendu, sources d'Avantage comprises, et son solde net (`soldeDuTest`) ; `null` sur une
 *  valeur indéfinie. */
function attaqueAttendue(attacker: Combatant, target: Combatant, weapon: Weapon, opts: AttackModOpts, cat: Catalogue): { cible: Cible; solde: number } | null {
  const val = combatValue(attacker, opts.kind, weapon, cat);
  const m = attackModifiers(attacker, target, weapon, opts, cat);
  const targetVal = finite(val + combineMods(m.mods, cat), NaN);
  if (!Number.isFinite(targetVal)) return null;
  const cible = m.sources.reduce(avecSource, cibleDuJetDeCombat(targetVal, 'intermediaire', 0, getTestPolicy(cat), sommeDesModificateursDR(m.modsDR)));
  return { cible, solde: soldeDuTest(attacker, attackTestOf(attacker, weapon, opts.kind, { cat }), cible, cat).net };
}

const chancesDeToucher = ({ cible, solde }: { cible: Cible; solde: number }, cat: Catalogue): number =>
  probabiliteDeReussite(cible, getTestPolicy(cat), cat, { solde, dr: 0 });

/**
 * Probabilité de TOUCHER (0..1) d'une attaque, dérivée de la valeur cible RAW (base + modificateurs
 * plafonnés par `combineMods`, comme la résolution) : la réussite du Test à cette cible (`probabiliteDeReussite`).
 * PUR, sans dé.
 */
export function hitProbability(attacker: Combatant, target: Combatant, weapon: Weapon, opts: AttackModOpts, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  return attaque ? chancesDeToucher(attaque, cat) : NaN;
}

/**
 * Espérance de Blessures d'une attaque d'arme `attacker → target` (PUR, sans dé) : probabilité de
 * toucher × Blessures d'un coup MOYEN, au DR moyen ajusté de la psychologie de l'attaquant envers la cible
 * (`psychDRAdjust`, comme le DR du Test d'attaque). Les Blessures réelles passent par `woundsFromHit` (BE + PA à
 * la localisation « corps », qualités d'arme) — MÊME résolveur que le combat, Dégâts en plus des Talents compris.
 * LDB 21 l.27, l.41 ; CRB 021 l.9, l.71, l.632, l.676
 */
export function expectedDamage(attacker: Combatant, target: Combatant, weapon: Weapon, opts: AttackModOpts, cat: Catalogue = catalogueDuProcessus()): number {
  const attaque = attaqueAttendue(attacker, target, weapon, opts, cat);
  if (!attaque) return NaN;
  const { bf, passif } = forceDuPorteur(attacker, cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + AVG_DR + psychDRAdjust(attacker, target, cat)
    + talentDamageBonus(attacker, weapon, circonstancesDe(attacker, attaque.solde), cat), NaN);
  if (!Number.isFinite(totalDamage)) return NaN;
  return chancesDeToucher(attaque, cat) * safeWounds(weapon, target, totalDamage, attacker, cat);
}

export function safeWounds(weapon: Weapon, target: Combatant, totalDamage: number, attaquant: Combatant | undefined, cat: Catalogue): number {
  return finite(woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, attaquant, cat), 0);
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

/** K ≈ 3 Rounds : horizon de bénéfice d'un buff (borne le bénéfice marginal). */
export const HORIZON_DE_BENEFICE = 3;
/** Contexte de scoring d'UNE op : ennemi de référence (cible des buffs offensifs) + horizon de buff ; `drDOption` : les DR
 *  alloués à l'échelle du Sort, `MED_DR` sans lui ; `sourceSpellId` : le Sort dont l'op est l'effet, que juge `opSansObjet`. */
export interface OpEvalCtx { refEnemy: Combatant | null; horizon: number; catalogue?: Catalogue; drDOption?: number; sourceSpellId?: string }
/** Les DR que lisent les échelles sous `ctx`. */
export const drsAttendus = ({ drDOption = MED_DR }: Pick<OpEvalCtx, 'drDOption'>): DrsDuCtx => ({ ...DRS_MEDIANS, drDOption });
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

/** Composante de Projectile magique (flag `missile`, hors `GameOp`) : `Dégâts + BFM + DR moyen + option`, mitigée
 *  BE/PA selon `ignoreBE/ignorePA` (LDB 46 l.99-101), plancher 0. 0 si non-missile (ou pas de cible). */
function missileComponent(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx): number {
  const md = missileDamage(spell);
  if (!md) return 0;
  const bfm = finite(bonus(effectiveChar(caster, 'force-mentale', cat)), 0);
  let dmg = md.damage + bfm + AVG_DR + slBonus(drs, spell.damagePerSL);
  if (target) dmg -= (md.ignoreBE ? 0 : finite(bonus(effectiveChar(target, 'endurance', cat)), 0)) + (md.ignorePA ? 0 : bodyPA(target, cat));
  return Math.max(0, dmg);
}

/** Sortie BRUTE (Blessures, sans escompte de réussite) d'UNE op de DÉGÂTS (`wounds`/`reduceToZero`/
 *  `banish`) sur `target` ; 0 pour toute autre op. Gates de Groupe (`onlyGroups`) honorés ; `indice` : celui de la
 *  manœuvre qui joue l'op (`{indiceOf}`). */
function damageOpOutput(op: GameOp, caster: Combatant, target: Combatant | null, cat: Catalogue, drs: DrsDuCtx, indice: number | undefined = undefined): number {
  if (op.op === 'wounds') {
    if (target && op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    let dmg = finite(formulaExpectation(op.amount, caster, cat, target ?? GENERIC_DUMMY(cat), indice), 0) + slBonus(drs, op.perSL);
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
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = DRS_MEDIANS): number {
  let total = missileComponent(caster, target, spell, cat, drs);
  for (const op of spellOps(spell.effects, 'target')) total += damageOpOutput(op, caster, target, cat, drs);
  return total;
}

/**
 * MAL total qu'un sort inflige à UNE cible (Blessures-équivalent) : dégâts (`expectedSpellOutput`) PLUS la
 * menace des ÉTATS/contrôle hostiles posés sur la cible (op `condition`, `charMod<0`, `castPenalty`…). Sert
 * la PÉNALITÉ DE TIR AMI d'une ZdE (alliés couverts), SYMÉTRIQUE au mal fait aux ennemis — l'ancien calcul ne
 * comptait QUE les dégâts, donc une ZdE de CONTRÔLE/débuff n'avait aucune pénalité d'ami (l'IA KO ses alliés).
 * HORS `on:caster` (effets du lanceur, pas un mal à la cible) et hors escompte de réussite (l'appelant ×landProb).
 */
export function spellTargetHarm(caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue = catalogueDuProcessus(), drDOption: number = MED_DR): number {
  const { effects } = sortDecide(caster, spell, [target], { refEnemy: null, horizon: 1, catalogue: cat, drDOption });
  return missileComponent(caster, target, spell, cat, drsAttendus({ drDOption })) + harmOfOps(caster, target, spellOps(effects, 'target'), cat, undefined, drDOption);
}

/** Ce que l'IA compte, en Blessures-équivalent, d'une Corruption à qui la reçoit (`recoitLaCorruption`). */
const MENACE_DE_LA_CORRUPTION = 2.5;

/** MAL des ops `ops` de `caster` sur UNE cible (Blessures-équivalent) : leurs Dégâts et la menace de leur contrôle hostile ;
 *  `indice` : celui de la manœuvre qui les joue (`{indiceOf}`). Lu par `spellTargetHarm` et par l'estimation d'une touche
 *  de manœuvre. */
export function harmOfOps(caster: Combatant, target: Combatant, ops: readonly GameOp[], cat: Catalogue, indice: number | undefined = undefined, drDOption: number = MED_DR): number {
  let harm = 0;
  for (const op of ops) {
    if (opIsDamage(op)) harm += damageOpOutput(op, caster, target, cat, drsAttendus({ drDOption }), indice);
    else if (opIsHostileControl(op, cat)) harm += opValue(op, caster, target, { refEnemy: null, horizon: 1, catalogue: cat, drDOption });
    else if (op.op === 'corruptionExposure' && op.easeSteps === undefined && recoitLaCorruption(target, cat)) harm += MENACE_DE_LA_CORRUPTION;
  }
  return harm;
}

/** Les Blessures qu'un soin des `ops` rendrait à `subject` au-delà de celles qui lui manquent. */
export function soinPerdu(ops: readonly GameOp[], subject: Combatant, cat: Catalogue): number {
  const rendues = ops.reduce((n, op) => n + (op.op === 'heal' ? finite(formulaExpectation(op.amount, subject, cat, subject), 0) : 0), 0);
  return Math.max(0, rendues - missingWounds(subject));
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
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops`, connue de la manœuvre ; `drs` : les DR que
 *  lisent ses échelles ; `rng` : ses dés. */
export function cloneSousLesOps(c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), drs: DrsDuCtx = {}, rng: RNG = makeRNG(GRAINE_DU_CLONE)): Combatant {
  const clone = structuredClone(c);
  applyOps(clone, [...ops], { idNeuf: fabriqueLocale('simulation'), caster: c, auteurId: c.id, rng, source, catalogue: cat, onTempsDeMaladie: () => {}, ...drs });
  return clone;
}

/** Bénéfice MARGINAL d'un buff de combat sur `subject` (générique, AUCUNE liste de carac) : `horizon ×
 *  Δ(meilleure EV d'attaque AVEC l'op − SANS)`. Un buff qui n'améliore pas le combat → ≈0 → non lancé. */
function marginalBuff(subject: Combatant, op: GameOp, ctx: OpEvalCtx, cat: Catalogue): number {
  const before = bestAttackEV(subject, ctx.refEnemy, cat);
  const after = bestAttackEV(cloneSousLesOps(subject, [op], undefined, cat, drsAttendus(ctx)), ctx.refEnemy, cat);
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

/**
 * Valeur (≥0, échelle « Blessures-équivalent ») d'UNE op pour le camp du lanceur, `subject` = la cible
 * effective de l'op (un ennemi pour les dégâts/contrôle, un allié/soi pour soin/buff). EXHAUSTIF par
 * classification : ce que l'op chiffre (`opChiffree`), sinon un forfait signé de sa polarité
 * (`opIsBeneficial`/`opIsHostileControl`), jamais un défaut faux silencieux.
 */
export function opValue(op: GameOp, caster: Combatant, subject: Combatant, ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  return opChiffree(op, caster, subject, ctx) ?? (opIsBeneficial(op, cat) || opIsHostileControl(op, cat) ? 2 : 0);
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
      return damageOpOutput(op, caster, subject, cat, drs);
    // SOIN — sur un allié/soi (plafonné aux PB manquants) ; `perSL` estimé à `MED_DR`, comme les dégâts.
    case 'heal':
      return Math.min(finite(formulaExpectation(op.amount, caster, cat, subject), 0) + slBonus(drs, op.perSL), op.perdues ? blessuresDExposition(subject, op.perdues) : missingWounds(subject));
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
    case 'gainAdvantage': case 'topUpAdvantage': case 'grantFreeAttack': case 'polymorph':
      return marginalBuff(subject, op, ctx, cat);
    // CONTRÔLE hostile.
    case 'condition':
      etatExige(op.id.id, cat);
      return entreeDe('etats', op.id.id, cat)?.aiThreat ?? 1;
    case 'testMod':
      return op.amount < 0 ? Math.abs(op.amount) / 10 : 0;
    case 'blessureCritique':
      return 4;
    case 'castPenalty': case 'interruptFocus': case 'suffocate': case 'damageArmour': case 'damageWornGear':
      return 2.5;
    case 'corruption':
      return recoitLaCorruption(subject, cat) && formulaExpectation(op.amount, caster, cat, subject) !== 0 ? MENACE_DE_LA_CORRUPTION : 0;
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
    default:
      return null;
  }
}

/** La probabilité, déterministe, que le Sort `spell` de `caster` passe les Tests que sa cible lui oppose : celui de Contact
 *  (`testDuContact`), la Capacité de Combat du lanceur contre la meilleure de la CC et de l'Agilité de la cible, ou seule
 *  quand il est simple ; et la résistance de la cible (`opposed`), une chance sur deux tant que sa garde est ouverte, comme à
 *  `openCastOpposition`. LDB 46 l.103-105 ; #6035 */
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  return chanceDeToucher(spell, caster, target, cat) * (resisteAuSort(spell, caster, target, cat) ? 0.5 : 1);
}

function resisteAuSort({ opposed }: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): boolean {
  return !!opposed && (!opposed.garde || !target || evalCondition(opposed.garde, combatConditionCtx(target, { caster, catalogue: cat }), cat));
}

function chanceDeToucher(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const test = target && testDuContact(caster, target, spell, cat);
  if (!test) return 1;
  const cc = effectiveChar(caster, 'capacite-de-combat', cat);
  const defense = Math.max(effectiveChar(target, 'capacite-de-combat', cat), effectiveChar(target, 'agilite', cat));
  return Math.max(0.1, Math.min(0.95, test === 'simple' ? cc / 100 : 0.5 + (cc - defense) / 200));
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
  const surSesCibles = spellOps(parCible, 'target');
  for (const s of sujets) {
    const sonCamp = !effectivelyHostile(caster, s);
    for (const op of surSesCibles) if (!sonCamp || !hostile(op)) raw += opValue(op, caster, s, opCtx);
  }
  for (const op of spellOps(parCible, 'caster')) if (!hostile(op)) raw += opValue(op, caster, caster, opCtx);
  return raw;
}

/** Les effets `flow` tels qu'une cible `sujet` désignée par `caster` les reçoit : ses choix tranchés, chaque `si` réduit à la
 *  branche qu'il joue. */
const effetsSurLaDesignee = (caster: Combatant, flow: FlowDeSort, sujet: Combatant, ctx: OpEvalCtx): FlowDeSort => {
  const cat = catalogueDu(ctx);
  const cc = combatConditionCtx(sujet, { ...drsAttendus(ctx), caster, catalogue: cat });
  return reecrireFlow(garanti(effetsDecides(caster, flow, [sujet], ctx), 'repartition', 'effets sur la cible désignée'),
    (n) => (n.kind === 'si' ? (evalCondition(n.condition, cc, cat) ? n.alors : n.sinon) ?? EMPTY_FLOW : n));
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
  return Math.floor(valeurSansTirage(n.nombre ?? 0, referent, cat) + quantiteParDR(n.parDR, drs, referent, cat));
}

/** Valeur des désignations d'une répartition parmi `sujets` : la somme des meilleures valeurs marginales, chacune jugée sur la
 *  cible telle que les précédentes la laissent. */
function valeurDeLaRepartition(caster: Combatant, n: NoeudDeRepartition<unknown> & { effets: FlowDeSort }, sujets: readonly Combatant[], ctx: OpEvalCtx): number {
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const total = nombreDeDesignations(n, drs, caster, cat);
  let restants = sujets.filter((s) => !n.parmi || evalCondition(n.parmi, combatConditionCtx(s, { ...drs, caster, catalogue: cat }), cat));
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

/** Les effets `flow`, chaque nœud `choix` réduit à la meilleure de ses options admises. */
function effetsDecides<F extends FlowDeSort>(caster: Combatant, flow: F | undefined, sujets: readonly Combatant[], ctx: OpEvalCtx): F | undefined {
  return flow && reecrireFlow(flow as FlowDeSort, (n) => (n.kind === 'choix'
    ? meilleureOption(caster, optionsAdmises(n.options, caster, sujets[0], catalogueDu(ctx)), (o) => o.flow, sujets, ctx).flow ?? EMPTY_FLOW
    : n)) as F;
}

/** Le sort `spell` sous les décisions de `caster` sur `sujets` (`effetsDecides`). */
const sortDecide = (caster: Combatant, spell: SpellData, sujets: readonly Combatant[], ctx: OpEvalCtx): SpellData =>
  ({ ...spell, effects: effetsDecides(caster, spell.effects, sujets, ctx) });

/**
 * Valeur d'un SORT lancé à `placement` : `(Σ_op opValue + composante missile) × landProb ×
 * oppositionDiscount`. Route chaque op par son `on` (`caster` → le lanceur ; `target` → le(s) sujet(s)
 * du placement). Pour une ZdE, somme sur `covered`. PUR, déterministe.
 */
export function spellActionValue(caster: Combatant, spell: SpellData, placement: SpellPlacement, ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  const opCtx: OpEvalCtx = { ...ctx, catalogue: cat, sourceSpellId: spell.id };
  const targetSubjects = placement.kind === 'self' ? [caster]
    : placement.kind === 'unit' ? [placement.subject]
      : placement.covered;
  const projectile = targetSubjects.reduce((n, s) => n + (effectivelyHostile(caster, s) ? missileComponent(caster, s, spell, cat, drsAttendus(ctx)) : 0), 0);
  const raw = projectile + valeurDesEffets(caster, effetsDecides(caster, spell.effects, targetSubjects, opCtx), targetSubjects, opCtx);
  const primary = targetSubjects[0] ?? null;
  return raw * ctx.landProb * oppositionDiscount(spell, caster, primary, cat);
}

/** Valeur NETTE d'une ZdE qui couvre `adverses` et `siens`, le lanceur compris : un Sort offensif vaut ce qu'il fait aux
 *  premiers, moins le mal fait aux seconds (`spellTargetHarm`, `FRIENDLY_FIRE_AVERSION`) ; un Sort bénéfique vaut ce qu'il
 *  fait aux siens. */
export function valeurNetteDeZone(caster: Combatant, spell: SpellData, adverses: Combatant[], siens: Combatant[], ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  if (!spellIsOffensive(spell, cat)) return spellActionValue(caster, spell, { kind: 'area', covered: siens }, ctx);
  const decide = sortDecide(caster, spell, adverses, ctx);
  const tirAmi = siens.reduce((n, a) => n + ctx.landProb * finite(spellTargetHarm(caster, a, decide, cat, ctx.drDOption), 0), 0);
  return spellActionValue(caster, decide, { kind: 'area', covered: adverses }, ctx) - FRIENDLY_FIRE_AVERSION * tirAmi;
}
