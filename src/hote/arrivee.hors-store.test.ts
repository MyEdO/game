/** L'arrivée du voyage en zones. MyEdO/game#7160, #4411 */
import { beforeEach, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { draineCascade } from '../noyau/cascade.testkit';
import { resetSceneRegistry } from '../noyau/monde/registreDesScenes';
import { type Scene } from '../noyau/monde/scene';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { zonesDeLArrivee } from './arrivee';
import type { Entite } from './elements';
import { projeter } from './projection';
import { emptyScene } from '../noyau/monde/sceneNeuve';

beforeEach(() => resetSceneRegistry());

const scene = (id: string): Scene => {
  const s = emptyScene(id, 6, 6);
  s.entities.push({ id: `entree-${id}`, kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
};
const lire = (es: readonly Entite[]) => es.map((e) => ({ id: e.id, nom: e.nom, lignes: e.elements.map((l) => (l.type === 'ligne' ? l.texte : l.type)) }));

it('dit le lieu, ses services, ceux de même nom en un avec leur nombre, ses départs ; plus rien une fois le récit fermé', () => {
  const { getState } = ouvrirLeBanc();
  const forge = (id: string, label: string) => ({ id: etablissementDeTest(id), kind: { id: 'forgeron' as const }, label });
  getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  getState().chargerLeProjet({ scenes: [scene('depart'), scene('halte')], entryId: 'depart', projet: null, worldMap: {
    id: 'carte', label: 'Carte',
    places: [
      { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'depart' } },
      { id: lieuDeTest('halte'), label: 'Halte', pos: { x: 10, y: 0 }, scene: { id: 'halte' }, prose: 'Une halte.', services: [forge('nord', 'La forge'), forge('sud', 'La forge'), forge('pont', 'La forge du pont')] },
    ],
    routes: [{ id: 'route', a: { id: lieuDeTest('bourg') }, b: { id: lieuDeTest('halte') }, km: 12, modes: ['pied'], perilDie: 0 }],
  } });
  const zones = () => zonesDeLArrivee(getState(), projeter(getState(), 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }));
  expect(zones()).toBeNull();
  getState().partirEnVoyage('route', 'pied');
  draineCascade(getState);
  const z = zones()!;
  expect(lire(z['exploration.lieu'] as Entite[])[0]).toMatchObject({ nom: 'Halte', lignes: ['Sans enceinte', 'Départs', 'Une halte.'] });
  expect(lire(z['escale.services'] as Entite[]).map(({ id, nom }) => ({ id, nom }))).toEqual([{ id: 'service/nord', nom: 'La forge ×2' }, { id: 'service/pont', nom: 'La forge du pont' }]);
  expect(lire(z['escale.departs'] as Entite[])).toEqual([{ id: 'depart/route', nom: 'Bourg', lignes: ['12 km'] }]);
  getState().fenetreFermer('recitDeVoyage');
  expect(zones()).toBeNull();
});
