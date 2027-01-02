/** Le Test de magie : ses lignes, son issue et la focalisation. */
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import {
  blessuresInfligeesPar,
  bonusDeMiracle,
  incomingDamageNullified,
  degatsReduits,
  vientDUnSort,
  type SourceDeDegats,
  bonusContreLesDegats,
} from './mitigation';
import { maxBy } from './pick';
import {
  jeterLeDe,
  isDoubleRoll,
  evaluateTest,
  issueAgregee,
  cibleDuTest,
  avecDR,
  cibleDe,
  cibleBrute,
  cibleMesuree,
  avecSource,
  type CibleMesuree,
  bumpSL,
  TestResult,
  reverseRoll,
  type Cible,
  ECHEC_SANS_JET,
  drCompte,
  lignesAuDe,
  type CeQueTeste,
  deTombe,
  type De,
} from './tests';
import { resolveOpposed } from './testOppose';
import { type ModulationDuJet, issueModulee } from './probabilitesDeTest';
import { getTestPolicy } from './testPolicy';
import { effectiveArmourAt, bonusDe } from './characteristics';
import type { OpsCtx } from './ops/contexte';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { skillBaseValue, type SujetContextualise, testValue, type TestDesigne } from './skills';
import { effectivelyHostile } from './relations';
import { type AttackResult, type IncidentDuCoup, type ToucheDuCoup } from './modeDeCombat';
import { drContreLeSortQuiVise, drDesEffets } from './porteeDUnTest';
import { t } from '../i18n';
import { nomDe } from './nom';
import { modulationDeLaFiche } from './apportsDeLaFiche';
import { valeurSansTirage } from './formule';
import { type OvercastSource, missileOvercastDamageBonus, overcastSourceOf, overcastStepCost, surplusDeSurincantation } from './overcast';
import { politiqueDIncantation } from './politiqueDIncantation';
import { chaosDomainOf } from './combatFeatures/dispatch';
import { domainMissileMods, domainSeaFocalisationDoubled, domainSeaWidensCritFumble } from './domainAttributes';
import type { WindContext } from './domainAttributes';
import { favoriDuFlux, environmentWidensCrit } from './magicEnvironment';
import type { MagicEnvironment } from './magicEnvironment';
import { pasSousLeContrecoup } from './contrecoup';
import type { CastingNumberMod } from './castingNumber';
import { bypassedAP } from './armourBypass';
import { itemLabel } from './items/don';
import { sertAuPorteur } from './items/port';
import { passifsDeLaFiche } from './qualities/dispatch';
import { localisationTouchee } from './localisationDuCoup';
import { Combatant, DIFFICULTE_PAR_DEFAUT, HitLocation, Difficulty, sommeDesModificateursDR, type LigneDeDR, type LigneDeSource, estLigneDeDR } from './types';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { talentPassiveMods } from './talentEffects';
import { drContreLesProjectilesMagiques } from './pieceDArmure';
import { degatsAttenues, paContreLesTypes, typesDuSort } from './typesDeDegats';
import { auDomaineDuLancement, domaineDuLancement, domainesPratiques, surplusDesTalents } from './grimoire';
import { spellOps, type Flow } from './flowCore';
import { cannotDefend } from './porteeDUnTest';
import { passifsAvecLesTraits, passiveMods, passivePartLine } from './trauma';
import { spellIsOffensive } from './polariteDesOps';
import { campDuJet, entreeDEtapeDuSort, type EntreeDuJournal, type IssueDeLaFocalisation, type IssueDeLIncantation } from './journal';
import { garanti } from '../lib/garanti';
import {
  attaqueSaCible,
  auVentDuLieu,
  castingNumberOf,
  type CastResult,
  type CastTestKind,
  type CastTestModsContext,
  castTestTalentDR,
  type CritChoice,
  critiqueDeFocalisation,
  drDeTenue,
  emetUnProjectile,
  focusSkillFor,
  isMagicMissile,
  knowsCastingSkill,
  lignesDuVent,
  type MagieDuTest,
  malepierreDR,
  malepierreReserveOf,
  missileDamage,
  reserveAuDr,
  robeDUnAutreDomaine,
  sansLaTenueDuVent,
  sansSaMalepierre,
  toucheParLIncantation,
} from './magic';
import {
  aChacunDeSesVents,
  armourCastDRPenalty,
  canauxEmployes,
  castBlockedBy,
  castInfo,
  castInfoIsPrayer,
  castingBaseValue,
  castingValue,
  castPenaltyMod,
  contrecoupsDuSort,
  doublesImparfaits,
  duChaos,
  estUneRune,
  etatsDuLancement,
  focalisationsTestees,
  incantationArcane,
  type SpellLike,
  sujetDIncantation,
  testDuLancement,
  ventDuDomaine,
} from './canauxDeMagie';
import { lieuDeLaTouche } from './toucheResolue';
import { traitsAgissants } from './suspension';

/** Les lignes de DR propres à un Test de la famille Incantation, SOURCE UNIQUE de ce que le moteur compte et de ce que
 *  l'écran montre. `toujours` : armure, robe d'un autre Domaine (`robeDUnAutreDomaine`)
 *  ou, sans elle, tenue inappropriée au Vent (`sansLaTenueDuVent`), mer, vent du Domaine, Résistance à la Magie de la cible désignée, objet tenu contre le Projectile magique dissipé, cibles
 *  du Sort nuisible et part du lieu sans condition ; `porteur` : ce que le lanceur y ajoute à toute issue (`castTestTalentDR`), que la porte des jets
 *  compte à une étape ; `reussite` : ses Talents et bonus d'un Test réussi, et la part du lieu qui la demande. Une rune frappée n'a que les
 *  lignes de son lanceur.
 *  LDB 46 l.22-24, l.133, l.153, l.159 ; LDB 10 l.19 ; LDB 40 l.13 ; DPG 34 l.219, l.443 ; MDG 11 l.11-15 ; VDM 23 l.25-33 ; VDM 72 l.19 ;
 *  VDM 85 l.16, VDM 86 l.45, l.52, VDM 87 l.46 ; EER 084 l.7-423, l.453 ; ADE II 21 l.393 ;
 *  CRB 115 l.174 ; CRB 021 l.394 */
export function lignesDuTestDeMagie(
  caster: Combatant, kind: CastTestKind, part: 'toujours' | 'porteur' | 'reussite', ctx: CastTestModsContext, cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  const spell = kind === 'dissipation' || !ctx.spell ? null : auDomaineDuLancement(caster, ctx.spell, cat);
  const focalisation = spell && kind === 'focalisation' ? focalisationsTestees(caster, spell, cat).flatMap((f) => f?.spec ?? []) : [];
  // HEPG 37 l.7
  const circonstances = (spell ? aChacunDeSesVents(spell) : [null]).map((sort) => lignesDuVent(caster, sort, kind, part, ctx, focalisation, cat))
    .reduce((pire, lignes) => (sommeDesModificateursDR(lignes) < sommeDesModificateursDR(pire) ? lignes : pire));
  if (part !== 'toujours') {
    const teste: TestDesigne = ctx.teste && parLaResistance(ctx.teste) ? RESISTANCE_A_LA_MAGIE
      : { skill: kind === 'focalisation' ? { id: 'focalisation' } : kind === 'dissipation' ? incantationArcane().skill : spell ? castInfo(spell).skill : { id: 'langue' } };
    // Un Sort à plusieurs Vents se focalise au Vent de la Focalisation testée. HEPG 37 l.7
    const canal = kind === 'focalisation' && spell?.ventsDeMagie ? focusSkillFor(caster, spell, cat)?.spec : undefined;
    return [...castTestTalentDR(caster, teste, part, cat, canal ?? spell?.domain?.id, kind === 'focalisation' ? undefined : kind, spell ? duChaos(spell, cat).chaosMagic : undefined), ...(spell && estUneRune(spell) ? [] : circonstances)];
  }
  if (spell && estUneRune(spell)) return [];
  const armure = spell ? armourCastDRPenalty(caster, spell.ventsDeMagie ? undefined : spell.domain?.id, undefined, cat) : 0;
  const objet = ctx.dissipe && (isMagicMissile(ctx.dissipe) || emetUnProjectile(ctx.dissipe)) ? drContreLesProjectilesMagiques(caster, cat) : undefined;
  const robe = !spell || castInfoIsPrayer(spell) ? undefined : robeDUnAutreDomaine(caster, cat);
  const regleDeLaRobe = robe && ligneDeRegle('objet-d-un-autre-domaine', 'domaine-non-pratique', undefined, cat);
  const horsDomaine = robe && regleDeLaRobe && estLigneDeDR(regleDeLaRobe)
    ? { ...regleDeLaRobe, label: t('incantation.dr.robe', { robe: itemLabel(robe, cat) }), ref: { category: 'trappings', id: robe.trappingId! } } : undefined;
  return [
    ...(armure ? [{ label: t('incantation.dr.armure'), dr: -armure, famille: 'jet' as const, ref: refDeRegle('repousser-les-vents') }] : []),
    ...(horsDomaine ? [horsDomaine] : []),
    ...(spell && !robe && sansLaTenueDuVent(caster, spell, cat) ? [{ label: t('incantation.dr.tenue', { vent: ventDuDomaine(spell.domain?.id, cat) ?? '' }), dr: drDeTenue('tenue-inappropriee', cat), famille: 'jet' as const, ref: refDeRegle('repousser-les-vents') }] : []),
    ...(spell && kind !== 'dissipation' ? sansSaMalepierre(caster, spell, cat) : []),
    ...(kind === 'incantation' ? ctx.env.resistance ?? [] : []),
    ...(kind !== 'dissipation' && ctx.env.foule ? ctx.env.foule : []),
    ...(objet ? [{ label: itemLabel(objet.objet, cat), dr: objet.dr, famille: 'jet' as const, ref: objet.qualite.ref }] : []),
    ...(ctx.vise ? drContreLeSortQuiVise(caster, cat) : []),
    ...circonstances,
  ];
}

