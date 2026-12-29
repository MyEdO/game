import type {
  CharKey,
  LigneDeDR,
  LigneDeModificateur,
} from './types';
import type { ModLine } from './combat';
import { t } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { methodeDeFourrageSchema } from '../data/schemas/grammaire/valeurs/enums';
import { saisonSchema } from '../data/schemas/grammaire/valeurs/meteo';
import type { Id } from '../data/schemas/grammaire/ref';
import { deDeLaTableTiree, findTableEntry, tableOuverte, type DeDeTable } from './tables';
import type { ExposureSeverity } from './exposure';
import {
  fromDate,
  periodeALaDate,
  toDate,
  dansLeCreneau,
} from './clock';
import { garanti } from '../lib/garanti';
import { ligneDeRegle } from './reglesChiffrees';
import { estRegleAUneRangee, RANGEES_DE_REGLE, type CodexTarget } from './ruleRefs';
import { evalCondition, type ConditionCtx } from './flowCore';
import { slBonus, valeurSansActeur } from './formule';
import { issueDeMarge } from './issueDeTest';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** EDOC 08 l.52-59 */
export type Season = (typeof saisonSchema.options)[number];

/** Une saison de météo (`weather.json › saisons[]`), que tire une Étape ou que nomme le calendrier. */
export type SaisonDeMeteo = EntreeDuDataset<'weather'>;

/** La saison du calendrier à la minute `gameTime` : celle des saisons de `saisonSchema` dont le début (`weather.json`)
 *  est le plus récent (`periodeALaDate`). EDOC 08 l.52-59 */
