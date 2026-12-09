import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weather } from '../engine/travelStages';
import { idDeFixture } from '../data/idDeFixture.testkit';

/** Les températures froides des temps d'une suite (`weather.json › temperatures`), sévérité « difficile » (4 h) et
 *  « extrême » (2 h), à des libellés de fixture. LDB 18 l.328 ; EDOC 08 l.90 */
export const TEMPERATURES_DE_TEST = [
  { id: 'froid-de-test', label: 'Froid de test', testEveryHours: 4, difficulty: 'intermediaire', exposure: 'froid', source: { book: 'livre-meteo-de-test', page: 1 } },
  { id: 'grand-froid-de-test', label: 'Grand froid de test', testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid', source: { book: 'livre-meteo-de-test', page: 1 } },
] as const satisfies NonNullable<LivreDeTest['weather.json']>['temperatures'];
const FROID = { id: idDeFixture('temperature', TEMPERATURES_DE_TEST[0].id) };
const GRAND_FROID = { id: idDeFixture('temperature', TEMPERATURES_DE_TEST[1].id) };

/** Les temps d'une suite (`weather.json › conditions`), à des valeurs de fixture que nulle donnée livrée ne porte : un
 *  test qui les retrouve prouve qu'il les a LUES. EDOC 08 l.52-127 */
export const TEMPS_DE_TEST = [
  { id: 'pluie', label: 'Pluie de test', rangedMod: -5, temperature: FROID },
  { id: 'pluie-diluvienne', label: 'Déluge de test', rangedMod: -15, physicalTestMod: -7, powderUseless: true, lightningNervous: true, temperature: GRAND_FROID },
  { id: 'neige', label: 'Neige de test', temperature: FROID },
  { id: 'blizzard', label: 'Blizzard de test', rangedUseless: true, attaque: { id: 'climat-extreme' }, temperature: GRAND_FROID },
] as const satisfies NonNullable<LivreDeTest['weather.json']>['conditions'];

/** `cat` (le catalogue du processus par défaut) sous les temps de fixture `TEMPS_DE_TEST` et leurs températures. */
export function catalogueSousLesTempsDeTest(cat: Catalogue = catalogueDuProcessus()): Catalogue {
  const livre = livreDe(cat);
  const meteo = livre['weather.json']!;
  return catalogueDeTest({ ...livre, 'weather.json': { ...meteo, conditions: TEMPS_DE_TEST, temperatures: [...meteo.temperatures, ...TEMPERATURES_DE_TEST] } });
}

/** Le plan d'un voyage terrestre dont le jour EN COURS se passe sous le temps `w` (`TravelPlan.recap`). */
export const voyageSous = (w: Weather) => ({ recap: { days: [{ weather: { id: w, roll: 1 } }] } });
