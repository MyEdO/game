/**
 * Magie — Livre de base, chapitres « Les règles magiques » (p.235-239) et
 * « Les prières » (p.219-221).
 *
 * Trois branches, chacune testée avec sa propre Compétence :
 *  - Prières (Béni, Invocation)        → Test de Prière (Soc). Succès simple,
 *    pas de Niveau d'Incantation. Maladresse → Colère des dieux.
 *  - Sorts (Magie mineure, des Arcanes,
 *    des Domaines, du Chaos)            → Test de Langue (Magick) (Int). Réussite
 *    SI succès ET DR ≥ NI. Maladresse → Incantation Imparfaite.
 *  - Focalisation (FM, spécialisée)     → Test étendu pour alimenter les Sorts
 *    d'Arcane/Domaine à NI élevé ; quand le DR cumulé atteint le NI, le Sort se
 *    lance ensuite avec NI = 0.
 *
 * Projectile magique : la Localisation atteinte est le jet d'Incantation inversé,
 * et les Dégâts (`degatsDuProjectile`) sont réduits
 * normalement par le Bonus d'Endurance et les PA (p.238).
 */
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import type { ContexteDeTest } from './types';
import { groupesDe, groupMatch, GROUPE_DES_MUTANTS } from './groups';
import {
  blessuresInfligeesPar,
  bonusDeMiracle,
  incomingDamageNullified,
  bonusContreLesDegats,
  degatsReduits,
  vientDUnSort,
  type SourceDeDegats,
} from './mitigation';
import { maxBy } from './pick';
import {
  jeterLeDe,
  resolveOpposed,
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
  type ModulationDuJet,
  issueModulee,
  bumpSL,
  TestResult,
  reverseRoll,
  type Cible,
  type DR,
  type JetDeTest,
  ECHEC_SANS_JET,
  drCompte,
  lignesAuDe,
  type CeQueTeste,
  contexteTenu,
  deTombe,
  type De,
} from './tests';
import { getTestPolicy } from './testPolicy';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { traitCapability } from './traits/dispatch';
import { isHeld, itemCapability, objetsAuMonde } from './capabilities';
import { porteeDuContact, type SortDeContact } from './sortDeContact';
import { bonusDe, effectiveArmourAt } from './characteristics';
import type { OpsCtx } from './ops/contexte';
import { skillDRBonusLines, offTerrainTestDRLines, charDRBonusOf, drDesEffetsDansLaCible } from './ops/passifs';
import type { FormuleSansTirage } from './ops/formules';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import {
  effectiveSkillCharKey,
  possesses,
  skillBaseValue,
  type SujetContextualise,
  testValue,
  type TestDesigne,
  type SupportDetail,
} from './skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { sortsConnus, sortsOuverts } from './sortsDuPnj';
import { effectivelyHostile } from './relations';
import { advantageModLine, lieuDeLaTouche, type AttackResult, type IncidentDuCoup, type ModLine, type ToucheDuCoup } from './combat';
import {
  drContreLeSortQuiVise,
  drDesEffets,
  type EtatTestCtx,
  srcLabel,
  effetsAPenitence,
} from './conditions';
import { t } from '../i18n';
import { nomDe } from './nom';
import { modulationDeLaFiche } from './apportsDeLaFiche';
import { conjureFormOptions, type ConjureForm } from './conjuredWeapons';
import {
  quantiteParDR,
  valeurSansTirage,
  valeurAuDR,
} from './formule';
import { acteVise, acteDejaPaye, cleDuGesteFerme, portDe, type FaitAccompli } from './actesReconnus';
import type { PeriodeDHorloge } from '../data/schemas/grammaire/valeurs/durees';
import { ancreDeLaZdE, murDuSort, type SpellRange, type SpellTarget } from './spellRange';
import type { SpellData } from '../data';
import type { SpellDuration } from './spellDuration';
import {
  type OvercastSource,
  effectiveRangeMetres,
  missileOvercastDamageBonus,
  multiplicateurDeZone,
  overcastSourceOf,
  overcastStepCost,
  surplusDeSurincantation,
  type AuxValeursInitiales,
  valeurSurincantee,
} from './overcast';
import { politiqueDIncantation, reserveGardeeParTest } from './politiqueDIncantation';
import { featuresOf, chaosDomainOf, estMagieDuChaos } from './combatFeatures/dispatch';
import { isPrayerFamily } from './combatFeatures/types';
import {
  domainMissileMods,
  domainSeaFocalisationDR,
  domainSeaFocalisationDoubled,
  domainSeaIncantationDR,
  domainSeaWidensCritFumble,
  domainWindDR,
  avantageDuLieu,
} from './domainAttributes';
import type { WindContext } from './domainAttributes';
import { lignesDuLieu, favoriDuFlux, environmentWidensCrit, environmentNIMods, sousLePrisme, ventsDominants } from './magicEnvironment';
import type { MagicEnvironment, TestAuLieu } from './magicEnvironment';
import { contrecoupDuChaos, contrecoupsDuTest, pasSousLeContrecoup, regimeDeLImparfaite, type ContrecoupEnJeu } from './contrecoup';
import { issueDeMarge } from './issueDeTest';
import { castingNumberScopeMatches, effectiveCastingNumber } from './castingNumber';
import type { CastingNumberMod, CastingNumberSubject } from './castingNumber';
import { bypassedAP, sommeDesPA, sourcesDuTraitA, type ArmourBypass } from './armourBypass';
import { domaineDeLObjet, type GabaritDObjet, canauxDuDomaine, sertLeDomaine } from './items/gabarit';
import { itemLabel } from './items/don';
import { paParMatiereA } from './items/usure';
import { sertAuPorteur, isWearable } from './items/port';
import { wornArmourPoints } from './items/armure';
import { passifsDeLaFiche } from './qualities/dispatch';
import { localisationTouchee } from './localisationDuCoup';
import { LOCALISATIONS_DE_COUP } from './localisations';
import {
  casesDansLaPortee,
  enUnites,
  rayonDuDisque,
  porteeEnCases,
} from './grid';
import type { Echelle } from '../geometry/grid';
import type { LectureDeSort } from './lecture';
import type { MatiereDArmure } from '../data/schemas/grammaire/valeurs/armure';
import { MINUTES_PER_DAY, minutesDeCalendrier, minutesJusquALaFete, minutesJusquALAube } from './clock';
import {
  type ActiveEffect,
  ALL_MAGIC,
  Combatant,
  DIFFICULTE_PAR_DEFAUT,
  HitLocation,
  Difficulty,
  CharKey,
  CastPenalty,
  type ItemInstance,
  sommeDesModificateursDR,
  type LigneDeDR,
  type LigneDeSource,
  estLigneDeDR,
} from './types';
import type { RangeeDe } from './ruleRefs';
import { ligneDeRegle, rangeeDeRegle, refDeRegle } from './reglesChiffrees';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  entreeDe,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
  collectionDuCatalogue,
} from '../data/schemas/catalogue/catalogue';
import { effectiveTalents, talentPassiveMods } from './talentEffects';
import { drContreLesProjectilesMagiques } from './pieceDArmure';
import { degatsAttenues, paContreLesTypes, typesDuSort } from './typesDeDegats';
import { niveauxAuDR } from './talentsPossedes';
import {
  arcaneDomainsOf,
  auDomaineDuLancement,
  domaineDuLancement,
  domainesDuLancement,
  domainesPratiques,
  focalisationDuDomaine,
  surplusDesTalents,
  ventToujoursAccessible,
  ritualReduction,
  canCastFromGrimoire,
  type RitualReduced,
  casterTalents,
  domaineDeLaFamille,
  talentOuvre,
  domaineAssocie,
} from './grimoire';
import { evalCondition, spellOps, type Condition, type ConditionCtx, type Flow } from './flowCore';
import { buildActorView } from './actorView';
import { cannotDefend } from './conditions';
import { passifsAvecLesTraits, passiveMods, passivePartLine } from './trauma';
import { spellIsOffensive } from './polariteDesOps';
import { campDuJet, entreeDEtapeDuSort, type EntreeDuJournal, type IssueDeLaFocalisation, type IssueDeLIncantation } from './journal';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { armureOtee, effetsAgissants, passifsRecus, sequellesAgissantes } from './suspension';
import { sansVoix } from './voix';

/** Sous-ensemble des champs de sort nécessaires au moteur (cf. src/data/spells.json). */
export interface SpellLike {
  /** Id STABLE du sort (`SpellData.id`) — portée `spellIds` d'un modificateur de NI. */
  id?: string;
  /** Le Sort est un RITUEL (`VDM 12 l.5` : « Les Rituels sont des Sorts ») — porté par la DONNÉE
   *  (rubrique d'anatomie de Rituel, `VDM 12 l.19-35`). Discrimine les modificateurs de NI qui ne visent
   *  que l'un des deux (`VDM 76 l.22-23`, `VDM 93 l.27`) ; la RÉSOLUTION est celle d'un Sort. */
  isRitual?: boolean;
  /** Part de l'anatomie de Rituel que la résolution du NI consomme : la valeur RÉDUITE imprimée
   *  entre parenthèses (`VDM 12 l.40`), gatée sur les Domaines que PRATIQUE le lanceur. */
  ritual?: { reduced?: RitualReduced };
  label: string;
  /** ÉCOLE — libellé d'affichage hérité du Sort (`SpellData.ecole`) ; le discriminant moteur est `famille`. */
  ecole: string;
  /** Domaine/Vent (« Feu », « Ombres »…) ou culte — null pour les sorts génériques. */
  subType?: string | null;
  /** Domaine de magie (`SpellData.domain`) — source RUNTIME des attributs de Domaine (LDB 48). */
  domain?: { id: string };
  /** Les Vents d'un Sort qui en réunit plusieurs. HEPG 37 l.5 */
  ventsDeMagie?: readonly string[];
  /** Le Vent choisi pour le focaliser, parmi ceux qu'un effet ouvre (`canauxOuverts`). EDOC 104 l.25 */
  canal?: string;
  /** `SpellData.commun`. */
  commun?: boolean;
  cn: number | null;
  duration?: SpellDuration | null;
  /** Famille d'incantation STABLE (discriminant moteur, multilangue) — cf. SpellData.famille. */
  famille?: EntreeDuDataset<'spells'>['famille'];
  /** Projectile magique + Dégâts — DONNÉE (multilangue), cf. SpellData. Remplace les regex sur la desc. */
  missile?: boolean;
  damage?: FormuleSansTirage;
  degatsContre?: readonly { contre: Condition; damage: FormuleSansTirage }[];
  /** TT 11 l.346 */
  localisation?: HitLocation;
  bypass?: ArmourBypass;
  bonusFromBypass?: boolean;
  ignoreBE?: boolean;
  severiteDesCritiques?: number;
  /** Sort Souffle — cf. SpellData. LDB 47 l.505 ; LDB 51 l.17 */
  breathAttack?: object;
  /** LDB 51 l.17 */
  breathType?: { id: string };
  /** Le Sort est lu sur un parchemin, ou lancé par un anneau. ADE II 21 l.418, l.463 ; VDM 74 l.11-17 */
  lecture?: LectureDeSort;
}

/** Le personnage possède-t-il ce Talent, par id (structurel OU octroyé par un Trait, `effectiveTalents`) ?
 *  (Diction instinctive, Harmonisation aethyrique, Savoir-vivre (Suivants de Khorne) via Marque de Khorne…) */
export function hasTalent(c: Combatant, talentId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return effectiveTalents(c, cat).some((t) => t.talentId === talentId && (t.times ?? 1) >= 1);
}

/** Test de la famille Incantation, par sa Compétence. */
export interface TestDIncantation {
  skill: RefDesignee;
}

/** Les Compétences qui jettent la magie : Prière, Langue (Magick), Focalisation. */
type CompetenceDeMagie = 'priere' | 'langue' | 'focalisation';

/** Branche d'incantation déduite du type de sort. */
export interface CastInfo extends TestDIncantation {
  /** Compétence de test, Spécialisation requise comprise (id STABLE de skills.json — `'priere'` / `'langue'`). */
  skill: RefDesignee;
  /** Faut-il comparer le DR au Niveau d'Incantation ? (faux pour les Prières.) */
  requireNI: boolean;
  /** Difficulté du Test ; absente : `DIFFICULTE_PAR_DEFAUT`. */
  difficulty?: Difficulty;
  /** Le sort dont c'est le Test de lancement (id), lu par `castPenaltyMod`. */
  sort?: string;
  /** Le Sort se lance sans Test, à +0 DR ou au DR `drSansTest` de l'objet. ADE II 21 l.457, l.463 ; PDTC 63 l.126 */
  sansTest?: true;
  drSansTest?: number;
}

/** Le Test d'Incantation arcanique, Langue (Magick) (LDB 46 l.22-24) — aussi celui de la Dissipation. */
export function incantationArcane(): CastInfo {
  return { skill: { id: 'langue', spec: 'magick' }, requireNI: true };
}

/** Le sort relève-t-il d'une Prière (Bénédiction/Miracle) ? Discriminant UNIQUE : la `famille`
 *  (id stable, multilangue), requise au schéma de `spells.json`. `LDB 40 l.13` */
export function castInfoIsPrayer(spell: SpellLike): boolean {
  return isPrayerFamily(spell.famille);
}

/** `spell` est-il une rune frappée : dissipable comme un Sort, sans Vents, Surincantation, Incantation Critique ni Imparfaite.
 *  DPG 34 l.443 */
export const estUneRune = (spell: { famille?: string }): boolean => spell.famille === 'runique';

/** Le Test qui lance le Sort : celui de la Prière, de la lecture du parchemin qui le porte, ou d'Incantation. LDB 40 l.13 ;
 *  LDB 46 l.22-24 ; ADE II 21 l.418 ; VDM 74 l.11-17 ; DPG 34 l.443 */
export function castInfo(spell: SpellLike): CastInfo {
  const sort = spell.id === undefined ? {} : { sort: spell.id };
  if (spell.lecture) {
    const arcane = incantationArcane();
    if ('sansTest' in spell.lecture) {
      const dr = 'dr' in spell.lecture ? spell.lecture.dr : undefined;
      return { ...arcane, requireNI: false, sansTest: true, ...(dr === undefined ? {} : { drSansTest: dr }), ...sort };
    }
    if ('skill' in spell.lecture) return { skill: spell.lecture.skill, requireNI: false, difficulty: spell.lecture.difficulty, ...sort };
    const { langue, difficulty: difficulte } = spell.lecture;
    return { ...(langue === arcane.skill.spec ? arcane : { skill: { id: 'langue', spec: langue } }), requireNI: false, difficulty: difficulte, ...sort };
  }
  return castInfoIsPrayer(spell) ? { skill: { id: 'priere' }, requireNI: false, ...sort } : { ...incantationArcane(), ...sort };
}

/** Le sort est-il d'un Domaine du Chaos (`JetDeTest.chaosMagic`) ? ADE3 56 l.167 */
export const duChaos = (spell: Pick<SpellLike, 'famille'>, cat: Catalogue): Pick<JetDeTest, 'chaosMagic'> =>
  (estMagieDuChaos(spell, undefined, cat) ? { chaosMagic: true } : {});

/** Le Test de lancement de `spell` par `caster` : ce qu'il teste et, pour un Sort, son contexte et son Domaine
 *  (`domaineDuLancement`), hors Prière et rune, qui n'en portent que s'ils blessent ; à la portée de Contact, il exige de toucher. SOURCE UNIQUE du jet, de ses relectures, de son estimation et de sa fenêtre. LDB 46 l.22-24 ;
 *  LDB 40 l.13 ; HEPG 16 l.42 ; LDB 19 l.163 ; VDM 55 l.19 */
