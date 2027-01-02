import { describe, expect, it } from 'vitest';
import ville from '../../src/scenes/villes/ubersreik.json';
import { batisDeLaScene } from '../../src/hote/batisEnVue';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { emptyScene, type Scene } from '../../src/noyau/index';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';
import { dessinDuBati, idDuBati, maisonsDesScenes, traveesDuBati } from './batisDuPlateau';

const cat = catalogueDuProcessus(), vues = (scene: Scene) => batisDeLaScene(scene, cat);
type Emprise = NonNullable<Scene['emprises']>[number];
const { secteurs, scene: { origineDuReleve } } = ville as { secteurs: { emprises: Emprise[] }[]; scene: { origineDuReleve: { x: number; z: number } } };
const MAISON = secteurs.flatMap((s) => s.emprises).find((e) => e.id === 'recrues-s-n')!;
/** `MAISON` déplacée de (dx, dy) cases dans une scène de 2 m par case, `change` appliqué. */
const posee = (dx: number, dy: number, change: Partial<Emprise> = {}): Scene => {
  const [{ x, y }] = MAISON.contour, { x: ox, z: oz } = origineDuReleve;
  return {
    ...emptyScene('rue', 20, 20), metresPerTile: 2, origineDuReleve: { x: 0, z: 0 },
    emprises: [{ ...MAISON, contour: MAISON.contour.map((p) => ({ x: p.x - x + dx, y: p.y - y + dy })), repere: { ...MAISON.repere!, x: MAISON.repere!.x - ox + 2 * (dx - x), z: MAISON.repere!.z - oz + 2 * (dy - y) }, ...change }],
  };
};

describe('les maisons du format des villes au plateau (MyEdO/game#5217)', () => {
  const [bati] = vues(posee(5, 6));

  it('ancre une maison à son premier coin, ses murs et son faîte à leur hauteur', () => {
    expect(bati.ancre).toEqual({ x: 5, y: 6 });
    expect(bati.contour).toHaveLength(MAISON.contour.length);
    expect([bati.mursM, bati.faiteM]).toEqual([6.32, 9.52]);
  });

  it('la pose sur le sol le plus haut qu’elle touche', () => {
    const scene = posee(5, 6), sol = scene.layers[0]!;
    expect(bati.solM).toBe(0);
    expect(vues({ ...scene, layers: [{ ...sol, height: sol.tiles.map((_, i) => (i % 20 >= 6 ? 2 : 0)) }] })[0].solM).toBe(2);
  });

  it('tombe en ruine dans chacune de ses formes, aux pans coupés plus courts qu’un mur compris', () => {
    const { contour } = MAISON, [p, q] = [contour[0], contour[1]], long = Math.hypot(q.x - p.x, q.y - p.y), pan = 0.06;
    const coupe = [{ x: p.x + (q.x - p.x) * pan / long, y: p.y + (q.y - p.y) * pan / long }, ...contour.slice(1), { x: p.x + (contour[contour.length - 1].x - p.x) * 0.03, y: p.y + (contour[contour.length - 1].y - p.y) * 0.03 }];
    for (const forme of [contour, coupe]) for (const lacet of [0, 90, 180, 270]) {
      const batisseur = { ...MAISON.batisseur!, ruine: { lacet, part: 0.7, resteM: 1.2 } } as Emprise['batisseur'];
      const [tombee] = vues({ ...posee(5, 6), emprises: [{ ...posee(5, 6).emprises![0], contour: forme.map((s) => ({ x: s.x - p.x + 5, y: s.y - p.y + 6 })), batisseur }] });
      expect(dessinDuBati(tombee).trace).toContain('<path');
    }
  });

  it('ne lit que les emprises bâties', () => {
    const { batisseur: _sans, ...nue } = MAISON;
    expect(vues({ ...posee(0, 0), emprises: [nue as Emprise] })).toEqual([]);
  });

  it('ne dessine qu’une fois une même maison, où et sous quelque nom qu’elle soit posée, et une autre à part', () => {
    const [ailleurs] = vues(posee(11.25, 2.5, { id: 'autre', label: 'Autre' })), [suie] = vues(posee(5, 6, { graine: MAISON.graine! + 1 }));
    expect(idDuBati(ailleurs)).toBe(idDuBati(bati));
    expect(idDuBati(suie)).not.toBe(idDuBati(bati));
    expect(Object.keys(maisonsDesScenes([posee(5, 6), posee(11.25, 2.5)], cat))).toHaveLength(1);
  });

  it('dresse ses murs et son toit au-dessus de son contour, à l’encre et aux motifs de ses matières', () => {
    const { defs, trace, cadre: [x, y, largeur, hauteur] } = dessinDuBati(bati);
    expect(largeur).toBeGreaterThan(100);
    expect(y).toBeLessThan(0);
    expect(hauteur).toBeGreaterThan(largeur / 3);
    expect(x).toBeLessThan(0);
    expect(defs).toContain('<pattern');
    for (const [, id] of trace.matchAll(/url\(#([^)]+)\)/g)) expect(defs).toContain(`id="${id}"`);
    expect(trace).toMatch(/fill="none" stroke="#15131a"/);
  });

  it('découpe une maison en travées, chacune à la profondeur de l’emprise sous elle', () => {
    const travees = traveesDuBati([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 2 }, { x: 0, y: 2 }], 2);
    expect(travees.map(({ de, a }) => [de, a])).toEqual([[-2, 0], [0, 2], [2, 4]]);
    expect(travees[0].milieu).toBeLessThan(travees[2].milieu);
  });

  it('garde le faîte d’une maison dans la vue du plateau', () => {
    const vide = { w: 12, h: 12, metresParCase: 2, palier: 1, zoneJouable: { x: 4, y: 4, w: 8, h: 8 }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: { sol: null, fonduCases: 6, penombre: '#0f1013' }, cases: Array.from({ length: 144 }, () => null) };
    const [bati] = vues(posee(5, 4));
    const [seul, borde] = [[], [{ ...bati, vue: 2 as const }]].map((batis) => dessinerLePlateau(terrainDeTest({ ...vide, batis })));
    const faite = borde.projete(bati.ancre.x, bati.ancre.y, 0)[1] + dessinDuBati(bati).cadre[1];
    expect(faite).toBeLessThan(seul.cadrage.y);
    for (const { y } of [borde.cadrage, borde.boite]) expect(y).toBeLessThanOrEqual(faite);
  });
});
