/**
 * Évaluateur générique de l'IA — PUR et déterministe : le coup d'arme, le Sort, la manœuvre et tout effet à la même
 * échelle, la Blessure-équivalent pour le camp de qui agit (l'unité d'`ai.ts`).
 *
 * La valeur d'un effet n'est PAS lue dans une catégorie : ses `GameOp` se mesurent sur qui les subit (`mesureDe`),
 * celles que sa fiche montre jouées ENSEMBLE sur un clone (`bienfaitDesOps`), pesées à la chance de chaque issue, × fiabilité
 * d'incantation (`landProb`, fourni par l'appelant) × opposition (Sorts de Contact/résistés, LDB 46 l.106-108).
 *
 * ZÉRO `battleRng()`/`rollTest`/entropie : le planning doit rester déterministe (coop/tests
 * reproductibles). Les magnitudes de dés sont des MOYENNES (`formulaExpectation`), jamais tirées.
 */
import { foisDeLInvocationAuLieu } from '../../engine/magicEnvironment';
import { valeurDUnAvantage, optionDeLAutomate } from './valeurDUneManoeuvre';
import { lierLesTirages, passagesDuFlow } from '../../engine/tiragesDeFlow';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { Combatant, Weapon, type LigneDeModificateur, type EffectSource } from '../../engine/types';
import { avantagesGardes, couvreLeDesengagement, transmetLElanAuRang } from '../../engine/combatFeatures/dispatch';
import { metHorsDeCombat } from '../../engine/etatsHorsDeCombat';
import { findWhirlpool } from '../../engine/seaPerils';
import { hullNavalTraits } from '../../engine/navalTraits';
import { armeSousLaConsequence, effectiveWeapon, supplementDeLaFrappe } from '../../engine/weaponDamage';
import { garanti } from '../../lib/garanti';
import { groupAdvantage } from '../../engine/advantagePool';
import { maxBy } from '../../engine/pick';
import { formulaExpectation, type Formula, type PerSL } from '../../engine/ops/formules';
import { opSansObjet } from '../../engine/ops/sansObjet';
import type { GameOp, OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { slBonus, valeurAuDR, valeurAuxDes, valeurSansTirage } from '../../engine/formule';
import { issueDeMarge } from '../../engine/issueDeTest';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';
import { flowHasFreeAttack, reecrireFlow, reecrireLesOps } from '../../engine/marcheDuFlux';
import {
  flowPorteUneOp,
  type Flow,
  spellEffectOps,
  issuesDuFlow,
  optionDOffice,
  repartitionHorsDuLancer,
  walkFlow,
  type BrancheOuverte,
  type NoeudABranches,
  spellOpsVisees,
  type FlowTest,
  type TriggeredEffect,
} from '../../engine/flowCore';
import { dieuDuLancement } from '../../engine/grimoire';
import type { ManoeuvreComposee } from '../../engine/creatureAttacks';
import { estOpDuCombattant, GENERIC_DUMMY, opIsBeneficial, opIsDamage, opIsHostileControl, type NomDOpDuCombattant } from '../../engine/polariteDesOps';
import { combatConditionCtx, optionsAdmises } from '../combat/flowEval';
import { detruireLObjetVise } from '../../engine/items/usure';
import { gabaritDObjet } from '../../engine/items/gabarit';
import { profilDArmeDuGabarit } from '../../engine/items/lots';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { detruitSonObjet } from '../../engine/objetsDuSort';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { jeteurDuTest, resoudreFlowTest } from '../../engine/decisionDuTest';
import { chanceInterdite, skillBaseValue, testValue } from '../../engine/skills';
import { determinationDe, reserveALIA, valeurDeLaReserve } from '../../engine/talentEffects';
import { elanDe, poserLElan } from '../../engine/elan';
import { deSaReserve, type CoutDuChoix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { adversairesEngages } from '../combat/surnombre';
import { aPorteeDeMelee } from './footprint';
import { adversairesADesigner, combatantsWithinRadius } from './combatGeometry';
import { SANS_VOILE } from './lineOfSight';
import { poserLesSols, type SceneDeLaPartie } from './sceneDeLaPartie';
import { solPose } from './zones';
import { type Pt } from './path';
import { echelleDe } from '../../geometry/grid';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { joueLObjetVise } from '../../engine/faitsDOp';
import { mutationKindFor, mutationTableIdFor } from '../../engine/corruption';
import { tableDeLaPlaie } from '../../engine/regeneration';
import { mutationById, mutationSubTableFor, mutationTableDie, mutationTableRows, natureDeMutationDe } from '../../data/schemas/catalogue/mutations';
import { autourDuVehicule, bordDe, vehiculeDeBord } from './shipPostes';
import { isOutOfAction, raisonVerrouEtat } from '../../engine/poseDesEtats';
import { canTakeAction, conditionGating } from '../../engine/porteeDUnTest';
import { isActionLocked, syncDerivedConditions } from '../../engine/conditions';
import { stacks } from '../../engine/pionsDEtat';
import { dissipateSpell, dissiperLesPrieres, sortsQueDissipe } from '../../engine/dispel';
import { estNavire } from '../../engine/coque';
import { apercoit } from '../../engine/perception';
import { CALME, effectivePsychTraits, fearSourceFor, isFrenzied, sansPeurVs, sourceCombattant } from '../../engine/psychology';
import { weaponPassiveOps } from '../../engine/qualities/dispatch';
import { immunityTypes, traitSeesInDark } from '../../engine/traits/dispatch';
import { applyActiveEffect } from '../../engine/effetsActifs';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { RefIrresoluble, spawnEnemy } from './spawn';
import { sourceSansDe } from '../rollSeam';
import { effectSourcesOf, type TriggerSource } from '../triggeredEffects';
import {
  auraPosee,
  effetsDuRound,
  foisParRound,
  mesureDe,
  nullifieUnType,
  partDesFaces,
  PART_DUNE_GARDE,
  POIDS_DUN_CRITIQUE,
  testDePsy,
  tireAuRound,
  VALEUR_DUN_TEST,
  voirDansLeNoir,
  type Mesurage,
  type PriseSurLeTour,
} from './mesureDesOps';
import { aurasDeLActeur } from './auras';
import { chefDeGuerreDe, COMMANDEMENT } from './commandTeam';
import { collecteDeLaFiche, mesureDesFiches, surFichesFigees } from '../../engine/fichesFigees';
import { passiveMods } from '../../engine/trauma';
import {
  AVG_DR,
  uneFoisParFiche,
  finite,
  attaqueAttendue,
  chancesDeToucher,
  chanceDePasserLesSauvegardes,
  chanceEnMelee,
  hitProbability,
  blessuresDUneTouche,
  type OptionsDeLaFrappe,
} from './chanceDeToucher';
import { chanceDuTest, drsMedians, MED_DR } from './chanceDuTest';
import {
  adverseDe,
  approcheDe,
  brancheOuverte,
  casesParRound,
  ceQueLitUneCondition,
  cleDUnPorteur,
  cleDuTraitPsy,
  cloneSousLesOps,
  type CorpsPose,
  damageOpOutput,
  drsAttendus,
  eveilDesTraitsPsy,
  faitsDeLaFrappe,
  type FlowDeSort,
  FORCE_DUNE_INCANTATION_ACQUISE,
  forceDeLIncantation,
  gratuitesDArmeParRound,
  HORIZON_DE_BENEFICE,
  liberationsPosees,
  type Lieu,
  type ManeuverDef,
  mouvementParRound,
  objetViseSur,
  type OpEvalCtx,
  passages,
  poidsDuMal,
  type SpellData,
  tiragesAttendus,
  toutLEffet,
  uneFoisParDecision,
  valeurAuVehicule,
  valeurDesTests,
} from './pesees';
import { deMoyen, corpsRestants, invoquesAttendus } from './invoquesAttendus';
import { tailleCourante } from '../../engine/size';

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
  const chance = opts.kind === 'melee' ? chanceEnMelee(attacker, target, weapon, attaque, cat) : chancesDeToucher(attaque, cat);
  return chance && chance * uneTouche(attacker, target, weapon, opts, cat, nu, attaque.modulation?.solde ?? 0, opts.kind === 'melee' ? 0 : attaque.cible.dr);
}

/** Ce que vaut une touche acquise (`blessuresDUneTouche`, `malALaTouche`), les sauvegardes de `target` comptées. */
function uneTouche(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, cat: Catalogue, nu: boolean, solde: number, drAccorde: number): number {
  const passe = chanceDePasserLesSauvegardes(attacker, target, weapon, cat);
  if (!passe) return 0;
  const blessures = blessuresDUneTouche(attacker, target, weapon, solde, cat, opts.gratuite, drAccorde);
  return passe * (blessures + (nu ? 0 : malALaTouche(attacker, target, weapon, blessures, opts, cat)));
}

/** Ce que vaut pour `attacker` le tir égaré de son tir dans la mêlée sur `target` (`AttackEnv.tirDansLaMelee`) : la chance que
 *  lui ôte la seule `ligne`, partagée entre les `exposes`, chacun à son poids (`poidsDuMal`) et au DR du jet d'origine. LDB 14 l.114 ; CRB 036 l.203 */
export function tirEgareAttendu(attacker: Combatant, target: Combatant, weapon: Weapon, opts: OptionsDeLaFrappe, { ligne, exposes }: { ligne: LigneDeModificateur; exposes: readonly Combatant[] }, cat: Catalogue): number {
  if (!exposes.length) return 0;
  const origine = attaqueAttendue(attacker, target, weapon, { ...opts, env: opts.env?.filter((l) => l !== ligne) }, cat);
  if (!origine) return 0;
  const egare = chancesDeToucher(origine, cat) - hitProbability(attacker, target, weapon, opts, cat);
  const touche = (c: Combatant) => uneTouche(attacker, c, weapon, opts, cat, false, origine.modulation?.solde ?? 0, origine.cible.dr);
  return (egare / exposes.length) * exposes.reduce((n, c) => n + poidsDuMal(attacker, c) * finite(touche(c), 0), 0);
}

/** Le mal attendu des effets à la touche de l'arme et de la fiche de `attacker` sur `target` qui perd `blessures`, mesurés au coup
 *  nu : aucun effet à la touche n'en appelle un autre. Une attaque gratuite accordée se joue à part. */
function malALaTouche(attacker: Combatant, target: Combatant, weapon: Weapon, blessures: number, opts: OptionsDeLaFrappe, cat: Catalogue): number {
  const fiche = 'resolveTrapping' in opts ? opts.resolveTrapping : undefined;
  const effets = collecteDeLaFiche(attacker, `touche ${!fiche} ${JSON.stringify(weapon)}`, cat, () => effectSourcesOf(attacker, fiche ?? ((id) => entreeDe('trappings', id, cat)), weapon, cat, 'onHit')
    .flatMap((s) => s.effects.filter((e) => (e.attackType ?? weapon.type) === weapon.type && !flowHasFreeAttack(e.flow))));
  if (!effets.length) return 0;
  const recues = Math.max(0, Math.round(finite(blessures, 0)));
  const ctx: OpEvalCtx = { refEnemy: target, horizon: HORIZON_DE_BENEFICE, catalogue: cat, coupNu: true, touche: { woundsDealt: recues, blessuresRecues: recues, location: 'corps', issue: issueDeMarge(AVG_DR) } };
  return effets.reduce((n, { on, flow }) => n + (on === 'soi' || on === 'victime' ? bienfaitDuFlow(attacker, flow, on, target, ctx) : 0), 0);
}

/** Ce que perd `target` à voir détruit l'objet qu'elle tient : l'attaque qu'elle n'a plus, sur l'horizon. LDB 48 l.421 ;
 *  CRB 071 l.444 */
export function perteDeLObjetTenu(caster: Combatant, target: Combatant, spell: SpellData, horizon: number, cat: Catalogue): number {
  const vise = detruitSonObjet(spell) ? objetViseSur(caster, target, spell, cat) : undefined;
  if (vise?.lieu !== 'tenu') return 0;
  const sansLui = structuredClone(target);
  detruireLObjetVise(sansLui, vise.uid, cat);
  return horizon * Math.max(0, bestAttackEV(target, caster, cat) - bestAttackEV(sansLui, caster, cat));
}

/** Ce que l'attribut du Dieu Sombre qui sert `spell` (`gods.json › effects`) fait à `cible` qui n'y résiste pas. CRB 074 */
export function malDuDieu(caster: Combatant, cible: Combatant, spell: SpellData, ctx: OpEvalCtx, cat: Catalogue): number {
  const riders = entreeDe('gods', dieuDuLancement(caster, spell, cat), cat)?.effects?.filter((e) => e.trigger === 'onHit') ?? [];
  if (!riders.length) return 0;
  const durable = !!spell.duration && spell.duration.kind !== 'instant';
  const cc = { ...combatConditionCtx(cible, { caster, catalogue: cat }, ctx.lieu), sortEnJeu: { durable, protecteur: spell.protection === true } };
  return Math.max(0, -bienfaitDesOps(caster, cible, riders.flatMap(({ flow }: { flow: FlowDeSort }) => spellOpsVisees(reecrireFlow(flow, brancheOuverte(cc, cat)), 'target')), ctx));
}

/** MAL des ops `ops` de `caster` sur UNE cible (Blessures-équivalent) : ce que lui coûtent, jouées ensemble, celles qui ne la
 *  servent pas ; `lieu` : le monde et le lieu que lisent leurs Conditions ; `indice` : celui de la manœuvre qui les joue
 *  (`{indiceOf}`). */
export const harmOfOps = (caster: Combatant, target: Combatant, ops: readonly GameOp[], cat: Catalogue, lieu: Lieu | undefined, indice?: number): number =>
  malDesOps(caster, target, ops, { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, lieu, indice });

/** `harmOfOps` sous `ctx`. */
export const malDesOps = (caster: Combatant, target: Combatant, ops: readonly GameOp[], ctx: OpEvalCtx): number =>
  Math.max(0, -bienfaitDesOps(caster, target, ops.filter((op) => !opIsBeneficial(op, catalogueDu(ctx))), ctx));

/** Mal de la touche de la manœuvre `def` sur `target`, à l'Indice `indice`. Lu par la valeur d'une manœuvre de zone et par la
 *  létalité d'une touche suspendue. */
export const malDeLaManoeuvre = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'effects'>, target: Combatant, indice: number, cat: Catalogue, lieu: Lieu | undefined): number =>
  harmOfOps(attacker, target, (def.effects ?? []).flatMap((e) => spellEffectOps(e.flow)), cat, lieu, indice);

