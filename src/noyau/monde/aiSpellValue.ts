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
import { Combatant, Weapon, sommeDesModificateursDR, type Difficulty, type EffectSource } from '../../engine/types';
import { bonus, effectiveChar, forceDuPorteur } from '../../engine/characteristics';
import { armourPhysiqueAt } from '../../engine/armourBypass';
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
} from '../../engine/combat';
import { talentDamageBonus } from '../../engine/combatFeatures/dispatch';
import { armeSousLaConsequence, effectiveWeaponDamage, supplementDeLaFrappe } from '../../engine/weaponDamage';
import { gabaritDObjet, profilDArmeDuGabarit } from '../../engine/items';
import { missileDamage } from '../../engine/magic';
import {
  formulaExpectation,
  opSansObjet,
  type Formula,
  type GameOp,
  type OpsCtx,
  demandesDeDes,
  applyOps,
} from '../../engine/ops';
import { slBonus, valeurAuxDes, type DrsDuCtx } from '../../engine/formule';
import { memoParIdentite } from '../../lib/memoParIdentite';
import {
  totalDuDe,
  type DiceSpec,
} from '../../engine/dice';
import {
  probabiliteDeReussite,
  cibleDuJetDeCombat,
  cibleDuTest,
  bumpSL,
  evaluateTest,
  avecSource,
  type Cible,
} from '../../engine/tests';
import { issueDeMarge } from '../../engine/issueDeTest';
import { soldeDuTest } from '../../engine/reverseToken';
import { getTestPolicy } from '../../engine/testPolicy';
import { groupMatch, groupesDe } from '../../engine/groups';
import { testDuContact } from '../../engine/sortDeContact';
import {
  evalCondition,
  issuesDuFlow,
  spellOps,
  walkFlow,
  type Flow,
  type BrancheOuverte,
  type FlowTest,
  type NoeudABranches,
} from '../../engine/flowCore';
import { jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { chanceInterdite, effectiveSkillCharKey, rawCombatTestBase, testValue } from '../../engine/skills';
import { valeurDeLaReserve } from '../../engine/talentEffects';
import { psychResolution } from '../../engine/psychology';
import { elanDe, poserLElan } from '../../engine/elan';
import { prixSurLElan } from '../../engine/creatureAttacks';
import { GENERIC_DUMMY, opIsBeneficial, opIsDamage, opIsHostileControl, spellIsOffensive } from '../../engine/polariteDesOps';
import { combatConditionCtx } from '../combat/flowEval';
import { adversairesEngages } from '../combat/surnombre';
import { adversairesADesigner } from './combatGeometry';
import type { Scene } from './scene';
import { vehiculeDeBord } from './shipPostes';
import { combatTestPenalty, drDesEffets, etatExige, isOutOfAction } from '../../engine/conditions';
import { effectivelyHostile } from '../../engine/relations';
import { RefIrresoluble, spawnEnemy } from './spawn';

type SpellData = EntreeDuDataset<'spells'>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** DR moyen prudent injecté dans l'espérance d'une touche (l'espérance d'un DR ≥ 0 sur une réussite). */
const AVG_DR = 1;
/** DR MÉDIAN supposé pour l'échelle « +N DR » d'une op de sort scorée hors jet (PerSL), quel que soit le Test qu'elle lit. */
const MED_DR = 2;
/** Les DR que reçoit `applyOps`, celui de l'auteur compris (`OpsCtx.jetDeLAuteur`). */
type DrsDesOps = Pick<OpsCtx, 'issue' | 'drDIncantation' | 'drDOption' | 'jetDeLAuteur'>;
const drsMedians = memoParIdentite((cat: Catalogue) => {
  const policy = getTestPolicy(cat);
  const jet = evaluateTest(50 - 10 * MED_DR, cibleDuTest(50, undefined, 0, policy), undefined, policy, cat);
  return { issue: issueDeMarge(MED_DR), drDIncantation: MED_DR, drDOption: MED_DR, jetDeLAuteur: { ...bumpSL(jet, MED_DR - jet.sl, policy), teste: { characteristic: 'capacite-de-combat' } } } satisfies DrsDesOps;
});
/** Aversion au TIR AMI d'une ZdE : blesser/incapaciter un allié pèse FOIS-CECI un gain ennemi équivalent
 *  (>1 → l'IA ne nuke jamais son camp pour un gain marginal). Ressenti, latitude IA. */
const FRIENDLY_FIRE_AVERSION = 2;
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
  return chancesDeToucher(attaque, cat) * blessuresDUneTouche(attacker, target, weapon, attaque.solde, cat);
}