/** La somme des lignes d'une réussite (`lignesDuTestDeMagie`). LDB 10 l.19 */
export function castTestDRModsSurReussite(caster: Combatant, kind: CastTestKind, ctx: CastTestModsContext, cat: Catalogue = catalogueDuProcessus()): number {
  return sommeDesModificateursDR(lignesDuTestDeMagie(caster, kind, 'reussite', ctx, cat));
}

/** La somme des lignes de toute issue, celles du porteur comprises (`lignesDuTestDeMagie`). LDB 46 l.153 ; MDG 82 l.17 */
export function castTestDRModsInconditionnels(caster: Combatant, kind: CastTestKind, ctx: CastTestModsContext, cat: Catalogue = catalogueDuProcessus()): number {
  return sommeDesModificateursDR([...lignesDuTestDeMagie(caster, kind, 'toujours', ctx, cat), ...lignesDuTestDeMagie(caster, kind, 'porteur', ctx, cat)]);
}

/** Applique à un jet DÉJÀ obtenu ses modificateurs propres — même source pour le jet RNG, l'estimation, un dé SAISI
 *  (fixé/choisi) de la même valeur et la Résilience : `castTestDRModsInconditionnels`, puis `castTestDRModsSurReussite`
 *  si le jet ainsi modifié est réussi (CRB 024 l.58-63). Le doublement de Malepierre (`malepierreDR`) et celui de Ghyran
 *  en mer (`domainSeaFocalisationDoubled`) n'y sont pas (LDB 46 l.176 ; MDG 11 l.15). Rend `t` À L'IDENTIQUE quand le
 *  delta est nul. */
export function withCastTestDRMods(caster: Combatant, kind: CastTestKind, t: TestResult, ctx: CastTestModsContext, cat: Catalogue = catalogueDuProcessus()): TestResult {
  return modulateurDuTestDeMagie(caster, kind, ctx, cat)(t);
}

/** `withCastTestDRMods` pour tous les jets d'un même Test : ses lignes se lisent une fois, celles d'une réussite à la première ;
 *  `estime` : le jet n'est pas joué (`lignesAuDe`). */
export function modulateurDuTestDeMagie(caster: Combatant, kind: CastTestKind, ctx: CastTestModsContext, cat: Catalogue, estime = false): (t: TestResult) => TestResult {
  const policy = getTestPolicy(cat);
  const lignes = [...lignesDuTestDeMagie(caster, kind, 'toujours', ctx, cat), ...lignesDuTestDeMagie(caster, kind, 'porteur', ctx, cat)];
  let surReussite: number | undefined;
  return (t) => {
    const toujours = sommeDesModificateursDR(lignesAuDe(lignes, t.roll, estime)); // EDO 21 l.25
    const m = toujours ? bumpSL(t, drCompte(t, toujours), policy, cat) : t;
    if (!m.success) return m;
    surReussite ??= castTestDRModsSurReussite(caster, kind, ctx, cat);
    return surReussite ? bumpSL(m, surReussite, policy, cat) : m;
  };
}

/** Le lancement d'un Sort sans Test, au DR `sl` et au d100 de Localisation `localisation` de sa touche s'il en porte une.
 *  ADE II 21 l.457, l.463 ; PDTC 63 l.126 */
export const lancementSansTest = (sl = 0, localisation = 0): CastResult =>
  ({ cast: true, sansTest: true, roll: localisation, target: 0, base: 0, sl: issueAgregee(sl, true).sl, isCritical: false, isFumble: false });

/** Le lancement sans Test de `spell` par l'objet qui le porte, à son DR, dont le surplus se mesure au NI du Sort.
 *  ADE II 21 l.457, l.463 ; PDTC 63 l.126 ; LDB 47 l.17 */
export function lancementDeLObjet(caster: Combatant, spell: SpellLike, env: MagieDuTest, niMods: readonly CastingNumberMod[], localisation: number, cat: Catalogue): CastResult {
  const ni = castingNumberOf(spell, env, niMods, caster, cat);
  return { ...lancementSansTest(castInfo(spell).drSansTest, localisation), ...(ni === undefined ? {} : { niDeReference: ni }) };
}

/** Test d'Incantation / de Prière, sur son d100 tombé `de`. */
export function resolveCasting(
  caster: Combatant,
  spell: SpellLike,
  de: De,
  difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  /** Modificateur ponctuel au Test, calculé par l'ÉTAT qui connaît la géométrie :
   *  LDB 43 l.145. */
  extraMod = 0,
  /** Magie des mers (MDG 11 l.7-15) : contexte navigation + vent, fourni par l'appelant. */
  sea: { atSea?: boolean; wind?: string | null } = {},
  /** Rubrique de VENT du Domaine (`VDM 23 l.25-33` et ses 7 homologues) : circonstances du monde
   *  courant, fournies par l'appelant (état). */
  wind: WindContext = {},
  /** Magie ENVIRONNEMENTALE (`VDM 84-93` ; EER 040 l.15 ; EER 084 l.7-423) : état magique du LIEU
   *  (palier de Saturation + phénomènes arcaniques présents), fourni par l'appelant (état). */
  env: MagieDuTest,
  /** Modificateurs de NI apportés par le PORTEUR (objet porté, breuvage, support de lecture,
   *  Activité) — fournis par l'appelant ; ceux du LIEU sont lus dans `env`. */
  niMods: readonly CastingNumberMod[] = [],
  cat: Catalogue = catalogueDuProcessus(),
  /** Les sources d'Avantage du Test (`SupportDetail.avantage`). CRB 024 l.144 */
  sources: readonly LigneDeSource[] = [],
  /** La cible du jet : celle du Test qu'il refait (`cibleDuLancement`), sinon celle du lanceur. LDB 12 l.40 */
  cible: Cible | null = castTestTarget(caster, spell, difficulty, extraMod, cat, sources),
): CastResult {
  const info = castInfo(spell);
  if (info.sansTest) return lancementDeLObjet(caster, spell, env, niMods, toucheParLIncantation(spell) ? deTombe(de, { porteur: null, teste: testDuLancement(caster, spell, cat).teste }, cibleDuTest(0, undefined, 0, getTestPolicy(cat))).roll : 0, cat);
  if (!cible) return { cast: false, roll: 0, target: 0, sl: ECHEC_SANS_JET.sl, isCritical: false, isFumble: false };
  const jet = jeterLeDe({ porteur: caster.id, ...testDuLancement(caster, spell, cat) }, de, cible, undefined, getTestPolicy(cat), cat);
  const adj = withCastTestDRMods(caster, 'incantation', jet, { spell, sea, wind, env }, cat);
  // Malepierre (`LDB 46 l.176`, règle INCONDITIONNELLE) : doublement du DR obtenu tant que
  // la réserve de NI de l'objet PORTÉ n'est pas épuisée. Lecture SEULE ici (`malepierreReserveOf`) ;
  // l'écriture de la réserve (`consumeMalepierre`) vit au site de résolution (state layer), sur
  // `malepierreConsumed` figé sur le résultat.
  const malepierreConsumed = adj.success && !estUneRune(spell) ? malepierreDR(Math.max(0, adj.sl), malepierreReserveOf(caster, cat)) : 0;
  const res = evaluateCasting(caster, spell, malepierreConsumed ? bumpSL(adj, malepierreConsumed, getTestPolicy(cat), cat) : adj, !!sea.atSea, env, niMods, cat);
  const { dr } = cibleDe(jet);
  return { ...res, ...(dr ? { drDeLaCible: dr } : {}), ...(malepierreConsumed ? { malepierreConsumed } : {}) };
}

/**
 * CIBLE d'un Test d'Incantation / de Prière : `castingValue`, le modificateur ponctuel (`extraMod` : ward + Vents), la
 * Difficulté et les DR des effets actifs (`drDesEffets`) ; `null` quand la Compétence n'est pas maîtrisée. Celle que
 * `resolveCasting` jette, et contre laquelle s'évalue le dé choisi (`LDB 17 l.68`).
 */
