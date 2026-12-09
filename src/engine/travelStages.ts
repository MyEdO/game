import type { CharKey, Difficulty, ModLine } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import type { weatherIdSchema } from '../data/schemas/defs/weather';
import type { saisonSchema } from '../data/schemas/grammaire/valeurs';
import { deDeLaTableTiree, findTableEntry, tableOuverte, type DeDeTable } from './tables';
import type { ExposureSeverity } from './exposure';
import { toDate } from './clock';
import { ligneDeRegle } from './reglesChiffrees';
import { estRegleAUneRangee, RANGEES_DE_REGLE, type CodexTarget } from './ruleRefs';
import { evalCondition, type ConditionCtx } from './flowCore';
import { valeurSansActeur } from './formule';

/** EDOC 08 l.52-59 */
export type Season = (typeof saisonSchema.options)[number];

/** EDOC 08 l.92 */
export const COLD_SEASONS: Season[] = ['printemps', 'hiver'];

/**
 * Saison dérivée de l'index de mois impérial (0 = Nachhexen … 11 = Vorhexen). Le calendrier impérial
 * suit les saisons terrestres. Découpage en 4 quarts de 3 mois (ancré sur l'année qui démarre à
 * Nachhexen) :
 *  printemps = Jahrdrung(1)/Pflugzeit(2)/Sigmarzeit(3) ; été = Sommerzeit(4)/Vorgeheim(5)/Nachgeheim(6) ;
 *  automne = Erntezeit(7)/Brauzeit(8)/Kaldezeit(9) ; hiver = Ulriczeit(10)/Vorhexen(11)/Nachhexen(0).
 *  Un jour intercalaire (month = null) prend le défaut printemps (la campagne EiS démarre fin Jahrdrung).
 */
export function seasonOfMonth(monthIndex: number | null): Season {
  if (monthIndex == null) return 'printemps';
  const m = ((monthIndex % 12) + 12) % 12;
  if (m >= 1 && m <= 3) return 'printemps'; // Jahrdrung, Pflugzeit, Sigmarzeit
  if (m >= 4 && m <= 6) return 'ete';       // Sommerzeit, Vorgeheim, Nachgeheim
  if (m >= 7 && m <= 9) return 'automne';   // Erntezeit, Brauzeit, Kaldezeit
  return 'hiver';                           // Ulriczeit(10), Vorhexen(11), Nachhexen(0)
}

/** EDOC 08 l.52-59 */
export function currentSeason(gameTime: number, cat: Catalogue = catalogueDuProcessus()): Season {
  return seasonOfMonth(toDate(gameTime, cat).mois?.index ?? null);
}

/** EDOC 08 l.50-59 */
export type Weather = (typeof weatherIdSchema.options)[number];

export function weatherRef(w: Weather): CodexTarget {
  return { category: 'weatherConditions', id: w };
}

type WeatherRange = EntreeDuDataset<'weather'>['entries'][number] & { min: number; max: number };

/** La table d'une saison, ouverte par `tableOuverte` : la dernière rangée lit au-delà de la dernière face.
 *  EDOC 08 l.52-59, l.230 ; LDB 40 l.89 ; MDG 15 l.235 */
export function weatherRanges(seasonId: string, cat: Catalogue): WeatherRange[] {
  return tableOuverte(entreeDe('weather', seasonId, cat)?.entries ?? []);
}

/** EDOC 08 l.52-59 */
export function weatherDie(seasonId: string, cat: Catalogue = catalogueDuProcessus()): DeDeTable {
  const saison = entreeDe('weather', seasonId, cat);
  if (!saison) throw new Error(`weatherDie : aucune saison « ${seasonId} » dans weather.json.`);
  return deDeLaTableTiree(saison);
}

/** EDOC 08 l.52-59 */
export function weatherFromRoll(roll: number, seasonId: string, cat: Catalogue = catalogueDuProcessus()): Weather {
  return findTableEntry(weatherRanges(seasonId, cat), roll).weather;
}

/** Le Mouvement le plus faible du groupe en route, et s'il voyage tout entier en selle. EDOC 08 l.25 */
export interface GroupeEnRoute {
  mouvementMin: number;
  enSelle: boolean;
}

/** Un profil du voyage par Étapes (`profils-de-voyage.json`). MyEdO/game#6498 */
export type ProfilDeVoyage = EntreeDuDataset<'profilsDeVoyage'>;

/** Le nombre d'Étapes du `trajet` : sa base, les Étapes supplémentaires, puis les modificateurs du `profil` dans leur
 *  ordre, chacun quand sa Condition sur le `groupe` en route est vraie ; une division arrondit à l'inférieur (maison).
 *  EDOC 08 l.23, l.25, l.40 ; règle `voyage-etapes-km-par-etape` */
