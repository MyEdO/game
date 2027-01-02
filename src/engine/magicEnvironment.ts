/**
 * Magie ENVIRONNEMENTALE (`VDM 84`, folios 189-207 ; EER 040 l.15 ; EER 084 l.7-423) — POINT DE LECTURE UNIQUE des modificateurs de
 * Test apportés par l'état magique du LIEU : palier de Saturation environnementale et phénomènes
 * arcaniques présents (ligne de force, pierre gardienne, nexus, appui arcanique, Tempête, Corruption).
 *
 * Tout est en DONNÉE (`arcane-phenomena.json`) : aucun phénomène n'est nommé ici, et l'ajout d'un
 * phénomène ne coûte pas une ligne de moteur. Un palier ou un phénomène que sa donnée soumet à une règle
 * optionnelle (`gatedByRule`) ne joue que sous elle (`ouvertParSaRegle`).
 *
 * Consommateurs : `castTestDRModsInconditionnels`, `environmentWidensCrit`, `environmentNIMods`, `favoriDuFlux` (`engine/magic.ts`, `engine/testDeMagie.ts`).
 * Le CONTEXTE (`MagicEnvironment`) est fourni par l'appelant : le moteur pur ne
 * connaît ni la scène ni le calendrier.
 */
import type { z } from 'zod';
import type { Combatant, Difficulty, LigneDeDR } from './types';
import type { DiceSpec } from './dice';
import type { etatMagiqueSchema } from '../data/schemas/grammaire/etatMagique';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, ouvertParSaRegle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { estMagieDuChaos } from './combatFeatures/dispatch';
import { isPrayerFamily } from './combatFeatures/types';
import { auDomaineDuLancement } from './grimoire';
import { conditionLockCtx } from './actorView';
import { evalCondition, type FaitsDuLieu } from './conditionsDuFlux';
import { findSaturationLevelById, findArcanePhenomenonById, findArcaneTableById } from '../data/schemas/catalogue/arcanePhenomena';
import type { ModLine } from './combat';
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
import { campaignStart, daysPerYear, enPleineLune, MINUTES_PER_DAY } from './clock';
import { findTableEntry } from './tables';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';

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
  /** Le dé tiré par chaque phénomène dont le DR en dépend (`desDuLieu`), par id. VDM 87 l.63, l.69 */
  des?: Readonly<Record<string, number>>;
  /** Nul ne choisit le Flux depuis un appui arcanique. HEPG 42 l.71 */
  fluxSansMaitre?: true;
  /** Les dés qu'un d100 a fait lancer au Test en cours (`LigneDeDR.auDe`). EDO 21 l.25 */
  desDuTest?: { roll: number; dr: number };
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
    const devenu = devient && (minute - (occ.des ?? campaignStart(cat)) >= devient.ans * daysPerYear(cat) * MINUTES_PER_DAY || enPleineLune(devient.astre.id, minute, cat));
    const { dr: _dr, ...ailleurs } = occ;
    return devenu ? { ...ailleurs, id: devient.id } : occ;
  });
  const palier = palierCorrompu(cat);
  const corrompt = palier && env.saturationLevelId === palier.id && !phenomena?.some((o) => findArcanePhenomenonById(o.id, cat)?.kind === 'corruption');
  if (!phenomena && !corrompt) return env;
  return { ...env, phenomena: [...(phenomena ?? []), ...(corrompt ? [{ id: (nature ?? palier.corruption.nature.id) as ArcaneOccurrence['id'] }] : [])] };
}

/** Une OCCURRENCE de phénomène dans le lieu courant : l'id du phénomène au registre + les paramètres
 *  que le RAW laisse au site (Vents réfractés, DR choisi dans la fourchette imprimée). */
type ArcaneOccurrence = NonNullable<z.input<typeof etatMagiqueSchema>['phenomena']>[number];

/** Le DR que `phenomene` tient du dé `de`. VDM 87 l.63 */
function drDuDe({ testMods }: ArcanePhenomenon, de: number | undefined): number | undefined {
  const drDie = testMods?.find((m) => m.drDie)?.drDie;
  return de === undefined || !drDie ? undefined : Math.ceil(de / drDie.divide);
}

/** Les phénomènes présents que leur règle ouvre, ou qu'une op a posés, chacun avec son occurrence, au DR de son dé (`des`) quand la
 *  scène n'en écrit pas. */
