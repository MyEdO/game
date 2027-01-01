// @vitest-environment jsdom
/**
 * Le plateau des pions en volume (MyEdO/game#6082) : une case à hauteur d'affichage se dresse en bloc, à proportion de
 * sa hauteur ; un décor à volume se dessine par les faces de ses primitives tournées vers le regard, un décor sans
 * volume reste une caisse ; la projection donne à chaque case sa hauteur (`displayHeightAt`) et à chaque décor les
 * faces de sa pose (`posesDesDecors`, `facesDuDecor`), celui que le terrain sème sans entité compris (MyEdO/game#6515) ;
 * un dessus qui se raccorde à ses voisines se dessine en pente, ses flancs coupés à son bord, et deux blocs au même nu
 * se joignent sans trait (MyEdO/game#6531).
 */
import { afterAll, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../src/data/schemas/props.types';
import { terrainDeLaScene, terrainEnVue } from '../../src/hote/projection';
import { type FaceEnVue, type TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { buildPropVolumes } from '../../src/noyau/monde/volume/propVolumes';
import { dessusDe, displayHeightAt, emptyScene, facesDuDecor, facesDuDessus, posesDesDecors, type Scene } from '../../src/noyau';
import { partieDuScenario } from './partie.testkit';
import { dessinerLePlateau, levee as hauteurDeLaCase } from './plateau';
import { terrainDeTest } from './plateau.testkit';

/** Une caisse d'un mètre de côté, posée au sol, au centre de la case (0, 0). */
const CAISSE: PropData = {
  id: idDeFixtureSousCatalogue('prop', 'caisse-d-epreuve', undefined, catalogueDeTest({})),
  type: 'props',
  label: 'Caisse d’épreuve',
  solid: true,
  volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] },
};
const faces: FaceEnVue[] = buildPropVolumes(CAISSE, { ancre: { x: 0, y: 0 }, facing: 'S', baseHeightM: 0 }, 2)
  .map((f) => ({ sommets: f.poly.map((p) => [p.x, p.y, p.h]), couleur: '#806040', mur: null }));

