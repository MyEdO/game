import { describe, expect, it } from 'vitest';
import { emptyScene, type Scene } from '../scene';
import { couronnesDesParcours, cretesDePerimetre, type AreteCouronnee } from './creneaux';
import type { Face } from './types';
import { wallMatterM } from './montants';
import { gpToWorld, polyNormal } from './worldTris';
import { catalogueDeTest, livreDe } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../../banc.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));
/** Une apparence à couronne, un terrain à bloc plein, un sol bâti sans bloc et le terrain de l'absence du catalogue. */
const APPARENCE = CAT['structureAppearance.json'].find((a) => a.parapet)!;
const crenelure = APPARENCE.id;
const MUR = CAT['terrains.json'].find((t) => t.solidHeightM !== undefined)!.id;
const PLANCHER = CAT['terrains.json'].find((t) => t.built && t.walkable && t.solidHeightM === undefined)!.id;
const VIDE = CAT['terrains.json'].find((t) => t.absence)!.id;

/** Une scène de 4 × 3 cases : sa couche du sol, puis chaque couche de `hautes`, toutes vides hors des cases dites, à
 *  la case `i` le terrain, la hauteur et la crénelure (`crenelure`, sauf `nue`) que leur donne `cases`. */
function scene(cases: Record<number, { z: number; terrain: string; hauteur: number; nue?: true }[]>, hautes: number[] = []): Scene {
  const vide = emptyScene('crete-d-epreuve', 4, 3, CAT);
  const couche = (z: number, base: Scene['layers'][number]) => ({
    ...base,
    z,
    tiles: base.tiles.map((t, i) => cases[i]?.find((c) => c.z === z)?.terrain ?? (z === 0 ? t : VIDE)),
    height: base.tiles.map((_, i) => cases[i]?.find((c) => c.z === z)?.hauteur ?? 0),
    crenellated: base.tiles.map((_, i) => (cases[i]?.some((c) => c.z === z && !c.nue) ? crenelure : null)),
  });
  return { ...vide, layers: [couche(0, vide.layers[0]), ...hautes.map((z) => couche(z, vide.layers[0]))] };
}

/** Les côtés de la case (x, y) où se dresse une crête, rangés. */
const cotes = (s: Scene, x: number, y: number) => cretesDePerimetre(s, CAT).filter((c) => c.case.x === x && c.case.y === y).map((c) => `${c.arete.side}@${c.arete.x},${c.arete.y}`).sort();

describe('la crête de périmètre d’une zone crénelée (#6518)', () => {
  it('file sans crête d’une case de courtine à la suivante, garde la sienne à la tour au-dessus de la courtine, aucune à la courtine contre la tour', () => {
    const s = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 0 }], 6: [{ z: 0, terrain: MUR, hauteur: 0 }], 7: [{ z: 0, terrain: MUR, hauteur: 4 }] });
    expect(cotes(s, 1, 1)).toEqual(['N@1,1', 'N@1,2', 'E@0,1'].sort());
    expect(cotes(s, 2, 1)).toEqual(['N@2,1', 'N@2,2'].sort());
    expect(cotes(s, 3, 1)).toEqual(['E@2,1', 'E@3,1', 'N@3,1', 'N@3,2'].sort());
  });

  it('garde la crête d’un rempart contre la colonne voisine dont la seule surface crénelée le domine de plus d’un pas', () => {
    const s = scene({ 5: [{ z: 0, terrain: MUR, hauteur: 0 }], 6: [{ z: 1, terrain: PLANCHER, hauteur: 12 }] }, [1]);
    expect(cotes(s, 1, 1)).toContain('E@1,1');
  });

  it('n’en dresse aucune contre une masse nue qui monte plus haut, ni contre celle qui s’arrête à moins d’un pas sous elle ; la garde au-dessus d’une masse plus basse', () => {
    const contre = (hauteur: number) => cotes(scene({ 5: [{ z: 0, terrain: MUR, hauteur: 4 }], 6: [{ z: 0, terrain: MUR, hauteur, nue: true }] }), 1, 1);
    expect(contre(8)).not.toContain('E@1,1');
    expect(contre(4.5)).not.toContain('E@1,1');
    expect(contre(3.5)).not.toContain('E@1,1');
    expect(contre(2)).toContain('E@1,1');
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