export function phenomenesOuverts(env: MagicEnvironment, cat: Catalogue): { phenomene: ArcanePhenomenon; occ: ArcaneOccurrence }[] {
  const presents = [...(env.phenomena ?? []).map((occ) => ({ occ, pose: false })), ...(env.poses ?? []).map((occ) => ({ occ, pose: true }))];
  return presents.flatMap(({ occ, pose }) => {
    const phenomene = findArcanePhenomenonById(occ.id, cat);
    return phenomene && (pose || occ.pose || ouvertParSaRegle(phenomene, cat)) ? [{ phenomene, occ: { ...occ, dr: occ.dr ?? drDuDe(phenomene, env.des?.[occ.id]) } }] : [];
  });
}

/** Les dés que les phénomènes du lieu attendent encore, un par phénomène dont la scène n'écrit pas le DR. VDM 87 l.63, l.69 */
export const desDuLieu = (env: MagicEnvironment, cat: Catalogue): { id: string; label: string; faces: number }[] =>
  phenomenesOuverts(env, cat).flatMap(({ phenomene, occ }) => {
    const drDie = occ.dr === undefined ? phenomene.testMods?.find((m) => m.drDie)?.drDie : undefined;
    return drDie ? [{ id: phenomene.id, label: phenomene.label, faces: drDie.faces }] : [];
  });

/** Les dés dont le lieu surincante le Sort `spell`, `undefined` sans Tempête et pour une Prière. VDM 85 l.103 */
export const surincantationDuLieu = (spell: SpellDomainRef, env: MagicEnvironment, cat: Catalogue): DiceSpec | undefined =>
  (isPrayerFamily(spell.famille) ? undefined : phenomenesOuverts(env, cat).find(({ phenomene }) => phenomene.overcastPerSpell)?.phenomene.overcastPerSpell?.dice);

/** Combien de fois viennent les créatures aux Traits `traits` qu'un Sort appelle, parmi les phénomènes ouverts `ids` (`phenomenesOuverts`). VDM 87 l.63, l.69 */
export const foisDeLInvocation = (ids: readonly string[], traits: readonly { id: string }[] | undefined, cat: Catalogue): number =>
  (ids.some((id) => {
    const double = findArcanePhenomenonById(id, cat)?.doubleLesInvocationsDe;
    return double && traits?.some((x) => x.id === double.id);
  }) ? 2 : 1);

/** `foisDeLInvocation` aux faits `lieu` du corps qui appelle : ses phénomènes posés en jeu, et ceux que leur règle ouvre. */
export function foisDeLInvocationAuLieu(lieu: FaitsDuLieu | undefined, traits: readonly { id: string }[] | undefined, cat: Catalogue): number {
  const poses = lieu?.phenomenes(undefined, true) ?? [];
  const ouvert = (id: string): boolean => poses.includes(id) || ouvertParSaRegle(garanti(findArcanePhenomenonById(id, cat), id, 'phénomène du lieu'), cat);
  return foisDeLInvocation((lieu?.phenomenes() ?? []).filter(ouvert), traits, cat);
}

/** Un phénomène du lieu est-il une Influence malveillante pour qui y incante ? VDM 87 l.18, l.63, l.75 ; LDB 46 l.92 */
export const influenceMalveillanteDuLieu = (env: MagicEnvironment, cat: Catalogue): boolean =>
  phenomenesOuverts(env, cat).some(({ phenomene }) => phenomene.influenceMalveillante);

/** Le phénomène `occ` est-il au lieu à la minute `minute` : né (`des`), et non fini (`jusquA`) ? VDM 87 l.20-26 */
export const phenomeneEnCours = ({ des = -Infinity, jusquA = Infinity }: Pick<ArcaneOccurrence, 'des' | 'jusquA'>, minute: number): boolean => des <= minute && minute < jusquA;

/** Le palier de Saturation du lieu ou de la région `env` à la minute `minute` : le déclaré, sans effet à défaut, après `hausse` niveaux par an et ceux
 *  qu'y ont donnés les phénomènes que leur règle ouvre et que nul autre ne retient (`saufAvec`), chacun une fois, de leur naissance (`des`, le début de la
 *  campagne à défaut) à leur fin, borné à chaque instant entre le premier palier sans effet (valeur maison) et le plus haut qui ne corrompt pas ; un palier
 *  corrompu demeure. PUR. VDM 85 l.3-12, l.37, l.101 ; VDM 86 l.22, l.37, l.64, l.82 ; VDM 87 l.9, l.55-69 */