/** Mal de la fumée que pose la manœuvre `def` sur `target` qui s'y trouve : un contrôle mineur, et sa Suffocation. LDB 85 l.329 ;
 *  CRB 115 l.48 */
export const malDeLaFumee = (attacker: Combatant, def: Pick<ManoeuvreComposee, 'suffocation'>, target: Combatant, cat: Catalogue, lieu: Lieu | undefined): number =>
  1 + (def.suffocation ? harmOfOps(attacker, target, [{ op: 'suffocate', durationRounds: 1 }], cat, lieu) : 0);

/** Σ EV de la meilleure arme de `c` contre `foe` (réutilise `expectedDamage`). 0 sans arme. */
export function bestAttackEV(c: Combatant, foe: Combatant | null, cat: Catalogue): number {
  return meilleurCoup(c, foe ?? GENERIC_DUMMY(cat), cat);
}

/** Le meilleur coup attendu de `c` sur `foe`, d'une `sorte` d'arme ou de toutes, sans ses effets à la touche s'il est `nu`. */
const meilleurCoup = (c: Combatant, foe: Combatant, cat: Catalogue, { sorte, nu = false }: { sorte?: 'melee' | 'distance'; nu?: boolean } = {}): number =>
  Math.max(0, ...(c.weapons ?? []).filter((w) => !sorte || w.type === sorte).map((w) => finite(coupAttendu(c, foe, effectiveWeapon(w, { cible: foe }, cat), { kind: w.type }, cat, nu), 0)));

