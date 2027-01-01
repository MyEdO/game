import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { computeStateVisible, computeStateVisibleAndLight, exploreAvec, perceivedTiles, sceneLightField, sceneLightSources, setRevealAll } from './visionState';
import { computeLightField, type LightSource } from './monde/vision';
import { ATRE_DU_RELAIS, GALERIE_DU_RELAIS, relaisAEtage } from '../scenes/fixtures/plans.testkit';
import { Scene, WallSeg } from './monde/scene';
import type { Combatant } from '../engine/types';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { MUR_DE_CHATEAU_DU_BANC } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { AUCUN_VOYAGE } from './meteoDuLieu.testkit';
import type { TourDeCampagne } from './tourDeCampagne/etat';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';

const CAT = catalogueDeTest(LIVRE_D_AMBIANCE);

const DAY = 12 * 60;

function scene(w: number, h: number, walls?: WallSeg[]): Scene {
  return {
    id: 's1',
    name: 's',
    dimensions: { w, h },
    ambiance: 'exterieur',
    layers: [{ z: 0, tiles: new Array(w * h).fill('herbe') }],
    entities: [],
   
    dialogues: [],
    triggers: [],
    encounters: [],
    walls,
  } as unknown as Scene;
}

const hero = (x: number, y: number): Combatant =>
  combattantDeTest({ id: `h${x}${y}`, camp: 'groupe', pos: { x, y }, wounds: blessuresDeBase(10), conditions: [], traits: [], talents: [] });

/** Héros porteur d'une lanterne — `equipped` décide du PORT (le gate de `combatantLights`). */
const porteur = (id: string, x: number, y: number, equipped: boolean): Combatant =>
  combattantDeTest({ id, camp: 'groupe', pos: { x, y }, wounds: blessuresDeBase(10), conditions: [], traits: [], talents: [],
    items: [{ ...itemFromTrappingById('lanterne', idsDeTest, undefined, undefined, CAT)!, uid: `${id}-lampe`, equipped }] });

describe('sceneLightSources — la liste UNIQUE que le champ mécanique et le rendu partagent', () => {
  const avecBrasero = (): Scene =>
    ({ ...scene(9, 3), entities: [{ id: 'b7', kind: 'prop', pos: { x: 5, y: 0 }, decor: { id: 'brasero' } }] }) as unknown as Scene;

  it('exploration : le brasero POSÉ et la lanterne TENUE du groupe — l’objet rangé n’émet rien', () => {
    const base = { scene: avecBrasero(), battle: null, meneurChoisi: null, partyPos: { x: 1, y: 1 }, facing: {} };
    const tenue = sceneLightSources({ ...base, party: [porteur('h1', 1, 1, true)] }, CAT);
    // L'agrégat du groupe reste UNE source à la case du groupe, et nomme le MENEUR : c'est son jeton,
    // et lui seul, qui marche à l'écran (le rendu emmène la lampe sur SA courbe de glissement).
    expect(tenue.map((s) => [s.srcId, s.pos.x, s.pos.y, s.radiusTiles]))
      .toEqual([['b7', 5, 0, 4], ['h1', 1, 1, 10]]); // posée (props.json) puis agrégat du groupe
    const rangée = sceneLightSources({ ...base, party: [porteur('h1', 1, 1, false)] }, CAT);
    expect(rangée.map((s) => s.srcId)).toEqual(['b7']);
  });

  it('le meneur nommé par l’agrégat est le premier héros DEBOUT, quel que soit le porteur de la lampe', () => {
    const mort = { ...porteur('h0', 1, 1, false), dead: true } as Combatant;
    const sources = sceneLightSources({
      scene: avecBrasero(), battle: null, meneurChoisi: null, partyPos: { x: 1, y: 1 }, facing: {},
      party: [mort, hero(1, 1), porteur('h2', 1, 1, true)],
    }, CAT);
    expect(sources.map((s) => s.srcId)).toEqual(['b7', 'h11']); // `hero(1,1)` → id « h11 », le premier debout
  });

  it('combat : chaque PORTEUR est sa propre source, nommée par son id et posée à sa case', () => {
    const battle = { combatants: [porteur('a', 2, 0, true), porteur('b', 7, 2, true), hero(4, 1)] } as never;
    const sources = sceneLightSources({ scene: avecBrasero(), battle, party: [], meneurChoisi: null, partyPos: { x: 0, y: 0 }, facing: {} }, CAT);
    expect(sources.map((s) => [s.srcId, s.pos.x, s.pos.y])).toEqual([['b7', 5, 0], ['a', 2, 0], ['b', 7, 2]]);
  });

  it('c’est bien CETTE liste que le champ de lumière consomme (aucune seconde collecte)', () => {
    const input = { catalogue: CAT, scene: avecBrasero(), battle: null, party: [porteur('h1', 1, 1, true)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 1, y: 1 }, gameTime: DAY, lightLevel: 0 };
    const attendu = computeLightField(input.scene, 0, sceneLightSources(input, CAT), undefined, undefined, CAT);
    const { light } = sceneLightField(input, CAT);
    for (const [x, y] of [[5, 0], [1, 1], [8, 2]]) expect(light.at(x, y)).toBeCloseTo(attendu.at(x, y), 12);
  });
});