/** Trois cases en rangée, à 0, 2 et 4 m, la caisse en volume sur la première, un décor sans volume sur la dernière. */
const TERRAIN: TerrainEnVue = terrainDeTest({
  w: 3, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 1 }, aretes: [], motifs: {}, lueurs: [], horsCarte: { sol: null, fonduCases: 6, penombre: '#0f1013' },
  cases: [0, 2, 4].map((hauteurM) => ({ terrain: 'sol', teintes: ['#808080', '#606060'] as [string, string], bati: false, hauteurM, vue: 2 as const })),
  decors: [
    { id: 'caisse', genre: 'prop', pos: [0, 0, 0], faces, dessin: null } as TerrainEnVue['decors'][number],
    { id: 'sans-volume', genre: 'prop', pos: [2, 0, 0], faces: null, dessin: null } as TerrainEnVue['decors'][number],
  ],
});
const racine = document.createElement('div');
racine.innerHTML = dessinerLePlateau(TERRAIN).svg;
/** Les ordonnées des sommets d'un tracé. */
const ys = (el: Element | null) => [...(el?.getAttribute('d') ?? '').matchAll(/-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
/** De combien la case `cle` est levée : son losange, posé à sa hauteur. */
const levee = (cle: string) => -Number(/translate\(0,(-?[\d.]+)\)/.exec(racine.querySelector(`.case[data-cle="${cle}"]`)!.closest('.levee')!.getAttribute('transform')!)![1]);

describe('le plateau des pions en volume (MyEdO/game#6082)', () => {
  it('se dresse en bloc exactement aux cases à hauteur, levé à proportion de leur hauteur', () => {
    expect([...racine.querySelectorAll<SVGElement>('.bloc')].map((b) => b.dataset.cle)).toEqual(['1,0', '2,0']);
    expect(levee('2,0')).toBeCloseTo(2 * levee('1,0'));
    expect(levee('1,0')).toBeGreaterThan(0);
    expect(racine.querySelector('.case[data-cle="0,0"]')!.closest('.levee'), 'une case au sol n’est pas levée').toBeNull();
  });

  it('dessine la caisse par ses trois faces tournées vers le regard, le dessus à sa couleur et les deux flancs avant à l’ombre, sur son ombre portée ; le décor sans volume en caisse générique', () => {
    expect(faces).toHaveLength(6);
    const vues = [...racine.querySelectorAll<SVGElement>('.decor[data-cle="caisse"] .face')];
    expect(vues.map((f) => f.dataset.ton).sort()).toEqual(['clair', 'dessus', 'ombre']);
    expect(racine.querySelectorAll('.decor[data-cle="caisse"] ellipse'), 'son ombre portée').toHaveLength(1);
    const sol = ys(racine.querySelector('.case[data-cle="0,0"]'));
    const centre = (Math.min(...sol) + Math.max(...sol)) / 2;
    const dessus = vues.filter((f) => f.dataset.ton === 'dessus');
    expect(dessus.map((f) => f.getAttribute('fill')), 'le dessus, non ombré, au-dessus du sol').toEqual(['#806040']);
    expect(Math.max(...ys(dessus[0]))).toBeLessThan(centre);
    expect(vues.filter((f) => f.dataset.ton !== 'dessus').every((f) => f.getAttribute('fill') !== '#806040')).toBe(true);
    expect(racine.querySelectorAll('.decor[data-cle="sans-volume"] path').length).toBeGreaterThan(0);
  });

  it('un décor dessiné ne porte son ombre que si son volume touche le sol', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path d="M0,0L0,-80"/></svg>';
    const poseA = (hM: number) => faces.map((f) => ({ ...f, sommets: f.sommets.map(([x, y, h]) => [x, y, h + hM] as [number, number, number]) }));
    const decor = (id: string, x: number, hM: number) => ({ id, genre: 'prop', pos: [x, 0, 0], piedM: 0, faces: poseA(hM), dessin: { svg, ancre: [x, 0], miroir: false } }) as unknown as TerrainEnVue['decors'][number];
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau({ ...TERRAIN, decors: [decor('pose', 0, 0), decor('en-haut', 1, 2)] }).svg;
    expect(['pose', 'en-haut'].map((id) => el.querySelectorAll(`.decor[data-cle="${id}"] ellipse`).length)).toEqual([1, 0]);
  });
});

describe('un décor dessiné sur une case haute (MyEdO/game#7460)', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path d="M0,0L0,-80"/></svg>';
  /** Quatre cases à 2 m, un décor d'une case sur la première, un de deux cases sur deux sur les quatre. */
  const haut = terrainDeTest({
    ...TERRAIN, w: 2, h: 2, zoneJouable: { x: 0, y: 0, w: 2, h: 2 },
    cases: Array.from({ length: 4 }, () => ({ terrain: 'sol', teintes: ['#808080', '#606060'] as [string, string], bati: false, hauteurM: 2, vue: 2 as const })),
    decors: [[0, 'petit'], [0.5, 'grand']].map(([a, id]) => ({ id, genre: 'prop', pos: [0, 0, 0], faces, piedM: 2, dessin: { svg, miroir: false, ancre: [a, a] } }) as unknown as TerrainEnVue['decors'][number]),
  });
  const vue = document.createElement('div'), plan = dessinerLePlateau(haut);
  vue.innerHTML = plan.svg;
  const decor = (id: string) => vue.querySelector(`.decor[data-cle="${id}"]`)!;

  it('se lève à la hauteur de sa case, qu’il ait un volume ou non', () => {
    const monte = (id: string) => -Number(/translate\(0,(-[\d.]+)\)/.exec(decor(id).getAttribute('transform')!)![1]);
    expect(monte('petit')).toBeCloseTo(hauteurDeLaCase(plan, 0, 0, 0));
    expect(monte('grand')).toBe(monte('petit'));
  });

  it('à plusieurs cases, se dessine par-dessus toutes celles qu’il occupe', () => {
    const blocs = [...vue.querySelectorAll('.case')];
    expect(blocs).toHaveLength(4);
    expect(blocs.every((c) => c.compareDocumentPosition(decor('grand')) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });
});

describe('la projection du terrain en volume (MyEdO/game#6082)', () => {
  const o = partieDuScenario('salle-et-reduit', 7, 'auto');
  afterAll(() => o.partie.fermer());
  const etat = o.partie.etat();
  const scene = etat.scene!;
  const terrain = terrainEnVue(etat);

  it('donne à chaque case connue sa hauteur d’affichage', () => {
    terrain.cases.forEach((c, i) => {
      if (c) expect(c.hauteurM).toBe(displayHeightAt(scene, i % terrain.w, Math.floor(i / terrain.w), c.z));
    });
  });

  it('donne à chaque décor, celui d’une entité comme celui du terrain, les faces du volume de sa pose, ou aucune', () => {
    const poses = new Map(posesDesDecors(scene).map((p) => [p.entId ?? p.cle, p]));
    for (const d of terrain.decors) {
      const pose = poses.get(d.id);
      const attendu = pose ? facesDuDecor(pose.prop, { ancre: pose.ancre, facing: pose.cap, baseHeightM: pose.piedM }, terrain.metresParCase) : null;
      expect(d.faces?.map((f) => f.sommets), d.id).toEqual(attendu?.map((f) => f.poly.map((p) => [p.x, p.y, p.h])) ?? undefined);
    }
  });
});

describe('les décors que le terrain pose sans entité (MyEdO/game#6515)', () => {
  poserLeDataset('props', (livre) => [...livre, CAISSE]);
  /** Le premier terrain plat du catalogue sème la caisse d'épreuve sur chacune de ses cases. */
  poserLeDataset('terrains', (livre) => {
    const plat = livre.find((t) => !t.absence && !t.solidHeightM)!.id;
    return livre.map((t) => (t.id === plat ? { ...t, overlayProps: [CAISSE.id] } : t));
  });

  it('montre chaque décor que le terrain sème, sous l’id de sa pose, avec les faces de son volume', () => {
    const plat = collectionDuCatalogue('terrains', catalogueDuProcessus()).find((t) => t.overlayProps?.includes(CAISSE.id))!.id;
    const vide = emptyScene('semis-d-epreuve', 3, 2);
    const scene: Scene = { ...vide, layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map(() => plat) }] };
    const semes = posesDesDecors(scene).filter((p) => p.entId === undefined);
    expect(semes, 'une caisse par case').toHaveLength(6);
    const decors = terrainDeLaScene(scene).decors;
    expect(decors.map((d) => d.id).sort()).toEqual(semes.map((p) => p.cle).sort());
    expect(decors.every((d) => d.faces?.length), 'chacun en volume').toBe(true);
  });
});

