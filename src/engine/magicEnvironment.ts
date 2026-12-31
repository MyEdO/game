/**
 * Magie ENVIRONNEMENTALE (`VDM 84`, folios 189-207 ; EER 040 l.15 ; EER 084 l.7-423) — POINT DE LECTURE UNIQUE des modificateurs de
 * Test apportés par l'état magique du LIEU : palier de Saturation environnementale et phénomènes
 * arcaniques présents (ligne de force, pierre gardienne, nexus, appui arcanique, Tempête, Corruption).
 *
 * Tout est en DONNÉE (`arcane-phenomena.json`) : aucun phénomène n'est nommé ici, et l'ajout d'un
 * phénomène ne coûte pas une ligne de moteur. Un palier ou un phénomène que sa donnée soumet à une règle
 * optionnelle (`gatedByRule`) ne joue que sous elle (`ouvertParSaRegle`).
 *
 * Consommateurs : `castTestDRModsInconditionnels`, `environmentWidensCrit`, `environmentNIMods`, `favoriDuFlux` (`engine/magic.ts`).
 * Le CONTEXTE (`MagicEnvironment`) est fourni par l'appelant, comme `WindContext` : le moteur pur ne
 * connaît ni la scène ni le calendrier.
 */
import type { z } from 'zod';
import type { Combatant, Difficulty, LigneDeDR } from './types';
import type { etatMagiqueSchema } from '../data/schemas/grammaire/etatMagique';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, ouvertParSaRegle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estMagieDuChaos } from './combatFeatures/dispatch';
import { isPrayerFamily } from './combatFeatures/types';
import { auDomaineDuLancement } from './grimoire';
import { conditionLockCtx } from './actorView';
import { evalCondition } from './flowCore';
import { findSaturationLevelById, findArcanePhenomenonById, findArcaneTableById } from '../data/schemas/catalogue/arcanePhenomena';
import type { CastingNumberMod } from './castingNumber';
import type { PorteurDeChiffres } from './contrecoup';
import type {
  ArcanePhenomenon,
  ArcaneTableRow,
  PhenomenonScope,
  PhenomenonTest,
  PhenomenonTestMod,
  SaturationLevel,
} from '../data/schemas/catalogue/arcanePhenomena';
import { findTableEntry } from './tables';
import { daysPerYear, enPleineLune, MINUTES_PER_DAY } from './clock';
import { t } from '../i18n';

export type { PhenomenonTest };

/** Forme MINIMALE d'un sort pour la résolution : son id et son Domaine (`auDomaineDuLancement`), ses Vents quand il en réunit plusieurs, sa famille, et
 *  les Vents dont le Test est celui de la Focalisation. */
type SpellDomainRef = { id?: string; domain?: { id: string }; ventsDeMagie?: readonly string[]; famille?: string; focalisation?: readonly string[] };

/** État magique du LIEU courant, tel que la scène l'écrit et que l'appelant le fournit. Vide = aucun phénomène connu. */
export type MagicEnvironment = z.input<typeof etatMagiqueSchema> & {
  /** Les phénomènes qu'une op `phenomene` a posés, qui jouent sans la règle optionnelle de leur entrée. HEPG 42 l.51-53 */
  poses?: readonly ArcaneOccurrence[];
  /** Ceux dont le bonus d'Incantation et de Focalisation est neutralisé. HEPG 42 l.81 */
  neutralises?: readonly string[];
  /** Le dé du Flux magique du Round, à la table de la Tempête du lieu. VDM 85 l.84 */
  flux?: number;
  /** Nul ne choisit le Flux depuis un appui arcanique. HEPG 42 l.71 */
  fluxSansMaitre?: true;
};

/** Les paliers de Saturation où une région monte et descend, du plus bas au plus haut. VDM 85 l.3-12 */
const paliersSansCorruption = (cat: Catalogue): SaturationLevel[] => [...cat['arcane-phenomena.json'].saturationLevels].filter((p) => !p.corruption).sort((a, b) => a.ordre - b.ordre);

