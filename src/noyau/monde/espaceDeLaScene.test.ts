import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { scenario as rueDu48 } from '../../scenes/test-scenarios/rue-du-48';
import batimentsDuReikland from '../../scenes/villes/batiments-du-reikland.json';
import { lireVille, scenarioDeVille } from '../../scenes/villes/ville';
import type { TestScenario } from '../../scenes/test-scenarios/_shared';
import { creerEmprise } from './bati/tracerEmprise';
import { batiDeLaScene, deposerLeBati, espaceDeLaScene } from './espaceDeLaScene';
import type { Emprise, Scene } from './scene';
import { RAYON_DE_L_OEIL_M as HOMME_M } from './volume/partsDesCases';

const cat = catalogueDuProcessus();
const M = 2, repere = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: M };
/** Un point donné en mètres du relevé d'essai. */
const en = (x: number, y: number, z = 0) => ({ x: x / M, y: y / M, z });
const PORTE = { type: 'porteCintree', z: 0.1, r: 0.6, naissance: 1.6, couleur: '#b9a898', teinte: '#68462e' } as const;

/** Une maison d'un étage, contour en mètres, une porte au milieu de chacun des murs `portes`. */
const maison = (id: string, [x0, y0, x1, y1]: number[], portes: number[] = []): Emprise => ({
  ...creerEmprise(id, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x / M, y: y / M })), repere, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'marchand', floors: 2, story: 3.2, h: 6.72, rise: 1.72, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183', style: 0, cheminee: false, sansFenetres: true,
  } }),
  ...(portes.length && { ajouts: portes.map((cote) => ({ ...PORTE, cote, x: 0 })) }),
});
const monter = (s: TestScenario) => { let n = 0; return s.construire(() => `e${n++}`, cat).scene; };
const { terrain, ambiance } = cat['semences-de-scene.json'];
const villeDe = (emprises: Emprise[], fleuve?: Scene['fleuve']) => monter(scenarioDeVille({
  type: 'ville', id: 'essai', label: 'Essai', maison: 'Ville d’essai.',
  scene: { id: 'essai', label: 'Essai', desc: 'Essai de l’espace.', dimensions: { w: 30, h: 30 }, terrain: terrain.id, ambiance, northDeg: 0, origineDuReleve: repere.origineDuReleve, heroStart: { x: 0, y: 0 }, fleuve },
  secteurs: [{ id: 'essai', emprises, decors: [] }],
}));
/** L'espace de `scene`, les portes que `ouverte` retient ouvertes. */
const espace = (scene: Scene, ouverte: (id: string) => boolean = () => true) =>
  espaceDeLaScene(scene, cat, { portesOuvertes: new Set(batiDeLaScene(scene, cat).portes.map((p) => p.id).filter(ouverte)) });

