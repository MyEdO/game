/**
 * Dispatcher PUR des Traits de créature (LDB 85) : lit chaque trait STRUCTURÉ { id, Indice, argument }
 * et expose des helpers typés que spawn/combat/IA appellent au lieu de tester des chaînes en dur, plus
 * son rendu « format livre » (`formatTrait`). Aucune mutation. Même patron que
 * `engine/qualities/dispatch.ts`.
 */
import { elanDe } from '../elan';
import { isPrayerFamily } from '../combatFeatures/types';
import { CHAR_KEYS, libelleDeDifficulte, type CharKey, type Combatant, type CoverClass, type EffectSource } from '../types';
import { couvertDepuisDifficulte, couvertLePlusProtecteur } from '../cover';
import { TRAITS } from './registry';
import { sizeGap, type SizeCategory, tailleCourante } from '../size';
import { type TraitList, type TraitsDesignes } from '../statEntry';
import { ARG_JOKER, type TraitPose } from '../../data/schemas/grammaire/reference';
import { actorHasSkill } from '../skills';
import { traitsAgissants, type PorteurDeTraits, type PorteurDeTraitsDesignes } from '../suspension';
import { formaterIndiceRelatif, formaterParLocalisation } from '../classementDeTrait';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, libelleDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { listesHorsDesDomaines, specAuCatalogue } from '../../data/schemas/catalogue/ids';
import { libelleDeLaCible, libelleDeSpecSource } from '../../data/schemas/catalogue/libelles';
import { garanti } from '../../lib/garanti';
import type { TraitCapabilities } from '../../data/schemas/defs/creatures/traits';
import type { PassiveMod } from '../ops/passifs';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { ChaosAlign } from '../corruption';
import { t, type MsgKey } from '../../i18n';
import { cibleDeLArg, libelleDeCible, type NomDIndividu } from '../psych/ciblage';

type TraitData = EntreeDuDataset<'traits'>;
type SpecsSource = NonNullable<TraitData['specsSource']>;

/** Le libellé du Trait `id` au catalogue `cat`. */
export const traitLabelById = (id: string, cat: Catalogue = catalogueDuProcessus()): string => libelleDe('traits', id, cat);

/** Résout l'ARGUMENT `arg` d'une instance de trait en LIBELLÉ d'affichage via le catalogue partagé
 *  `SPEC_SOURCES` de sa def : « poison » → « Poison », « sigmar » → « Sigmar ». Sans `specsSource`
 *  (trait indice-seul, arg descriptif libre) ou joker « au choix » → verbatim. Un id INCONNU / texte
 *  libre (`specsOpen`) reste verbatim — `SPEC_SOURCES[source].label` le rend tel quel (repli `?? id`),
 *  la saveur libre est donc préservée sans cas spécial. */
function resolveTraitArg(def: TraitData | undefined, arg: string, cat: Catalogue): string {
  const source = def?.specsSource;
  if (!source || ARG_JOKER.test(arg.trim())) return arg;
  const cle = arg.trim();
  return listesHorsDesDomaines(def.id, cat).find((liste) => liste.id === cle)?.label ?? libelleDeSpecSource(source, cle, cat);
}

/** LDB 85 l.7, l.94, l.235 ; MCLB 39 l.18 ; ZI 15 l.19 ; MDG 88 l.56 @internal */
export function formatTrait(t: TraitPose, cat: Catalogue = catalogueDuProcessus()): string {
  return formaterTrait(t, (_id, def, arg) => resolveTraitArg(def, arg, cat), cat);
}

/** Libellé JOUEUR d'un Trait posé (inspection, fiches, journal, Codex, libellé d'attaque) : `formatTrait`, la
 *  Cible psy de son `arg` (`cibleDeLArg`) dite par `libelleDeCible`, l'individu nommé par `nomDIndividu`. */
export function traitLisible(
  t: TraitPose,
  nomDIndividu: NomDIndividu | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): string {
  return formaterTrait(t, (id, def, arg) => {
    const cible = cibleDeLArg(id, arg, cat);
    return cible === undefined ? resolveTraitArg(def, arg, cat) : libelleDeCible(cible, nomDIndividu, cat);
  }, cat);
}

/** Le Trait `id` ne déclare-t-il aucune mécanique : ne porte-t-il que son texte ? */
export const sansEffetEnJeu = (id: string, cat: Catalogue = catalogueDuProcessus()): boolean => {
  const entree = entreeDe('traits', id, cat);
  return !!entree && (['passive', 'effects', 'grantsManeuvers', 'capabilities', 'aura'] as const).every((champ) => entree[champ] === undefined);
};