/** Le palier corrompu, sa règle ouverte ; `undefined` sinon. VDM 85 l.29 */
export function palierCorrompu(cat: Catalogue): (SaturationLevel & Required<Pick<SaturationLevel, 'corruption'>>) | undefined {
  const palier = cat['arcane-phenomena.json']?.saturationLevels.find((p) => p.corruption && ouvertParSaRegle(p, cat));
  return palier?.corruption && { ...palier, corruption: palier.corruption };
}

/** Le palier d'où une région se corrompt : le plus haut des autres. VDM 85 l.29 */
export const peutSeCorrompre = (palier: string, cat: Catalogue): boolean => paliersSansCorruption(cat).pop()?.id === palier;

/** L'état magique `env` à la minute `minute` : chacun de ses phénomènes ouvert, ou ce qu'il est devenu (`devient`), son occurrence gardée sans son
 *  DR ; et, à un palier corrompu, le phénomène de sa corruption, `nature` ou celle du palier, si le lieu n'en déclare aucun. VDM 85 l.31, l.35, l.52 ; VDM 87 l.57, l.75 */
export function magieALaMinute(env: MagicEnvironment, minute: number, cat: Catalogue, nature?: string): MagicEnvironment {
  const phenomena = env.phenomena?.map((occ) => {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    const devient = phenomene?.devient && ouvertParSaRegle(phenomene, cat) ? phenomene.devient : undefined;
    const devenu = devient && (minute >= devient.ans * daysPerYear(cat) * MINUTES_PER_DAY || enPleineLune(devient.astre.id, minute, cat));
    const { dr: _dr, ...ailleurs } = occ;
    return devenu ? { ...ailleurs, id: devient.id } : occ;
  });
  const palier = palierCorrompu(cat);
  const corrompt = palier && env.saturationLevelId === palier.id && !phenomena?.some((o) => findArcanePhenomenonById(o.id, cat)?.kind === 'corruption');
  if (!phenomena && !corrompt) return env;
  return { ...env, phenomena: [...(phenomena ?? []), ...(corrompt ? [{ id: (nature ?? palier.corruption.nature.id) as ArcaneOccurrence['id'] }] : [])] };
}

/** Le palier de Saturation d'une région à la minute `minute`, déclarée `depart` à la minute 0 : un niveau de plus par an, puis l'effet de chacun
 *  de ses `phenomenes` ouverts que nul autre ne retient (`saufAvec`), entre le plus bas palier et le plus haut qui ne corrompt pas ; un
 *  palier corrompu demeure. VDM 85 l.3-12, l.37, l.101 ; VDM 86 l.22 ; VDM 87 l.9 */
export function saturationDeLaRegion(depart: string, phenomenes: ReadonlySet<string>, minute: number, cat: Catalogue): string {
  const paliers = paliersSansCorruption(cat);
  const rang = paliers.findIndex((p) => p.id === depart);
  if (rang < 0) return depart;
  const effets = [...phenomenes].flatMap((id) => {
    const phenomene = findArcanePhenomenonById(id, cat);
    return phenomene?.saturation && ouvertParSaRegle(phenomene, cat) && !phenomene.saturation.saufAvec?.some((x) => phenomenes.has(x)) ? [phenomene.saturation] : [];
  });
  const mois = collectionDuCatalogue('calendarMonths', cat).length;
  const parAn = effets.reduce((n, e) => n + (e.levelsPerYear ?? 0) + (e.levelsPerMonth ?? 0) * mois, 1);
  const ecart = Math.trunc(parAn * minute / (daysPerYear(cat) * MINUTES_PER_DAY)) + effets.reduce((n, e) => n + (e.niveaux ?? 0), 0);
  return paliers[Math.min(Math.max(rang + ecart, 0), paliers.length - 1)].id;
}

/** Une OCCURRENCE de phénomène dans le lieu courant : l'id du phénomène au registre + les paramètres
 *  que le RAW laisse au site (Vents réfractés, DR choisi dans la fourchette imprimée). */
type ArcaneOccurrence = NonNullable<z.input<typeof etatMagiqueSchema>['phenomena']>[number];

