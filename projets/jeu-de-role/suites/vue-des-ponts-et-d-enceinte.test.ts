import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';
import { lineOfSightCover } from '../../../src/noyau/monde/lineOfSight';
import { heightAt, isWalkable, plafondDe, setTileCollapsed, solSepare } from '../../../src/noyau/monde/scene';
import { computeVisible } from '../../../src/noyau/monde/vision';
import { sceneDeScenarioPosee } from '../../../src/scenes/fixtures/scenesPosees.testkit';

/** #4106, design du lot B : un plancher qui a un dessous bloque le tir et la vue dont le segment, de l'œil de la case du
 *  tireur ou du spectateur, le franchit dans une colonne traversée. Scènes chargées comme le jeu, ponts des navires posés. */
describe('la vue et le tir sur les ponts et l’enceinte des scénarios livrés (#4106)', () => {
  const CAT = catalogueDuBanc();
  const construite = (id: string) => sceneDeScenarioPosee(id, CAT);
  const fluviale = construite('embuscade-fluviale');
  const sousLePont = { x: 4, y: 11, z: 0 };
  const surLePont = { x: 5, y: 11, z: 1 };
  const PLEIN_JOUR = { at: () => 1, ambient: 1 };

  it('embuscade-fluviale : le pont (4,11,1) bloque le tir entre la cale dessous et le pont, dans les deux sens', () => {
    expect(lineOfSightCover(fluviale, sousLePont, surLePont, [], undefined, CAT)).toEqual({ blocked: true, cover: 'totale' });
    expect(lineOfSightCover(fluviale, surLePont, sousLePont, [], undefined, CAT)).toEqual({ blocked: true, cover: 'totale' });
  });

  it('un trou dans le pont (4,11,1) rouvre le tir, celui qui y passe sans y finir compris', () => {
    const troue = setTileCollapsed(fluviale, 4, 11, 1);
    expect(lineOfSightCover(troue, sousLePont, surLePont, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
    expect(lineOfSightCover(troue, surLePont, sousLePont, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
    const [deLAutreBord, auDela] = [{ x: 3, y: 11, z: 1 }, { x: 5, y: 11, z: 0 }];
    expect(lineOfSightCover(fluviale, deLAutreBord, auDela, [], undefined, CAT).blocked).toBe(true);
    expect(lineOfSightCover(troue, deLAutreBord, auDela, [], undefined, CAT).blocked).toBe(false);
  });

  it('embuscade-fluviale : toute paire adjacente que `solSepare` sépare a son tir bloqué, dans les deux sens', () => {
    const { w, h } = fluviale.dimensions;
    const cases = fluviale.layers.flatMap(({ z }) => Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z })))
      .filter((p) => isWalkable(fluviale, p.x, p.y, p.z, undefined, CAT));
    const separees = cases.flatMap((bas) => cases
      .filter((haut) => chebyshev(bas, haut) === 1)
      .filter((haut) => heightAt(fluviale, bas.x, bas.y, bas.z) <= heightAt(fluviale, haut.x, haut.y, haut.z))
      .filter((haut) => solSepare(fluviale, bas, heightAt(fluviale, haut.x, haut.y, haut.z), CAT))
      .map((haut) => [bas, haut] as const));
    expect(separees.length).toBeGreaterThan(0);
    const ouvertes = separees.filter(([bas, haut]) => !lineOfSightCover(fluviale, bas, haut, [], undefined, CAT).blocked || !lineOfSightCover(fluviale, haut, bas, [], undefined, CAT).blocked);
    expect(ouvertes).toEqual([]);
  });

  it('siege-enceinte : le tir du chemin de ronde vers les assaillants au sol reste ouvert', () => {
    const enceinte = construite('siege-enceinte');
    for (const cible of [{ x: 21, y: 15, z: 0 }, { x: 15, y: 5, z: 0 }, { x: 14, y: 32, z: 0 }]) {
      expect(lineOfSightCover(enceinte, { x: 20, y: 38, z: 1 }, cible, [], undefined, CAT), JSON.stringify(cible)).toEqual({ blocked: false, cover: 'none' });
    }
  });

  it('a-bord-de-la-barge : le spectateur sur le pont (4,2,1) ne voit pas la cale (6,2,0) sous le pont, qu’il voit sur le pont', () => {
    const barge = construite('a-bord-de-la-barge');
    const vues = computeVisible(barge, [{ pos: { x: 4, y: 2 }, z: 1, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect([vues.has('5,2,1'), vues.has('6,2,0')]).toEqual([true, false]);
  });

  it('embuscade-fluviale : le spectateur ne voit pas la case sous le pont où il se tient', () => {
    const vues = computeVisible(fluviale, [{ pos: { x: 5, y: 11 }, z: 1, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect([vues.has('4,11,1'), vues.has('5,11,0')]).toEqual([true, false]);
  });

  it('pont-vitrine : du sol à ciel ouvert, le tablier (7,6,1) est en vue ; sous le tablier, aucune case du tablier ne l’est (#5864)', () => {
    const pont = construite('pont-vitrine');
    const tablier = Array.from({ length: 18 }, (_, i) => `${5 + (i % 6)},${6 + Math.floor(i / 6)},1`);
    const voit = (pos: { x: number; y: number }) => computeVisible(pont, [{ pos, z: 0, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect(voit({ x: 7, y: 2 }).has('7,6,1')).toBe(true);
    const dessous = voit({ x: 7, y: 7 });
    expect(dessous.has('9,7,0')).toBe(true);
    expect(tablier.filter((k) => dessous.has(k))).toEqual([]);
  });

  it('a-bord-de-la-caraque : la hune (10,4,2) couvre le pont (10,4,3) posé plus bas sur une couche d’index plus haut ; son spectateur voit le pont au loin, pas à travers son plancher', () => {
    const caraque = construite('a-bord-de-la-caraque');
    expect(plafondDe(caraque, { x: 10, y: 4, z: 3 }, CAT)).toBe(heightAt(caraque, 10, 4, 2));
    const vues = computeVisible(caraque, [{ pos: { x: 10, y: 4 }, z: 2, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect([vues.has('21,4,3'), vues.has('11,4,3')]).toEqual([true, false]);
  });
});