/** Une rangée de trois cases d'un sol naturel du catalogue, à 0, 0,8 et 1,6 m (liens franchissables), puis la même
 *  rangée dont la case du milieu monte à 3 m (liens en falaise, `gradeBetween`). */
function rangee(hauteurs: number[]): Scene {
  const naturel = collectionDuCatalogue('terrains', catalogueDuProcessus()).find((t) => !t.absence && !t.solidHeightM && !t.built && !t.overlayProps?.length)!.id;
  const vide = emptyScene('pente-d-epreuve', 3, 1);
  return { ...vide, layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map(() => naturel), height: hauteurs }] };
}

describe('le relief en pente sur le plateau (MyEdO/game#6531)', () => {
  const pente = rangee([0, 0.8, 1.6]);
  const terrain = terrainDeLaScene(pente);

  it('sert le dessus d’une case qui se raccorde à ses voisines : ses faces et ses bords, ceux du noyau ; un dessus en falaise reste plat', () => {
    const d = dessusDe(pente, 1, 0, 0);
    expect(terrain.cases[1]!.pente!.faces).toEqual(facesDuDessus(d, terrain.cases[1]!.terrain).map((f) => f.poly.map((p) => [p.x, p.y, p.h])));
    const { E, O } = terrain.cases[1]!.pente!.bords;
    expect(O[0][1], 'le bord ouest à mi-chemin du sol').toBeCloseTo(0.4);
    expect(E[0][1], 'le bord est à mi-chemin de la case haute').toBeCloseTo(1.2);
    expect(terrainDeLaScene(rangee([0, 3, 0])).cases[1]!.pente).toBeNull();
  });

  it('dessine le dessus sur le contour de ses bords, ombré face par face, et coupe ses flancs à ce bord', () => {
    const racine = document.createElement('div');
    racine.innerHTML = dessinerLePlateau(terrain).svg;
    const contour = ys(racine.querySelector('.case[data-cle="1,0"]'));
    expect(new Set(contour.map((y) => y.toFixed(1))).size, 'un contour qui suit la pente, pas un losange plat').toBeGreaterThan(4);
    const bloc = racine.querySelector('.bloc[data-cle="2,0"]')!;
    expect(bloc.querySelector('clipPath path'), 'ses flancs coupés au bord de son dessus').not.toBeNull();
    expect(bloc.querySelector('g[clip-path]')!.getAttribute('clip-path')).toBe(`url(#${bloc.querySelector('clipPath')!.id})`);
  });
});