/** Le rendu d'un Trait posé, son `arg` lu par `lireArg`. */
function formaterTrait(t: TraitPose, lireArg: (id: string, def: TraitData | undefined, arg: string) => string, cat: Catalogue): string {
  const td = entreeDe('traits', t.id, cat);
  const label = libelleDe('traits', t.id, cat);
  const head = t.count != null ? `${t.count} ${label}` : label;
  const isAttack = !!td?.attaque;
  const ward = !isAttack && !!td?.capabilities?.wardSave;
  const val = t.plage ? ` ${t.plage.min}-${t.plage.max}` : typeof t.value !== 'number' ? '' : isAttack ? ` +${t.value}` : ward ? ` ${t.value}+` : ` ${t.value}`;
  const relatif = t.value === undefined || typeof t.value === 'number' ? undefined : formaterIndiceRelatif(t.value, (cle) => {
    const carac = entreeDe('characteristics', cle, cat);
    return (carac?.nature === 'roll' ? carac.abr : undefined) ?? cle;
  });
  const rel = relatif ? ` (${relatif})` : '';
  const aspect = [t.arg ? lireArg(t.id, td, t.arg) : '', t.difficulty ? `Difficulté ${libelleDeDifficulte(t.difficulty, coeurDeLaPartie(cat))}` : ''].filter(Boolean).join(', ');
  const arg = t.parLocalisation ? ` (${formaterParLocalisation(t.parLocalisation)})` : aspect ? ` (${aspect})` : '';
  const range = t.range != null ? ` (${t.range})` : '';
  const conferes = (t.confere ?? []).map((c) => ` (${formaterTrait(c, lireArg, cat)})`).join('');
  // Attaques : « Nom +Dégâts (Type) [(portée)] (conférés) » ; autres : « Nom (Spec) Indice ».
  return isAttack ? `${head}${val}${rel}${arg}${range}${conferes}` : `${head}${arg}${rel}${val}${range}`;
}

/** Nom du POOL d'une `specsSource` (le TYPE d'argument attendu, pas une valeur) — pour le squelette
 *  d'argument d'un trait (sous-titre du Codex). La carte porte des CLÉS de catalogue, résolues à
 *  l'APPEL (jamais gelées au chargement du module). Une source par ligne : ajouter une `SpecsSource` =
 *  l'ajouter ici, jamais un cas par-trait. */
const SPEC_SOURCE_KEY: Record<SpecsSource, MsgKey> = {
  weaponGroupsMelee: 'specSrc.weaponGroup',
  weaponGroupsRanged: 'specSrc.weaponGroup',
  winds: 'specSrc.wind',
  arcaneDomains: 'specSrc.domain',
  cultBlessings: 'specSrc.cult',
  cultMiracles: 'specSrc.cult',
  cultChaos: 'specSrc.cult',
  seaShanties: 'specSrc.shanty',
  careers: 'specSrc.career',
  ciblesPsy: 'specSrc.target',
  vices: 'specSrc.vice',
  groupesDAppartenance: 'specSrc.group',
  creaturesVisees: 'specSrc.group',
  diseases: 'specSrc.disease',
  sizes: 'specSrc.size',
  mutations: 'specSrc.mutation',
  breathTypes: 'specSrc.breathType',
  damageTypes: 'specSrc.damageType',
  weaponsMelee: 'specSrc.weapon',
  weaponsRanged: 'specSrc.weapon',
  exposureLevels: 'specSrc.exposure',
  difficulties: 'specSrc.difficulty',
  sorts: 'specSrc.sort',
  astres: 'specSrc.astre',
  potions: 'specSrc.potion',
  remedes: 'specSrc.symptome',
  poisons: 'specSrc.poison',
  terrainsDElection: 'specSrc.terrain',
  metiers: 'specSrc.metier',
  arts: 'specSrc.art',
  savoirs: 'specSrc.savoir',
  lieuxDeLaCarte: 'specSrc.lieu',
  creatures: 'specSrc.creature',
  runes: 'specSrc.rune',
  runesMajeures: 'specSrc.runeMajeure',
  metauxEtGemmes: 'specSrc.metalOuGemme',
};

/** Le nom de ce que désigne la source de spécialisations `src` (« Potion »). */
export const nomDeLaSourceDeSpecs = (src: SpecsSource): string => t(SPEC_SOURCE_KEY[src]);