describe('la vision et la lumière sous deux catalogues privés', () => {
  it('la même cloison bloque ou laisse passer la lumière et le regard du groupe comme du combattant', () => {
    const cloison = { ...MUR_DE_CHATEAU_DU_BANC, id: 'cloison-privee-de-la-vision', occulte: undefined };
    const livre = livreDe(CAT);
    const fermee = catalogueDeTest({ ...livre, 'structures.json': [cloison] });
    const ajouree = catalogueDeTest({ ...livre, 'structures.json': [{ ...cloison, occulte: false }] });
    const couloir = scene(5, 1, [{ x: 1, y: 0, side: 'E', structure: cloison.id }]);
    const porteurDeLumiere = porteur('h1', 0, 0, true);
    const entree = { scene: couloir, battle: null, party: [porteurDeLumiere], meneurChoisi: null,
      partyPos: { x: 0, y: 0 }, ...AUCUN_VOYAGE, gameTime: DAY, lightLevel: 0 };
    const derriere = '2,0,0';

    const ferme = { ...entree, catalogue: fermee };
    const ajoure = { ...entree, catalogue: ajouree };
    expect(sceneLightField(ferme, fermee).light.at(2, 0)).toBe(0);
    expect(computeStateVisible(ferme).has(derriere)).toBe(false);
    expect(perceivedTiles(ferme, porteurDeLumiere).has(derriere)).toBe(false);
    expect(sceneLightField(ajoure, ajouree).light.at(2, 0)).toBeGreaterThan(0);
    expect(computeStateVisible(ajoure).has(derriere)).toBe(true);
    expect(perceivedTiles(ajoure, porteurDeLumiere).has(derriere)).toBe(true);
    expect(computeStateVisible(ferme).has(derriere)).toBe(false);
  });
});

describe('relais à étage — la lumière PORTÉE éclaire l’étage de son porteur, pas le rez en dessous', () => {
  const scene = relaisAEtage(CAT);
  /** Cases éclairées par une SOURCE, par étage. */
  const parÉtage = (sources: LightSource[]): Record<number, number> => {
    const out: Record<number, number> = { 0: 0, 1: 0 };
    for (const k of computeLightField(scene, 0, sources, undefined, undefined, CAT).sourceLit!) out[+k.split(',')[2]]++;
    return out;
  };
  const surLeChemin = GALERIE_DU_RELAIS;
  /** Ce que le DOCUMENT éclaire déjà tout seul — les mesures de ce banc comptent le porteur EN PLUS.
   *  Dérivé de la scène, jamais recopié : meubler la salle d'une lampe de plus le dit ici même. */
  const posesDuDocument = sceneLightSources({ scene, battle: null, party: [], meneurChoisi: null, partyPos: { x: 0, y: 0 }, facing: {} }, CAT);
  const signature = (s: LightSource) => [s.srcId, s.z ?? 0, s.carried];

  it('le document éclaire la salle par son ÂTRE, au rez, sans porteur', () => {
    expect(posesDuDocument.map(signature)).toEqual([[ATRE_DU_RELAIS, 0, undefined]]);
  });

  it('la lanterne d’un combattant à l’étage inscrit ses cases à z1, aucune au rez', () => {
    const battle = { combatants: [{ ...porteur('h1', surLeChemin.x, surLeChemin.y, true), pos: surLeChemin }] } as never;
    const sources = sceneLightSources({ scene, battle, party: [], meneurChoisi: null, partyPos: { x: 0, y: 0 }, facing: {} }, CAT);
    expect(sources.map(signature)).toEqual([...posesDuDocument.map(signature), ['h1', 1, true]]);
    const lanterne = sources.filter((s) => s.carried);
    expect(lanterne.map((s) => s.srcId)).toEqual(['h1']);
    const enHaut = parÉtage(lanterne);
    expect(enHaut[0], 'aucune case au rez').toBe(0);
    expect(enHaut[1], 'des cases à l’étage du porteur').toBeGreaterThan(0);
    // Le halo de la MÊME source privée de son étage tomberait tout entier au rez.
    const tombe = parÉtage(lanterne.map((s) => ({ ...s, z: 0 })));
    expect(tombe[1]).toBe(0);
    expect(tombe[0]).toBeGreaterThan(0);
  });

  it('la source POSÉE, elle, n’est pas portée (le rendu arbitre son budget là-dessus)', () => {
    const avecTorche: Scene = { ...scene, entities: [...scene.entities, { id: 't1', kind: 'prop', pos: { x: surLeChemin.x, y: surLeChemin.y }, z: 1, decor: { id: 'brasero' } }] } as unknown as Scene;
    const posées = sceneLightSources({ scene: avecTorche, battle: null, party: [], meneurChoisi: null, partyPos: { x: 0, y: 0 }, facing: {} }, CAT);
    expect(posées.map((s) => [s.srcId, s.z, s.carried]))
      .toEqual([...posesDuDocument.map((s) => [s.srcId, s.z, s.carried]), ['t1', 1, undefined]]);
    expect(posées.every((s) => s.carried === undefined)).toBe(true);
  });
});

