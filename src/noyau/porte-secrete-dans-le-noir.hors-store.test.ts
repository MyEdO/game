import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, ouvrirLeBanc, type Banc } from './banc.testkit';
import { buildScene, type WallSpec } from './mapSpec';
import type { Scene } from './monde/scene';
import { roomFocusAt } from './monde/rooms';
import { fouilleDeLaPiece, triggersDePortesSecretes } from './monde/decouvertePorteSecrete';
import { battleRng, poserBattleRng } from './battleRng';
import { desEnSuite } from '../engine/dice.testkit';
import { previsualiserLeTest } from './effets/branches';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { cibleDe } from '../engine/tests';
import type { FlowTest } from '../engine/flowCore';
import type { Combatant, LigneDeSource } from '../engine/types';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { terrainDeTest } from './monde/sceneCatalogue.testkit';
import { testDeSceneSchema } from '../data/schemas/grammaire/mecanique/tests';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { idDuTest, testOuvert } from './testDeScene.testkit';

/**
 * Le Test de la porte secrète se jette à la vue des cases de sa face, du côté du testeur : dans le noir pour lui, la
 * cible est dans le noir. Par la production (`fouillerLaPiece` → `fouilleDeLaPiece` → `openSkillTest` ; `previsualiserLeTest`),
 * aux deux cœurs. CRB 024 l.31 ; EDO 08 l.404 ; LDB 12 l.189
 */
const source = { book: 'livre-de-base', page: 1 };
const avecPorteurs = (composition: Composition) => catalogueAvec({
  'terrains.json': [terrainDeTest('dalle-du-banc')],
  'lightLevels.json': [{ id: 'tenebres-du-banc', type: 'lightLevels', label: 'Ténèbres du banc', scalar: 0, baseSightTiles: 0 }],
  'trappings.json': [{
    id: 'lanterne-du-banc', type: 'trappings', label: 'Lanterne du banc', accord: 'feminin', categorie: 'trapping', subType: { id: 'possessions-diverses' }, enc: 1,
    availability: 'commune', reach: null, localisation: null, pa: null, damage: null, qualities: [], passive: [{ op: 'light', radiusM: 20 }], desc: '',
    price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'talents.json': [{ id: 'vision-nocturne-du-banc', type: 'talents', label: 'Vision nocturne du banc', source, max: 1, test: null, specs: [], passive: [{ op: 'visionNocturne', rangeM: 20, extensionM: 20 }] }],
}, composition);
const CAT_4E = avecPorteurs({ regles: {} });
const CAT_5E = avecPorteurs({ regles: {}, coeur: '5e' });

/** 10×5 de plain-pied, dans les ténèbres : la `cave` (colonnes 0..5) et la `reserve` (6..9), séparées par la cloison E
 *  de x=5 ; la porte secrète E de (5,2), de face `face`. `lumiereVoisine` : une lampe d'1 m sur (6,2), à l'est de la
 *  cloison. `salleUnique` : la cave couvre les deux côtés de la cloison. */
function plan(cat: Catalogue, face: 'porteuse' | 'les-deux', lumiereVoisine = false, salleUnique = false): Scene {
  const porte = { x: 5, y: 2, side: 'E', door: true, secret: { difficulty: 'complexe', face } };
  const pleines: WallSpec[] = [0, 1, 3, 4].map((y) => ({ x: 5, y, side: 'E' }));
  const s = buildScene({
    id: 'cave', label: 'Cave', size: [10, 5], terrain: 'dalle-du-banc', ambiance: 'interieur', ambientLight: 'tenebres-du-banc', metresPerTile: 2,
    levels: { z0: Array.from({ length: 5 }, () => '..........').join('\n') },
    walls: [...pleines, porte] as WallSpec[],
  }, cat);
  s.effectZones = salleUnique
    ? [{ id: 'cave', label: 'Cave', presentation: 'interior', area: { kind: 'rect', x: 0, y: 0, w: 10, h: 5 }, z: 0 }]
    : [
      { id: 'cave', label: 'Cave', presentation: 'interior', area: { kind: 'rect', x: 0, y: 0, w: 6, h: 5 }, z: 0 },
      { id: 'reserve', label: 'Réserve', presentation: 'interior', area: { kind: 'rect', x: 6, y: 0, w: 4, h: 5 }, z: 0 },
    ];
  if (lumiereVoisine) s.entities = [...s.entities, { id: 'lampe', kind: 'prop', pos: { x: 6, y: 2 }, light: { radiusM: 1 } } as Scene['entities'][number]];
  return s;
}

const CAUSE = 'regles/cible-dissimulee/obscurite';
const obscurites = (sources: readonly LigneDeSource[] | undefined) => (sources ?? []).filter((l) => l.cause === CAUSE).map((l) => l.sens);
const heros = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'a', label: 'A', camp: 'groupe', skills: [{ id: 'perception', characteristic: 'initiative', advances: 5 }], ...over,
});
const lanterne = (cat: Catalogue) => ({ ...itemFromTrappingById('lanterne-du-banc', () => 'lanterne', undefined, undefined, cat)!, equipped: true });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le groupe `party` dans la cave, en (1,2), sous `cat`, qui fouille ; le Test de la porte que la fouille pose. */
function fouiller(cat: Catalogue, scene: Scene, party: Combatant[]): FlowTest {
  banc.recomposer(cat);
  banc.setState({ party });
  banc.getState().lancerLaScene(scene);
  banc.setState({ partyPos: { x: 1, y: 2 }, lightLevel: null, dialogue: null });
  const test = testDeLaFouille(cat);
  banc.getState().fouillerLaPiece();
  return test;
}
/** Le Test de la porte que la fouille de la cave pose (`fouilleDeLaPiece`), avant qu'elle ne la marque tentée. */
function testDeLaFouille(cat: Catalogue): FlowTest {
  const scene = banc.getState().scene!;
  const flow = fouilleDeLaPiece(scene, roomFocusAt(scene, { x: 1, y: 2 })!, cat);
  if (flow.kind !== 'sequence' || flow.etapes[0]?.kind !== 'sequence' || flow.etapes[0].etapes[1]?.kind !== 'test') throw new Error('fouille sans Test');
  return flow.etapes[0].etapes[1].test as FlowTest;
}
/** Les sources d'obscurité des lignes des candidats (chaque cran, sans doublon), du pending et de sa cible (`cibleDe`). */
function lues() {
  const s = banc.getState();
  const pt = testOuvert(s)!;
  return { ligne: [...new Set(candidatsDuTest(s).flatMap((c) => c.lignes.flatMap((l) => obscurites(l?.sources))))], pending: obscurites(pt.sources), cible: obscurites(cibleDe(pt).sources) };
}

