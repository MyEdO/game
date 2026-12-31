import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeDuDataset } from '../../../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../../../data/schemas/datasets';
import type { PropData } from '../../../data/schemas/props.types';
import { GLYPHES_RESERVES } from '../../../data/schemas/grammaire/carte-ascii';
import { grilleDesMasses } from '../opacite';
import { METRES_PER_LEVEL } from '../relief';
import { emptyScene, type Scene } from '../scene';
import { LIVRE_DE_SCENE } from '../sceneCatalogue.testkit';
import {
  tousLesTerrains, terrainIds, terrainEntree, terrainLabel, terrainWalkable, terrainPriority,
  terrainOpaque, terrainBuilt, terrainSolidHeightM, decorDuTerrain, terrainsElectifs,
  terrainAbsent, estAbsent, terrainHorsGrille, terrainDeCoque, glypheDe, terrainsAvecGlyphe, terrainStopsOrdonnes,
} from './index';

type TerrainDeTest = EntreeVivante<EntreeDuDataset<'terrains'>>;

const terrain = (id: string, champs: Partial<TerrainDeTest> = {}): TerrainDeTest => ({
  id,
  type: 'terrains',
  label: id,
  maison: 'Terrain du banc',
  swatch: '#446633',
  stops: {},
  walkable: false,
  priority: 0,
  ...champs,
});
const sansTerrain = catalogueDeTest({});
const essences = ['ornement-a', 'ornement-b', 'ornement-c'].map((id) =>
  idDeFixtureSousCatalogue('prop', id, undefined, sansTerrain),
);
const herbe = terrain('herbe', { label: 'Herbe', walkable: true, ascii: 'h' });
const pave = terrain('pave', { label: 'Pavé', walkable: true, priority: 4, ascii: 'p' });
const vide = terrain('vide', { absence: true });
const mur = terrain('mur', { bordDuMonde: true, opaque: true, built: true, solidHeightM: 2 });
const bois = terrain('bois', { overlayProps: essences });
const eau = terrain('eau');
const coque = terrain('coque', { coqueDeNavire: true });
const terrains = [herbe, pave, vide, mur, bois, eau, coque];
const cat = catalogueDeTest({ 'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'], 'terrains.json': terrains });

describe('lectures des terrains', () => {
  it('énumère les entrées dans l’ordre du catalogue fourni', () => {
    expect(tousLesTerrains(cat)).toEqual(terrains);
    expect(terrainIds(cat)).toEqual(terrains.map((entree) => entree.id));
    expect(terrainEntree('herbe', cat)).toEqual(herbe);
    expect(terrainLabel('herbe', cat)).toBe('Herbe');
    expect(terrainPriority('pave', cat)).toBeGreaterThan(terrainPriority('herbe', cat));
    expect(terrainWalkable('herbe', cat)).toBe(true);
    expect(terrainWalkable('eau', cat)).toBe(false);
  });

  it('un id inconnu est infranchissable, transparent, sans bloc ni décor', () => {
    const id = 'terrain-inconnu';
    expect(terrainEntree(id, cat)).toBeUndefined();
    expect(() => terrainLabel(id, cat)).toThrow(id);
    expect(terrainWalkable(id, cat)).toBe(false);
    expect(terrainOpaque(id, cat)).toBe(false);
    expect(terrainBuilt(id, cat)).toBe(false);
    expect(terrainSolidHeightM(id, cat)).toBe(0);
    expect(decorDuTerrain(id, 0, 0, 0, cat)).toBeUndefined();
  });

  it('le bord est opaque, bâti et plein', () => {
    const bord = terrainHorsGrille(cat);
    expect(terrainOpaque(bord, cat)).toBe(true);
    expect(terrainBuilt(bord, cat)).toBe(true);
    expect(terrainSolidHeightM(bord, cat)).toBe(2);
  });

  it('recalcule les rôles, les terrains électifs et la légende pour un autre catalogue', () => {
    const autre = catalogueDeTest({ 'terrains.json': [
      { ...herbe, ascii: '§' }, pave, terrain('vide'), terrain('mur'), bois,
      { ...eau, absence: true }, terrain('roche', { bordDuMonde: true }), terrain('coque'), terrain('cale', { coqueDeNavire: true }),
    ] });
    expect(terrainAbsent(cat)).toBe('vide');
    expect(terrainHorsGrille(cat)).toBe('mur');
    expect(terrainAbsent(autre)).toBe('eau');
    expect(terrainHorsGrille(autre)).toBe('roche');
    expect(terrainDeCoque(cat)).toBe('coque');
    expect(terrainDeCoque(autre)).toBe('cale');
    expect(terrainAbsent(cat)).toBe('vide');
    expect(terrainHorsGrille(cat)).toBe('mur');
    expect(estAbsent('eau', autre)).toBe(true);
    expect(estAbsent('vide', autre)).toBe(false);
    expect(estAbsent('', autre)).toBe(false);
    expect(terrainsElectifs(cat).map((entree) => entree.id)).toEqual(['herbe', 'pave', 'bois', 'eau']);
    expect(terrainsElectifs(autre).map((entree) => entree.id)).toEqual(['herbe', 'pave', 'vide', 'mur', 'bois', 'coque']);
    expect(glypheDe('herbe', autre)).toBe('§');
    expect(glypheDe('eau', autre)).toBeUndefined();
    expect(terrainsAvecGlyphe(autre)).toEqual({ '§': 'herbe', p: 'pave' });
    expect(terrainsAvecGlyphe(cat)).toEqual({ h: 'herbe', p: 'pave' });
    for (const ch of Object.keys(terrainsAvecGlyphe(autre))) expect(GLYPHES_RESERVES.has(ch)).toBe(false);
  });

  it('un catalogue sans porteur d’un rôle lève en nommant ce rôle', () => {
    expect(() => terrainAbsent(sansTerrain)).toThrow(/absence.*0 entrée/s);
    expect(() => terrainHorsGrille(sansTerrain)).toThrow(/bordDuMonde.*0 entrée/s);
    expect(() => terrainDeCoque(sansTerrain)).toThrow(/coqueDeNavire.*0 entrée/s);
  });
});