/** Squelette d'ARGUMENT d'un Trait ou d'une Qualité DÉRIVÉ de son schéma (sous-titre du Codex, remplace le champ figé
 *  `prefix`) : `(Indice)` (libellé de `indice`), puis le nom du pool `specsSource` (« (Type de dégâts) »),
 *  puis `(Portée)` si `range`. Ex. `{indice:{label:'Indice'}, specsSource:'damageTypes', range:true}`
 *  → « (Indice) (Type de dégâts) (Portée) ». Trait sans argument → undefined (aucun sous-titre). */
export function traitArgSkeleton(def: Pick<TraitData, 'indice' | 'specsSource' | 'range'>): string | undefined {
  const parts: string[] = [];
  if (def.indice) parts.push(t('traitArg.paren', { what: def.indice.label }));
  if (def.specsSource) parts.push(t('traitArg.paren', { what: nomDeLaSourceDeSpecs(def.specsSource) }));
  if (def.range) parts.push(t('traitArg.paren', { what: t('traitArg.range') }));
  return parts.length ? parts.join(' ') : undefined;
}

/** La créature possède-t-elle le trait d'`id` donné ? (registre `defs/` UNIQUEMENT). */
export function hasTrait(porteur: PorteurDeTraits | undefined, id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitsAgissants(porteur).some((t) => t.id === id && !!TRAITS(cat)[id]);
}

/** La créature porte-t-elle un trait/attaque d'`id` donné (registre OU hors registre : Venin, Lanceur
 *  de Sorts, Cornes, Tentacules…) ? Comparaison d'`id` STRICTE — les `TraitInstance` sont déjà structurés. */
export function hasTraitKey(porteur: PorteurDeTraitsDesignes | undefined, id: string): boolean {
  return traitsAgissants(porteur).some((t) => t.id === id);
}

// ── Profil dérivé au spawn (statblocks d'éditeur — LDB 77 « ajoutez les Traits ») ─────────────────
/** PassiveMod[] de PROFIL des traits — la DONNÉE éditable `TraitData.passive` (vocab GameOp unifié, éditée
 *  par GameOpEditor comme un sort). SOURCE UNIQUE des modificateurs de profil de trait, lue DIRECT par le
 *  collecteur passif (liveTraits). Éditer/créer un trait à modificateur de profil = de la donnée. Ce qu'elle
 *  laisse au choix se lit dans l'argument de l'instance (`selonLArg`). CRB 115 l.280, l.292 */
export function traitPassiveMods(traits: TraitsDesignes | undefined, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const t of traits ?? []) {
    const def = entreeDe('traits', t.id, cat);
    // `src` = LE trait émetteur : c'est lui qui NOMME la composante d'un détail de jet (« +10 Dressé
    // pour divertir ») et ouvre sa fiche — jamais le repli de famille (`passivePartLine`).
    const src = { category: 'traits', id: t.id } as const;
    const indice = 'value' in t && typeof t.value === 'number' ? t.value : 0;
    for (const brut of def?.passive ?? []) {
      if ('indiceMin' in brut && indice < (brut.indiceMin ?? 0)) continue;
      const op = selonLArg(brut, t, cat);
      if (op) out.push({ op, kind: 'intrinseque', src });
    }
    const bonus = def?.bonusDeCaracteristiqueAppris;
    if (bonus && 'value' in t && typeof t.value === 'number') {
      const characteristic = CHAR_KEYS.find((key) => bonus[key] !== undefined);
      if (characteristic) out.push({ op: { op: 'charMod', characteristic, mod: t.value }, kind: 'intrinseque', src });
    }
  }
  return out;
}

/** L'op passive `op` telle que l'instance `t` la donne, son choix lu dans l'argument de `t` que le catalogue connaît : la
 *  Spécialisation d'une Compétence de base, toutes sans argument ; le terrain d'un `testMod`, `null` sans argument.
 *  CRB 115 l.280, l.292 */
function selonLArg(op: PassiveMod['op'], t: TraitsDesignes[number], cat: Catalogue): PassiveMod['op'] | null {
  const arg = 'arg' in t && t.arg !== undefined && specAuCatalogue('trait', t.id, t.arg, cat) ? t.arg : undefined;
  if (op.op === 'competenceDeBase' && op.skill.choix) return { ...op, skill: { id: op.skill.id, ...(arg ? { spec: arg } : {}) } };
  if (op.op === 'testMod' && op.terrain && 'choix' in op.terrain) return arg ? { ...op, terrain: { id: arg as Id<'terrainDElection'> } } : null;
  return op;
}

/** Somme des `charMod` du passif (Élite/Coriace/Brutal…) — pour le profil d'un combattant (`caracDeProfil`)
 *  et le profil du spawn (`withTraitChars`). Extrait du vocab d'ops unifié. */
