/** Le banc des événements de mer : un navire, sa carte, ses vivres. */
import { idsDeTest } from './engine/idsDeTest.testkit';
import { beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './noyau/banc.testkit';
import { tousLesHerosDeScenario } from './scenes/test-scenarios/_heros';
import { seedBattleRng } from './noyau/battleRng';
import type { WorldMap } from './noyau/worldMap';
import { catalogueDeTest, livreDe } from './data/schemas/catalogue/catalogueDeTest.testkit';
import type { SeaEventDef } from './engine/seaVoyage';
import { type Flow } from './engine/flowCore';
import { mecaniqueDe } from './data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from './data/schemas/grammaire/mecanique/regimes';
import { lotsDeCale } from './engine/caleDeTest.testkit';
import { lieuDeTest } from './engine/lieuDeTest.testkit';
import { avecLaPosition } from './noyau/compagnies';
import { moralDeTest } from './engine/moralDeTest.testkit';
import { emptyScene } from './noyau/monde/sceneNeuve';

/** Une op de navire ne s'exprime que dans la famille mécanique de scène. #5663 */
export const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;

export const seaEvents = catalogueDuBanc()['sea-events.json'];

export let banc: Banc;
export const get = () => banc.getState();
export const set: Banc['setState'] = (e) => banc.setState(e);

export function poserLesEvenements(
  table: 'boardEvents' | 'portEvents',
  entrees: (Omit<SeaEventDef, 'consequence'> & { consequence?: Flow })[],
): void {
  const cat = get().catalogue;
  const doc = cat['sea-events.json'];
  banc.recomposer(catalogueDeTest({
    ...livreDe(cat),
    'sea-events.json': { ...doc, [table]: { ...doc[table], entries: entrees as SeaEventDef[] } },
  }));
}

export const carte: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

export function etatFrais(): void {
  seedBattleRng(1);
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: carte, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), travelPlan: null, pendingCascade: null, suspendedCascades: [],
    flags: {}, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }] },
  });
}

export const FRAIS = 'nourriture-courses-journee', PRESERVEE = 'ration-nourriture-preservee', BISCUITS = 'ration-biscuits-de-mer';
export const vivres = (v: Record<string, number>) => lotsDeCale(v, get().gameTime);

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc(); });
}
