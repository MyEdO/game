/** Ce que l’automate mesure sans juger : mitigation, issues, durées. */
import { lierLesTirages, passagesDuFlow } from '../../engine/tiragesDeFlow';
import { isEngin } from '../../engine/structures';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { Combatant, Weapon, sommeDesModificateursDR, type HitLocation, type EffectSource, DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { armourPhysiqueAt, bypassedAP, type ArmourBypass } from '../../engine/armourBypass';
import { castInfo } from '../../engine/canauxDeMagie';
import { castLandProbability, degatsDuProjectile, sortDuProjectile, sourceDesDegatsDuSort } from '../../engine/testDeMagie';
import { focalisationTestee, missileDamage, toucheParLIncantation } from '../../engine/magic';
import { bonusDeMiracle, estUnMiracle, bonusContreLesDegats, type SourceDeDegats } from '../../engine/mitigation';
import { overcastSourceOf } from '../../engine/overcast';
import { formulaExpectation, type Formula } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import { demandesDeDes } from '../../engine/faitsDOp';
import { applyOps } from '../../engine/ops';
import { requiredTerrains } from '../../engine/ops/passifs';
import { caracDuCombattant, slBonus, valeurAuDR, type DrsDuCtx, valeurAuxDes } from '../../engine/formule';
import { totalDuDe, type DiceSpec } from '../../engine/dice';
import { groupMatch, groupesDe } from '../../engine/groups';
import { EMPTY_FLOW, flowPorteUneOp, spellOps, type Flow, walkFlow, type TriggeredEffect } from '../../engine/flowCore';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';
import { reecrireFlow } from '../../engine/marcheDuFlux';
import { GENERIC_DUMMY } from '../../engine/polariteDesOps';
import { combatConditionCtx, projectileFrappe } from '../combat/flowEval';
import type { faitsDuLieu } from '../faitsDuLieu';
import { propulsionEnJeu, ventSurLaCoque } from '../conseilDeBord';
import { shipManeuverParams } from '../shipManeuver';
import { objetViseDOffice, type ObjetVise } from '../../engine/items/usure';
import { objetsDuSort } from '../../engine/objetsDuSort';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { moveEnv } from './combatGeometry';
import { type Scene } from './scene';
import { type PartDeZone } from './zones';
import { distancesDeMarcheVers, placesAPortee, tileKey, type Pt, traverseeDe } from './path';
import { meleeReachTiles } from '../../engine/engagement';
import { echelleDe } from '../../geometry/grid';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { isActionLocked } from '../../engine/conditions';
import { drContreLeSortQuiVise } from '../../engine/porteeDUnTest';
import { estNavire, voieEnVigueur } from '../../engine/coque';
import { navalTestTypeDR } from '../../engine/navalTraits';
import { PSY } from '../../engine/psych/registry';
import { effectivePsychTraits, isFrenzied, isFrenzyCapable, isPsychImmune, sourceCombattant, vise } from '../../engine/psychology';
import { effectivelyHostile } from '../../engine/relations';
import { sourceSuspended } from '../../engine/suspension';
import { vuesDesAlliesAuContact } from '../triggeredEffects';
import { manqueDe, POIDS_DE_LINCANTATION, POIDS_DU_MOUVEMENT, testDePsy, testsDuCombat, tireAuRound, VALEUR_DUN_TEST } from './mesureDesOps';
import { effectiveMovement, mouvementDeVol } from '../../engine/encumbrance';
import { metresParPointDeMouvement } from '../../engine/movement';
import { sourcesDesGratuitesDArme } from '../refusDuTour';
import { AVG_DR, finite, uneFoisParFiche } from './chanceDeToucher';
import { aisance, chanceDuTest, drsMedians, MED_DR, testAttendu, type DrsDesOps } from './chanceDuTest';
import { saitNager } from '../../engine/nage';
import { deMoyen } from './invoquesAttendus';

export type SpellData = EntreeDuDataset<'spells'>;
export type FlowDeSort = Flow<unknown>;
export type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** Aversion au TIR AMI d'une ZdE : blesser/incapaciter un allié pèse FOIS-CECI un gain ennemi équivalent
 *  (>1 → l'IA ne nuke jamais son camp pour un gain marginal). Ressenti, latitude IA. */
export const FRIENDLY_FIRE_AVERSION = 2;

/** Ce que pèse pour `auteur` un mal fait à `c` : un gain chez l'ennemi, `FRIENDLY_FIRE_AVERSION` fois sa perte chez les autres. */
export const poidsDuMal = (auteur: Combatant, c: Combatant): number => (effectivelyHostile(auteur, c) ? 1 : -FRIENDLY_FIRE_AVERSION);

/**
 * Une cible est NEUTRALISÉE quand elle ne peut plus nuire : hors de combat, sous un État qui ne lui laisse que la fuite
 * (`isActionLocked`), ou pièce d'artillerie, que ses servants seuls rendent dangereuse.
 * À terre ou à 0 Blessure, elle se bat encore. LDB 16 l.35, l.52, l.113 ; LDB 18 l.15 ; CRB 038 l.9 ;
 * CRB 042 l.67, l.109, l.131
 */
export function isNeutralized(h: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return isOutOfAction(h, cat) || isActionLocked(h, cat) || isEngin(h);
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────
// Évaluateur de sort générique (op-driven)
// ─────────────────────────────────────────────────────────────────────────────────────────────────

/** K ≈ 3 Rounds : horizon de bénéfice d'un buff (borne le bénéfice marginal). */
export const HORIZON_DE_BENEFICE = 3;
/** Contexte de scoring d'UNE op : ennemi de référence (cible des buffs offensifs) + horizon de buff ; `drDOption` : les DR
 *  alloués à l'échelle du Sort, `MED_DR` sans lui ; `formeChoisie` : la forme retenue (`formesAuChoix`) ; `arrivee` : ce que
 *  vaut la meilleure case où une téléportation porte le lanceur ; `sourceSpellId` : le Sort dont l'op est l'effet, que juge `opSansObjet` ; `lieu` : le monde et le lieu des acteurs, que lisent ses Conditions ; `genre` : ce qui joue les effets, d'où l'option retenue d'un choix (`optionDeLAutomate`). */
export interface OpEvalCtx { refEnemy: Combatant | null; horizon: number; catalogue?: Catalogue; drDOption?: number; formeChoisie?: string; arrivee?: number; sourceSpellId?: string; lieu?: Lieu; genre?: EffectSource['kind'];
  /** Les combattants de la bataille, d'où une manœuvre tire ceux qu'elle fait frapper et ses adversaires Engagés. #7491 */
  combatants?: readonly Combatant[];
  /** La scène du combat, où se mesurent les adversaires qu'une manœuvre désigne. HEPG 30 */
  scene?: Scene | null;
  /** Un frappeur a-t-il encore l'Action que sa frappe lui prend (`sansAction`) ? Tous, sans elle. SWC 05 l.141 */
  aSonAction?: (c: Combatant) => boolean;
  /** L'arme de choc du véhicule de l'auteur contre sa cible (`armeDeChoc`), et les corps à relever là où l'effet invoque, sous la liste qu'en nomme son op (`summon.corps`), sans borne sans lui. SWC 05 l.73 ; LDB 50 l.94 */
  choc?: Weapon; corps?: ReadonlyMap<string, number>;
  /** Les effets que joue la venue de ce qu'invoque l'effet mesuré ; `unSeulOrdre` : l'effet ne lui laisse qu'un ordre. */
  auxInvoques?: readonly TriggeredEffect[];
  unSeulOrdre?: true;
  /** Une op d'avant a déjà compté ce que les Talents ajoutent au Miracle mesuré (`plusDeMiracle`). */
  miracleCompte?: boolean;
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
export type Lieu = ReturnType<typeof faitsDuLieu>;
/** Les DR que lisent les échelles sous `ctx`. */
export const drsAttendus = ({ drDOption = MED_DR, catalogue }: Pick<OpEvalCtx, 'drDOption' | 'catalogue'>): DrsDesOps => ({ ...drsMedians(catalogueDu({ catalogue })), drDOption });

/** Ce que vaut `f` pour `auteur`, la réserve lue sur `vehicule`, un dé à sa moyenne. EW 18 l.7-9 */
export const valeurAuVehicule = (f: Formula, auteur: Combatant, vehicule: Combatant, drs: DrsDuCtx, cat: Catalogue): number =>
  valeurAuxDes(f, { ...caracDuCombattant(auteur, cat), reserve: caracDuCombattant(vehicule, cat).reserve }, deMoyen, cat, undefined, undefined, undefined, undefined, drs);

/** `ctx`, toutes les ops comptées. */
export const toutLEffet = <C extends object>(ctx: C): C => ({ ...ctx, degatsSeuls: undefined });
/** Contexte de scoring d'UN sort lancé : ajoute la fiabilité d'incantation `landProb` (fournie). */
export interface SpellEvalCtx extends OpEvalCtx { landProb: number }
/** Qui un Projectile atteint au-delà de sa cible : les autres combattants de sa Zone, la cible du rebond suivant depuis
 *  `de`, hors de celles déjà touchées, et son Souffle. LDB 48 l.250 ; CRB 071 l.207 ; CRB 070 l.467 */
export interface SuitesDeLaTouche {
  voisins?: readonly Combatant[];
  rebond?: (de: Combatant, touchees: readonly string[]) => Combatant | undefined;
  /** Ce que vaut l'attaque de Souffle du sort centrée sur la cible (`valeurDeLaZone`). LDB 47 l.505 ; CRB 070 l.443 */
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
 *  (`degatsDuProjectile`), et ceux de son option, mitigés BE/PA selon `ignoreBE`/`bypass` (LDB 46 l.102-104), 1 Blessure au moins dès qu'il frappe,
 *  comme `evaluateMissile` (CRB 036 l.48). 0 si non-missile, ou si l'objet que le sort détruit n'est pas porté. */
export function missileComponent(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx): number {
  if (target && spell.cibleObjet && objetViseSur(caster, target, spell, cat)?.lieu !== 'surLui') return 0;
  return frappeDuProjectile(caster, target, spell, cat, drs);
}

/** Ce que le Projectile de `spell` fait à `target` qu'il frappe. */
function frappeDuProjectile(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
  const md = toucheParLIncantation(spell) ? missileDamage(spell, caster, cat, target ?? undefined) : null;
  if (!md || (target && !projectileFrappe(caster, spell, target, undefined, cat))) return 0;
  let dmg = degatsMoyensDuSort(caster, spell, md.damage, cat) + slBonus(drs, spell.damageParDR);
  if (target) dmg -= (md.ignoreBE ? 0 : finite(bonusContreLesDegats(target, cat, sourceDesDegatsDuSort(caster, spell, cat)), 0)) + mitigationDuCorps(target, md.bypass, cat);
  return Math.max(1, dmg) + plusDeMiracle(caster, target, spell, 'blessuresDeMiracle', cat);
}

/** L'objet de `target` que `spell` viserait d'office (`objetViseDOffice`). CRB 071 l.444 */
export const objetViseSur = (caster: Combatant, target: Combatant, spell: SpellData, cat: Catalogue): ObjetVise | undefined =>
  (spell.cibleObjet ? objetViseDOffice(objetsDuSort(caster, target, spell, drsMedians(cat), cat), frappeDuProjectile(caster, target, spell, cat) >= target.wounds.current) : undefined);

/** Ce que les Talents de `caster` ajoutent à `sort`, un Miracle, contre un autre que lui (`bonusDeMiracle`). LDB 10 l.552 ; CRB 021 l.316 */
const plusDeMiracle = (caster: Combatant, target: Combatant | null, sort: SpellData | undefined, champ: Parameters<typeof bonusDeMiracle>[1], cat: Catalogue): number =>
  (target?.id !== caster.id && estUnMiracle(sort?.id, cat) ? bonusDeMiracle(caster, champ, cat) : 0);

/** Sortie BRUTE (Blessures, sans escompte de réussite) d'UNE op de DÉGÂTS (`wounds`/`reduceToZero`/
 *  `banish`) sur `target` ; 0 pour toute autre op. Gates de Groupe (`onlyGroups`) honorés ; `indice` : celui de la
 *  manœuvre qui joue l'op (`{indiceOf}`) ; `stacks` : les pions de l'État qui la joue ; `miracleCompte` : une op d'avant a compté
 *  `plusDeMiracle`. */
export function damageOpOutput(op: GameOp, caster: Combatant, target: Combatant | null, cat: Catalogue, drs: DrsDuCtx, indice: number | undefined = undefined, sort: SpellData | undefined = undefined, stacks: number | undefined = undefined, miracleCompte = false): number {
  if (op.op === 'wounds') {
    if (target && op.onlyGroups && !op.onlyGroups.some((g) => groupMatch(g, groupesDe(target, cat), cat))) return 0;
    let dmg = finite(formulaExpectation(op.amount, caster, cat, target ?? GENERIC_DUMMY(cat), indice, stacks), 0) + slBonus(drs, op.parDR);
    // LDB 46 l.104
    if (op.projectile) return sort ? frappeDuProjectile(caster, target, sortDuProjectile(sort, op, dmg), cat, drs) : 0;
    const deMiracle = dmg > 0 && !miracleCompte;
    if (deMiracle) dmg += plusDeMiracle(caster, target, sort, 'degatsDeMiracle', cat);
    const source: SourceDeDegats = sort ? sourceDesDegatsDuSort(caster, sort, cat) : { types: [], magique: false, provenance: 'autre' };
    // `wounds` d'`applyOps` (`engine/ops/blessures.ts`) IGNORE BE+PA par DÉFAUT — on ne déduit que si explicitement `false`.
    if (target) dmg -= (op.ignoreTB === false ? finite(bonusContreLesDegats(target, cat, { ...source, types: [...source.types, ...(op.typeDeDegats ? [op.typeDeDegats.id] : [])] }), 0) : 0) + (op.ignoreAP === false || op.bypassArmour ? mitigationDuCorps(target, op.bypassArmour, cat) : 0);
    dmg = Math.max(op.min ?? 0, dmg);
    return dmg > 0 && deMiracle ? dmg + plusDeMiracle(caster, target, sort, 'blessuresDeMiracle', cat) : dmg;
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

/** Les ops « à la cible » des effets `effets` d'un sort ; s'il tue ou suspend la mort, celles seules que ses Conditions ouvrent contre `cible`. LDB 42 l.94, l.110 ; LDB 48 l.544 ; CRB 067 l.93, l.107 ; CRB 071 l.139 */
function opsSurLaCible(caster: Combatant, cible: Combatant, effets: FlowDeSort | undefined, cat: Catalogue, lieu?: Lieu): GameOp[] {
  const ops = spellOps(effets, 'target');
  if (!effets || !ops.some((o) => o.op === 'kill' || o.op === 'deathWard' || (o.op === 'wounds' && o.projectile))) return ops;
  return spellOps(reecrireFlow(effets, brancheOuverte(combatConditionCtx(cible, { caster, catalogue: cat }, lieu), cat)), 'target');
}

/** Le Flow joué par `auteur` sur `cible`, chaque valeur qu'il tire une fois liée à son espérance. MDG 79 l.164 */
export const tiragesAttendus = <F>(flow: F, auteur: Combatant, cible: Combatant | null, cat: Catalogue): F =>
  lierLesTirages(flow, (de) => Math.max(0, Math.round(finite(formulaExpectation(de, auteur, cat, cible ?? GENERIC_DUMMY(cat)), 0))));

/** Le sort de `caster` sur `cible`, ses tirages liés et chaque corps répété de ses effets joué autant de fois que l'attendent les DR
 *  `drs`. #6231 */
export function sortDeplie(caster: Combatant, sort: SpellData, cible: Combatant | null, cat: Catalogue, drs: DrsDuCtx): SpellData {
  if (!sort.effects) return sort;
  const spell = { ...sort, effects: tiragesAttendus(sort.effects, caster, cible, cat) };
  if (walkFlow(spell.effects, (n) => (n.kind === 'repeter' ? 'stop' : undefined))) return spell;
  return { ...spell, effects: reecrireFlow(spell.effects, (n) => (n.kind === 'repeter' ? { kind: 'sequence', etapes: passagesDuFlow(n, valeurAuDR(n.fois, caster, drs, cat)) } : n)) };
}

/** La branche qu'ouvre `cc` à un `si`, tout autre nœud tel quel. */
export const brancheOuverte = (cc: ConditionCtx, cat: Catalogue) => (f: FlowDeSort): FlowDeSort =>
  f.kind === 'si' ? (evalCondition(f.condition, cc, cat) ? f.alors : f.sinon ?? EMPTY_FLOW) : f;

/**
 * Sortie de DÉGÂTS BRUTE d'un sort (sans escompte de réussite) sur `target` : composante Projectile
 * (flag) + Σ des ops de dégâts à la cible. Réutilisé par `spellActionValue` (ZdE) et la sentinelle
 * « sort invisible ». `target` null = pas de mitigation (estimation prudente).
 */
export function expectedSpellOutput(caster: Combatant, target: Combatant | null, spell: SpellData, cat: Catalogue, drs: DrsDuCtx = drsMedians(cat)): number {
  let total = missileComponent(caster, target, spell, cat, drs);
  const { effects } = sortDeplie(caster, spell, target, cat, drs);
  let projectile = 0; // une seule branche du Flow émet
  let miracleCompte = false;
  for (const op of target ? opsSurLaCible(caster, target, effects, cat) : spellOps(effects, 'target')) {
    const sortie = damageOpOutput(op, caster, target, cat, drs, undefined, spell, undefined, miracleCompte);
    if (op.op === 'wounds' && sortie > 0) miracleCompte = true;
    if (op.op === 'wounds' && op.projectile) projectile = Math.max(projectile, sortie);
    else total += sortie;
  }
  return total + projectile;
}

/** Les faits que lisent les Conditions d'un effet après une frappe qui inflige `blessures` à `cible`. */
export const faitsDeLaFrappe = (blessures: number, cible: Combatant): Pick<OpEvalCtx, 'touche'> =>
  (blessures > 0 ? { touche: { woundsDealt: Math.min(Math.round(blessures), Math.max(0, cible.wounds.current)), blessuresRecues: Math.round(blessures) } } : {});

/** Les Blessures qu'un soin des `ops` rendrait à `subject` au-delà de celles qui lui manquent. */
export function soinPerdu(ops: readonly GameOp[], subject: Combatant, cat: Catalogue): number {
  const rendues = ops.reduce((n, op) => n + (op.op === 'heal' ? finite(formulaExpectation(op.amount, subject, cat, subject), 0) : 0), 0);
  return Math.max(0, rendues - manqueDe(subject));
}

/** Clone PROFOND de `c` avec `ops` appliquées (charMod/augment/octroi/pose…) — déterministe, chaque dé demandé lu à sa
 *  face `naturel`, la moyenne par défaut. Sert la force que des ops donnent ou ôtent (`forceEnCombat`) et la frappe espérée
 *  après une manœuvre sur soi gratuite ; `source` : l'entité qui joue `ops` ; `lancer` : les DR que lisent ses échelles, l'auteur
 *  et l'autre combattant, clonés eux aussi, les Rounds de l'effet, le lieu touché et les pions de l'État qui les joue. L'horloge de la copie part de 0. */
export function cloneSousLesOps(
  c: Combatant, ops: readonly GameOp[], source: EffectSource | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  { auteur, victime, rounds, location = 'corps', ...drs }: DrsDesOps & { formeChoisie?: string; auteur?: Combatant; victime?: Combatant; rounds?: number; location?: HitLocation; sourceSpellId?: string; stacks?: number; objet?: string } = {},
  naturel: (de: DiceSpec) => number = (de) => Math.round(de.n * (de.sides + 1) / 2),
): Combatant {
  const clone = structuredClone(c);
  const autre = (x: Combatant | undefined): Combatant | undefined => (x && x.id !== c.id ? structuredClone(x) : x && clone);
  const caster = autre(auteur) ?? clone;
  const des = new Map<string, number>();
  const ctx = { idNeuf: fabriqueLocale('simulation'), now: 0, caster, auteurId: caster.id, victime: autre(victime), source, catalogue: cat, location, defaultDurationRounds: rounds, onTempsDeMaladie: () => {}, onTestImpose: () => {}, onCorruptionExposure: () => {}, ...drs, des };
  for (let demandes = demandesDeDes(ops, clone, { ...ctx }); demandes.length; demandes = demandesDeDes(ops, clone, { ...ctx }).filter((d) => !des.has(d.cle))) {
    for (const { cle, spec } of demandes) des.set(cle, totalDuDe(spec, naturel(spec)));
  }
  applyOps(clone, [...ops], ctx);
  return clone;
}

/** Les attaques d'Arme gratuites d'un Round de `c` (`sourcesDesGratuitesDArme`), celles de la Frénésie où il peut entrer comprises.
 *  LDB 21 l.31-33 ; EDOC 084 l.59 */
export const gratuitesDArmeParRound = (c: Combatant, cat: Catalogue): number =>
  sourcesDesGratuitesDArme(c, cat).length
  + (!isFrenzied(c) && isFrenzyCapable(c, cat) ? (entreeDe('psychologies', PSY.frenesie, cat)?.passive ?? []).filter((o) => o.op === 'grantFreeAttack').length : 0);

/** Le poids par Round d'une incantation sûre de réussir : `POIDS_DE_LINCANTATION` la compte à une chance sur deux. */
export const FORCE_DUNE_INCANTATION_ACQUISE = 2 * POIDS_DE_LINCANTATION;

/** Ce que vaut par Round l'incantation de `c` : la chance moyenne de lancer le Sort le plus facile de chacun de ses Domaines,
 *  de moitié celle de le focaliser quand il l'est, au poids d'une incantation à une chance sur deux ; hors du Sort `juge`, dont
 *  l'effet se mesure. LDB 46 l.22-24, l.133 ; VDM 98 l.37 */
export function forceDeLIncantation(c: Combatant, juge: string | undefined, cat: Catalogue): number {
  const faciles = new Map<string | undefined, SpellData>();
  for (const id of c.spells ?? []) {
    const sort = entreeDe('spells', id, cat);
    if (!sort || sort.isRitual || sort.id === juge || sourceSuspended(c, { category: 'spells', id }) || (castInfo(sort).requireNI && sort.cn === null)) continue;
    const facile = faciles.get(sort.domain?.id);
    if (!facile || (sort.cn ?? 0) < (facile.cn ?? 0)) faciles.set(sort.domain?.id, sort);
  }
  const chances = [...faciles.values()].map((sort) => uneFoisParFiche(c, ['incantation', sort.id], cat, () => {
    const lance = castLandProbability(c, sort, { env: {} }, cat);
    const skill = sort.cn ? focalisationTestee(c, sort, cat) : null;
    return skill ? (lance + chanceDuTest({ skill }, c, c, 'intermediaire', cat)) / 2 : lance;
  }));
  return chances.length ? FORCE_DUNE_INCANTATION_ACQUISE * chances.reduce((n, p) => n + p, 0) / chances.length : 0;
}

/** Le Mouvement d'une manœuvre de la coque `c` sous le vent du jour et de ses effets, ses avaries et sa charge comptées ; aucun à qui coule.
 *  MDG 61 l.32-39, MDG 63 l.98-134 */
function mouvementDeLaCoque(c: Combatant, lieu: Lieu | undefined, cat: Catalogue): number {
  const etat = { travelPlan: null, vessel: null, scene: null, gameTime: 0, ...lieu?.voyage, catalogue: cat };
  const allure = shipManeuverParams(c, voieEnVigueur(c, undefined, cat), cat, propulsionEnJeu(() => etat, c).propulsion.id, ventSurLaCoque(etat, c));
  return allure.propulsionBloquee || isOutOfAction(c, cat) ? 0 : allure.baseM * allure.facteurDeVitesse;
}

/** Ce que vaut par Round le Mouvement de `c`. */
export function mouvementParRound(c: Combatant, lieu: Lieu | undefined, cat: Catalogue): number {
  if (estNavire(c, cat)) return POIDS_DU_MOUVEMENT * mouvementDeLaCoque(c, lieu, cat);
  const marche = finite(effectiveMovement(c, cat), 0);
  const vol = (mouvementDeVol(c, cat) ?? 0) / metresParPointDeMouvement(cat).marche;
  return POIDS_DU_MOUVEMENT * Math.max(marche, Math.min(vol, 2 * marche));
}

export type CorpsPose = Combatant & { pos: Pt };

/** Les cases que `c` parcourt en un Round de marche, ou de vol. */
export const casesParRound = (c: Combatant, scene: Scene, cat: Catalogue): number =>
  porteeEnCases(mouvementDeVol(c, cat) ?? effectiveMovement(c, cat) * metresParPointDeMouvement(cat).marche, echelleDe(scene));

/** Les Rounds de marche, ou de vol, qui séparent `c` d'un contact d'`adverse` sur `scene`, `Infinity` sans route. */
export function approcheDe(c: Combatant, adverse: Combatant, scene: Scene, combatants: readonly Combatant[], cat: Catalogue): number {
  if (!c.pos || !adverse.pos) return 0;
  const parRound = casesParRound(c, scene, cat);
  if (mouvementDeVol(c, cat) != null) return distanceEntre(echelleDe(scene), c.pos, adverse.pos) / parRound;
  const places = placesAPortee(scene, c, { ...adverse, pos: adverse.pos }, meleeReachTiles(c.weapons, echelleDe(scene)), cat);
  const cases = distancesDeMarcheVers(scene, places, moveEnv(scene, { combatants }, c, cat), cat).vers(tileKey(c.pos.x, c.pos.y, c.pos.z ?? 0));
  return cases === undefined ? Infinity : cases && cases / parRound;
}

/** Ce qu'une fiche passe à pied et qu'une autre ne passe pas : ses terrains d'élection, ses arêtes, son vol et sa nage. */
export const passages = (c: Combatant, cat: Catalogue): string => JSON.stringify([requiredTerrains(c, cat), traverseeDe(c, false, cat), saitNager(c, cat)]);

/** La clé de la source `source` de `c` dans `OpEvalCtx.enCours`. */
export const cleDUnPorteur = (c: Combatant, source: string): string => `${c.id}|${source}`;

/** Les Tests d'équipage qu'un combat demande à la coque `c` : la manœuvre, et la batterie de qui porte des pièces. MDG 72 l.9 */
const testsDEquipage = (c: Combatant, cat: Catalogue): readonly string[] => (estNavire(c, cat) ? ['manoeuvre', ...(c.postes?.length ? ['batterie'] : [])] : []);

/** Ce que valent pour `c` les Tests d'un combat face à `adverse` (`testsDuCombat`, `testsDEquipage`), à la part des combats qui
 *  les demandent. */
export const valeurDesTests = (c: Combatant, adverse: Combatant, cat: Catalogue): number =>
  testsDEquipage(c, cat).reduce((n, type) => n + VALEUR_DUN_TEST * navalTestTypeDR(c, type, cat) / 10, 0)
    + testsDuCombat(c, adverse, cat).reduce((n, test) => {
      const facilite = aisance(testAttendu(c, test, test.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat));
      const auContreSort = test.contexte === 'dissipation' ? sommeDesModificateursDR(drContreLeSortQuiVise(c, cat)) / 10 : 0;
      return n + VALEUR_DUN_TEST * ((test.psych && isPsychImmune(c, undefined, cat) ? Math.max(1, facilite) : facilite) + auContreSort);
    }, 0);

export const cleDuTraitPsy = ({ type, cible }: ReturnType<typeof effectivePsychTraits>[number]): string => JSON.stringify([type, cible]);

/** Ce que vaut par Round, à la chance qu'il s'éveille, un Trait psychologique que `c` porte envers `adverse` hors de
 *  ceux `connus`. LDB 21 l.27, l.41 */
export function eveilDesTraitsPsy(c: Combatant, connus: ReadonlySet<string>, adverse: Combatant, forceDe: (c: Combatant) => number, cat: Catalogue): number {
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

/** `mesurer`, une fois par décision pour ces `fiches` et ce que `lu` nomme. */
export function uneFoisParDecision<T>(fiches: readonly Combatant[], lu: readonly unknown[], { lieu }: Pick<OpEvalCtx, 'lieu'>, mesurer: () => T): T {
  if (!lieu) return mesurer();
  const { rangs, mesures } = forcesDeLaDecision(lieu);
  for (const c of fiches) if (!rangs.has(c)) rangs.set(c, rangs.size);
  const cle = JSON.stringify([...fiches.map((c) => rangs.get(c)), ...lu]);
  if (!mesures.has(cle)) mesures.set(cle, mesurer());
  return mesures.get(cle) as T;
}

/** Ce que lit, en combat, une Condition jugée sur `sujet` sous un effet d'`auteur`, aux `faits` de son issue
 *  (`combatConditionCtx`) ; ses alliés au contact se relèvent à la lecture. */
export const ceQueLitUneCondition = (sujet: Combatant, auteur: Combatant, faits: DrsDesOps & OpEvalCtx['touche'], { combatants = [], scene = null, lieu }: Pick<OpEvalCtx, 'lieu' | 'combatants' | 'scene'>, cat: Catalogue): ConditionCtx =>
  uneFoisParDecision([sujet, auteur], ['condition', faits], { lieu }, () => ({
    ...combatConditionCtx(sujet, { ...faits, round: 1, caster: auteur, catalogue: cat }, lieu),
    get alliesAuContact() { return vuesDesAlliesAuContact(scene, combatants, sujet, cat); },
  }));

/** L'adversaire de référence de `sujet` sous un effet de `auteur` : l'auteur pour qui lui est hostile, sinon celui de la
 *  décision. */
export const adverseDe = (auteur: Combatant, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue): Combatant =>
  (effectivelyHostile(auteur, sujet) ? auteur : ctx.refEnemy ?? GENERIC_DUMMY(cat));

/** Les effets que posent les `ops` sur qui les subit, et qui lui retirent en combat l'un des États qu'elles posent (`retire`). */
export const liberationsPosees = (ops: readonly GameOp[]): { liberations: TriggeredEffect[]; retire: (op: GameOp) => boolean } => {
  const poses = new Set(ops.flatMap((o) => (o.op === 'condition' ? [o.id.id] : [])));
  const retire = (op: GameOp): boolean => op.op === 'removeCondition' && !!op.id && poses.has(op.id.id);
  return { retire, liberations: poses.size ? ops.flatMap((o) => (o.op === 'effetsDeclenches' ? o.effects.filter((e) => e.on === 'soi' && tireAuRound(e) && flowPorteUneOp(e.flow, retire)) : [])) : [] };
};

/** Les Rounds où les effets de `spell` comptent pour la décision : sa durée, `horizon` au plus ; un Sort instantané ne borne pas les
 *  siens. LDB 47 l.309 */
export function horizonDuSort({ duration }: SpellData, caster: Combatant, horizon: number, cat: Catalogue): number {
  return duration?.kind === 'rounds' ? Math.min(horizon, Math.max(1, finite(formulaExpectation(duration.value, caster, cat), horizon))) : horizon;
}