export function traitCharMods(traits: TraitsDesignes | undefined, cat: Catalogue = catalogueDuProcessus()): Partial<Record<CharKey, number>> {
  const out: Partial<Record<CharKey, number>> = {};
  for (const m of traitPassiveMods(traits, cat)) if (m.op.op === 'charMod') out[m.op.characteristic] = (out[m.op.characteristic] ?? 0) + m.op.mod;
  return out;
}

/** La créature a-t-elle la CAPACITÉ booléenne `cap` (drapeau de `TraitData.capabilities`, lu PAR ID) ?
 *  SOURCE UNIQUE des helpers de capacité (bestial/stupide/rage/…). Le seuil/type éventuel (Démoniaque 8+,
 *  Immunité (Poison)) vient de l'INDICE/arg de l'INSTANCE, lu par les helpers dédiés (wardSaves, etc.). */
export function traitCapability(porteur: PorteurDeTraitsDesignes | undefined, cap: keyof TraitCapabilities, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!traitALaCapacite(porteur, cap, cat);
}

/** L'Avantage qu'une Charge vaut aux Traits du porteur, 0 sans Trait qui en donne. Lustria 76 l.27 */
export function avantageDeCharge(traits: TraitsDesignes | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(0, ...(traits ?? []).map((t) => entreeDe('traits', t.id, cat)?.capabilities?.avantageDeCharge ?? 0));
}

/** Une armure de la matière `matiere` pèse-t-elle double à qui porte `traits` (`armuresAuDouble`) ? Lustria 67 l.127 */
export const armureAuDouble = (traits: TraitsDesignes | undefined, matiere: string | undefined, cat: Catalogue): boolean =>
  (traits ?? []).some((t) => entreeDe('traits', t.id, cat)?.capabilities?.armuresAuDouble?.some((m) => m === matiere));

/** Le Trait de `traits` qui porte la capacité `cap` (`traitCapability`), comme source d'effet ; `undefined` sans lui. */
export function traitALaCapacite(porteur: PorteurDeTraitsDesignes | undefined, cap: keyof TraitCapabilities, cat: Catalogue = catalogueDuProcessus()): EffectSource | undefined {
  const list = traitsAgissants(porteur);
  // Suppression GÉNÉRIQUE (Dressé (Dompté) « ignore son Trait Bestial », LDB 85 l.106) : un trait porté
  // peut annuler la capacité d'un AUTRE trait du même porteur — aucun code par-nom de discipline.
  if (list.some((t) => entreeDe('traits', t.id, cat)?.suppressesCapabilities?.includes(cap))) return undefined;
  const trait = list.find((t) => !!entreeDe('traits', t.id, cat)?.capabilities?.[cap]);
  return trait && { kind: 'trait', id: trait.id };
}

/** Mutation / Corruption mentale (LDB 85 l.92/245) : une entrée par INSTANCE à attacher au spawn. L'indice
 *  du trait en est le NOMBRE (absent = 1, ZI 18 l.33 « Mutation 3 ») ; `mutationId` = mutation EXPLICITE
 *  de la PREMIÈRE instance (son `arg`, un id de `mutations.json` garanti par le schéma d'instance) ; absent =
 *  tirage sur le Tableau `kind`, à la colonne de l'`alignement` de l'instance (EDOC 084 l.7). */
export function mutationsAtSpawn(traits: TraitList | undefined, cat: Catalogue = catalogueDuProcessus()): { kind: 'physique' | 'mentale'; mutationId?: string; alignement?: ChaosAlign }[] {
  return (traits ?? []).flatMap((t) => {
    const kind = entreeDe('traits', t.id, cat)?.capabilities?.mutationAtSpawn;
    if (!kind) return [];
    const tirage = t.align ? { kind, alignement: t.align } : { kind };
    return Array.from({ length: t.value ?? 1 }, (_, i) => (i === 0 && t.arg ? { kind, mutationId: t.arg } : tirage));
  });
}

/** Marque du Chaos (Marque de Tzeentch, EDOC 104 l.131-133) : tirage PLURIEL et ALTERNÉ de Mutations au
 *  spawn — `capabilities.markMutations`, DISTINCT de `mutationsAtSpawn` (singulier, table générique).
 *  Un seul porteur attendu ; le premier trait qui porte la capacité fait foi. */
export function markMutationsAtSpawn(traits: TraitList | undefined, cat: Catalogue = catalogueDuProcessus()): NonNullable<TraitCapabilities['markMutations']> | undefined {
  for (const t of traits ?? []) {
    const spec = entreeDe('traits', t.id, cat)?.capabilities?.markMutations;
    if (spec) return spec;
  }
  return undefined;
}

