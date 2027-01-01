import { describe, expect, it } from 'vitest';
import { canonEdge, setTileCollapsed, type Scene } from '../scene';
import { setEdgeWall } from '../../sceneEdit/murs';
import { displayHeightAt } from './pente';
import { couronnesDesParcours, cretesDesFacades, type AreteCouronnee } from './creneaux';
import type { Face } from './types';
import { wallMatterM } from './montants';
import { gpToWorld, polyNormal } from './worldTris';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from '../sceneCatalogue.testkit';
import { scenePlanDefects } from '../../planDefects';
import { emptyScene } from '../sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'structureAppearance.json': [{
    id: 'courtine-de-la-suite', type: 'structureAppearance', label: 'Courtine du test',
    kit: 'moellons', face: '#887766', post: '#665544',
    parapet: {
      heightLevelFrac: 0.3, epaisseurM: 0.42, merlonM: 1.2, creneauM: 0.8,
      merlonHeightPx: 20, cordonM: 0.15, cordonSaillieM: 0.08, arasePx: 3,
    },
  }],
});
/** Une apparence à couronne, un terrain à bloc plein, un sol bâti sans bloc et le terrain de l'absence du catalogue. */
const [APPARENCE] = CAT['structureAppearance.json'];
const MUR = 'mur';
const PLANCHER = 'plancher';
const VIDE = 'vide';

/** Une scène de 4 × 3 cases : sa couche du sol, puis chaque couche de `hautes`, toutes vides hors des cases dites, à
 *  la case `i` le terrain et la hauteur que leur donne `cases` ; et un corps d'architecture dont une façade de
 *  l'apparence à couronne (`APPARENCE`) nomme les arêtes `aretes`. */
function scene(cases: Record<number, { z: number; terrain: string; hauteur: number }[]>, aretes: { x: number; y: number; side: 'N' | 'E' | 'S' | 'O'; z: number }[], hautes: number[] = []): Scene {
  const vide = emptyScene('crete-d-epreuve', 4, 3, CAT);
  const couche = (z: number, base: Scene['layers'][number]) => ({
    ...base,
    z,
    tiles: base.tiles.map((t, i) => cases[i]?.find((c) => c.z === z)?.terrain ?? (z === 0 ? t : VIDE)),
    height: base.tiles.map((_, i) => cases[i]?.find((c) => c.z === z)?.hauteur ?? 0),
  });
  const facade = { id: 'couronne', z: 0, appearance: APPARENCE.id, edges: aretes.map((a) => ({ ...canonEdge(a.x, a.y, a.side), z: a.z })) };
  return {
    ...vide,
    layers: [couche(0, vide.layers[0]), ...hautes.map((z) => couche(z, vide.layers[0]))],
    architecture: [{ id: 'ouvrage', storeys: [], facades: [facade], masses: [] }],
  };
}

/** Les crêtes de `s` : leur case maçonnée, leur arête et le côté de leur maçonnerie, rangées. */
const cretes = (s: Scene) => cretesDesFacades(s, CAT).map((c) => `${c.arete.side}@${c.arete.x},${c.arete.y}→${c.case.x},${c.case.y},${c.case.z}`).sort();