/** Les Blessures d'un coup MOYEN qui touche, son jet au solde d'Avantage `solde` ; NaN sans Dégâts lisibles. */
function blessuresDUneTouche(attacker: Combatant, target: Combatant, weapon: Weapon, solde: number, cat: Catalogue): number {
  const { bf, passif } = forceDuPorteur(attacker, cat);
  const totalDamage = finite(effectiveWeaponDamage(weapon, { bf: Number.isFinite(bf) ? bf : 0, passif }, cat) + AVG_DR + psychDRAdjust(attacker, target, cat)
    + talentDamageBonus(attacker, weapon, circonstancesDe(attacker, solde, weapon), cat), NaN);
  return Number.isFinite(totalDamage) ? safeWounds(weapon, target, totalDamage, attacker, cat) : NaN;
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
export interface OpEvalCtx { refEnemy: Combatant | null; horizon: number; catalogue?: Catalogue; drDOption?: number; sourceSpellId?: string;
  /** Les combattants de la bataille, d'où une manœuvre tire ceux qu'elle fait frapper et ses adversaires Engagés. #7491 */
  combatants?: readonly Combatant[];
  /** La scène du combat, où se mesurent les adversaires qu'une manœuvre désigne. HEPG 30 */
  scene?: Scene | null }
/** Les DR que lisent les échelles sous `ctx`. */
const drsAttendus = ({ drDOption = MED_DR, catalogue }: Pick<OpEvalCtx, 'drDOption' | 'catalogue'>): DrsDesOps => ({ ...drsMedians(catalogueDu({ catalogue })), drDOption });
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
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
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
  return missileComponent(caster, target, spell, cat, drsAttendus({ drDOption, catalogue: cat })) + harmOfOps(caster, target, spellOps(spell.effects, 'target'), cat, undefined, drDOption);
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

/** Clone PROFOND de `c` avec `ops` appliquées (charMod/augment/octroi/pose…) — déterministe, chaque dé demandé lu à sa
 *  face `naturel`, la moyenne par défaut. Sert au BÉNÉFICE MARGINAL d'un buff (delta réel de l'EV d'attaque) et à la frappe espérée
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops`, connue de la manœuvre ; `drs` : les DR que
 *  lisent ses échelles. */
export function cloneSousLesOps(
  c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), drs: DrsDesOps = {},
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
  const after = bestAttackEV(cloneSousLesOps(subject, [op], undefined, cat, drsAttendus(ctx)), ctx.refEnemy, cat);
  return ctx.horizon * Math.max(0, after - before);
}

/** Le DR que ses effets actifs ajoutent à la meilleure défense de `c`. CRB 021 l.9 */
const drDeDefense = (c: Combatant, cat: Catalogue): number =>
  Math.max(...(['esquive', weaponSkillId('melee')] as const).map((skill) => sommeDesModificateursDR(drDesEffets(c, { skill }, cat))));

/** Le bénéfice du bonus `op` aux Tests de `subject`, sur ses Rounds, l'horizon d'un buff au plus : l'EV d'attaque qu'il lui donne,
 *  et celle qu'il retire à l'ennemi de référence, dont chaque DR de défense baisse la chance de toucher (`chanceOpposee`). */