export function testDuLancement(caster: Combatant, spell: SpellLike & Parameters<typeof ancreDeLaZdE>[0], cat: Catalogue): Pick<JetDeTest, 'contexte' | 'domaine' | 'chaosMagic' | 'sort' | 'auToucher'> & { teste: { skill: CastInfo['skill']; characteristic: CharKey }; composeSonDR: true } {
  const info = castInfo(spell);
  const teste = { skill: info.skill, characteristic: castingCharKey(caster, info, cat) };
  const contact = spell.range?.kind === 'touch' && !ancreDeLaZdE(spell) ? { auToucher: true as const } : {};
  if (castInfoIsPrayer(spell) || estUneRune(spell)) return { teste, composeSonDR: true, ...(sortInfligeDesDegats(spell) ? { contexte: 'blesser' } : {}), ...contact };
  const domaine = domaineDuLancement(caster, spell, cat);
  return { teste, contexte: sortInfligeDesDegats(spell) ? 'incantationBlessante' : 'incantation', composeSonDR: true, ...(spell.id === undefined ? {} : { sort: spell.id }), ...(domaine ? { domaine } : {}), ...duChaos(spell, cat), ...contact };
}

/** Le Test de lancement `test` de `c` tel que le lisent les effets et les passifs qui le bornent. LDB 46 l.122 ; HEPG 16 l.42 */
export const etatsDuLancement = (c: Combatant, { teste, contexte, domaine, auToucher }: ReturnType<typeof testDuLancement>, cat: Catalogue): EtatTestCtx =>
  ({ skill: teste.skill, characteristic: effectiveSkillCharKey(c, teste, undefined, cat), contexte, domaine, auToucher });

/** Vrai pour les Sorts d'Arcane/Domaine pouvant être alimentés par Focalisation. */
export function isArcaneSpell(spell: SpellLike): boolean {
  return spell.famille === 'arcane' || spell.famille === 'chaos';
}

/** Un composant se lie à ce Sort : d'Arcane ou de Domaine (Chaos compris), à NI, hors d'un Domaine `sansComposant`
 *  (LDB 46 l.116 ; HEPG 39 l.7) ; de Magie Mineure quand la règle lui donne un prix (`composant.prixSansNi`, CRB 070 l.45). */
export function prendUnComposant<S extends SpellLike>(spell: S, cat: Catalogue = catalogueDuProcessus()): spell is S & { cn: number } {
  if (spell.cn == null) return false;
  if (isArcaneSpell(spell)) return !entreeDe('domains', spell.domain?.id, cat)?.sansComposant;
  return spell.famille === 'mineure' && politiqueDIncantation('composant', cat).prixSansNi !== undefined;
}

/** Lie chaque composant à lier de `c` au Sort à composant suivant de ses Sorts connus, dans leur ordre, en
 *  cycle : la liaison d'un PNJ (arbitrage #4132 du 2026-11-16). LDB 46 l.116 */
export function lierLesComposants(c: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const sorts = (c.spells ?? []).filter((id) => { const sp = entreeDe('spells', id, cat); return !!sp && prendUnComposant(sp, cat); });
  if (!sorts.length) return;
  let k = 0;
  for (const it of c.items ?? []) if (itemCapability(it, 'isSpellComponent') && !it.sortLie) it.sortLie = sorts[k++ % sorts.length];
}

/** Le composant d'incantation de `c` lié au Sort `spellId`, s'il en porte un. LDB 46 l.116 */
export function composantLie(c: Combatant, spellId: string): ItemInstance | undefined {
  return (c.items ?? []).find((it) => itemCapability(it, 'isSpellComponent') && it.sortLie === spellId);
}

/** La pénalité `p` vise-t-elle la compétence de magie `skill` (id stable) ? */
function penaltyMatches(p: { skill: string }, skill: string): boolean {
  return p.skill === ALL_MAGIC || p.skill === skill;
}

/** Les `castPenalty` passifs d'un Trait, d'une mutation, d'une séquelle ou d'un effet actif. MDG 34 l.56 ; VDM 69 l.229 */
function passiveCastPenalties(c: Combatant, cat: Catalogue): CastPenalty[] {
  const sources: { label: string; ops: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[] }[] = [
    ...(c.traits ?? []).map((t) => {
      const trait = garanti(entreeDe('traits', t.id, cat), t.id, 'Trait du lanceur');
      return { label: trait.label, ops: trait.passive ?? [] };
    }),
    ...(c.mutations ?? []).map((m) => ({ label: m.label, ops: m.passive ?? [] })),
    ...sequellesAgissantes(c).map((s) => ({ label: s.label, ops: s.ops ?? [] })),
    ...effetsAgissants(c).map((e) => ({ label: e.label, ops: e.passive ?? [] })),
    ...passifsRecus(c).map((m) => ({ label: srcLabel(m.src, t('cond.natureAura'), cat), ops: [m.op] })), // DPG 34 l.301
  ];
  const out: CastPenalty[] = [];
  for (const { label, ops } of sources) {
    for (const op of ops) {
      if (op.op !== 'castPenalty') continue;
      out.push({ label, skill: op.skill?.id ?? ALL_MAGIC, ...(op.mod != null ? { mod: op.mod } : {}), ...(op.blocked ? { blocked: true } : {}), ...(op.maxZeroDR ? { maxZeroDR: true } : {}), ...(op.dissipation ? { dissipation: true } : {}), ...(op.spell === 'ouvert' ? { sort: op.spell } : {}), ...(op.spells ? { sorts: op.spells } : {}), ...(op.domain ? { domaine: op.domain.id } : {}) });
    }
  }
  return out;
}

/** TOUTES les pénalités d'incantation actives : temporisées (`c.castPenalties`, contrecoups `applyOps`)
 *  + PASSIVES (Traits/mutations/séquelles/effets actifs, `passiveCastPenalties`). SOURCE UNIQUE lue par
 *  `castPenaltyMod`/`castBlockedBy`/`plafondDeDR`. */
function allCastPenalties(c: Combatant, cat: Catalogue): CastPenalty[] {
  return [...(c.castPenalties ?? []), ...passiveCastPenalties(c, cat)];
}

/** Le contrecoup `p` de `c` vaut-il pour le sort `sort` : tout sort, l'un des `sorts` nommés (DPG 34 l.301), le seul sort dissipé qu'il nomme (DPG 34 l.225), ou un sort
 *  qu'un effet lui ouvre (Lustria 87 l.143) ? */
const contrecoupVise = (c: Combatant, cat: Catalogue, p: CastPenalty, sort: string | undefined): boolean =>
  (!p.sorts || (sort !== undefined && p.sorts.includes(sort))) && (p.sort === undefined || (p.sort === 'ouvert' ? sortsOuverts(c, cat).some((o) => o.spell === sort) : p.sort.id === sort));

/** Somme des modificateurs d'incantation actifs au Test de `skill` qui lance le sort `sort` : contrecoups (« Langue
 *  maladroite −10 »…), ceux qui ne visent qu'un sort ouvert (`sort: 'ouvert'`, Lustria 87 l.143) quand un effet
 *  `sortOuvert` l'ouvre, ceux d'un Domaine (LDB 48 l.201) quand `vent`, la Spécialisation du Test de Focalisation, ou le Domaine où
 *  se lance le sort (`domaineDuLancement`) est le leur, et le modificateur de cet effet quand le porteur le connaît hors de lui (Lustria 86 l.82). */
export function castPenaltyMod(c: Combatant, skill: string, sort?: string, cat: Catalogue = catalogueDuProcessus(), vent?: string): number {
  const ouverts = sort === undefined ? [] : sortsOuverts(c, cat).filter((o) => o.spell === sort);
  let m = 0;
  const duDomaine = (domaine: string): boolean => domaine === (sort === undefined ? vent : domaineDuLancement(c, entreeDe('spells', sort, cat) ?? {}, cat));
  for (const p of allCastPenalties(c, cat)) if (penaltyMatches(p, skill) && p.mod != null && contrecoupVise(c, cat, p, sort) && (!p.domaine || duDomaine(p.domaine))) m += p.mod;
  if (sort !== undefined && ouverts.length && sortsConnus(c, cat).includes(sort)) for (const o of ouverts) m += o.mod ?? 0;
  return m;
}

/** Libellé du contrecoup/de la capacité qui INTERDIT les Tests de `skill`, ceux du sort `sort` s'il est donné, ou, à `dissipation`, le Contre-sort et la
 *  dissipation (`CastPenalty.dissipation`), ou null si rien ne bloque. ADE3 56 l.137 ; MDG 34 l.56
 *  (Les pénalités TEMPORISÉES expirées sont purgées par l'entretien — fin de Round / horloge ; les
 *  PASSIVES durent tant que leur porteur l'est.) Un lanceur sans voix ne prononce ni Sort, ni Prière, ni
 *  Contre-sort, ni dissipation. ZI 49 l.43 ; LDB 46 l.120, l.159, l.163 */
export function castBlockedBy(c: Combatant, skill: CompetenceDeMagie | 'dissipation', cat: Catalogue = catalogueDuProcessus(), sort?: string): string | null {
  return allCastPenalties(c, cat).find((p) => p.blocked && (skill === 'dissipation' ? p.dissipation : penaltyMatches(p, skill)) && contrecoupVise(c, cat, p, sort))?.label ?? (skill === 'focalisation' ? null : sansVoix(c, cat));
}

/** Une interdiction qui nomme la Compétence `skill` ferme-t-elle ses Tests à `c`, hors incantation ? Une Compétence à
 *  spécialité y échappe : la pénalité ne garde que l'id. LDB 40 l.60, l.62, l.65 ; CRB 065 l.47, l.49, l.52 */
export function testInterdit(c: Combatant, skill: RefDesignee | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!skill && !skill.spec && allCastPenalties(c, cat).some((p) => p.blocked && p.skill === skill.id);
}

/** Le DR qu'une réussite de `c` au Test de `skill` ne dépasse pas (op `castPenalty.maxZeroDR`), `undefined` sans plafond.
 *  LDB 40 l.57 ; CRB 065 l.44 */
export function plafondDeDR(c: Combatant, skill: RefDesignee | undefined, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  return skill && allCastPenalties(c, cat).some((p) => p.maxZeroDR && p.skill === skill.id) ? 0 : undefined;
}

/** L'Imparfaite que tire tout double d'un Test de magie de `c`, la plus grave de ses effets, sinon `undefined`. HEPG 42 l.123-125 */
export function doublesImparfaits(c: Combatant, cat: Catalogue = catalogueDuProcessus()): 'mineure' | 'majeure' | undefined {
  const dues = allCastPenalties(c, cat).flatMap((p) => p.doublesImparfaits ?? []);
  return dues.includes('majeure') ? 'majeure' : dues[0];
}

/** Un effet de `c` fait-il échouer sur un double le Test `jet` : une Dissipation, ou une Action sans magie, ni défense ni
 *  résistance ? HEPG 42 l.123-125 */
export function rateSurDouble(c: Combatant, jet: Pick<JetDeTest, 'contexte' | 'domaine' | 'enDefense' | 'menace'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  const sorte = jet.contexte === 'dissipation' ? 'dissipation'
    : contexteTenu('incantation', jet, cat) || jet.domaine !== undefined || jet.enDefense || jet.menace ? undefined : 'horsMagie';
  return allCastPenalties(c, cat).some((p) => p.doublesRates !== undefined && p.doublesRates === sorte);
}

/** Libellé de l'effet qui impose au porteur des Tests de Prière pour son Action (op `prayerForAction`),
 *  ou null. LDB 40 l.71 */
export function prayerForActionBy(c: Combatant): string | null {
  return effetsAgissants(c).find((e) => e.prayerForAction)?.label ?? null;
}

/** La Prière `spell` de `caster` échoue-t-elle sur `target` ? Oui quand la divinité sous laquelle il la prie
 *  (`diviniteDeLaPriere`) a banni la cible (op `deityBan`). LDB 40 l.64 */
export function prayerBannedOn(target: Combatant, caster: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!castInfoIsPrayer(spell)) return false;
  const dieu = diviniteDeLaPriere(caster, spell.id, cat);
  return !!dieu && effetsAgissants(target).some((e) => e.deityBan === dieu);
}

/** CULTE du prêtre : la spécialisation de son Talent ou de son Trait de Prière (Béni (Sigmar) / Invocation (Sigmar)),
 *  lue en DONNÉE via `castingKind` (aucun name-match). `undefined` si non spécialisé / pas prêtre. */
export function priestCult(c: Combatant, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return sourcesDePriere(c, cat).find((s) => s.dieu)?.dieu;
}

/** Ce qui ouvre au porteur les Prières d'une famille, et sa divinité : ses Talents (`featuresOf`), puis ses Traits Béni et
 *  Miracles. LDB 10 l.109, l.623 ; LDB 85 l.53-55, l.231-233 */
function sourcesDePriere(c: Combatant, cat: Catalogue): { famille: 'beni' | 'invocation'; dieu?: string }[] {
  const portees = [
    ...featuresOf(c, cat).map(({ def, ctx }) => ({ famille: def.castingKind, dieu: ctx.spec })),
    ...(c.traits ?? []).map((t) => ({ famille: entreeDe('traits', t.id, cat)?.capabilities?.castingKind, dieu: t.arg })),
  ];
  return portees.flatMap(({ famille, dieu }) => (famille === 'beni' || famille === 'invocation' ? [{ famille, dieu }] : []));
}

/** La divinité sous laquelle `c` prie le sort `spellId` : celle de l'effet `sortOuvert` qui le lui ouvre, sinon son
 *  culte (`priestCult`). Lustria 86 l.82 ; LDB 40 l.64 ; #6733 */
export function diviniteDeLaPriere(c: Combatant, spellId: string | undefined, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return sortsOuverts(c, cat).find((o) => o.spell === spellId && o.dieu)?.dieu ?? priestCult(c, cat);
}

/** Compétences associées à la divinité `dieu` (`GodData.associatedSkills`, liste maison du culte) ; vide sans divinité.
 *  LDB 40 l.61, l.67 */
export function deitySkills(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return dieu ? garanti(entreeDe('gods', dieu, cat), dieu, 'dieu').associatedSkills : [];
}

/** Le verrou de Péché que le culte du prêtre `c` met à la famille de la Prière `spell` (`GodData.sinLocks`), son seuil franchi ;
 *  `null` sans lui. MDG 53 l.5 */
export function prayerSinLock(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): { famille: 'beni' | 'invocation'; threshold: number; cult: string } | null {
  const fam = spell.famille;
  if (fam !== 'beni' && fam !== 'invocation') return null;
  const cult = priestCult(c, cat);
  const threshold = cult ? entreeDe('gods', cult, cat)?.sinLocks?.[fam] : undefined;
  return cult && threshold != null && (c.sinPoints ?? 0) >= threshold ? { famille: fam, threshold, cult } : null;
}

/** Talent de la famille de la Prière tentée que le porteur ne possède pas (`sourcesDePriere`, porte de
 *  possession : un Talent suspendu y manque), sinon null ; un `sortOuvert` de cette Prière en tient lieu.
 *  LDB 10 l.109, l.623 ; Lustria 86 l.82 */
export function prayerTalentMissing(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): 'beni' | 'invocation' | null {
  const fam = spell.famille;
  if (fam !== 'beni' && fam !== 'invocation') return null;
  if (sortsOuverts(c, cat).some((o) => o.spell === spell.id)) return null;
  return sourcesDePriere(c, cat).some((s) => s.famille === fam) ? null : fam;
}

/**
 * Caractéristique d'un Test d'incantation — POINT UNIQUE, lu par la valeur du Test (`castingValue`)
 * comme par le plafond de Soutien (LDB 12 l.198). Carac d'instance (data-driven, `skills.ts`) sinon
 * celle de `skills.json`. Surcharge par un Trait du lanceur : capacité `castingChar`, au Test de sa `castingSkill`,
 * aucun sniff d'espèce. ADE II 13 l.15 ; Salzenmund 59 l.95
 */
