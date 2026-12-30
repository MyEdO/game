import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weather } from '../engine/travelStages';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';

/** La maladie de fixture que contracte un échec d'Exposition des températures de fixture : incubation et prolongation
 *  à la ré-exposition de 1d10, que nulle donnée livrée ne porte. EDOC 052 l.45, l.75 */
export const MALADIE_DE_TEST = {
  id: idDeFixture('maladie', 'rhume-de-test'), type: 'maladies', label: 'Rhume de test', source: { book: 'livre-meteo-de-test', page: 1 },
  contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' },
  duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
  symptoms: [],
  reExposition: { prolonge: { dice: { n: 1, sides: 10 }, unite: 'days' } },
} as const satisfies NonNullable<LivreDeTest['maladies.json']>[number];

/** La suite d'un échec d'Exposition des températures de fixture : la maladie de fixture contractée au cours d'une Étape
 *  en saison froide, sinon prolongée chez qui la porte déjà. EDOC 052 l.45, l.75 */
type SuiteDeTest = NonNullable<NonNullable<LivreDeTest['weather.json']>['temperatures'][number]['consequence']>;
const maladieDeTest = (champs: { contraction?: false }): SuiteDeTest =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'contractDisease', disease: { id: MALADIE_DE_TEST.id }, ...champs }] } });
const SUITE_DE_TEST: SuiteDeTest = { kind: 'si', condition: { kind: 'etapeEnSaisonFroide' }, alors: maladieDeTest({}), sinon: maladieDeTest({ contraction: false }) };

/** Les capacités d'objet qui protègent des températures de fixture, l'abri en plus : le manteau. EDOC 052 l.43 */
const CAPACITES_DE_TEST: NonNullable<NonNullable<LivreDeTest['weather.json']>['temperatures'][number]['equipement']>['capabilities'] = ['weatherProtection'];

/** Les températures froides des temps d'une suite (`weather.json › temperatures`), sévérité « difficile » (4 h) et
 *  « extrême » (2 h), à des libellés de fixture, sous l'option « Attraper froid », chacune son équipement qui
 *  protège. LDB 18 l.326 ; EDOC 052 l.43 */
export const TEMPERATURES_DE_TEST = [
  {
    id: 'froid-de-test', label: 'Froid de test', testEveryHours: 4, difficulty: 'intermediaire', exposure: 'froid', gatedByRule: { id: 'voyage-attraper-froid' }, consequence: SUITE_DE_TEST,
    equipement: { capabilities: CAPACITES_DE_TEST, abri: true, dispenseSiComplet: true, cransParPieceManquante: 0 }, source: { book: 'livre-meteo-de-test', page: 1 },
  },
  {
    id: 'grand-froid-de-test', label: 'Grand froid de test', testEveryHours: 2, difficulty: 'intermediaire', exposure: 'froid', gatedByRule: { id: 'voyage-attraper-froid' }, consequence: SUITE_DE_TEST,
    equipement: { capabilities: CAPACITES_DE_TEST, abri: true, dispenseSiComplet: false, cransParPieceManquante: 1 }, source: { book: 'livre-meteo-de-test', page: 1 },
  },
] as const satisfies NonNullable<LivreDeTest['weather.json']>['temperatures'];
const FROID = { id: idDeFixture('temperature', TEMPERATURES_DE_TEST[0].id) };
const GRAND_FROID = { id: idDeFixture('temperature', TEMPERATURES_DE_TEST[1].id) };

/** Les temps d'une suite (`weather.json › conditions`), à des valeurs de fixture que nulle donnée livrée ne porte : un
 *  test qui les retrouve prouve qu'il les a LUES ; leur règle d'attaque est celle de la donnée. EDOC 052 l.7-80 */
export const TEMPS_DE_TEST = [
  { id: 'pluie', label: 'Pluie de test', icon: 'meteo/pluie', attaque: { id: 'tir-sous-la-pluie' }, temperature: FROID },
  { id: 'pluie-diluvienne', label: 'Déluge de test', icon: 'meteo/pluie-diluvienne', attaque: { id: 'tir-sous-la-pluie-diluvienne' }, mods: [{ physiques: true, mod: -7 }], powderUseless: true, lightningNervous: true, temperature: GRAND_FROID },
  { id: 'neige', label: 'Neige de test', icon: 'meteo/neige', temperature: FROID },
  { id: 'blizzard', label: 'Blizzard de test', icon: 'meteo/blizzard', rangedUseless: true, attaque: { id: 'climat-extreme' }, temperature: GRAND_FROID },
  { id: idDeFixture('weatherCondition', 'brume-du-matin'), label: 'Brume de test', icon: 'meteo/brume', visibiliteM: 7, creneau: { afterHour: 5, beforeHour: 9 } },
] as const satisfies NonNullable<LivreDeTest['weather.json']>['conditions'];

/** `cat` (le catalogue du processus par défaut) sous les temps de fixture `TEMPS_DE_TEST`, leurs températures et la maladie
 *  de leur suite. */
export function catalogueSousLesTempsDeTest(cat: Catalogue = catalogueDuProcessus()): Catalogue {
  const livre = livreDe(cat);
  const meteo = livre['weather.json']!;
  return catalogueDeTest({
    ...livre,
    'maladies.json': [...(livre['maladies.json'] ?? []), MALADIE_DE_TEST],
    'weather.json': { ...meteo, conditions: TEMPS_DE_TEST, temperatures: [...meteo.temperatures, ...TEMPERATURES_DE_TEST] },
  });
}

/** Le plan d'un voyage terrestre dont le jour EN COURS se passe sous le temps `w` (`TravelPlan.recap`). */
export const voyageSous = (w: Weather) => ({ recap: { days: [{ weather: { id: w, roll: 1 } }] } });

/** Les champs d'état d'un lieu qu'aucun voyage ni tour de campagne ne traverse (`VisionInput`). */
export const AUCUN_VOYAGE = { travelPlan: null, tourDeCampagne: null, compagnieDuGroupe: ID_DE_LA_COMPAGNIE_DU_GROUPE, facing: {} } as const;