/** Ce que vaut par Round l'Action que la fiche de `c` lui permet face à `adverse` : son meilleur coup donné ou son incantation, au
 *  seul corps à corps pour un frénétique ; d'une `sorte`, ce qu'il fait au corps à corps, ou sans lui. LDB 21 l.33 */
function actionParRound(c: Combatant, adverse: Combatant, { coupNu: nu, sourceSpellId }: OpEvalCtx, cat: Catalogue, sorte?: 'melee' | 'distance'): number {
  if (!canTakeAction(c, cat) || isActionLocked(c, cat)) return 0;
  const { interdit } = conditionGating(c, cat);
  const furieux = isFrenzied(c);
  const coup = Math.max(0, ...(furieux ? ['melee'] as const : ['melee', 'distance'] as const).filter((s) => !interdit.has(s) && (!sorte || s === sorte)).map((s) => meilleurCoup(c, adverse, cat, { sorte: s, nu })));
  return (1 + gratuitesDArmeParRound(c, cat)) * (!furieux && sorte !== 'melee' && coup < FORCE_DUNE_INCANTATION_ACQUISE ? Math.max(coup, forceDeLIncantation(c, sourceSpellId, cat)) : coup);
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

/** Ce que vaut par Round une fiche face à un adversaire : son Action et son Mouvement, le coup qu'elle reçoit de lui en moins. */
const forceEnCombat = (c: Combatant, adverse: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  actionParRound(c, adverse, ctx, cat) - meilleurCoup(adverse, c, cat, { nu: ctx.coupNu }) + mouvementParRound(c, ctx.lieu, cat);

/** L'op prend-elle sur le Tour de qui la subit ? */
const prendSurLeTour = (op: GameOp): boolean => estOpDuCombattant(op) && typeof mesureDe(op) === 'object';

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
    passifs: [...passiveMods(c, cat).map(({ op }) => op), ...(c.weapons ?? []).flatMap((w) => weaponPassiveOps(w, cat))].filter((op) => op.op !== 'aura' && estOpDuCombattant(op) && typeof mesureDe(op) !== 'string'),
    immunites: immunityTypes(c, cat),
    voit: traitSeesInDark(c, cat),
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
    const restes = ops.map((op) => (mesureDe(op as Extract<GameOp, { op: NomDOpDuCombattant }>) as PriseSurLeTour).tour(op, m));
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

/** Le mal de la Peur ou de la Terreur que `source` inspire à `c`. LDB 21 l.41-56 ; LDB 10 l.1047 */
function malDeLaPeur(c: Combatant, source: Combatant, rounds: number, ctx: OpEvalCtx, cat: Catalogue): number {
  const s = sourceCombattant(source);
  const subie = fearSourceFor(c, s, undefined, cat);
  if (!subie) return 0;
  const test = sansPeurVs(c, s, cat) ? testDePsy(subie.kind, true, source, cat) : undefined;
  return (test ? 1 - chanceDuTest(test, c, source, test.difficulty, cat) : 1)
    * Math.max(0, -bienfaitDesOps(source, c, [{ op: 'beginPsych', psychType: { id: subie.kind }, indice: subie.indice, sourceId: source.id }], { ...ctx, passifs: undefined, touche: undefined, horizon: rounds }));
}

/** Ce que `c` apporte par Round aux siens face à `adverse` : le DR ou la valeur que leur prête son Chef de guerre, la retraite
 *  qu'il leur couvre et l'élan qu'il leur transmet, et celui que leur rang lui garde. LDB 10 l.277, l.1081 ; CRB 021 l.228, l.720 */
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

/** La force de la fiche `c` telle qu'elle est. */
const forceActuelle = (c: Combatant, adverse: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  mesureDesFiches(c, adverse, ['force', ctx.coupNu, ctx.sourceSpellId], cat, () => forceEnCombat(c, adverse, ctx, cat));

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

/** La part déjà comptée du plus proche des seuils où ses États coulent la coque `c` ; aucune hors d'un navire. MDG 70 l.21-23 */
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
  (c.engagedWith?.length || c.chargedThisTurn ? 0 : meilleurCoup({ ...c, chargedThisTurn: true, ...(groupAdvantage(cat) ? { elanDeCharge: true as const } : {}) }, adverse, cat, { sorte: 'melee' }) - meilleurCoup(c, adverse, cat, { sorte: 'melee' }));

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

/** Le mal que fait à la coque `sujet`, à la part des Rounds où il la prend, le tourbillon `id` : sa course, et ses Dégâts. MDG 67 l.65-76 */
const malDuTourbillon = (id: string, auteur: Combatant, sujet: Combatant, ctx: OpEvalCtx, cat: Catalogue): number =>
  PART_DUNE_GARDE * ctx.horizon * (mouvementParRound(sujet, ctx.lieu, cat) - bienfaitDesOps(auteur, sujet, [{ op: 'wounds', amount: garanti(findWhirlpool(id, cat), id, 'tourbillon').ic }], ctx));

/** Le BIENFAIT des `ops` de `auteur` pour qui les subit, en Blessures-équivalent, négatif quand elles le desservent : chacune à
 *  sa mesure (`mesureDe`), celles de la fiche ensemble (`gainDeLaFiche`). Une op sans objet n'y change rien. */
export function bienfaitDesOps(auteur: Combatant, sujet: Combatant, ops: readonly GameOp[], ctx: OpEvalCtx): number {
  if (ctx.degatsSeuls) return bienfaitDesOps(auteur, sujet, ops.filter(opIsDamage), toutLEffet(ctx));
  const cat = catalogueDu(ctx);
  const drs = drsAttendus(ctx);
  const surFiche: OpEnJeu[] = [], prises: OpEnJeu[] = [];
  const auxInvoques = ops.flatMap((o) => (o.op === 'effetsDeclenches' ? o.effects.filter((e) => e.on === 'invocation' && e.trigger === 'onInvocation') : []));
  const unSeulOrdre = ops.some(ordreUnique);
  const { liberations, retire } = liberationsPosees(ops);
  let total = 0;
  let { miracleCompte, corps } = ctx;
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
    const mesure = mesureDe(op);
    const table = op.op === 'rollTable' ? op.table?.id : undefined;
    // La fin d'un État en cours de mesure se compte dans sa durée (`roundsDeLEtat`).
    if (mesure === 'horsCombat' || (table && ctx.enCours?.includes(table)) || (op.op === 'removeCondition' && op.id && ctx.enCours?.includes(cleDUnPorteur(sujet, `cond:${op.id.id}`)))) continue;
    const rounds = roundsDeLOp(op, auteur, sujet, ctx, cat, liberations);
    // Un modificateur qu'un seul jet consomme sert un Round.
    if (mesure === 'fiche') surFiche.push('usage' in op && op.usage ? { op: { ...op, usage: undefined }, rounds: 1 } : { op, rounds });
    const reste = typeof mesure === 'object' ? mesure.reste : mesure === 'fiche' ? undefined : mesure;
    if (typeof mesure === 'object') prises.push({ op, rounds });
    const mesuree = reste?.(op, mesurage(auteur, sujet, rounds, { ...ctx, miracleCompte, corps, ...(auxInvoques.length ? { auxInvoques } : {}), ...(unSeulOrdre ? { unSeulOrdre } : {}), ...(table ? { enCours: [...ctx.enCours ?? [], table] } : {}) }));
    if (op.op === 'wounds' && mesuree) miracleCompte = true;
    if (op.op === 'summon' && op.corps && corps) corps = new Map(corps).set(op.corps.join(), corpsRestants(op, corps) - invoquesAttendus(op, auteur, corps, drsAttendus(ctx), cat));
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
    acheveAuCombat: entreeDe('spells', ctx.sourceSpellId, cat)?.duration?.kind === 'rounds', unAvantage: () => valeurDUnAvantage(sujet, adverse, cat),
    attendu: (f, parDR) => finite(formulaExpectation(f, auteur, cat, sujet, ctx.indice, ctx.stacks), 0) + slBonus(drs, parDR),
    auVehicule: (f) => valeurAuVehicule(f, auteur, sujet, drs, cat),
    coup: (de, sur, sorte) => meilleurCoup(de, sur, cat, { sorte, nu: ctx.coupNu }),
    action: (sorte) => mesureDesFiches(sujet, adverse, ['action', sorte, ctx.coupNu, ctx.sourceSpellId], cat, () => actionParRound(sujet, adverse, ctx, cat, sorte)),
    degats: (op) => damageOpOutput(op, auteur, sujet, cat, drs, ctx.indice, entreeDe('spells', ctx.sourceSpellId, cat), ctx.stacks, ctx.miracleCompte),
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
          : devenu(cloneSousLesOps(sujet, [{ ...op, selonLaPlaie: undefined, table: { id: table } } as GameOp], undefined, cat, { auteur, rounds }, (de) => Math.min(r.min, de.n * de.sides))));
      }, 0);
      if (op.parmi) return Math.max(...op.parmi.map((m) => devenu(cloneSousLesOps(sujet, [{ op: 'rollMutation', parmi: [m] }], undefined, cat, { auteur, rounds }))));
      const nommee = tableDeLaPlaie(sujet, op);
      if (nommee) return deLaTable(nommee);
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
export function parSujet(ops: readonly OpAttendue[]): { sujet: Combatant; ops: GameOp[] }[] {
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

/** Valeur d'une INVOCATION ≈ `count ×` celle de la créature invoquée (`valeurDeLInvoque`) ; une réf qui ne se résout pas vaut un proxy borné. */
function summonValue(op: Extract<GameOp, { op: 'summon' }>, caster: Combatant, ctx: OpEvalCtx, cat: Catalogue): number {
  const count = invoquesAttendus(op, caster, ctx.corps, drsAttendus(ctx), cat);
  const caracteristiquesFixees = Object.fromEntries(Object.entries(op.characteristics ?? {}).map(([k, f]) => [k, valeurSansTirage(f, caster, cat)]));
  try {
    const c = spawnEnemy({ ref: op.creature.id }, '__ai-eval__', { x: 0, y: 0 }, sourceSansDe, { caracteristiquesFixees }, cat);
    return count * foisDeLInvocationAuLieu(ctx.lieu?.duCorps(caster), c.traits, cat) * valeurDeLInvoque(op, c, caster, ctx, cat);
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
export const reserveDuCout = (payeur: Combatant, cout: CoutDuChoix | undefined): number => (cout?.en === 'fate' ? payeur.fate ?? 0 : determinationDe(payeur));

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
 *  option d'un choix que l'automate retient (`optionDeLAutomate`) parmi celles que ses `elan`, sa Détermination ou sa Chance (`vautSaChance`) paient, et qui n'exigent aucun autre prix. #7491 */
function branchesAttendues(n: Exclude<NoeudABranches, { kind: 'pourChaque' | 'repartition' }>, auteur: Combatant, cible: Combatant, elan: number, plateau: PlateauDeLIA, cat: Catalogue): BrancheOuverte[] {
  // EW 18 l.9
  if (n.kind === 'quantite') {
    const defaut = Math.round(valeurAuVehicule(n.defaut, auteur, cible, drsMedians(cat), cat));
    return [{ flow: lierLesTirages({ choisie: { tire: n.tire, de: defaut }, puis: n.puis }, () => defaut).puis, poids: 1 }];
  }
  if (n.kind === 'choix') {
    const payable = (option: (typeof n.options)[number]): boolean => {
      const points = option.cout?.points ?? 0;
      const reserve = deSaReserve(option.cout) ? reserveDuCout(n.par ? cible : auteur, option.cout) : elan;
      return !option.price && typeof points === 'number'
        && (option.cout?.en === 'fortune' ? vautSaChance(option, optionDOffice(n.options), points, auteur, cible, elan, plateau, cat) : points <= reserve);
    };
    return [{ flow: optionDeLAutomate(plateau.genre, auteur, optionsAdmises(n.options, auteur, cible, cat, plateau.lieu).filter(payable), (o) => o.flow, cible, plateau.lieu, cat)?.flow, poids: 1 }];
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
export interface OpAttendue { op: GameOp; sujet: Combatant; cible: Combatant; defavorable: boolean; duLanceur: boolean }

/** Les Blessures espérées des frappes que `op` accorde sous une manœuvre d'`auteur` contre `cible` : celles de `sujet`, ou de
 *  chacun du bord de l'auteur, à la meilleure arme de mêlée tenue ou à celle du catalogue, ou de son véhicule, à son arme de
 *  `choc` ; sur le jet de l'auteur, la touche est acquise. Une riposte (`sujet` autre que l'auteur, hors `frappeurs`) compte en
 *  moins. SWC 05 ; HEPG 30 ; TOS 29 */
function valeurDesFrappes(op: Extract<GameOp, { op: 'grantFreeAttack' }>, auteur: Combatant, { sujet, cible }: Pick<OpAttendue, 'sujet' | 'cible'>, { combatants = [], aSonAction = () => true, choc }: Pick<OpEvalCtx, 'combatants' | 'aSonAction' | 'choc'>, cat: Catalogue): number {
  const bord = op.frappeurs || op.weapon === 'choc' ? bordDe(combatants, auteur, cat) : undefined;
  if (op.weapon === 'choc') return bord && choc && effectivelyHostile(auteur, cible) ? finite(blessuresDUneTouche({ ...bord.vehicule, size: tailleCourante(cible) }, cible, choc, 0, cat), 0) : 0;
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
type PlateauDeLIA = Pick<OpEvalCtx, 'combatants' | 'scene' | 'lieu' | 'touche' | 'genre'>;

/** Les vivants à `metres` au plus de l'un des `centres`, eux compris, chacun une fois. VDM 96 l.110 */
const dansLAire = (centres: readonly Combatant[], metres: number, combatants: readonly Combatant[], scene: PlateauDeLIA['scene'] = null, cat: Catalogue = catalogueDuProcessus()): Combatant[] =>
  [...new Set(centres.flatMap((centre) => (centre.pos ? combatantsWithinRadius(scene, centre.pos, centre.altitude, porteeEnCases(metres, echelleDe(scene)), combatants, (c) => !c.dead, undefined, cat) : [centre])))];

/** Les adversaires que le nœud `pourChaque` `n` d'`auteur` atteint : les Engagés, à portée d'arme sous `aPortee`, ou les meilleurs que son choix désigne
 *  (`parValeurAttendue`), au DR médian. HEPG 30 */
function visesParLeNoeud(n: Extract<Flow, { kind: 'pourChaque' }>, auteur: Combatant, cible: Combatant, { combatants = [], scene = null, lieu }: PlateauDeLIA, cat: Catalogue): Combatant[] {
  if (typeof n.who !== 'object') return adversairesEngages({ active: auteur, battle: { combatants } }, cat).filter((c) => !isOutOfAction(c, cat) && (!n.aPortee || aPorteeDeMelee(scene, auteur, c, cat)));
  if ('autourDe' in n.who) return dansLAire({ auteur: [auteur], cible: [cible], lesDeux: [cible, auteur] }[n.who.autourDe], n.who.radiusM, combatants, scene, cat);
  if ('near' in n.who) return autourDuVehicule(scene, combatants, auteur, n.who, cat);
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
export type ManoeuvrePesee = Pick<ManeuverDef, 'defense' | 'stat' | 'coutEnAvantage' | 'modeDAvantage'> & { effects?: readonly { on?: NonNullable<ManeuverDef['effects']>[number]['on']; flow: Flow }[] };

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

/** Ce que valent pour `auteur` les ops d'une issue (`OpAttendue`), l'unité d'`opValue` : les frappes accordées à leur espérance,
 *  et, sur chacun, le bienfait des autres jouées ensemble, compté en moins sur un adversaire. */
export const valeurDesAttendues = (auteur: Combatant, ctx: OpEvalCtx) => (ops: readonly OpAttendue[]): number => {
  const cat = catalogueDu(ctx);
  const nuit = (op: GameOp): boolean => opIsDamage(op) || opIsHostileControl(op, cat);
  const frappes = ops.reduce((n, { op, ...o }) => n + (op.op === 'grantFreeAttack' && !ctx.degatsSeuls ? valeurDesFrappes(op, auteur, o, ctx, cat) : 0), 0);
  const mesurees = ops.filter(({ op, sujet, defavorable }) => op.op !== 'grantFreeAttack' && (defavorable || effectivelyHostile(auteur, sujet) || !nuit(op)));
  return parSujet(mesurees).reduce((n, { sujet, ops: siennes }) => n + (effectivelyHostile(auteur, sujet) ? -1 : 1) * bienfaitDesOps(auteur, sujet, siennes, ctx), frappes);
};
