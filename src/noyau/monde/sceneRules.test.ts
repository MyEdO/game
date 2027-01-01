import { describe, it, expect } from 'vitest';
import { catalogueDeTest, NAVIGATION_DE_TEST } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { CHARRETTE_A_PONT, CHARRETTE_SOLIDE, LIVRE_DES_REGLES_DE_SCENE } from './sceneRulesCatalogue.testkit';
import { sceneIsDark, entityBlockedAt } from './sceneRules';
import { Scene, SceneEntity, isWalkable } from './scene';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest(LIVRE_DES_REGLES_DE_SCENE);

const DAY = 12 * 60;   // midi (clair)
const NIGHT = 23 * 60; // nuit (obscurité)

describe('sceneIsDark — la nuit de la scène sans niveau de lumière posé, par l’horloge (#T1c)', () => {
  it('extérieur : obscur la nuit, pas le jour', () => {
    expect(sceneIsDark({ ambiance: 'exterieur' }, NIGHT)).toBe(true);
    expect(sceneIsDark({ ambiance: 'exterieur' }, DAY)).toBe(false);
  });
  it('intérieur, même de nuit → jamais obscur (éclairé)', () => {
    expect(sceneIsDark({ ambiance: 'interieur' }, NIGHT)).toBe(false);
  });
});

