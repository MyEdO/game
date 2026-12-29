/** MDG 63 l.3-140, MDG 64 l.3 ; MDG 56 l.53-71 ; MSRC 39 l.133 */
import type { z } from 'zod';
import type { SeaWeatherData } from '../data';
import { garanti } from '../lib/garanti';
import { collectionDuCatalogue, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { directionDeLaRoseSchema, windAspectSchema } from '../data/schemas/defs/mer/sea-weather';
import type { MeteoImposee } from '../data/schemas/grammaire/valeurs/meteo';
import { memoParIdentite } from '../lib/memoParIdentite';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import { temperatureDef } from './travelStages';
import { RULE_REF } from './ruleRefs';
import type { ModLine } from './combat';
import type { LigneDeDR } from './types';
import { t } from '../i18n';

/** Direction du vent (rose des vents, MDG 63 l.89) — `dominant` = vents d'ouest sur la Mer des Griffes (MDG 63 l.92). */
export type WindDirection = Exclude<z.output<typeof directionDeLaRoseSchema>, 'dominant'>;
/** Vent relatif au cap (MDG 63 l.99-107). */
export type WindAspect = z.output<typeof windAspectSchema>;

/** La météo d'un jour : l'id de l'entrée de chaque axe (`precipitations`, `weather.json › temperatures`, `visibilites`, `vents`). */
export interface SeaWeather {
  precipitations: string;
  temperature: Id<'temperature'>;
  visibilite: string;
  vent: string;
}

type PrecipitationDef = SeaWeatherData['precipitations'][number];
type VisibilityDef = SeaWeatherData['visibilites'][number];
/** Cellule du tableau EFFET DU VENT : % voiles / % autres, ou Encalminé / Affaler / Virement de bord. */
export type WindEffectCell = SeaWeatherData['vents'][number]['effet'][WindAspect];

/** MDG 63 l.3-140, MDG 64 l.3 */
export const meteoDeMer = (cat: Catalogue, id = 'sea-weather.json') => garanti(cat['sea-weather.json'], id, 'document sea-weather.json');

/** MDG 63 l.108 */
export const windForces = memoParIdentite((cat: Catalogue): string[] => meteoDeMer(cat).vents.map((v) => v.id));

/** Lookup STRICT d'une fiche de `sea-weather.json` — FAIL-FAST NOMINATIF (patron
 *  `data/schemas/rangees.ts::rangeesDe`, frère terrestre `travelStages.ts::weatherCondition`) : un `!`
 *  rendait `undefined` puis plantait plus loin, sans dire QUEL id manquait ni dans quel volet. */
function ficheMer<T extends { id: string }>(volet: string, liste: readonly T[], id: string): T {
  const trouve = liste.find((e) => e.id === id);
  if (!trouve) throw new Error(`sea-weather.json : « ${id} » absent de ${volet} (ids : ${liste.map((e) => e.id).join(', ')}).`);
  return trouve;
}

/** MDG 63 l.28-41 */
export const precipitationDef = (id: string, cat: Catalogue = catalogueDuProcessus()): PrecipitationDef =>
  ficheMer('precipitations', meteoDeMer(cat, id).precipitations, id);
/** MDG 63 l.74-83 */
export const visibilityDef = (id: string, cat: Catalogue = catalogueDuProcessus()): VisibilityDef =>
  ficheMer('visibilites', meteoDeMer(cat, id).visibilites, id);
/** MDG 63 l.124-130 */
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

/** MDG 63 l.3-11 */
export function seaWeatherLabel(w: Partial<SeaWeather>, cat: Catalogue): string {
  const id = w.precipitations || w.temperature || w.visibilite || w.vent;
  if (!id) return '';
  const donnees = meteoDeMer(cat, id);
  return [
    w.precipitations && ficheMer('precipitations', donnees.precipitations, w.precipitations).label,
    w.temperature && temperatureDef(w.temperature, cat).label,
    w.visibilite && ficheMer('visibilites', donnees.visibilites, w.visibilite).label,
    w.vent && ficheMer('vents', donnees.vents, w.vent).label,
  ].filter(Boolean).join(' · ');
}

/** MDG 63 l.92 */
export const VENT_DOMINANT: WindDirection = 'ouest';
const OPPOSEE: Record<WindDirection, WindDirection> = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
/** La direction opposée à `dir`. PUR. */
export const directionOpposee = (dir: WindDirection): WindDirection => OPPOSEE[dir];

/** Vent relatif pour un navire faisant route vers `heading` (MDG 63 l.98-106) : un vent du nord souffle
 *  DEPUIS le nord → cap au nord = vent de face ; cap au sud = vent arrière ; est/ouest = latéral. PUR. */
export function windAspect(heading: WindDirection, windFrom: WindDirection): WindAspect {
  if (heading === windFrom) return 'face';
  return directionOpposee(heading) === windFrom ? 'arriere' : 'lateral';
}

/** Gréement du navire modulant l'EFFET DU VENT : `clinfoc` = tableau ALTERNATIF de l'Amélioration Clinfoc
 *  (MDG 56 l.63-71) ; `greement` = Gréement de course (MSRC 39 l.133), DELTA sur le tableau STANDARD. */
export type SailRigging = 'none' | 'clinfoc' | 'greement';

/** MDG 63 l.110-122 ; MDG 56 l.53-71 ; MSRC 39 l.133 */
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

/** M effectif d'un navire sous le vent (MDG 63 l.110 : « ajoutés au M du bateau … avant d'appliquer tout autre
 *  modificateur ») : `null` = les voiles n'avancent pas (Encalminé, ou Affaler les voiles). `vent` : la colonne de
 *  la propulsion (`propulsions.json`), Encalminé et Affaler aux seules voiles ; sans elle, aucun effet. Arrondi au plus
 *  proche, plancher 0. MSRC 39 l.248. PUR. */
export function windAdjustedM(baseM: number, cell: WindEffectCell, vent: EntreeDuDataset<'propulsions'>['vent']): number | null {
  if (vent === 'voiles' && (cell.encalmine || cell.affaler)) return null;
  const pct = { voiles: cell.pctSail, autres: cell.pctOther, sans: 0 }[vent ?? 'sans'] ?? 0;
  return Math.max(0, Math.round(baseM * (1 + pct / 100)));
}

/** Malus PLAT d'une Visibilité réduite sur un Test basé sur la vue (Projectiles / Orientation /
 *  Perception, MDG 63 l.71-83), la cible étant à `distanceM` mètres : −1/−2/−3 DR au-delà de 20/10/5 m. PUR. */
export function visibilityDRPenalty(vis: string, distanceM: number, cat: Catalogue = catalogueDuProcessus()): number {
  const def = visibilityDef(vis, cat);
  return def.drPenalty != null && def.beyondM != null && distanceM > def.beyondM ? def.drPenalty : 0;
}

/** MDG 63 l.74-83. */
export function visibilityTestDRMods(visibility: string | undefined, distanceM: number, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!visibility) return [];
  const dr = visibilityDRPenalty(visibility, distanceM, cat);
  return dr ? [{ label: visibilityDef(visibility, cat).label, dr, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }] : [];
}

/** CANAL UNIQUE des Précipitations sur le Test d'un Personnage sur le pont (MDG 63 l.26) : la ligne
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

/** MDG 63 l.43-65 ; MDG 76 l.9 */
export function dailyWaterLitres(temp: string, cat: Catalogue = catalogueDuProcessus()): number {
  return temperatureDef(temp, cat).litresParJour ?? regle('mer-eau-litres-mediane', cat);
}

/** MDG 61 l.68, MDG 63 l.43-65 */
export function seaExposureTestsPerDay(temp: string, cat: Catalogue): number {
  const def = temperatureDef(temp, cat);
  if (!def.exposure || !def.testEveryHours) return 0;
  const journee = Math.max(...collectionDuCatalogue('propulsions', cat).map((p) => (p.vent ? p.periodeDeTravail ?? 0 : 0)));
  return Math.max(1, Math.round(journee / def.testEveryHours));
}