describe('la crête d’une façade couronnée (#6529)', () => {
  it('se dresse sur chaque arête de la façade dont une case domine l’autre colonne d’un pas, côté maçonnerie, à sa surface', () => {
    const s = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 0 }] }, [{ x: 1, y: 1, side: 'N', z: 0 }, { x: 1, y: 1, side: 'S', z: 0 }, { x: 1, y: 1, side: 'O', z: 0 }, { x: 1, y: 1, side: 'E', z: 0 }]);
    expect(cretes(s)).toEqual(['N@1,1→1,1,0', 'N@1,2→1,1,0', 'E@0,1→1,1,0', 'E@1,1→1,1,0'].sort());
    const [nord] = cretesDesFacades(s, CAT);
    expect(Math.min(...nord.faces.flatMap((f) => f.poly.map((p) => p.h)))).toBeCloseTo(displayHeightAt(s, 1, 1, 0, CAT), 9);
    expect(nord.faces.filter((f) => f.material.part === 'parapet').every((f) => f.poly.every((p) => p.y >= 0.5 - 1e-9)), 'le parapet côté case (1,1)').toBe(true);
  });

  it('n’en dresse aucune entre deux colonnes à moins d’un pas l’une de l’autre, et lit la plus haute surface de la colonne voisine aux étages qui ne dépassent pas la façade', () => {
    const contre = (hauteur: number) => cretes(scene({ 5: [{ z: 0, terrain: MUR, hauteur: 4 }], 6: [{ z: 0, terrain: MUR, hauteur }] }, [{ x: 1, y: 1, side: 'E', z: 0 }]));
    expect(contre(8)).toEqual(['E@1,1→2,1,0']);
    expect(contre(4.5)).toEqual([]);
    expect(contre(3.5)).toEqual([]);
    expect(contre(2)).toEqual(['E@1,1→1,1,0']);
    const etages = scene({ 5: [{ z: 1, terrain: PLANCHER, hauteur: 6 }], 6: [{ z: 1, terrain: PLANCHER, hauteur: 4 }, { z: 2, terrain: PLANCHER, hauteur: 12 }] }, [{ x: 1, y: 1, side: 'E', z: 1 }], [1, 2]);
    expect(cretes(etages), 'le plancher à 12 m de l’étage 2 n’entre pas dans la colonne voisine').toEqual(['E@1,1→1,1,1']);
  });

  it('n’en dresse aucune sur l’arête d’un mur, qui porte sa propre couronne, ni sur une case effondrée', () => {
    const haute = scene({ 5: [{ z: 1, terrain: PLANCHER, hauteur: 4 }] }, [{ x: 1, y: 1, side: 'N', z: 1 }, { x: 1, y: 1, side: 'E', z: 1 }], [1]);
    expect(cretes(haute)).toEqual(['E@1,1→1,1,1', 'N@1,1→1,1,1']);
    expect(cretes(setEdgeWall(haute, 1, 1, 'N', 1, 'wall'))).toEqual(['E@1,1→1,1,1']);
    expect(cretes(setTileCollapsed(haute, 1, 1, 1))).toEqual([]);
  });

  it('en dresse une sur l’arête d’un mur plus bas d’un pas que la maçonnerie, qui n’en habille que le pied', () => {
    const contre = (hauteur: number) => {
      const s = setEdgeWall(scene({ 5: [{ z: 0, terrain: MUR, hauteur }] }, [{ x: 1, y: 1, side: 'N', z: 0 }]), 1, 1, 'N', 0, 'wall');
      return { surface: displayHeightAt(s, 1, 1, 0, CAT), cretes: cretes(s) };
    };
    expect(contre(0).cretes, `maçonnerie à ${contre(0).surface} m, mur à sa hauteur`).toEqual([]);
    expect(contre(4).cretes, `maçonnerie à ${contre(4).surface} m, au-dessus du mur`).toEqual(['N@1,1→1,1,0']);
  });

  it('signale au plan l’arête couronnée sans crête ni mur d’arête, à sa place', () => {
    const plat = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 4 }], 6: [{ z: 0, terrain: MUR, hauteur: 4.5 }] }, [{ x: 1, y: 1, side: 'E', z: 0 }, { x: 1, y: 1, side: 'N', z: 0 }]);
    const defauts = (s: Scene) => scenePlanDefects(s, CAT).filter((d) => d.family === 'couronne-sans-denivele').map((d) => d.at);
    expect(defauts(plat)).toEqual([{ kind: 'edge', x: 1, y: 1, side: 'E', z: 0 }]);
    expect(defauts(setEdgeWall(plat, 1, 1, 'E', 0, 'wall'))).toEqual([]);
  });
});

const PARAPET = APPARENCE.parapet!;
/** Le côté d'une case des parcours d'épreuve, en mètres. */
const MPT = 2;
const arete = (x: number, y: number, side: 'N' | 'E', dedans: -1 | 0 | 1): AreteCouronnee => ({ x, y, side, baseH: 4, apparence: APPARENCE, dedans });
const pieces = (faces: readonly Face[], ...parts: string[]) => faces.filter((f) => parts.includes(f.material.part!));
const normale = (f: Face) => polyNormal(f.poly.map((p) => gpToWorld(p, MPT)))!;
/** Les dessus de merlon de `faces`, fondus de proche en proche le long de x : le début et la fin de chaque merlon, en mètres. */
function merlons(faces: readonly Face[]): [number, number][] {
  const dessus = pieces(faces, 'merlon').filter((f) => normale(f).y > 0.5).map((f): [number, number] => [Math.min(...f.poly.map((p) => p.x)), Math.max(...f.poly.map((p) => p.x))]).sort((a, b) => a[0] - b[0]);
  const fondus: [number, number][] = [];
  for (const [a, b] of dessus) {
    const dernier = fondus[fondus.length - 1];
    if (dernier && Math.abs(dernier[1] - a) < 1e-9) dernier[1] = b; else fondus.push([a, b]);
  }
  return fondus.map(([a, b]) => [+((a + 0.5) * MPT).toFixed(6), +((b + 0.5) * MPT).toFixed(6)]);
}

