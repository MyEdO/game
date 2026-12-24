import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../../../src/noyau/banc.testkit';
import { lineOfSightCover } from '../../../src/noyau/monde/lineOfSight';
import { heightAt, isWalkable, plafondDe, setTileCollapsed, solSepare } from '../../../src/noyau/monde/scene';
import { computeLightField, computeVisible } from '../../../src/noyau/monde/vision';
import { discTiles } from '../../../src/noyau/monde/zones';
import { sceneDeScenarioPosee } from '../../../src/scenes/fixtures/scenesPosees.testkit';
import { testScenarios } from '../../../src/scenes/test-scenarios';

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

  it('un trou dans le pont rouvre le tir : (4,11,1) celui de la cale dessous, (5,10,1) celui qui y passe sans y finir', () => {
    const troue = setTileCollapsed(fluviale, 4, 11, 1);
    expect(lineOfSightCover(troue, sousLePont, surLePont, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
    expect(lineOfSightCover(troue, surLePont, sousLePont, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
    const [deLAutreBord, auDela] = [{ x: 5, y: 11, z: 1 }, { x: 5, y: 9, z: 0 }];
    expect(lineOfSightCover(fluviale, deLAutreBord, auDela, [], undefined, CAT).blocked).toBe(true);
    expect(lineOfSightCover(setTileCollapsed(fluviale, 5, 10, 1), deLAutreBord, auDela, [], undefined, CAT).blocked).toBe(false);
  });

  it('sur toute scène de test à étages, toute paire adjacente que `solSepare` sépare a son tir bloqué, dans les deux sens (#6106)', () => {
    let separees = 0;
    const ouvertes: string[] = [];
    for (const { id } of testScenarios) {
      const scene = construite(id);
      if (scene.deplacement === 'libre' || scene.layers.length < 2) continue;
      const { w, h } = scene.dimensions;
      const cases = scene.layers.flatMap(({ z }) => Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w), z })))
        .filter((p) => isWalkable(scene, p.x, p.y, p.z, undefined, CAT));
      for (const bas of cases) for (const { z } of scene.layers) {
        for (const { x, y } of discTiles(bas, 1)) {
          const haut = { x, y, z };
          if ((haut.x === bas.x && haut.y === bas.y) || !isWalkable(scene, haut.x, haut.y, haut.z, undefined, CAT)) continue;
          const hHaut = heightAt(scene, haut.x, haut.y, haut.z);
          if (heightAt(scene, bas.x, bas.y, bas.z) > hHaut || !solSepare(scene, bas, hHaut, CAT)) continue;
          separees++;
          for (const [de, vers] of [[bas, haut], [haut, bas]]) if (!lineOfSightCover(scene, de, vers, [], undefined, CAT).blocked) ouvertes.push(`${id} ${JSON.stringify(de)} → ${JSON.stringify(vers)}`);
        }
      }
    }
    expect(separees).toBeGreaterThan(0);
    expect(ouvertes).toEqual([]);
  });

  it('embuscade-fluviale : de la rive (6,0,0), le pont pirate (6,3,1) se tire et se voit : le mur de cale s’arrête sous le pont (#5834)', () => {
    const [rive, pont] = [{ x: 6, y: 0, z: 0 }, { x: 6, y: 3, z: 1 }];
    expect(lineOfSightCover(fluviale, rive, pont, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
    expect(computeVisible(fluviale, [{ pos: rive, z: 0, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT).has('6,3,1')).toBe(true);
  });

  it('opera : une flamme sur l’estrade (2,13,0) n’éclaire pas le parterre (4,13,0) sous le balcon (#5843)', () => {
    const { sourceLit } = computeLightField(construite('opera'), 0, [{ pos: { x: 2, y: 13 }, z: 0, radiusTiles: 6 }], [], undefined, CAT);
    expect([sourceLit!.has('1,13,0'), sourceLit!.has('4,13,0')]).toEqual([true, false]);
  });

  it('siege-enceinte : le tir du chemin de ronde vers les assaillants au sol reste ouvert', () => {
    const enceinte = construite('siege-enceinte');
    for (const cible of [{ x: 21, y: 15, z: 0 }, { x: 15, y: 5, z: 0 }, { x: 14, y: 32, z: 0 }]) {
      expect(lineOfSightCover(enceinte, { x: 20, y: 38, z: 1 }, cible, [], undefined, CAT), JSON.stringify(cible)).toEqual({ blocked: false, cover: 'none' });
    }
  });

  it('a-bord-de-la-barge : le spectateur sur le pont (6,2,1) voit le pont (7,2,1), pas la cale dessous, ni le pont (5,2,1) derrière la cloison du pont', () => {
    const barge = construite('a-bord-de-la-barge');
    const vues = computeVisible(barge, [{ pos: { x: 6, y: 2 }, z: 1, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect([vues.has('7,2,1'), vues.has('7,2,0'), vues.has('5,2,1')]).toEqual([true, false, false]);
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

  it('pont-vitrine : la rampe du tablier (2 m) arrête le tir et la vue d’un bord à l’autre ; on la gravit et on monte celle du quai à découvert (#5834)', () => {
    const pont = construite('pont-vitrine');
    for (const [a, b, ouvert] of [[[0, 7], [15, 7], false], [[0, 7], [4, 7], true], [[0, 11], [15, 11], true]] as const)
      for (const [[x, y], [vx, vy]] of [[a, b], [b, a]]) {
        const de = { x, y, z: 0 };
        const vue = computeVisible(pont, [{ pos: de, z: 0, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT).has(`${vx},${vy},0`);
        expect([!lineOfSightCover(pont, de, { x: vx, y: vy, z: 0 }, [], undefined, CAT).blocked, vue], `${x},${y} → ${vx},${vy}`).toEqual([ouvert, ouvert]);
      }
  });

  it('a-bord-de-la-caraque : la hune (10,4,2) couvre le pont (10,4,3) posé plus bas sur une couche d’index plus haut ; son spectateur voit le pont au loin, pas à travers son plancher', () => {
    const caraque = construite('a-bord-de-la-caraque');
    expect(plafondDe(caraque, { x: 10, y: 4, z: 3 }, CAT)).toBe(heightAt(caraque, 10, 4, 2));
    const vues = computeVisible(caraque, [{ pos: { x: 10, y: 4 }, z: 2, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT);
    expect([vues.has('21,4,3'), vues.has('11,4,3')]).toEqual([true, false]);
  });

  it('a-bord-de-la-caraque : d’un pont à l’autre de même couche, le mur d’une autre couche arrête le tir et la vue à sa hauteur (#7682)', () => {
    const caraque = construite('a-bord-de-la-caraque'), [de, vers] = [{ x: 16, y: 2, z: 3 }, { x: 15, y: 4, z: 3 }];
    for (const [a, b] of [[de, vers], [vers, de]]) {
      expect(lineOfSightCover(caraque, a, b, [], undefined, CAT)).toEqual({ blocked: true, cover: 'totale' });
      expect(computeVisible(caraque, [{ pos: a, z: a.z, radiusTiles: 30, darkTiles: 0 }], PLEIN_JOUR, undefined, undefined, CAT).has(`${b.x},${b.y},${b.z}`)).toBe(false);
    }
  });
});