function gainDuBonusAuxTests(subject: Combatant, op: Extract<GameOp, { op: 'testMod' }>, ctx: OpEvalCtx, cat: Catalogue): number {
  const rounds = op.jusquALaFinDuProchainTour ? 1 : finite(op.durationRounds === undefined ? NaN : formulaExpectation(op.durationRounds, subject, cat, subject), ctx.horizon);
  const horizon = Math.min(ctx.horizon, Math.max(0, rounds));
  const avec = cloneSousLesOps(subject, [op], undefined, cat, drsAttendus(ctx));
  const defense = ctx.refEnemy ? (chanceOpposee(10 * drDeDefense(avec, cat), 10 * drDeDefense(subject, cat)) - 0.5) * bestAttackEV(ctx.refEnemy, subject, cat) : 0;
  return horizon * (Math.max(0, bestAttackEV(avec, ctx.refEnemy, cat) - bestAttackEV(subject, ctx.refEnemy, cat)) + Math.max(0, defense));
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
    case 'gainAdvantage': case 'topUpAdvantage': case 'grantFreeAttack':
      return marginalBuff(subject, op, ctx, cat);
    // CONTRÔLE hostile.
    case 'condition':
      etatExige(op.id.id, cat);
      return entreeDe('etats', op.id.id, cat)?.aiThreat ?? 1;
    case 'testMod':
      return op.amount < 0 ? Math.abs(op.amount) / (op.unite === 'dr' ? 1 : 10) : gainDuBonusAuxTests(subject, op, ctx, cat);
    case 'beginPsych': {
      const echec = psychResolution(op.type.id, cat).failCondition;
      return echec ? entreeDe('etats', echec, cat)?.aiThreat ?? 1 : null;
    }
    case 'blessureCritique': case 'fracturer':
      return 4;
    case 'castPenalty': case 'suffocate': case 'damageArmour': case 'damageWornGear':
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
    case 'endTransform':
      return 0;
    default:
      return null;
  }
}

/** La chance approchée qu'un camp testant `sienne` l'emporte sur un camp testant `adverse`. */
const chanceOpposee = (sienne: number, adverse: number): number =>
  (Number.isFinite(sienne) && Number.isFinite(adverse) ? Math.max(0.1, Math.min(0.95, 0.5 + (sienne - adverse) / 200)) : 0.5);

/** La chance approchée qu'un coup de `auteur` passe la meilleure défense de `cible`. LDB 46 l.103-105 */
const chanceEnMelee = (auteur: Combatant, cible: Combatant, cat: Catalogue): number =>
  chanceOpposee(effectiveChar(auteur, 'capacite-de-combat', cat), Math.max(effectiveChar(cible, 'capacite-de-combat', cat), effectiveChar(cible, 'agilite', cat)));

/** La chance que le Test `ft` de `jeteur`, sous l'auteur du Flow, soit réussi : au DR exigé (`probabiliteDeReussite`), ou, opposé
 *  à l'auteur, approchée (`chanceOpposee`). */
function chanceDuTest(ft: FlowTest, jeteur: Combatant, auteur: Combatant, difficulty: Difficulty, cat: Catalogue): number {
  if (ft.opposed) {
    const { attacker, attackerSkill } = ft.opposed;
    return chanceOpposee(testValue(jeteur, ft, undefined, cat), testValue(auteur, { characteristic: attacker, skill: attackerSkill }, undefined, cat));
  }
  const penalite = combatTestPenalty(jeteur, { characteristic: effectiveSkillCharKey(jeteur, ft, undefined, cat) }, cat) + elanDuTestDeCombat(jeteur, ft, cat).reduce((n, l) => n + l.value, 0);
  const accordes = (ft.bonusSL ?? []).filter(({ when }) => !when || evalCondition(when, combatConditionCtx(jeteur, { caster: auteur, catalogue: cat }), cat)).reduce((n, { dr }) => n + dr, 0);
  const policy = getTestPolicy(cat);
  return probabiliteDeReussite(cibleDuTest(rawCombatTestBase(jeteur, ft, undefined, cat), difficulty, penalite, policy, accordes), policy, cat, undefined, ft.requireSL ?? 0);
}

/** L'automate paie-t-il de la Chance d'`auteur` la branche `oui` du choix `n` joué sur `cible` : il en a les `points`, et la
 *  valeur mesurée de `oui`, ce qui nuit aux siens en moins, passe celle de `non`. Un héros la garde à son joueur. #7492 ; LDB 17 l.21 */