// ── Mathématique de combat ────────────────────────────────────────────────────────────────────────
/** CE QUI OFFRE une sauvegarde — un TRAIT du porteur (Démoniaque `LDB 85 l.98`,
 *  Protection `LDB 85 l.278`, celui qu'un Dôme octroie `LDB 47 l.408`), une QUALITÉ de l'objet
 *  (Solide `LDB 60 l.30`, contre la cassure instantanée ; Armure du farceur `ADE II 21 l.366`) ou un OBJET porté
 *  (`ADE II 21 l.477`), un TALENT, un TRAIT NAVAL de la coque (`SKC 23 l.33`). Id STABLE + son dataset : la LOGIQUE ne connaît que ceux-là, la graphie se rend ici.
 *  JSON-sérialisable (il voyage sur l'étape). */
export interface SourceDeSauvegarde {
  kind: 'trait' | 'talent' | 'qualite' | 'objet' | 'naval';
  id: string;
  /** Le groupe ignore que c'est elle qui sauve (`CodexTarget.tue`). */
  tue?: true;
}

/** Le dé d'une sauvegarde, et le sens où son total sauve : au moins l'Indice, ou au plus. */
export interface DeDeSauvegarde {
  faces: number;
  sens: 'auMoins' | 'auPlus';
}

/** Le « 1d10 ≥ Indice » des Traits et de Solide. LDB 85 l.98, l.278 ; LDB 60 l.30 */
export const D10_AU_MOINS: DeDeSauvegarde = Object.freeze({ faces: 10, sens: 'auMoins' });
/** Le « 1d100 ≤ Indice » d'un objet qui a tant de chances sur cent. ADE II 21 l.477 */
export const D100_AU_PLUS: DeDeSauvegarde = Object.freeze({ faces: 100, sens: 'auPlus' });

/** Le seuil d'une sauvegarde, sur son dé et dans son sens : l'Indice, ce qui l'offre, et si un Dôme l'octroie.
 *  LDB 85 l.98, l.278 ; LDB 47 l.408 ; LDB 60 l.30 ; ADE II 21 l.366, l.393, l.477 */
export interface SeuilDeSauvegarde extends DeDeSauvegarde {
  indice: number;
  source: SourceDeSauvegarde;
  dome: boolean;
}

/** Le coup que juge une sauvegarde : Projectile magique, magique. */
export interface CoupASauver {
  projectileMagique: boolean;
  magique: boolean;
}

/** La sauvegarde `s` se joue-t-elle contre `coup` ? ADE II 21 l.393 ; SKC 23 l.33 */
export const sauveDe = (s: { contre?: 'projectileMagique' | 'nonMagique' }, coup: CoupASauver): boolean =>
  (s.contre === 'projectileMagique' ? coup.projectileMagique : s.contre !== 'nonMagique' || !coup.magique);

/** Le `total` d'un dé atteint-il l'Indice du `seuil`, dans son sens : la sauvegarde tient. LDB 85 l.98, l.278 ; LDB 47 l.408 ;
 *  LDB 60 l.30 ; ADE II 21 l.393, l.477 */
export const seuilAtteint = (seuil: Pick<SeuilDeSauvegarde, 'indice' | 'sens'>, total: number): boolean =>
  (seuil.sens === 'auMoins' ? total >= seuil.indice : total <= seuil.indice);

/** Le signe qui compare le total `total` à l'Indice de `seuil`. */
export const signeDuSeuil = (seuil: Pick<SeuilDeSauvegarde, 'indice' | 'sens'>, total: number): string =>
  (seuil.sens === 'auMoins' ? (seuilAtteint(seuil, total) ? '≥' : '<') : seuilAtteint(seuil, total) ? '≤' : '>');

const NICHE_DE_LA_SOURCE = { talent: 'talents', objet: 'trappings', qualite: 'qualities', naval: 'navalTraits' } as const;

/** LDB 47 l.408 ; LDB 60 l.30-32 ; ADE II 21 l.393, l.477 */
export function formatWardSave(
  { source, indice, faces, sens }: DeDeSauvegarde & { source: SourceDeSauvegarde; indice: number | string }, cat: Catalogue = catalogueDuProcessus(),
): string {
  const label = source.kind === 'trait' ? traitLabelById(source.id, cat)
    : libelleDeLaCible({ category: NICHE_DE_LA_SOURCE[source.kind], id: source.id, tue: source.tue }, cat);
  return `${label} (${indice}${sens === 'auMoins' ? '+' : faces === 100 ? ' %' : '−'})`;
}