export function castTestTarget(
  caster: Combatant,
  spell: SpellLike,
  difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT,
  extraMod = 0,
  cat: Catalogue = catalogueDuProcessus(),
  sources: readonly LigneDeSource[] = [],
): Cible | null {
  const info = castInfo(spell);
  if (info.sansTest || !knowsCastingSkill(caster, info.skill, cat)) return null;
  const lancement = testDuLancement(caster, spell, cat);
  const dr = sommeDesModificateursDR(drDesEffets(caster, etatsDuLancement(caster, lancement, cat), cat));
  return sources.reduce(avecSource, cibleDuTest(castingValue(caster, { ...info, ...lancement }, cat), difficulty, extraMod, getTestPolicy(cat), dr));
}

/**
 * Énumère les 100 jets possibles sans RNG — AUCUN effet de bord. Miroir exact de `resolveCasting` sous le même
 * contexte `ctx` : même cible (`castTestTarget`), son Soutien (`soutien`) compris, mêmes modificateurs propres
 * (`withCastTestDRMods`), même doublement de malepierre portée (`malepierreDR`), même issue (`evaluateCasting`).
 * `modulation` : ce que le jet reçoit de son porteur, que l'état connaît (`modulationDuJet`), à défaut de sa fiche
 * (`modulationDeLaFiche`), `null` si elle l'impose raté.
 */
export function castLandProbability(
  caster: Combatant, spell: SpellLike, ctx: Omit<CastTestModsContext, 'spell'>, cat: Catalogue = catalogueDuProcessus(),
  modulation: ModulationDuJet | null = modulationDeLaFiche(caster, testDuLancement(caster, spell, cat), cibleDuTest(0, undefined, 0, getTestPolicy(cat)), cat),
): number {
  const info = castInfo(spell);
  if (info.sansTest) return 1;
  const cible = castTestTarget(caster, spell, ctx.difficulty ?? info.difficulty, (ctx.extraMod ?? 0) + (ctx.soutien?.bonus ?? 0), cat, ctx.soutien?.avantage);
  if (!cible || !modulation) return 0;
  const policy = getTestPolicy(cat);
  const reserve = estUneRune(spell) ? 0 : malepierreReserveOf(caster, cat);
  const moduler = modulateurDuTestDeMagie(caster, 'incantation', { ...ctx, spell }, cat, true);
  const juger = jugeDeLIncantation(caster, spell, !!ctx.sea?.atSea, ctx.env, ctx.niMods, cat);
  let lands = 0;
  for (let r = 1; r <= 100; r++) {
    const t = moduler(issueModulee(r, cible, modulation, undefined, policy, cat));
    const double = t.success ? malepierreDR(Math.max(0, t.sl), reserve) : 0;
    const incante = juger(double ? bumpSL(t, double, policy, cat) : t);
    if (incante.cast) lands += ctx.passeLeContreSort?.(incante) ?? 1;
  }
  return lands / 100;
}

/** Le Test d'incantation `jet`, les DR `focalises` de la réserve ajoutés après son jugement nu ; une Maladresse n'en reçoit
 *  aucun. CRB 070 l.23, l.59 */
const avecLaReserve = (jet: TestResult, maladresse: boolean, focalises: number, cat: Catalogue): TestResult =>
  (focalises > 0 && !maladresse ? bumpSL(jet, focalises, getTestPolicy(cat), cat) : jet);

/**
 * Évalue un résultat d'incantation à partir d'un jet DÉJÀ obtenu (rejouable pour la Chance « +1 DR »).
 * Ne tire pas de dé : `t` porte le jet et le DR (déjà ajusté le cas échéant).
 */
export function evaluateCasting(
  caster: Combatant,
  spell: SpellLike,
  jet: TestResult,
  /** Bête/Ghur en mer (MDG 11 l.9) : Critique/Maladresse déclenchés aussi sur un résultat
   *  finissant par 0 (en plus des doubles). */
  atSea = false,
  /** Magie ENVIRONNEMENTALE (`VDM 87`, folio 198) : une Jonction saturée élargit l'Incantation
   *  Critique aux RÉUSSITES finissant par 0 — la Maladresse, elle, reste sur les seuls doubles. */
  env: MagieDuTest,
  /** Modificateurs de NI apportés par le PORTEUR — cf. `resolveCasting`. */
  niMods: readonly CastingNumberMod[] = [],
  cat: Catalogue = catalogueDuProcessus(),
): CastResult {
  return jugeDeLIncantation(caster, spell, atSea, env, niMods, cat)(jet);
}

/** `evaluateCasting` pour tous les jets d'une même incantation : ce que le jet ne change pas se lit une fois. */
function jugeDeLIncantation(
  caster: Combatant, spell: SpellLike, atSea: boolean, env: MagieDuTest, niMods: readonly CastingNumberMod[] | undefined, cat: Catalogue,
): (jet: TestResult) => CastResult {
  const info = castInfo(spell);
  const ni = info.requireNI || (spell.lecture && !estUneRune(spell)) ? garanti(castingNumberOf(spell, env, niMods, caster, cat), spell.id, 'NI du Sort incanté') : undefined;
  const elargiEnMer = domainSeaWidensCritFumble(auVentDuLieu(caster, spell, env, cat), atSea, cat);
  const elargiAuLieu = !castInfoIsPrayer(spell) && environmentWidensCrit(env, cat);
  const favori = favoriDuFlux(spell, env, caster, cat);
  const reserve = reserveAuDr(caster, spell, cat);
  // `base` : le Niveau de Compétence du lanceur, RELU à sa source canonique — jamais `t.base`, que le
  // seam de jet a chargé de la valeur TESTÉE (Avantage, contrecoup, ward, Soutien fondus). LDB 12 l.160.
  const base = castingBaseValue(caster, info, cat);
  const sansCritique = !castInfoIsPrayer(spell) && doublesImparfaits(caster, cat) !== undefined;
  const surplusDuTalent = castInfoIsPrayer(spell) ? 0 : surplusDesTalents(caster, domaineDuLancement(caster, spell, cat), cat);
  return (jet) => {
    const finitParZero = jet.roll % 10 === 0;
    const isCritical = jet.success && (favori || ((jet.isDouble || (finitParZero && (elargiEnMer || elargiAuLieu))) && !sansCritique));
    const isFumble = (jet.isDouble || (finitParZero && elargiEnMer)) && !jet.success;
    const focalises = isFumble ? 0 : reserve;
    const lance = avecLaReserve(jet, isFumble, focalises, cat);
    const cast = lance.success && (!info.requireNI || lance.sl >= ni!);
    return { cast, roll: jet.roll, ...cibleMesuree(lance), sl: lance.sl, base, isCritical, isFumble, ...(focalises ? { drDeReserve: focalises } : {}), ...(env.resistance ? { resistance: sommeDesModificateursDR(env.resistance) } : {}), ...(info.requireNI ? { niRequired: ni } : ni !== undefined ? { niDeReference: ni } : {}), ...(surplusDuTalent ? { surplusDuTalent } : {}) };
  };
}

// ── Résistance à la Magie : le DR du Sort CONTRE une cible ────────────────────────────────────────
/** Ce qu'une Résistance à la Magie lit du Sort qu'elle affaiblit : son Domaine au lancement et sa famille. */
export interface SortSubi { domain?: { id: string }; famille?: SpellLike['famille'] }

type OpDeResistance = Extract<GameOp, { op: 'incomingSpellDRMod' }>;

/** Les `domaines` et `familles` d'`incomingSpellDRMod` couvrent-ils le Sort subi ? Sans eux, tout Sort. HEPG 09 l.182 */
function viseLeSort({ domains: domaines, familles }: OpDeResistance, sort: SortSubi | undefined): boolean {
  if (!domaines && !familles) return true;
  return !!domaines?.some((id) => id === sort?.domain?.id) || (sort?.famille !== undefined && !!familles?.some((f) => f === sort.famille));
}

/** L'op affaiblit-elle le Sort `sort` contre sa cible, plutôt qu'à son Test (`auTest`) ? */
const affaiblitContreLaCible = (op: OpDeResistance, sort: SortSubi | undefined): boolean => !op.auTest && viseLeSort(op, sort);

/** Le modificateur de DR le plus fort parmi les objets qui servent `c`. HEPG 09 l.182 */
function objetSpellDRMod(c: Combatant, cat: Catalogue, sort: SortSubi | undefined): number {
  return (c.items ?? []).filter((it) => sertAuPorteur(c, it, cat)).flatMap(passifsDeLaFiche).reduce((fort, op) =>
    (op.op === 'incomingSpellDRMod' && affaiblitContreLaCible(op, sort) ? Math.min(fort, valeurSansTirage(op.amount, c, cat)) : fort), 0);
}

/** Σ des modificateurs de DR portés par les TRAITS de `c` (op passive `incomingSpellDRMod`, lue PAR ID
 *  comme `skillDRBonus`) — `amount` × Indice du trait (`LDB 85 l.302`). Négatif = réduction. PUR. */
