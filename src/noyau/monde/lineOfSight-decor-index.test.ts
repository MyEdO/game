import { describe, it, expect } from 'vitest';
import { lineOfSightCover } from './lineOfSight';
import type { Scene, SceneEntity } from './scene';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, decorBoiteDeTest } from './sceneCatalogue.testkit';

const arbre = { ...decorBoiteDeTest('arbre'), cover: 'imparfaite' as const };
const statue = { ...decorBoiteDeTest('statue'), opaque: true };
const CAT = catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [arbre, statue] });

function scene(w: number, h: number, entities: SceneEntity[]): Scene {
  return {
    id: 's',
    name: 's',
    dimensions: { w, h },
    ambiance: 'jour',
    layers: [{ z: 0, tiles: new Array(w * h).fill('herbe') }],
    entities,
    dialogues: [],
    triggers: [],
    encounters: [],
  } as unknown as Scene;
}
const prop = (id: string, ref: string, x: number, y: number): SceneEntity =>
  ({ id, kind: 'prop', pos: { x, y }, decor: { id: ref }}) as SceneEntity;

describe('index de décor de la Ligne de Vue (mémoïsé par identité de `scene.entities`)', () => {
  it('deux décors sur la MÊME case : le pire couvert décide, quel que soit l’ordre (#3731)', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 2, y: 0 };
    // `arbre` (couvert imparfait, non opaque) et `statue` (opaque, couvert total) dans la même case adjacente à la cible.
    for (const entities of [[prop('a', 'arbre', 1, 0), prop('s', 'statue', 1, 0)], [prop('s', 'statue', 1, 0), prop('a', 'arbre', 1, 0)]])
      expect(lineOfSightCover(scene(3, 1, entities), from, to, [], undefined, CAT)).toEqual({ blocked: false, cover: 'totale' });
  });

  it('NOUVELLE réf `entities` → l’index est rebâti ; l’ancienne réf garde le sien', () => {
    const sc = scene(3, 1, [prop('a', 'arbre', 1, 0)]);
    const from = { x: 0, y: 0 };
    const to = { x: 2, y: 0 };
    expect(lineOfSightCover(sc, from, to, [], undefined, CAT).cover).toBe('imparfaite');
    const sc2 = { ...sc, entities: [prop('s', 'statue', 1, 0)] } as Scene;
    expect(lineOfSightCover(sc2, from, to, [], undefined, CAT).cover).toBe('totale');
    expect(lineOfSightCover(sc, from, to, [], undefined, CAT).cover).toBe('imparfaite');
  });

  it('la même référence d’entités garde le couvert du catalogue qui la juge', () => {
    const sc = scene(3, 1, [prop('s', 'statue', 1, 0)]);
    const autre = catalogueDeTest({ ...livreDe(CAT), 'props.json': [{ ...statue, opaque: false }] });
    const couvert = (cat: typeof CAT) => lineOfSightCover(sc, { x: 0, y: 0 }, { x: 2, y: 0 }, [], undefined, cat).cover;
    expect([couvert(CAT), couvert(autre), couvert(CAT)]).toEqual(['totale', 'none', 'totale']);
  });
});
