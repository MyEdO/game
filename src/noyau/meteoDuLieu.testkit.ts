import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weather } from '../engine/travelStages';
import { idDeFixture } from '../data/idDeFixture.testkit';

/** La suite d'un échec d'Exposition des températures de fixture : le rhume contracté en saison froide, sinon prolongé
 *  chez qui l'a déjà. EDOC 08 l.92, l.122 */
type SuiteDeTest = NonNullable<NonNullable<LivreDeTest['weather.json']>['temperatures'][number]['consequence']>;
const rhumeDeTest = (champs: { incubation: 'raw' } | { contraction: false }): SuiteDeTest =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'contractDisease', disease: { id: 'rhume-commun' }, ...champs }] } });
const SUITE_DE_TEST: SuiteDeTest = { kind: 'si', condition: { kind: 'saisonFroide' }, alors: rhumeDeTest({ incubation: 'raw' }), sinon: rhumeDeTest({ contraction: false }) };

/** Les températures froides des temps d'une suite (`weather.json › temperatures`), sévérité « difficile » (4 h) et
 *  « extrême » (2 h), à des libellés de fixture, sous l'option « Attraper froid ». LDB 18 l.328 ; EDOC 08 l.90 */
export const TEMPERATURES_DE_TEST = [
  { id: 'froid-de-test', label: 'Froid de test', testEveryHours: 4, difficulty: 'intermediaire', exposure: 'froid', gatedByRule: { id: 'voyage-attraper-froid' }, consequence: SUITE_DE_TEST, source: { book: 'livre-meteo-de-test', page: 1 } },
  { id: 'grand-froid-de-test', label: 'Grand froid de test', testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid', gatedByRule: { id: 'voyage-attraper-froid' }, consequence: SUITE_DE_TEST, source: { book: 'livre-meteo-de-test', page: 1 } },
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