/** Les phénomènes présents que leur règle ouvre, ou qu'une op a posés, chacun avec son occurrence. */
function phenomenesOuverts(env: MagicEnvironment, cat: Catalogue): { phenomene: ArcanePhenomenon; occ: ArcaneOccurrence }[] {
  const presents = [...(env.phenomena ?? []).map((occ) => ({ occ, pose: false })), ...(env.poses ?? []).map((occ) => ({ occ, pose: true }))];
  return presents.flatMap(({ occ, pose }) => {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    return phenomene && (pose || ouvertParSaRegle(phenomene, cat)) ? [{ phenomene, occ }] : [];
  });
}

/** Le Vent dont le lieu exige le Sort `spell` et qui n'est pas le sien (`seulsSesVents`), sinon `null` ; une Prière n'en
 *  dépend pas. TOS 27 l.44 */
export function ventExige(spell: SpellDomainRef, env: MagicEnvironment, caster: Combatant, cat: Catalogue): string | null {
  if (isPrayerFamily(spell.famille)) return null;
  const domaine = auDomaineDuLancement(caster, spell, cat).domain?.id;
  return phenomenesOuverts(env, cat).flatMap(({ phenomene, occ }) =>
    phenomene.seulsSesVents && occ.ventsDeMagie?.length && !occ.ventsDeMagie.some((v) => v === domaine) ? [occ.ventsDeMagie[0]] : [])[0] ?? null;
}

/** Le Sort `spell` au Domaine dont le prisme du lieu lui donne les conditions, le sien sans prisme. VDM 21 l.154-166 */
export function sousLePrisme<S extends SpellDomainRef>(spell: S, { refraction: r }: MagicEnvironment): S {
  if (!r) return spell;
  const recu = (id: string): string => (id === r.vers.id ? r.de.id : r.echange && id === r.de.id ? r.vers.id : id);
  return { ...spell, ...(spell.domain && { domain: { id: recu(spell.domain.id) } }), ...(spell.ventsDeMagie && { ventsDeMagie: spell.ventsDeMagie.map(recu) }) };
}

/** Les Vents dominants du lieu, son prisme compris. VDM 21 l.154-166 */
export const ventsDominants = ({ dominantWinds, refraction: r }: MagicEnvironment): readonly string[] | undefined =>
  dominantWinds?.flatMap((v) => (r && v === r.de.id ? (r.echange ? [r.vers.id] : [v, r.vers.id]) : r?.echange && v === r.vers.id ? [r.de.id] : [v]));

/** Le modificateur porte-t-il sur CE Sort ? Plusieurs clés de `scope` = OU (le RAW énumère
 *  « la Sorcellerie, la Magie noire ou le Chaos »). `scope` absent = tous les Domaines. */
function scopeMatches(
  scope: PhenomenonScope | undefined,
  spell: SpellDomainRef,
  env: MagicEnvironment,
  caster: Combatant | undefined,
  cat: Catalogue,
): boolean {
  if (!scope) return true;
  const domain = spell.domain?.id ?? null;
  const dominant = env.dominantWinds ?? [];
  if (scope.domains && domain != null && scope.domains.some((d) => d === domain)) return true;
  if (scope.domainsExcept && domain != null && !scope.domainsExcept.some((d) => d === domain)) return true;
  if (scope.focalisation?.some((d) => spell.focalisation?.includes(d))) return true;
  if (scope.chaosMagic && estMagieDuChaos(spell, caster, cat)) return true;
  if (scope.dominantWinds && domain != null && dominant.includes(domain)) return true;
  if (scope.nonDominantWinds && domain != null && !dominant.includes(domain)) return true;
  return false;
}

/** Les Vents déclarés par le site RESTREIGNENT le modificateur qui porte `windRestricted`
 *  (`VDM 86 l.46) : il vaut seulement pour ces Domaines. Un modificateur sans ce drapeau est
 *  insensible aux Vents du site — une portée fermée ne s'ouvre JAMAIS par cette voie. */
function windRestrictionHolds(
  mod: PhenomenonTestMod,
  spell: SpellDomainRef,
  winds: readonly string[] | undefined,
): boolean {
  if (!mod.windRestricted || !winds || winds.length === 0) return true;
  return spell.domain != null && winds.includes(spell.domain.id);
}

