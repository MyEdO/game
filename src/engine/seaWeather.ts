/** MDG 13 l.162-306 ; MDG 12 l.246-264 ; MSRC 12 l.137 */
import type { z } from 'zod';
import type { SeaWeatherData } from '../data';
import { garanti } from '../lib/garanti';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { directionDeLaRoseSchema, windAspectSchema } from '../data/schemas/defs/sea-weather';
import type { MeteoImposee } from '../data/schemas/grammaire/valeurs';
import { deDeLaTableTiree, findTableEntry } from './tables';
import { basculesDeForce } from './forceDuVent';
import { memoParIdentite } from '../lib/memoParIdentite';
import { d10, rollDice, type RNG } from './dice';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { Season } from './travelStages';
import { RULE_REF } from './ruleRefs';
import type { ModLine } from './combat';
import type { LigneDeDR } from './types';
import { navigationMaritime } from './seaNavigation';
import { t } from '../i18n';

/** Direction du vent (rose des vents, l.250) — `dominant` = vents d'ouest sur la Mer des Griffes (l.253). */
export type WindDirection = Exclude<z.output<typeof directionDeLaRoseSchema>, 'dominant'>;
/** Vent relatif au cap (l.262-270). */
export type WindAspect = z.output<typeof windAspectSchema>;

/** La météo d'un jour : l'id de l'entrée de chaque axe (`precipitations`, `temperatures`, `visibilites`, `vents`). */
export interface SeaWeather {
  precipitations: string;
  temperature: string;
  visibilite: string;
  vent: string;
}

type WeatherRow = SeaWeatherData['table']['entries'][number];
type PrecipitationDef = SeaWeatherData['precipitations'][number];
type TemperatureDef = SeaWeatherData['temperatures'][number];
type VisibilityDef = SeaWeatherData['visibilites'][number];
/** Cellule du tableau EFFET DU VENT : % voiles / % autres, ou Encalminé / Affaler / Virement de bord. */
export type WindEffectCell = SeaWeatherData['vents'][number]['effet'][WindAspect];

const meteoDeMer = (cat: Catalogue, id = 'sea-weather.json') => garanti(cat['sea-weather.json'], id, 'document sea-weather.json');

/** MDG 13 l.272 */
export const windForces = memoParIdentite((cat: Catalogue): string[] => meteoDeMer(cat).vents.map((v) => v.id));

/** Lookup STRICT d'une fiche de `sea-weather.json` — FAIL-FAST NOMINATIF (patron
 *  `data/schemas/rangees.ts::rangeesDe`, frère terrestre `travelStages.ts::weatherCondition`) : un `!`
 *  rendait `undefined` puis plantait plus loin, sans dire QUEL id manquait ni dans quel volet. */
function ficheMer<T extends { id: string }>(volet: string, liste: readonly T[], id: string): T {
  const trouve = liste.find((e) => e.id === id);
  if (!trouve) throw new Error(`sea-weather.json : « ${id} » absent de ${volet} (ids : ${liste.map((e) => e.id).join(', ')}).`);
  return trouve;
}

/** MDG 13 l.187-200 */
export const precipitationDef = (id: string, cat: Catalogue = catalogueDuProcessus()): PrecipitationDef =>
  ficheMer('precipitations', meteoDeMer(cat, id).precipitations, id);
/** MDG 13 l.203-225 */
export const temperatureDef = (id: string, cat: Catalogue): TemperatureDef => ficheMer('temperatures', meteoDeMer(cat, id).temperatures, id);
/** MDG 13 l.234-243 */
export const visibilityDef = (id: string, cat: Catalogue = catalogueDuProcessus()): VisibilityDef =>
  ficheMer('visibilites', meteoDeMer(cat, id).visibilites, id);
/** MDG 13 l.288-294 */
export const affalerDe = (cat: Catalogue) => meteoDeMer(cat).affaler;