export function traitSpellDRMod(c: Combatant, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  let n = 0;
  for (const t of traitsAgissants(c)) {
    for (const op of entreeDe('traits', t.id, cat)?.passive ?? []) {
      if (op.op === 'incomingSpellDRMod' && affaiblitContreLaCible(op, sort)) n += valeurSansTirage(op.amount, c, cat) * Math.max(1, t.value ?? 1);
    }
  }
  return n;
}

/** Σ des modificateurs de DR portés par les TALENTS de `c` — collecteur canonique `talentPassiveMods`
 *  (op répétée par niveau, `LDB 10 l.1022` : « réduit de 2 par point »). Négatif = réduction. PUR. */
export function talentSpellDRMod(c: Combatant, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  let n = 0;
  for (const m of talentPassiveMods(c, cat)) if (m.op.op === 'incomingSpellDRMod' && affaiblitContreLaCible(m.op, sort)) n += valeurSansTirage(m.op.amount, c, cat);
  return n;
}

/** Modificateur de DR du TALENT le plus fort parmi `targets` — « le plus haut score du Talent Résistance
 *  à la Magie dans la zone de sa cible » (`LDB 10 l.1022`) : UN seul modificateur pour tout le lancement,
 *  jamais un par cible. Le TRAIT, lui, reste per-cible (`LDB 85 l.302` ne parle que de la créature). */
export function zoneTalentSpellDRMod(targets: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  return targets.reduce((best, t) => Math.min(best, talentSpellDRMod(t, cat, sort)), 0);
}

/** Ce que `cibles` ôtent au Test qui lance `sort` sur elles : la somme de `lignesDeResistance`. */
export const resistanceAuTest = (cibles: readonly Combatant[], sort: SpellLike, cat: Catalogue = catalogueDuProcessus()): number =>
  sommeDesModificateursDR(lignesDeResistance(cibles, sort, cat));

/** Les lignes de DR que `cibles` opposent au Test qui lance `sort` sur elles, chacune au nom de ce qui la porte (op passive
 *  `incomingSpellDRMod.auTest`) : la plus forte Résistance à la Magie, celles qui se cumulent, puis celles qui ne jouent que d'un Sort nuisible ; aucune pour une Prière. CRB 115 l.174 ;
 *  CRB 021 l.394 ; EER 084 l.453 ; CRB 067 l.324 */
export function lignesDeResistance(cibles: readonly Combatant[], sort: SpellLike, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (castInfoIsPrayer(sort)) return [];
  const au = (test: NonNullable<OpDeResistance['auTest']>): LigneDeDR[] => cibles.flatMap((c) => [...passifsAvecLesTraits(c, cat), ...(c.passifsProjetes ?? [])].flatMap((m) => {
    if (m.op.op !== 'incomingSpellDRMod' || m.op.auTest !== test || !viseLeSort(m.op, sort)) return [];
    const dr = valeurSansTirage(m.op.amount, c, cat);
    return dr ? [{ label: test === 'plusForte' ? t('incantation.dr.resistance') : passivePartLine(m, dr, cat).label, dr, famille: 'circonstance' as const, ref: cibleEnVue(m.src) }] : [];
  }));
  const plusForte = maxBy(au('plusForte'), (l) => -l.dr)?.item;
  return [...(plusForte ? [plusForte] : []), ...au('chacune'), ...(spellIsOffensive(sort, cat) ? au('nuisible') : [])];
}

/** Le lancement `res` de `sort` une fois ses `cibles` connues : la part de leur résistance (`resistanceAuTest`) absente de son DR
 *  (`resistance`), le Sort qui retombe sous son NI, ou sous 0 DR quand son Test n'en exige aucun, et la ligne qui le dit ; ni un
 *  Sort `sansTest` ni une `puissanceTotale` ne retombent. `res` à l'identique et sans ligne quand le jet la compte déjà.
 *  CRB 115 l.174 ; CRB 021 l.394 ; EER 084 l.453 ; ADE II 21 l.463 ; LDB 46 l.31 ; CRB 070 l.16 */
export function sousLaResistance<R extends Pick<CastResult, 'niRequired' | 'resistance' | 'sansTest' | 'puissanceTotale'> & { sl: number; cast?: boolean }>(
  res: R, cibles: readonly Combatant[], sort: SpellLike, cat: Catalogue = catalogueDuProcessus(),
): { res: R; lignes: EntreeDuJournal[] } {
  const resistance = resistanceAuTest(cibles, sort, cat);
  const reste = resistance - (res.resistance ?? 0);
  const cible = reste < 0 ? maxBy(cibles, (c) => -resistanceAuTest([c], sort, cat))?.item : undefined;
  if (!cible) return { res, lignes: [] };
  const sl = res.sl + reste;
  return {
    res: { ...res, sl, resistance, ...(res.cast ? { cast: !!res.sansTest || !!res.puissanceTotale || sl >= (res.niRequired ?? 0) } : {}) },
    lignes: [entreeDEtapeDuSort({ etape: 'resistanceALaMagie', cible: { id: cible.id, nom: nomDe(cible) }, reduction: -reste })],
  };
}

/** Modificateur de DR d'un Sort CONTRE `target` : le TRAIT de la cible, l'OBJET qui la sert et le TALENT de la zone
 *  (`zoneTalentMod`, défaut = celui de la cible seule).
 *  Cumul TRAIT↔TALENT : le plus FORT seul (#1040 ; lecture littérale du Talent — `LDB 10 l.1022` ; divergence d'origine #1007) ;
 *  entre talents : le plus haut seul (même passage). PUR. */
export function spellDRModFor(target: Combatant, zoneTalentMod: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  return Math.min(traitSpellDRMod(target, cat, sort), objetSpellDRMod(target, cat, sort), zoneTalentMod ?? talentSpellDRMod(target, cat, sort));
}

/** DR d'un Sort tel que le subit `target` : `max(0, sl + spellDRModFor(target))`. SITE UNIQUE de la
 *  réduction — Dégâts du Projectile, `ctx.issue` des Flows, zone posée, invocation, téléportation. PUR. */
export function spellSLFor(sl: number, target: Combatant, zoneTalentMod: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  return Math.max(0, sl + spellDRModFor(target, zoneTalentMod, cat, sort));
}

/** Le Sort atteint-il encore son NI CONTRE `target` une fois son DR réduit ? Composition de deux
 *  passages : `LDB 46 l.24` (« Si votre DR est égal ou supérieur au NI du Sort, il est lancé ») et
 *  `LDB 85 l.302` (« Le DR de tous les Sorts l'affectant est réduit du nombre indiqué »). Une cible
 *  SANS réduction n'est jamais regatée (le `cast` du jet fait foi, « Puissance totale » comprise). PUR. */
export function spellLandsOn(cr: Pick<CastResult, 'cast' | 'sl' | 'niRequired' | 'resistance'>, target: Combatant, zoneTalentMod: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): boolean {
  return cr.cast && sousLeNi(cr, target, zoneTalentMod, cat, sort) === null;
}

/** Le DR réduit et le NI du Sort `cr` quand la Résistance à la Magie de `target` le fait retomber sous son NI ; `null` s'il
 *  l'atteint encore, ou sans réduction, ou sans NI. LDB 46 l.24 ; LDB 85 l.302 */
export function sousLeNi(cr: Pick<CastResult, 'sl' | 'niRequired' | 'resistance'>, target: Combatant, zoneTalentMod: number | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): { dr: number; ni: number } | null {
  if (cr.niRequired == null || (!cr.resistance && spellDRModFor(target, zoneTalentMod, cat, sort) === 0)) return null;
  const dr = spellSLFor(cr.sl, target, zoneTalentMod, cat, sort);
  return dr >= cr.niRequired ? null : { dr, ni: cr.niRequired };
}

/** Un Sort lancé sur ses `cibles` : de son résultat, ce que `sousLaResistance` et `sousLeNi` en jugent, et le modificateur de
 *  Résistance à la Magie du Talent dans leur zone (`zoneTalentSpellDRMod`). LDB 46 l.24 ; LDB 85 l.302 ; LDB 10 l.1022 */
export interface PorteeDuSort extends Pick<CastResult, 'cast' | 'sl' | 'niRequired' | 'resistance' | 'sansTest' | 'puissanceTotale'> {
  zoneTalentMod: number;
  cibles: readonly string[];
  /** Le Sort, au Domaine où il est lancé. HEPG 09 l.182 */
  subi: SortSubi;
}

/** La portée du lancement du Sort `subi` sur `cibles`. LDB 10 l.1022 ; HEPG 09 l.182 */
export const porteeDuLancement = ({ cast, sl, niRequired, resistance, sansTest, puissanceTotale }: CastResult, cibles: readonly Combatant[], cat: Catalogue, subi: SortSubi): PorteeDuSort =>
  ({ cast, sl, niRequired, resistance, sansTest, puissanceTotale, zoneTalentMod: zoneTalentSpellDRMod(cibles, cat, subi), cibles: cibles.map((t) => t.id), subi });

/** Le modificateur de Résistance à la Magie du Talent que `target` oppose au Sort `p` : celui de la zone pour une cible du
 *  lancement, le sien sinon. LDB 10 l.1022 */