/** DR retenu pour un modificateur : la valeur choisie par le site si elle tient dans la fourchette
 *  imprimée, sinon la borne BASSE (`dr`) — jamais la plus favorable au lanceur. */
export function modDR(mod: PhenomenonTestMod, chosen?: number): number {
  if (chosen == null) return mod.dr;
  const hi = mod.drMax ?? mod.dr;
  const lo = Math.min(mod.dr, hi);
  return Math.min(Math.max(chosen, lo), Math.max(mod.dr, hi));
}

/** Les porteurs de modificateurs de Test du lieu que leur règle ouvre, chacun sous le nom de sa ligne : le palier de
 *  Saturation, puis chaque phénomène. */
function modsOf(env: MagicEnvironment, cat: Catalogue): { porteur: SaturationLevel | ArcanePhenomenon; label: string; occ?: ArcaneOccurrence }[] {
  const out: ReturnType<typeof modsOf> = [];
  const palier = findSaturationLevelById(env.saturationLevelId, cat);
  if (palier && ouvertParSaRegle(palier, cat)) out.push({ porteur: palier, label: t('incantation.dr.saturation', { palier: palier.label }) });
  for (const { phenomene, occ } of phenomenesOuverts(env, cat)) out.push({ porteur: phenomene, label: phenomene.label, occ });
  return out;
}

/** Ce que chaque phénomène ouvert du lieu ajoute d'office aux Tests de magie de sa portée : le DR le plus fort de ses modificateurs, et les Vents
 *  dont il aide la Focalisation. EDOC 098 l.46 */
export function aidesDuLieu(env: MagicEnvironment, cat: Catalogue): { vents: readonly string[]; dr: number }[] {
  return phenomenesOuverts(env, cat).flatMap(({ phenomene, occ }) => (phenomene.testMods ?? [])
    .filter((m) => m.surReussite !== true && m.scope?.focalisation?.length && modDR(m, occ.dr) > 0)
    .map((m) => ({ vents: m.scope!.focalisation!, dr: modDR(m, occ.dr) })));
}

/** `caster` a-t-il l'accès que demande `porteur` (`acces`) ? Oui quand il n'en demande aucun. HEPG 44 l.195 */
const ouvertAu = (porteur: SaturationLevel | ArcanePhenomenon, caster: Combatant | undefined, cat: Catalogue): boolean =>
  !('acces' in porteur) || !porteur.acces || (caster !== undefined && evalCondition(porteur.acces, conditionLockCtx(caster, cat), cat));

/**
 * Lignes de DR que l'état magique du lieu apporte au Test `test` de `spell`, au Domaine où `caster` le lance : une par
 * palier ou phénomène dont la portée tient. `part` : ce qui vaut toujours, ou ce qui ne compte que sur un Test réussi
 * (`surReussite`). Aucune pour une Prière, dont le Test n'est ni de Langue (Magick) ni de Focalisation.
 * VDM 85 l.16 ; EER 040 l.15 ; EER 084 l.7 ; LDB 40 l.13
 */
export function lignesDuLieu(
  spell: SpellDomainRef,
  test: PhenomenonTest,
  part: 'toujours' | 'reussite',
  env: MagicEnvironment,
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  if (isPrayerFamily(spell.famille)) return [];
  const lance = caster ? auDomaineDuLancement(caster, spell, cat) : spell;
  return modsOf(env, cat).filter(({ porteur }) => ouvertAu(porteur, caster, cat)).flatMap(({ porteur, label, occ }) => {
    const mods = (porteur.testMods ?? []).filter((mod) =>
      mod.tests.includes(test)
      && (mod.surReussite === true) === (part === 'reussite')
      && !(occ && env.neutralises?.includes(occ.id) && modDR(mod, occ.dr) > 0 && test !== 'dissipation')
      && scopeMatches(mod.scope, lance, env, caster, cat)
      && windRestrictionHolds(mod, lance, occ?.ventsDeMagie));
    if (!mods.length) return [];
    const dr = mods.reduce((somme, mod) => somme + modDR(mod, occ?.dr), 0);
    return [{ label, dr, famille: 'circonstance' as const, ref: { category: 'arcanePhenomena', id: porteur.id } }];
  });
}

