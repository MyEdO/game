import { describe, it, expect } from 'vitest';
import { isWalkable, tileAt, heightAt, layerTiles, normalizeAmbiance, isIndoor } from './scene';
import { surfaceLink, piedDeLArete } from './escalade';
import { evalCondition } from '../../engine/conditionsDuFlux';
import type { Scene } from './scene';
import type { Terrain } from '../../data/schemas/defs-scenes/scene';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, terrainDeTest } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('pave', { built: true }), terrainDeTest('eau', { walkable: false })],
});

describe('evalCondition flag — conditions de flag (triggers + dialogues, source unique)', () => {
  const ok = (expr: string, flags: Record<string, boolean>) => evalCondition({ kind: 'flag', expr }, { flags, gameTime: 0 });
  it('flag simple + négation', () => {
    expect(ok('a', { a: true })).toBe(true);
    expect(ok('a', {})).toBe(false);
    expect(ok('!a', {})).toBe(true);
    expect(ok('!a', { a: true })).toBe(false);
  });
  it('flags composés = ET (« v1,!v2 »), pour enchaîner des étapes (ex. vagues d’arène)', () => {
    expect(ok('v1,!v2', { v1: true })).toBe(true); // v1 fait, v2 pas encore
    expect(ok('v1,!v2', { v1: true, v2: true })).toBe(false); // v2 fait → masqué
    expect(ok('v1,!v2', {})).toBe(false); // v1 pas encore
    expect(ok(' v1 , !v2 ', { v1: true })).toBe(true); // tolère les espaces
  });
});

describe('scene + terrain registre', () => {
  it('isWalkable suit le registre terrain', () => {
    const s = emptyScene('scene-test', 3, 3, CAT); // rempli d'herbe
    s.layers[0].tiles[0] = 'pave';
    s.layers[0].tiles[1] = 'eau';
    expect(isWalkable(s, 0, 0, undefined, undefined, CAT)).toBe(true); // pave
    expect(isWalkable(s, 1, 0, undefined, undefined, CAT)).toBe(false); // eau
  });
  it('hors-grille → mur (bloqué)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    expect(tileAt(s, -1, 0, undefined, CAT)).toBe('mur');
    expect(isWalkable(s, -1, 0, undefined, undefined, CAT)).toBe(false);
  });
  it('layerTiles rend la grille de la couche z (repli 1ʳᵉ couche si z absent)', () => {
    const s = emptyScene('scene-test', 2, 1, CAT);
    s.layers.push({ z: 1, tiles: ['plancher', 'vide'] as Terrain[] });
    expect(layerTiles(s, 1)[0]).toBe('plancher');
    expect(layerTiles(s, 9)[0]).toBe('herbe'); // couche inexistante → repli 1ʳᵉ couche (comme tileAt)
    expect(tileAt(s, 1, 0, 1, CAT)).toBe('vide');
    expect(isWalkable(s, 0, 0, 1, undefined, CAT)).toBe(true); // plancher marchable à l'étage
    expect(isWalkable(s, 1, 0, 1, undefined, CAT)).toBe(false); // « vide » d'étage : rien à fouler
  });
});

describe('relief — heightAt (hauteur métrique par case, ex-élévation)', () => {
  it('heightAt = 0 par défaut (pas de tableau height)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    expect(heightAt(s, 1, 1)).toBe(0);
  });
  it('heightAt lit Layer.height[y*w+x] (surélévation + contrebas, en MÈTRES)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].height = new Array(9).fill(0);
    s.layers[0].height![1 * 3 + 1] = 4; // muret / surface surélevée à 4 m
    s.layers[0].height![2 * 3 + 0] = -1.5; // fosse à −1,5 m
    expect(heightAt(s, 1, 1)).toBe(4);
    expect(heightAt(s, 0, 2)).toBe(-1.5);
    expect(heightAt(s, 0, 0)).toBe(0);
  });
  it('heightAt hors-grille → 0 (pas de débordement)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].height = new Array(9).fill(3);
    expect(heightAt(s, -1, 0)).toBe(0);
    expect(heightAt(s, 3, 0)).toBe(0);
  });
  it('heightAt respecte la couche z (couche manquante → repli 1ʳᵉ couche, comme tileAt)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].height = new Array(9).fill(2);
    expect(heightAt(s, 1, 1, 0)).toBe(2);
    expect(heightAt(s, 1, 1, 5)).toBe(2); // repli 1ʳᵉ couche
  });
});

