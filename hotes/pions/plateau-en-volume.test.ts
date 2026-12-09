// @vitest-environment jsdom
/**
 * Le plateau des pions en volume (MyEdO/game#6082) : une case à hauteur d'affichage se dresse en bloc, à proportion de
 * sa hauteur ; un décor à volume se dessine par les faces de ses primitives tournées vers le regard, un décor sans
 * volume reste une caisse ; la projection donne à chaque case sa hauteur (`displayHeightAt`) et à chaque décor les
 * faces de sa pose (`posesDesDecors`, `facesDuDecor`), celui que le terrain sème sans entité compris (MyEdO/game#6515).
 */
import { afterAll, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../src/data/schemas/props.types';
import { terrainDeLaScene, terrainEnVue, type FaceEnVue, type TerrainEnVue } from '../../src/hote/projection';
import { buildPropVolumes } from '../../src/noyau/monde/volume/propVolumes';
import { displayHeightAt, emptyScene, facesDuDecor, posesDesDecors, type Scene } from '../../src/noyau';
import { partieDuScenario } from './partie.testkit';
import { dessinerLePlateau } from './plateau';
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
