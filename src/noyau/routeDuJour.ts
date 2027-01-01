/** Les heures de route du groupe au jour courant, et ce qu'elles lui coûtent. LDB 51 l.195 ; #340 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { EntreeDuJournal } from '../engine/journal';
import { dayIndex } from '../engine/clock';
import { applyTravelFatigue, type TravelMode } from '../engine/travel';
import { entreeOfferteDe } from '../data/schemas/catalogue/catalogue';
import { touchActors } from './combatOrParty';
import { baseHoursPerDay } from './devisDeTrajet';
import { fatigueSesVoyageurs } from './voyageursDuTrajet';

/** Les heures de voyage déjà faites un jour, à pied, en selle et en véhicule (absentes : aucune), et si sa marche forcée est testée. */
export type MarcheDuJour = Omit<Jeu['travelDayHours'], 'day'>;

/** La marche d'un jour sans voyage : aucune heure à pied ni à cheval. */
export const AUCUNE_MARCHE: MarcheDuJour = { foot: 0, mount: 0, marched: false };

/** Heures de voyage DÉJÀ parcourues le jour calendaire COURANT (accumulateur unique, `store.travelDayHours`)
 *  — le budget RAW de 6 h se compte PAR JOUR, jamais par trajet (#340). Un franchissement de jour remet à
 *  zéro (la clé `day` ne correspond plus). Lu par le flux ET par l'estimation d'avant départ (`WorldMapView`). */
export function hoursTravelledToday(st: Pick<Jeu, 'gameTime' | 'travelDayHours'>): MarcheDuJour {
  const today = dayIndex(st.gameTime);
  const acc = st.travelDayHours;
  return acc && acc.day === today ? acc : AUCUNE_MARCHE;
}

/** Les heures de route du jour, dans tous les modes : le groupe voyage 6 heures par jour. LDB 51 l.195 ; #4827 */
export const heuresDeRoute = (prior: Omit<MarcheDuJour, 'marched'>): number => prior.foot + prior.mount + (prior.roule ?? 0);

/** Heures de route qu'il RESTE au jour courant (LDB 51 l.195) : l'allure choisie `hoursPerDay` moins les heures déjà
 *  parcourues aujourd'hui, quel qu'en soit le mode. Lu par le flux (`runTravelDays`, `partirEnVoyage`) ET par l'estimation
 *  de la carte. */
export function travelDayBudget(hoursPerDay: number, prior: MarcheDuJour): number {
  return Math.max(0, hoursPerDay - heuresDeRoute(prior));
}

/** La route du jour est FAITE : plus une heure de budget (LDB 51 l.195) — le départ attend l'aube.
 *  Lu par la porte de `partirEnVoyage` ET par le panneau de départ de la carte, avant le clic. */
export function routeDuJourFaite(hoursPerDay: number, prior: MarcheDuJour): boolean {
  return travelDayBudget(hoursPerDay, prior) < 1e-9;
}

/** La marche du jour calendaire `dayKey` : la sienne si l'accumulateur est à ce jour, sinon aucune. */
function marcheDuJour(get: Get, dayKey: number): MarcheDuJour {
  const acc = get().travelDayHours;
  return acc && acc.day === dayKey ? acc : AUCUNE_MARCHE;
}

/** Ajoute `hours` faites en `mode` au budget du jour calendaire `dayKey` — clé stable pour que la
 *  progression compte sur le jour de l'EFFORT même si le bloc enjambe minuit (#340). */
export function addTravelHoursToday(get: Get, set: Set, dayKey: number, mode: TravelMode, hours: number): void {
  const prior = marcheDuJour(get, dayKey);
  const part = mode === 'pied' ? { foot: prior.foot + hours } : mode === 'monture' ? { mount: prior.mount + hours } : { roule: (prior.roule ?? 0) + hours };
  set({ travelDayHours: { ...prior, day: dayKey, ...part } });
}

/** Marque la marche forcée du jour `dayKey` comme TESTÉE (un seul Test de Résistance/jour, LDB 51 l.195). */
function markMarchedToday(get: Get, set: Set, dayKey: number): void {
  set({ travelDayHours: { ...marcheDuJour(get, dayKey), day: dayKey, marched: true } });
}

/** La fatigue du jour `jour` pour `heures` de route du groupe après `prior`, en `mode` (`fatigueSesVoyageurs`) : la Fatigue
 *  d'Encombrement (`applyTravelFatigue`), quand le cumul du jour atteint la base (`baseHoursPerDay`), et ceux qui doivent le
 *  Test de marche forcée quand il la passe, une fois par jour (`marched`).
 *  LDB 51 l.195 ; LDB 61 l.33, l.35-48 ; CRB 085 l.51 ; #340 */
export function fatigueDeLaRoute(get: Get, set: Set, jour: number, mode: TravelMode, prior: MarcheDuJour, heures: number): { applique: EntreeDuJournal[]; marchHeroes: string[] } {
  const { catalogue, party, worldMap } = get();
  if (!fatigueSesVoyageurs(mode, catalogue)) return { applique: [], marchHeroes: [] };
  const base = baseHoursPerDay(worldMap);
  const [avant, apres] = [heuresDeRoute(prior), heuresDeRoute(prior) + heures];
  const voyageurs = party.filter((h) => !h.dead && !h.outOfRencontre);
  const applique = avant < base - 1e-9 && apres >= base - 1e-9 ? voyageurs.flatMap((h) => applyTravelFatigue(h, catalogue)) : [];
  if (applique.length) set(touchActors(get()));
  const forcee = apres > base + 1e-9 && !prior.marched && voyageurs.length > 0 && !!entreeOfferteDe('regles', 'temps-de-voyage', catalogue);
  if (forcee) markMarchedToday(get, set, jour);
  return { applique, marchHeroes: forcee ? voyageurs.map((h) => h.id) : [] };
}
