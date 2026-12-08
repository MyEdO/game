/**
 * Les engins de siège posés sur le plateau des pions (MyEdO/game#6522) : la projection sert le dessin entier (`vues`) de
 * chaque engin posé, à son cap, sous le centre de son empreinte, et le plateau le montre lui-même, son pion réduit à son jeton.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { cadreDeLEmpreinte } from '../../src/data/schemas/grammaire/svg';
import { terrainDeLaScene } from '../../src/hote/projection';
import { emptyScene, type Scene } from '../../src/noyau';

describe('un engin de siège posé et dessiné (MyEdO/game#6522)', () => {
  /** Chaque engin, d'empreinte 2, porte une vue d'épreuve, à chaque cap, au cadre de son empreinte. */
  poserLeDataset('siegeEngines', (livre) => livre.map((e) => {
    const { x, y, largeur, hauteur } = cadreDeLEmpreinte(2);
    const svg = (cap: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${largeur} ${hauteur}"><path class="vue-d-epreuve-${cap}" d="M0,0L10,10"/></svg>`;
    return { ...e, siegeFootprint: 2, vues: { S: svg('S'), N: svg('N') }, sommetDesVues: y / 2 };
  }));

  it('se dessine par le plateau, à son cap, sous le centre de son empreinte', () => {
    const scene: Scene = { ...emptyScene('engin-d-epreuve', 6, 6), entities: [{ id: 'piece', kind: 'personnage', engin: { id: collectionDuCatalogue('siegeEngines', catalogueDuProcessus())[0].id }, pos: { x: 2, y: 1 }, facing: 'O' }] };
    const terrain = terrainDeLaScene(scene);
    expect(terrain.parLeMonde).toEqual(['piece']);
    expect(terrain.coques).toEqual([expect.objectContaining({ id: 'piece', centre: [2.5, 1.5], dessin: { svg: expect.stringContaining('vue-d-epreuve-N'), miroir: true } })]);
  });
});