export function modDeZoneContre(p: PorteeDuSort, target: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return p.cibles.includes(target.id) ? p.zoneTalentMod : talentSpellDRMod(target, cat, p.subi);
}

/** DR du Sort `p` tel que le subit `target` (`spellSLFor`). LDB 85 l.302 ; LDB 10 l.1022 */
export function drDuSortContre(p: PorteeDuSort, target: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return spellSLFor(p.sl, target, modDeZoneContre(p, target, cat), cat, p.subi);
}

/** Le sous-NI du Sort `p` contre `target` (`sousLeNi`, Talent de la zone pour une cible du lancement). LDB 46 l.24 ; LDB 85 l.302 ; LDB 10 l.1022 */
export function sousLeNiContre(p: PorteeDuSort, target: Combatant, cat: Catalogue = catalogueDuProcessus()): { dr: number; ni: number } | null {
  return sousLeNi(p, target, modDeZoneContre(p, target, cat), cat, p.subi);
}

/** Issue d'un Contre-sort (Dissipation, LDB 46 l.159). */
export interface CounterspellOutcome {
  /** Le contre-lanceur GAGNE le Test opposé : le Sort est dissipé. */
  dispelled: boolean;
  /** Jet de Langue (Magick) du contre-lanceur (affichage/journal). */
  counter: TestResult;
  /** DR que garde le Sort non dissipé : le DR NET (signé) du Test opposé (LDB 46 l.159), ou celui du Test d'Incantation
   *  (CRB 070 l.149). */
  drDuSort: number;
  log: EntreeDuJournal;
}

/** L'exclusion des Prières (Bénédictions/Miracles) est une INFÉRENCE maison du mot « Sort » de
 *  `LDB 46 l.159` — aucun passage n'énonce le cas des Prières, dont la branche de résolution vit
 *  ailleurs (`LDB 40`). */
export function isDispellableSpell(spell: SpellLike): boolean {
  return !castInfoIsPrayer(spell);
}

/** Le jet `res` du lancement de `sort` est-il une Incantation Critique ? Jamais pour une Prière (LDB 40 l.13) ni une rune (DPG 34 l.443), ni pour un Sort de
 *  Magie Mineure au CRB (CRB 070 l.19). LDB 46 l.26-32 */
export function incantationCritique(res: Pick<CastResult, 'isCritical'>, sort: SpellLike, cat: Catalogue = catalogueDuProcessus()): boolean {
  return res.isCritical && !castInfoIsPrayer(sort) && !estUneRune(sort) && !(sort.famille === 'mineure' && politiqueDIncantation('magieMineureSimple', cat));
}

/** Le Test de dissipation par la Résistance à la Magie. DPG 34 l.219 */
export const RESISTANCE_A_LA_MAGIE = { characteristic: 'force-mentale', contexte: 'dissipation' } as const;

/** Le Test de dissipation `teste` est-il celui de la Résistance à la Magie ? DPG 34 l.219, l.225 */
export const parLaResistance = (teste: CeQueTeste | SujetContextualise): boolean => teste.characteristic === RESISTANCE_A_LA_MAGIE.characteristic && !teste.skill;

const donne = (c: Combatant, op: 'dissipeParForceMentale' | 'dissipationSansPortee', cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === op);

/** `c` dissipe-t-il par sa Résistance à la Magie sans limite de portée ? DPG 34 l.361 */
export const resisteSansPortee = (c: Combatant, cat: Catalogue): boolean => donne(c, 'dissipeParForceMentale', cat) && donne(c, 'dissipationSansPortee', cat);

/** `c` peut-il dissiper par sa Résistance à la Magie, un Sort `persistant` compris ? DPG 34 l.219, l.361 */
export const dissipeParResistance = (c: Combatant, cat: Catalogue, persistant = false): boolean => (persistant ? resisteSansPortee(c, cat) : donne(c, 'dissipeParForceMentale', cat));

/** `c` peut-il tenter la dissipation par Langue (Magick), que rien ne lui interdit (`castBlockedBy`) ? LDB 46 l.159, l.163 ;
 *  ADE3 56 l.137 */
const dissipeParLangue = (c: Combatant, cat: Catalogue): boolean =>
  knowsCastingSkill(c, incantationArcane().skill, cat) && castBlockedBy(c, 'dissipation', cat) === null;

/** Qui peut jeter le Test de Contre-sort, ou de dissipation d'un Sort `persistant`. LDB 46 l.159, l.163 ; DPG 34 l.219, l.361 ;
 *  https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717 */
export const peutDissiper = (c: Combatant, cat: Catalogue, persistant = false): boolean =>
  dissipeParLangue(c, cat) || dissipeParResistance(c, cat, persistant);

/** Le Test de Contre-sort de `c`, ou de dissipation d'un Sort `persistant` : Langue (Magick) sur sa Caractéristique
 *  d'incantation, ou sa Résistance à la Magie quand elle vaut mieux, le DR que le lieu `env` donne à chacune compris, ou qu'il
 *  ne peut tenter l'autre. LDB 46 l.159 ; LDB 12 l.28 ; ADE II 13 l.15 ; DPG 34 l.219 */
export function voieDuContreSort(c: Combatant, env: MagicEnvironment, cat: Catalogue, persistant = false): SujetContextualise {
  const test = incantationArcane();
  const langue: SujetContextualise = { ...sujetDIncantation(c, test, cat), contexte: 'dissipation' };
  if (!dissipeParResistance(c, cat, persistant)) return langue;
  if (!dissipeParLangue(c, cat) || cannotDefend(c, cat, test.skill)) return RESISTANCE_A_LA_MAGIE;
  const valeur = (teste: SujetContextualise): number =>
    testValue(c, teste, undefined, cat) + 10 * sommeDesModificateursDR(lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env, teste }, cat));
  return valeur(langue) + castPenaltyMod(c, 'langue', undefined, cat) >= valeur(RESISTANCE_A_LA_MAGIE) ? langue : RESISTANCE_A_LA_MAGIE;
}

/** Le Test de Prière. LDB 40 l.36 */
export const TEST_DE_PRIERE = { skill: { id: 'priere' } } as const satisfies TestDesigne;

/** La Difficulté du Contre-sort. LDB 46 l.159 */
export const DIFFICULTE_DU_CONTRE_SORT: Difficulty = 'intermediaire';

/** Reconstruit le Test d'Incantation FIGÉ d'un résultat d'incantation, pour l'opposition du
 *  Contre-sort (LDB 46 l.159). Source unique. La valeur NUE (`base`) traverse : c'est elle que le
 *  départage à DR égal compare (LDB 12 l.160). */
export function castTestOf(res: Pick<CastResult, 'roll' | 'sl' | 'base' | 'sansTest' | 'cast'> & CibleMesuree, cat: Catalogue = catalogueDuProcessus()): TestResult {
  const { success } = res.sansTest ? issueAgregee(res.sl, res.cast) : evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat), cat);
  return { roll: res.roll, ...cibleMesuree(res), success, sl: res.sl, isDouble: isDoubleRoll(res.roll), ...(res.base != null ? { base: res.base } : {}) };
}

/** La cible mesurée du Test d'Incantation posé `res`, sans les modificateurs propres au Test, que son dé refait reçoit de
 *  nouveau (`withCastTestDRMods`) : `cibleDe` en rend la cible du dé neuf, `cibleBrute` celle du dé inversé. LDB 12 l.40, l.42 ;
 *  LDB 17 l.68 ; CRB 024 l.58-63 */
export function cibleDuLancement(res: CibleMesuree & Pick<CastResult, 'drDeLaCible'>): CibleMesuree {
  const nue = avecDR(cibleBrute({ ...res, roll: 0, drComptes: res.drDeLaCible }), (res.drDAvantage ?? 0) + (res.drDeSequelle ?? 0));
  return cibleMesuree({ ...res, drComptes: nue.dr });
}

/** Issue d'un Contre-sort : le jet du contre-lanceur DÉJÀ obtenu (`counterT`, DR déjà ajustés) de son Test `teste` opposé au Test
 *  d'Incantation figé `castT`. Source UNIQUE de l'opposition et du journal, lue par l'applier de la bande du
 *  Contre-sort. La valeur NUE du contre-lanceur est RELUE ici, jamais héritée du `counterT`, dont
 *  la valeur testée porte le Soutien du groupe uni. LDB 46 l.159 ; LDB 12 l.160, l.189 */
export function counterspellOutcomeFrom(
  counter: Combatant, counterT: TestResult, castT: TestResult, cat: Catalogue = catalogueDuProcessus(), teste: CeQueTeste = { skill: incantationArcane().skill },
): CounterspellOutcome {
  const nue = { ...counterT, base: parLaResistance(teste) ? skillBaseValue(counter, teste, cat) : castingBaseValue(counter, incantationArcane(), cat) };
  const opp = resolveOpposed(castT, nue, getTestPolicy(cat)); // le lanceur tient le rôle « attaquant »
  const dispelled = opp.winner === 'defenseur';
  const net = castT.sl - counterT.sl;
  return {
    dispelled,
    counter: nue,
    drDuSort: politiqueDIncantation('drApresContreSort', cat) === 'incantation' ? castT.sl : net,
    log: {
      sorte: 'jet',
      camp: campDuJet(nomDe(counter), { teste, difficulte: DIFFICULTE_DU_CONTRE_SORT }, counterT, cat),
      reussi: dispelled,
      contexte: { id: 'contreSort', net },
    },
  };
}

