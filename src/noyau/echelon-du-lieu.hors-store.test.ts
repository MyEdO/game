/** L'Échelon que lit une Condition est celui de l'établissement dont la scène est ouverte. LDB 08 l.9 */
import { expect, it } from 'vitest';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { condCtx } from './bourseFlow';
import { testScene } from '../scenes/test-fixture';
import type { PlaceService, WorldMap } from './worldMap';

it('l’établissement de la scène ouverte donne son Échelon ; ailleurs, aucun', () => {
  const banc = ouvrirLeBanc();
  const etablissement = (id: string, echelon?: PlaceService['echelon']): PlaceService => ({ id: etablissementDeTest(id), kind: { id: 'auberge' }, scene: { id: `scene-${id}` }, echelon });
  const services = [etablissement('taverne'), etablissement('salon', 'or')];
  banc.setState({ worldMap: { places: [{ id: lieuDeTest('bourg'), label: 'Bourg', services }], routes: [] } as unknown as WorldMap });
  const echelonDans = (id: string) => { banc.setState({ scene: { ...testScene(), id } }); return condCtx(banc.getState).monde?.echelonDuLieu; };
  expect(['scene-salon', 'scene-taverne', 'la-rue'].map(echelonDans)).toEqual(['or', undefined, undefined]);
});
