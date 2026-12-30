import type { CielDeMer } from '../../engine/ciel';
import type { WindDirection } from '../../engine/navigationAuVent';
import type { Get, Set } from '../flowTypes';
import { garanti } from '../../lib/garanti';
import type { EntreeDuJournal } from '../../engine/journal';
import type { SeaVoyageState } from './etat';

/** La météo du jour de mer `sea`, que son aube a tirée. MDG 13 l.164 */
export const meteoDuJour = (sea: SeaVoyageState): { weather: CielDeMer; windFrom: WindDirection } =>
  ({ weather: garanti(sea.weather, 'weather', 'météo du jour de mer'), windFrom: garanti(sea.windFrom, 'windFrom', 'vent du jour de mer') });

export const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Écrit au journal ET au recap du jour (mêmes lignes — patron travelFlow). */
export function tell(get: Get, set: Set, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  log(get, set, lines);
  const plan = get().travelPlan;
  if (plan?.sea) set({ travelPlan: { ...plan, sea: { ...plan.sea, lines: [...plan.sea.lines, ...lines] } } });
}

/** Écrit SEULEMENT au recap du jour (`sea.lines`) — le JOURNAL d'un applier de cascade est écrit par
 *  `commitStep` depuis l'`applique` retournée, pas par un second canal direct (#295
 *  Lot 1). `tell()` est le canal des sites HORS applier (narration d'événement de jour, entretien-survie). */
export function noteSeaLine(get: Get, set: Set, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  const plan = get().travelPlan;
  if (plan?.sea) set({ travelPlan: { ...plan, sea: { ...plan.sea, lines: [...plan.sea.lines, ...lines] } } });
}

export function patchSea(get: Get, set: Set, patch: Partial<SeaVoyageState>): void {
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, ...patch } } });
}
