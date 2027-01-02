import { describe, expect, it } from 'vitest';
import { buildOpaque } from './lineOfSight';
import { cleDuRegard } from './cleDuRegard';
import { type Scene, type SceneEntity } from './scene';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../data/schemas/props.types';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest({ 'props.json': [
  { id: 'armoire', type: 'props', label: 'Armoire', opaque: true, solid: true, volume: { primitives: [] } },
  { id: 'bougie', type: 'props', label: 'Bougie', volume: { primitives: [] } },
  { id: 'cierge', type: 'props', label: 'Cierge', solid: true, volume: { primitives: [] } },
] as unknown as PropData[] });
const personne = (id: string): SceneEntity => ({ id, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 } }) as SceneEntity;
const decor = (id: string): SceneEntity => ({ id, kind: 'prop', decor: { id }, pos: { x: 2, y: 1 } }) as SceneEntity;
const LIEU: Scene = { ...emptyScene('lieu', 5, 4), entities: [personne('garde'), decor('armoire')] };

describe('cleDuRegard (MyEdO/game#8108)', () => {
  it('une personne qui part, une bougie qui se pose, un récit qui change : la même clé, et l’opacité déjà bâtie', () => {
    const sansLeGarde: Scene = { ...LIEU, entities: [LIEU.entities[1], decor('bougie')], encounters: [], triggers: [] };
    expect(cleDuRegard(sansLeGarde, CAT)).toBe(cleDuRegard(LIEU, CAT));
    expect(buildOpaque(sansLeGarde, CAT)).toBe(buildOpaque(LIEU, CAT));
  });

  it('un cierge solide qui se pose, un décor et des drapeaux réécrits à l’identique : la même clé', () => {
    const memes: Scene[] = [
      { ...LIEU, entities: [...LIEU.entities, decor('cierge')] },
      { ...LIEU, entities: structuredClone(LIEU.entities) },
      { ...LIEU, flags: { ...LIEU.flags } },
    ];
    for (const meme of memes) expect(cleDuRegard(meme, CAT)).toBe(cleDuRegard(LIEU, CAT));
  });

  it('au déplacement libre, un cierge solide qui se pose : une autre clé', () => {
    const libre: Scene = { ...LIEU, deplacement: 'libre' };
    expect(cleDuRegard({ ...libre, entities: [...LIEU.entities, decor('cierge')] }, CAT)).not.toBe(cleDuRegard(libre, CAT));
  });

  it('un décor, un drapeau, un mur, une couche ou un champ qui change : une autre clé', () => {
    const autres: Scene[] = [
      { ...LIEU, entities: LIEU.entities.slice(0, 1) },
      { ...LIEU, entities: [LIEU.entities[0], { ...LIEU.entities[1], pos: { x: 3, y: 1 } }] },
      { ...LIEU, flags: { ...LIEU.flags, porte: true } },
      { ...LIEU, walls: [{ x: 1, y: 1, side: 'N' }] },
      { ...LIEU, layers: [...LIEU.layers] },
      { ...LIEU, metresPerTile: 4 },
    ];
    expect(new Set([LIEU, ...autres].map((s) => cleDuRegard(s, CAT))).size).toBe(autres.length + 1);
  });
});