describe('les flancs au même nu (MyEdO/game#6531)', () => {
  /** Deux blocs de 2 m l'un devant l'autre, sur une colonne, parmi des sols bas. */
  const racine = document.createElement('div');
  racine.innerHTML = dessinerLePlateau(terrainDeTest({
    w: 2, h: 2, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 2 }, aretes: [], motifs: {}, lueurs: [], decors: [], horsCarte: { sol: null, fonduCases: 6, penombre: '#0f1013' },
    cases: [2, 0, 2, 0].map((hauteurM) => ({ terrain: 'sol', teintes: ['#808080', '#606060'] as [string, string], bati: false, hauteurM, vue: 2 as const })),
  })).svg;
  /** Les sous-tracés du cerne du bloc `cle`. */
  const traits = (cle: string) => racine.querySelector(`.bloc[data-cle="${cle}"] .cerne`)!.getAttribute('d')!.split('M').filter(Boolean);

  it('cerne chaque bloc de sa tête et de son pied ; l’angle du coin sud seulement où le voisin du sud ne le continue pas', () => {
    expect(traits('0,0'), 'tête et pied, sans angle : le bloc du sud le continue').toHaveLength(2);
    expect(traits('0,1'), 'tête, angle et pied').toHaveLength(3);
  });

  it('arrête à la terrasse les flancs d’une pente qui s’y raccorde', () => {
    const bord = (hM: number): [number, number][] => [[0, hM], [1, hM]], monte: [number, number][] = [[0, 3], [1, 2]];
    const case2 = { terrain: 'sol', teintes: ['#808080', '#606060'] as [string, string], bati: false, hauteurM: 2, vue: 2 as const };
    const pente = { faces: [], marches: false, bords: { N: monte, E: bord(2), S: [...monte].reverse().map(([t, hM]): [number, number] => [1 - t, hM]), O: bord(3) } };
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({ w: 3, h: 3, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 3 }, aretes: [], motifs: {}, lueurs: [], decors: [], horsCarte: { sol: null, fonduCases: 6, penombre: '#0f1013' }, cases: Array.from({ length: 9 }, (_, i) => (i === 4 ? { ...case2, pente } : case2)) })).svg;
    const ys = [...el.querySelector('.bloc[data-cle="1,1"] clipPath path')!.getAttribute('d')!.split('M')[1].matchAll(/,(-?[\d.]+)/g)].map(([, y]) => Number(y));
    expect(ys[0], 'son bord est, au nu de la terrasse, ne montre aucun flanc').toBeCloseTo(ys[ys.length - 1], 3);
  });
});