/**
 * Modificateurs de NIVEAU D'INCANTATION apportés par le LIEU (`VDM 89 l.29`, VDM 91 l.56, VDM 93 l.27) : les `niMods` des
 * phénomènes présents que leur règle ouvre. Le calcul lui-même vit dans `effectiveCastingNumber`.
 */
export function environmentNIMods(env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): CastingNumberMod[] {
  return phenomenesOuverts(env, cat).flatMap(({ phenomene }) => phenomene.niMods ?? []);
}

/** Les chiffres du dé que portent les phénomènes du lieu que leur règle ouvre. EDOC 101 l.13 */
export function chiffresDuLieu(env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): PorteurDeChiffres[] {
  return phenomenesOuverts(env, cat).flatMap(({ phenomene }) => phenomene.chiffres ? [{ chiffres: phenomene.chiffres, source: { kind: 'phenomene', id: phenomene.id } }] : []);
}

/** L'Incantation Critique est-elle ÉLARGIE aux réussites finissant par 0 (Jonction saturée,
 *  `VDM 87` folio 198) par l'un des phénomènes présents que sa règle ouvre ? */
export function environmentWidensCrit(env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): boolean {
  return phenomenesOuverts(env, cat).some(({ phenomene }) => phenomene.critOnTens === true);
}

/** Le lieu est-il une Influence malfaisante, par l'un de ses phénomènes ouverts ? VDM 87 l.18, l.63, l.75 */
export const influenceDuLieu = (env: MagicEnvironment, cat: Catalogue): boolean => phenomenesOuverts(env, cat).some(({ phenomene }) => phenomene.influenceMalveillante === true);

/** Les phénomènes ouverts du lieu qui annulent un Trait, et ce Trait. VDM 87 l.75 */
export const traitsAnnulesParLeLieu = (env: MagicEnvironment, cat: Catalogue): { phenomene: ArcanePhenomenon; trait: NonNullable<ArcanePhenomenon['cancelsTraitId']> }[] =>
  phenomenesOuverts(env, cat).flatMap(({ phenomene }) => (phenomene.cancelsTraitId ? [{ phenomene, trait: phenomene.cancelsTraitId }] : []));

/** La table du Flux magique de la Tempête qui souffle au lieu, et la Difficulté du Test par lequel qui y tient un appui arcanique le
 *  choisit ; `null` sans Tempête. VDM 85 l.84 ; HEPG 42 l.71 */
export function fluxDuLieu(env: MagicEnvironment, cat: Catalogue): { tableId: string; controle?: Difficulty } | null {
  const ouverts = phenomenesOuverts(env, cat).map(({ phenomene }) => phenomene);
  const tempete = ouverts.find((p) => p.fluxTableId);
  if (!tempete?.fluxTableId) return null;
  const tenu = !env.fluxSansMaitre && ouverts.some((p) => p.kind === 'appui-arcanique');
  return { tableId: tempete.fluxTableId.id, ...(tenu && tempete.controlFlux ? { controle: tempete.controlFlux.difficulty } : {}) };
}

/** Le Flux magique du Round favorise-t-il `spell`, au Domaine où `caster` le lance ? Jamais une Prière. VDM 85 l.84 */
export function favoriDuFlux(spell: SpellDomainRef, env: MagicEnvironment, caster: Combatant, cat: Catalogue): boolean {
  const lieu = env.flux === undefined || isPrayerFamily(spell.famille) ? null : fluxDuLieu(env, cat);
  if (!lieu) return false;
  const { domains, chaosMagic } = rollArcaneTable(lieu.tableId, env.flux!, cat);
  return scopeMatches({ domains, chaosMagic }, auDomaineDuLancement(caster, spell, cat), env, caster, cat);
}

/** Tirage sur une table du chapitre (`findTableEntry` — jamais un lookup recodé). */
export function rollArcaneTable(tableId: string, roll: number, cat: Catalogue = catalogueDuProcessus()): ArcaneTableRow {
  return findTableEntry(findArcaneTableById(tableId, cat).entries, roll);
}