export function vautSaChance(n: Pick<Extract<Flow, { kind: 'choix' }>, 'oui' | 'non'>, points: number, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): boolean {
  if ((auteur.kind === 'heros' && !auteur.aiControlled) || valeurDeLaReserve(auteur, 'fortune') < points || chanceInterdite(auteur, undefined, cat)) return false;
  const adversaires = [cible, ...adversairesEngages({ active: auteur, battle: { combatants: plateau.combatants ?? [] } }, cat), ...(plateau.combatants ?? [])];
  const ctx: OpEvalCtx = { ...plateau, catalogue: cat, refEnemy: adversaires.find((c) => effectivelyHostile(auteur, c) && !isOutOfAction(c, cat)) ?? null, horizon: HORIZON_DE_BENEFICE };
  const mesure = valeurDUneOp(auteur, ctx);
  const valeur = (flow: Flow | undefined): number => (flow ? issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow }] }, auteur, cible, elan, cat, plateau) : [])
    .reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + (o.op.op === 'grantFreeAttack' || opChiffree(o.op, auteur, o.sujet, ctx) !== null ? mesure({ ...o, defavorable: true }) : 0), 0), 0);
  return valeur(n.oui) > valeur(n.non);
}

/** Les branches que l'IA attend d'un nœud du Flow d'`auteur` joué sur `cible` : la Condition jugée, le Test à sa chance, la
 *  branche `oui` d'un choix que ses `elan` paient, ou que sa Chance paie (`vautSaChance`), et qui n'exige aucun autre
 *  prix, sinon `non`. #7491 */
function branchesAttendues(n: Exclude<NoeudABranches, { kind: 'pourChaque' }>, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): BrancheOuverte[] {
  if (n.kind === 'choix') {
    const points = n.cout?.points ?? 0;
    const paye = !n.prix && typeof points === 'number' && (n.cout?.en === 'fortune' ? vautSaChance(n, points, auteur, cible, elan, plateau, cat) : points <= elan);
    return [{ flow: paye ? n.oui : n.non, poids: 1 }];
  }
  const cc = combatConditionCtx(cible, { caster: auteur, catalogue: cat });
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
type PlateauDeLIA = Pick<OpEvalCtx, 'combatants' | 'scene'>;

/** Les adversaires que le nœud `pourChaque` `n` d'`auteur` atteint : les Engagés, ou les meilleurs que son choix désigne
 *  (`parValeurAttendue`), au DR médian. HEP 30 ; HEPG 30 */
function visesParLeNoeud(n: Extract<Flow, { kind: 'pourChaque' }>, auteur: Combatant, { combatants = [], scene = null }: PlateauDeLIA, cat: Catalogue): Combatant[] {
  if (typeof n.qui !== 'object') return adversairesEngages({ active: auteur, battle: { combatants } }, cat).filter((c) => !isOutOfAction(c, cat));
  const { nombre, portee, ...qui } = n.qui.auChoix;
  const quantite = (f: Formula): number => Math.max(0, Math.round(valeurAuxDes(f, auteur, (de) => totalDuDe(de, de.n * (de.sides + 1) / 2), cat, undefined, undefined, undefined, undefined, drsMedians(cat))));
  const designables = adversairesADesigner({ scene, combatants, fumees: [] }, auteur, { ...qui, portee: portee === undefined ? undefined : quantite(portee) }, cat);
  return parValeurAttendue(n.faire, auteur, designables, { catalogue: cat, combatants, scene }).slice(0, quantite(nombre));
}

/** Les `candidats` de la meilleure à la moins bonne valeur attendue du sous-Flow `faire` d'`auteur` joué contre chacun. */
export function parValeurAttendue(faire: Flow, auteur: Combatant, candidats: readonly Combatant[], ctx: Pick<OpEvalCtx, 'catalogue' | 'combatants' | 'scene'>): Combatant[] {
  const cat = catalogueDu(ctx);
  return candidats.map((c) => {
    const mesure = valeurDUneOp(auteur, { ...ctx, refEnemy: c, horizon: HORIZON_DE_BENEFICE });
    const issues = issuesDeLaManoeuvre({ effects: [{ on: 'victime', flow: faire }] }, auteur, c, elanDe(auteur), cat, ctx);
    return { c, valeur: issues.reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + mesure(o), 0), 0) };
  }).sort((x, y) => y.valeur - x.valeur).map(({ c }) => c);
}

/** Ce que l'IA attend de la manœuvre `def` jouée par `auteur` sur `cible` (lui-même sur soi), `elan` lui restant une fois le
 *  prix payé : chaque issue, à sa chance ; `plateau`, d'où `pourChaque` tire les adversaires Engagés ou désignés. #7491 */