describe('décor posé par le terrain', () => {
  const cases = Array.from({ length: 20 * 20 }, (_, i) => [i % 20, Math.floor(i / 20), i % 2] as const);

  it('chaque case pose une essence du terrain, à un cap cardinal, de façon stable', () => {
    const lire = () => cases.map(([x, y, z]) => decorDuTerrain('bois', x, y, z, cat)!);
    const decors = lire();
    expect(new Set(decors.map((d) => d.prop))).toEqual(new Set(essences));
    expect(new Set(decors.map((d) => d.cap))).toEqual(new Set(['N', 'E', 'S', 'O']));
    expect(lire()).toEqual(decors);
  });

  it('l’essence ne se répète pas à la période quatre le long d’une rangée', () => {
    const paires = Array.from({ length: 40 * 6 }, (_, i) => [i % 6, Math.floor(i / 6)] as const);
    const egales = paires.filter(([x, y]) =>
      decorDuTerrain('bois', x, y, 0, cat)!.prop === decorDuTerrain('bois', x + 4, y, 0, cat)!.prop,
    );
    expect(egales.length / paires.length).toBeLessThan(0.5);
    expect(decorDuTerrain('herbe', 3, 4, 0, cat)).toBeUndefined();
  });
});

describe('masses opaques', () => {
  it('une même scène change de masses quand le sol et le décor changent de catalogue', () => {
    const base = emptyScene('opacite-banc', 2, 1, cat);
    const scene: Scene = {
      ...base,
      layers: [{ ...base.layers[0], tiles: ['herbe', 'pave'] }],
      entities: [{ id: 'paravent-du-banc', kind: 'prop', pos: { x: 1, y: 0 }, decor: { id: 'paravent' } }],
    };
    const paravent: PropData = {
      id: 'paravent',
      type: 'props',
      label: 'Paravent du banc',
      opaque: true,
      volume: { capIdentite: 'S', primitives: [] },
    };
    const a = catalogueDeTest({ 'terrains.json': [herbe, pave], 'props.json': [paravent] });
    const b = catalogueDeTest({
      'terrains.json': [{ ...herbe, opaque: true, solidHeightM: 3 }, pave],
      'props.json': [{ ...paravent, opaque: false }],
    });
    const grilleA = grilleDesMasses(scene, a);
    expect(grilleDesMasses(scene, a)).toBe(grilleA);
    expect([...grilleA.masses]).toEqual([undefined, [[-Infinity, METRES_PER_LEVEL]]]);
    const grilleB = grilleDesMasses(scene, b);
    expect([...grilleB.masses]).toEqual([[[-Infinity, 3]], undefined]);
    expect(grilleDesMasses(scene, a)).toEqual(grilleA);
  });
});

describe('rampe d’un terrain', () => {
  it('trie les arrêts par offset croissant', () => {
    expect(terrainStopsOrdonnes({ '100%': '#ffffff', '0%': '#000000', '45%': '#808080' })).toEqual([
      ['0%', '#000000'], ['45%', '#808080'], ['100%', '#ffffff'],
    ]);
  });
});