export function castingCharKey(c: Combatant, test: TestDIncantation, cat: Catalogue = catalogueDuProcessus()): CharKey {
  const duTrait = (c.traits ?? []).map((t) => entreeDe('traits', t.id, cat)?.capabilities)
    .find((k) => k?.castingChar && (!k.castingSkill || refCouvre(k.castingSkill, test.skill)));
  return duTrait?.castingChar ?? effectiveSkillCharKey(c, { skill: test.skill }, undefined, cat);
}

/** Le contexte et le Domaine d'un lancement (`testDuLancement`), que lisent les modificateurs de son Test. HEPG 16 l.42 */
type PorteeDuLancement = Pick<JetDeTest, 'contexte' | 'domaine' | 'auToucher'>;

/** Ce que jette le Test d'incantation `test` de `c` : sa Compétence sur sa Caractéristique d'incantation, sous sa portée.
 *  ADE II 13 l.15 */
export const sujetDIncantation = (c: Combatant, test: TestDIncantation & PorteeDuLancement, cat: Catalogue = catalogueDuProcessus()): SujetDuJet & PorteeDuLancement =>
  ({ skill: test.skill, characteristic: castingCharKey(c, test, cat), contexte: test.contexte, domaine: test.domaine, auToucher: test.auToucher });

/**
 * NIVEAU DE COMPÉTENCE d'incantation — SOURCE UNIQUE de la valeur NUE, au sens de
 * `LDB 09 l.17` : Caractéristique associée (`castingCharKey`) + Augmentations prises, rien d'autre.
 * C'est la grandeur que compare le départage d'un Test opposé à DR égal (`LDB 12 l.160`) et celle
 * qu'affiche la ligne pré-jet ; le pendant, pour l'incantation, de `combatValue` au combat.
 * Tout le reste (Avantage `LDB 46 l.126-128`, contrecoup, Soutien `LDB 12 l.189`, wards, Difficulté)
 * est un MODIFICATEUR : il entre dans la cible, jamais ici. Aucun site ne re-dérive cette valeur par
 * soustraction — ils appellent CETTE fonction.
 */
export function castingBaseValue(c: Combatant, test: TestDIncantation, cat: Catalogue = catalogueDuProcessus()): number {
  return skillBaseValue(c, sujetDIncantation(c, test, cat), cat);
}

/** La valeur du Test de magie `test` de `c` : celle de tout Test de sa Compétence (`testValue`), et les contrecoups qui ne
 *  visent que le lancement (`castPenaltyMod`). LDB 14 l.93 ; LDB 16 l.13 ; LDB 18 l.200 ; LDB 40 l.58 */
function valeurDuTestDeMagie(c: Combatant, test: TestDIncantation & PorteeDuLancement & { sort?: string }, cat: Catalogue): number {
  return testValue(c, sujetDIncantation(c, test, cat), undefined, cat) + castPenaltyMod(c, test.skill.id, test.sort, cat, test.skill.spec);
}

/** Valeur TESTÉE d'une incantation (Prière, Langue (Magick)) : celle du Test de magie, sous le contexte et le
 *  Domaine du lancement (`testDuLancement`), et, EN COMBAT, l'Avantage.
 *  LDB 46 l.128 */
export function castingValue(c: Combatant, test: Pick<CastInfo, 'skill' | 'sort'> & PorteeDuLancement, cat: Catalogue = catalogueDuProcessus()): number {
  return valeurDuTestDeMagie(c, test, cat) + (advantageModLine(c, cat)?.value ?? 0);
}

/** Valeur TESTÉE d'une Focalisation : celle du Test de magie, sans l'Avantage. LDB 46 l.128 */
export function focalisationValue(c: Combatant, skill: { id: 'focalisation'; spec?: string }, cat: Catalogue = catalogueDuProcessus()): number {
  return valeurDuTestDeMagie(c, { skill }, cat);
}

/** La ligne des contrecoups (`castPenaltyMod`) au Test de `skill` qui lance `sort` ou focalise `vent`, `null` sans contrecoup. */
export function castPenaltyLine(c: Combatant, skill: string, sort?: string, cat: Catalogue = catalogueDuProcessus(), vent?: string): ModLine | null {
  const value = castPenaltyMod(c, skill, sort, cat, vent);
  return value ? { label: t('op.nature.contrecoup'), value, famille: 'jet' } : null;
}

/** Un lanceur de sorts à la Magie du Chaos, ou du Groupe Chaos autrement que par une mutation. VDM 10 l.169 ; CRB 070 l.145 ; WBM 13 l.5 ; WBM 14 l.5 */
function sorcierDuChaos(c: Combatant, cat: Catalogue): boolean {
  const talents = casterTalents(c, cat);
  return talents.some((t) => t.kind === 'chaos')
    || ((talents.length > 0 || traitCapability(c.traits, 'spellcaster', cat)) && groupMatch('chaos', groupesDe(c, cat).filter((g) => g !== GROUPE_DES_MUTANTS), cat));
}

/** Le malus d'armure de `c` au Test d'un Sort lancé dans le seul Domaine `domaine`, hors des matières que ce Domaine ignore
 *  (`domains.armureIgnoree`) ; absent, pour un Sort sans Domaine ou à plusieurs Vents, aucune. LDB 46 l.153-155 ; CRB 070 l.143 ; VDM 10 l.5 ;
 *  VDM 10 l.169 ; WBM 14 l.5 ; HEPG 41 l.13 ; #1463 ; #6986 */
export function armourCastDRPenalty(
  c: Combatant,
  domaine: string | undefined,
  items: readonly GabaritDObjet[] = c.items ?? [],
  cat: Catalogue = catalogueDuProcessus(),
): number {
  if (armureOtee(c)) return 0;
  const ignorees = new Set<MatiereDArmure>([
    ...(entreeDe('domains', domaine, cat)?.armureIgnoree ?? []),
    ...(sorcierDuChaos(c, cat) ? ['chaos' as const] : []),
  ]);
  const exemptee = (m: MatiereDArmure | undefined): boolean => m !== undefined && ignorees.has(m);
  const pieces = wornArmourPoints(items, (i, loc) => paParMatiereA(i, loc, cat).reduce((n, p) => n + (exemptee(p.matiere) ? 0 : p.pa), 0), cat);
  return Math.max(0, ...LOCALISATIONS_DE_COUP.map((loc) => {
    return pieces[loc] + sommeDesPA(sourcesDuTraitA(c, loc, cat).filter((s) => s.portee && !exemptee(s.matiere)));
  }));
}

/** Les Spécialisations de Focalisation qui canalisent chacun des Domaines de ce sort lancé par `c` (`domains.focalisation`),
 *  que nomme le refus de le focaliser (`refusSansFocalisation`, `noyau/refusDeFocalisation.ts`). Aucune sans Domaine de
 *  lancement. */
