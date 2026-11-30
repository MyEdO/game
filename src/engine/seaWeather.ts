/**
 * MÉTÉO DE LA MER DES GRIFFES — couche PURE de MDG 13 « Navigation maritime » (l.162-306),
 * données verbatim dans `src/data/sea-weather.json`.
 *
 * RAW modélisé :
 *  - Tirage QUOTIDIEN des 4 aspects (Précipitations / Température / Visibilité / Vents) : « Lancez le
 *    dé pour chaque aspect » (l.164), dé de la table (l.170) + saison (« ajoutez 2 au résultat pour les mois d'automne
 *    et de printemps et 4 pour l'hiver », l.164) ; mer chaude : « soustrayez 2 au résultat (minimum
 *    de 1) des lancers pour la Température et la Visibilité » (l.166).
 *  - Rose des vents (l.250-260), au dé de sa table (l.252).
 *  - Vent relatif (l.262-270) : direction du vent COMPARÉE au cap du navire → vent arrière /
 *    latéral (bâbord-tribord) / de face.
 *  - Mise à jour du vent « à l'aube, à midi, au crépuscule et à minuit » (l.272) : 1d10, sur 1 le
 *    vent change d'un cran (autant de chances de forcir que de mollir ; Calme plat ne peut que
 *    devenir Légère brise, Violente tempête que Vent violent).
 *  - Effet du vent (l.276-286) : % ajouté au M AVANT tout autre modificateur (l.274) ; avant la
 *    barre = voiles, après = autres propulsions. Encalminé (l.296-300), Affaler les voiles
 *    (l.288-294 : Test de Navigation Intermédiaire (+0), échec → Critique sur les voiles ; sans
 *    ancre, dérive à 25 % de la vitesse dans le sens du vent), Virement de bord (l.302-304 : le
 *    bonus n'est acquis que sur un Test de Navigation Intermédiaire (+0) réussi).
 *  - **Clinfoc** (MDG 12 l.246-264) : un navire à voiles doté de l'Amélioration utilise le
 *    tableau « EFFET DU VENT (CLINFOC) » à la place — passé par `rigging: 'clinfoc'`.
 *  - **Gréement de course** (MSRC 12 l.137) : DELTA de % voiles sur le tableau standard (+10 % vent
 *    arrière/de côté, malus de vent contraire réduit de 5 %) — passé par `rigging: 'greement'` ; inclut
 *    un clinfoc mais les deux ne se cumulent pas (le Gréement prime).
 *  - Effets des Précipitations (l.187-201), Température (l.203-225 : Tests d'Exposition périodiques
 *    + eau à boire), Visibilité (l.227-243 : −DR aux Tests de Projectiles/Orientation/Perception
 *    basés sur la vue au-delà d'une distance).
 */