describe('la couronne d’un parcours (#6528)', () => {
  /** Trois arêtes nord alignées, la maçonnerie au sud : un parcours libre de six mètres, de x = -0,5 à x = 2,5. */
  const droit = couronnesDesParcours([0, 1, 2].map((x) => arete(x, 1, 'N', 1)), MPT);

  it('rythme ses merlons en mètres d’un bout à l’autre du parcours, symétriques, sans face à une limite de case ; un bout libre finit par un demi-créneau, sans merlon', () => {
    const tous = merlons(droit.flat());
    expect(tous).toHaveLength(Math.round(6 / (PARAPET.merlonM + PARAPET.creneauM)));
    expect(tous[0][0], 'un demi-créneau avant le premier merlon').toBeCloseTo((tous[1][0] - tous[0][1]) / 2, 6);
    expect(tous.map(([a, b]) => [+(6 - b).toFixed(6), +(6 - a).toFixed(6)]).reverse(), 'les deux bouts symétriques').toEqual(tous);
    const largeurs = tous.map(([a, b]) => +(b - a).toFixed(6));
    expect(new Set(largeurs).size, 'un seul merlon courant').toBe(1);
    expect(largeurs[0] / PARAPET.merlonM, 'au rythme de l’apparence, étiré de moins d’un quart').toBeGreaterThan(0.75);
    expect(largeurs[0] / PARAPET.merlonM).toBeLessThan(1.25);
    for (const limite of [0.5, 1.5]) expect(droit.flat().filter((f) => f.poly.every((p) => Math.abs(p.x - limite) < 1e-9))).toEqual([]);
    const casesDeTroisMetres = couronnesDesParcours([0, 1, 2].map((x) => arete(x, 1, 'N', 1)), 3).flat();
    expect(merlons(casesDeTroisMetres), 'le rythme suit les mètres du parcours, pas ses cases').toHaveLength(Math.round(9 / (PARAPET.merlonM + PARAPET.creneauM)));
  });

  it('porte un merlon entier sur chaque bras d’un angle saillant : la tour d’une case a un merlon par angle et un créneau par face', () => {
    const tour = couronnesDesParcours([arete(1, 1, 'N', 1), arete(1, 1, 'E', -1), arete(1, 2, 'N', -1), arete(0, 1, 'E', 1)], MPT);
    const nord = merlons(tour[0]);
    expect(nord).toHaveLength(2);
    expect([nord[0][0], nord[1][1]], 'un merlon à chaque angle').toEqual([2, 4]);
    const [bras, creneau] = [nord[0][1] - nord[0][0], nord[1][0] - nord[0][1]];
    expect(nord[1][1] - nord[1][0]).toBeCloseTo(bras, 6);
    expect(bras / creneau, 'merlon et créneau gardent la proportion de l’apparence').toBeCloseTo(PARAPET.merlonM / PARAPET.creneauM, 6);
    const longue = merlons(couronnesDesParcours([arete(1, 1, 'N', 1), arete(2, 1, 'N', 1), arete(3, 1, 'N', 1), arete(3, 1, 'E', -1), arete(0, 1, 'E', 1)], MPT).slice(0, 3).flat());
    expect(longue[0][1] - longue[0][0], 'le bras d’angle est un merlon entier, pas un demi').toBeCloseTo(longue[1][1] - longue[1][0], 5);
  });

  it('donne à chaque arête les faces de ses seules cases, coupées à la limite', () => {
    droit.forEach((faces, i) => {
      expect(faces.length).toBeGreaterThan(0);
      for (const f of faces) for (const p of f.poly) { expect(p.x).toBeGreaterThanOrEqual(i - 0.5 - 1e-9); expect(p.x).toBeLessThanOrEqual(i + 0.5 + 1e-9); }
    });
  });

  it('pose parapet, arase et merlons côté maçonnerie, affleurant l’arête, à l’épaisseur du parapet ; le cordon en saillie dehors, à son pied', () => {
    for (const dedans of [1, -1] as const) {
      const faces = couronnesDesParcours([arete(1, 1, 'N', dedans)], MPT)[0];
      const profondeurs = (parts: string[]) => pieces(faces, ...parts).flatMap((f) => f.poly.map((p) => (p.y - 0.5) * dedans * MPT));
      const plein = profondeurs(['parapet', 'arase', 'merlon']);
      expect([Math.min(...plein), Math.max(...plein)].map((v) => +v.toFixed(6))).toEqual([0, PARAPET.epaisseurM]);
      const cordon = profondeurs(['bande']);
      expect([Math.min(...cordon), Math.max(...cordon)].map((v) => +v.toFixed(6))).toEqual([-PARAPET.cordonSaillieM, 0]);
      const hauteurs = pieces(faces, 'bande').flatMap((f) => f.poly.map((p) => p.h));
      expect([Math.min(...hauteurs), Math.max(...hauteurs)].map((v) => +v.toFixed(6))).toEqual([4, +(4 + PARAPET.cordonM).toFixed(6)]);
    }
  });

  it('donne à la couronne d’un mur d’arête l’épaisseur du mur, centrée sur lui, un cordon sur chaque face ; son coude porte un merlon entier par bras', () => {
    const mur = wallMatterM(APPARENCE);
    expect(mur, 'le mur est le parapet : pas l’épaisseur d’une crête de bloc').not.toBe(PARAPET.epaisseurM);
    const [faces, coude] = couronnesDesParcours([arete(1, 1, 'N', 0), arete(1, 1, 'E', 0)], MPT);
    const profondeurs = (parts: string[]) => pieces(faces, ...parts).filter((f) => Math.abs(normale(f).z) > 0.5).flatMap((f) => f.poly.map((p) => (p.y - 0.5) * MPT));
    const plein = profondeurs(['parapet', 'arase', 'merlon']);
    expect([Math.min(...plein), Math.max(...plein)].map((v) => +v.toFixed(6))).toEqual([-mur / 2, mur / 2]);
    const cordon = profondeurs(['bande']);
    expect([Math.min(...cordon), Math.max(...cordon)].map((v) => +v.toFixed(6))).toEqual([-mur / 2 - PARAPET.cordonSaillieM, mur / 2 + PARAPET.cordonSaillieM].map((v) => +v.toFixed(6)));
    expect(merlons(faces).slice(-1)[0][1], 'un merlon jusqu’au coude').toBeCloseTo(4 + mur / 2, 6);
    expect(merlons(faces)[0][0], 'un demi-créneau au bout libre').toBeGreaterThan(2);
    expect(coude.length).toBeGreaterThan(0);
  });

  it('ferme ses volumes de faces qui portent leur dehors : les dessus vers le ciel, les joues loin de leur matière, les bouts d’un parcours libre fermés', () => {
    const faces = couronnesDesParcours([arete(1, 1, 'N', 1)], MPT)[0];
    expect(faces.every((f) => f.oriented)).toBe(true);
    for (const f of faces) {
      const n = normale(f);
      const milieu = { x: f.poly.reduce((s, p) => s + p.x, 0) / f.poly.length, y: f.poly.reduce((s, p) => s + p.y, 0) / f.poly.length };
      if (Math.abs(n.y) > 0.5) expect(n.y, 'aucun dessous').toBeGreaterThan(0);
      else if (Math.abs(n.z) > 0.5) expect(Math.sign(n.z), 'une joue regarde hors de sa pièce').toBe(f.material.part === 'bande' ? (milieu.y < 0.5 - 1e-9 ? -1 : 1) : milieu.y < 0.5 + 1e-9 ? -1 : 1);
    }
    for (const [bout, sens] of [[0.5, -1], [1.5, 1]] as const) {
      const fermetures = faces.filter((f) => f.poly.every((p) => Math.abs(p.x - bout) < 1e-9));
      expect(fermetures.map((f) => f.material.part).sort(), 'aucun merlon au bout libre').toEqual(['arase', 'bande', 'parapet']);
      for (const f of fermetures) expect(Math.sign(normale(f).x)).toBe(sens);
    }
  });

  it('joint deux parcours en onglet à l’angle saillant d’une maçonnerie : un merlon d’angle, sans bout ni recouvrement', () => {
    const [nord, est] = couronnesDesParcours([arete(1, 1, 'N', 1), arete(1, 1, 'E', -1)], MPT);
    const e = PARAPET.epaisseurM / MPT;
    const dessus = (faces: readonly Face[]) => pieces(faces, 'merlon').filter((f) => normale(f).y > 0.5);
    const auCoin = (faces: readonly Face[]) => dessus(faces).filter((f) => f.poly.some((p) => Math.abs(p.x - 1.5) < 1e-9 && Math.abs(p.y - 0.5) < 1e-9));
    for (const faces of [nord, est]) {
      expect(auCoin(faces)).toHaveLength(1);
      expect(auCoin(faces)[0].poly.some((p) => Math.abs(p.x - (1.5 - e)) < 1e-9 && Math.abs(p.y - (0.5 + e)) < 1e-9), 'l’onglet rejoint le coin intérieur').toBe(true);
    }
    expect(nord.filter((f) => f.poly.every((p) => Math.abs(p.x - 1.5) < 1e-9)), 'aucun bout à l’angle').toEqual([]);
    expect(est.filter((f) => f.poly.every((p) => Math.abs(p.y - 0.5) < 1e-9))).toEqual([]);
    expect(nord.filter((f) => f.poly.every((p) => Math.abs(p.x - 0.5) < 1e-9)).length, 'le bout libre reste fermé').toBeGreaterThan(0);
  });

  it('rallonge l’onglet à l’angle rentrant, et ne chaîne ni deux hauteurs ni deux côtés de maçonnerie', () => {
    const [nord] = couronnesDesParcours([arete(1, 1, 'N', 1), arete(0, 0, 'E', -1)], MPT);
    const xs = pieces(nord, 'parapet').flatMap((f) => f.poly.map((p) => p.x));
    expect(Math.min(...xs)).toBeCloseTo(0.5 - PARAPET.epaisseurM / MPT, 9);
    const haut = { ...arete(2, 1, 'N', 1), baseH: 8 };
    for (const voisine of [haut, arete(2, 1, 'N', -1)]) {
      const [seule] = couronnesDesParcours([arete(1, 1, 'N', 1), voisine], MPT);
      expect(merlons(seule)).toEqual(merlons(couronnesDesParcours([arete(1, 1, 'N', 1)], MPT)[0]));
    }
  });

  it('garde continu le parcours d’une couche quand une couronne d’une autre hauteur se pose sur l’une de ses arêtes', () => {
    const parcours = [0, 1, 2].map((x) => arete(x, 1, 'N', 1));
    const etage = { ...arete(1, 1, 'N', 1), baseH: 8 };
    expect(merlons(couronnesDesParcours([...parcours, etage], 3).slice(0, 3).flat())).toEqual(merlons(couronnesDesParcours(parcours, 3).flat()));
  });
});