/** Les axes qu'une météo imposée fixe, en ids (`SeaWeather`). PUR. */
export function axesImposes(m: MeteoImposee): Partial<SeaWeather> {
  return {
    ...(m.precipitations && { precipitations: m.precipitations.id }),
    ...(m.temperature && { temperature: m.temperature.id }),
    ...(m.visibilite && { visibilite: m.visibilite.id }),
    ...(m.vent && { vent: m.vent.id }),
  };
}

/** MDG 13 l.162-170 */
export function seaWeatherLabel(w: Partial<SeaWeather>, cat: Catalogue): string {
  const id = w.precipitations || w.temperature || w.visibilite || w.vent;
  if (!id) return '';
  const donnees = meteoDeMer(cat, id);
  return [
    w.precipitations && ficheMer('precipitations', donnees.precipitations, w.precipitations).label,
    w.temperature && ficheMer('temperatures', donnees.temperatures, w.temperature).label,
    w.visibilite && ficheMer('visibilites', donnees.visibilites, w.visibilite).label,
    w.vent && ficheMer('vents', donnees.vents, w.vent).label,
  ].filter(Boolean).join(' · ');
}

/** MDG 13 l.162-170 */
export function rollSeaWeather(season: Season, rng: RNG, warmSea = false, cat: Catalogue): SeaWeather {
  const { seasonMod, warmSeaMod, table } = meteoDeMer(cat);
  const mod = seasonMod.saisons[season];
  const aspect = (warm: boolean): WeatherRow => {
    let r = rollDice(deDeLaTableTiree(table), rng) + mod;
    if (warm) r = Math.max(1, r + warmSeaMod);
    return findTableEntry(table.entries, r);
  };
  return {
    precipitations: aspect(false).precipitations.id,
    temperature: aspect(warmSea).temperature.id,
    visibilite: aspect(warmSea).visibilite.id,
    vent: aspect(false).vent.id,
  };
}

/** MDG 13 l.253-255 */
export const VENT_DOMINANT: WindDirection = 'ouest';
const OPPOSEE: Record<WindDirection, WindDirection> = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
/** La direction opposée à `dir`. PUR. */
export const directionOpposee = (dir: WindDirection): WindDirection => OPPOSEE[dir];

/** MDG 13 l.250-260 */
export function rollWindDirection(rng: RNG, dominantDirection: WindDirection = VENT_DOMINANT, cat: Catalogue): WindDirection {
  const { roseDesVents } = meteoDeMer(cat);
  const dir = findTableEntry(roseDesVents.entries, rollDice(deDeLaTableTiree(roseDesVents), rng)).direction;
  return dir === 'dominant' ? dominantDirection : dir;
}

/** Vent relatif pour un navire faisant route vers `heading` (l.262-270) : un vent du nord souffle
 *  DEPUIS le nord → cap au nord = vent de face ; cap au sud = vent arrière ; est/ouest = latéral. PUR. */
export function windAspect(heading: WindDirection, windFrom: WindDirection): WindAspect {
  if (heading === windFrom) return 'face';
  return directionOpposee(heading) === windFrom ? 'arriere' : 'lateral';
}

/** MDG 13 l.272 */
export function tickWindForce(current: string, rng: RNG, cat: Catalogue): string {
  return basculesDeForce(windForces(cat), current, meteoDeMer(cat).windTickThreshold, 1, () => d10(rng));
}

/** MDG 13 l.272 */
export function tickWindForceDay(current: string, rng: RNG, cat: Catalogue): string {
  const { windTickThreshold, windTicksPerDay } = meteoDeMer(cat);
  return basculesDeForce(windForces(cat), current, windTickThreshold, windTicksPerDay, () => d10(rng));
}

/** Gréement du navire modulant l'EFFET DU VENT : `clinfoc` = tableau ALTERNATIF de l'Amélioration Clinfoc
 *  (MDG 12 l.256-264) ; `greement` = Gréement de course (MSRC 12 l.137), DELTA sur le tableau STANDARD. */
export type SailRigging = 'none' | 'clinfoc' | 'greement';

