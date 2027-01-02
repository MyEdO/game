/** Les plateaux de combat de Lustrie (`skeggi-projet.json`) : le groupe et ses adversaires s'y rejoignent, et chaque camp y
 *  trouve la place de se poser. MyEdO/game#7460, MyEdO/game#7480 */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { parseProject } from '../../../src/noyau/documentDeProjet';
import { reachableCells } from '../../../src/noyau/mapQC';
import { scenePlanDefects } from '../../../src/noyau/planDefects';
import { dansLaZoneJouable, type Scene } from '../../../src/noyau/monde/scene';
import { CATALOGUE } from '../skeggi';
import skeggi from '../skeggi-projet.json';

/** Les places qu'une rencontre remplit autour d'un camp : une compagnie de douze. */
const PLACES = 12;
const { scenes } = parseProject(skeggi, CATALOGUE);
/** Les plateaux d'une rencontre : un intérieur ne porte aucun camp adverse. */
const plateaux = scenes.filter((s) => s.entryPoints?.adverse);

const placesPres = (scene: Scene, cases: ReadonlySet<string>, p: { x: number; y: number }) =>
  [...cases].map((k) => k.split(',').map(Number)).filter(([x, y]) => dansLaZoneJouable(scene, x, y) && chebyshev({ x, y }, p) <= 3).length;

describe('Les plateaux de Lustrie', () => {
  it.each(scenes.map((s) => [s.id, s] as const))('%s : un plan sans défaut', (_id, scene) => {
    expect(scenePlanDefects(scene)).toEqual([]);
  });

  it.each(plateaux.map((s) => [s.id, s] as const))('%s : deux camps qui se rejoignent à pied', (_id, scene) => {
    const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos;
    const adverse = scene.entryPoints!.adverse;
    const cases = reachableCells(scene, depart);
    expect(cases.has(`${adverse.x},${adverse.y},0`)).toBe(true);
    expect(placesPres(scene, cases, depart)).toBeGreaterThanOrEqual(PLACES);
    expect(placesPres(scene, cases, adverse)).toBeGreaterThanOrEqual(PLACES);
  });
});
