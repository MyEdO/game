/** Les sorts et leurs canaux : genre, pénalités, focalisation. */
import { ancreDeLaZdE } from './spellRange';
import { sortInfligeDesDegats } from './testDeMagie';
import { groupesDe, groupMatch, GROUPE_DES_MUTANTS } from './groups';
import { type JetDeTest, contexteTenu } from './tests';
import { memeSpecialisation, refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { traitCapability } from './traits/dispatch';
import { itemCapability } from './capabilities';
import type { FormuleSansTirage } from './ops/formules';
import { effectiveSkillCharKey, skillBaseValue, testValue } from './skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { sortsConnus, sortsOuverts } from './sortsDuPnj';
import { advantageModLine } from './modificateursDAttaque';
import { type ModLine } from './combat';
import { type EtatTestCtx, srcLabel } from './porteeDUnTest';
import { t } from '../i18n';
import type { SpellDuration } from './spellDuration';
import { politiqueDIncantation } from './politiqueDIncantation';
import { featuresOf, estMagieDuChaos } from './combatFeatures/dispatch';
import { isPrayerFamily } from './combatFeatures/types';
import { contrecoupDuChaos, contrecoupsDuTest, regimeDeLImparfaite, type ContrecoupEnJeu } from './contrecoup';
import { sommeDesPA, sourcesDuTraitA, type ArmourBypass } from './armourBypass';
import { type GabaritDObjet, canauxDuDomaine } from './items/gabarit';
import { paParMatiereA } from './items/usure';
import { wornArmourPoints } from './items/armure';
import { LOCALISATIONS_DE_COUP } from './localisations';
import type { LectureDeSort } from './lecture';
import type { MatiereDArmure } from '../data/schemas/grammaire/valeurs/armure';
import { ALL_MAGIC, effectRef, Combatant, HitLocation, Difficulty, CharKey, CastPenalty, type ItemInstance } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { effectiveTalents } from './talentEffects';
import { domaineDuLancement, domainesPratiques, focalisationDuDomaine, type RitualReduced, casterTalents, domaineDeLaFamille, talentOuvre } from './grimoire';
import { type Condition } from './flowCore';
import { garanti } from '../lib/garanti';
import { ficheDeSequelle } from './sequellesDuTest';
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import type { CodexTarget } from './ruleRefs';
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

/** Une pénalité d'incantation et la fiche de ce qui la donne. */
type PenaliteNommee = CastPenalty & Pick<ModLine, 'ref'>;

/** Les `castPenalty` passifs d'un Trait, d'une mutation, d'une séquelle ou d'un effet actif. MDG 34 l.56 ; VDM 69 l.229 */
function passiveCastPenalties(c: Combatant, cat: Catalogue): PenaliteNommee[] {
  const sources: { label: string; ref?: CodexTarget; ops: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[] }[] = [
    ...(c.traits ?? []).map((t) => {
      const trait = garanti(entreeDe('traits', t.id, cat), t.id, 'Trait du lanceur');
      return { label: trait.label, ref: { category: 'traits', id: t.id }, ops: trait.passive ?? [] };
    }),
    ...(c.mutations ?? []).map((m) => ({ label: m.label, ref: entreeDe('mutations', m.id, cat) && { category: 'mutations', id: m.id }, ops: m.passive ?? [] })),
    ...sequellesAgissantes(c).map((s) => ({ label: s.label, ref: ficheDeSequelle(s), ops: s.ops ?? [] })),
    ...effetsAgissants(c).map((e) => ({ label: e.label, ref: effectRef(e), ops: e.passive ?? [] })),
    ...passifsRecus(c).map((m) => ({ label: srcLabel(m.src, t('cond.natureAura'), cat), ref: m.src, ops: [m.op] })), // DPG 34 l.301
  ];
  const out: PenaliteNommee[] = [];
  for (const { label, ref, ops } of sources) {
    for (const op of ops) {
      if (op.op !== 'castPenalty') continue;
      out.push({ label, ref: cibleEnVue(ref), skill: op.skill?.id ?? ALL_MAGIC, ...(op.mod != null ? { mod: op.mod } : {}), ...(op.blocked ? { blocked: true } : {}), ...(op.maxZeroDR ? { maxZeroDR: true } : {}), ...(op.dissipation ? { dissipation: true } : {}), ...(op.spell === 'ouvert' ? { sort: op.spell } : {}), ...(op.spells ? { sorts: op.spells } : {}), ...(op.domain ? { domaine: op.domain.id } : {}) });
    }
  }
  return out;
}

/** TOUTES les pénalités d'incantation actives : temporisées (`c.castPenalties`, contrecoups `applyOps`)
 *  + PASSIVES (Traits/mutations/séquelles/effets actifs, `passiveCastPenalties`). SOURCE UNIQUE lue par
 *  `castPenaltyMod`/`castBlockedBy`/`plafondDeDR`. */
function allCastPenalties(c: Combatant, cat: Catalogue): PenaliteNommee[] {
  return [...(c.castPenalties ?? []).map((p) => ({ ...p, ref: cibleEnVue(p.source && effectRef({ source: p.source })) })), ...passiveCastPenalties(c, cat)];
}

/** Le contrecoup `p` de `c` vaut-il pour le sort `sort` : tout sort, l'un des `sorts` nommés (DPG 34 l.301), le seul sort dissipé qu'il nomme (DPG 34 l.225), ou un sort
 *  qu'un effet lui ouvre (Lustria 87 l.143) ? */
const contrecoupVise = (c: Combatant, cat: Catalogue, p: CastPenalty, sort: string | undefined): boolean =>
  (!p.sorts || (sort !== undefined && p.sorts.includes(sort))) && (p.sort === undefined || (p.sort === 'ouvert' ? sortsOuverts(c, cat).some((o) => o.spell === sort) : p.sort.id === sort));

/** Les modificateurs d'incantation actifs au Test de `skill` qui lance le sort `sort`, une ligne par source : contrecoups (« Langue
 *  maladroite −10 »…), ceux qui ne visent qu'un sort ouvert (`sort: 'ouvert'`, Lustria 87 l.143) quand un effet
 *  `sortOuvert` l'ouvre, ceux d'un Domaine (LDB 48 l.201) quand `vent`, la Spécialisation du Test de Focalisation, ou le Domaine où
 *  se lance le sort (`domaineDuLancement`) est le leur, et le modificateur de cet effet quand le porteur le connaît hors de lui (Lustria 86 l.82). */
export function castPenaltyLines(c: Combatant, skill: string, sort?: string, cat: Catalogue = catalogueDuProcessus(), vent?: string): ModLine[] {
  const duDomaine = (domaine: string): boolean => domaine === (sort === undefined ? vent : domaineDuLancement(c, entreeDe('spells', sort, cat) ?? {}, cat));
  const ligne = ({ label, ref, mod }: Pick<PenaliteNommee, 'label' | 'ref' | 'mod'>): ModLine[] => (mod ? [{ label, value: mod, famille: 'jet', ref }] : []);
  const ouverts = sort === undefined ? [] : sortsOuverts(c, cat).filter((o) => o.spell === sort);
  return [
    ...allCastPenalties(c, cat).filter((p) => p.mod && penaltyMatches(p, skill) && contrecoupVise(c, cat, p, sort) && (!p.domaine || duDomaine(p.domaine))).flatMap(ligne),
    ...(sort !== undefined && ouverts.length && sortsConnus(c, cat).includes(sort) ? ouverts.flatMap(ligne) : []),
  ];
}

/** Ce que les modificateurs d'incantation de `c` (`castPenaltyLines`) ajoutent à la valeur de ce Test. */
export const castPenaltyMod = (...test: Parameters<typeof castPenaltyLines>): number => castPenaltyLines(...test).reduce((n, l) => n + l.value, 0);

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

/** Compétences associées à la divinité `dieu` (`associatedSkills` de `godsDef`, liste maison du culte) ; vide sans divinité.
 *  LDB 40 l.61, l.67 */
export function deitySkills(dieu: string | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return dieu ? garanti(entreeDe('gods', dieu, cat), dieu, 'dieu').associatedSkills : [];
}

/** Le verrou de Péché que le culte du prêtre `c` met à la famille de la Prière `spell` (`sinLocks` de `godsDef`), son seuil franchi ;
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
export function aChacunDeSesVents<S extends Pick<SpellLike, 'ventsDeMagie'>>(spell: S): S[] {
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
export function focalisationsTestees(c: Combatant, spell: SpellLike, cat: Catalogue): (RefDesignee | undefined)[] {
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
export function canauxEmployes(c: Combatant, spell: SpellLike, test: 'incantation' | 'focalisation', cat: Catalogue): string[] {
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

/** Le Sort que `c` focalise, rendu au Domaine où il le focalise. */
export function sortFocalise(c: Combatant, cat: Catalogue): EntreeDuDataset<'spells'> | undefined {
  const source = c.focus && entreeDe('spells', c.focus.spell, cat);
  return source && c.focus?.domaine ? { ...source, domain: { id: c.focus.domaine as NonNullable<typeof source.domain>['id'] } } : source;
}

/** `c` focalise-t-il `spell`, au Domaine où il le lance ; un Sort à plusieurs Vents les canalise tous, quel que soit
 *  l'attribut choisi. LDB 46 l.133 ; HEPG 35 l.27-29 ; HEPG 37 l.7 */
export function focaliseCeSort(c: Combatant, spell: SpellLike, cat: Catalogue): boolean {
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
