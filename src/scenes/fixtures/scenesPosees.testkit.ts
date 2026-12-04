import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { poserLesNavires } from '../../noyau/planDeNavire';
import type { Scene } from '../../noyau/monde/scene';
import { testScenarios } from '../test-scenarios';

/** La scène du scénario de test `id`, construite sur le catalogue `cat`, ses ponts posés (`poserLesNavires`) comme au
 *  chargement. */
export function sceneDeScenarioPosee(id: string, cat: Catalogue): Scene {
  return poserLesNavires(testScenarios.find((s) => s.id === id)!.construire(idsDeTest, cat).scene, cat);
}