export function stageCount(
  trajet: { km: number; etapes?: number },
  groupe: GroupeEnRoute | undefined,
  profil: ProfilDeVoyage,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const base = trajet.etapes ?? Math.min(4, Math.max(1, Math.ceil(trajet.km / regle('voyage-etapes-km-par-etape', cat))));
  const stages = base + (regle('voyage-etapes-supplementaires', cat) ? Math.floor(regle('voyage-etapes-supplementaires-nombre', cat)) : 0);
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, ...(groupe ? { enRoute: groupe } : {}) };
  const modifie = profil.modificateurs.reduce((n, { quand, effet }) => {
    if (!evalCondition(quand, ctx, cat)) return n;
    return 'ajoute' in effet ? n + Math.floor(valeurSansActeur(effet.ajoute, cat)) : Math.floor(n / effet.divise);
  }, stages);
  return Math.max(1, modifie);
}

/** EDOC 08 l.90 */
export function stageExposureDifficulty(weather: Weather, hasCloak: boolean, hasTent: boolean, cat: Catalogue = catalogueDuProcessus()): Difficulty | null {
  const severity = expositionDuTemps(weather, cat);
  if (severity === 'clement') return null;
  const missing = (hasCloak ? 0 : 1) + (hasTent ? 0 : 1);
  if (severity === 'difficile' && missing === 0) return null;
  if (missing === 2) return 'difficile';
  if (missing === 1) return 'complexe';
  return 'intermediaire';
}

/** EDOC 08 l.90 ; LDB 18 l.328 */
export function expositionDuTemps(w: Weather, cat: Catalogue = catalogueDuProcessus()): ExposureSeverity {
  return weatherCondition(w, cat).exposition ?? 'clement';
}

/** EDOC 08 l.92 */
export function isColdSeason(season: Season): boolean {
  return COLD_SEASONS.includes(season);
}

export type WeatherCondition = EntreeDuDataset<'weatherConditions'>;

/** EDOC 08 l.76, l.82, l.86, l.127 */
export function weatherCondition(w: Weather, cat: Catalogue = catalogueDuProcessus()): WeatherCondition {
  const found = entreeDe('weatherConditions', w, cat);
  if (!found) {
    const ids = collectionDuCatalogue('weatherConditions', cat).map((c) => c.id).join(', ');
    throw new Error(`weatherCondition : météo « ${w} » absente de weather.json (ids : ${ids}).`);
  }
  return found;
}

/** EDOC 08 l.76, l.82 */
export function weatherRangedMod(w: Weather, cat: Catalogue = catalogueDuProcessus()): number {
  return weatherCondition(w, cat).rangedMod ?? 0;
}

/** EDOC 08 l.127 */
export function weatherRangedUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!weatherCondition(w, cat).rangedUseless;
}

/** EDOC 08 l.82 */
export function weatherPowderUseless(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!weatherCondition(w, cat).powderUseless;
}

/** EDOC 08 l.76, l.82, l.86, l.127 */
export function weatherVisibiliteM(w: Weather, cat: Catalogue): number | undefined {
  return weatherCondition(w, cat).visibiliteM;
}

/** EDOC 08 l.86, l.127 */
export function weatherMovementWalkOnly(w: Weather, cat: Catalogue): boolean {
  return !!weatherCondition(w, cat).movementWalkOnly;
}

/** EDOC 08 l.86, l.127 */
export function weatherResistanceTest(w: Weather, cat: Catalogue = catalogueDuProcessus()): WeatherCondition['resistanceTest'] {
  return weatherCondition(w, cat).resistanceTest;
}

/** LDB 14 l.76 */
export function weatherAttackLine(w: Weather, cat: Catalogue = catalogueDuProcessus()): ModLine | null {
  const regle = weatherCondition(w, cat).attaque?.id;
  return regle !== undefined && estRegleAUneRangee(regle) ? ligneDeRegle(regle, RANGEES_DE_REGLE[regle][0], undefined, cat) : null;
}

/** EDOC 08 l.82 */
export function weatherLightningNervous(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!weatherCondition(w, cat).lightningNervous;
}

/** EDOC 08 l.82 */
export function isPhysicalTestChar(char: CharKey, cat: Catalogue): boolean {
  return cat['weather.json']?.physicalTestChars.includes(char) ?? false;
}

/** LDB 09 l.560-564 */
export type ForageMethod = 'recherche' | 'chasse' | 'piegeage';

/** LDB 09 l.562-564 */
export function forageYield(test: { success: boolean; sl: number }, method: ForageMethod = 'recherche'): number {
  if (!test.success) return 0;
  const dr = Math.max(0, test.sl);
  if (method === 'chasse' || method === 'piegeage') return 2 + 2 * dr;
  return 1 + dr;
}