export function currentSeason(gameTime: number, cat: Catalogue = catalogueDuProcessus()): Season {
  const saisons = saisonSchema.options.map((id) => ({ id, debut: garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier') }));
  return periodeALaDate(gameTime, saisons, cat).id;
}

/** La minute où finit la `n`-ième saison qui suit celle de `gameTime`, celle-ci à 0. EDOC 08 l.52-59 */
export function finDeSaison(gameTime: number, n: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { annee: year } = toDate(gameTime, cat);
  const annees = Array.from({ length: Math.ceil((n + 1) / saisonSchema.options.length) + 1 }, (_, i) => year + i);
  const debuts = annees.flatMap((an) => saisonSchema.options.map((id) => {
    const { mois: month, jour: day } = garanti(entreeDe('weather', id, cat)?.debut, id, 'début de la saison du calendrier');
    return fromDate({ annee: an, mois: month, jour: day, heure: 0, minute: 0 }, cat);
  }));
  return garanti(debuts.filter((d) => d > gameTime).sort((a, b) => a - b)[n], String(n), 'saison à venir');
}

/** La saison d'Étape à la minute `gameTime` sous le profil `profil` : parmi ses `saisons`, celles d'un lieu où passe la
 *  route, que juge `auLieu`, sinon celles qui n'en nomment aucun ; des datées, celle dont le début est le plus récent
 *  (`periodeALaDate`). EDOC 08 l.50 ; Lustria 83 l.21 ; LSS 35 l.13 */
export function saisonDuProfil(gameTime: number, profil: ProfilDeVoyage, auLieu: (milieu: string) => boolean, cat: Catalogue = catalogueDuProcessus()): SaisonDeMeteo {
  const saisons = profil.saisons.map((id) => garanti(entreeDe('weather', id, cat), id, 'saison du profil de voyage'));
  const duLieu = saisons.filter((s) => s.lieu && auLieu(s.lieu.id));
  const candidates = duLieu.length ? duLieu : saisons.filter((s) => !s.lieu);
  const datees = candidates.flatMap(({ debut, ...s }) => (debut ? [{ ...s, debut }] : []));
  return datees.length ? periodeALaDate(gameTime, datees, cat) : garanti(candidates[0], profil.id, 'saison sans lieu du profil de voyage');
}

/** EDOC 08 l.50-59 */
export type Weather = Id<'weatherCondition'>;

export function weatherRef(w: Weather): CodexTarget {
  return { category: 'weatherConditions', id: w };
}

type WeatherRange = EntreeDuDataset<'weather'>['entries'][number] & { min: number; max: number };

/** La table d'une saison, ouverte par `tableOuverte` : la dernière rangée lit au-delà de la dernière face.
 *  EDOC 08 l.52-59, l.230 ; LDB 40 l.89 ; MDG 15 l.175 */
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
  return findTableEntry(weatherRanges(seasonId, cat), roll).weather.id;
}

/** Le bateau de voyageurs, en route ou à quai où ils sont : le leur (`possede`) ou celui d'un passeur, sa voile, et ce que le voyage
 *  lui a coûté, des Blessures de coque (`coque`) ou des avaries (`avaries`). Lustria 83 l.15-16, l.96, l.131-146 */
export interface BateauDesVoyageurs {
  possede: boolean;
  voile: boolean;
  coque: boolean;
  avaries: boolean;
}

/** Le Mouvement le plus faible du groupe en route, s'il voyage tout entier en selle, et le bateau qui le porte. EDOC 08 l.25 ; Lustria 83 l.15-16 */
export interface GroupeEnRoute {
  mouvementMin: number;
  enSelle: boolean;
  bateau?: BateauDesVoyageurs;
}

/** Un profil du voyage par Étapes (`profils-de-voyage.json`). MyEdO/game#6498 */
export type ProfilDeVoyage = EntreeDuDataset<'profilsDeVoyage'>;

/** Le nombre d'Étapes du `trajet` : sa base (les siennes, sinon sa longueur à `kmParEtape` du `profil`, `etapesMax` au plus), les Étapes supplémentaires, puis les modificateurs du `profil` dans leur
 *  ordre, chacun quand sa Condition sur le `groupe` en route est vraie ; une division arrondit à l'inférieur (maison).
 *  EDOC 08 l.23, l.25, l.40 ; LSS 34 l.7 */
export function stageCount(
  trajet: { km: number; etapes?: number },
  groupe: GroupeEnRoute | undefined,
  profil: ProfilDeVoyage,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  const base = trajet.etapes ?? Math.min(profil.etapesMax ?? Infinity, Math.max(1, Math.ceil(trajet.km / valeurSansActeur(profil.kmParEtape, cat))));
  const stages = base + (regle('voyage-etapes-supplementaires', cat) ? Math.floor(regle('voyage-etapes-supplementaires-nombre', cat)) : 0);
  const ctx: ConditionCtx = { flags: {}, gameTime: 0, ...(groupe ? { enRoute: { groupe }, bateau: groupe.bateau } : {}) };
  const modifie = profil.modificateurs.reduce((n, { when: quand, effet }) => {
    if (!evalCondition(quand, ctx, cat)) return n;
    return 'ajoute' in effet ? n + Math.floor(valeurSansActeur(effet.ajoute, cat)) : Math.floor(n / effet.divise);
  }, stages);
  return Math.max(1, modifie);
}

/** Une température (`weather.json › temperatures[]`), commune à la terre et à la mer. */
type TemperatureDef = EntreeDuDataset<'weatherTemperatures'>;

/** MDG 13 l.203-225 ; EDOC 08 l.90 */
export function temperatureDef(id: string, cat: Catalogue): TemperatureDef {
  return garanti(entreeDe('weatherTemperatures', id, cat), id, 'weather.json › temperatures');
}

/** La sévérité d'Exposition du temps `w`, dérivée de la cadence de Test de sa température. LDB 18 l.328 ; EDOC 08 l.90 */
export function severiteDExposition(w: Weather, cat: Catalogue = catalogueDuProcessus()): ExposureSeverity {
  const temperature = weatherCondition(w, cat).temperature;
  const heures = temperature && temperatureDef(temperature.id, cat).testEveryHours;
  if (!heures) return 'clement';
  return heures <= 2 ? 'extreme' : 'difficile';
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

/** Les lignes qu'ajoute le temps `w` au Test pour éviter une maladie, sur la cible ou au DR, nommées par lui. Lustria 83 l.52, l.56 */
export function lignesDeContractionDuTemps(w: Weather | undefined, cat: Catalogue): { mods: ModLine[]; modsDR: LigneDeDR[] } {
  if (!w) return { mods: [], modsDR: [] };
  const { label, contraction } = weatherCondition(w, cat);
  const ligne = { label: t('tp.modWeather', { weather: label }), famille: 'circonstance', ref: weatherRef(w) } as const;
  return {
    mods: contraction?.target === undefined ? [] : [{ ...ligne, value: contraction.target }],
    modsDR: contraction?.dr === undefined ? [] : [{ ...ligne, dr: contraction.dr }],
  };
}

/** Le temps `w` pénalise-t-il à la minute `gameTime` (`creneau`) ? Lustria 83 l.48 */
export function tempsPenalise(w: Weather, gameTime: number, cat: Catalogue): boolean {
  const { creneau } = weatherCondition(w, cat);
  return !creneau || dansLeCreneau(gameTime, creneau);
}

/** La ligne de la règle d'attaque du temps `w` pour une attaque de portée `canal`. LDB 14 l.76 ; EDOC 08 l.76, l.82 ;
 *  CRB 036 l.160 */
export function weatherAttackLine(w: Weather, canal: 'melee' | 'distance', cat: Catalogue = catalogueDuProcessus()): LigneDeModificateur | null {
  const regle = weatherCondition(w, cat).attaque?.id;
  return regle !== undefined && estRegleAUneRangee(regle) ? ligneDeRegle(regle, RANGEES_DE_REGLE[regle][0], { canal }, cat) : null;
}

/** EDOC 08 l.82 */
export function weatherLightningNervous(w: Weather, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!weatherCondition(w, cat).lightningNervous;
}

/** EDOC 08 l.82 */
export function isPhysicalTestChar(char: CharKey, cat: Catalogue): boolean {
  return cat['weather.json']?.physicalTestChars.includes(char) ?? false;
}

/** LDB 09 l.562-564 */
export type ForageMethod = (typeof methodeDeFourrageSchema.options)[number];

/** Le rendement de la méthode `methode`, à la fiche `trouver-de-la-nourriture` sous `cat`. LDB 09 l.562-564 ;
 *  CRB 030 l.25, l.27 */
const rendementDuFourrage = (methode: ForageMethod, cat: Catalogue) =>
  garanti(entreeDe('regles', 'trouver-de-la-nourriture', cat)?.fourrage, 'trouver-de-la-nourriture', 'rendement du fourrage')[methode];

/** Les personnes que nourrit le Test `test` par la méthode `methode` (`rendementDuFourrage`). LDB 09 l.562-564 ;
 *  CRB 030 l.25, l.27 */
export function forageYield(test: { success: boolean; sl: number }, methode: ForageMethod, cat: Catalogue): number {
  if (!test.success) return 0;
  const { aLaReussite, parDR } = rendementDuFourrage(methode, cat);
  return aLaReussite + slBonus({ issue: issueDeMarge(test.sl) }, parDR);
}

/** Ce que rapporte au chasseur un Test réussi de la méthode `methode`, au DR du Test : le `gibier` visé, autant de bêtes que
 *  le rendement (`rendementDuFourrage`) nourrit ses jours, une au moins ; sans lui, le rendement en rations.
 *  DSLF 121 l.13-15 ; MyEdO/game#7466 */
export function priseDeChasse(methode: ForageMethod, gibier: string | undefined, cat: Catalogue): Extract<GameOp, { op: 'giveTrapping' }> {
  const { aLaReussite: count, parDR } = rendementDuFourrage(methode, cat);
  if (gibier === undefined) return { op: 'giveTrapping', objet: { id: 'ration' }, count, parDR, provenance: 'nature' };
  const { jours } = garanti(entreeDe('trappings', gibier, cat)?.gibier, gibier, 'gibier');
  return { op: 'giveTrapping', objet: { id: gibier }, count, parDR, parTranche: jours };
}
