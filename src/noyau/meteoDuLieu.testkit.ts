import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weather } from '../engine/travelStages';

/** Les temps d'une suite (`weather.json › conditions`), à des valeurs de fixture que nulle donnée livrée ne porte : un
 *  test qui les retrouve prouve qu'il les a LUES ; leur règle d'attaque est celle de la donnée. EDOC 08 l.52-127 */
export const TEMPS_DE_TEST = [
  { id: 'pluie', label: 'Pluie de test', attaque: { id: 'tir-sous-la-pluie' }, exposition: 'difficile' },
  { id: 'pluie-diluvienne', label: 'Déluge de test', attaque: { id: 'tir-sous-la-pluie-diluvienne' }, physicalTestMod: -7, powderUseless: true, lightningNervous: true, exposition: 'extreme' },
  { id: 'neige', label: 'Neige de test', exposition: 'difficile' },
  { id: 'blizzard', label: 'Blizzard de test', rangedUseless: true, attaque: { id: 'climat-extreme' }, exposition: 'extreme' },
] as const satisfies NonNullable<LivreDeTest['weather.json']>['conditions'];

/** `cat` (le catalogue du processus par défaut) sous les temps de fixture `TEMPS_DE_TEST`. */
export function catalogueSousLesTempsDeTest(cat: Catalogue = catalogueDuProcessus()): Catalogue {
  const livre = livreDe(cat);
  return catalogueDeTest({ ...livre, 'weather.json': { ...livre['weather.json']!, conditions: TEMPS_DE_TEST } });
}

/** Le plan d'un voyage terrestre dont le jour EN COURS se passe sous le temps `w` (`TravelPlan.recap`). */
export const voyageSous = (w: Weather) => ({ recap: { days: [{ weather: { id: w, roll: 1 } }] } });