export function palierDuLieu(env: Pick<MagicEnvironment, 'saturationLevelId' | 'phenomena'>, minute: number, cat: Catalogue, hausse = 0): string | undefined {
  const paliers = [...(cat['arcane-phenomena.json']?.saturationLevels ?? [])].sort((a, b) => a.ordre - b.ordre);
  const sansEffet = paliers.find((p) => !p.testMods?.length) ?? paliers[0], depart = findSaturationLevelById(env.saturationLevelId, cat) ?? sansEffet;
  if (!depart || depart.corruption) return env.saturationLevelId;
  const debut = campaignStart(cat), an = daysPerYear(cat) * MINUTES_PER_DAY, mois = collectionDuCatalogue('calendarMonths', cat).length;
  const lieu = (env.phenomena ?? []).flatMap(({ id, des, jusquA = Infinity }) => {
    const fiche = findArcanePhenomenonById(id, cat);
    return fiche && ouvertParSaRegle(fiche, cat) && (des ?? debut) <= minute ? [{ fiche, des: des ?? debut, jusquA, niveaux: des === undefined ? 0 : fiche.saturation?.niveaux ?? 0 }] : [];
  });
  const dernier = [...paliers].reverse().find((p) => !p.corruption) ?? depart;
  const [plancher, plafond] = [sansEffet, dernier].map((p) => (p.ordre - depart.ordre) * an);
  const ajouter = (avant: number, niveaux: number): number => Math.min(plafond, Math.max(Math.min(avant, plancher), avant + niveaux));
  const instants = [...new Set([debut, ...lieu.flatMap(({ des, jusquA }) => [des, Math.min(jusquA, minute)])])].filter((x) => x <= minute).sort((a, b) => a - b);
  const acquis = instants.reduce((avant, ici, i) => {
    const presents = [...new Set(lieu.filter((o) => phenomeneEnCours(o, ici)).map(({ fiche }) => fiche))];
    const taux = presents.filter((f) => !f.saturation?.saufAvec?.some((x) => presents.some((p) => p.id === x)))
      .reduce((n, { saturation: s }) => n + (s?.levelsPerYear ?? 0) + (s?.levelsPerMonth ?? 0) * mois, ici < debut ? 0 : hausse);
    const nes = new Map(lieu.filter((o) => o.des === ici && !lieu.some((x) => x.fiche === o.fiche && x.des < ici && ici < x.jusquA)).map((o) => [o.fiche, o.niveaux]));
    return ajouter(ajouter(avant, [...nes.values()].reduce((n, x) => n + x, 0) * an), taux * ((instants[i + 1] ?? minute) - ici));
  }, 0);
  const ordre = depart.ordre + Math.trunc(acquis / an);
  return ordre === depart.ordre ? env.saturationLevelId : paliers.find((p) => p.ordre === ordre)?.id;
}

/** Ce qu'une op `phenomene` `aDemeure` change au lieu : le phénomène qu'il gagne, ceux qu'il perd ; `voisin`, au lieu de la pierre gardienne voisine
 *  sur la ligne de force `ligne`. VDM 12 l.68 */
export interface ChangementDuLieu { pose?: ArcaneOccurrence; remove?: readonly string[]; voisin?: { ligne: { id: string }; sens: 'amont' | 'aval' } }

/** Les phénomènes `presents` d'un lieu une fois `remove` partis et `pose` venu à la minute `des`, à demeure. Déjà là, il garde sa naissance
 *  la plus proche et réunit ses Vents, tous dès qu'il n'en restreint aucun ; fini, il reste écrit s'il compte au palier (`palierDuLieu`), et reprend, reposé, le temps qu'il a duré ; à venir, il ne naît que si dure jusque-là l'un de ceux qu'il `remplace` ; où les propriétés de pierre ont un plafond
 *  (`stonePropertySlots`), la nouvelle chasse les plus anciennes (valeur maison). PUR. VDM 86 l.41-72, VDM 87 l.20-28, l.57 */