export function issuesDeLaManoeuvre(def: { readonly effects?: readonly { readonly on?: NonNullable<ManeuverDef['effects']>[number]['on']; readonly flow: Flow }[] }, auteur: Combatant, cible: Combatant, elan: number, cat: Catalogue, plateau: PlateauDeLIA = {}): { poids: number; ops: OpAttendue[] }[] {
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
      ? [{ flow: { kind: 'sequence', etapes: visesParLeNoeud(n, auteur, plateau, cat).map((c) => contre(c, n.faire)) }, poids: 1 }]
      : branchesAttendues(n, auteur, sousFlow.get(n) ?? vise, elan, plateau, cat)));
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
export function valeurDeLaManoeuvre(def: ManeuverDef, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number; indice?: number }): number {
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
function attenduDeLaManoeuvre(def: ManeuverDef, auteur: Combatant, cibles: readonly Combatant[], elan: number, ctx: OpEvalCtx, mesure: (o: OpAttendue) => number): number {
  const cat = catalogueDu(ctx);
  return cibles.reduce((total, cible) => total + (def.defense && def.stat ? chanceEnMelee(auteur, cible, cat) : 1)
    * issuesDeLaManoeuvre(def, auteur, cible, elan, cat, ctx).reduce((n, { poids, ops }) => n + poids * ops.reduce((m, o) => m + mesure(o), 0), 0), 0);
}

/** Le tort attendu (`harmOfOps`) que la manœuvre `def` d'`auteur` fait à ceux des siens qu'elle atteint parmi `cibles`, hors
 *  de lui-même. CRB 115 l.374 */
function tortAuxSiens(def: ManeuverDef, auteur: Combatant, cibles: readonly Combatant[], ctx: OpEvalCtx & { elan: number; indice?: number }): number {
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
export function oppositionDiscount(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  return chanceDeToucher(spell, caster, target, cat) * (resisteAuSort(spell, caster, target, cat) ? 0.5 : 1);
}

function resisteAuSort({ opposed }: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): boolean {
  return !!opposed && (!opposed.garde || !target || evalCondition(opposed.garde, combatConditionCtx(target, { caster, catalogue: cat }), cat));
}

function chanceDeToucher(spell: SpellData, caster: Combatant, target: Combatant | null, cat: Catalogue): number {
  const test = target && testDuContact(caster, target, spell, cat);
  if (!test) return 1;
  return test === 'simple' ? Math.max(0.1, Math.min(0.95, effectiveChar(caster, 'capacite-de-combat', cat) / 100)) : chanceEnMelee(caster, target, cat);
}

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
  const tgtOps = spellOps(spell.effects, 'target');
  let raw = 0;
  // Par sujet : DÉGÂTS (Projectile + ops de dégâts) via `expectedSpellOutput` (couverture réelle d'une
  // ZdE = Σ sur les couverts) + valeur des ops NON-dégât « à la cible » (contrôle/soin/buff). Une op de dégât ou
  // de contrôle hostile qui frappe le camp du lanceur (lui-même compris) est un coût : jamais comptée comme un gain. #6035
  for (const s of targetSubjects) {
    const sonCamp = !effectivelyHostile(caster, s);
    if (!sonCamp) raw += expectedSpellOutput(caster, s, spell, cat, drsAttendus(ctx));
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

/** Valeur NETTE d'une ZdE qui couvre `adverses` et `siens`, le lanceur compris : un Sort offensif vaut ce qu'il fait aux
 *  premiers, moins le mal fait aux seconds (`spellTargetHarm`, `FRIENDLY_FIRE_AVERSION`) ; un Sort bénéfique vaut ce qu'il
 *  fait aux siens. */
export function valeurNetteDeZone(caster: Combatant, spell: SpellData, adverses: Combatant[], siens: Combatant[], ctx: SpellEvalCtx): number {
  const cat = catalogueDu(ctx);
  if (!spellIsOffensive(spell, cat)) return spellActionValue(caster, spell, { kind: 'area', covered: siens }, ctx);
  const tirAmi = siens.reduce((n, a) => n + ctx.landProb * finite(spellTargetHarm(caster, a, spell, cat, ctx.drDOption), 0), 0);
  return spellActionValue(caster, spell, { kind: 'area', covered: adverses }, ctx) - FRIENDLY_FIRE_AVERSION * tirAmi;
}