import type { z } from 'zod';
import { seaWeather, type SeaWeatherData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { directionDeLaRoseSchema, windAspectSchema } from '../data/schemas/defs/sea-weather';
import type { MeteoImposee } from '../data/schemas/grammaire/valeurs';
import { deDeLaTableTiree, findTableEntry } from './tables';
import { basculesDeForce } from './forceDuVent';
import { memoParVersion } from '../data/versionDataset';
import { d10, rollDice, type RNG } from './dice';
import { WORK_PERIOD_HOURS } from './seaNavigation';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { Season } from './travelStages';
import { rule } from './policy';
import { RULE_REF } from './ruleRefs';
import type { ModLine } from './combat';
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

const DATA: SeaWeatherData = seaWeather;

/** Ordre croissant des forces de vent (pour le cran ±1 de la mise à jour, l.272). */
export const windForces = memoParVersion('seaWeather', (): string[] => DATA.vents.map((v) => v.id));

/** Lookup STRICT d'une fiche de `sea-weather.json` — FAIL-FAST NOMINATIF (patron
 *  `data/schemas/rangees.ts::rangeesDe`, frère terrestre `travelStages.ts::weatherCondition`) : un `!`
 *  rendait `undefined` puis plantait plus loin, sans dire QUEL id manquait ni dans quel volet. */
function ficheMer<T extends { id: string }>(volet: string, liste: readonly T[], id: string): T {
  const trouve = liste.find((e) => e.id === id);
  if (!trouve) throw new Error(`sea-weather.json : « ${id} » absent de ${volet} (ids : ${liste.map((e) => e.id).join(', ')}).`);
  return trouve;
}

export const precipitationDef = (id: string): PrecipitationDef => ficheMer('precipitations', DATA.precipitations, id);
export const temperatureDef = (id: string): TemperatureDef => ficheMer('temperatures', DATA.temperatures, id);
export const visibilityDef = (id: string): VisibilityDef => ficheMer('visibilites', DATA.visibilites, id);
export const AFFALER_RULES = DATA.affaler;

/** Les axes qu'une météo imposée fixe, en ids (`SeaWeather`). PUR. */
export function axesImposes(m: MeteoImposee): Partial<SeaWeather> {
  return {
    ...(m.precipitations && { precipitations: m.precipitations.id }),
    ...(m.temperature && { temperature: m.temperature.id }),
    ...(m.visibilite && { visibilite: m.visibilite.id }),
    ...(m.vent && { vent: m.vent.id }),
  };
}

/** MDG 13 l.162–170 */
export function seaWeatherLabel(w: Partial<SeaWeather>, cat: Catalogue = catalogueDuProcessus()): string {
  const id = w.precipitations || w.temperature || w.visibilite || w.vent;
  if (!id) return '';
  const donnees = garanti(cat['sea-weather.json'], id, 'document sea-weather.json');
  return [
    w.precipitations && ficheMer('precipitations', donnees.precipitations, w.precipitations).label,
    w.temperature && ficheMer('temperatures', donnees.temperatures, w.temperature).label,
    w.visibilite && ficheMer('visibilites', donnees.visibilites, w.visibilite).label,
    w.vent && ficheMer('vents', donnees.vents, w.vent).label,
  ].filter(Boolean).join(' · ');
}

/** Tire la météo du jour (l.164-166) : dé de la table + saison PAR ASPECT ; mer chaude → −2 (min 1) sur
 *  Température et Visibilité. PUR (RNG injecté). */
export function rollSeaWeather(season: Season, rng: RNG, warmSea = false): SeaWeather {
  const mod = DATA.seasonMod.saisons[season];
  const aspect = (warm: boolean): WeatherRow => {
    let r = rollDice(deDeLaTableTiree(DATA.table), rng) + mod;
    if (warm) r = Math.max(1, r + DATA.warmSeaMod);
    return findTableEntry(DATA.table.entries, r);
  };
  return {
    precipitations: aspect(false).precipitations.id,
    temperature: aspect(warmSea).temperature.id,
    visibilite: aspect(warmSea).visibilite.id,
    vent: aspect(false).vent.id,
  };
}

/** Direction du vent (rose des vents, l.250-260). `dominantDirection` = vents dominants du plan
 *  d'eau (Mer des Griffes : ouest, l.253 — paramétrable par carte). PUR. */
/** Vents dominants de la Mer des Griffes. MDG 13 l.253-255 */
export const VENT_DOMINANT: WindDirection = 'ouest';
const OPPOSEE: Record<WindDirection, WindDirection> = { nord: 'sud', sud: 'nord', est: 'ouest', ouest: 'est' };
/** La direction opposée à `dir`. PUR. */
export const directionOpposee = (dir: WindDirection): WindDirection => OPPOSEE[dir];

export function rollWindDirection(rng: RNG, dominantDirection: WindDirection = VENT_DOMINANT): WindDirection {
  const dir = findTableEntry(DATA.roseDesVents.entries, rollDice(deDeLaTableTiree(DATA.roseDesVents), rng)).direction;
  return dir === 'dominant' ? dominantDirection : dir;
}

/** Vent relatif pour un navire faisant route vers `heading` (l.262-270) : un vent du nord souffle
 *  DEPUIS le nord → cap au nord = vent de face ; cap au sud = vent arrière ; est/ouest = latéral. PUR. */
export function windAspect(heading: WindDirection, windFrom: WindDirection): WindAspect {
  if (heading === windFrom) return 'face';
  return directionOpposee(heading) === windFrom ? 'arriere' : 'lateral';
}

/** UNE mise à jour de la force du vent (l.272). PUR. */
export function tickWindForce(current: string, rng: RNG): string {
  return basculesDeForce(windForces(), current, DATA.windTickThreshold, 1, () => d10(rng));
}

/** Force du vent au terme d'une journée : `windTicksPerDay` mises à jour (l.272). PUR. */
export function tickWindForceDay(current: string, rng: RNG): string {
  return basculesDeForce(windForces(), current, DATA.windTickThreshold, DATA.windTicksPerDay, () => d10(rng));
}

/** Gréement du navire modulant l'EFFET DU VENT : `clinfoc` = tableau ALTERNATIF de l'Amélioration Clinfoc
 *  (MDG 12 l.256-264) ; `greement` = Gréement de course (MSRC 12 l.137), DELTA sur le tableau STANDARD. */
export type SailRigging = 'none' | 'clinfoc' | 'greement';

/** Cellule d'EFFET DU VENT pour une force × aspect (l.276-286), selon le `rigging` : `clinfoc` → tableau de
 *  l'Amélioration Clinfoc (MDG 12 l.256-264 — voiles seulement) ; `greement` → Gréement de course
 *  (MSRC 12 l.137), qui ajoute un DELTA de % voiles au tableau standard (+10 % vent arrière ou de côté ;
 *  vent contraire : malus réduit de 5 %) — sans effet quand les voiles ne portent pas (Encalminé/Affaler). PUR. */
export function windEffect(force: string, aspect: WindAspect, rigging: SailRigging = 'none'): WindEffectCell {
  const vent = ficheMer('vents', DATA.vents, force);
  const std = vent.effet[aspect];
  if (rigging === 'greement') {
    if (std.encalmine || std.affaler || std.pctSail == null) return std; // voiles affalées → le gréement n'aide pas
    return { ...std, pctSail: std.pctSail + DATA.effetDuVentGreementDelta[aspect] };
  }
  if (rigging !== 'clinfoc') return std;
  const c = vent.effetClinfoc[aspect];
  // Le tableau Clinfoc ne donne que la colonne voiles — le % « autres propulsions » reste celui du standard.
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
export function visibilityDRPenalty(vis: string, distanceM: number): number {
  const def = visibilityDef(vis);
  return def.drPenalty != null && def.beyondM != null && distanceM > def.beyondM ? def.drPenalty : 0;
}

/** MDG 13 l.234-243. */
export function visibilityTestDRMods(visibility: string | undefined, distanceM: number): ModLine[] {
  if (!visibility) return [];
  const value = visibilityDRPenalty(visibility, distanceM);
  return value ? [{ label: visibilityDef(visibility).label, value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }] : [];
}

/** MDG 13 l.187-200. `skill` absente = Test de Caractéristique. PUR. */
function precipitationMod(precip: string, skill: RefDesignee | undefined): number {
  const def = precipitationDef(precip);
  return def.skillMods?.find((m) => m.skills.some((r) => refCouvre(r, skill ?? {})))?.mod ?? def.otherMod ?? 0;
}

/** CANAL UNIQUE des Précipitations sur le Test d'un Personnage sur le pont (MDG 13 l.185) : la ligne
 *  « Météo : … » d'un Test de Compétence `skill` (Spécialisation comprise) ou de Caractéristique
 *  (`skill` absente), sous la Précipitation `precip` — vide hors mer ou sans malus. Même forme que
 *  `weatherTestMods` (`weatherTestMod.ts`). PUR. */
export function precipitationTestMods(precip: string | undefined, skill?: RefDesignee): ModLine[] {
  if (!precip) return [];
  const value = precipitationMod(precip, skill);
  return value
    ? [{ label: t('tp.modWeather', { weather: precipitationDef(precip).label }), value, famille: 'circonstance', ref: RULE_REF['meteo-maritime'] }]
    : [];
}

/** Litres d'eau à boire PAR JOUR et par membre d'équipage : la bande de Température (Caniculaire 4 L,
 *  Chaude 3 L — l.209/213), sinon le régime de bord « 2 à 3 litres d'eau par jour » (MDG 14 l.242 —
 *  fourchette, valeur maison, règle `mer-eau-litres-mediane`). PUR. */
export function dailyWaterLitres(temp: string): number {
  return temperatureDef(temp).litresParJour ?? Number(rule('mer-eau-litres-mediane'));
}

/** Tests d'Exposition d'une JOURNÉE en mer pour la bande de Température (l.203-225 : « Toutes les
 *  deux/quatre heures, effectuez un Test de Résistance… »). Le jour de voyage ne se simule pas heure
 *  par heure : la période EXPOSÉE sur le pont = UNE Période de travail à la voile (8 h, l.107) →
 *  8 ÷ cadence Tests par jour (bandes 4 h → 2 Tests ; bandes 2 h → 4 — mêmes comptes que la nuit
 *  dehors d'`exposureNight` : difficile 2 / extrême 4). Médiane → 0 (« tolérable », l.217). PUR. */
export function seaExposureTestsPerDay(temp: string): number {
  const def = temperatureDef(temp);
  if (!def.exposure || !def.testEveryHours) return 0;
  return Math.max(1, Math.round(WORK_PERIOD_HOURS.voile / def.testEveryHours));
}