/** Les Domaines où `c` peut incanter une dissipation : tous ceux d'Arcane qu'il pratique, sinon celui du Chaos ; vide :
 *  jamais appariable. LDB 46 l.165 ; HEPG 35 l.23 */
function domainesDeDissipation(c: Combatant, cat: Catalogue): string[] {
  const chaos = chaosDomainOf(c, cat);
  const arcanes = domainesPratiques(c, cat);
  return arcanes.length || chaos === undefined ? arcanes : [chaos];
}

/** Partenaires de Test Soutenu de `c` parmi `candidates` : un même Domaine de dissipation (`LDB 46 l.165`) et non
 *  mutuellement hostiles (on n'unit pas sa voix à celle d'un adversaire — maison, `effectivelyHostile`
 *  est la SOURCE UNIQUE du camp). PUR. */
export function soutenuPartners(c: Combatant, candidates: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const domaines = domainesDeDissipation(c, cat);
  return candidates.filter((o) => o.id !== c.id && domainesDeDissipation(o, cat).some((d) => domaines.includes(d)) && !effectivelyHostile(c, o));
}

/** L'issue d'un Projectile magique : l'Incantation, et le coup qu'elle porte. */
export interface MissileResult extends CastResult, Pick<AttackResult, 'emplacement'> {
  hit: boolean;
  location?: HitLocation;
  damage?: number; // dégâts bruts (avant mitigation)
  woundsLost?: number; // Blessures du coup, non plafonnées aux PB — LDB 13 l.159
  defenderDefeated: boolean;
  /** Blessures critiques INFLIGÉES, posées à la clôture de la touche (`clore`), seule émission. LDB 18 l.17 ;
   *  LDB 46 l.30 ; LDB 63 l.30. */
  critiques?: number;
  /** Les termes de la touche (`coupApplique`), journalisée à l'application. LDB 18 l.53. */
  issue?: ToucheDuCoup;
  /** Les incidents de la touche posés par les modifiers, qui voyagent avec elle jusqu'à sa ligne appliquée. LDB 47 l.275 */
  incidents?: readonly IncidentDuCoup[];
  /** Les Dégâts de la touche sont subis par un autre que la cible (`AttackResult.degatsTransferes`). LDB 43 l.107 */
  degatsTransferes?: boolean;
}

/** Un Sort que le moteur nomme dans un journal : son id stable. */
export type SortNomme = SpellLike & { id: string };

/** Résout un Projectile magique (Incantation puis Dégâts façon attaque). */
export function resolveMagicMissile(
  caster: Combatant,
  target: Combatant,
  spell: SortNomme,
  de: De,
  extraMod = 0,
  /** Magie des mers (MDG 11 l.7-15) : le Projectile magique EST un Test d'Incantation
   *  (LDB 46 l.24 : « Pour lancer un Sort, effectuez un Test de Langue (Magick) ») — même contexte que `resolveCasting`. */
  sea: { atSea?: boolean; wind?: string | null } = {},
  /** Rubrique de VENT du Domaine — même contexte que `resolveCasting`. */
  wind: WindContext = {},
  /** Magie ENVIRONNEMENTALE (`VDM 85`) — même contexte que `resolveCasting`. */
  env: MagieDuTest,
  cat: Catalogue = catalogueDuProcessus(),
  sources: readonly LigneDeSource[] = [],
  /** Même cible que `resolveCasting`. */
  cible: Cible | null | undefined = undefined,
): MissileResult {
  const cr = resolveCasting(caster, spell, de, castInfo(spell).difficulty, extraMod, sea, wind, env, undefined, cat, sources, cible);
  return evaluateMissile(caster, target, spell, cr, undefined, undefined, cat);
}

/** Dégâts d'un Projectile magique contre une cible qui en subit `sl` DR (`spellSLFor`), Bonus de Force Mentale du lanceur
 *  et ce que ses Talents ajoutent à un Miracle (`bonusDeMiracle`) compris — SITE UNIQUE. Le DR s'y ajoute (LDB 46 l.104),
 *  ou sous une table les seuls DR versés à sa colonne Dégâts (`missileOvercastDamageBonus` ; VDM 10 l.68, l.198 ; CRB 070 l.31, l.77). */
export function degatsDuProjectile(
  caster: Combatant, degatsDuSort: number, sl: number, overcastDamageSteps: number, source: OvercastSource, cat: Catalogue = catalogueDuProcessus(),
): number {
  return degatsDuSort + (missileOvercastDamageBonus(source, overcastDamageSteps, cat) ?? Math.max(0, sl)) + bonusDe(caster, 'force-mentale', undefined, cat)
    + (source === 'miracle' ? bonusDeMiracle(caster, 'degatsDeMiracle', cat) : 0);
}

/** L'Incantation que délivre une attaque de Souffle (LDB 47 l.505 ; LDB 51 l.17 ; CRB 070 l.443), sérialisable : le Sort, son
 *  jet, sa marge sur le NI (`margeSurLeNi`), sa durée et son identité dissipable, Projectile magique ou non (`missile`), et sa portée, les pas de Surincantation alloués aux Dégâts et sa source de Surincantation. */
export interface IncantationDuProjectile extends PorteeDuSort {
  sort: { id: string; roll: number; marge: number } & Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'sourceSpell'>;
  missile: boolean;
  overcastDamageSteps: number;
  source: OvercastSource;
}

/** Dégâts de l'Incantation `inc` contre `target`, sur le DR tel que `target` le subit ; ceux du Sort seuls s'il n'est pas un
 *  Projectile magique. LDB 46 l.104 ; CRB 070 l.443 ; LDB 85 l.302 ;
 *  LDB 10 l.1022 */
export function degatsDuProjectileContre(
  caster: Combatant, degatsDuSort: number, inc: IncantationDuProjectile, target: Combatant, cat: Catalogue = catalogueDuProcessus(),
): number {
  return inc.missile ? degatsDuProjectile(caster, degatsDuSort, drDuSortContre(inc, target, cat), inc.overcastDamageSteps, inc.source, cat) : degatsDuSort;
}

/** `spell` tel qu'il touche les autres cibles de sa Zone : les Dégâts, les PA ignorés et les effets de `voisins`, jamais ceux de sa
 *  cible. LDB 48 l.250 ; CRB 071 l.207 */
export const sortDesVoisins = <S extends Pick<EntreeDuDataset<'spells'>, 'damage' | 'bypass' | 'effects'>>(spell: S, voisins: NonNullable<EntreeDuDataset<'spells'>['voisins']>): S =>
  ({ ...spell, damage: voisins.damage, bypass: voisins.bypass, effects: voisins.effects ?? { kind: 'sequence', etapes: [] } });

/** `spell` tel que le lance l'op `wounds` à `projectile` de son Flow, aux Dégâts `degats` : un Projectile magique nu, sans autre effet ni
 *  cible. LDB 46 l.104 ; VDM 63 l.267 */
export const sortDuProjectile = <S extends EntreeDuDataset<'spells'>>(spell: S, op: Extract<GameOp, { op: 'wounds' }>, degats: number): S => ({
  ...spell, missile: true, damage: degats, bypass: op.ignoreAP ? 'all' : op.bypassArmour, ignoreBE: !!op.ignoreTB, effects: { kind: 'sequence', etapes: [] },
  breathAttack: undefined, bonusFromBypass: undefined, missileContre: undefined, voisins: undefined, cibleObjet: undefined, localisationAuChoix: undefined,
});

/** « Puissance totale » d'une Incantation Critique : le Sort est lancé (LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16). Les
 *  dizaines du dé vont à la seule Surincantation (`castOvercastBudget`), jamais au DR du Sort. */
export function applyFullPower(res: CastResult): CastResult {
  // Le NI ne s'oppose plus au lancement : `niRequired` tombe, donc le DR réduit par une Résistance à la Magie ne le
  // re-confronte pas (#1007).
  return { ...res, cast: true, puissanceTotale: true, niRequired: undefined };
}

/** Les DR du Test au-delà du NI de `res`, négatifs en deçà. TOS 27 l.19 ; TOS 28 l.5 ; CCF 14 l.29 */
export const margeSurLeNi = (res: Pick<CastResult, 'sl' | 'niRequired' | 'niDeReference'>): number => res.sl - (res.niRequired ?? res.niDeReference ?? 0);

/** Le Sort inflige-t-il des Dégâts à sa cible : Projectile magique, Souffle, ou op de Blessures sur la cible. LDB 46 l.30 ;
 *  LDB 47 l.451 */