export function canauxDuSort(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string[] {
  return domainesCanalises(c, spell, cat).flatMap((d) => canauxDuDomaine(d, cat));
}

/** Les Domaines que la Focalisation de `spell` par `c` canalise : ses Vents, ou le Domaine où il le lance. HEPG 37 l.5 */
function domainesCanalises(c: Combatant, spell: SpellLike, cat: Catalogue): (string | undefined)[] {
  return spell.ventsDeMagie ? [...spell.ventsDeMagie] : [domaineDuLancement(c, spell, cat)];
}

/** `spell` rendu au Domaine de chacun de ses Vents, tel quel s'il n'en réunit pas plusieurs. HEPG 37 l.7 */
function aChacunDeSesVents<S extends Pick<SpellLike, 'ventsDeMagie'>>(spell: S): S[] {
  return spell.ventsDeMagie ? spell.ventsDeMagie.map((id) => ({ ...spell, domain: { id } })) : [spell];
}

/** Les Vents que `c` peut canaliser pour `spell` au-delà de ceux de son Domaine : ceux d'un effet qui le lui ouvre
 *  (`sortOuvert.canal`). EDOC 104 l.25 */
export const canauxOuverts = (c: Combatant, spell: Pick<SpellLike, 'id'>): string[] =>
  sortsOuverts(c).flatMap((o) => (o.spell === spell.id && o.canal !== undefined ? [o.canal] : []));

/** Les Vents que canalise un Sort sans Domaine : celui de sa famille, sinon celui du Talent qui l'ouvre à `c`
 *  (`domains.famille`). EDOC 098 l.9 ; CRB 070 l.100 */
function canauxDeLaFamille(c: Combatant, spell: SpellLike, cat: Catalogue): string[] {
  const sort = entreeDe('spells', spell.id, cat);
  const familles = [spell.famille, ...(sort ? casterTalents(c, cat).filter((t) => talentOuvre(t, sort, cat)).map((t) => t.kind) : [])];
  const canal = familles.flatMap((famille) => domaineDeLaFamille(famille, cat) ?? [])[0];
  return canal === undefined ? [] : [canal];
}

/** Les Focalisations que `c` teste pour `spell`, une par Domaine canalisé : au canal que porte `spell`, sinon à celui de sa
 *  Focalisation en cours, sinon à celui du Domaine, sinon à un canal ouvert. LDB 46 l.133 ; EDOC 104 l.25 */
function focalisationsTestees(c: Combatant, spell: SpellLike, cat: Catalogue): (RefDesignee | undefined)[] {
  const ouverts = canauxOuverts(c, spell);
  const choisi = [spell.canal, c.focus?.spell === spell.id ? c.focus?.canal : undefined].find((v) => v !== undefined && ouverts.includes(v));
  return domainesCanalises(c, spell, cat).map((d) =>
    (choisi === undefined ? undefined : focalisationDuDomaine(c, choisi, cat))
    ?? (d === undefined ? canauxDeLaFamille(c, spell, cat).map((v) => focalisationDuDomaine(c, v, cat)).find((f) => f !== undefined) : undefined)
    ?? focalisationDuDomaine(c, d, cat)
    ?? ouverts.map((v) => focalisationDuDomaine(c, v, cat)).find((f) => f !== undefined));
}

/** Les Vents qui servent le Test `test` de `c` pour `spell` : à la Focalisation, ceux qu'elle teste ; au lancer, celui de la
 *  Focalisation qui le sert, sinon ceux de son Domaine ou de sa famille. EDOC 100 l.5-7 ; TOS 27 l.11 */
function canauxEmployes(c: Combatant, spell: SpellLike, test: 'incantation' | 'focalisation', cat: Catalogue): string[] {
  if (test === 'incantation' && !spell.ventsDeMagie && c.focus?.canal !== undefined && focalisationPour(c, spell, cat)) return [c.focus.canal];
  const testees = focalisationsTestees(c, spell, cat);
  return domainesCanalises(c, spell, cat).flatMap((d, i) => {
    const canaux = d === undefined ? canauxDeLaFamille(c, spell, cat) : canauxDuDomaine(d, cat);
    const testee = testees[i]?.spec;
    return testee !== undefined && (test === 'focalisation' || canaux.includes(testee)) ? [testee] : canaux.slice(0, 1);
  });
}

/** Le Domaine que `c` pratique et qui régit ce qu'il fait de magie hors de tout Domaine. TT 11 l.17-23 */
const domaineSansSort = (c: Combatant, cat: Catalogue): string | undefined =>
  domainesPratiques(c, cat).find((d) => entreeDe('domains', d, cat)?.sortsSansDomaine);

/** Le Domaine dont la foule, le contrecoup et les options valent au lancement de `spell` par `c` : celui où il le lance
 *  (`domaineDuLancement`), sinon, hors Prière, celui qui régit les siens sans Domaine (`domaineSansSort`). TT 11 l.17-23 */
export function domaineQuiRegit(c: Combatant, spell: SpellLike, cat: Catalogue): string | undefined {
  return domaineDuLancement(c, spell, cat)
    ?? (castInfoIsPrayer(spell) ? undefined : domaineSansSort(c, cat));
}

/** Les contrecoups que court `c` au Test `test` de `spell` (`contrecoupsDuTest`) ; aucun pour une Prière. EDOC 100 l.3-7 */
export const contrecoupsDuSort = (c: Combatant, spell: SpellLike, test: 'incantation' | 'focalisation', cat: Catalogue = catalogueDuProcessus()): ContrecoupEnJeu[] =>
  (castInfoIsPrayer(spell) ? [] : [...contrecoupsDuTest(domaineQuiRegit(c, spell, cat), canauxEmployes(c, spell, test, cat), test, cat), ...contrecoupDuChaos(spell, cat)]);

/** Le Domaine dont `c` tire l'Imparfaite née du Sort `sort` qu'il lance, ou d'aucun : le premier de ses contrecoups qui a sa
 *  table. TT 11 l.23 */
export const domaineDeLImparfaite = (c: Combatant, sort: SpellLike | undefined, cat: Catalogue): string | undefined =>
  regimeDeLImparfaite(c, sort ? contrecoupsDuSort(c, sort, 'incantation', cat) : contrecoupsDuTest(domaineSansSort(c, cat), [], 'incantation', cat), false).domaineDesImparfaites;

/** Le Vent du Domaine `spec`, son libellé à défaut. */
export function ventDuDomaine(spec: string | undefined, cat: Catalogue): string | undefined {
  if (!spec) return undefined;
  const domaine = entreeDe('domains', spec, cat);
  return domaine?.ventDeMagie ?? domaine?.label ?? spec;
}

/** La Focalisation que `c` teste pour CE sort ; `null` sans Compétence. LDB 46 l.133 */
export function focalisationTestee(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): { id: 'focalisation'; spec?: string } | null {
  const sk = focusSkillFor(c, spell, cat);
  return sk ? { id: 'focalisation', spec: sk.spec } : null;
}

/** La Focalisation de `c` a-t-elle atteint le NI de `spell`, réserve exclue. LDB 46 l.131, l.135 */
export function focalisationAboutie(c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): boolean {
  const ni = niSansFocalisation(spell, c, env, cat, niMods);
  return ni !== undefined && focaliseCeSort(c, spell, cat) && c.focus!.dr >= ni;
}

/** Le Sort que `c` focalise, rendu au Domaine où il le focalise. */
function sortFocalise(c: Combatant, cat: Catalogue): EntreeDuDataset<'spells'> | undefined {
  const source = c.focus && entreeDe('spells', c.focus.spell, cat);
  return source && c.focus?.domaine ? { ...source, domain: { id: c.focus.domaine as NonNullable<typeof source.domain>['id'] } } : source;
}

/** `c` focalise-t-il `spell`, au Domaine où il le lance ; un Sort à plusieurs Vents les canalise tous, quel que soit
 *  l'attribut choisi. LDB 46 l.133 ; HEPG 35 l.27-29 ; HEPG 37 l.7 */
function focaliseCeSort(c: Combatant, spell: SpellLike, cat: Catalogue): boolean {
  const focus = c.focus;
  return focus !== undefined && focus.spell === spell.id
    && (!!spell.ventsDeMagie || focus.domaine === undefined || focus.domaine === domaineDuLancement(c, spell, cat));
}

/** `c` est-il en train de focaliser, sa réserve entamée et non aboutie ? LDB 46 l.147 ; VDM 11 l.63 */
export const focaliseEncore = (c: Pick<Combatant, 'focus'>): boolean => !!c.focus && c.focus.dr > 0 && !c.focus.roundsLeft;

/** La Focalisation en cours de `c` sert-elle `spell` : même Sort au même Domaine (`focaliseCeSort`), mêmes Vents quand la
 *  réserve est d'un Vent (VDM 10 l.131 ; CRB 070 l.57-59) — Vents = Compétences Focalisation qui les canalisent. */
export function focalisationPour(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): boolean {
  const focus = c.focus;
  if (!focus) return false;
  if (politiqueDIncantation('reserve', cat) === 'parSort') return focaliseCeSort(c, spell, cat);
  const source = sortFocalise(c, cat);
  if (!source || !isArcaneSpell(spell)) return false;
  const [servis, reserve] = [spell, source].map((s) => focalisationsTestees(c, s, cat));
  const ouverts = canauxOuverts(c, spell);
  return servis.length === reserve.length && servis.every((f) => reserve.some((r) => r !== undefined
    && ((f !== undefined && memeSpecialisation(f.spec, r.spec)) || (r.spec !== undefined && ouverts.includes(r.spec)))));
}

/** Le Vent de la réserve de `c`, d'un Vent et non d'un Sort, quand elle ne sert pas `spell` (`focalisationPour`),
 *  sinon `null` : une seule réserve, d'un seul Vent. Lu par le verdict `refusDeFocalisation`
 *  (`noyau/actionRegistry.ts`). VDM 10 l.131 ; CRB 070 l.57-59 */
export function reserveDUnAutreVent(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string | null {
  const focus = c.focus;
  if (politiqueDIncantation('reserve', cat) === 'parSort' || !focus || focus.dr <= 0 || focalisationPour(c, spell, cat)) return null;
  const source = garanti(sortFocalise(c, cat), focus.spell, 'sort de la réserve de Focalisation');
  const vents = focalisationsTestees(c, source, cat).flatMap((f) => ventDuDomaine(f?.spec, cat) ?? []);
  return vents.length ? vents.join(', ') : source.label;
}

/** `c` porte-t-il une réserve de Focalisation qu'une Action évacue ? Lu par la gate
 *  `reserve-a-evacuer` et `quitterLaFocalisation`. VDM 10 l.141 */
export function reserveAEvacuer(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return politiqueDIncantation('reserve', cat) === 'parVentAuNi' && (c.focus?.dr ?? 0) > 0;
}

/** Ce que les Actions d'un Tour font d'une réserve : focaliser ou perdre l'Action la tient, une Action close l'a rompue. VDM 10 l.139 */
export type TenueDeLaReserve = 'focalisation' | 'actionPerdue' | 'rompue';

/** La réserve de `c` exige-t-elle, à la fin de ce Tour, le Test qui la garde : il en a une et n'a pas focalisé, quelle
 *  qu'en soit la raison ? CRB 070 l.59 */
export const reserveAGarder = (c: Combatant, reserveTenue: TenueDeLaReserve | undefined, cat: Catalogue): boolean =>
  reserveGardeeParTest(cat) && (c.focus?.dr ?? 0) > 0 && reserveTenue !== 'focalisation';

/** Sous `magie-vdm-incantation`, une Action de ce Tour a-t-elle fait autre chose que servir la réserve de `c` : une Action close
 *  (`rompue`), ou celle en cours, dépensée (`actionDepensee`) sans la tenir (`reserveTenue`) ? VDM 10 l.139 */
export function focalisationRompueParLeTour(c: Combatant, actionDepensee: boolean, reserveTenue: TenueDeLaReserve | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return reserveAEvacuer(c, cat) && (reserveTenue === 'rompue' || (actionDepensee && !reserveTenue));
}

/** Réserve de Focalisation de `c` que le lancement de `spell` consomme : en points de NI (LDB 46 l.135, illimitée une fois
 *  la Focalisation aboutie au NI que donnent les `niMods` du lancement ; VDM 10 l.131, l.133), ou de DR (CRB 070 l.59). */
export function reserveDeFocalisation(c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): number {
  if (spell.lecture || !focalisationPour(c, spell, cat)) return 0;
  if (politiqueDIncantation('reserve', cat) !== 'parSort') return c.focus!.dr;
  return focalisationAboutie(c, spell, env, cat, niMods) ? Infinity : 0;
}

/** Ajoute `dr` à la réserve de Focalisation que `c` tient du Vent de `sort`, ou l'ouvre ; une réserve d'un autre Vent
 *  (`reserveDUnAutreVent`), un Vent que `c` ne focalise pas et un gain nul la laissent. Rend si elle a crû. CRB 070 l.57-59 ;
 *  CRB 071 l.87 */
export function crediterLaReserve(c: Combatant, dr: number, sort: string | undefined, cat: Catalogue): boolean {
  const spell = entreeDe('spells', sort, cat);
  if (dr <= 0 || !spell || !focusSkillFor(c, spell, cat) || reserveDUnAutreVent(c, spell, cat)) return false;
  c.focus = { ...(c.focus ?? { spell: spell.id, domaine: domaineDuLancement(c, spell, cat) }), dr: (c.focus?.dr ?? 0) + dr };
  return true;
}

/** Les DR que la réserve de Focalisation de `c` ajoute au Test qui lance `spell`. CRB 070 l.59 */
export const reserveAuDr = (c: Combatant, spell: SpellLike, cat: Catalogue): number =>
  (politiqueDIncantation('reserve', cat) === 'parVentAuDr' && focalisationPour(c, spell, cat) ? c.focus!.dr : 0);

/** Le lancement de `spell` vide-t-il la réserve de Focalisation de `c` : celle qui l'a servi (LDB 46 l.135 ; VDM 10 l.133),
 *  ou toute réserve au premier Test d'Incantation (CRB 070 l.59). */
export const lancerVideLaReserve = (c: Combatant, spell: SpellLike, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (politiqueDIncantation('reserve', cat) === 'parVentAuDr' ? !castInfoIsPrayer(spell) : reserveDeFocalisation(c, spell, env, cat) > 0);

/** L'échec d'un lancement qu'une réserve de Focalisation a servi vaut-il une Incantation Imparfaite ? Test raté
 *  (LDB 46 l.135) ; DR sous le NI réduit compris, dissipation exclue (VDM 10 l.48, l.135, l.178) ; jamais (CRB 070 l.59). */
export function incantationFocaliseeEchouee(res: CastResult, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (politiqueDIncantation('reserve', cat)) {
    case 'parSort': return !evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat)).success;
    case 'parVentAuNi': return !res.cast && !res.dispelled;
    case 'parVentAuDr': return false;
  }
}

/** Compétence Focalisation que `c` teste pour CE sort (`focalisationDuDomaine`) : celle du Domaine où il le lance, toute
 *  Focalisation sans lui ; de chacun des Vents d'un Sort qui en réunit plusieurs, la plus faible. LDB 46 l.133 ;
 *  LDB 47 l.307 ; HEPG 37 l.7. Focalisation sans spécialisation portée par la donnée : `creatures.json`,
 *  `careerLevels.json` (#1927). */
export function focusSkillFor(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): RefDesignee | undefined {
  const testees = focalisationsTestees(c, spell, cat);
  if (testees.length === 1) return testees[0];
  const valeur = (s: RefDesignee) => focalisationValue(c, { id: 'focalisation', spec: s.spec }, cat);
  return testees.reduce((faible, s) => (faible && s ? (valeur(s) < valeur(faible) ? s : faible) : undefined));
}

/** Les Domaines où `c` peut focaliser `spell`, parmi ceux où il peut le lancer (`domainesDuLancement`) : ceux dont il a la
 *  Focalisation. LDB 46 l.133 ; HEPG 35 l.29 */
export function domainesDeFocalisation(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string[] {
  return domainesDuLancement(c, spell, cat).filter((id) => focusSkillFor(c, { ...spell, domain: { id } }, cat));
}

/** Ce que `c` peut choisir pour focaliser `spell` : ses Domaines (`domainesDeFocalisation`), celui du Sort à défaut, puis les
 *  Vents ouverts (`canauxOuverts`) dont il a la Focalisation. EDOC 104 l.25 */
export function canauxDeFocalisation(c: Combatant, spell: SpellLike, cat: Catalogue = catalogueDuProcessus()): string[] {
  const domaines = domainesDeFocalisation(c, spell, cat);
  const ouverts = canauxOuverts(c, spell).filter((v) => focalisationDuDomaine(c, v, cat));
  const duSort = !domaines.length && ouverts.length ? domaineDuLancement(c, spell, cat) : undefined;
  return [...new Set([...domaines, ...(duSort !== undefined && focalisationDuDomaine(c, duSort, cat) ? [duSort] : []), ...ouverts])];
}

/** `spell` rendu au Domaine où `c` le focalise : celui de son lancement s'il en a la Focalisation, sinon le premier
 *  qu'il peut focaliser (`domainesDeFocalisation`). LDB 46 l.133 */
export function auDomaineDeFocalisation<S extends SpellLike>(c: Combatant, spell: S, cat: Catalogue = catalogueDuProcessus()): S {
  const auSien = auDomaineDuLancement(c, spell, cat);
  const [id] = focusSkillFor(c, auSien, cat) ? [] : domainesDeFocalisation(c, spell, cat);
  return id === undefined ? auSien : { ...spell, domain: { id } };
}

/** Les sources d'Avantage du Test de Focalisation de `spell` par `c` au lieu `lieu` (`avantageDuLieu`), son prisme compris : celles du Vent que
 *  sa Focalisation nomme, ou du Domaine du Sort quand elle n'en nomme aucun. CRB 070 l.71 */
export function sourcesDeFocalisation(c: Combatant, spell: SpellLike, lieu: MagicEnvironment & Parameters<typeof avantageDuLieu>[1], cat: Catalogue): LigneDeSource[] {
  const vent = focalisationTestee(c, spell, cat)?.spec ?? domaineAssocie(auDomaineDuLancement(c, spell, cat), cat);
  const recu = vent === undefined ? undefined : sousLePrisme({ domain: { id: vent } }, lieu).domain.id;
  return avantageDuLieu(vent, { environment: lieu.environment, dominantWinds: ventsDominants(lieu) }, cat, recu);
}

/** Le lanceur peut-il tenter le Test de Compétence d'incantation `skill` : il la possède (`possesses`), ou il porte le
 *  Trait « Lanceur de Sorts », ou un Trait de Prière au Test de sa `castingSkill` : le Test se fait sur la Caractéristique
 *  seule (`castingValue`). Le Trait « Lanceur de Sorts » vaut aussi
 *  Langue (Magick) pour dissiper : https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717.
 *  LDB 09 l.30 ; LDB 85 l.205-207 ; LDB 76 l.9 ; LDB 46 l.159 */
export function knowsCastingSkill(c: Combatant, skill: RefDesignee, cat: Catalogue = catalogueDuProcessus()): boolean {
  return possesses(c, skill, cat) || traitCapability(c.traits, 'spellcaster', cat)
    || (c.traits ?? []).map((t) => entreeDe('traits', t.id, cat)?.capabilities).some((k) => k?.castingKind && k.castingSkill && refCouvre(k.castingSkill, skill));
}

/**
 * Dégâts d'un Projectile magique de `lanceur`, LUS DANS LA DONNÉE (`SpellData.missile`/`damage`/`bypass`/
 * `ignoreBE`), jamais par regex sur la desc FR (data-driven + multilangue). `null` si non-missile. LDB 50 l.71 ; LDB 48 l.421
 * Les Dégâts sont ADDITIFS (+ DR + BFM) — cf. `evaluateMissile` ; contre `cible`, ceux de la première rangée
 * `degatsContre` qu'elle remplit. HEPG 42 l.151
 */
export function missileDamage(
  spell: SpellLike,
  lanceur: Combatant,
  cat: Catalogue = catalogueDuProcessus(),
  cible?: Combatant,
): { damage: number; bypass: ArmourBypass | undefined; ignoreBE: boolean } | null {
  if (!spell.missile) return null;
  const vue = (target: Combatant): ConditionCtx =>
    ({ flags: {}, gameTime: 0, party: [target], target: buildActorView(target, cat), caster: buildActorView(lanceur, cat) });
  const propre = cible && spell.degatsContre?.find((d) => evalCondition(d.contre, vue(cible), cat));
  return { damage: valeurSansTirage(propre?.damage ?? spell.damage ?? 0, lanceur, cat), bypass: spell.bypass, ignoreBE: !!spell.ignoreBE };
}

/** Vrai si le sort est un Projectile magique (Dégâts résolus comme une attaque) — DONNÉE `missile`. */
export function isMagicMissile(spell: SpellLike): boolean {
  return spell.missile === true;
}

/** Le Flow du Sort émet-il un Projectile magique sur sa cible (`wounds.projectile`) ? LDB 46 l.104 */
export function emetUnProjectile<E>(spell: { effects?: Flow<E> }): boolean {
  return spellOps(spell.effects, 'target').some((o) => o.op === 'wounds' && !!o.projectile);
}

/** Le Sort est-il une attaque contre la cible désignée : Projectile magique, au lancer ou émis par son Flow, ou Souffle.
 *  LDB 46 l.104 ; CRB 070 l.443 */
export function attaqueSaCible<E>(spell: SpellLike & { effects?: Flow<E> }): boolean {
  return isMagicMissile(spell) || spell.breathAttack !== undefined || emetUnProjectile(spell);
}

/** Le Projectile magique touche-t-il la cible du Sort par l'Incantation ? Celui d'un Sort Souffle touche par son attaque
 *  de Souffle. LDB 46 l.104 ; LDB 47 l.505 ; LDB 51 l.17 */
export function toucheParLIncantation(spell: SpellLike): boolean {
  return isMagicMissile(spell) && spell.breathAttack === undefined;
}

/** Les lignes de DR que le lanceur ajoute à son Test. `porteur`, toute issue : ses bonus de DR (`skillDRBonusLines`,
 *  `charDRBonusOf`, auras comprises) et ses Traits hors de leur terrain (`offTerrainTestDRLines`) ; `reussite` : ses Talents
 *  liés à ce Test (`niveauxAuDR`) et ses bonus `surReussite`. Le casting n'a pas de vue de combat : les
 *  `when` ne s'appliquent pas. Aucune au cœur où la porte des jets les compte dans la cible (`drDesEffetsDansLaCible`,
 *  `drDuPorteur`). LDB 10 l.19 ; MDG 82 l.17 ; MDG 41 l.85 ; CRB 024 l.61 */
export function castTestTalentDR(c: Combatant, teste: TestDesigne, part: 'porteur' | 'reussite', cat: Catalogue = catalogueDuProcessus(), domaine?: string, contexte?: ContexteDeTest, chaosMagic?: true): LigneDeDR[] {
  if (drDesEffetsDansLaCible(cat)) return [];
  const surReussite = part === 'reussite';
  const bonus = [...(teste.skill ? skillDRBonusLines(c, teste.skill, { domaine, chaosMagic, contexte, surReussite }, cat) : []), ...charDRBonusOf(c, effectiveSkillCharKey(c, teste, undefined, cat), cat, surReussite)];
  return surReussite ? [...niveauxAuDR(c, { ...teste, contexte }, () => false, cat), ...bonus] : [...bonus, ...offTerrainTestDRLines(c, cat)];
}

/** Les mètres que nomme la Cible de zone `target` après `pas` pas de Surincantation de Zone. LDB 47 l.15 ; VDM 10 l.203 */
function metresDeLaZdE(target: Extract<SpellTarget, { kind: 'area' }>, initiales: AuxValeursInitiales['initiales'], caster: Combatant, pas: number, cat: Catalogue): number {
  const imprimee = initiales?.target;
  return valeurSurincantee(
    'arcane', valeurSansTirage(target.metres, caster, cat), multiplicateurDeZone('arcane', pas, cat), cat,
    imprimee?.kind === 'area' ? valeurSansTirage(imprimee.metres, caster, cat) : undefined,
  );
}

/**
 * Zone d'Effet (LDB 47 l.28) : « les Sorts marqués ZdE affectent tous les individus à l'intérieur de
 * ce DIAMÈTRE ». Diamètre en mètres d'un disque depuis la cible STRUCTURÉE (`{kind:'area'}`), résolu contre le
 * lanceur, après `pasDeZone` pas de Surincantation. Null si la cible n'est pas un disque chiffrable (une ligne n'a pas de diamètre). Zéro parsing de chaîne.
 */
export function zdeDiameterMeters(spell: { target?: SpellTarget | null } & AuxValeursInitiales, caster: Combatant, pasDeZone: number, cat: Catalogue = catalogueDuProcessus()): number | null {
  const { target } = spell;
  if (target?.kind !== 'area' || (target.span !== 'radius' && target.span !== 'diameter')) return null;
  const m = metresDeLaZdE(target, spell.initiales, caster, pasDeZone, cat);
  return target.span === 'radius' ? m * 2 : m;
}

/** Forme d'une Zone d'Effet en CASES, à l'échelle de la scène : un disque de Chebyshev de `rayon` cases autour de la
 *  visée, une ligne partie du lanceur vers la visée, bande de `largeur` cases (impaire) bornée à `longueur` cases de
 *  Chebyshev du lanceur, ou un mur de `longueur` cases en travers de la visée, large de `largeur` (une case sans elle), ou `dansLAxe` du lanceur à elle, courbé de `courbeDeg` autour de lui et percé d'`ouvertures`. Sa géométrie : `casesDeLaZdE` (`noyau/monde/zones.ts`). */
export type FormeDeZdE = { kind: 'disque'; rayon: number } | { kind: 'ligne'; largeur: number; longueur: number } | { kind: 'mur'; longueur: number; largeur?: number; dansLAxe?: true; courbeDeg?: number; ouvertures?: number };

/** Une ligne de `largeurM` sur `longueurM` mètres en cases : la demi-largeur suit la règle de pose du disque
 *  (`rayonDuDisque`, bande de 2·hw+1 cases comme un disque a 2·r+1 cases de côté), la longueur celle
 *  de la portée (`casesDansLaPortee`), que mesure la visée. LRCC 23 l.191, l.381 */
export const formeDeLigne = (largeurM: number, longueurM: number, echelle: Echelle): Extract<FormeDeZdE, { kind: 'ligne' }> =>
  ({ kind: 'ligne', largeur: enUnites(largeurM, echelle, (n) => 2 * Math.max(0, Math.floor(n / 2)) + 1), longueur: casesDansLaPortee(longueurM, echelle) });

/** Le mur de l'op `mur`, long de `longueurM` mètres, une ouverture au plus par section de 2 mètres. LDB 48 l.284 ; LDB 47 l.469 ; VDM 27 l.108 */
export const formeDuMur = (mur: Pick<Extract<GameOp, { op: 'zone' }>, 'largeurM' | 'dansLAxe' | 'courbeDeg' | 'ouvertures'>, longueurM: number, caster: Combatant, echelle: Echelle, cat: Catalogue): Extract<FormeDeZdE, { kind: 'mur' }> => ({
  kind: 'mur', longueur: porteeEnCases(longueurM, echelle),
  ...(mur.largeurM === undefined ? {} : { largeur: Math.max(1, porteeEnCases(valeurSansTirage(mur.largeurM, caster, cat), echelle)) }), ...(mur.dansLAxe ? { dansLAxe: true } : {}),
  ...(mur.courbeDeg === undefined ? {} : { courbeDeg: valeurSansTirage(mur.courbeDeg, caster, cat) }),
  ...(mur.ouvertures === undefined ? {} : { ouvertures: Math.min(valeurSansTirage(mur.ouvertures, caster, cat), Math.floor(longueurM / 2)) }),
});

/** La Portée et la Durée de `spell` quand `lanceur` porte un bien de la cible, qu'il n'a plus à voir ; sinon null. CRB 072 l.124-128 */
export const parUnBienDeLaCible = (spell: Pick<SpellData, 'avecUnBienDeLaCible'>, lanceur: Combatant, cibleId: string): SpellData['avecUnBienDeLaCible'] | null =>
  (lanceur.items?.some((i) => i.provenance === cibleId) && spell.avecUnBienDeLaCible) || null;

/** La Portée chiffrée `range` du Sort `spell` en mètres, multipliée par ce que porte son lanceur ; `undefined` sinon. ADE II 21 l.446 */
const metresDeLaPortee = (spell: { famille?: string }, range: SpellRange | null | undefined, caster: Combatant, cat: Catalogue): number | undefined =>
  range?.kind === 'distance' ? valeurSansTirage(range.value, caster, cat) * (range.unite === 'km' ? 1000 : 1) * facteurDesSorts(caster, spell, 'portee', cat) : undefined;

/** La forme de la ZdE de `spell` lancé par `caster`, après `paliers` pas de Surincantation des axes Zone et Portée, à
 *  l'échelle `echelle` : SEUL lecteur de la géométrie d'une ZdE. L'axe Zone multiplie toujours `metres`, la
 *  dimension que nomme la Cible (LDB 47 l.15) ; la longueur d'une `ligne-largeur` est la portée effective du sort.
 *  Un mur est long de `longueurM`, que l'axe Zone multiplie (CRB 071 l.177), et de ce que son option y ajoute aux
 *  `option` DR qu'elle a reçus (LDB 48 l.284). Null si le sort n'a pas de ZdE chiffrable. */
export function formeDeLaZdE(
  spell: { target?: SpellTarget | null; range?: SpellRange | null; famille?: string; effects?: SpellData['effects'] } & AuxValeursInitiales, caster: Combatant, paliers: { zone: number; range: number; option?: number }, echelle: Echelle,
  cat: Catalogue = catalogueDuProcessus(),
): FormeDeZdE | null {
  const mur = murDuSort(spell);
  if (mur) {
    const base = valeurSurincantee('arcane', valeurSansTirage(garanti(mur.longueurM, 'longueurM', 'longueur du mur'), caster, cat), multiplicateurDeZone('arcane', paliers.zone, cat), cat);
    return formeDuMur(mur, base + quantiteParDR(mur.longueurParDR, { drDOption: paliers.option ?? 0 }, caster, cat), caster, echelle, cat);
  }
  const target = spell.target;
  if (target?.kind !== 'area') return null;
  const allonge = spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone' && o.shape === 'disc')?.longueurParDR;
  const m = metresDeLaZdE(target, spell.initiales, caster, paliers.zone, cat) + quantiteParDR(allonge, { drDOption: paliers.option ?? 0 }, caster, cat);
  switch (target.span) {
    case 'radius':
    case 'diameter': return { kind: 'disque', rayon: rayonDuDisque(target.span, m, echelle) };
    case 'ligne-longueur': return formeDeLigne(valeurSansTirage(garanti(target.largeurM, target.span, 'largeur de la ligne'), caster, cat), m, echelle);
    case 'ligne-largeur': {
      const baseM = metresDeLaPortee(spell, spell.range, caster, cat);
      if (baseM === undefined) return null;
      return formeDeLigne(m, effectiveRangeMetres(overcastSourceOf(spell), baseM, paliers.range, cat, metresDeLaPortee(spell, spell.initiales?.range, caster, cat)), echelle);
    }
  }
}

/** Portée de la visée d'une ZdE en cases, en Chebyshev depuis le lanceur, après `pasDePortee` pas de Surincantation de
 *  Portée : la longueur d'une ligne, dont la visée ne donne que la direction, Portée « Vous » comprise ; sinon la Portée
 *  effective du sort (`effectiveSpellRangeTiles`). LDB 47 l.15, l.28 ; LRCC 23 l.191, l.381 */
export function porteeDeLaVisee(
  forme: FormeDeZdE | null, spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'> & AuxValeursInitiales, caster: Combatant, pasDePortee: number, echelle: Echelle,
  cat: Catalogue = catalogueDuProcessus(),
): number | null {
  return forme?.kind === 'ligne' ? forme.longueur : effectiveSpellRangeTiles(spell, caster, pasDePortee, echelle, cat);
}

/**
 * Portée d'un sort en CASES à l'échelle `echelle` depuis la portée STRUCTURÉE : `self` → 0, `touch` → `porteeDuContact`,
 * `distance` → `casesDansLaPortee` (km ×1000). Null = non chiffrable (`special`/absente). Zéro parsing.
 */
export function spellRangeTiles(spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'>, caster: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (spell.range?.kind === 'self') return 0;
  if (spell.range?.kind === 'touch') return porteeDuContact(caster, spell, echelle);
  const metres = metresDeLaPortee(spell, spell.range, caster, cat);
  return metres === undefined ? null : casesDansLaPortee(metres, echelle);
}

/** Portée EFFECTIVE en cases après `steps` pas de Surincantation de Portée. Étend une portée chiffrée
 *  (×initial arcane/miracle, +6 m fixe bénédiction) et — RAW Bénédiction (LDB 41 l.27 : Guérison touchée
 *  → 6 m / 12 m) — une portée Contact (0 m → +6 m/pas). « Vous »/« Spécial », et le Contact d'un Sort/
 *  Miracle, ne s'étendent pas (LDB 47 « Contact ne peut pas être étendu » ; LDB 42 « Vous » non augmentable).
 *  `initiales.range` : la Portée imprimée quand une option la change (`valeurSurincantee`). */
export function effectiveSpellRangeTiles(
  spell: Pick<SortDeContact, 'range' | 'famille' | 'contactALaMain'> & AuxValeursInitiales, caster: Combatant, steps: number, echelle: Echelle, cat: Catalogue = catalogueDuProcessus(),
): number | null {
  const source = overcastSourceOf(spell);
  const baseM = spell.range?.kind === 'touch' && source === 'blessing' ? 0 : metresDeLaPortee(spell, spell.range, caster, cat);
  if (steps <= 0 || baseM === undefined) return spellRangeTiles(spell, caster, echelle, cat);
  return casesDansLaPortee(effectiveRangeMetres(source, baseM, steps, cat, metresDeLaPortee(spell, spell.initiales?.range, caster, cat)), echelle);
}

/** Nombre de cibles INITIAL d'un sort (la valeur « Cible » résolue), 1 par défaut. Base de la capacité
 *  de cibles supplémentaires en Surincantation (cf. `extraTargetCapacity`) : la valeur imprimée, qu'une option la change
 *  ou non. LDB 47 l.15 */
export function spellTargetCount(spell: { target?: SpellTarget | null } & AuxValeursInitiales, caster: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const { target } = spell.initiales ?? spell;
  return target?.kind === 'count' ? Math.max(1, valeurSansTirage(target.n, caster, cat)) : 1;
}

/** Le dé des unités du Test de Prière `roll` qui appelle la Colère des dieux sous `sinPoints` Péchés, `null` sans Colère ;
 *  le dé des unités d'un 100 (00) est 0. LDB 40 l.36 */
export function uniteDeLaColere(roll: number, sinPoints: number): number | null {
  const unites = roll % 10;
  return sinPoints > 0 && unites <= sinPoints ? unites : null;
}

type PorteurDePrieres = Pick<Combatant, 'prieresDeRencontre'>;

/** Les Péchés que vaut à `c` sa Prière `spellId` réussie sur `cibleIds`, un par cible qu'elle a déjà visée cette rencontre ; aucun
 *  pour un sort d'arcane. LDB 41 l.17 ; #5056 */
export function pechesDeLaPriereRepetee(c: PorteurDePrieres, spellId: string, cibleIds: readonly string[], cat: Catalogue = catalogueDuProcessus()): GameOp[] {
  const amount = regle('priere-repetee-peche', cat), deja = c.prieresDeRencontre?.[spellId] ?? [];
  return amount > 0 ? cibleIds.filter((id) => deja.includes(id)).map(() => ({ op: 'sinMod', amount })) : [];
}

/** La Prière `spellId` de `c` sur `cibleId` lui vaudrait-elle du Péché ? Faux pour un sort d'arcane. LDB 41 l.17 ; #5056 */
export function priereFeraitPecher(c: PorteurDePrieres, spellId: string, cibleId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return pechesDeLaPriereRepetee(c, spellId, [cibleId], cat).length > 0;
}

/** Le dieu dont `c` a juré les commandements : la spécialisation de son Talent de Prière POSSÉDÉ, fût-il suspendu ; qui
 *  peut prier se lit à `priestCult`. LDB 40 l.25-31, l.83 */
export function culteDe(c: Pick<Combatant, 'talents'>, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return c.talents.find(({ talentId, spec }) => {
    const genre = entreeDe('talents', talentId, cat)?.combat?.castingKind;
    return !!spec && (genre === 'beni' || genre === 'invocation');
  })?.spec;
}

/** Le dieu `dieu`, ou celui dont il est un aspect. DSLF 005 l.3 */
export const souche = (dieu: string | undefined, cat: Catalogue): string | undefined => entreeDe('gods', dieu, cat)?.aspectDe?.id ?? dieu;

/** Les Groupes qui disent un fidèle du dieu `dieu`, ou du dieu dont il est un aspect : ceux qu'aucun autre dieu n'accorde.
 *  LDB 40 l.83 */
export function groupesDesFideles(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  const [siens, autres] = [true, false].map((sien) => collectionDuCatalogue('gods', cat).filter((d) => (souche(d.id, cat) === souche(dieu, cat)) === sien).flatMap((d) => d.grantGroups ?? []));
  return [...new Set(siens)].filter((g) => !autres.includes(g));
}

/** La Difficulté qu'un passif de `c` impose à son Test face à un interlocuteur fidèle de son dieu, par ses Groupes
 *  `vsGroups` ou par le dieu `vsCulte` qu'il sert (`culteDe`), et ce qui la porte ; `undefined` sans l'un ni l'autre.
 *  LDB 40 l.83, l.85 */
export function difficulteEnversLesFideles(c: Combatant, { vsGroups = [], vsCulte }: { vsGroups?: readonly string[]; vsCulte?: string }, cat: Catalogue): { difficulty: Difficulty; source: ReturnType<typeof passivePartLine> } | undefined {
  if (!vsGroups.length && vsCulte === undefined) return undefined;
  for (const mod of passiveMods(c, cat)) {
    if (mod.op.op !== 'difficulteEnversLesFideles') continue;
    const sien = culteDe(c, cat);
    const duMemeCulte = vsCulte !== undefined && souche(vsCulte, cat) === souche(sien, cat);
    if (!duMemeCulte && !groupesDesFideles(sien, cat).some((g) => groupMatch(g, vsGroups, cat))) return undefined;
    return { difficulty: mod.op.difficulty, source: passivePartLine(mod, 0, cat) };
  }
  return undefined;
}

/** Un commandement que le jeu reconnaît au dieu `dieu`, sa clé de paiement et la période où il ne pèse qu'une fois. */
export type CommandementReconnu = NonNullable<EntreeDuDataset<'gods'>['commandements']>[number] & { dieu: string; cle: string; uneFoisPar: PeriodeDHorloge };

/** La cadence des actes de foi, et les pénitences de tous les cultes (règle `actes-de-foi`). LDB 40 l.29, l.50, l.95 */
export const actesDeFoiDe = (cat: Catalogue): NonNullable<EntreeDuDataset<'regles'>['actesDeFoi']> =>
  garanti(entreeDe('regles', 'actes-de-foi', cat)?.actesDeFoi, 'actes-de-foi', 'actes de foi');

/** Le dieu dont `dieu` tient ses actes ou son Serviteur `champ` : lui-même, ou celui dont il est un aspect. DSLF 005 l.3 */
function dieuQuiPorte(champ: 'commandements' | 'serviteur', dieu: string | undefined, cat: Catalogue): EntreeDuDataset<'gods'> | undefined {
  const culte = entreeDe('gods', dieu, cat);
  return culte?.[champ] ? culte : entreeDe('gods', culte?.aspectDe?.id, cat);
}

/** Les commandements que le jeu reconnaît au dieu `dieu` ; un aspect a ceux de son dieu (`aspectDe`). LDB 40 l.25-31 ;
 *  DSLF 005 l.3 */
export function commandementsDe(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): CommandementReconnu[] {
  const porteur = dieuQuiPorte('commandements', dieu, cat);
  if (!porteur?.commandements) return [];
  const uneFoisPar = actesDeFoiDe(cat).commandement;
  return porteur.commandements.map((c) => ({ ...c, dieu: porteur.id, cle: `gods/${porteur.id}/${c.id}`, uneFoisPar }));
}

/** La créature dont le Serviteur du dieu `dieu` prend l'apparence, `undefined` s'il n'en a pas ; un aspect a celui de son dieu.
 *  LDB 40 l.84, l.91 ; DSLF 005 l.3 */
export const serviteurDe = (dieu: string | undefined, cat: Catalogue): string | undefined => dieuQuiPorte('serviteur', dieu, cat)?.serviteur?.id;

/** Un acte de pénitence du dieu `dieu`, sa clé de paiement et la période où il ne vaut qu'une fois. */
export type PenitenceReconnue = NonNullable<EntreeDuDataset<'gods'>['penitences']>[number] & { dieu: string; cle: string; uneFoisPar: PeriodeDHorloge };

/** Les actes de pénitence du dieu `dieu`, les siens et ceux de tout culte qui a des Bénis (règle `actes-de-foi`) ; un aspect
 *  a ceux de son dieu (`aspectDe`). LDB 40 l.50, l.95 ; DSLF 005 l.3 */
export function penitencesDe(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): PenitenceReconnue[] {
  const porteur = entreeDe('gods', souche(dieu, cat), cat);
  if (!porteur?.blessings.length) return [];
  const { penitence: uneFoisPar, penitencesDeTousLesCultes: communes } = actesDeFoiDe(cat);
  return [...porteur.penitences ?? [], ...communes].map((p) => ({ ...p, dieu: porteur.id, cle: `gods/${porteur.id}/penitence`, uneFoisPar }));
}

/** `c` a-t-il une Pénitence due, ou un Péché à se faire absoudre ? LDB 40 l.50, l.95 */
export const aUneFauteARacheter = (c: Combatant): boolean => effetsAPenitence(c).length > 0 || !!c.sinPoints;

/** Un acte de pénitence de `c` lui vaudrait-il à la minute `now` : il a une faute à racheter, et son culte ne lui en a
 *  compté aucun de la période ? LDB 40 l.50, l.95 */
export function penitenceAFaire(c: Combatant, now: number, cat: Catalogue): boolean {
  const [acte] = penitencesDe(culteDe(c, cat), cat);
  return !!acte && aUneFauteARacheter(c) && !acteDejaPaye(c, acte, now, cat);
}

/** Les commandements de `dieu` que le geste `fait` de `c` trahirait. LDB 40 l.25-31 ; CRB 065 l.27 */
export const commandementsTrahis = (c: Combatant, dieu: string | undefined, fait: FaitAccompli, cat: Catalogue): CommandementReconnu[] =>
  commandementsDe(dieu, cat).filter((k) => acteVise(k, c, fait, cat));

/** Porter l'objet `objet` trahirait-il un commandement du dieu de `c` (`culteDe`) ? LDB 40 l.25-31 */
export const leDieuReprouveLePort = (c: Combatant, objet: Pick<ItemInstance, 'trappingId' | 'subType'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  commandementsTrahis(c, culteDe(c, cat), { trigger: 'onPort', objets: [objet] }, cat).length > 0;

/** Les gardes que `c` porte sur les commandements d'un dieu, une par dieu, chacune avec l'effet qui la porte.
 *  LDB 41 l.76 ; CRB 066 l.77 */
export function gardesDesCommandements(c: Combatant): { dieu: string; flow: Flow; effet: ActiveEffect }[] {
  const parDieu = new Map(effetsAgissants(c).flatMap((effet) => (effet.gardeDesCommandements ? [[effet.gardeDesCommandements.dieu, { ...effet.gardeDesCommandements, effet }] as const] : [])));
  return [...parDieu.values()];
}

/** Ferme à `c` les gestes de clé `cles` que le Test raté d'une garde lui refuse : jusqu'à la fin de son tour en combat
 *  (`infractionsConsenties`), sinon pour la période de la règle `actes-de-foi` (`actesReconnus`). LDB 41 l.76 ;
 *  CRB 066 l.77 */
export function fermerLesGestes(c: Pick<Combatant, 'actesReconnus' | 'infractionsConsenties'>, cles: readonly string[], now: number, enCombat: boolean): void {
  const fermes = cles.map(cleDuGesteFerme);
  if (enCombat) c.infractionsConsenties = [...new Set([...c.infractionsConsenties ?? [], ...fermes])];
  else c.actesReconnus = { ...c.actesReconnus, ...tableTotale(fermes, () => now) };
}

/** Le geste de clé `cle` est-il fermé à `c` à la minute `now` (`fermerLesGestes`) ? */
export const gesteFerme = (c: Pick<Combatant, 'actesReconnus' | 'infractionsConsenties'>, cle: string, now: number, cat: Catalogue): boolean =>
  !!c.infractionsConsenties?.includes(cleDuGesteFerme(cle)) || acteDejaPaye(c, { cle: cleDuGesteFerme(cle), uneFoisPar: actesDeFoiDe(cat).gesteFerme }, now, cat);

/** Les commandements de `dieu` que le geste `fait` de `c` enfreindrait à la minute `now`, hors ceux qui ont déjà pesé de la
 *  période. LDB 40 l.25-31 ; CRB 065 l.27 */
export function infractionsDuGeste(c: Combatant, dieu: string | undefined, fait: FaitAccompli, now: number, cat: Catalogue = catalogueDuProcessus()): CommandementReconnu[] {
  return commandementsTrahis(c, dieu, fait, cat).filter((k) => !acteDejaPaye(c, k, now, cat));
}

/** Consigne sur `c` les cibles `cibleIds` de sa Prière réussie `spellId`. LDB 41 l.17 ; #5056 */
export function consignerLaPriere(c: PorteurDePrieres, spellId: string, cibleIds: readonly string[]): void {
  const deja = c.prieresDeRencontre?.[spellId] ?? [];
  c.prieresDeRencontre = { ...c.prieresDeRencontre, [spellId]: [...new Set([...deja, ...cibleIds])] };
}

/**
 * Durée d'un sort à l'échelle de l'HORLOGE (LDB 47), en minutes à partir de `now`, depuis la durée
 * STRUCTURÉE : `{clock}` (« 1 heure », « (Bonus de FM) jours »…) résolu contre le lanceur au DR `sl` du lancer, `{untilDawn}`
 * (« Jusqu'au lever du soleil » = prochaine aube ; à l'aube pile, un cycle entier), `{prochaineFete}` (VDM 69 l.208). `de` : le dé tombé de la durée. Null pour les autres
 * échelles (Rounds / Instantané / Spécial) — l'appelant n'invente RIEN. Zéro parsing de chaîne. `fois` : la durée répétée,
 * dans son unité. LDB 47 l.15
 */
export function durationClockMinutes(duration: SpellDuration | null | undefined, caster: Combatant, now: number, sl: number, cat: Catalogue = catalogueDuProcessus(), de?: number, fois = 1): number | null {
  if (!duration) return null;
  if (duration.kind === 'untilDawn') {
    return minutesJusquALAube(now, cat) * fois;
  }
  if (duration.kind === 'prochaineFete') return minutesJusquALaFete(now, duration.fetes, cat) * fois;
  if (duration.kind !== 'clock') return null;
  const n = valeurAuDR(duration.value, caster, { issue: issueDeMarge(sl), drDIncantation: sl }, cat) * (duration.de ? garanti(de, duration.kind, 'dé de la durée') : 1) * fois;
  switch (duration.unite) {
    case 'minutes': return n;
    case 'hours': return n * 60;
    case 'days': return n * MINUTES_PER_DAY;
    default: return minutesDeCalendrier(now, duration.unite, n, cat);
  }
}

/** Les trois effets supplémentaires d'une Incantation Critique (LDB 46 l.30-32, `VDM 10 l.54-56`). */
export type CritChoice = 'critique' | 'puissance' | 'ineluctable';

export interface CastResult extends CibleMesuree {
  /** Le sort est-il effectivement lancé ? */
  cast: boolean;
  roll: number;
  /** Valeur cible effective du test (utile au journal/tests). */
  target: number;
  /** NIVEAU DE COMPÉTENCE du lanceur (`castingBaseValue` : Caractéristique + Augmentations,
   *  `LDB 09 l.17`) — PAS la valeur testée : ni Avantage, ni contrecoup, ni ward, ni Difficulté.
   *  `castTestOf` la reconduit dans `TestResult.base` pour le départage à DR égal d'un Test opposé
   *  (`LDB 12 l.160` : Contre-sort, opposition d'incantation). Optionnelle pour les seuls résultats
   *  RÉHYDRATÉS d'avant ce champ (save/réseau) : le tout-ou-rien d'`openValues` (`tests.ts`) fait
   *  alors retomber les DEUX camps sur leurs cibles, jamais un mixte. */
  base?: number;
  sl: DR;
  /** DR du Test d'incantation avant la résolution du Contre-sort (LDB 46 l.159). */
  slPropre?: number;
  /** Double réussi au Test de lancement, d'un Sort comme d'une Prière ; l'Incantation Critique se lit par
   *  `incantationCritique`. LDB 46 l.26-32 */
  isCritical: boolean;
  /** Maladresse (double raté) → Incantation Imparfaite / Colère des dieux. */
  isFumble: boolean;
  /** DISSIPÉ par un Contre-sort (LDB 46 l.159) — une « Puissance totale » ne le repêche pas. */
  dispelled?: boolean;
  /** Perdu par détournement (op `detournerLeSort`), `dispelled` sans qu'on l'ait dissipé. VDM 96 l.101-112 */
  detourne?: true;
  /** DR bonus consommé CE Test sur la réserve de NI d'une malepierre PORTÉE (`LDB 46 l.176`) —
   *  absent/0 si aucun doublement (aucun objet, ou réserve épuisée). Écriture de la réserve
   *  (`consumeMalepierre`) déférée au site de résolution (state layer). */
  malepierreConsumed?: number;
  /** Les DR de la cible du jet, avant ceux de l'Avantage, des parts du porteur et des modificateurs propres au Test, absents à
   *  0 : un Test refait s'y juge (`cibleDuLancement`). LDB 12 l.40 ; LDB 17 l.68 ; CRB 024 l.58-63 */
  drDeLaCible?: DR;
  /** DR de la réserve de Focalisation compris dans `sl` (`reserveAuDr`). CRB 070 l.59 */
  drDeReserve?: number;
  /** NI que le DR doit atteindre pour que le Sort soit lancé (`LDB 46 l.24`) — absent quand la
   *  résolution n'en demande pas (Prière, Bénédiction). Figé par `evaluateCasting` pour que le DR
   *  RÉDUIT par cible (Résistance à la Magie) se re-confronte au MÊME NI, sans re-dériver le contexte
   *  de NI (lieu/porteur) au site de résolution. Lu par `spellLandsOn`. */
  niRequired?: number;
  /** Le Sort est parti sans Test, au DR de son objet : `target` est nulle, et `roll`, tiré pour un Projectile seul, n'en donne que la
   *  Localisation. ADE II 21 l.457, l.463 */
  sansTest?: true;
  /** Lancé par la « Puissance totale » d'une Incantation Critique (`applyFullPower`). LDB 46 l.31 ; VDM 10 l.55 ; CRB 070 l.16 */
  puissanceTotale?: true;
  /** NI du Sort dont le lancement n'exige aucun NI (parchemin, objet) : seuil de sa Surincantation. LDB 47 l.17 */
  niDeReference?: number;
  /** DR que les Talents du lanceur ajoutent à son surplus de Surincantation (`surplusDesTalents`). HEPG 38 l.21 */
  surplusDuTalent?: number;
  /** Modificateur de DR le plus fort du TALENT Résistance à la Magie dans la ZONE des cibles de ce
   *  lancement (`LDB 10 l.1022`) — posé par le site qui connaît la zone (state), lu par
   *  `spellDRModFor`/`evaluateMissile`. Absent = la cible est sa propre zone. */
  zoneSpellDRMod?: number;
  /** Modificateur de DR que la Résistance à la Magie des cibles a déjà mis dans `sl` (`resistanceAuTest`). CRB 115 l.174 ;
   *  CRB 021 l.394 */
  resistance?: number;
}

/** L'état magique où se joue un Test : celui du lieu, ce que la cible désignée ôte au Test d'Incantation
 *  (`lignesDeResistance`), et ce que la foule du Domaine donne au Test ou lui ôte (`apportDeLaFoule`). VDM 85 l.16 ;
 *  CRB 115 l.174 ; CRB 021 l.394 ; EER 084 l.453 ; TT 11 l.21-22 */
export type MagieDuTest = MagicEnvironment & { resistance?: readonly LigneDeDR[]; foule?: readonly LigneDeDR[] };

/**
 * NIVEAU D'INCANTATION EFFECTIF d'un Sort au moment de sa résolution — SITE UNIQUE de lecture du NI.
 * Le NI imprimé traverse les modificateurs du LIEU (`environmentNIMods`), ceux du porteur (`niModsDuPorteur`), ceux
 * que l'appelant apporte (breuvage, support de lecture, Activité), puis la réserve de Focalisation du lanceur
 * (`reserveDeFocalisation`) quand elle baisse le NI — `effectiveCastingNumber` fait toute l'arithmétique. Le NI IMPRIMÉ de départ
 * est celui de la parenthèse quand le lanceur est fourni et que le Rituel lui ouvre sa valeur
 * réduite (`VDM 12 l.40`, `ritualReduction`) : c'est une autre valeur de BASE, pas un
 * modificateur — la clause vise les Domaines du LANCEUR, là où `CastingNumberSubject.domain`
 * porte celui du SORT. Absent sans NI chiffré : une Prière, ou un Sort que refusent `refusDIncanter` et
 * `refusDeFocalisation`. LDB 40 l.13 ; VDM 12 l.207, l.260, l.350 ; VDM 98 l.37
 */
export function castingNumberOf(
  spell: SpellLike,
  env: MagicEnvironment,
  niMods: readonly CastingNumberMod[] = [],
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): number | undefined {
  const reserve = caster && politiqueDIncantation('reserve', cat) !== 'parVentAuDr' ? reserveDeFocalisation(caster, spell, env, cat, niMods) : 0;
  return niDuSort(spell, env, reserve > 0 ? [...niMods, modDeReserve(reserve)] : niMods, caster, cat);
}

/** NI de `spell` tel que `caster` le lance, sans sa réserve de Focalisation : cible de la Focalisation
 *  (LDB 46 l.133, l.135) et NI à dissiper (LDB 46 l.161). Lu au grimoire quand seul le grimoire le
 *  lui ouvre (LDB 47 l.21), depuis l'entrée du catalogue : `spell` peut déjà porter ce NI doublé ; il porte seul celui qu'elle n'imprime pas (VDM 12 l.207). Un Sort lu sur un
 *  parchemin garde le sien (LDB 46 l.161). Les `niMods` du lancement (Activité, VDM 13 l.13) s'appliquent en
 *  dernier. Le grimoire y passe avant le lieu, comme à l'Incantation, qui reçoit de l'appelant un sort au NI déjà doublé. */
export function niSansFocalisation(spell: SpellLike, caster: Combatant, env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus(), niMods: readonly CastingNumberMod[] = []): number | undefined {
  const catalogue = spell.id === undefined || spell.lecture ? undefined : entreeDe('spells', spell.id, cat);
  return catalogue && catalogue.cn !== null && canCastFromGrimoire(caster, catalogue, cat)
    ? niDuSort(catalogue, env, niMods, caster, cat, politiqueDIncantation('niDuGrimoire', cat))
    : niDuSort(spell, env, niMods, caster, cat);
}

/** VDM 10 l.133 */
function modDeReserve(reserve: number): CastingNumberMod {
  return {
    delta: -reserve,
    min: 0,
    source: { book: 'VDM', page: 22 },
  };
}

/** Le NI imprimé de `spell` sous les modificateurs `support`, ceux du lieu (le moins favorable de ses Vents, HEPG 37 l.7),
 *  puis `niMods` et ceux de `caster` (`niModsDuPorteur`). */
function niDuSort(spell: SpellLike, env: MagicEnvironment, niMods: readonly CastingNumberMod[], caster: Combatant | undefined, cat: Catalogue, support: readonly CastingNumberMod[] = []): number | undefined {
  const subject: CastingNumberSubject = {
    id: spell.id,
    domain: domaineAssocie(caster ? auDomaineDuLancement(caster, spell, cat) : spell, cat),
    commun: spell.commun,
    kind: spell.isRitual ? 'rituel' : 'sort',
    chaosMagic: estMagieDuChaos(spell, caster, cat),
  };
  const printed = (caster ? ritualReduction(caster, spell, cat)?.cn : undefined) ?? spell.cn;
  if (printed === null) return undefined;
  const lieu = castInfoIsPrayer(spell) ? [] : environmentNIMods(env, cat);
  const ensuite = [...niMods, ...(caster ? niModsDuPorteur(caster, spell, subject, cat) : [])];
  return Math.max(...(spell.ventsDeMagie ?? [subject.domain]).map((domain) => effectiveCastingNumber(printed, subject, [
    ...[...support, ...lieu].filter((m) => castingNumberScopeMatches(m.scope, { ...subject, domain })).map((m) => ({ ...m, scope: undefined })),
    ...ensuite,
  ])));
}

/** Les modificateurs de NI que porte `c` (op passive `castingNumberMod`), les Domaines de leur portée étendus à ceux que
 *  sert un objet lié à l'un d'eux (`sertLeDomaine`) ; un objet sans Domaine nommé sert celui du lancement, s'il est pratiqué. Ceux
 *  d'un Rituel d'Arcane, déjà jugés sur les Domaines qui l'ouvrent (`arcaneDomainsOf`) : tous sous la portée `commun`,
 *  sinon ceux que pratique `c`. Aucun au Sort qu'il lit au grimoire, des deux mains. LDB 47 l.21 ; VDM 73 l.11, VDM 76 l.26 ; CRB 070 l.397 ; CRB 099 l.9, l.20 */
function niModsDuPorteur(c: Combatant, spell: SpellLike, subject: CastingNumberSubject, cat: Catalogue): CastingNumberMod[] {
  const pratiques = domainesPratiques(c, cat);
  const portes = passiveMods(c, cat, pratiques.find((d) => d === subject.domain)).flatMap(({ op }) => {
    if (op.op !== 'castingNumberMod') return [];
    const { scope, ...mod } = op.modificateur;
    const domains = scope?.domains && collectionDuCatalogue('domains', cat).map((d) => d.id).filter((id) => scope.domains!.some((lie) => sertLeDomaine(lie, id, cat)));
    return [scope ? { ...mod, scope: { ...scope, ...(domains ? { domains } : {}) } } : op.modificateur];
  });
  const rituel = portes.length && spell.id !== undefined ? entreeDe('spells', spell.id, cat) : undefined;
  if (rituel && canCastFromGrimoire(c, rituel, cat)) return [];
  if (!rituel?.ritual || rituel.famille !== 'arcane') return portes;
  const admis = arcaneDomainsOf(rituel, cat);
  const ouvrants = pratiques.filter((d) => !admis || admis.includes(d));
  return portes
    .filter(({ scope }) => [null, ...(scope?.commun && admis ? admis : ouvrants)]
      .some((domainId) => castingNumberScopeMatches(scope, { ...subject, domain: domainId, commun: admis === null })))
    .map((mod) => ({ ...mod, scope: undefined }));
}

/** Ce dont `caster` multiplie l'`axe` de son Sort `spell` (op passive `multiplieLesSorts`), 1 sans multiplicateur ou pour
 *  une Prière. ADE II 21 l.440, l.446 */
export const facteurDesSorts = (caster: Combatant, spell: { famille?: string }, axe: Extract<OpPassive, { op: 'multiplieLesSorts' }>['axe'], cat: Catalogue): number =>
  overcastSourceOf(spell) !== 'arcane' ? 1
    : passiveMods(caster, cat).reduce((f, { op }) => (op.op === 'multiplieLesSorts' && op.axe === axe ? f * op.facteur : f), 1);

/**
 * Famille de Test servie par `withCastTestDRMods` :
 *  - `incantation` — « Pour lancer un Sort, effectuez un Test de Langue (Magick) » (LDB 46 l.22-24),
 *    et son homologue de Prière (LDB 40) ;
 *  - `focalisation` — « Pour focaliser la magie pour un Sort, effectuez un Test étendu de
 *    Focalisation » (LDB 46 l.133) ;
 *  - `dissipation` — « Effectuez un Test opposé de Langue (Magick) » du Contre-sort (LDB 46 l.159) :
 *    aucun Sort n'y est incanté.
 * Le lieu les lit par `testAuLieu` (VDM 84-93).
 */
export type CastTestKind = 'incantation' | 'focalisation' | 'dissipation';

/** Contexte d'un Test de la famille Incantation : ses modificateurs de DR, et ce que son estimation (`castLandProbability`,
 *  `roundsDeFocalisationAttendus`, `noyau/progresEtendu.ts`) lit du jet qu'elle énumère. Comme pour `resolveCasting`, tout vient de l'APPELANT : le moteur
 *  pur ne connaît ni la scène, ni la météo, ni le lieu. */
export interface CastTestModsContext {
  /** Le Sort incanté ou focalisé. Absent en `dissipation`. */
  spell?: SpellLike | null;
  /** Magie des mers (MDG 11 l.7-15). */
  sea?: { atSea?: boolean; wind?: string | null };
  /** Rubrique de VENT du Domaine (VDM 23 l.25-33 et ses 7 homologues). */
  wind?: WindContext;
  /** État magique du LIEU, lu par `lignesDuLieu` : ce que chaque phénomène apporte, sous la règle optionnelle que sa
   *  donnée désigne ; rien pour une Prière. Avec lui, la Résistance à la Magie de la cible désignée. VDM 85 l.16 ;
   *  EER 040 l.15 ; EER 084 l.7-423 ; CRB 115 l.174 */
  env: MagieDuTest;
  /** Le Sort que ce Test dissipe. */
  dissipe?: SpellLike & Pick<SpellData, 'effects'>;
  /** Le Sort que ce Test dissipe vise-t-il le jeteur ? VDM 33 l.39 */
  vise?: boolean;
  /** Ce que teste la dissipation (`voieDuContreSort`) ; absent, Langue (Magick). */
  teste?: CeQueTeste | SujetContextualise;
  difficulty?: Difficulty;
  /** Modificateur ponctuel du jet : LDB 43 l.145 ; LDB 48 l.201, l.686 ; LDB 46 l.182-192. */
  extraMod?: number;
  /** Modificateurs de NI apportés par le PORTEUR (`resolveCasting`). */
  niMods?: readonly CastingNumberMod[];
  /** Le Soutien du lanceur, que son estimation compte. LDB 12 l.187-200 ; CRB 024 l.144 */
  soutien?: SupportDetail;
  /** La chance que le Contre-sort attendu laisse aboutir cette incantation réussie, que son estimation compte. LDB 46 l.159 */
  passeLeContreSort?: (incante: CastResult) => number;
}

/** Les robes de sorcier que porte `c`, chacune avec le Domaine auquel elle est liée. VDM 72 l.19-21 */
const robesPortees = (c: Combatant, cat: Catalogue): { robe: ItemInstance; domaine: string }[] => (c.items ?? []).flatMap((robe) => {
  const domaine = domaineDeLObjet(robe, cat);
  return domaine !== undefined && isWearable(robe, cat) && isHeld(c, robe) ? [{ robe, domaine }] : [];
});

/** `c`, sans la robe du Domaine de `spell`, n'est pas vêtu de façon appropriée au Vent qu'il attire (règle `magie-tenue-du-vent`) ;
 *  un Domaine sans Vent n'attend aucune tenue. LDB 46 l.153 ; VDM 72 l.21 */
function sansLaTenueDuVent(c: Combatant, spell: SpellLike, cat: Catalogue): boolean {
  const d = spell.domain && entreeDe('domains', spell.domain.id, cat);
  return !!d?.windModifiers && regleActive('magie-tenue-du-vent', cat) === true && !robesPortees(c, cat).some((r) => sertLeDomaine(r.domaine, d.id, cat));
}

/** Le DR que la règle `repousser-les-vents` donne à la tenue `cle`. LDB 46 l.153 ; VDM 72 l.19 */
const drDeTenue = (cle: RangeeDe<'repousser-les-vents'>, cat: Catalogue): number =>
  garanti(rangeeDeRegle('repousser-les-vents', cle, cat)?.dr, cle, 'rangée en DR de la règle « repousser-les-vents »');

/** La robe que porte `c`, Sorcier de Collège, de village ou dissident (un Domaine arcanique qui n'est ni sombre ni celui
 *  d'un peuple), liée à un Domaine qu'il ne pratique pas ni ne canalise (`sertLeDomaine`) ; `undefined` sans elle. VDM 72 l.19 */
function robeDUnAutreDomaine(c: Combatant, cat: Catalogue): ItemInstance | undefined {
  const pratiques = domainesPratiques(c, cat);
  const vise = pratiques.some((id) => {
    const d = entreeDe('domains', id, cat);
    return !!d?.arcane && !d.dark && !d.onlyGroups;
  });
  return vise ? robesPortees(c, cat).find((r) => !pratiques.some((d) => sertLeDomaine(r.domaine, d, cat)))?.robe : undefined;
}

/** La règle de `sansMalepierre` qui vise `c` : celle dont il porte le Groupe. CRB 070 l.139 */
const regleDeMalepierre = (c: Combatant, cat: Catalogue): EntreeDuDataset<'regles'>['sansMalepierre'] => {
  const regle = entreeDe('regles', 'incantation', cat)?.sansMalepierre;
  return regle && groupMatch(regle.groupe, groupesDe(c, cat), cat) ? regle : undefined;
};

/** Ce que coûte à `caster` l'Incantation ou la Focalisation de `spell` sans morceau de malepierre à réserve ; rien pour une
 *  Prière. CRB 070 l.139 */
function sansSaMalepierre(caster: Combatant, spell: SpellLike, cat: Catalogue): LigneDeDR[] {
  const regle = regleDeMalepierre(caster, cat);
  if (!regle || castInfoIsPrayer(spell) || malepierreItemOf(caster)) return [];
  return [{ label: t('incantation.dr.sansMalepierre'), dr: regle.dr, famille: 'circonstance', ref: { category: 'groups', id: regle.groupe } }];
}

/** `c` use-t-il de la malepierre sans qu'elle compte pour lui comme Influence corruptrice ? CRB 070 l.139 */
export const maitriseLaMalepierre = (c: Combatant, cat: Catalogue): boolean =>
  c.creatureId !== undefined && !!regleDeMalepierre(c, cat)?.accomplis.some((id) => id === c.creatureId);

/** Est-ce un Test de Langue (Magick) ? LDB 46 l.22-24 */
const estLangueMagick = ({ skill }: Pick<CeQueTeste, 'skill'>): boolean => {
  const { skill: magick } = incantationArcane();
  return skill?.id === magick.id && skill.spec === magick.spec;
};

/** Le Test `joue` tel que le lit le lieu, sur ce que teste `teste` ; absent, Langue (Magick). EDO 21 l.25 ; DPG 34 l.219 ; LDB 47 l.15 */
export const testAuLieu = (joue: CastTestKind, teste?: Pick<CeQueTeste, 'skill'>): TestAuLieu =>
  ({ joue, langueMagick: joue !== 'focalisation' && (!teste || estLangueMagick(teste)) });

/** Le Test `jet` d'un récit ou d'une dissipation tel que le lit le lieu ; `null` : il n'est ni de Langue (Magick), ni de
 *  Focalisation, ni d'une dissipation. EDO 21 l.25 ; EER 040 l.15 */
export function testDuRecitAuLieu({ teste, contexte }: Pick<JetDeTest, 'teste' | 'contexte'>): TestAuLieu | null {
  if (contexte === 'dissipation') return testAuLieu('dissipation', teste);
  if (teste.skill?.id === 'focalisation') return testAuLieu('focalisation', teste);
  return estLangueMagick(teste) ? { langueMagick: true } : null;
}

/** Ce que le lieu `env` ajoute au Test `teste` d'un récit que jette `c`. EDO 21 l.25 ; EER 040 l.15 */
export function lignesDuLieuAuRecit(c: Combatant, teste: CeQueTeste, env: MagicEnvironment, cat: Catalogue): LigneDeDR[] {
  const test = testDuRecitAuLieu({ teste });
  return test ? lignesDuLieu({ focalisation: test.joue === 'focalisation' && teste.skill?.spec !== undefined ? [teste.skill.spec] : [] }, test, 'toujours', env, c, cat) : [];
}

/** Ce que le Vent du Sort `lance` ajoute à un Test : la mer, la rubrique de son Domaine et le lieu, sous le prisme de celui-ci
 *  (`sousLePrisme`), qui lit aussi les Vents `focalisation` que teste une Focalisation. MDG 11 l.11-15 ; VDM 21 l.154-166 ; VDM 23 l.25-33 ; VDM 85 l.16 */
function lignesDuVent(caster: Combatant, lance: SpellLike | null, kind: CastTestKind, part: 'toujours' | 'porteur' | 'reussite', ctx: CastTestModsContext, focalisation: readonly string[], cat: Catalogue): LigneDeDR[] {
  const sort = lance && sousLePrisme(lance, ctx.env);
  const lieu = part === 'porteur' ? [] : lignesDuLieu({ ...sort, focalisation }, testAuLieu(kind, kind === 'incantation' && lance ? castInfo(lance) : ctx.teste), part, ctx.env, caster, cat);
  if (part !== 'toujours') return lieu;
  const mer = !sort ? 0 : kind === 'focalisation'
    ? domainSeaFocalisationDR(sort, !!ctx.sea?.atSea, cat)
    : domainSeaIncantationDR(sort, !!ctx.sea?.atSea, ctx.sea?.wind, cat);
  const vent = lance && sort && kind !== 'dissipation' ? domainWindDR(lance, kind, ctx.wind ?? {}, cat, sort) : 0;
  const accessible = kind === 'incantation' && ventToujoursAccessible(caster, lance?.domain?.id, cat); // HEPG 38 l.21
  const domaine = sort?.domain && { category: 'domains', id: sort.domain.id };
  const nomDuVent = ventDuDomaine(sort?.domain?.id, cat) ?? '';
  return [
    ...(mer && !(accessible && mer < 0) ? [{ label: t('incantation.dr.mer', { vent: nomDuVent }), dr: mer, famille: 'circonstance' as const, ref: domaine }] : []),
    ...(vent && !(accessible && vent < 0) ? [{ label: t('incantation.dr.vent', { vent: nomDuVent }), dr: vent, famille: 'circonstance' as const, ref: domaine }] : []),
    ...lieu,
  ];
}

/** Ce que gagne un Sort du Vent `domaine` au lieu : la somme de ses lignes d'Incantation et de Focalisation, et un de plus quand la mer
 *  double sa Focalisation. MDG 11 l.15 ; VDM 21 l.154-166 */
export function faveurDuVent(caster: Combatant, domaine: string, ctx: CastTestModsContext, cat: Catalogue): number {
  const sort = { domain: { id: domaine } } as SpellLike;
  const lignes = (['incantation', 'focalisation'] as const).flatMap((kind) => (['toujours', 'reussite'] as const).flatMap((part) => lignesDuVent(caster, sort, kind, part, ctx, kind === 'focalisation' ? [domaine] : [], cat)));
  return sommeDesModificateursDR(lignes) + (domainSeaFocalisationDoubled(sousLePrisme(sort, ctx.env), !!ctx.sea?.atSea, cat) ? 1 : 0);
}

/** Le Sort `spell` au Domaine où `caster` le lance (`auDomaineDuLancement`), sous le prisme du lieu `env` (`sousLePrisme`) : celui dont
 *  il subit la magie des mers. MDG 11 l.7-15 ; VDM 21 l.154-166 */
export const auVentDuLieu = <S extends SpellLike>(caster: Combatant, spell: S, env: MagicEnvironment, cat: Catalogue): S =>
  sousLePrisme(auDomaineDuLancement(caster, spell, cat), env);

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
    const m = toujours ? bumpSL(t, drCompte(t, toujours), policy) : t;
    if (!m.success) return m;
    surReussite ??= castTestDRModsSurReussite(caster, kind, ctx, cat);
    return surReussite ? bumpSL(m, surReussite, policy) : m;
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
  if (info.sansTest) return lancementDeLObjet(caster, spell, env, niMods, toucheParLIncantation(spell) ? deTombe(de, { porteur: null, teste: testDuLancement(caster, spell, cat).teste }, cibleDuTest(0)).roll : 0, cat);
  if (!cible) return { cast: false, roll: 0, target: 0, sl: ECHEC_SANS_JET.sl, isCritical: false, isFumble: false };
  const jet = jeterLeDe({ porteur: caster.id, ...testDuLancement(caster, spell, cat) }, de, cible, undefined, getTestPolicy(cat), cat);
  const adj = withCastTestDRMods(caster, 'incantation', jet, { spell, sea, wind, env }, cat);
  // Malepierre (`LDB 46 l.176`, règle INCONDITIONNELLE) : doublement du DR obtenu tant que
  // la réserve de NI de l'objet PORTÉ n'est pas épuisée. Lecture SEULE ici (`malepierreReserveOf`) ;
  // l'écriture de la réserve (`consumeMalepierre`) vit au site de résolution (state layer), sur
  // `malepierreConsumed` figé sur le résultat.
  const malepierreConsumed = adj.success && !estUneRune(spell) ? malepierreDR(Math.max(0, adj.sl), malepierreReserveOf(caster, cat)) : 0;
  const res = evaluateCasting(caster, spell, malepierreConsumed ? bumpSL(adj, malepierreConsumed, getTestPolicy(cat)) : adj, !!sea.atSea, env, niMods, cat);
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
  modulation: ModulationDuJet | null = modulationDeLaFiche(caster, testDuLancement(caster, spell, cat), cibleDuTest(0), cat),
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
    const incante = juger(double ? bumpSL(t, double, policy) : t);
    if (incante.cast) lands += ctx.passeLeContreSort?.(incante) ?? 1;
  }
  return lands / 100;
}

/** Le Test d'incantation `jet`, les DR `focalises` de la réserve ajoutés après son jugement nu ; une Maladresse n'en reçoit
 *  aucun. CRB 070 l.23, l.59 */
const avecLaReserve = (jet: TestResult, maladresse: boolean, focalises: number, cat: Catalogue): TestResult =>
  (focalises > 0 && !maladresse ? bumpSL(jet, focalises, getTestPolicy(cat)) : jet);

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

/** Les `domaines` et `familles` d'`incomingSpellDRMod` couvrent-ils le Sort subi ? Sans eux, tout Sort. HEPG 09 l.184 */
function viseLeSort({ domains: domaines, familles }: OpDeResistance, sort: SortSubi | undefined): boolean {
  if (!domaines && !familles) return true;
  return !!domaines?.some((id) => id === sort?.domain?.id) || (sort?.famille !== undefined && !!familles?.some((f) => f === sort.famille));
}

/** L'op affaiblit-elle le Sort `sort` contre sa cible, plutôt qu'à son Test (`auTest`) ? */
const affaiblitContreLaCible = (op: OpDeResistance, sort: SortSubi | undefined): boolean => !op.auTest && viseLeSort(op, sort);

/** Le modificateur de DR le plus fort parmi les objets qui servent `c`. HEPG 09 l.184 */
function objetSpellDRMod(c: Combatant, cat: Catalogue, sort: SortSubi | undefined): number {
  return (c.items ?? []).filter((it) => sertAuPorteur(c, it, cat)).flatMap(passifsDeLaFiche).reduce((fort, op) =>
    (op.op === 'incomingSpellDRMod' && affaiblitContreLaCible(op, sort) ? Math.min(fort, valeurSansTirage(op.amount, c, cat)) : fort), 0);
}

/** Σ des modificateurs de DR portés par les TRAITS de `c` (op passive `incomingSpellDRMod`, lue PAR ID
 *  comme `skillDRBonus`) — `amount` × Indice du trait (`LDB 85 l.302`). Négatif = réduction. PUR. */
export function traitSpellDRMod(c: Combatant, cat: Catalogue = catalogueDuProcessus(), sort?: SortSubi): number {
  let n = 0;
  for (const t of c.traits ?? []) {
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
  /** Le Sort, au Domaine où il est lancé. HEPG 09 l.184 */
  subi: SortSubi;
}

/** La portée du lancement du Sort `subi` sur `cibles`. LDB 10 l.1022 ; HEPG 09 l.184 */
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
  const { success } = res.sansTest ? issueAgregee(res.sl, res.cast) : evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat));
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
  const opp = resolveOpposed(castT, nue); // le lanceur tient le rôle « attaquant »
  const dispelled = opp.winner === 'defenseur';
  const net = castT.sl - counterT.sl;
  return {
    dispelled,
    counter: nue,
    drDuSort: politiqueDIncantation('drApresContreSort', cat) === 'incantation' ? castT.sl : net,
    log: {
      sorte: 'jet',
      camp: campDuJet(nomDe(counter), { teste, difficulte: DIFFICULTE_DU_CONTRE_SORT }, counterT),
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
  const ap = paContreLesTypes(target, loc, { bruts: totalAP, restants: Math.max(0, totalAP - ignores) }, types, cat); // HEPG 09 l.82-85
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
  const bonifie = bumpSL(fige, bonusSL - (current.drDeReserve ?? 0), policy);
  const surReussite = bonifie.success === fige.success ? 0 : castTestDRModsSurReussite(caster, 'incantation', { spell, sea, env }, cat);
  const t = surReussite ? bumpSL(bonifie, bonifie.success ? surReussite : -surReussite, policy) : bonifie;
  const cr = evaluateCasting(caster, spell, t, !!sea.atSea, env, niMods, cat);
  const res = missile ? evaluateMissile(caster, target, spell, cr, undefined, undefined, cat) : cr;
  const { malepierreConsumed, drDeLaCible } = current;
  return { ...res, ...(malepierreConsumed ? { malepierreConsumed } : {}), ...(drDeLaCible ? { drDeLaCible } : {}) };
}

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
 *  compris (`withCastTestDRMods`) : source de `focusDROf`. Malepierre : lecture seule de la réserve, l'écriture vit au site de résolution (`consumeMalepierre`). LDB 46 l.133, LDB 46 l.176,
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

/** Le jet naturel de Focalisation `jet` après ses modificateurs propres (`withCastTestDRMods`), dont l'issue est celle du
 *  Test, et le DR qu'il ajoute (`drDuJetDeFocalisation`). Source de
 *  `roundsDeFocalisationAttendus` (`noyau/progresEtendu.ts`). LDB 46 l.133 ;
 *  CRB 024 l.43-46, l.63 */
export function focusDROf(caster: Combatant, spell: SpellLike, jet: TestResult, atSea: boolean, windCtx: WindContext, env: MagicEnvironment, cat: Catalogue): { adj: TestResult; dr: number; malepierreConsumed: number } {
  const adj = withCastTestDRMods(caster, 'focalisation', jet, { spell, sea: { atSea }, wind: windCtx, env }, cat);
  return { adj, ...drDuJetDeFocalisation(caster, spell, { success: adj.success, sl: adj.sl }, atSea, env, cat) };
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
  if (!evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(cat)).success) return { genre: 'echec' };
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

/** Ce qu'une Focalisation critique donne : le Sort lançable au prochain Round, ou un bonus de DR. LDB 46 l.139 ;
 *  VDM 10 l.145 ; CRB 070 l.63 */
export function critiqueDeFocalisation(cat: Catalogue = catalogueDuProcessus()): 'lancable' | 'bonus' {
  return politiqueDIncantation('reserve', cat) === 'parSort' ? 'lancable' : 'bonus';
}

/** Une Focalisation critique impose-t-elle une Incantation Imparfaite ? LDB 46 l.139 ; VDM 10 l.145 ; CRB 070 l.63 */
export const focalisationCritiqueImparfaite = (cat: Catalogue = catalogueDuProcessus()): boolean => politiqueDIncantation('reserve', cat) !== 'parVentAuDr';

/** DR accumulé après une Focalisation Critique (`critiqueDeFocalisation`). LDB 46 l.139 ; VDM 10 l.145 ; CRB 070 l.63 */
export function focusCriticalDR(caster: Combatant, dr: number, ni: number, cat: Catalogue = catalogueDuProcessus()): number {
  return critiqueDeFocalisation(cat) === 'bonus'
    ? dr + bonusDe(caster, 'force-mentale', undefined, cat)
    : Math.max(dr, ni);
}

/** Franchissements de Round que vit une réserve aboutie, comme Distraire (LDB 10 l.362) : LDB 46 l.133, l.139 ;
 *  aucune borne pour la réserve d'un Vent (VDM 10 l.131, l.137 ; CRB 070 l.59). */
export function roundsDeReserveAboutie(cat: Catalogue = catalogueDuProcessus()): number | undefined {
  return politiqueDIncantation('reserve', cat) === 'parSort' ? 2 : undefined;
}

/** `c` tient-il une réserve que ses Rounds ne comptent pas (`roundsDeReserveAboutie`) : hors combat, un Round passé sans focaliser
 *  la rompt. VDM 10 l.139-141 ; CRB 070 l.59 */
export const reserveSansBorne = (c: Combatant, cat: Catalogue): boolean => (c.focus?.dr ?? 0) > 0 && roundsDeReserveAboutie(cat) === undefined;

/** Le DR qu'ajoute au Test de Langue (Magick) de dissiper son PROPRE Sort. VDM 10 l.186 ; CRB 070 l.155 */
export function dispelOwnSpellDR(ownSpell: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  return ownSpell ? politiqueDIncantation('drDeSonPropreSort', cat) : 0;
}

/** Malepierre (`LDB 46 l.176` : « Un Sorcier utilisant une malepierre pour Incanter ou Focaliser
 *  double son DR pour les Tests appropriés ») : double tout DR obtenu à un Test d'Incantation OU de
 *  Focalisation tant que la réserve de NI n'est pas épuisée (`malepierreReserveOf`). Point de lecture UNIQUE du delta — renvoie le DR bonus à AJOUTER au DR
 *  déjà obtenu (0 = réserve à 0). */
export function malepierreDR(dr: number, chargesRemaining: number): number {
  return chargesRemaining > 0 && dr > 0 ? dr : 0;
}

/** Réserve de NI restante d'un morceau de malepierre après un Test qui vient de bénéficier de
 *  `malepierreDR` (`VDM 10 l.165` : « garder une trace du nombre de NI qu'un morceau de malepierre
 *  peut apporter avant qu'il ne soit entièrement consommé »). Plancher à 0, jamais négatif.
 *  `ratePerDR` (NI consommés par point de DR bonus accordé) : le corpus (`VDM 10 l.163-165`) ne
 *  fixe AUCUNE formule de consommation — seule l'équivalence `1 g = 20 NI` (`niPerGram`) est RAW.
 *  Taux arbitraire, sorti en DONNÉE (`TrappingData.niConsumedPerDR`/`maison`), défaut 1. */
export function malepierreCharge(chargesRemaining: number, dr: number, ratePerDR = 1): number {
  return Math.max(0, chargesRemaining - malepierreDR(dr, chargesRemaining) * ratePerDR);
}

/** Objet PORTÉ par `c` apportant une réserve de NI ENCORE DISPONIBLE — reconnu par sa DONNÉE
 *  (réserve déjà entamée `ItemInstance.niReserve`, ou réserve initiale `ItemInstance.niPerGram` encore
 *  intacte), JAMAIS par id. Une pierre à réserve ÉPUISÉE (`niReserve <= 0`) est IGNORÉE ici : elle ne
 *  masque plus indéfiniment une seconde pierre intacte portée par le même combattant. `undefined` =
 *  aucun objet de ce type porté, ou tous épuisés. */
export function malepierreItemOf(c: Combatant): ItemInstance | undefined {
  return objetsAuMonde(c).find((it) => {
    if (it.destroyed) return false;
    const reserve = it.niReserve ?? it.niPerGram;
    return reserve != null && reserve > 0;
  });
}

/** Réserve de NI ACTUELLE du premier objet malepierre encore disponible porté par `c` (0 = aucun
 *  objet porté, ou tous épuisés). Malepierre épuisable : réserve comptée en NI
 *  (`ItemInstance.niReserve`, à défaut sa réserve initiale `ItemInstance.niPerGram` — `VDM 10 l.165`,
 *  `CRB 070 l.135`). Sinon (`LDB 46 l.176`) : `Infinity` tant qu'un objet est porté. Point de lecture UNIQUE du bonus. */
export function malepierreReserveOf(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const it = malepierreItemOf(c);
  if (!it) return 0;
  if (!politiqueDIncantation('malepierreEpuisable', cat)) return Infinity;
  return it.niReserve ?? it.niPerGram ?? 0;
}

/** Décrémente la réserve de NI de l'objet malepierre porté par `c`, du DR consommé CE Test/Round
 *  (`CastResult.malepierreConsumed` / `drDuJetDeFocalisation`). No-op pour une malepierre inépuisable
 *  (`LDB 46 l.176`), si aucun objet n'est porté ou si aucun bonus n'a été consommé. `VDM 10 l.165` ; `CRB 070 l.135`.
 *  Seul point d'ÉCRITURE de la réserve. */
export function consumeMalepierre(c: Combatant, drConsumed: number | undefined, cat: Catalogue = catalogueDuProcessus()): void {
  if (!drConsumed) return;
  if (!politiqueDIncantation('malepierreEpuisable', cat)) return;
  const it = malepierreItemOf(c);
  if (!it) return;
  const before = it.niReserve ?? it.niPerGram ?? 0;
  it.niReserve = malepierreCharge(before, drConsumed, it.niConsumedPerDR ?? 1);
}

/** `fait` trahirait-il un commandement du dieu de `c`, ou d'un dieu qui le garde ? LDB 40 l.25-31 ; LDB 41 l.76 */
export const reprouve = (c: Combatant, fait: FaitAccompli, cat: Catalogue): boolean =>
  [culteDe(c, cat), ...gardesDesCommandements(c).map(({ dieu }) => dieu)].some((dieu) => commandementsTrahis(c, dieu, fait, cat).length > 0);

/** Le port de l'arme à la forme `forme`, tel que les commandements le jugent. */
export const portDeLaForme = ({ weapon, group }: ConjureForm): FaitAccompli => portDe([{ trappingId: weapon, subType: group }]);

/** La forme que `ops`, joués par `lanceur`, donnent à l'arme qu'ils invoquent tant qu'il n'en règle pas une autre : la première que
 *  ni son dieu ni une garde ne réprouve, sinon la première ; aucune quand ils n'en laissent pas choisir. LDB 47 l.319 ; LDB 40 l.25-31 */
export function formeParDefaut(lanceur: Combatant, ops: readonly GameOp[], cat: Catalogue): { formeChoisie?: string } {
  const invoquee = ops.find((o) => o.op === 'grantWeapon' && 'chooseForm' in o && o.chooseForm);
  if (invoquee?.op !== 'grantWeapon') return {};
  const formes = conjureFormOptions(lanceur, cat, invoquee.formesDe);
  return { formeChoisie: (formes.find((f) => !reprouve(lanceur, portDeLaForme(f), cat)) ?? formes[0]).weapon };
}