describe('computeStateVisible — exploration', () => {
  it('voit dans le rayon, bloqué par un mur', () => {
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]); // arête (2,0)|(3,0)
    const vis = computeStateVisible({ catalogue: CAT, scene: s, battle: null, party: [hero(0, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    expect(vis.has('0,0,0')).toBe(true);
    expect(vis.has('2,0,0')).toBe(true);
    expect(vis.has('3,0,0')).toBe(false); // derrière le mur
  });
});

describe('computeStateVisible — combat (union des héros vivants)', () => {
  it('un héros de chaque côté du mur → union couvre les deux côtés', () => {
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]);
    const battle = { combatants: [hero(0, 0), hero(5, 0)] } as any;
    const vis = computeStateVisible({ catalogue: CAT, scene: s, battle, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    expect(vis.has('2,0,0')).toBe(true); // vu par le héros A
    expect(vis.has('3,0,0')).toBe(true); // vu par le héros B (de l'autre côté)
  });
  it('un héros à terre ne voit pas', () => {
    const down = { ...hero(5, 0), dead: true } as Combatant;
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]);
    const battle = { combatants: [hero(0, 0), down] } as any;
    const vis = computeStateVisible({ catalogue: CAT, scene: s, battle, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    expect(vis.has('3,0,0')).toBe(false); // le seul à voir derrière le mur est à terre
  });
});

describe('computeStateVisibleAndLight — vue + lumière en un seul calcul (mutualise sceneLightField)', () => {
  it('le `visible` est IDENTIQUE à computeStateVisible pour la même entrée, + un champ de lumière utilisable', () => {
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]);
    const input = { catalogue: CAT, scene: s, battle: null, party: [hero(0, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null };
    const only = computeStateVisible(input);
    const both = computeStateVisibleAndLight(input);
    expect([...both.visible].sort()).toEqual([...only].sort());
    expect(typeof both.light.at(0, 0)).toBe('number'); // lumière exploitable (voile d'éclairage des sols)
  });

  it('un pas qui ne change ni lumière, ni fumée, ni regard du groupe rend la MÊME vue ; un héros qui marche en rend une autre', () => {
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]);
    const ennemi = (pv: number) => combattantDeTest({ id: 'e1', camp: 'ennemis', pos: { x: 5, y: 0 }, wounds: blessuresDeBase(10, pv), conditions: [], traits: [], talents: [] });
    const vue = (h: Combatant, e: Combatant) => computeStateVisibleAndLight({ catalogue: CAT, scene: s, battle: { combatants: [h, e] }, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    const avant = vue(hero(0, 0), ennemi(10));
    expect(vue(hero(0, 0), ennemi(4)), 'l’ennemi blessé').toBe(avant);
    const apres = vue(hero(3, 0), ennemi(4));
    expect([apres === avant, apres.visible.has('4,0,0'), avant.visible.has('4,0,0')], 'le héros passé le mur').toEqual([false, true, false]);
  });

  it('scène absente : `visible` vide + lumière PLATE valide (jamais undefined)', () => {
    const both = computeStateVisibleAndLight({ catalogue: CAT, scene: null, battle: null, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    expect(both.visible.size).toBe(0);
    expect(both.light.at(0, 0)).toBe(1);
  });
});

describe('la vue suit ses entrées, jamais l’objet qui les porte (#6399)', () => {
  const s = scene(6, 3);
  const entrees = { catalogue: CAT, scene: s, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null };
  const vueAvec = (battle: object) => computeStateVisibleAndLight({ ...entrees, battle: battle as never });

  it('une bataille réécrite sans que ses yeux ni ses lumières bougent rend la MÊME vue', () => {
    const file = { combatants: [hero(1, 1)], round: 1 };
    expect(vueAvec({ ...file, round: 2 })).toBe(vueAvec(file));
  });

  it('un combattant déplacé en place, publié par sa bataille, rend une autre vue', () => {
    const file = { combatants: [hero(1, 1)] };
    const avant = vueAvec(file);
    file.combatants[0].pos = { x: 4, y: 1 };
    expect(vueAvec({ ...file })).not.toBe(avant);
  });

  it('un tour de campagne réécrit aux mêmes trajets ne relit personne ; des trajets neufs relisent le groupe', () => {
    let lectures = 0;
    const party = [Object.defineProperty(hero(1, 1), 'traits', { get: () => { lectures += 1; return []; } })];
    const lire = (tourDeCampagne: Pick<TourDeCampagne, 'trajets'>): boolean => {
      const avant = lectures;
      computeStateVisibleAndLight({ ...entrees, battle: null, party, tourDeCampagne });
      return lectures > avant;
    };
    const trajets = {};
    const pose = { trajets, numero: 1 };
    expect([lire(pose), lire({ ...pose, numero: 2 } as typeof pose), lire({ trajets: {} })]).toEqual([true, false, true]);
  });
});

describe('REVEAL_ALL (brouillard OFF) — le `visible` de la carte entière garde son IDENTITÉ par scène', () => {
  // L'identité du Set compte autant que son contenu : c'est ELLE que les memos du rendu observent
  // (`buildFloors`/`buildWalls` la reçoivent via `visible`). Un Set réalloué à chaque pas leur fait
  // reprojeter toute la carte et vide le cache d'éléments du monde — mesuré sur « La Diligence ».
  const withRevealAll = <T>(run: () => T): T => {
    setRevealAll(true);
    try { return run(); } finally { setRevealAll(false); }
  };

  it('deux pas consécutifs sur la MÊME scène rendent le MÊME Set (référence), couvrant toutes les cases', () => {
    const s = scene(4, 3);
    const [a, b] = withRevealAll(() => [
      computeStateVisibleAndLight({ catalogue: CAT, scene: s, battle: null, party: [hero(0, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null }).visible,
      computeStateVisibleAndLight({ catalogue: CAT, scene: s, battle: null, party: [hero(1, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 1, y: 0 }, gameTime: DAY, lightLevel: null }).visible,
    ]);
    expect(b).toBe(a); // ← échoue si `allTiles` n'est plus mémoïsé par référence de scène
    expect(a.size).toBe(4 * 3);
    expect(a.has('3,2,0')).toBe(true);
  });

  it('une AUTRE scène rend un Set DISTINCT, dimensionné pour elle (le cache ne fuit pas d’une scène à l’autre)', () => {
    const s1 = scene(4, 3);
    const s2 = scene(2, 2);
    const [a, c] = withRevealAll(() => [
      computeStateVisibleAndLight({ catalogue: CAT, scene: s1, battle: null, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null }).visible,
      computeStateVisibleAndLight({ catalogue: CAT, scene: s2, battle: null, party: [], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null }).visible,
    ]);
    expect(c).not.toBe(a);
    expect(c.size).toBe(2 * 2);
    expect(c.has('3,2,0')).toBe(false);
  });

  it('le brouillard REVENU redonne la vue calculée, pas la carte entière', () => {
    const s = scene(6, 1, [{ x: 2, y: 0, side: 'E' }]);
    withRevealAll(() => computeStateVisibleAndLight({ catalogue: CAT, scene: s, battle: null, party: [hero(0, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null }));
    const vis = computeStateVisible({ catalogue: CAT, scene: s, battle: null, party: [hero(0, 0)], meneurChoisi: null, ...AUCUN_VOYAGE, partyPos: { x: 0, y: 0 }, gameTime: DAY, lightLevel: null });
    expect(vis.has('5,0,0')).toBe(false); // derrière l'arête murée : le mur occulte de nouveau
  });
});

describe('exploreAvec — accumulation persistante par scène', () => {
  it('accumule sans perdre l\'ancien', () => {
    const sc = scene(6, 1);
    const un = exploreAvec({ scene: sc, explored: {} }, ['1,0,0', '2,0,0'])!;
    const deux = exploreAvec({ scene: sc, explored: un }, ['2,0,0', '3,0,0'])!;
    expect(deux.s1).toEqual(['1,0,0', '2,0,0', '3,0,0']);
  });
  it('garde les scènes séparées', () => {
    expect(exploreAvec({ scene: scene(6, 1), explored: { autre: ['9,9,0'] } }, ['1,0,0'])).toEqual({ autre: ['9,9,0'], s1: ['1,0,0'] });
  });
  it('rend null sans case neuve, et sans scène', () => {
    expect(exploreAvec({ scene: scene(6, 1), explored: { s1: ['1,0,0'] } }, ['1,0,0'])).toBeNull();
    expect(exploreAvec({ scene: null, explored: {} }, ['1,0,0'])).toBeNull();
  });
});