export function lieuChange(presents: readonly ArcaneOccurrence[], { pose, remove = [] }: ChangementDuLieu, maintenant: number, des: number, cat: Catalogue): ArcaneOccurrence[] {
  const fiche = (o: ArcaneOccurrence): ArcanePhenomenon | undefined => findArcanePhenomenonById(o.id, cat);
  const retenus = cat['arcane-phenomena.json']?.phenomena ?? [];
  const compte = (o: ArcaneOccurrence): boolean => {
    const f = fiche(o), s = f?.saturation;
    return !!f && (!!(s?.levelsPerYear || s?.levelsPerMonth || s?.niveaux) || retenus.some((p) => p.saturation?.saufAvec?.some((x) => x === f.id)));
  };
  const dure = (o: ArcaneOccurrence): boolean => (o.jusquA ?? Infinity) > maintenant;
  const sans = (liste: readonly ArcaneOccurrence[], ids: readonly string[]): ArcaneOccurrence[] =>
    liste.map((o) => (ids.includes(o.id) ? { ...o, jusquA: Math.min(o.jusquA ?? Infinity, des) } : o)).filter((o) => (o.jusquA ?? Infinity) > Math.max(maintenant, o.des ?? -Infinity) || (compte(o) && o.jusquA! > (o.des ?? -Infinity)));
  const naitront = (liste: ArcaneOccurrence[]): ArcaneOccurrence[] =>
    liste.filter((o) => !o.remplace || (o.des ?? 0) <= maintenant || liste.some((x) => o.remplace!.includes(x.id) && x.jusquA === o.des));
  const restent = naitront(sans(presents, remove));
  if (!pose) return restent;
  const plafond = (o: ArcaneOccurrence): number | undefined => fiche(o)?.stonePropertySlots?.max;
  const estUnePropriete = (o: ArcaneOccurrence): boolean => fiche(o)?.kind === 'pierre-gardienne' && plafond(o) === undefined;
  const autres = restent.filter((o) => o.id !== pose.id && dure(o) && estUnePropriete(o));
  const max = estUnePropriete(pose) ? Math.min(...restent.filter(dure).flatMap((o) => plafond(o) ?? [])) : Infinity;
  const chassees = autres.slice(0, Math.max(0, autres.length + 1 - max)).map((o) => o.id);
  const ancien = restent.find((o) => o.id === pose.id), deja = ancien && dure(ancien) ? ancien : undefined;
  const { jusquA: _fin, des: ne, remplace: causes = [], ventsDeMagie: vents, ...garde } = deja ?? pose;
  const vecu = ancien?.jusquA === undefined || deja || des > maintenant ? 0 : ancien.jusquA - (ancien.des ?? campaignStart(cat));
  const naissance = deja ? ne !== undefined && ne > maintenant ? Math.min(ne, des) : ne : des - Math.max(0, vecu);
  const reunis = vents && pose.ventsDeMagie && [...new Set([...vents, ...pose.ventsDeMagie])];
  const remplace = naissance === undefined || naissance <= maintenant ? [] : restent.filter((o) => [...causes, ...remove].includes(o.id) && o.jusquA === naissance).map((o) => o.id);
  return naitront([...sans(restent, chassees).filter((o) => o.id !== pose.id), {
    ...garde, ...(pose.dr === undefined ? {} : { dr: pose.dr }), pose: true, ...(reunis ? { ventsDeMagie: reunis } : {}), ...(naissance === undefined ? {} : { des: naissance }), ...(remplace.length ? { remplace } : {}),
  }]);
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
  const { dr = 0, drMax: hi = dr } = mod;
  return chosen == null ? dr : Math.min(Math.max(chosen, Math.min(dr, hi)), Math.max(dr, hi));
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

/** Un Test de magie tel que le lit le lieu : ce qu'il joue d'un Sort, rien pour le Test d'un récit, et s'il est de Langue
 *  (Magick). EDO 21 l.25 ; EER 040 l.15 ; DPG 34 l.219 */
export interface TestAuLieu { readonly joue?: Exclude<PhenomenonTest, 'langue-magick'>; readonly langueMagick: boolean }

/** Le modificateur `mod` vise-t-il le Test `test` ? EDO 21 l.25 ; EER 040 l.15 ; VDM 86 l.52 */
const viseLeTest = (mod: PhenomenonTestMod, test: TestAuLieu): boolean =>
  mod.tests.some((vise) => (vise === 'langue-magick' ? test.langueMagick : vise === test.joue));

/**
 * Lignes de DR que l'état magique du lieu apporte au Test `test` de `spell`, au Domaine où `caster` le lance : une par
 * palier ou phénomène dont la portée tient. `part` : ce qui vaut toujours, ou ce qui ne compte que sur un Test réussi
 * (`surReussite`). Aucune pour une Prière, dont le Test n'est ni de Langue (Magick) ni de Focalisation.
 * VDM 85 l.16 ; EER 040 l.15 ; EER 084 l.7 ; LDB 40 l.13
 */
export function lignesDuLieu(
  spell: SpellDomainRef,
  test: TestAuLieu,
  part: 'toujours' | 'reussite',
  env: MagicEnvironment,
  caster: Combatant | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeDR[] {
  return modsQuiTiennent(spell, test, env, caster, cat).flatMap(({ porteur, label, occ, tenus }) => {
    const mods = tenus.filter((mod) => mod.dr !== undefined && (mod.surReussite === true) === (part === 'reussite')
      && !(occ && env.neutralises?.includes(occ.id) && modDR(mod, occ.dr) > 0 && test.joue !== 'dissipation'));
    const ligne = { label, famille: 'circonstance' as const, ref: { category: 'arcanePhenomena', id: porteur.id } };
    const fixes = mods.filter((mod) => !mod.siLeDe);
    return [
      ...(fixes.length ? [{ ...ligne, dr: fixes.reduce((somme, mod) => somme + modDR(mod, occ?.dr), 0) }] : []),
      ...mods.flatMap(({ siLeDe, ...mod }) => (siLeDe ? [{ ...ligne, dr: modDR(mod, occ?.dr), auDe: { contient: siLeDe.contient, dr: { ...siLeDe.dr }, ...(env.desDuTest ? { tombe: env.desDuTest } : {}) } }] : [])),
    ];
  });
}

/** Ce que chaque phénomène du lieu ajoute, avant le dé, au jet du Test `test` de `spell` (`testMods.mod`). EERC 080 l.25 */
export function modsDuLieu(spell: SpellDomainRef, test: TestAuLieu, env: MagicEnvironment, caster: Combatant, cat: Catalogue): ModLine[] {
  return modsQuiTiennent(spell, test, env, caster, cat).flatMap(({ porteur, label, tenus }) => {
    const value = tenus.reduce((somme, { mod = 0 }) => somme + mod, 0);
    return value ? [{ label, value, famille: 'circonstance' as const, ref: { category: 'arcanePhenomena', id: porteur.id } }] : [];
  });
}

/** Les modificateurs de chaque palier ou phénomène du lieu dont la portée tient au Test `test` de `spell`, au Domaine où `caster` le lance ; aucun
 *  pour une Prière. LDB 40 l.13 */
function modsQuiTiennent(spell: SpellDomainRef, test: TestAuLieu, env: MagicEnvironment, caster: Combatant | undefined, cat: Catalogue): (ReturnType<typeof modsOf>[number] & { tenus: PhenomenonTestMod[] })[] {
  if (isPrayerFamily(spell.famille)) return [];
  const lance = caster ? auDomaineDuLancement(caster, spell, cat) : spell;
  return modsOf(env, cat).filter(({ porteur }) => ouvertAu(porteur, caster, cat)).map((x) => ({
    ...x, tenus: (x.porteur.testMods ?? []).filter((mod) => viseLeTest(mod, test) && scopeMatches(mod.scope, lance, env, caster, cat) && windRestrictionHolds(mod, lance, x.occ?.ventsDeMagie)),
  }));
}

/**
 * Modificateurs de NIVEAU D'INCANTATION apportés par le LIEU (`VDM 89 l.29`, VDM 91 l.56, VDM 93 l.27) : les `niMods` des
 * phénomènes présents que leur règle ouvre. Le calcul lui-même vit dans `effectiveCastingNumber`.
 */
export function environmentNIMods(env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): CastingNumberMod[] {
  return phenomenesOuverts(env, cat).flatMap(({ phenomene }) => phenomene.niMods ?? []);
}

/** Les chiffres du dé du Test `test` que portent les phénomènes du lieu que leur règle ouvre : les leurs, d'une Incantation ou
 *  d'une Focalisation, et ceux des modificateurs qui le visent (`siLeDe`). EDOC 101 l.13 ; EDO 21 l.25 */
export function chiffresDuLieu(env: MagicEnvironment, test: TestAuLieu, cat: Catalogue = catalogueDuProcessus()): PorteurDeChiffres[] {
  const lance = test.joue === 'incantation' || test.joue === 'focalisation';
  return phenomenesOuverts(env, cat).flatMap(({ phenomene }) => {
    const chiffres = [
      ...(lance ? phenomene.chiffres ?? [] : []),
      ...(phenomene.testMods ?? []).flatMap((mod) => (mod.siLeDe?.imparfaite && viseLeTest(mod, test) ? [{ resultat: { contient: mod.siLeDe.contient }, imparfaite: mod.siLeDe.imparfaite }] : [])),
    ];
    return chiffres.length ? [{ chiffres, source: { kind: 'phenomene' as const, id: phenomene.id } }] : [];
  });
}

/** L'Incantation Critique est-elle ÉLARGIE aux réussites finissant par 0 (Jonction saturée,
 *  `VDM 87` folio 198) par l'un des phénomènes présents que sa règle ouvre ? */
export function environmentWidensCrit(env: MagicEnvironment, cat: Catalogue = catalogueDuProcessus()): boolean {
  return phenomenesOuverts(env, cat).some(({ phenomene }) => phenomene.critOnTens === true);
}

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