describe('la porte secrète, fouillée dans le noir (CRB 024 l.31)', () => {
  it('pièce en ténèbres sans lumière, au 5e : Désavantage sur la ligne de chaque candidat, au pending et à sa cible', () => {
    const test = fouiller(CAT_5E, plan(CAT_5E, 'porteuse'), [heros(), heros({ id: 'b', label: 'B' })]);
    expect(candidatsDuTest(banc.getState()).map((c) => c.id)).toEqual(['a', 'b']);
    expect(test).toMatchObject({ sense: 'vue', regarde: [{ x: 5, y: 2, z: 0 }] });
    expect(lues()).toEqual({ ligne: ['desavantage'], pending: ['desavantage'], cible: ['desavantage'] });
    const apercu = previsualiserLeTest(banc.getState(), ['a'], { test })!;
    expect(obscurites(apercu.ligne.sources)).toEqual(['desavantage']);
  });

  it('même scène, lanterne portée par le testeur : aucune source', () => {
    fouiller(CAT_5E, plan(CAT_5E, 'porteuse'), [heros({ items: [lanterne(CAT_5E)] }), heros({ id: 'b', label: 'B' })]);
    expect(lues()).toEqual({ ligne: [], pending: [], cible: [] });
  });

  it('même scène au 4e : aucune source, −30 à la valeur ; la porte éclairée, la ligne est celle du Test sans regard ; LSS 38 l.43', () => {
    const cible = (test: FlowTest) => previsualiserLeTest(banc.getState(), ['a'], { test })?.ligne;
    const { regarde: _regarde, ...sansRegard } = fouiller(CAT_4E, plan(CAT_4E, 'porteuse'), [heros()]);
    expect(lues()).toEqual({ ligne: [], pending: [], cible: [] });
    const { mods = [], ...noir } = cible({ ...sansRegard, regarde: _regarde })!;
    expect(mods.map((m) => [m.value, m.ref])).toEqual([[-30, { category: 'regles', id: 'cible-dissimulee' }]]);
    expect(noir.target).toBeLessThan(cible(sansRegard)!.target!);
    const { regarde, ...avant } = fouiller(CAT_4E, plan(CAT_4E, 'porteuse'), [heros({ items: [lanterne(CAT_4E)] })]);
    expect(cible({ ...avant, regarde })).toEqual(cible(avant));
  });

  it('un testeur à Vision nocturne sous un ambiant nul : source (CRB 021 l.432)', () => {
    fouiller(CAT_5E, plan(CAT_5E, 'porteuse'), [heros({ talents: [{ talentId: 'vision-nocturne-du-banc', times: 1 }] })]);
    expect(lues().pending).toEqual(['desavantage']);
  });

  it('porte `les-deux`, cave fouillée sombre, réserve voisine éclairée sur la face voisine : source', () => {
    expect(fouiller(CAT_5E, plan(CAT_5E, 'les-deux', true), [heros()]).regarde).toEqual([{ x: 5, y: 2, z: 0 }]);
    expect(lues().pending).toEqual(['desavantage']);
  });

  it('deux cases regardées, l’une éclairée : aucune source (la cible n’est pas dans le noir)', () => {
    expect(fouiller(CAT_5E, plan(CAT_5E, 'les-deux', true, true), [heros()]).regarde).toEqual([{ x: 5, y: 2, z: 0 }, { x: 6, y: 2, z: 0 }]);
    expect(lues().pending).toEqual([]);
  });
});