describe('surfaceLink — auto-connexion des surfaces voisines (flat/ramp/cliff)', () => {
  it('classe le lien 4-voisin selon |Δhauteur| vs STEP_MAX (1 m) ; drop = hauteur de b − a', () => {
    const s = emptyScene('scene-test', 4, 1, CAT);
    s.layers[0].height = [0, 1, 2.5, 2.5];
    expect(surfaceLink(s, { x: 2, y: 0 }, { x: 3, y: 0 })).toEqual({ grade: 'flat', drop: 0 }); // 2,5 → 2,5
    expect(surfaceLink(s, { x: 0, y: 0 }, { x: 1, y: 0 })).toEqual({ grade: 'ramp', drop: 1 }); // 0 → 1 (= STEP_MAX)
    expect(surfaceLink(s, { x: 1, y: 0 }, { x: 2, y: 0 })).toEqual({ grade: 'cliff', drop: 1.5 }); // 1 → 2,5
    expect(surfaceLink(s, { x: 0, y: 0 }, { x: 2, y: 0 })).toBeNull(); // non 4-adjacentes
  });
});

describe('ambiance — intérieur vs extérieur (jour/nuit vient de l’horloge, #T1c)', () => {
  it('normalizeAmbiance : interieur conservé ; exterieur/undefined → exterieur', () => {
    expect(normalizeAmbiance('interieur')).toBe('interieur');
    expect(normalizeAmbiance('exterieur')).toBe('exterieur');
    expect(normalizeAmbiance(undefined)).toBe('exterieur');
  });
  it('isIndoor', () => {
    expect(isIndoor({ ambiance: 'interieur' } as Scene)).toBe(true);
    expect(isIndoor({ ambiance: 'exterieur' } as Scene)).toBe(false);
    expect(isIndoor({ ambiance: undefined } as Scene)).toBe(false);
  });
});

describe('le pied d’une arête', () => {
  it('se dresse de la plus basse des deux cases qu’elle sépare ; une diagonale ou un bord de carte, de sa case', () => {
    const s = emptyScene('pied', 3, 3, CAT);
    s.layers[0].height = [0, 0, 0, 0, 2, 0, 0, 0, 0]; // une marche de volée à 2 m au centre
    expect(piedDeLArete(s, { x: 1, y: 1, side: 'E' }, CAT), 'contre la marche, sur le sol d’en bas').toBe(0);
    expect(piedDeLArete(s, { x: 1, y: 1, side: 'N' }, CAT)).toBe(0);
    expect(piedDeLArete(s, { x: 0, y: 1, side: 'E' }, CAT), 'vu de l’autre case').toBe(0);
    expect(piedDeLArete(s, { x: 1, y: 1, side: '\\' }, CAT), 'une diagonale, dans sa case').toBe(2);
    s.layers[0].height = [0, 3, 0, 0, 0, 0, 0, 0, 0];
    expect(piedDeLArete(s, { x: 1, y: 0, side: 'N' }, CAT), 'au bord de la carte, sa case').toBe(3);
  });

  it('au pourtour d’un étage, du plancher de l’étage : une case sans sol à côté ne compte pas', () => {
    const s = emptyScene('pied', 3, 1, CAT);
    s.layers.push({ z: 1, tiles: ['vide', 'plancher', 'vide'], height: [0, 4, 0] });
    expect(piedDeLArete(s, { x: 1, y: 0, side: 'E', z: 1 }, CAT), 'le vide à l’est').toBe(4);
    expect(piedDeLArete(s, { x: 0, y: 0, side: 'E', z: 1 }, CAT), 'le vide est sa propre case').toBe(4);
  });

  it('au bord d’une trémie, sans sol de part et d’autre, du plus bas plancher de son étage', () => {
    const s = emptyScene('pied', 3, 2, CAT);
    s.layers.push({ z: 1, tiles: ['plancher', 'plancher', 'plancher', 'vide', 'vide', 'vide'], height: [4, 5, 4, 0, 0, 0] });
    expect(piedDeLArete(s, { x: 0, y: 2, side: 'N', z: 1 }, CAT), 'le pourtour au-dessus de la trémie').toBe(4);
    expect(piedDeLArete(s, { x: 0, y: 1, side: 'E', z: 1 }, CAT), 'la cloison dans la trémie').toBe(4);
  });
});
