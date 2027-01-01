/** Le voyage des essais. */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { verserEnBourse } from './bourse.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import type { Possession } from '../engine/possession';
import { draineCascade } from './cascade.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

export let banc: Banc;
/** Rouvre le banc à la cadence manuelle. */
export const rouvrirEnManuel = (): void => { banc = ouvrirLeBanc({ cadence: 'manuel' }); };

export const ration = (uid: string): ItemInstance => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });

export const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4,
    ...p,
  }) as Combatant);

/** Les jalons de flux d'une tranche du journal (#7051). */
export const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
/** Le lieu d'arrivée de la carte de test, tel que le journal le désigne. */
export const BOURG_B = { id: lieuDeTest('pb'), nom: 'Bourg B' };

function sceneA(): Scene {
  const s = emptyScene('scene-test', 10, 10);
  s.id = 'lieu-a-scene';
  s.label = 'Village A';
  // Rencontre pour la péripétie d'auteur « brigands » (statblock → pas de dépendance bestiaire).
  return avecRencontres(s, [{
    id: 'enc-test',
    enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
function sceneB(): Scene {
  const s = emptyScene('scene-test', 10, 10);
  s.id = 'lieu-b-scene';
  s.label = 'Bourg B';
  return s;
}

export function map(routePatch: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'carte-test', label: 'Carte de test',
    places: [
      { id: lieuDeTest('pa'), label: 'Village A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
      { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...routePatch }],
  };
}

/** Charge le projet de test (2 scènes + carte) et pose le groupe. La bourse de départ (5 pistoles =
 *  60 sous) vit sur le meneur, seedée après le chargement du projet (#531). */
export function setup(worldMap: WorldMap, party: Combatant[] = [hero({ items: [ration('r1'), ration('r2'), ration('r3')] })], possessions: Possession[] = []) {
  banc.setState({ party });
  banc.getState().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap, projet: null });
  if (possessions.length) banc.setState({ possessions });
  verserEnBourse(banc.getState, banc.setState, party[0].id, { gold: 0, silver: 5, brass: 0 });
}

/** Dort à une halte de nuit : « Dormir » puis déroule la CASCADE séquentielle (lance + valide chaque
 *  jet) s'il y en a une — sinon (rien à influencer) la route a déjà repris. La fin de cascade reprend
 *  le voyage (borne `travelHalt`). */
export function sleepThroughHalt(): void {
  banc.getState().fenetreValider('repos');
  draineCascade(banc.getState);
}

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc(); });
}