export function sortInfligeDesDegats<E>(spell: SpellLike & { effects?: Flow<E> }): boolean {
  return attaqueSaCible(spell) || spellOps(spell.effects, 'target').some((o) => o.op === 'wounds');
}

/** La politique d'Incantation Critique du lanceur que conduit le moteur, seul à ne pas choisir lui-même. LDB 46 l.28-32 */
export function defaultCritChoice(res: Pick<CastResult, 'cast'>, degats: boolean): CritChoice {
  return !res.cast ? 'puissance' : degats ? 'critique' : 'ineluctable';
}

/** « Puissance totale » est-elle l'effet d'Incantation Critique retenu (`LDB 46 l.31`, `VDM 10 l.55`) ? */
function fullPowerChosen(res: CastResult, critChoice: CritChoice | undefined): boolean {
  return res.isCritical && critChoice === 'puissance';
}

/** Les DR que « Puissance totale » retenue ajoute à la Surincantation : les dizaines du dé. VDM 10 l.55 ; CRB 070 l.16 */
const dizainesDePuissance = (res: CastResult, critChoice: CritChoice | undefined, cat: Catalogue): number =>
  (fullPowerChosen(res, critChoice) && politiqueDIncantation('puissanceTotale', cat) === 'lanceEtDizaines' ? Math.floor((res.roll % 100) / 10) : 0);

/** Surplus de Surincantation d'un lancement résolu de `caster`, en DR — SITE UNIQUE (modale, réglages `incantation.surincantation…`,
 *  plan de l'IA) : le DR et les dizaines de « Puissance totale » au-delà du NI effectif figé au jet (`niRequired`), sous le
 *  plafond (`surplusDeSurincantation`), plus ce qu'ajoutent les Talents (`surplusDuTalent`). 0 si le Sort n'est pas lancé, effet d'Incantation Critique compris, ou s'il est dissipé.
 *  `LDB 47 l.17`, `l.21` ; `LDB 46 l.135`, `l.159` ; `LDB 41 l.21` ; `LDB 42 l.13` ; `VDM 10 l.55`, `l.196` ; `CRB 070 l.16`, `l.75`. */
export function castOvercastSurplus(spell: { famille?: string }, res: CastResult, critChoice: CritChoice | undefined, caster: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  if (!castAfterCrit(res, critChoice)) return 0;
  return surplusDeSurincantation(overcastSourceOf(spell), res.sl + dizainesDePuissance(res, critChoice, cat), res.niRequired ?? res.niDeReference ?? 0, caster, cat) + (res.surplusDuTalent ?? 0);
}

/** Le coût en DR d'un pas de Surincantation de `spell` lancé par `caster` : celui de sa source (`overcastStepCost`), ou du
 *  Vent qu'il canalise (`pasSousLeContrecoup`). L'échelle qu'un Sort imprime garde son intervalle (`cransDOption`).
 *  `LDB 47 l.17` ; `VDM 10 l.196` ; `EDOC 100 l.5` */
export const coutDuPasDeSurincantation = (caster: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): number =>
  pasSousLeContrecoup(contrecoupsDuSort(caster, spell, 'incantation', cat), overcastStepCost(overcastSourceOf(spell), cat));

/** Le BUDGET en pas que ce surplus (`castOvercastSurplus`) paie sur les axes généraux, mesuré avant toute cible : la
 *  Résistance à la Magie n'y entre pas (#1023). `LDB 47 l.17` ; `VDM 10 l.196`. */
export function castOvercastBudget(spell: SpellLike, res: CastResult, critChoice: CritChoice | undefined, caster: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.floor(castOvercastSurplus(spell, res, critChoice, caster, cat) / coutDuPasDeSurincantation(caster, spell, cat));
}

/** Le Sort est-il lancé une fois l'effet d'Incantation Critique retenu appliqué ? « Puissance
 *  totale » repêche un DR insuffisant (LDB 46 l.31, `VDM 10 l.55`) ; un Sort dissipé ne l'est pas
 *  (`LDB 46 l.159`) — prédicat UNIQUE partagé par la pose du gabarit de zone, la Surincantation et
 *  la confirmation du lancement. */
export function castAfterCrit(res: CastResult, critChoice: CritChoice | undefined): boolean {
  return !res.dispelled && (res.cast || fullPowerChosen(res, critChoice));
}
/** La source de Dégâts qu'est le Sort ou la Prière `spell` lancé par `caster`. LDB 46 l.104 ; LDB 85 l.134 ; DPG 34 l.149 */
export const sourceDesDegatsDuSort = (caster: Combatant, spell: SortNomme, cat: Catalogue): SourceDeDegats => ({
  types: typesDuSort(spell.id, auDomaineDuLancement(caster, spell, cat).domain?.id, cat), magique: true, provenance: vientDUnSort(spell.id, cat) ? 'sort' : 'priere', attaquant: caster,
});

/** Les Blessures que `damage` Dégâts du Projectile magique `spell` infligent à `target` en `loc`, au moins `plancher`. LDB 46 l.104 ; LDB 48 l.106, l.397 ; LDB 13 l.159 */
export function blessuresDuProjectile(caster: Combatant, target: Combatant, spell: SortNomme, damage: number, loc: HitLocation, cat: Catalogue = catalogueDuProcessus(), plancher = 1): number {
  const spellDmg = missileDamage(spell, caster, cat, target);
  const subi = auDomaineDuLancement(caster, spell, cat);
  const totalAP = effectiveArmourAt(target, loc, cat); // PA portés + temporisés (Armure Aethyrique)
  // Certains Projectiles ignorent le Bonus d'Endurance et/ou les PA (p.238 + sorts).

  const source = sourceDesDegatsDuSort(caster, spell, cat);
  const tb = spellDmg?.ignoreBE ? 0 : bonusContreLesDegats(target, cat, source);
  const { types } = source;
  const ignores = Math.max(domainMissileMods(target, subi, loc, totalAP, cat).apIgnored, bypassedAP(target, loc, spellDmg?.bypass, totalAP, cat));
  const ap = paContreLesTypes(target, loc, { bruts: totalAP, restants: Math.max(0, totalAP - ignores) }, types, cat); // HEPG 09 l.80-83
  const { degats, sansBlessure } = degatsReduits(target, degatsAttenues(target, loc, types, damage, cat), source, cat);
  return sansBlessure || incomingDamageNullified(target, source, cat) ? 0 : blessuresInfligeesPar(caster, target, Math.max(plancher, degats - (tb + ap)), cat, spell.id);
}

/** Re-dérive les Dégâts d'un Projectile magique depuis un résultat d'incantation déjà obtenu. */
export function evaluateMissile(
  caster: Combatant,
  target: Combatant,
  spell: SortNomme,
  cr: CastResult,
  locOverride: HitLocation | undefined = undefined,
  /** DR alloués à la colonne « Dégât en plus » du Tableau de Surincantation (`VDM 10 l.198`). */
  overcastDamageSteps = 0,
  cat: Catalogue = catalogueDuProcessus(),
  /** Le minimum de Blessures de la touche, nul au-delà de la première cible d'une ligne. LDB 48 l.43 */
  plancher = 1,
): MissileResult {
  // Résistance à la Magie de la cible (`LDB 85 l.302` / `LDB 10 l.1022`) : le DR du Sort CONTRE ELLE.
  // Sous l'arbitrage NI (#1007), un DR réduit qui retombe sous le NI ne lance rien sur cette cible.
  const subi = auDomaineDuLancement(caster, spell, cat);
  const sl = spellSLFor(cr.sl, target, cr.zoneSpellDRMod, cat, subi);
  if (!spellLandsOn(cr, target, cr.zoneSpellDRMod, cat, subi)) {
    return { ...cr, hit: false, defenderDefeated: false, issue: undefined };
  }
  // Localisation : le jet d'Incantation inversé (LDB 46), SAUF Coup Critique → 1d100 frais (`locOverride`,
  // LDB 18 l.53) ; les Dégâts ci-dessous sont alors RÉ-ÉVALUÉS à cette loc (PA + mods de Domaine, l.55).
  const loc = lieuDeLaTouche(target, spell.localisation ?? locOverride ?? localisationTouchee(reverseRoll(cr.roll), target, cat), sl, cat);
  const spellDmg = missileDamage(spell, caster, cat, target);
  // Attribut de Domaine (LDB 48 — L14) : Métal ignore les PA métalliques ET les ajoute en Dégâts ;
  // Cieux ignore les PA métalliques ; Ombres ignore tous les PA non magiques.
  const totalAP = effectiveArmourAt(target, loc, cat); // PA portés + temporisés (Armure Aethyrique)
  const dom = domainMissileMods(target, subi, loc, totalAP, cat); // LRCC 23 l.105 ; LDB 47 l.307
  // Les mêmes PA ne s'ajoutent qu'une fois, du Domaine ou du Sort. LRCC 23 l.257
  const paAjoutes = Math.max(dom.bonusDamage, spell.bonusFromBypass ? bypassedAP(target, loc, spellDmg?.bypass, totalAP, cat) : 0);
  const damage = degatsDuProjectile(caster, spellDmg?.damage ?? 0, sl, overcastDamageSteps, overcastSourceOf(spell), cat) + paAjoutes;
  const woundsLost = blessuresDuProjectile(caster, target, spell, damage, loc, cat, plancher);
  const defeated = target.wounds.current - woundsLost <= 0;
  const touche: ToucheDuCoup = {
    genre: 'touche', attaquant: nomDe(caster), cible: nomDe(target), forme: target.bodyShape,
    mitigation: { pa: spellDmg?.bypass === 'all' ? 'ignores' : 'touches', be: spellDmg?.ignoreBE ? 'ignore' : 'deduit' }, sort: { id: spell.id },
  };
  return { ...cr, hit: true, location: loc, damage, woundsLost, defenderDefeated: defeated, issue: touche };
}