describe('la rencontre de deux couronnes (#6531)', () => {
  /** Les bornes en y (en cases) des faces `faces`. */
  const enY = (faces: readonly Face[]) => { const ys = faces.flatMap((f) => f.poly.map((p) => p.y)); return [Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(6)); };
  const mur = wallMatterM(APPARENCE) / MPT;
  /** Un mur d'arête qui file en x sur la ligne y = 0,5 (les arêtes nord des cases 0 à 2 de la rangée 1), et un mur qui
   *  le butte en son milieu (l'arête est de la case (1, 1), de y = 0,5 à 1,5), à `baseH` mètres. */
  const enT = (baseH: number) => couronnesDesParcours([...[0, 1, 2].map((x) => arete(x, 1, 'N', 0)), { ...arete(1, 1, 'E', 0), baseH }], MPT);

  it('arrête le mur qui en butte un autre à sa face, sans recouvrement ; le traverse jusqu’à sa face opposée s’il le couvre', () => {
    expect(enY(enT(4)[3])[0], 'à la face du mur traversant').toBeCloseTo(0.5 + mur / 2, 6);
    expect(enY(enT(6)[3])[0], 'plus haut, jusqu’à sa face opposée').toBeCloseTo(0.5 - mur / 2, 6);
  });

  it('ferme l’angle saillant de deux crêtes de hauteurs différentes : la plus haute se prolonge de l’épaisseur de l’autre, l’autre s’arrête à l’angle', () => {
    const [nord, est] = couronnesDesParcours([arete(1, 1, 'N', 1), { ...arete(1, 1, 'E', -1), baseH: 6 }], MPT);
    expect(enY(est)[0], 'la plus haute couvre le coin').toBeCloseTo(0.5 - PARAPET.epaisseurM / MPT, 6);
    const xs = nord.flatMap((f) => f.poly.map((p) => p.x));
    expect(Math.max(...xs), 'la plus basse s’arrête à l’angle').toBeCloseTo(1.5, 6);
  });
});