describe('les chemins', () => {
  it('monte de la rue au deuxième étage d’une maison, et n’y monte plus la porte close', () => {
    const scene = monter(rueDu48), rue = { x: 29.7, y: 41, z: 0 };
    // Relevé au plan, en cases : la porte, puis le pied et la tête de chaque volée.
    const jalons = [[29.7, 41], [29.932, 39.117], [30.516, 35.472], [32.166, 35.472], [28.888, 38.566], [30.095, 38.707]];
    const chambre = { x: 30.313, y: 38.733, z: 2 };
    const aVol = [...jalons, [chambre.x, chambre.y]].slice(1).reduce((s, [x, y], i) => s + M * Math.hypot(x - jalons[i][0], y - jalons[i][1]), 0);
    expect(aVol).toBeCloseTo(26.36, 1);
    const chemins = espace(scene).pour(HOMME_M).cheminsDepuis(rue), points = chemins.vers(chambre)!;
    const longueur = points.slice(1).reduce((s, p, i) => s + M * Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
    expect(chemins.cout(chambre)).toBeCloseTo(longueur, 6);
    expect(longueur).toBeGreaterThan(aVol);
    expect(longueur).toBeLessThan(aVol * 1.1);
    expect([...new Set(points.map((p) => Math.floor(p.z ?? 0)))]).toEqual([0, 1, 2]);
    expect(espace(scene, (id) => !id.startsWith('emprise|greffe-sud|')).pour(HOMME_M).cheminsDepuis(rue).vers(chambre)).toBeNull();
  }, 60_000);

  it('prend l’autre porte quand la première est fermée, aucune quand les deux le sont', () => {
    const scene = villeDe([maison('m', [10, 10, 22, 20], [0, 2])]);
    const cout = (...ouvertes: string[]) => espace(scene, (id) => ouvertes.some((o) => id.includes(o))).pour(HOMME_M).cheminsDepuis(en(16, 6)).cout(en(16, 13));
    expect(cout('m|0|', 'm|2|')).toBeCloseTo(7, 6);
    // Par les coins ouest (écart 0,37), puis le montant de la porte du sud : 7,33 + 10,74 + 6,13 + 7,37.
    expect(cout('m|2|')).toBeCloseTo(31.57, 1);
    expect(cout()).toBeNull();
  });

  it('fait le tour des maisons quand un corps barre la ruelle, et le tour du corps en terrain nu', () => {
    const m = espace(villeDe([maison('ouest', [10, 10, 20, 14]), maison('est', [22, 10, 32, 14])])).pour(HOMME_M);
    const de = en(21, 7), a = en(21, 17), corps = (x: number, y: number) => [{ p: en(x, y), rayonM: HOMME_M }];
    expect(m.cheminsDepuis(de).cout(a)).toBeCloseTo(10, 6);
    expect(m.cheminsDepuis(de, { corps: corps(21, 12) }).cout(a)).toBeCloseTo(2 * Math.hypot(11.37, 2.63) + 4.74, 1);
    expect(m.cheminsDepuis(de, { corps: corps(21, 12), budget: 28 }).cout(a)).toBeNull();
    expect(m.cheminsDepuis(en(40, 30), { corps: corps(45, 30) }).cout(en(50, 30))).toBeCloseTo(2 * Math.hypot(5, 0.8), 6);
  });

  it('refuse la porte trop étroite au corps large', () => {
    const e = espace(villeDe([maison('m', [10, 10, 22, 20], [0])]));
    expect([HOMME_M, 0.8].map((r) => e.pour(r).cheminsDepuis(en(16, 6)).cout(en(16, 13)))).toEqual([7, null]);
    expect(e.pour(0.8).trajet(en(16, 13), en(16, 13))).toEqual(en(16, 13));
  });

  it('rend sa portée : chaque point dans le budget, le but au même coût que seul', () => {
    const m = espace(villeDe([maison('ouest', [10, 10, 20, 14]), maison('est', [22, 10, 32, 14])])).pour(HOMME_M);
    const depart = en(21, 7), court = m.cheminsDepuis(depart, { budget: 20 }), portee = court.portee();
    expect(portee.length).toBeGreaterThan(4);
    for (const { p, cout } of portee) {
      expect(cout).toBeLessThanOrEqual(20);
      expect(court.cout(p)).toBeCloseTo(cout, 6);
      expect(m.cheminsDepuis(depart).cout(p)).toBeCloseTo(cout, 1);
    }
    expect(court.cout(en(21, 17))).toBeCloseTo(10, 6);
    expect(court.cout(en(21, 30))).toBeNull();
  });

  it('cherche par à-coups', () => {
    const recherche = espace(villeDe([maison('ouest', [10, 10, 20, 14])])).pour(HOMME_M).cheminsDepuis(en(15, 7)).chercher(en(15, 17));
    expect(recherche.next()).toEqual({ done: false, value: undefined });
  });
});

describe('le sol', () => {
  it('s’arrête au rayon du corps de la rive', () => {
    // La rive nord est à 22 m au droit de x = 30.
    const e = espace(villeDe([], [{ x: 0, nord: 20, sud: 30 }, { x: 60, nord: 24, sud: 34 }]));
    const jusqua = (rayon: number, y: number) => e.pour(rayon).trajet(en(30, 15), en(30, y))?.z ?? null;
    expect([21.6, 21.7].map((y) => jusqua(HOMME_M, y))).toEqual([0, null]);
    expect([21.1, 21.3].map((y) => jusqua(0.8, y))).toEqual([0, null]);
    expect(e.pour(HOMME_M).trajet(en(30, 15), en(30, 40))).toBeNull();
  });

  /** Des points le long de chaque volée du bâtiment `id`, leur cote, et ses planchers. */
  const reikland = monter(scenarioDeVille(lireVille(batimentsDuReikland, cat), 'exemplaires')), sonE = espace(reikland);
  const auLongDe = (id: string) => sonE.bati.plans.find((p) => p.id === id)!.volees.flatMap((v) => v.troncons.filter((t) => t.marches).flatMap((t) => [0.1, 0.3, 0.5, 0.7, 0.9].map((k) => (
    { volee: v.passage, p: en(t.a.x + (t.b.x - t.a.x) * k, t.a.y + (t.b.y - t.a.y) * k), h: t.bas + (t.haut - t.bas) * k }))));

  it('rend la cote de l’étage, et l’étage de la cote, sur une volée et dans une cave', () => {
    const points = auLongDe('maison-d-harzert');
    expect(new Set(points.map(({ volee }) => volee)).size).toBe(4);
    for (const { volee, p, h } of points) {
      const pose = sonE.pointA(p, h), z = pose.z!;
      expect(sonE.coteDe(pose)).toBeCloseTo(h, 6);
      expect(Number.isInteger(z)).toBe(false);
      if (volee.endsWith('trappe-de-cave')) expect(Math.floor(z)).toBe(-1);
    }
    const cave = en(23, 35, -1);
    expect(sonE.coteDe(cave)).toBe(-2.4);
    expect(sonE.pointA(cave, -2.4)).toEqual(cave);
    expect(sonE.pieceA(cave)).toEqual({ batiment: 'maison-d-harzert', niveau: -1, piece: 'cave' });
  });

  it('ne donne à aucun point de volée l’étage d’un plancher', () => {
    const points = auLongDe('entrepot-oldenhaller');
    expect(points.length).toBeGreaterThan(0);
    for (const { p, h } of points) {
      expect(Number.isInteger(sonE.pointA(p, h).z)).toBe(false);
      expect(sonE.pointA(p, h).z).not.toBe(sonE.pointA(p, h + 0.2).z);
    }
    expect(sonE.coteDe(en(42, 38, 1))).toBe(4.5);
  });
});

it('lit le bâti déposé au lieu de le calculer', () => {
  const scene = villeDe([maison('m', [10, 10, 22, 20], [0])]), depose = { ...batiDeLaScene(villeDe([]), cat) };
  deposerLeBati(scene, cat, depose);
  expect(espaceDeLaScene(scene, cat, { portesOuvertes: new Set() }).bati).toBe(depose);
});