/** Les seuils des sauvegardes « 1d10 ≥ Indice → coup ignoré » de `traits` contre un coup, magique ou non.
 *  LDB 85 l.98, l.278 ; CRB 115 l.88 */
export function wardSaves(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus(), coupMagique = false): number[] {
  return traitsAgissants(porteur).filter((t) => {
    const c = entreeDe('traits', t.id, cat)?.capabilities;
    return c?.wardSave && t.value != null && !(coupMagique && c.wardSaveUnlessKeyword === 'magic');
  }).map((t) => t.value!);
}

// Défense du champion (LDB 85) : capacité GÉNÉRIQUE `counterOnDefenseWin` (traits ET talents), lue par
// `contreSurDefenseGagnee` (combatFeatures/dispatch), jamais un prédicat par-nom `hasChampionDefense`.

/** AURAS de combat déclarées par les traits du porteur (Perturbant : −20 à BE m, LDB 85 l.262 ; toute
 *  future aura). GÉNÉRIQUE — lue par `aurasDuCombat` (`noyau/monde/auras.ts`), qui projette leurs `passive` sur les
 *  combattants à portée. Aucun trait nommé en dur. Le `traitId` ÉMETTEUR voyage avec l'aura : c'est
 *  lui qui nomme la pénalité chez la cible (chip « −20 Perturbant » et son renvoi Codex). */
export function traitAuras(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): { traitId: string; aura: NonNullable<TraitData['aura']> }[] {
  const out: { traitId: string; aura: NonNullable<TraitData['aura']> }[] = [];
  for (const t of traitsAgissants(porteur)) {
    const aura = entreeDe('traits', t.id, cat)?.aura;
    if (aura) out.push({ traitId: t.id, aura });
  }
  return out;
}

/** Immunité (Type) : ids des Types (`damage-types.json`) que nomment les Immunités portées, par l'argument de l'instance ou
 *  par la liste du Trait. LDB 85 l.174 ; CRB 040 l.23 */
export function immunityTypes(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return traitsAgissants(porteur).flatMap((t) => {
    const { damageImmunityByArg, damageImmunity = [] } = entreeDe('traits', t.id, cat)?.capabilities ?? {};
    return damageImmunityByArg && t.arg ? [...damageImmunity, t.arg] : damageImmunity;
  });
}

/** Les Dégâts de l'État `etatId` (son `typeDeDegats`) sont-ils ignorés par une Immunité portée ? SOURCE
 *  UNIQUE — lue par le déclenchement des effets d'État, l'IA et l'entretien hors combat. LDB 85 l.174 */
export function degatsDeLEtatIgnores(porteur: PorteurDeTraits | undefined, etatId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  const type = entreeDe('etats', etatId, cat)?.typeDeDegats?.id;
  return type != null && immunityTypes(porteur, cat).includes(type);
}

/** Ids des Domaines de Sort dont les effets n'affectent PAS le porteur : capability `spellDomainImmunity`
 *  d'un Trait (Manifestation de Ghur), ou `domaine` du Type d'une Immunité portée (Immunité (Magie
 *  flamboyante), Immunité (*Shyish*)). SOURCE UNIQUE — consommée par l'incantation et les zones
 *  (`immuneToSpellDomain`). VDM 80 l.16, l.53 ; ZI 35 l.27 */
export function domainesImmunises(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return [
    ...traitsAgissants(porteur).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.spellDomainImmunity?.id ?? []),
    ...immunityTypes(porteur, cat).flatMap((id) => entreeDe('damageTypes', id, cat)?.domain?.id ?? []),
  ];
}

/** Le porteur est-il immunisé aux effets d'un Sort du Domaine `spellDomainId` ? Comparaison d'id STRICTE —
 *  `null`/`undefined` (Sort sans Domaine) ne matche jamais. */
export function immuneToSpellDomain(porteur: PorteurDeTraits | undefined, spellDomainId: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return spellDomainId != null && domainesImmunises(porteur, cat).includes(spellDomainId);
}

/** Le porteur est-il immunisé au Sort de famille `famille` et de Domaine `spellDomainId` : à ce Domaine, ou à tout Sort
 *  hors Prière (capability `spellImmunity`) ? RM 06 l.119-121 ; VDM 80 l.16 */
export const immuniseAuSort = (porteur: PorteurDeTraits | undefined, sort: { famille?: string; domaine: string | null | undefined }, cat: Catalogue): boolean =>
  immuneToSpellDomain(porteur, sort.domaine, cat) || (!isPrayerFamily(sort.famille) && traitCapability(porteur, 'spellImmunity', cat));

