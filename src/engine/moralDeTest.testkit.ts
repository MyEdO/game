/** Les jauges d'un navire de fixture, son Moral compris, et leur lecture. MDG 14 l.137-143 */
import { crewMorale } from '../data';
import { minutesParSemaine } from './clock';
import type { EtatDeJauge, JaugesPortees } from './jauges';

/** Le Moral d'un équipage de fixture au `score`, recalculé pour la dernière fois à l'ouverture de sa `semaine`, `notes` en attente. */
export const moralDeTest = ({ score = 75, semaine = 0, notes }: { score?: number; semaine?: number; notes?: string[] } = {}): JaugesPortees => ({
  [crewMorale.jauge.id]: { score, depuis: semaine * minutesParSemaine(), ...(notes ? { notes } : {}) },
});

/** L'état du Moral d'un navire. */
export const moralDe = (navire: { jauges: JaugesPortees } | null | undefined): EtatDeJauge => navire!.jauges[crewMorale.jauge.id];

/** La semaine du dernier recalcul du Moral d'un navire. */
export const semaineDuMoral = (navire: { jauges: JaugesPortees } | null | undefined): number => moralDe(navire).depuis! / minutesParSemaine();
