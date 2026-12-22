/** Les plateaux de combat de Skeggi (`skeggi-projet.json`) et des sites de la Côte (`cote-de-lustrie-projet.json`) : le
 *  groupe et ses adversaires s'y rejoignent, et chaque camp y trouve la place de se poser. MyEdO/game#7460, MyEdO/game#7480 */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { parseProject } from '../../../src/noyau/worldMap';
import { reachableCells } from '../../../src/noyau/mapQC';
import { scenePlanDefects } from '../../../src/noyau/planDefects';
import { dansLaZoneJouable, type Scene } from '../../../src/noyau/monde/scene';
import cote from '../cote-de-lustrie-projet.json';
import skeggi from '../skeggi-projet.json';

/** Les places qu'une rencontre remplit autour d'un camp : une compagnie de douze. */
const PLACES = 12;
/** Les sites de la Côte : ses lieux habités ne portent aucun combat. */
const deLaCote = parseProject(cote);
const sites = deLaCote.scenes.filter((s) => deLaCote.worldMap!.places.some((p) => p.site && p.scene.id === s.id));
const scenes = [...parseProject(skeggi).scenes, ...sites];

const placesPres = (scene: Scene, cases: ReadonlySet<string>, p: { x: number; y: number }) =>
  [...cases].map((k) => k.split(',').map(Number)).filter(([x, y]) => dansLaZoneJouable(scene, x, y) && chebyshev({ x, y }, p) <= 3).length;

describe('Les plateaux de Skeggi et de la Côte', () => {
  it.each(scenes.map((s) => [s.id, s] as const))('%s : un plan sans défaut, deux camps qui se rejoignent à pied', (_id, scene) => {
    const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos;
    const adverse = scene.entryPoints!.adverse;
    const cases = reachableCells(scene, depart);
    expect(scenePlanDefects(scene)).toEqual([]);
    expect(cases.has(`${adverse.x},${adverse.y},0`)).toBe(true);
    expect(placesPres(scene, cases, depart)).toBeGreaterThanOrEqual(PLACES);
    expect(placesPres(scene, cases, adverse)).toBeGreaterThanOrEqual(PLACES);
  });
});
