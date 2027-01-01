/** L'Échelon et l'environnement que lit une Condition sont ceux de la scène ouverte, tant que la compagnie n'a pas quitté
 *  son lieu. LDB 08 l.9 */
import { expect, it } from 'vitest';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { ouvrirLeBanc } from './banc.testkit';
import { condCtx } from './bourseFlow';
import { testScene } from '../scenes/scene.testkit';
import type { PlaceService, WorldMap } from './worldMap';

it('l’établissement de la scène ouverte donne son Échelon ; ailleurs, en route et dans un autre lieu, aucun', () => {
  const banc = ouvrirLeBanc();
  const etablissement = (id: string, echelon?: PlaceService['echelon']): PlaceService => ({ id: etablissementDeTest(id), kind: { id: 'auberge' }, scene: { id: `scene-${id}` }, echelon });
  const services = [etablissement('taverne'), etablissement('salon', 'or')];
  const lieu = (id: string) => ({ id: lieuDeTest(id), label: id, scene: { id: `place-${id}` }, ...(id === 'bourg' ? { services } : {}) });
  banc.setState({ worldMap: { places: [lieu('bourg'), lieu('port')], routes: [] } as unknown as WorldMap });
  const lu = (position: string | null, scene: string) => {
    banc.setState({
      scene: { ...testScene(), id: scene, environment: 'rural' },
      compagnies: banc.getState().compagnies.map((c) => (c.id === ID_DE_LA_COMPAGNIE_DU_GROUPE ? { ...c, position: position === null ? null : { lieu: lieuDeTest(position) } } : c)),
    });
    const monde = condCtx(banc.getState).monde;
    return [monde?.echelonDuLieu, monde?.environnement];
  };
  expect(lu('bourg', 'scene-salon')).toEqual(['or', 'rural']);
  expect(lu('bourg', 'scene-taverne')).toEqual([undefined, 'rural']);
  expect(lu(null, 'scene-salon'), 'en route').toEqual([undefined, undefined]);
  expect(lu('port', 'scene-salon'), 'arrivé ailleurs').toEqual([undefined, undefined]);
  expect(lu(null, 'peripetie'), 'une péripétie de la route se lit').toEqual([undefined, 'rural']);
});
