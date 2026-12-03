import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { apparencesDeLOuverture } from '../facades';
import { MISSING_ID } from './missing';
import { edgeAppearance, facadeStructureAppearance, wallApp, wallPartColor } from './structures';
import type { FacadeEdge } from '../facades';
import type { WallSeg } from '../scene';

/**
 * #1180 — `edgeAppearance` est la loi d'apparence d'une ARÊTE du rendu web (`wallGeometry`, `walls.ts`), la règle
 * de l'apparence d'arête du noyau (`apparenceDArete`, `noyau/monde/facades`) résolue en sa def.
 */
function catalogue(face: string, glass: string, label: string) {
  return catalogueDeTest({
    'structureAppearance.json': [
      { id: 'plain', type: 'structureAppearance', kit: 'colombage', label: 'Mur nu', face: '#888888', post: '#222222',
        window: { glass, frame: '#222222', mullion: '#222222' } },
      { id: 'mur-en-bois', type: 'structureAppearance', kit: 'colombage', label, face, post: '#222222' },
      { id: 'mur-en-pierre', type: 'structureAppearance', kit: 'colombage', label: 'Mur en pierre', face: '#333333', post: '#222222' },
    ],
    'props.json': [{ id: 'enseigne-du-banc', type: 'props', label, volume: { capIdentite: 'S', primitives: [] } }],
  });
}

describe('edgeAppearance — la loi d’arête partagée', () => {
  const cat = catalogue('#663311', '#8899aa', 'Étal');
  const facade: FacadeEdge = { bodyId: 'corps', sectionId: 'sud', appearance: 'chapelle', features: [] };
  const arete = (seg: Partial<WallSeg> = {}): WallSeg => ({ x: 0, y: 0, side: 'N', ...seg } as WallSeg);

  it('la façade authorée l’emporte sur l’arête nue', () => {
    expect(edgeAppearance(facade, arete(), cat)).toEqual(facadeStructureAppearance('chapelle', cat));
    expect(edgeAppearance(facade, arete(), cat).face).toBe('#663311');
  });

  it('une structure posée sur le segment l’emporte sur la façade', () => {
    expect(edgeAppearance(facade, arete({ structure: 'mur-en-pierre' }), cat).id).toBe('mur-en-pierre');
    expect(edgeAppearance(facade, arete({ appearance: 'mur-en-bois' }), cat).id).toBe('mur-en-bois');
  });

  it('sans façade, le segment porte son apparence ou le mur nu', () => {
    expect(edgeAppearance(undefined, arete(), cat)).toEqual(wallApp(arete(), cat));
    expect(edgeAppearance(undefined, arete(), cat).id).toBe('plain');
    expect(edgeAppearance(undefined, arete({ structure: 'mur-en-bois' }), cat).id).toBe('mur-en-bois');
    expect(edgeAppearance(undefined, arete(), catalogueDeTest({})).id).toBe(MISSING_ID);
  });

  it('les choix d’ouverture, le panneau et la vitre de repli suivent le même catalogue', () => {
    const autre = catalogue('#338855', '#aabbcc', 'Aux Tilleuls');
    for (const [courant, face, vitre, label] of [
      [cat, '#663311', '#8899aa', 'Étal'],
      [autre, '#338855', '#aabbcc', 'Aux Tilleuls'],
    ] as const) {
      const mur = edgeAppearance(facade, arete(), courant);
      expect(mur.face).toBe(face);
      expect(wallPartColor(mur, 'vitre', courant)).toBe(vitre);
      expect(apparencesDeLOuverture('sign', courant).map(({ label }) => label)).toEqual([label]);
      expect(apparencesDeLOuverture('window-band', courant).find(({ id }) => id === 'mur-en-bois')?.label).toBe(label);
    }
  });
});