describe('entityBlockedAt — empreinte multi-cases des décors', () => {
  const cart: SceneEntity = { id: 'c', kind: 'prop', pos: { x: 3, y: 2 }, decor: { id: 'charrette' } } as SceneEntity; // 2×1 dérivé de sa recette volumique, cap par défaut ; `solid`
  const puddle: SceneEntity = { id: 'b', kind: 'prop', pos: { x: 0, y: 0 }, decor: { id: 'mare-sang' } } as SceneEntity; // 1×1, type passable (au sol)
  const scene = { entities: [cart, puddle] } as unknown as Scene;
  it('bloque toutes les cases de l’empreinte (charrette 2×1)', () => {
    expect(entityBlockedAt(scene, 3, 2, 0, CAT)).toBe(true);
    expect(entityBlockedAt(scene, 4, 2, 0, CAT)).toBe(true);
  });
  it('ne bloque pas hors empreinte', () => {
    expect(entityBlockedAt(scene, 5, 2, 0, CAT)).toBe(false);
    expect(entityBlockedAt(scene, 3, 3, 0, CAT)).toBe(false);
  });
  it('décor sans empreinte déclarée, ni solide ni interactif, ne bloque pas', () => {
    expect(entityBlockedAt(scene, 0, 0, 0, CAT)).toBe(false);
  });
  it('un changement de type déplace l’empreinte IMMÉDIATEMENT — elle vient du catalogue, pas de l’instance', () => {
    const sc2 = { entities: [{ ...cart, decor: { id: 'tente' } }] } as unknown as Scene; // tente 2×2
    expect(entityBlockedAt(sc2, 4, 3, 0, CAT)).toBe(true);
    expect(entityBlockedAt(scene, 4, 3, 0, CAT)).toBe(false); // la charrette 2×1 ne couvrait pas cette case
  });
  it('décor INTERACTIF 1×1 (coffre fouillable) bloque sa case — on l’aborde, on ne marche pas dessus', () => {
    const chest = { id: 'k', kind: 'prop', pos: { x: 6, y: 6 }, decor: { id: 'coffre' }, usable: { actions: [{ id: 'fouiller', flow: { kind: 'sequence', etapes: [] } }] } } as unknown as SceneEntity;
    const sc2 = { entities: [chest] } as unknown as Scene;
    expect(entityBlockedAt(sc2, 6, 6, 0, CAT)).toBe(true);
    expect(entityBlockedAt(sc2, 7, 6, 0, CAT)).toBe(false); // adjacent libre (fouille P5 / Ramasser en combat)
  });
  it('décor SOLIDE 1×1 par type (feu de camp / barrière) bloque sa case — B5', () => {
    const fire = { id: 'f', kind: 'prop', pos: { x: 2, y: 13 }, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
    const fence = { id: 'g', kind: 'prop', pos: { x: 6, y: 6 }, decor: { id: 'barriere' } } as unknown as SceneEntity;
    const sc2 = { entities: [fire, fence] } as unknown as Scene;
    expect(entityBlockedAt(sc2, 2, 13, 0, CAT)).toBe(true);  // on ne se tient pas dans le feu de camp
    expect(entityBlockedAt(sc2, 6, 6, 0, CAT)).toBe(true);   // ni sur la barrière
    expect(entityBlockedAt(sc2, 3, 13, 0, CAT)).toBe(false); // case adjacente libre
  });
  it('#791 — un prop solide d’une couche z ne bloque QUE sa couche', () => {
    const fireZ0 = { id: 'fz0', kind: 'prop', pos: { x: 5, y: 5 }, z: 0, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
    const fireZ1 = { id: 'fz1', kind: 'prop', pos: { x: 5, y: 5 }, z: 1, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
    const sc2 = { entities: [fireZ0] } as unknown as Scene;
    expect(entityBlockedAt(sc2, 5, 5, 0, CAT)).toBe(true);
    expect(entityBlockedAt(sc2, 5, 5, 1, CAT)).toBe(false); // aucun prop sur z1, la même case n'y est pas bloquée
    const sc3 = { entities: [fireZ1] } as unknown as Scene;
    expect(entityBlockedAt(sc3, 5, 5, 1, CAT)).toBe(true);
    expect(entityBlockedAt(sc3, 5, 5, 0, CAT)).toBe(false); // z absent (défaut 0) ≠ z1, le prop de l'étage ne descend pas
    const sc4 = { entities: [fireZ0, fireZ1] } as unknown as Scene;
    expect(entityBlockedAt(sc4, 5, 5, 0, CAT)).toBe(true);
    expect(entityBlockedAt(sc4, 5, 5, 1, CAT)).toBe(true);
  });
  it('perf — l’index d’empreintes (mémoïsé) s’invalide même si `scene.entities` est réassigné SUR LA MÊME réf `scene`', () => {
    const fire = { id: 'f', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
    const scene = { entities: [fire] } as unknown as Scene;
    expect(entityBlockedAt(scene, 2, 2, 0, CAT)).toBe(true);
    scene.entities = []; // même réf `scene`, nouveau tableau `entities` — jamais `.push`/`.splice` en place
    expect(entityBlockedAt(scene, 2, 2, 0, CAT)).toBe(false);
  });
  it('perf — ajouter un décor (nouveau tableau `entities`) est immédiatement pris en compte', () => {
    const scene = { entities: [] } as unknown as Scene;
    expect(entityBlockedAt(scene, 5, 5, 0, CAT)).toBe(false);
    const fire = { id: 'g', kind: 'prop', pos: { x: 5, y: 5 }, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
    const scene2 = { ...scene, entities: [...scene.entities, fire] } as unknown as Scene;
    expect(entityBlockedAt(scene2, 5, 5, 0, CAT)).toBe(true);
  });
});

describe('isWalkable — intègre l’empreinte des décors', () => {
  const cart: SceneEntity = { id: 'c', kind: 'prop', pos: { x: 1, y: 0 }, decor: { id: 'charrette' } } as SceneEntity; // 2×1 dérivé de sa recette volumique, cap par défaut ; `solid`
  const scene = { dimensions: { w: 4, h: 1 }, layers: [{ z: 0, tiles: ['herbe', 'herbe', 'herbe', 'herbe'] }], entities: [cart] } as unknown as Scene;
  it('une case d’empreinte (charrette 2×1) est non-walkable', () => {
    expect(isWalkable(scene, 1, 0, undefined, undefined, CAT)).toBe(false);
    expect(isWalkable(scene, 2, 0, undefined, undefined, CAT)).toBe(false);
  });
  it('une case libre reste walkable', () => {
    expect(isWalkable(scene, 0, 0, undefined, undefined, CAT)).toBe(true);
  });
  it('la solidité sous A, B puis A fait varier l’empreinte sur le même tableau d’entités', () => {
    const solide = catalogueDeTest({ ...LIVRE_DES_REGLES_DE_SCENE, 'props.json': [CHARRETTE_SOLIDE] });
    const passable = catalogueDeTest({ ...LIVRE_DES_REGLES_DE_SCENE, 'props.json': [{ ...CHARRETTE_SOLIDE, solid: false }] });
    const marcher = (cat: typeof solide) => [1, 2].map((x) => isWalkable(scene, x, 0, 0, undefined, cat));
    expect(marcher(solide)).toEqual([false, false]);
    expect(marcher(passable)).toEqual([true, true]);
    expect(marcher(solide)).toEqual([false, false]);
  });
});

describe('isWalkable — #791 le blocage d’un prop ne s’applique qu’à SA couche z', () => {
  const propZ0: SceneEntity = { id: 'p0', kind: 'prop', pos: { x: 2, y: 2 }, z: 0, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
  const propZ1: SceneEntity = { id: 'p1', kind: 'prop', pos: { x: 2, y: 2 }, z: 1, decor: { id: 'feu-camp' } } as unknown as SceneEntity;
  const scene = {
    dimensions: { w: 4, h: 4 },
    layers: [
      { z: 0, tiles: new Array(16).fill('herbe') },
      { z: 1, tiles: new Array(16).fill('pierre') },
    ],
    entities: [propZ0, propZ1],
  } as unknown as Scene;
  it('la case (2,2,0) est bloquée par le prop de z0', () => {
    expect(isWalkable(scene, 2, 2, 0, undefined, CAT)).toBe(false);
  });
  it('la case (2,2,1) est bloquée par le prop de z1 (indépendamment)', () => {
    expect(isWalkable(scene, 2, 2, 1, undefined, CAT)).toBe(false);
  });
  it('sans prop sur l’autre étage, la même case reste marchable', () => {
    const sceneOnlyZ0 = { ...scene, entities: [propZ0] } as unknown as Scene;
    expect(isWalkable(sceneOnlyZ0, 2, 2, 0, undefined, CAT)).toBe(false);
    expect(isWalkable(sceneOnlyZ0, 2, 2, 1, undefined, CAT)).toBe(true);
    const sceneOnlyZ1 = { ...scene, entities: [propZ1] } as unknown as Scene;
    expect(isWalkable(sceneOnlyZ1, 2, 2, 1, undefined, CAT)).toBe(false);
    expect(isWalkable(sceneOnlyZ1, 2, 2, 0, undefined, CAT)).toBe(true);
  });
});

describe('entityBlockedAt — une coque terrestre hors de ses ponts bloque ses cases (#4471)', () => {
  it('la pose des ponts suit les dimensions de la carte, même tableau d’entités : posée elle se marche, hors carte elle bloque', () => {
    const cat = catalogueDeTest({ ...NAVIGATION_DE_TEST, ...LIVRE_DES_REGLES_DE_SCENE, 'vehicles.json': [CHARRETTE_A_PONT] });
    const entities: SceneEntity[] = [{ id: 'char', kind: 'personnage', vehicule: { id: 'charrette' }, pos: { x: 6, y: 2 }, facing: 'E' }];
    const grande: Scene = { ...emptyScene('grande', 30, 12, cat), entities };
    const petite: Scene = { ...grande, dimensions: { w: 8, h: 12 } };
    expect([entityBlockedAt(grande, 6, 2, 0, cat), entityBlockedAt(petite, 6, 2, 0, cat), entityBlockedAt(grande, 6, 2, 0, cat)]).toEqual([false, true, false]);
  });
});