/** Le porteur paie-t-il la manœuvre `maneuverId` de son Action de Mouvement (capability `freeTrample`,
 *  lue PAR ID) ? LDB 85 l.314 */
export function maneuverPaidByMovement(porteur: PorteurDeTraits | undefined, maneuverId: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'freeTrample', cat) && traitsAgissants(porteur).some((t) => entreeDe('traits', t.id, cat)?.capabilities?.freeTrample?.id === maneuverId);
}

/** Insensible à la douleur : capacité `painless`. LDB 85 l.195 */
export function isPainless(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'painless', cat);
}

// ── Psychologie / IA ──────────────────────────────────────────────────────────────────────────────
/** Belliqueux : capacité `psychImmuneIfAhead`, comparée à `foesMaxAdvantage`. LDB 85 l.51 */
export function bellicosePsychImmune(c: Pick<Combatant, 'traits' | 'advantage'>, foesMaxAdvantage: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(c, 'psychImmuneIfAhead', cat) && elanDe(c) > foesMaxAdvantage;
}

/** Les Psychologies auxquelles un Trait du porteur immunise tant qu'il a du Momentum (`psychImmuneAvecElan`). CRB 115 l.19 */
export function immunitesPsyAvecElan(porteur: PorteurDeTraitsDesignes | undefined, cat: Catalogue = catalogueDuProcessus()): string[] {
  return traitsAgissants(porteur).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.psychImmuneAvecElan ?? []);
}

/** La Caractéristique sur laquelle le porteur fait un Test fondé sur `ck` : celle qu'un de ses Traits y substitue
 *  (`substitueLaCaracteristique`), sinon `ck`. CRB 115 l.70 */
export function caracteristiqueSubstituee(porteur: PorteurDeTraitsDesignes | undefined, ck: CharKey, cat: Catalogue = catalogueDuProcessus()): CharKey {
  return traitsAgissants(porteur).map((t) => entreeDe('traits', t.id, cat)?.capabilities?.substitueLaCaracteristique).find((s) => s?.de === ck)?.par ?? ck;
}

/** Les seules Activités de `h`, sans Carrière, que borne un de ses Traits (`activites`) ; `undefined` : il les a toutes.
 *  LDB 85 l.59, l.142, l.335 ; MyEdO/game#7875 */
export const activitesDeLaBete = (h: Pick<Combatant, 'career' | 'traits'>, cat: Catalogue): readonly string[] | undefined =>
  (h.career ? undefined : traitsAgissants(h).map((t) => entreeDe('traits', t.id, cat)?.capabilities?.activites).find(Boolean));

/** Fabriqué (LDB 85 l.142). */
export function isMindless(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'mindless', cat);
}

/** À sang-froid : capacité `coldBlooded`. LDB 85 l.13 */
export function isColdBlooded(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'coldBlooded', cat);
}

/** Stupide (LDB 85 l.335). */
export function isStupid(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'stupid', cat);
}

/** Territorial (LDB 85 l.413) : annule la fuite de Bestial (combat jusqu'à la mort). */
export function isTerritorial(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'territorial', cat);
}

/** Monture ombrageuse (Nerveux, LDB 14 l.180) : MONTÉE, ne prend pas sa propre Action d'attaque. */
export function isSkittishMount(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'skittishMount', cat);
}

/** `monture` accepte-t-elle `cavalier` ? LDB 85 l.112 ; AA 67 l.9, AA 70 l.21 ; LDB 09 l.112 ; arbitrages du 2026-11-23 (Taille : #4804 ;
 *  Dressé (Monture) et `competenceDuCavalier` : #4816). */
export function accepteUnCavalier(
  monture: { readonly traits?: TraitsDesignes; readonly size?: SizeCategory; readonly activeEffects?: Combatant['activeEffects']; readonly creatureId?: string; readonly dompteurId?: string },
  cavalier: Pick<Combatant, 'id' | 'size' | 'activeEffects' | 'skills'>,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const exigee = entreeDe('creatures', monture.creatureId, cat)?.competenceDuCavalier;
  return traitCapability(monture, 'monture', cat)
    && sizeGap(tailleCourante(cavalier), tailleCourante(monture), cat) <= 0
    && (!exigee || actorHasSkill(cavalier, exigee, cat))
    && (!monture.dompteurId || monture.dompteurId === cavalier.id);
}

// ── Mouvement & vision ────────────────────────────────────────────────────────────────────────────
/** Vol (Indice) : distance de vol en MÈTRES, ou null. */
export function flyMeters(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): number | null {
  const t = traitsAgissants(porteur).find((t) => entreeDe('traits', t.id, cat)?.capabilities?.fly);
  return t ? t.value ?? 0 : null;
}