/** MDG 13 l.274-286 ; MDG 12 l.246-264 ; MSRC 12 l.137 */
export function windEffect(force: string, aspect: WindAspect, rigging: SailRigging = 'none', cat: Catalogue): WindEffectCell {
  const donnees = meteoDeMer(cat, force);
  const vent = ficheMer('vents', donnees.vents, force);
  const std = vent.effet[aspect];
  if (rigging === 'greement') {
    if (std.encalmine || std.affaler || std.pctSail == null) return std;
    return { ...std, pctSail: std.pctSail + donnees.effetDuVentGreementDelta[aspect] };
  }
  if (rigging !== 'clinfoc') return std;
  const c = vent.effetClinfoc[aspect];
  return { ...c, ...(c.pctOther == null && std.pctOther != null && !c.affaler && !c.encalmine ? { pctOther: std.pctOther } : {}) };
}

/** M effectif d'un navire sous le vent (l.274 : « ajoutés au M du bateau … avant d'appliquer tout autre
 *  modificateur ») : `null` = les voiles n'avancent pas (Encalminé, ou Affaler les voiles). Un vaisseau à
 *  propulsion NON-voile applique la colonne « autres » (jamais Encalminé/Affaler). Arrondi au plus proche,
 *  plancher 0. PUR. */
export function windAdjustedM(baseM: number, cell: WindEffectCell, sailPowered: boolean): number | null {
  if (sailPowered && (cell.encalmine || cell.affaler)) return null;
  const pct = sailPowered ? cell.pctSail ?? 0 : cell.pctOther ?? 0;
  return Math.max(0, Math.round(baseM * (1 + pct / 100)));
}

/** Malus PLAT d'une Visibilité réduite sur un Test basé sur la vue (Projectiles / Orientation /
 *  Perception, l.231-243), la cible étant à `distanceM` mètres : −1/−2/−3 DR au-delà de 20/10/5 m. PUR. */
export function visibilityDRPenalty(vis: string, distanceM: number, cat: Catalogue = catalogueDuProcessus()): number {
  const def = visibilityDef(vis, cat);
  return def.drPenalty != null && def.beyondM != null && distanceM > def.beyondM ? def.drPenalty : 0;
}

/** MDG 13 l.234-243. */
export function visibilityTestDRMods(visibility: string | undefined, distanceM: number, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!visibility) return [];
  const dr = visibilityDRPenalty(visibility, distanceM, cat);
  return dr ? [{ label: visibilityDef(visibility, cat).label, dr, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }] : [];
}

/** CANAL UNIQUE des Précipitations sur le Test d'un Personnage sur le pont (MDG 13 l.185) : la ligne
 *  « Météo : … » d'un Test de Compétence `skill` (Spécialisation comprise) ou de Caractéristique
 *  (`skill` absente), sous la Précipitation `precip` — vide hors mer ou sans malus. Même forme que
 *  `weatherTestMods` (`weatherTestMod.ts`). PUR. */
export function precipitationTestMods(
  precip: string | undefined, skill: RefDesignee | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): ModLine[] {
  if (!precip) return [];
  const def = precipitationDef(precip, cat);
  const value = def.skillMods?.find((m) => m.skills.some((r) => refCouvre(r, skill ?? {})))?.mod ?? def.otherMod ?? 0;
  return value
    ? [{ label: t('tp.modWeather', { weather: def.label }), value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]
    : [];
}

/** MDG 13 l.203-225 ; MDG 14 l.242 */
export function dailyWaterLitres(temp: string, cat: Catalogue = catalogueDuProcessus()): number {
  return temperatureDef(temp, cat).litresParJour ?? regle('mer-eau-litres-mediane', cat);
}

/** MDG 13 l.107/203-225 */
export function seaExposureTestsPerDay(temp: string, cat: Catalogue): number {
  const def = temperatureDef(temp, cat);
  if (!def.exposure || !def.testEveryHours) return 0;
  const navigation = navigationMaritime(cat);
  return Math.max(1, Math.round(navigation.workPeriodHours.voile / def.testEveryHours));
}