/**
 * Re-dérive une incantation figée avec un bonus de DR (Chance « +1 DR », LDB 17 l.24) : on ne
 * relance pas le d100 — le succès reste celui du jet propre ; on recalcule cast/NI et, pour un
 * Projectile magique, les Dégâts. Cumulable (on ajoute `bonusSL` au DR courant).
 * `current.malepierreConsumed` (déjà figé au premier Test, doublement inclus dans `current.sl`)
 * et les DR de sa cible (`current.drDeLaCible`) sont REPORTÉS tels quels, et la réserve de Focalisation (`drDeReserve`) ressort du DR, qu'`evaluateCasting` y remet :
 * re-dériver ne consomme ni ne restitue une seconde fois la réserve.
 * Le DR courant porte déjà `castTestDRModsSurReussite` si le Test était réussi : cette part suit le verdict, retirée du
 * Test devenu échec, ajoutée au Test devenu réussite (CRB 024 l.58-63).
 */
export function rederiveCastSL(
  caster: Combatant,
  target: Combatant,
  spell: SortNomme,
  current: CastResult & Partial<MissileResult>,
  missile: boolean,
  bonusSL: number,
  /** Magie des mers (MDG 11 l.7-15) : contexte navigation + vent, fourni par l'appelant. */
  sea: { atSea?: boolean; wind?: string | null },
  env: MagieDuTest,
  cat: Catalogue = catalogueDuProcessus(),
  niMods: readonly CastingNumberMod[] = [],
): CastResult & Partial<MissileResult> {
  // Un refus d'incanter (cible nulle) n'a pas de Test à re-dériver. LDB 09 l.17
  if (current.target <= 0) return current;
  const policy = getTestPolicy(cat);
  const fige = castTestOf(current, cat);
  const bonifie = bumpSL(fige, bonusSL - (current.drDeReserve ?? 0), policy, cat);
  const surReussite = bonifie.success === fige.success ? 0 : castTestDRModsSurReussite(caster, 'incantation', { spell, sea, env }, cat);
  const t = surReussite ? bumpSL(bonifie, bonifie.success ? surReussite : -surReussite, policy, cat) : bonifie;
  const cr = evaluateCasting(caster, spell, t, !!sea.atSea, env, niMods, cat);
  const res = missile ? evaluateMissile(caster, target, spell, cr, undefined, undefined, cat) : cr;
  const { malepierreConsumed, drDeLaCible } = current;
  return { ...res, ...(malepierreConsumed ? { malepierreConsumed } : {}), ...(drDeLaCible ? { drDeLaCible } : {}) };
}

/** L'issue d'un Test de Focalisation. */
export interface FocusResult extends Partial<CibleMesuree> {
  /** DR qu'une réussite verse au cumul, négatif compris (0 si échec). LDB 12 l.174 ; LDB 46 l.153 */
  dr: number;
  /** Le Test de Focalisation est-il réussi ? Un échec cumule `sl`, une réussite `dr` (LDB 12 l.174). */
  success: boolean;
  isCritical: boolean;
  isFumble: boolean;
  roll: number;
  /** Cible effective du Test (affichage RollLine) — absente sur un résultat synthétique (Résilience pré-jet). */
  target?: number;
  /** DR brut du jet. */
  sl?: number;
}

/** DR qu'un jet de Focalisation ajoute à la Focalisation de `caster`, depuis son verdict et son DR modificateurs propres
 *  compris (`withCastTestDRMods`). Malepierre : lecture seule de la réserve, l'écriture vit au site de résolution (`consumeMalepierre`). LDB 46 l.133, LDB 46 l.176,
 *  MDG 11 l.15 ; TOS 28 l.65 */
export function drDuJetDeFocalisation(caster: Combatant, spell: SpellLike, jet: { success: boolean; sl: number }, atSea: boolean, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): { dr: number; malepierreConsumed: number } {
  let dr = jet.success ? jet.sl : 0;
  const doubleParEffet = () => {
    const canaux = canauxEmployes(caster, spell, 'focalisation', cat);
    return passiveMods(caster, cat).some(({ op }) => op.op === 'drDeFocalisationDouble' && op.domains.some((d) => canaux.includes(d)));
  };
  if (dr > 0 && (domainSeaFocalisationDoubled(auVentDuLieu(caster, spell, env, cat), atSea, cat) || doubleParEffet())) dr *= 2;
  const malepierreConsumed = dr > 0 ? malepierreDR(dr, malepierreReserveOf(caster, cat)) : 0;
  return { dr: dr + malepierreConsumed, malepierreConsumed };
}

/** Critique et Maladresse d'un jet de Focalisation : LDB 46 l.139, l.143 ; MDG 11 l.9 ; VDM 10 l.149 ;
 *  CRB 070 l.63. */
export function critiqueEtMaladresseDeFocalisation(
  jet: Pick<TestResult, 'roll' | 'success' | 'isDouble'>, spell: SpellLike, atSea: boolean, cat: Catalogue = catalogueDuProcessus(),
): Pick<FocusResult, 'isCritical' | 'isFumble'> {
  const finitParZero = jet.roll % 10 === 0;
  const enMer = domainSeaWidensCritFumble(spell, atSea, cat) && finitParZero;
  return {
    isCritical: jet.success && (jet.isDouble || enMer),
    isFumble: !jet.success && (jet.isDouble || enMer || (politiqueDIncantation('reserve', cat) === 'parSort' && finitParZero)),
  };
}

/** Table de la Maladresse de Focalisation : LDB 46 l.143 ; VDM 10 l.149 ; CRB 070 l.63. */
export function tableDeMaladresseDeFocalisation(cat: Catalogue = catalogueDuProcessus()): 'mineure' | 'majeure' {
  return politiqueDIncantation('reserve', cat) === 'parSort' ? 'majeure' : 'mineure';
}

/** L'entrée du journal de l'incantation de `sort` par `lanceur`, à l'issue `issue`. LDB 46 l.22-24 */
export const entreeDIncantation = (lanceur: Combatant, sort: SortNomme, issue: IssueDeLIncantation): Extract<EntreeDuJournal, { sorte: 'incantation' }> =>
  ({ sorte: 'incantation', lanceur: nomDe(lanceur), sort: { id: sort.id }, issue });

/** L'issue du jet d'incantation `res` de `sort`, lue sur le résultat seul : le refus sans la Compétence (aucun Test, cible
 *  nulle), l'échec, celui d'un Test sans NI que la Résistance à la Magie fait retomber (`sousLaResistance`) compris, la réussite sous le NI, le Sort lancé, avec l'effet `critique` choisi s'il en porte un, ou sans Test.
 *  LDB 46 l.22-24, l.28-32 ; LDB 09 l.17 ; ADE II 21 l.463 */
export function issueDuJetDIncantation(sort: SpellLike, res: CastResult, critique?: CritChoice, cat: Catalogue = catalogueDuProcessus()): Exclude<IssueDeLIncantation, { genre: 'puissanceTotale' | 'rituelEchoue' }> {
  if (res.sansTest) return res.cast ? { genre: 'lance', dr: res.sl } : { genre: 'echec' };
  if (res.target <= 0) return { genre: 'nonMaitrisee', competence: { skill: castInfo(sort).skill } };
  if (!evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat), cat).success) return { genre: 'echec' };
  if (!res.cast) return res.niRequired === undefined ? { genre: 'echec' } : { genre: 'sousLeNi', dr: res.sl, ni: res.niRequired };
  return { genre: 'lance', dr: res.sl, ...(critique ? { critique } : {}) };
}

/** L'entrée du journal d'un Round de Focalisation de `sort` par `lanceur`, son issue dérivée du résultat `res` : une
 *  réussite, forcée ou non, à son DR, et son critique (`critiqueDeFocalisation`) ; sinon un échec. LDB 46 l.131-135, l.139 */
export function entreeDeFocalisation(lanceur: Combatant, sort: SortNomme, res: FocusResult, cat: Catalogue = catalogueDuProcessus()): Extract<EntreeDuJournal, { sorte: 'focalisation' }> {
  const issue: IssueDeLaFocalisation = res.success
    ? { genre: 'reussie', dr: res.dr, ...(res.isCritical ? { critique: critiqueDeFocalisation(cat) } : {}) }
    : { genre: 'echec' };
  return { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: sort.id }, issue };
}