/** Bond : le Mouvement doublé de la Charge et de la Course (`runMultiplier`), et du saut (`mouvementDeSaut`,
 *  `engine/movement.ts`). LDB 85 l.63 ; CRB 115 l.37 */
export function hasLeap(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitsAgissants(porteur).some((t) => !!entreeDe('traits', t.id, cat)?.capabilities?.leap);
}

/** Éthéré : le corps passe au travers des murs, des portes et des décors. LDB 85 l.134 ; CRB 115 l.100 */
export function traverseLesSolides(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'traverseLesSolides', cat);
}

/** Trait Nuée (LDB 85 l.251-253) : SOURCE UNIQUE de la détection d'amas — pilote le gabarit « swarm » et le
 *  build ×5 PB — lue par le rendu, la classification et le spawn. */
export function isSwarm(porteur: PorteurDeTraitsDesignes | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'swarm', cat);
}

/** Ce que gagne une Nuée sur une créature type ; `undefined` hors d'une Nuée. LDB 85 l.253 ; CRB 115 l.308 */
export function constructionDeNuee(traits: TraitsDesignes | undefined, cat: Catalogue): TraitCapabilities['constructionDeNuee'] {
  const nuee = traitALaCapacite(traits && { traits }, 'swarm', cat);
  return nuee && garanti(entreeDe('traits', nuee.id, cat)?.capabilities?.constructionDeNuee, nuee.id, 'profil de la Nuée');
}

/** Foulée (LDB 85 l.146) : Course ×1,5. */
export function hasStride(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitsAgissants(porteur).some((t) => !!entreeDe('traits', t.id, cat)?.capabilities?.stride);
}

/** Grimpant (LDB 85 l.160-162) : réussite automatique de tout Test d'Escalade — aucun jet. */
export function hasAutoClimb(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'autoClimb', cat);
}

/** Grimpant (LDB 85 l.160-162) : vitesse de Mouvement MAXIMALE (coût normal) sur les surfaces
 *  d'escalade, au lieu de la ½ vitesse du Talent Grimpeur (LDB 15 l.55, joueur). */
export function hasClimbFullSpeed(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitCapability(porteur, 'climbFullSpeed', cat);
}

/** Rampant (MSRC 52 l.41) : « Elle ne peut pas réaliser d'Action de Course. » Capacité NON exprimable
 *  en GameOp → drapeau `capabilities.noRun`, interrogé par `runMultiplier` et `refusSansCourse` (noyau). */
export function hasNoRun(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitsAgissants(porteur).some((t) => !!entreeDe('traits', t.id, cat)?.capabilities?.noRun);
}

/** Multiplicateur de toute distance de Course dû à Foulée (`hasStride`) : ×1,5. LDB 85 l.146 ; CRB 115 l.284 */
export function multiplicateurDeFoulee(porteur: PorteurDeTraits | undefined, cat: Catalogue): number {
  return hasStride(porteur, cat) ? 1.5 : 1;
}

/** Multiplicateur de Mouvement de COURSE/CHARGE dû aux traits : Rampant ×0 (aucune Course — le budget de
 *  Course tombe à 0, la Marche reste intacte), Bond ×2 (prioritaire), Foulée (`multiplicateurDeFoulee`).
 *  LDB 85 l.63 ; CRB 115 l.37 */
export function runMultiplier(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  if (hasNoRun(porteur, cat)) return 0;
  if (hasLeap(porteur, cat)) return 2;
  return multiplicateurDeFoulee(porteur, cat);
}

/** Voit dans l'obscurité comme en plein jour (Infravision) : toute case est en pleine lumière pour lui. LDB 85 l.191 ;
 *  CRB 115 l.80-82 */
export function traitSeesInDark(porteur: PorteurDeTraits | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return traitsAgissants(porteur).some((t) => !!entreeDe('traits', t.id, cat)?.capabilities?.seesInDark);
}

/** Le couvert que les Traits du porteur emportent contre un tir, `deFace` ou d'ailleurs. Lustria 52 l.167 */
export const couvertPorte = (traits: TraitsDesignes | undefined, deFace: boolean, cat: Catalogue = catalogueDuProcessus()): CoverClass =>
  (traits ?? []).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.couvertPorte ?? [])
    .reduce<CoverClass>((c, p) => couvertLePlusProtecteur(c, couvertDepuisDifficulte(deFace ? p.devant : p.ailleurs)), 'none');