describe('le d100 et le jeteur retenu (CRB 024 l.31)', () => {
  it('le dé 19 se jette avec le Désavantage dans le noir (91), sans lui à la lanterne (19)', () => {
    /** Le d100 du Test lancé sous le dé 19 posé, le dé du banc rendu ensuite. */
    const jete = (): number | null => {
      const rng = battleRng();
      poserBattleRng({ ...desEnSuite([19]), graine: () => 0 });
      try {
        banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
        return testOuvert(banc.getState())!.roll;
      } finally { poserBattleRng(rng); }
    };
    fouiller(CAT_5E, plan(CAT_5E, 'porteuse'), [heros()]);
    const noir = jete();
    fouiller(CAT_5E, plan(CAT_5E, 'porteuse'), [heros({ items: [lanterne(CAT_5E)] })]);
    expect([noir, jete()]).toEqual([91, 19]);
  });

  it('au réglage des participants, la source suit le jeteur retenu (la Vision nocturne étend une lampe lointaine pour A seul)', () => {
    const scene = plan(CAT_5E, 'porteuse');
    scene.entities = [...scene.entities, { id: 'lampe', kind: 'prop', pos: { x: 0, y: 0 }, light: { radiusM: 2 } } as Scene['entities'][number]];
    const a = heros({ talents: [{ talentId: 'vision-nocturne-du-banc', times: 1 }] });
    const b = heros({ id: 'b', label: 'B', skills: [{ id: 'perception', characteristic: 'initiative', advances: 30 }] });
    fouiller(CAT_5E, scene, [a, b]);
    const parCandidat = Object.fromEntries(candidatsDuTest(banc.getState()).map((c) => [c.id, [...new Set(c.lignes.flatMap((l) => obscurites(l?.sources)))]]));
    expect(parCandidat).toEqual({ a: [], b: ['desavantage'] });
    const autre = testOuvert(banc.getState())!.actorId === 'a' ? 'b' : 'a';
    banc.getState().jetRegler('cascade', 'participants', [autre], idDuTest(banc.getState()));
    const apres = testOuvert(banc.getState())!;
    expect([apres.actorId, obscurites(apres.sources)]).toEqual([autre, autre === 'b' ? ['desavantage'] : []]);
  });
});

describe('le déclencheur de la porte (`triggersDePortesSecretes`)', () => {
  it('porte `les-deux` vue d’un seul côté : Test à la vue des seules cases vues de la face', () => {
    const vues = new Set(['4,2,0', '5,2,0']);
    const [declencheur] = triggersDePortesSecretes(plan(CAT_5E, 'les-deux'), () => vues, CAT_5E);
    const flow = declencheur.flow;
    if (flow.kind !== 'sequence' || flow.etapes[1]?.kind !== 'test') throw new Error('déclencheur sans Test');
    expect(flow.etapes[1].test).toMatchObject({ sense: 'vue', regarde: [{ x: 5, y: 2, z: 0 }] });
  });
});

describe('`regarde` au parse', () => {
  const base = { skill: { id: 'perception' }, difficulty: 'complexe' };
  it('vide, ou sans `sense: vue`, refusé ; non vide à la vue, admis', () => {
    const admis = (test: object) => parserSousCatalogue(testDeSceneSchema, test, CAT_5E).success;
    expect([
      admis({ ...base, sense: 'vue', regarde: [] }),
      admis({ ...base, regarde: [{ x: 1, y: 1 }] }),
      admis({ ...base, sense: 'ouie', regarde: [{ x: 1, y: 1 }] }),
      admis({ ...base, sense: 'vue', regarde: [{ x: 1, y: 1 }] }),
    ]).toEqual([false, false, false, true]);
  });
});
