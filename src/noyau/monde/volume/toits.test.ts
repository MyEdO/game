import { describe, it, expect } from 'vitest';
import { buildRoofs } from './geometrieDuToit';
import { clearedSpace } from './abris';
import {
  fieldHeightAt,
  roofPans,
  massRoomZoneIds,
  massSpaceCells,
  nappeKey,
  resolveMass,
  resolveNappes,
  riseAt,
  type NappeDeCorps,
  type NappeDEmprise,
  type RoofShapeSpec,
} from './toits';
import { gableEnds, pignonsDesNappes } from './pignons';
import { nappeDeCorps, pansDesNappes } from './pansDuToit';
import { massFootprintCells } from '../buildings';
import type { Face, GP } from './types';
import { WALL_H_M } from '../iso';
import { roofMaterial } from './matieres';
import { MISSING_ID, MISSING_TONE } from './missing';
import { emptyScene, type BuildingMass, type Emprise, type Scene, type WallSeg } from '../scene';
import { addLayer, fillTerrainRect, paintTiles, putLayer } from '../../sceneEdit/terrain';
import { effectiveArchitecture, rederiveRoofMasses, toitureEffective } from '../../sceneEdit/toitures';
import { setSceneEmprises } from '../../sceneEdit/racine';
import { casesCouvertes, empriseResolue } from './emprises';
import { rectangle } from './emprises.testkit';
import { METRES_PER_LEVEL } from '../relief';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { encloseRect, perimeterWallSegs } from '../../sceneEdit.testkit';
import { RELAIS_COUVERT, relaisCouvert } from '../../../scenes/fixtures/volumes.testkit';
import { ornementsDuBati } from './ornements';
import { piecesDeToitDeLaScene } from '../piecesDeToit';

/** Les nappes de corps de `scene` (`resolveNappes`). */
const nappesDeCorps = (scene: Scene): NappeDeCorps[] => [...resolveNappes(scene, CAT).values()].filter((n): n is NappeDeCorps => 'mass' in n);
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, terrainDeTest } from '../sceneCatalogue.testkit';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('pave', { built: true, kitDEscalier: 'pierre' })],
  'buildings.json': [
    ...LIVRE_DE_SCENE['buildings.json'],
    { id: 'forge', type: 'buildings', label: 'Forge du test', maison: 'Corps qui porte un ornement au faîte.', features: [{ id: 'cheminee', anchor: 'ridge' }] },
  ],
  'props.json': [decorBoiteDeTest('cheminee')],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'].filter((m) => m.id !== 'tuile'),
    { id: 'tuile', type: 'materials', label: 'Tuile du test', domain: 'roof', couverture: true, kit: 'tuile', eaveOverhangM: 0.6, fasciaDropM: 0.18, ridgeCap: '#773322' },
    { id: 'chaume', type: 'materials', label: 'Chaume du test', domain: 'roof', couverture: true, kit: 'chaume', eaveOverhangM: 0.7, ridgeCap: '#886633' },
  ],
  'structureAppearance.json': [
    { id: 'plain', type: 'structureAppearance', label: 'Mur d’arête du test', kit: 'colombage', face: '#887766', post: '#665544', window: { glass: '#789abc' } },
    { id: 'mur-a-ossature-en-bois', type: 'structureAppearance', label: 'Ossature du test', kit: 'colombage', face: '#886544', post: '#443322' },
    { id: 'mur-en-bois', type: 'structureAppearance', label: 'Paroi du test', kit: 'colombage', face: '#99885c', post: '#665522' },
    { id: 'mur-en-pierres-seches', type: 'structureAppearance', label: 'Pierres sèches du test', kit: 'pierres-seches', face: '#837f74', post: '#665e50' },
  ],
});

// Builder de TOITS du pivot : on teste la FUSION EN PANS CONTINUS — un polygone par pan, cellules-selles scindées en triangles PLANS le long de
// l'arêtier, faîte et arêtiers en arêtes COMMUNES de deux pans —, les hauteurs en MÈTRES, les vérités
// de scène (visible, roofOccupied), et la dérivation par MASSE (#823) : `hip` par distance de Tchebychev au bord
// (noues/croupes automatiques sur un corps en L, jamais une boîte englobante) et `roomZoneIds` DÉRIVÉS des zones
// intérieures que l'emprise recouvre (jamais un champ authoré).

/** Pente (m par case de profondeur) des fixtures de pavage brut. */
const S = 0.5;

function rect(x0: number, y0: number, w: number, h: number): Set<string> {
  const out = new Set<string>();
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) out.add(`${x},${y}`);
  return out;
}

/** Pose une COTE métrique de relief sur une couche (toute la couche, ou les seules `cells`) — la
 *  vérité que `heightAt` porte et d'où se dressent les murs (`piedDeLArete`). */
function coter(scene: Scene, z: number, metres: number, cells?: readonly { x: number; y: number }[]): void {
  const layer = scene.layers.find((l) => l.z === z)!;
  const { w, h } = scene.dimensions;
  const height = layer.height ?? new Array<number>(w * h).fill(0);
  for (const c of cells ?? [...Array(w * h)].map((_, i) => ({ x: i % w, y: Math.floor(i / w) }))) height[c.y * w + c.x] = metres;
  layer.height = height;
}

/** Forme HIP par défaut des tests de pavage bruts — reproduit le pavage « sans shape »
 *  (distance de Tchebychev au bord × `S`, la même formule pour toute forme y compris un L). */
const hip = (eaveHeightM = 0, pitch = S): RoofShapeSpec => ({ profile: 'hip', ridge: 'x', pitch, eaveHeightM });

/** Sommets d'un polygone, triés (x,y,h) — compare des boucles sans dépendre du point de départ. */
const vertsOf = (f: Face) => [...f.poly].sort((a, b) => a.x - b.x || a.y - b.y || a.h - b.h);
const partsOf = (faces: Face[]) => faces.map((f) => f.material.part).sort();
/** Arêtes COMMUNES à deux pans (faîte, arêtiers, noues) : un côté de polygone que deux faces portent. */
function sharedEdges(faces: Face[]): [GP, GP][] {
  const k = (p: GP) => `${p.x},${p.y},${p.h}`;
  const seen = new Map<string, { edge: [GP, GP]; n: number }>();
  for (const f of faces)
    f.poly.forEach((a, i) => {
      const b = f.poly[(i + 1) % f.poly.length];
      const key = [k(a), k(b)].sort().join('|');
      const e = seen.get(key) ?? seen.set(key, { edge: [a, b], n: 0 }).get(key)!;
      e.n++;
    });
  return [...seen.values()].filter((e) => e.n === 2).map((e) => e.edge);
}

/** Le polygone est-il PLAN ? (fit du plan sur 3 sommets non colinéaires, résidu nul partout). */
function isPlanar(f: Face): boolean {
  const [p0, ...rest] = f.poly;
  let basis: [GP, GP] | null = null;
  for (let i = 0; i < rest.length - 1 && !basis; i++) {
    const a = rest[i], b = rest[i + 1];
    if ((a.x - p0.x) * (b.y - p0.y) - (a.y - p0.y) * (b.x - p0.x) !== 0) basis = [a, b];
  }
  if (!basis) return true; // dégénéré (colinéaire) : rien à vérifier
  const [a, b] = basis;
  const det = (a.x - p0.x) * (b.y - p0.y) - (a.y - p0.y) * (b.x - p0.x);
  const gx = ((a.h - p0.h) * (b.y - p0.y) - (a.y - p0.y) * (b.h - p0.h)) / det;
  const gy = ((a.x - p0.x) * (b.h - p0.h) - (a.h - p0.h) * (b.x - p0.x)) / det;
  return f.poly.every((p) => Math.abs(p0.h + gx * (p.x - p0.x) + gy * (p.y - p0.y) - p.h) < 1e-9);
}

describe('roofPans — rectangle 4×2 : 4 pans EXACTS + faîte (hip)', () => {
  const { faces } = roofPans(rect(0, 0, 4, 2), 'tuile', undefined, hip());

  it('4 pans, un par orientation, tous PLANS', () => {
    expect(faces).toHaveLength(4);
    expect(partsOf(faces)).toEqual(['E', 'N', 'O', 'S']);
    for (const f of faces) {
      expect(f.material).toMatchObject({ domain: 'roof', id: 'tuile' });
      expect(isPlanar(f)).toBe(true);
    }
  });

  it('pan N = trapèze égout(4)→faîte(2) ; pan E = triangle — sommets exacts (GP, coins de grille ±0.5)', () => {
    const north = faces.find((f) => f.material.part === 'N')!;
    expect(vertsOf(north)).toEqual([
      { x: -0.5, y: -0.5, h: 0 },
      { x: 0.5, y: 0.5, h: S },
      { x: 2.5, y: 0.5, h: S },
      { x: 3.5, y: -0.5, h: 0 },
    ]);
    const east = faces.find((f) => f.material.part === 'E')!;
    expect(vertsOf(east)).toEqual([
      { x: 2.5, y: 0.5, h: S },
      { x: 3.5, y: -0.5, h: 0 },
      { x: 3.5, y: 1.5, h: 0 },
    ]);
  });

  it('UN faîte d’une seule arête, et 4 arêtiers, en arêtes COMMUNES de deux pans', () => {
    const communes = sharedEdges(faces);
    const faites = communes.filter(([a, b]) => a.h === b.h);
    expect(faites).toHaveLength(1);
    expect([...faites[0]].sort((p, q) => p.x - q.x)).toEqual([
      { x: 0.5, y: 0.5, h: S },
      { x: 2.5, y: 0.5, h: S },
    ]);
    expect(communes.filter(([a, b]) => a.h !== b.h)).toHaveLength(4);
  });
});

describe('roofPans — pyramide 4×4 : selles du centre TRIANGULÉES, apex partagé', () => {
  const { faces } = roofPans(rect(0, 0, 4, 4), 'tuile', undefined, hip());

  it('4 pans TRIANGLES nets (aucune selle émise), apex unique à 2 crans', () => {
    expect(faces).toHaveLength(4);
    expect(partsOf(faces)).toEqual(['E', 'N', 'O', 'S']);
    for (const f of faces) {
      expect(f.poly).toHaveLength(3);
      expect(isPlanar(f)).toBe(true);
      expect(f.poly.some((p) => p.x === 1.5 && p.y === 1.5 && Math.abs(p.h - 2 * S) < 1e-9)).toBe(true);
    }
  });

  it('aucun faîte (apex ponctuel) : 4 arêtiers pleine diagonale, chacun une seule arête coin → apex', () => {
    const aretiers = sharedEdges(faces);
    expect(aretiers).toHaveLength(4);
    for (const a of aretiers) {
      const [lo, hi] = [...a].sort((p, q) => p.h - q.h);
      expect(lo.h).toBe(0); // du coin d'égout…
      expect(hi).toMatchObject({ x: 1.5, y: 1.5 }); // …jusqu'à l'apex
    }
  });
});

describe('roofPans — forme en L : arêtiers/noue triangulés SANS selle (hip, croupes ET noues automatiques)', () => {
  const L = new Set([...rect(0, 0, 4, 2), ...rect(0, 2, 2, 2)]);
  const { faces } = roofPans(L, 'tuile', undefined, hip());

  it('6 pans TOUS PLANS (N, O, 2×E, 2×S) — plus aucune quad-selle', () => {
    expect(partsOf(faces)).toEqual(['E', 'E', 'N', 'O', 'S', 'S']);
    for (const f of faces) expect(isPlanar(f)).toBe(true);
  });

  it('la NOUE du coin rentrant est une arête commune nette : (0.5,0.5) au faîte → (1.5,1.5) au creux', () => {
    const noue = sharedEdges(faces).find(
      (a) => a.some((p) => p.x === 0.5 && p.y === 0.5) && a.some((p) => p.x === 1.5 && p.y === 1.5),
    )!;
    expect(noue).toBeTruthy();
    const [lo, hi] = [...noue].sort((p, q) => p.h - q.h);
    expect(hi).toMatchObject({ x: 0.5, y: 0.5, h: S }); // haut de la noue (sommet intérieur)
    expect(lo).toMatchObject({ x: 1.5, y: 1.5, h: 0 }); // creux au coin rentrant
  });

  it('2 faîtes (bras long + bras court)', () => {
    expect(sharedEdges(faces).filter(([a, b]) => a.h === b.h)).toHaveLength(2);
  });
});

/**
 * #4471 — la croupe d'une emprise rectiligne est son SQUELETTE DROIT : la montée d'un point est sa distance de
 * Tchebychev au bord, soit le plus grand demi-côté d'un carré centré sur lui qui tienne dans l'emprise. Un pan PLAN par
 * côté d'emprise, chacun montant à `S` perpendiculairement à son égout ; arêtiers et noues à 45°.
 */
describe('roofPans — croupe d’une emprise en L, T ou U : un pan par côté, sur la distance de Tchebychev au bord (#4471)', () => {
  const sans = (cells: Set<string>, trou: Set<string>) => new Set([...cells].filter((k) => !trou.has(k)));
  const FORMES: { nom: string; cells: Set<string>; cotes: number }[] = [
    { nom: 'L 8×6 entaillé de 4×3', cells: sans(rect(0, 0, 8, 6), rect(4, 0, 4, 3)), cotes: 6 },
    { nom: 'L 7×5 entaillé de 3×2 (portées impaires)', cells: sans(rect(0, 0, 7, 5), rect(4, 0, 3, 2)), cotes: 6 },
    { nom: 'T, barre 9×3 et pied 3×5', cells: new Set([...rect(0, 0, 9, 3), ...rect(3, 3, 3, 5)]), cotes: 8 },
    { nom: 'U 9×6 entaillé de 3×4', cells: sans(rect(0, 0, 9, 6), rect(3, 0, 3, 4)), cotes: 8 },
  ];
  /** La montée attendue en `(x, y)` (repère des coins de case) : `S` fois la distance de Tchebychev à la plus proche
   *  case HORS de l'emprise. */
  const montee = (cells: Set<string>, x: number, y: number): number => {
    let d = Infinity;
    for (let cx = -1; cx <= 10; cx++)
      for (let cy = -1; cy <= 9; cy++)
        if (!cells.has(`${cx},${cy}`)) d = Math.min(d, Math.max(0, cx - x, x - cx - 1, cy - y, y - cy - 1));
    return S * d;
  };

  it.each(FORMES)('$nom : autant de pans que de côtés, chacun PLAN et montant à S droit depuis son égout', ({ cells, cotes }) => {
    const { faces, pans } = roofPans(cells, 'tuile', undefined, hip());
    expect(pans).toHaveLength(cotes);
    for (const f of faces) expect(isPlanar(f)).toBe(true);
    for (const { gx, gy } of pans) {
      expect(Math.min(Math.abs(gx), Math.abs(gy))).toBeCloseTo(0, 9);
      expect(Math.max(Math.abs(gx), Math.abs(gy))).toBeCloseTo(S, 9);
    }
  });

  it.each(FORMES)('$nom : chaque sommet de pan est à la montée de Tchebychev', ({ cells }) => {
    for (const f of roofPans(cells, 'tuile', undefined, hip()).faces)
      for (const p of f.poly) expect(p.h, `(${p.x}, ${p.y})`).toBeCloseTo(montee(cells, p.x + 0.5, p.y + 0.5), 9);
  });

  it.each(FORMES)('$nom : la montée de tout point, entier ou non, est sa distance de Tchebychev au bord', ({ cells }) => {
    const shape = hip();
    for (const key of cells) {
      const [x, y] = key.split(',').map(Number);
      for (const dx of [0, 0.25, 0.5, 0.75, 1])
        for (const dy of [0, 0.25, 0.5, 0.75, 1])
          expect(riseAt({ x: x + dx, y: y + dy }, cells, shape), `(${x + dx}, ${y + dy})`).toBeCloseTo(montee(cells, x + dx, y + dy), 9);
    }
  });
});

/**
 * L'APPENTIS DE COUR (#6530) : un `shed` d'égout `cour` monte à `S` depuis le bord des cours que son emprise enclôt, sur
 * la distance de Tchebychev : égout côté cour, faîte au bord extérieur, noues à 45° aux angles, aucun pignon.
 */
describe('appentis de cour — un toit qui fait le tour d’une cour (#6530)', () => {
  const sans = (cells: Set<string>, trou: Set<string>) => new Set([...cells].filter((k) => !trou.has(k)));
  const COUR = rect(2, 2, 6, 3);
  const ANNEAU = sans(rect(0, 0, 10, 7), COUR);
  const deCour = (eaveHeightM = 0): RoofShapeSpec => ({ profile: 'shed', ridge: 'x', pitch: S, eaveHeightM, eaveSide: 'cour' });
  /** La montée attendue en `(x, y)` (repère des coins de case) : `S` fois la distance de Tchebychev à la cour. */
  const montee = (x: number, y: number): number => {
    let d = Infinity;
    for (const key of COUR) {
      const [cx, cy] = key.split(',').map(Number);
      d = Math.min(d, Math.max(0, cx - x, x - cx - 1, cy - y, y - cy - 1));
    }
    return S * d;
  };

  it('quatre pans plans, un par côté de la cour, chacun descendant vers elle à S', () => {
    const { faces, pans } = roofPans(ANNEAU, 'tuile', undefined, deCour());
    expect(partsOf(faces)).toEqual(['E', 'N', 'O', 'S']);
    for (const f of faces) expect(isPlanar(f)).toBe(true);
    // galerie nord (y < 2) : monte vers −y, donc descend au sud ; galerie ouest (x < 2) : descend à l'est
    const pan = (part: string) => pans.find((p) => p.face.material.part === part)!;
    expect([pan('S').gx, pan('S').gy]).toEqual([expect.closeTo(0, 9), expect.closeTo(-S, 9)]);
    expect([pan('N').gx, pan('N').gy]).toEqual([expect.closeTo(0, 9), expect.closeTo(S, 9)]);
    expect([pan('E').gx, pan('E').gy]).toEqual([expect.closeTo(-S, 9), expect.closeTo(0, 9)]);
    expect([pan('O').gx, pan('O').gy]).toEqual([expect.closeTo(S, 9), expect.closeTo(0, 9)]);
    expect(Math.min(...pan('S').face.poly.map((p) => p.y))).toBe(-0.5);
    expect(Math.max(...pan('E').face.poly.map((p) => p.x))).toBe(1.5);
  });

  it('égout au bord de la cour, faîte au bord extérieur : chaque sommet est à la montée de Tchebychev à la cour', () => {
    for (const f of roofPans(ANNEAU, 'tuile', undefined, deCour(4)).faces)
      for (const p of f.poly) expect(p.h, `(${p.x}, ${p.y})`).toBeCloseTo(4 + montee(p.x + 0.5, p.y + 0.5), 9);
    for (const [x, y] of [[0, 0], [10, 0], [10, 7], [0, 7], [5, 0], [0, 3]]) expect(riseAt({ x, y }, ANNEAU, deCour())).toBeCloseTo(2 * S, 9);
    for (const [x, y] of [[2, 2], [8, 5], [5, 2], [2, 3.5]]) expect(riseAt({ x, y }, ANNEAU, deCour())).toBeCloseTo(0, 9);
    expect(riseAt({ x: 1.25, y: 3 }, ANNEAU, deCour())).toBeCloseTo(0.75 * S, 9);
  });

  it('quatre noues à 45°, de chaque angle de la cour (égout) à l’angle extérieur (faîte)', () => {
    const noues = sharedEdges(roofPans(ANNEAU, 'tuile', undefined, deCour()).faces);
    expect(noues).toHaveLength(4);
    for (const noue of noues) {
      const [bas, haut] = [...noue].sort((p, q) => p.h - q.h);
      expect(bas.h).toBeCloseTo(0, 9);
      expect(haut.h).toBeCloseTo(2 * S, 9);
      expect(Math.abs(haut.x - bas.x)).toBe(2);
      expect(Math.abs(haut.y - bas.y)).toBe(2);
    }
  });

  it('l’avant-toit ne borde que la cour : quatre soffites à la cote de l’égout, aucun au bord extérieur', () => {
    const { faces } = roofPans(ANNEAU, 'tuile', { overhang: 0.25, fasciaDrop: 0.2 }, deCour(4));
    const soffites = faces.filter((f) => f.material.part === 'soffite');
    expect(soffites).toHaveLength(4);
    expect(faces.filter((f) => f.material.part === 'fascia')).toHaveLength(4);
    for (const s of soffites) {
      expect(Math.max(...s.poly.map((p) => p.h))).toBeCloseTo(4, 9);
      expect(Math.min(...s.poly.map((p) => p.h))).toBeCloseTo(4 - 0.25 * S, 9);
    }
    // aux angles de la cour, rentrants, les soffites se coupent en onglet : le bord extérieur recule du débord
    const nord = soffites.find((s) => s.poly.every((p) => p.y < 2))!;
    expect(nord.poly.map((p) => [p.x, p.y]).sort((a, b) => a[1] - b[1] || a[0] - b[0])).toEqual([[1.5, 1.5], [7.5, 1.5], [1.75, 1.75], [7.25, 1.75]]);
  });

  it('aucun pignon : le faîte s’adosse, chaque côté du bord extérieur fermé du sommet des murs à la nappe', () => {
    const fermetures = gableEnds(ANNEAU, deCour(4));
    expect(fermetures.map((f) => f.edges.length).sort((a, b) => a - b)).toEqual([7, 7, 10, 10]);
    for (const f of fermetures) {
      expect(f.poly).toHaveLength(4);
      expect(f.poly.map((p) => p.h).sort((a, b) => a - b)).toEqual([4, 4, expect.closeTo(4 + 2 * S, 9), expect.closeTo(4 + 2 * S, 9)]);
      for (const c of f.inside) expect(ANNEAU.has(`${c.x},${c.y}`)).toBe(true);
      for (const c of f.outside) expect(ANNEAU.has(`${c.x},${c.y}`) || COUR.has(`${c.x},${c.y}`)).toBe(false);
    }
    // le bord nord porte les arêtes N de ses cases, le bord est les arêtes E des siennes
    expect(fermetures.find((f) => f.outside[0].y === -1)!.edges).toEqual([...Array(10)].map((_, x) => ({ x, y: 0, side: 'N' })));
    expect(fermetures.find((f) => f.outside[0].x === 10)!.edges).toEqual([...Array(7)].map((_, y) => ({ x: 9, y, side: 'E' })));
  });

  it('un bord extérieur jointif à un autre volume ne se ferme pas, case par case', () => {
    const fermetures = gableEnds(ANNEAU, deCour(4), (x, y) => y === -1 && x >= 3 && x <= 6);
    const nord = fermetures.filter((f) => f.outside[0].y === -1);
    expect(nord.map((f) => f.edges.map((e) => e.x))).toEqual([[0, 1, 2], [7, 8, 9]]);
    expect(fermetures).toHaveLength(5);
  });

  it('une galerie plus large d’un côté monte plus haut de ce côté, à la même pente', () => {
    const large = sans(rect(0, 0, 10, 9), COUR);
    expect(riseAt({ x: 5, y: 9 }, large, deCour())).toBeCloseTo(4 * S, 9);
    expect(riseAt({ x: 5, y: 0 }, large, deCour())).toBeCloseTo(2 * S, 9);
  });

  it('une emprise sans cour n’a aucun égout de cour : sa nappe reste à plat', () => {
    expect(riseAt({ x: 1, y: 1 }, rect(0, 0, 4, 2), deCour())).toBe(0);
    expect(riseAt({ x: 1, y: 1 }, sans(rect(0, 0, 4, 4), rect(1, 0, 2, 3)), deCour())).toBe(0); // un U : sa cour est ouverte
  });

  it('en scène : la masse d’un cloître sert ses quatre pans et ses noues, sans pignon ni faîtière', () => {
    const scene = emptyScene('cloitre', 14, 12, CAT);
    const footprint = [{ x: 2, y: 2, w: 10, h: 2 }, { x: 2, y: 7, w: 10, h: 2 }, { x: 2, y: 4, w: 2, h: 3 }, { x: 10, y: 4, w: 2, h: 3 }];
    const COUR_A_CIEL_OUVERT = { x: 4, y: 4, w: 6, h: 3 };
    scene.architecture = [{ id: 'cloitre', label: 'Cloître', storeys: [], facades: [], masses: [
      { id: 'galerie', z: 0, footprint, niveaux: 1, profilDuToit: 'shed', eaveSide: 'cour', pitchDeg: 30, material: { id: 'tuile' } },
    ] }];
    const toits = buildRoofs(scene, undefined, CAT);
    expect(toits.map((t) => t.panId).sort()).toEqual(['e-0', 'n-0', 'o-0', 's-0']);
    const adossee = { ...scene, walls: perimeterWallSegs([{ x: 2, y: 2, w: 10, h: 7 }]), architecture: scene.architecture.map((body) => ({ ...body, roofExclusions: [{ z: 0, rect: COUR_A_CIEL_OUVERT }] })) };
    const fermetures = buildRoofs(adossee, undefined, CAT).filter((t) => t.panId?.startsWith('pignon-'));
    expect(fermetures).toHaveLength(4);
    expect(new Set(fermetures.flatMap((t) => t.faces.map((f) => f.side)))).toEqual(new Set(['N', 'E']));
    const faite = WALL_H_M + 2 * sceneMetresPerTile(scene) * Math.tan((30 * Math.PI) / 180);
    expect(Math.max(...toits.flatMap((t) => t.faces.filter((f) => f.material.part !== 'soffite' && f.material.part !== 'fascia').flatMap((f) => f.poly.map((p) => p.h))))).toBeCloseTo(faite, 9);
    const pieces = piecesDeToitDeLaScene(scene, CAT);
    expect(new Set(pieces.map((p) => p.piece))).toEqual(new Set(['noue']));
    expect(new Set(pieces.map((p) => p.nappe))).toEqual(new Set([nappeKey('cloitre', 'galerie')]));
  });

  it('en scène : un volume voisin de deux niveaux couvre aussi le niveau de la galerie, son bord n’y est pas fermé (#6559)', () => {
    const scene = emptyScene('cloitre-adosse', 14, 12, CAT);
    const footprint = [{ x: 2, y: 2, w: 10, h: 2 }, { x: 2, y: 7, w: 10, h: 2 }, { x: 2, y: 4, w: 2, h: 3 }, { x: 10, y: 4, w: 2, h: 3 }];
    const nef = (levels: number): BuildingMass => ({ id: 'nef', z: levels - 1, footprint: [{ x: 2, y: 0, w: 10, h: 2 }], niveaux: levels, profilDuToit: 'gable', pitchDeg: 45, material: { id: 'tuile' } });
    const fermeesAuNord = (levels: number) => {
      const adossee: Scene = { ...scene, walls: perimeterWallSegs([{ x: 2, y: 2, w: 10, h: 7 }]), architecture: [
        { id: 'cloitre', label: 'Cloître', storeys: [], facades: [], masses: [{ id: 'galerie', z: 0, footprint, niveaux: 1, profilDuToit: 'shed', eaveSide: 'cour', pitchDeg: 30, material: { id: 'tuile' } }] },
        { id: 'eglise', label: 'Église', storeys: [], facades: [], masses: [nef(levels)] },
      ] };
      return pignonsDesNappes(adossee, CAT).get(nappeKey('cloitre', 'galerie'))!.flatMap((f) => f.edges).filter((e) => e.side === 'N' && e.y === 2).length;
    };
    expect(fermeesAuNord(1), 'témoin : la nef d’un niveau, sous le haut de la galerie, en laisse la marche fermée').toBe(10);
    expect(fermeesAuNord(2)).toBe(0);
  });
});

describe('roofPans — cas limites', () => {
  it('1×1 : un pan PLAT unique à la base (profil `flat`)', () => {
    const { faces } = roofPans(rect(2, 3, 1, 1), 'tuile', undefined, { profile: 'flat', ridge: 'x', pitch: S, eaveHeightM: 0 });
    expect(faces).toHaveLength(1);
    expect(faces[0].material.part).toBe('N');
    expect(faces[0].poly.every((p) => p.h === 0)).toBe(true);
  });

  it('1×1 en `hip` : PAS un pan plat — la pyramide dégénère en 4 triangles, apex au centre à 0,5 cran', () => {
    const { faces } = roofPans(rect(2, 3, 1, 1), 'tuile', undefined, hip());
    expect(faces).toHaveLength(4);
    expect(faces.every((f) => f.poly.some((p) => Math.abs(p.h - 0.5 * S) < 1e-9))).toBe(true);
  });

  it('aucune cellule → vide ; déterministe (deux appels identiques)', () => {
    expect(roofPans(new Set(), 'tuile', undefined, hip())).toEqual({ faces: [], pans: [] });
    const a = roofPans(rect(0, 0, 3, 3), 'toit-ardoise', undefined, hip(1));
    const b = roofPans(rect(0, 0, 3, 3), 'toit-ardoise', undefined, hip(1));
    expect(a).toEqual(b);
  });
});

describe('roofPans — VOLUME d’avant-toit (soffite débordant + fascia par ÉGOUT)', () => {
  const eave = { overhang: 0.3, fasciaDrop: 0.2 };
  const { faces } = roofPans(rect(0, 0, 4, 2), 'tuile', eave, hip());
  const soffites = faces.filter((f) => f.material.part === 'soffite');
  const fascias = faces.filter((f) => f.material.part === 'fascia');

  it('un soffite + une fascia PAR ÉGOUT (4 façades) ; les 4 pans N/E/S/O intacts', () => {
    expect(soffites).toHaveLength(4);
    expect(fascias).toHaveLength(4);
    expect(faces.filter((f) => ['N', 'E', 'S', 'O'].includes(f.material.part!))).toHaveLength(4);
  });

  it('le bord EXTÉRIEUR du soffite descend SOUS l’égout (débord = pente continuée), PLAN', () => {
    for (const s of soffites) {
      const hs = s.poly.map((p) => p.h);
      expect(Math.min(...hs)).toBeCloseTo(-0.3 * S, 9); // bord extérieur : base − overhang·pente
      expect(Math.max(...hs)).toBeCloseTo(0, 9); // bord intérieur : sur l’égout (base)
      expect(isPlanar(s)).toBe(true); // coplanaire (débord franc, pas de pli)
    }
  });

  it('la fascia PEND verticalement sous le bord extérieur (haut = soffite, bas = − fasciaDrop)', () => {
    for (const fa of fascias) {
      const top = fa.poly.filter((p) => Math.abs(p.h - (-0.3 * S)) < 1e-9);
      const bot = fa.poly.filter((p) => Math.abs(p.h - (-0.3 * S - 0.2)) < 1e-9);
      expect(top).toHaveLength(2); // arête haute sur le bord extérieur du soffite
      expect(bot).toHaveLength(2); // arête basse, fasciaDrop plus bas
    }
  });

  it('SANS EaveSpec (appels historiques) : aucun débord, juste les pans', () => {
    const f = roofPans(rect(0, 0, 4, 2), 'tuile', undefined, hip()).faces;
    expect(f.every((x) => ['N', 'E', 'S', 'O'].includes(x.material.part!))).toBe(true);
  });

  it('fasciaDrop 0 (chaume, bord mou) : soffite SEUL, pas de fascia dure', () => {
    const f = roofPans(rect(0, 0, 4, 2), 'chaume', { overhang: 0.36, fasciaDrop: 0 }, hip()).faces;
    expect(f.some((x) => x.material.part === 'soffite')).toBe(true);
    expect(f.some((x) => x.material.part === 'fascia')).toBe(false);
  });

  it('pyramide (hip) : débord sur les 4 ÉGOUTS SEULEMENT, jamais sur les arêtiers', () => {
    const { faces: pf } = roofPans(rect(0, 0, 4, 4), 'tuile', eave, hip());
    expect(pf.filter((f) => f.material.part === 'soffite')).toHaveLength(4);
    expect(pf.filter((f) => f.material.part === 'fascia')).toHaveLength(4);
  });

  it('pignon (gable) : chaque rampant porte sa rive, soffite et fascia rattachés à son pan, sans dépasser le faîte (#4471)', () => {
    const shape: RoofShapeSpec = { profile: 'gable', ridge: 'x', pitch: 1, eaveHeightM: 4 };
    const { faces, pans } = roofPans(rect(0, 0, 6, 3), 'tuile', { overhang: 0.32, fasciaDrop: 0.2 }, shape);
    const rampant = (f: Face) => (f.material.part === 'soffite' || f.material.part === 'fascia') && Math.abs(f.poly[1].h - f.poly[0].h) > 1e-9;
    const rives = faces.filter(rampant);
    expect(rives.filter((f) => f.material.part === 'soffite')).toHaveLength(4);
    expect(rives.filter((f) => f.material.part === 'fascia')).toHaveLength(4);
    const servies = pans.flatMap((p) => p.faces);
    for (const f of rives) expect(servies.filter((s) => s === f), 'une rive servie par un seul pan').toHaveLength(1);
    const faite = 4 + 1.5;
    for (const f of rives) expect(Math.max(...f.poly.map((p) => p.h))).toBeLessThanOrEqual(faite + 1e-9);
    for (const f of rives.filter((x) => x.material.part === 'soffite')) expect(isPlanar(f)).toBe(true);
  });
});
describe('buildRoofs — masses de bâtiment (#823)', () => {
  const mass = (patch: Partial<BuildingMass> = {}): BuildingMass => ({
    id: 'toit-nef',
    z: 0,
    footprint: [{ x: 2, y: 2, w: 4, h: 2 }],
    niveaux: 1,
    profilDuToit: 'gable',
    ridge: 'x',
    pitchDeg: 45, // tan(45°)=1 ; avec metresPerTile=2 (défaut emptyScene), pitch dérivé = 2 m/case
    material: { id: 'tuile' },
    ...patch,
  });
  const sceneWithMasses = (...masses: BuildingMass[]): Scene => {
    const scene = emptyScene('scene-test', 12, 12, CAT);
    scene.architecture = [{
      id: 'corps-principal',
      label: 'Corps principal',
      style: { id: 'maison' },
      storeys: [],
      facades: [],
      masses,
    }];
    return scene;
  };

  it.each(['x', 'y'] as const)('respecte le faîtage authoré %s', (ridge) => {
    const footprint = [ridge === 'x' ? { x: 2, y: 2, w: 4, h: 2 } : { x: 2, y: 2, w: 2, h: 4 }];
    const out = buildRoofs(sceneWithMasses(mass({ ridge, footprint })), undefined, CAT);
    expect(new Set(out.map((pan) => pan.ridge))).toEqual(new Set([ridge]));
    expect(out).toHaveLength(2);
  });

  it('sans `ridge` déclaré, résout le LONG axe de l’emprise', () => {
    const out = buildRoofs(sceneWithMasses(mass({ ridge: undefined, footprint: [{ x: 2, y: 2, w: 6, h: 2 }] })), undefined, CAT);
    expect(new Set(out.map((pan) => pan.ridge))).toEqual(new Set(['x']));
  });

  it.each(['x', 'y'] as const)('gable impair %s reste exactement deux pans sans bande sommitale', (ridge) => {
    const footprint = [ridge === 'x' ? { x: 2, y: 2, w: 4, h: 3 } : { x: 2, y: 2, w: 3, h: 4 }];
    const out = buildRoofs(sceneWithMasses(mass({ ridge, footprint })), undefined, CAT);
    expect(out).toHaveLength(2);
    expect(new Set(out.map((pan) => pan.faces[0].material.part))).toEqual(
      ridge === 'x' ? new Set(['N', 'S']) : new Set(['O', 'E']),
    );
    expect(out.some((pan) => pan.faces[0].poly.every((point) => point.h === pan.faces[0].poly[0].h))).toBe(false);
  });

  it('deux masses jointives restent deux volumes intentionnels', () => {
    const out = buildRoofs(sceneWithMasses(
      mass({ id: 'aile-ouest', footprint: [{ x: 1, y: 2, w: 4, h: 2 }] }),
      mass({ id: 'pignon-central', footprint: [{ x: 5, y: 2, w: 2, h: 2 }] }),
    ), undefined, CAT);
    expect([...new Set(out.map((roof) => roof.sectionId))]).toEqual(['aile-ouest', 'pignon-central']);
  });

  it('unit et déduplique les parties rectangulaires d’une masse en L', () => {
    const out = buildRoofs(sceneWithMasses(mass({
      profilDuToit: 'flat',
      footprint: [
        { x: 2, y: 2, w: 1, h: 3 },
        { x: 2, y: 4, w: 3, h: 1 },
        { x: 2, y: 4, w: 1, h: 1 },
      ],
    })), undefined, CAT);
    const cells = new Set(out.flatMap((pan) => pan.cells.map((cell) => `${cell.x},${cell.y}`)));
    expect(cells).toEqual(new Set(['2,2', '2,3', '2,4', '3,4', '4,4']));
  });

  it.each([
    ['gable', 2],
    ['hip', 4],
    ['shed', 1],
    ['flat', 1],
  ] as const)('profile %s produit %s pans indépendants', (profile, count) => {
    const out = buildRoofs(sceneWithMasses(mass({ profilDuToit: profile, ...(profile === 'shed' ? { eaveSide: 'N' as const } : {}) })), undefined, CAT);
    expect(out).toHaveLength(count);
    expect(new Set(out.map((pan) => pan.panId)).size).toBe(count);
    expect(out.every((pan) => pan.faces.length > 0)).toBe(true);
  });

  it('porte les ids relationnels et des bornes serrées par pan', () => {
    const out = buildRoofs(sceneWithMasses(mass()), undefined, CAT);
    expect(out.map(({ bodyId, sectionId }) => ({ bodyId, sectionId }))).toEqual([
      { bodyId: 'corps-principal', sectionId: 'toit-nef' },
      { bodyId: 'corps-principal', sectionId: 'toit-nef' },
    ]);
    const slopes = out.flatMap((pan) => pan.faces
      .filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!))
      .flatMap((face) => face.poly.map((point) => point.h)));
    expect(Math.min(...slopes)).toBeCloseTo(4); // 1 niveau × WALL_H_M
    expect(Math.max(...slopes)).toBeCloseTo(6); // + 1 case de cross-portée × 2 m/case (pitchDeg=45, mpt=2)
  });

  it('la montée suit la portée LOCALE : une jupe étroite garde SA crête, jamais celle de l’aile large', () => {
    // Corps en L : bande large de 8 cases (y 0..3), jupe de 2 cases de large (y 4..9). Faîtage sur y,
    // donc la portée se lit en x, tranche de y par tranche de y (`localCrossSpans`, SOURCE UNIQUE de la
    // lecture de portée — la même qui choisit le profil d'une masse dérivée).
    const cells = new Set([...rect(0, 0, 8, 4), ...rect(0, 4, 2, 6)]);
    const shape: RoofShapeSpec = { profile: 'gable', ridge: 'y', pitch: 2, eaveHeightM: 4 };
    expect(riseAt({ x: 1, y: 7 }, cells, shape)).toBeCloseTo(2); // crête de la jupe : 1 case de montée
    expect(riseAt({ x: 2, y: 7 }, cells, shape)).toBeCloseTo(0); // son égout, au ras du mur de la jupe
    expect(riseAt({ x: 4, y: 2 }, cells, shape)).toBeCloseTo(8); // la bande large, elle, monte de 4 cases
  });

  it('une masse sur une case COTÉE pose sa nappe AU-DESSUS des murs de cette case, jamais en dessous', () => {
    // Bâtiment sur une butte / une terrasse : le mur se dresse du relief de SA case (`piedDeLArete`
    // lit `heightAt`), l'égout doit lire la MÊME cote — sinon la nappe passe sous le sommet des murs.
    const scene = sceneWithMasses(mass());
    const butteM = 6;
    coter(scene, 0, butteM);
    const out = buildRoofs(scene, undefined, CAT);
    expect(out.length).toBeGreaterThan(0);
    const sommetDesMurs = butteM + WALL_H_M;
    for (const pan of out) {
      expect(pan.eaveHeightM).toBeCloseTo(sommetDesMurs);
      const hs = pan.faces
        .filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!)) // les PANS ; l'avant-toit pend sous l'égout par construction
        .flatMap((face) => face.poly.map((point) => point.h));
      expect(Math.min(...hs)).toBeGreaterThanOrEqual(sommetDesMurs - 1e-9);
    }
  });

  it('une masse à ÉTAGE pose sa nappe AU-DESSUS des murs de son étage (jamais au plancher qu’elle coiffe)', () => {
    // Le geste de l'éditeur : « ajouter une masse » à l'étage 1 pose `levels: 1` (`noyau/sceneEdit.addBuildingMass`).
    const scene = sceneWithMasses(mass({ z: 1, niveaux: 1 }));
    scene.layers.push({ z: 1, tiles: new Array(144).fill('sol') });
    const plancherEtage = WALL_H_M; // l'étage repose sur le sommet des murs du rez
    coter(scene, 1, plancherEtage);
    const out = buildRoofs(scene, undefined, CAT);
    expect(out.length).toBeGreaterThan(0);
    for (const pan of out) {
      expect(pan.eaveHeightM).toBeCloseTo(plancherEtage + WALL_H_M);
      const hs = pan.faces
        .filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!))
        .flatMap((face) => face.poly.map((point) => point.h));
      expect(Math.min(...hs)).toBeGreaterThanOrEqual(plancherEtage + WALL_H_M - 1e-9);
    }
  });

  it('roomZoneIds DÉRIVÉS (#823) : les zones intérieures que l’emprise recouvre, plus aucun champ authoré', () => {
    const scene = sceneWithMasses(mass());
    scene.effectZones = [{ id: 'salle', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 2, y: 2, w: 4, h: 2 } }];
    const out = buildRoofs(scene, undefined, CAT);
    expect(out.every((pan) => pan.roomZoneIds)).toBe(true);
    expect(new Set(out.flatMap((pan) => pan.roomZoneIds!))).toEqual(new Set(['salle']));
  });

  it.each(['x', 'y'] as const)('hip %s conserve quatre pans proportionnés autour du faîtage authoré', (ridge) => {
    const footprint = [ridge === 'x' ? { x: 2, y: 2, w: 6, h: 2 } : { x: 2, y: 2, w: 2, h: 6 }];
    const out = buildRoofs(sceneWithMasses(mass({ profilDuToit: 'hip', ridge, footprint })), undefined, CAT);
    expect(out).toHaveLength(4);
    expect(new Set(out.map((pan) => pan.ridge))).toEqual(new Set([ridge]));
    expect(Math.max(...out.flatMap((pan) => pan.faces.flatMap((face) => face.poly.map((point) => point.h))))).toBeCloseTo(6);
  });

  it.each(['x', 'y'] as const)('hip impair %s reste exactement quatre pans', (ridge) => {
    const footprint = [ridge === 'x' ? { x: 2, y: 2, w: 5, h: 3 } : { x: 2, y: 2, w: 3, h: 5 }];
    const out = buildRoofs(sceneWithMasses(mass({ profilDuToit: 'hip', ridge, footprint })), undefined, CAT);
    expect(out).toHaveLength(4);
    expect(new Set(out.map((pan) => pan.faces[0].material.part))).toEqual(new Set(['N', 'E', 'S', 'O']));
  });

  it.each([
    ['x', { x: 2, y: 2, w: 3, h: 5 }],
    ['y', { x: 2, y: 2, w: 5, h: 3 }],
  ] as const)('hip ridge %s pilote quatre pans même opposé au grand côté', (ridge, foot) => {
    const scene = sceneWithMasses(mass({ profilDuToit: 'hip', ridge, footprint: [foot] }));
    const out = buildRoofs(scene, undefined, CAT);
    const again = buildRoofs(scene, undefined, CAT);
    expect(out).toHaveLength(4);
    expect(new Set(out.map((pan) => pan.faces[0].material.part))).toEqual(new Set(['N', 'E', 'S', 'O']));
    expect(out.map(({ key, cell }) => ({ key, cell })))
      .toEqual(again.map(({ key, cell }) => ({ key, cell })));
  });

  it.each([
    ['x', { x: 2, y: 2, w: 1, h: 3 }],
    ['y', { x: 2, y: 2, w: 3, h: 1 }],
  ] as const)('hip mince ridge %s se ferme en apex sans pan dégénéré', (ridge, foot) => {
    const out = buildRoofs(sceneWithMasses(mass({ profilDuToit: 'hip', ridge, footprint: [foot] })), undefined, CAT);
    const area = (face: Face) => Math.abs(face.poly.reduce((sum, point, index) => {
      const next = face.poly[(index + 1) % face.poly.length];
      return sum + point.x * next.y - next.x * point.y;
    }, 0)) / 2;
    expect(out).toHaveLength(4);
    expect(out.every((pan) => area(pan.faces[0]) > 0)).toBe(true);
    expect(out.flatMap((pan) => pan.faces[0].poly).every((point) =>
      Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.h))).toBe(true);
  });

  it.each(['N', 'O'] as const)('shed %s applique la pente sur toute la portée transverse depuis l’égout déclaré', (eaveSide) => {
    const footprint = [eaveSide === 'N' ? { x: 2, y: 2, w: 4, h: 2 } : { x: 2, y: 2, w: 2, h: 4 }];
    const [pan] = buildRoofs(sceneWithMasses(mass({ profilDuToit: 'shed', ridge: undefined, eaveSide, footprint })), undefined, CAT);
    const heights = pan.faces
      .filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!))
      .flatMap((face) => face.poly.map((point) => point.h));
    expect(Math.min(...heights)).toBeCloseTo(4);
    expect(Math.max(...heights)).toBeCloseTo(4 + 2 * 2); // portée 2 cases × 2 m/case (pitchDeg=45)
  });

  it('roofPans consomme RoofShapeSpec RÉSOLU (ridge tranché, pitch en m/case) au lieu de choisir depuis la boîte', () => {
    const shaped = roofPans(
      rect(0, 0, 4, 2),
      'tuile',
      { overhang: 0.3, fasciaDrop: 0.2 },
      { profile: 'gable', ridge: 'x', pitch: 0.5, eaveHeightM: 4 },
    );
    const slopes = shaped.faces.filter((face) => ['N', 'E', 'S', 'O'].includes(face.material.part!));
    expect(partsOf(slopes)).toEqual(['N', 'S']);
    expect(Math.min(...slopes.flatMap((face) => face.poly.map((point) => point.h)))).toBeCloseTo(4);
    expect(Math.max(...slopes.flatMap((face) => face.poly.map((point) => point.h)))).toBeCloseTo(4.5);
  });

  it('chaque pan authoré porte son volume de bord matériel', () => {
    const out = buildRoofs(sceneWithMasses(mass()), undefined, CAT);
    for (const pan of out) {
      expect(pan.faces.some((face) => face.material.part === 'soffite')).toBe(true);
      expect(pan.faces.some((face) => face.material.part === 'fascia')).toBe(true);
    }
  });

  // ── DÉGAGEMENT (#818) à l'échelle de l'ESPACE HABITÉ ────────────────────────────────────────────
  // Le découpage en TRAVÉES (#829) est une vérité de SILHOUETTE : une pièce se couvre de plusieurs
  // travées. Le dégagement, lui, se mesure en PIÈCES — entrer dans une salle ouvre la salle, pas la
  // bande de charpente sous laquelle on a posé le pied.
  /** Deux travées côte à côte formant UNE aile, et une PIÈCE (`salle`) qui les traverse toutes deux. */
  const aileDeuxTravees = (): Scene => {
    const scene = sceneWithMasses(
      mass({ id: 'travee-nord', footprint: [{ x: 2, y: 2, w: 6, h: 2 }] }),
      mass({ id: 'travee-sud', footprint: [{ x: 2, y: 4, w: 6, h: 2 }] }),
    );
    scene.effectZones = [
      { id: 'salle', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 2, y: 2, w: 6, h: 4 } },
    ];
    return scene;
  };
  const massesLevees = (scene: Scene, allies: { x: number; y: number; z?: number }[]) =>
    new Set(buildRoofs(scene, { allies }, CAT).filter((pan) => pan.states.roofOccupied).map((pan) => pan.sectionId));

  it('dégage la PIÈCE ENTIÈRE : un allié dans la salle lève TOUTES les travées qui la couvrent', () => {
    const scene = aileDeuxTravees();
    // L'allié est posé dans la travée NORD ; la travée SUD couvre la MÊME salle et se lève avec elle.
    expect(massesLevees(scene, [{ x: 4, y: 2, z: 0 }])).toEqual(new Set(['travee-nord', 'travee-sud']));
    // Et la nappe se lève d'un bloc : jamais un pan levé pendant que son jumeau reste posé.
    const pans = buildRoofs(scene, { allies: [{ x: 4, y: 2, z: 0 }] }, CAT);
    expect(pans.every((pan) => pan.states.roofOccupied)).toBe(true);
  });

  it('ne FUITE pas d’un corps à l’autre : être dans l’auberge ne lève pas le toit des écuries d’en face', () => {
    const scene = sceneWithMasses(
      mass({ id: 'auberge', footprint: [{ x: 1, y: 1, w: 4, h: 3 }] }),
      mass({ id: 'ecuries', footprint: [{ x: 7, y: 1, w: 4, h: 3 }] }),
    );
    scene.effectZones = [
      { id: 'salle', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 1, y: 1, w: 4, h: 3 } },
      { id: 'box', label: 'Box', presentation: 'interior', z: 0, area: { kind: 'rect', x: 7, y: 1, w: 4, h: 3 } },
    ];
    expect(massesLevees(scene, [{ x: 2, y: 2, z: 0 }])).toEqual(new Set(['auberge']));
    expect(massesLevees(scene, [{ x: 8, y: 2, z: 0 }])).toEqual(new Set(['ecuries']));
  });

  it('ne dégage pas un COMBLE qu’on ne visite pas : l’étage garde son toit quand on est au rez', () => {
    const scene = sceneWithMasses(
      mass({ id: 'toit-du-rez', z: 0, niveaux: 1, footprint: [{ x: 1, y: 1, w: 4, h: 3 }] }),
      mass({ id: 'toit-du-comble', z: 1, niveaux: 1, footprint: [{ x: 6, y: 1, w: 4, h: 3 }] }),
    );
    addLayer(scene, 1, CAT);
    scene.effectZones = [
      { id: 'salle-rez', label: 'Salle', presentation: 'interior', z: 0, area: { kind: 'rect', x: 1, y: 1, w: 4, h: 3 } },
      { id: 'comble', label: 'Comble', presentation: 'interior', z: 1, area: { kind: 'rect', x: 6, y: 1, w: 4, h: 3 } },
    ];
    expect(massesLevees(scene, [{ x: 2, y: 2, z: 0 }])).toEqual(new Set(['toit-du-rez']));
    expect(massesLevees(scene, [{ x: 7, y: 2, z: 1 }])).toEqual(new Set(['toit-du-comble']));
  });

  it('ALLIÉ HORS PIÈCE (bâti non zoné) : la masse se lève ENTIÈRE sous ses pieds, à son niveau seul', () => {
    // Aucune zone intérieure ne couvre ce bâti : l'espace habité de la masse EST son emprise.
    const scene = sceneWithMasses(mass({ id: 'hangar', footprint: [{ x: 2, y: 2, w: 6, h: 4 }] }));
    const dedans = buildRoofs(scene, { allies: [{ x: 3, y: 3, z: 0 }] }, CAT);
    expect(dedans.every((pan) => pan.states.roofOccupied)).toBe(true); // la NAPPE, pas le pan piétiné
    expect(massesLevees(scene, [{ x: 3, y: 3, z: 1 }])).toEqual(new Set()); // niveau non couvert
  });

  it('ALLIÉ DEHORS, ou aucun allié : la toiture reste posée', () => {
    const scene = aileDeuxTravees();
    expect(massesLevees(scene, [{ x: 0, y: 0, z: 0 }])).toEqual(new Set());
    expect(buildRoofs(scene, undefined, CAT).every((pan) => !pan.states.roofOccupied)).toBe(true);
  });

  /** Travées de charpente du relais à étage (`relaisCouvert`), et un POSTE d'observation sous chacune : une case de
   *  son emprise, à un niveau qu'elle couvre. Aucune déclaration de zone n'entre ici — l'auteur
   *  déclare ce qui est à ciel ouvert, plus ce qui est bâti (#881). */
  const traveesDuRelais = () => {
    const carte = relaisCouvert(CAT);
    const masses = effectiveArchitecture(carte, CAT)
      .flatMap((corps) => corps.masses.map((masse) => ({ masse, cells: massFootprintCells(masse.footprint) })));
    const postes = masses.map(({ masse, cells }) => {
      const [key] = [...cells];
      const [x, y] = key.split(',').map(Number);
      return { x, y, z: masse.z };
    });
    return { carte, masses, postes };
  };

  it('la fixture EXERCE les deux niveaux : des travées dérivées au rez ET à l’étage', () => {
    const { masses } = traveesDuRelais();
    expect(new Set(masses.map(({ masse }) => masse.z))).toEqual(new Set([0, 1]));
    expect(masses.every(({ masse }) => masse.derived)).toBe(true);
  });

  it('relais à étage : sous CHAQUE travée, aucun morceau de toit ne reste sur la tête de l’allié', () => {
    // On se poste sous chacune des travées : toute masse qui recouvre la case où l'allié se tient doit
    // se lever — sans quoi le joueur regarde son bâtiment par un trou. Le contrat vaut pour le bâti nu
    // comme pour la pièce nommée : il ne tient à aucune zone déclarée.
    const { carte, masses, postes } = traveesDuRelais();
    const restees: string[] = [];
    postes.forEach((poste) => {
      const levees = new Set(buildRoofs(carte, { allies: [poste] }, CAT)
        .filter((pan) => pan.states.roofOccupied)
        .map((pan) => pan.sectionId));
      for (const { masse, cells } of masses) {
        const couvre = cells.has(`${poste.x},${poste.y}`) && poste.z >= masse.z - masse.niveaux + 1 && poste.z <= masse.z;
        if (couvre && !levees.has(masse.id)) restees.push(`${poste.x},${poste.y}@z${poste.z}/${masse.id}`);
      }
    });
    expect(restees).toEqual([]);
  });

  it('relais à étage : l’espace ouvert est l’union EXACTE des travées de l’espace habité (ni trou, ni fuite)', () => {
    // L'ESPACE HABITÉ de l'allié se lit du modèle (`clearedSpace` : sa pièce quand il en a une,
    // l'emprise qui l'abrite sinon), et les travées attendues sont celles dont l'espace touche le
    // sien — une de moins, le joueur regarde sa salle par un trou ; une de plus, le dégagement fuit
    // vers un corps voisin.
    const { carte, masses, postes } = traveesDuRelais();
    const attendues = (poste: { x: number; y: number; z: number }) => {
      const cleared = clearedSpace(carte, [poste], CAT);
      const degagees = new Set<string>(cleared.roomlessCells);
      for (const cells of cleared.zoneCells.values()) for (const key of cells) degagees.add(key);
      return masses.filter(({ masse, cells }) => massSpaceCells(masse, cells).some((key) => degagees.has(key)));
    };
    // On entre là où le PLUS de travées partagent l'espace habité : c'est là que se voit la confusion
    // « travée piétinée » vs « espace habité ».
    const [poste] = [...postes].sort((a, b) => attendues(b).length - attendues(a).length);
    const couvrantes = attendues(poste);
    expect(couvrantes.length).toBeGreaterThan(0);
    const pans = buildRoofs(carte, { allies: [poste] }, CAT).filter((pan) => pan.states.roofOccupied);
    expect(new Set(pans.map((pan) => pan.sectionId))).toEqual(new Set(couvrantes.map(({ masse }) => masse.id)));
    expect(new Set(pans.flatMap((pan) => pan.cells.map((cell) => `${cell.x},${cell.y}`))))
      .toEqual(new Set(couvrantes.flatMap(({ cells }) => [...cells])));
  });

  it('visible : une masse de toit est l’ENVELOPPE du bâtiment, TOUJOURS visible (#818)', () => {
    const scene = sceneWithMasses(mass());
    expect(buildRoofs(scene, undefined, CAT).every((pan) => pan.states.visible)).toBe(true);
  });

  it.each([1, 2])('le débord d’avant-toit est en MÈTRES : %s m par case, le soffite déborde de `eaveOverhangM`', (metresPerTile) => {
    const scene = sceneWithMasses(mass());
    scene.metresPerTile = metresPerTile;
    const soffites = buildRoofs(scene, undefined, CAT).flatMap((pan) => pan.faces.filter((f) => f.material.part === 'soffite'));
    expect(soffites.length).toBeGreaterThan(0);
    // Soffite [a, b, b', a'] : le bord extérieur a' = a + normale × débord, en cases.
    for (const { poly: [a, , , aO] } of soffites)
      expect(Math.hypot(aO.x - a.x, aO.y - a.y) * metresPerTile).toBeCloseTo(roofMaterial('tuile', CAT).eaveOverhangM!, 9);
  });

  it('résout le matériau du catalogue par id : la RECETTE du def pilote la géométrie, l’élément porte l’id authoré', () => {
    const chaume = buildRoofs(sceneWithMasses(mass({ material: { id: 'chaume' } })), undefined, CAT);
    expect(chaume.every((pan) => pan.material === 'chaume')).toBe(true); // id authoré conservé tel quel
    expect(roofMaterial('chaume', CAT).eaveOverhangM).toBeGreaterThan(0);
    expect(chaume.every((pan) => pan.faces.some((f) => f.material.part === 'soffite'))).toBe(true);

    // Id absent du registre : REPLI VISIBLE (#877) — la couverture résout l'entrée d'alarme, peinte au
    // ton criard sur tous ses pans, tandis que l'élément porte l'id BRUT pour nommer la donnée fautive.
    const inconnu = buildRoofs(sceneWithMasses(mass({ material: { id: 'introuvable' } })), undefined, CAT);
    expect(inconnu.every((pan) => pan.material === 'introuvable')).toBe(true);
    const alarme = roofMaterial('introuvable', CAT);
    expect(alarme.id).toBe(MISSING_ID);
    expect([alarme.N, alarme.E, alarme.S, alarme.O]).toEqual([MISSING_TONE, MISSING_TONE, MISSING_TONE, MISSING_TONE]);
  });
});

describe('clearedSpace — l’espace dégagé d’un pas', () => {
  it('redemandé sans que la scène ni les cases des alliés aient changé, l’espace est celui déjà résolu', () => {
    const s = emptyScene('s', 4, 4, CAT);
    expect(clearedSpace(s, [{ x: 1, y: 1 }], CAT)).toBe(clearedSpace(s, [{ x: 1, y: 1 }], CAT));
  });
});

describe('resolveMass / massRoomZoneIds — dérivation partagée (#823)', () => {
  it('résout le ridge par défaut au LONG axe, et le pitch en m/case (metresPerTile × tan(pitchDeg))', () => {
    const scene = emptyScene('scene-test', 10, 10, CAT);
    scene.metresPerTile = 3;
    const { shape } = resolveMass(scene, {
      id: 'm', z: 0, footprint: [{ x: 0, y: 0, w: 6, h: 2 }], niveaux: 1, profilDuToit: 'gable', pitchDeg: 45, material: { id: 'tuile' },
    });
    expect(shape.ridge).toBe('x');
    expect(shape.pitch).toBeCloseTo(3); // tan(45°)=1 × metresPerTile=3
    expect(shape.eaveHeightM).toBeCloseTo(WALL_H_M);
  });

  it('l’égout lit le RELIEF sous l’emprise, jamais une cote déduite de l’index d’étage (`niveaux` n’y entre pas)', () => {
    const scene = emptyScene('scene-test', 10, 10, CAT);
    scene.layers.push({ z: 1, tiles: new Array(100).fill('sol') });
    const at = (z: number, levels: number) =>
      resolveMass(scene, { id: 'm', z, footprint: [{ x: 0, y: 0, w: 2, h: 2 }], niveaux: levels, profilDuToit: 'flat', pitchDeg: 30, material: { id: 'tuile' } }).shape.eaveHeightM;
    coter(scene, 1, WALL_H_M); // couche d'étage cotée au sommet des murs du rez
    expect(at(1, 1)).toBeCloseTo(2 * WALL_H_M);
    expect(at(1, 1)).toBeCloseTo(at(1, 2)); // `niveaux` compte les niveaux couverts, pas une hauteur
    // BUTTE : la MÊME masse, au MÊME étage, monte avec le relief de ses cases.
    coter(scene, 0, 6);
    expect(at(0, 1)).toBeCloseTo(6 + WALL_H_M);
  });

  it('emprise NON PLANE : l’égout se prend au point HAUT — aucun mur porté n’est traversé', () => {
    const scene = emptyScene('scene-test', 10, 10, CAT);
    coter(scene, 0, WALL_H_M, [{ x: 0, y: 0 }]); // marche haute sous l'emprise (cage d'escalier, terrasse)
    const { shape } = resolveMass(scene, { id: 'm', z: 0, footprint: [{ x: 0, y: 0, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'flat', pitchDeg: 30, material: { id: 'tuile' } });
    expect(shape.eaveHeightM).toBeCloseTo(WALL_H_M + WALL_H_M);
    // RÉFUTATION du point BAS : l'égout y serait à `WALL_H_M`, soit la cote du PLANCHER de la case
    // haute — la nappe traverserait son mur de bout en bout.
    expect(shape.eaveHeightM).toBeGreaterThan(WALL_H_M);
  });

  it('massRoomZoneIds : zones intérieures recouvertes par l’emprise, sur toute la plage de niveaux (z − levels + 1 … z)', () => {
    const scene = emptyScene('scene-test', 10, 10, CAT);
    scene.layers.push({ z: 1, tiles: new Array(100).fill('vide') });
    scene.effectZones = [
      { id: 'bas', label: 'Bas', presentation: 'interior', z: 0, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } },
      { id: 'haut', label: 'Haut', presentation: 'interior', z: 1, area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } },
      { id: 'dehors', label: 'Cour', presentation: 'exterior', z: 0, area: { kind: 'rect', x: 5, y: 5, w: 2, h: 2 } },
    ];
    const mass: BuildingMass = { id: 'm', z: 1, footprint: [{ x: 0, y: 0, w: 2, h: 2 }], niveaux: 2, profilDuToit: 'flat', pitchDeg: 30, material: { id: 'tuile' } };
    const cells = new Set(['0,0', '0,1', '1,0', '1,1']);
    expect(new Set(massRoomZoneIds(scene, mass, cells))).toEqual(new Set(['bas', 'haut']));
  });
});

describe('gableEnds — géométrie PURE du triangle de pignon (emprise réelle + pente, aucune donnée nouvelle)', () => {
  const shape = (patch: Partial<RoofShapeSpec> = {}): RoofShapeSpec => ({
    profile: 'gable',
    ridge: 'x',
    pitch: 0.5,
    eaveHeightM: 4,
    ...patch,
  });

  it('un toit gable produit EXACTEMENT deux pignons, un par extrémité du faîtage', () => {
    const ends = gableEnds(rect(0, 0, 4, 2), shape());
    expect(ends).toHaveLength(2);
  });

  it('chaque pignon est un TRIANGLE : base à la hauteur d’ÉGOUT, sommet à la hauteur de FAÎTAGE', () => {
    const ends = gableEnds(rect(0, 0, 4, 2), shape({ eaveHeightM: 4, pitch: 0.5 }));
    for (const end of ends) {
      expect(end.poly).toHaveLength(3);
      const heights = end.poly.map((p) => p.h).sort((a, b) => a - b);
      expect(heights[0]).toBeCloseTo(4); // base = égout
      expect(heights[1]).toBeCloseTo(4); // les DEUX coins de base à l'égout
      expect(heights[2]).toBeCloseTo(4 + 0.5); // sommet = faîtage (crossHalf=1 · pitch)
    }
  });

  it('ridge "y" ferme les pignons Nord/Sud plutôt qu’Est/Ouest — même contrat de hauteurs', () => {
    const ends = gableEnds(rect(0, 0, 2, 4), shape({ ridge: 'y' }));
    expect(ends).toHaveLength(2);
    for (const end of ends) {
      const heights = end.poly.map((p) => p.h).sort((a, b) => a - b);
      expect(heights[0]).toBeCloseTo(4);
      expect(heights[2]).toBeCloseTo(4.5);
    }
  });

  it('un toit hip ou flat ne ferme AUCUN pignon (les rampants rejoignent déjà chaque bord)', () => {
    expect(gableEnds(rect(0, 0, 4, 2), shape({ profile: 'hip' }))).toEqual([]);
    expect(gableEnds(rect(0, 0, 4, 2), shape({ profile: 'flat' }))).toEqual([]);
  });

  it('un toit shed ferme deux pignons en triangle RECTANGLE (mono-pente, pas de sommet centré)', () => {
    const ends = gableEnds(rect(0, 0, 4, 2), shape({ profile: 'shed', eaveSide: 'N' }));
    expect(ends).toHaveLength(2);
    for (const end of ends) {
      expect(end.poly).toHaveLength(3);
      const heights = end.poly.map((p) => p.h);
      expect(Math.min(...heights)).toBeCloseTo(4); // bas côté égout
      expect(Math.max(...heights)).toBeCloseTo(4 + 2 * 0.5); // haut côté faîte (portée 2 · pente)
      expect(heights.filter((h) => Math.abs(h - Math.min(...heights)) < 1e-9)).toHaveLength(2); // base plate
    }
  });

  it('une aile plus étroite que la bbox globale ferme un pignon à SA largeur réelle, pas la bbox', () => {
    const L = new Set([...rect(0, 0, 4, 2), ...rect(0, 2, 2, 2)]); // L : l'extrémité x=4 n'a que la rangée y∈[0,2)
    const ends = gableEnds(L, shape({ eaveHeightM: 0, pitch: 0.5 }));
    const east = ends.find((end) => end.poly.every((p) => p.x === 3.5))!;
    expect(east).toBeTruthy();
    expect(east.poly.map((p) => p.y).sort((a, b) => a - b)).toEqual([-0.5, 0.5, 1.5]); // largeur 2, pas 4
  });

  it('aucune cellule → aucun pignon (déterministe)', () => {
    expect(gableEnds(new Set(), shape())).toEqual([]);
  });

  it('l’arête prolongée est celle qui PORTE le pignon, aux DEUX extrémités', () => {
    // Faîtage x sur [2,6[ : les deux plans de pignon sont en x=1,5 et x=5,5 — soit le côté 'E' des
    // cases x=1 et x=5. C'est là que le pignon lit sa matière et prend sa profondeur de tri.
    const ends = gableEnds(rect(2, 2, 4, 2), shape());
    expect(ends.map((end) => end.edges.map((e) => `${e.x},${e.y},${e.side}`))).toEqual([
      ['1,2,E', '1,3,E'],
      ['5,2,E', '5,3,E'],
    ]);
    for (const end of ends) {
      const plane = new Set(end.poly.map((p) => p.x));
      expect(plane.size).toBe(1); // le pignon est un PLAN vertical…
      expect([...plane][0]).toBe(end.edges[0].x + 0.5); // …posé sur l'arête qu'il prolonge
    }
  });

  it('ridge "y" prolonge des arêtes NORD, elles aussi de part et d’autre du volume', () => {
    const ends = gableEnds(rect(2, 2, 2, 4), shape({ ridge: 'y' }));
    expect(ends.map((end) => end.edges.map((e) => `${e.x},${e.y},${e.side}`))).toEqual([
      ['2,2,N', '3,2,N'],
      ['2,6,N', '3,6,N'],
    ]);
  });

  it('une extrémité PARTIELLEMENT jointive ferme le RESTE, case par case', () => {
    // Extrémité est (x=6) large de 3 cases ; la case au-delà de y=3 est déjà couverte par une autre
    // nappe. Le verdict est PAR CASE : seule celle-là se saute, les deux autres se ferment.
    const cells = rect(2, 2, 4, 3);
    const joint = (x: number, y: number) => x === 6 && y === 3;
    const ends = gableEnds(cells, shape(), joint);
    const est = ends.filter((end) => end.edges[0].x === 5);
    expect(est.flatMap((end) => end.inside.map((c) => `${c.x},${c.y}`))).toEqual(['5,2', '5,4']);
    expect(est).toHaveLength(2); // deux tronçons OUVERTS distincts, séparés par la jointure
  });

  it('une extrémité ENTIÈREMENT jointive ne ferme rien (le toit continue)', () => {
    const ends = gableEnds(rect(2, 2, 4, 2), shape(), (x) => x === 6);
    expect(ends.map((end) => end.edges[0].x)).toEqual([1]); // seul le bout ouest reste
  });

  it('un versant DROIT ne coûte pas un sommet par case : un pignon large reste un triangle', () => {
    const ends = gableEnds(rect(0, 0, 4, 6), shape({ ridge: 'x' }));
    for (const end of ends) expect(end.poly).toHaveLength(3);
  });
});

describe('fermetures de comble — pièces de la NAPPE : matière du mur prolongé, sort de leur toit', () => {
  const mass = (patch: Partial<BuildingMass> = {}): BuildingMass => ({
    id: 'nef', z: 0, footprint: [{ x: 2, y: 2, w: 4, h: 2 }], niveaux: 1,
    profilDuToit: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' }, ...patch,
  });
  /** Murs SOUS les deux arêtes de pignon d'une masse (2,2,4×2) : côté 'E' des colonnes x=1 et x=5. */
  const carryingWalls = (structure: string): WallSeg[] =>
    [1, 5].flatMap((x) => [2, 3].map((y) => ({ x, y, side: 'E' as const, structure })));
  const sceneWith = (masses: BuildingMass[], walls: WallSeg[] = []): Scene => {
    const scene = emptyScene('scene-test', 16, 16, CAT);
    scene.walls = walls;
    scene.architecture = [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses }];
    return scene;
  };
  const closures = (scene: Scene) => buildRoofs(scene, undefined, CAT).filter((el) => el.panId?.startsWith('pignon-'));

  it('une nappe à deux pentes ferme ses DEUX extrémités, en pièces de la nappe (jamais des murs)', () => {
    const els = closures(sceneWith([mass()], carryingWalls('mur-a-ossature-en-bois')));
    expect(els).toHaveLength(2);
    for (const el of els) {
      expect(el.sectionId).toBe('nef'); // MÊME masse que ses pans : même identité, donc même sort
      expect(el.faces).toHaveLength(1);
      expect(el.faces[0].poly).toHaveLength(3);
      expect(el.faces[0].material.domain).toBe('structure'); // matière de MUR, jamais de couverture
    }
  });

  it('le pignon prend la matière du MUR qu’il prolonge — un corps à colombage a des pignons à colombage', () => {
    const els = closures(sceneWith([mass({ material: { id: 'toit-ardoise' } })], carryingWalls('mur-a-ossature-en-bois')));
    expect(els).toHaveLength(2);
    for (const el of els) {
      expect(el.faces[0].material.id).toBe('mur-a-ossature-en-bois');
      expect(el.faces[0].material.id).not.toBe('toit-ardoise'); // ni la couverture…
      expect(el.faces[0].material.id).not.toBe('mur-en-pierre'); // …ni un repli sur un id en dur (#877)
    }
  });

  it('la matière suit le mur, pas la hauteur : changer le mur porteur change le pignon', () => {
    const seche = closures(sceneWith([mass()], carryingWalls('mur-en-pierres-seches')));
    expect(new Set(seche.map((el) => el.faces[0].material.id))).toEqual(new Set(['mur-en-pierres-seches']));
  });

  it('un bout qu’aucun mur ne porte reste ouvert, quels que soient les autres murs du corps (MyEdO/game#5215)', () => {
    const cote: WallSeg[] = [2, 3, 4, 5].map((x) => ({ x, y: 2, side: 'N', structure: 'mur-en-pierre' }));
    const bouts = (walls: WallSeg[]) => closures(sceneWith([mass()], walls)).map((el) => el.faces[0].poly[0].x);
    expect(bouts(cote)).toEqual([]);
    expect(bouts([...cote, ...carryingWalls('mur-en-pierre').filter((w) => w.x === 1)])).toEqual([1.5]);
  });

  it('un mur d’un étage plus bas ne porte pas le pignon : c’est l’étage sous le toit qui le porte (MyEdO/game#5215)', () => {
    const haute = mass({ z: 1, niveaux: 2 });
    const murs = (z: number) => carryingWalls('mur-en-pierre').map((w) => ({ ...w, z }));
    expect(closures(sceneWith([haute], murs(0)))).toHaveLength(0);
    expect(closures(sceneWith([haute], murs(1)))).toHaveLength(2);
  });

  it('un corps SANS aucun mur n’a pas de bâti à prolonger : aucune fermeture inventée', () => {
    expect(closures(sceneWith([mass()]))).toHaveLength(0);
  });

  it('une nappe hip ne ferme aucune extrémité (les rampants rejoignent déjà chaque bord)', () => {
    expect(closures(sceneWith([mass({ profilDuToit: 'hip' })], carryingWalls('mur-en-bois')))).toHaveLength(0);
  });

  it('deux masses JOINTIVES ne ferment pas leur jointure, mais bien leurs bouts extérieurs', () => {
    const walls: WallSeg[] = [1, 5, 9].flatMap((x) => [2, 3].map((y) => ({ x, y, side: 'E' as const, structure: 'mur-en-bois' })));
    const els = closures(sceneWith([
      mass({ id: 'ouest', footprint: [{ x: 2, y: 2, w: 4, h: 2 }] }),
      mass({ id: 'est', footprint: [{ x: 6, y: 2, w: 4, h: 2 }] }),
    ], walls));
    expect(els).toHaveLength(2);
    expect(els.map((el) => el.faces[0].poly[0].x).sort((a, b) => a - b)).toEqual([1.5, 9.5]);
  });

  it('le pignon SUIT le sort de sa nappe : dégagée, elle emporte ses fermetures', () => {
    const scene = sceneWith([mass()], carryingWalls('mur-en-bois'));
    const dedans = buildRoofs(scene, { allies: [{ x: 3, y: 2, z: 0 }] }, CAT);
    const pans = dedans.filter((el) => !el.panId?.startsWith('pignon-'));
    const pignons = dedans.filter((el) => el.panId?.startsWith('pignon-'));
    expect(pans.every((el) => el.states.roofOccupied)).toBe(true);
    expect(pignons).toHaveLength(2);
    expect(pignons.every((el) => el.states.roofOccupied)).toBe(true); // jamais un pignon qui reste seul
    // Personne dedans : la nappe ET ses pignons restent posés.
    expect(buildRoofs(scene, undefined, CAT).every((el) => !el.states.roofOccupied)).toBe(true);
  });
});

/**
 * #947 — FAÎTAGE D'UNE PORTÉE IMPAIRE sur une emprise irrégulière. Le pavage n'échantillonne la
 * montée qu'aux sommets ENTIERS : quand le faîtage tombe ENTRE deux sommets, la nappe s'aplatit en
 * une bande horizontale, peinte comme une face à part — la « facette claire qui ne suit pas la
 * pente ». Contrat POSITIF : le faîte monte à la DEMI-portée réelle, et aucune face n'est plate.
 */
describe('roofPans — le faîtage d’une portée IMPAIRE ne s’aplatit pas en bande (#947)', () => {
  // Corps de 5 cases de profondeur (portée IMPAIRE : faîtage à 2,5 cases du bord, ENTRE deux sommets
  // de grille) prolongé d'une aile plus étroite — emprise non rectangulaire, donc pavage cellule par
  // cellule, celui qui rate le faîtage.
  const enL = new Set([...rect(0, 0, 12, 5), ...rect(5, 5, 1, 3)]);
  const forme = (profile: RoofShapeSpec['profile']): RoofShapeSpec =>
    ({ profile, ridge: 'x', pitch: S, eaveHeightM: 0 });

  it('le faîte atteint la DEMI-portée réelle, pas le sommet de grille en dessous', () => {
    const hs = roofPans(enL, 'tuile', undefined, forme('hip')).faces.flatMap((f) => f.poly.map((p) => p.h));
    expect(Math.max(...hs)).toBeCloseTo(2.5 * S, 9);
  });

  it('aucune face de la nappe n’est HORIZONTALE — chaque pan suit une pente, et reste PLAN', () => {
    for (const profile of ['hip', 'gable'] as const) {
      const { faces } = roofPans(enL, 'tuile', undefined, forme(profile));
      expect(faces.filter((f) => f.poly.every((p) => Math.abs(p.h - f.poly[0].h) < 1e-9))).toEqual([]);
      for (const f of faces) expect(isPlanar(f)).toBe(true);
    }
  });
});

/**
 * #947 — mesure de la NAPPE elle-même (pas de la donnée qui la décrit) : la hauteur de comble se lit
 * sommet par sommet par `riseAt`, la formule que le rendu consomme. Sur un corps que l'auteur n'a pas
 * pentu, le faîte ne dépasse jamais la borne, quelle que soit la profondeur du corps.
 */
describe('toiture dérivée — le comble mesuré au SOMMET tient sous la borne (#947)', () => {
  /** Corps clos SANS masse ni pente authorées : profil, pente et emprise se dérivent tous du plan. */
  const corps = (profondeur: number): Scene => {
    const scene = emptyScene('scene-test', 36, 36, CAT);
    scene.architecture = [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }];
    return encloseRect(scene, { x: 2, y: 2, w: profondeur, h: 28 });
  };

  /** Faîte RÉEL d'une masse : la plus haute cote de sommet de son emprise, hauteur d'égout comprise. */
  const faiteM = (scene: Scene, mass: BuildingMass): { egout: number; faite: number } => {
    const { cells, shape } = resolveMass(scene, mass);
    let faite = -Infinity;
    for (const key of cells) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const)
        faite = Math.max(faite, shape.eaveHeightM + riseAt({ x: x + dx, y: y + dy }, cells, shape));
    }
    return { egout: shape.eaveHeightM, faite };
  };

  it('de l’aile étroite au corps le plus profond, le comble reste sous un étage de bâti', { timeout: 45_000 }, () => {
    for (const profondeur of [3, 6, 10, 16, 22]) {
      const scene = corps(profondeur);
      const borne = scene.roofDefaults.riseMaxStoreys * WALL_H_M;
      const masses = effectiveArchitecture(scene, CAT).flatMap((body) => body.masses);
      expect(masses).toHaveLength(1);
      const { egout, faite } = faiteM(scene, masses[0]);
      expect(faite - egout).toBeLessThanOrEqual(borne + 1e-9);
      expect(faite).toBeGreaterThan(egout); // une nappe, pas une dalle
    }
  });
});

describe('buildRoofs — le PLAN est la source des masses dérivées (#841)', () => {
  /** Corps sans masse authorée : toute sa toiture se dérive de `roofDefaults` + du plan. */
  const planScene = (): Scene => {
    const scene = emptyScene('scene-test', 12, 12, CAT);
    scene.architecture = [{
      id: 'corps',
      style: { id: 'maison' },
      storeys: [],
      facades: [],
      masses: [],
      roofDefaults: { profilDuToit: 'gable', pitchDeg: 30, material: { id: 'tuile' } },
    }];
    return encloseRect(scene, { x: 1, y: 1, w: 4, h: 2 });
  };

  const cellsOf = (scene: Scene, z?: number) => new Set(buildRoofs(scene, undefined, CAT)
    .filter((el) => z === undefined || el.cell.z === z)
    .flatMap((el) => el.cells.map((c) => `${c.x},${c.y}`)));

  it('couvre la pièce du rez sans masse authorée ni matérialisation préalable', () => {
    expect(cellsOf(planScene())).toEqual(rect(1, 1, 4, 2));
  });

  it('suit une pièce AJOUTÉE au rez sur une scène déjà matérialisée, sans toucher l’intention de toiture', () => {
    const compilee = rederiveRoofMasses(planScene(), CAT); // état laissé par `buildScene`/l'inspecteur
    expect(cellsOf(compilee)).toEqual(rect(1, 1, 4, 2));
    const apres = encloseRect(compilee, { x: 6, y: 5, w: 3, h: 2 });
    expect(cellsOf(apres)).toEqual(new Set([...rect(1, 1, 4, 2), ...rect(6, 5, 3, 2)]));
  });

  it('suit une case BÂTIE à l’étage (couche z=1 peinte) sur une scène déjà matérialisée', () => {
    let scene = rederiveRoofMasses(planScene(), CAT);
    scene = fillTerrainRect(addLayer(scene, 1, CAT), { x: 1, y: 1, w: 4, h: 2 }, 'pierre', 1);
    expect(cellsOf(scene, 0)).toEqual(new Set()); // l'étage coiffe les deux niveaux : plus de toit au rez
    expect(cellsOf(scene, 1)).toEqual(rect(1, 1, 4, 2));
    const agrandi = paintTiles(scene, { x: 5, y: 1 }, 'pierre', 1, 1);
    expect(cellsOf(agrandi, 1)).toEqual(new Set([...rect(1, 1, 4, 2), '5,1']));
  });

  it('préserve une masse AUTHORÉE : le plan ne la déplace ni ne la remplace', () => {
    const authoree: BuildingMass = {
      id: 'toit-authore', z: 0, footprint: [{ x: 1, y: 1, w: 4, h: 2 }], niveaux: 1,
      profilDuToit: 'flat', pitchDeg: 45, material: { id: 'chaume' },
    };
    const scene = planScene();
    scene.architecture![0].masses = [authoree];
    const apres = encloseRect(scene, { x: 6, y: 5, w: 3, h: 2 });
    const parMasse = new Map(buildRoofs(apres, undefined, CAT).map((el) => [el.sectionId, el.material]));
    expect(parMasse.get('toit-authore')).toBe('chaume');
    expect(cellsOf(apres)).toEqual(new Set([...rect(1, 1, 4, 2), ...rect(6, 5, 3, 2)]));
  });
});

/**
 * #1186 — GROUPE DE NAPPE. Les masses d'un même corps, au même `z`, de même égout MESURÉ, dont les
 * cellules sont 4-adjacentes et qui peuvent partager une pente (`mayShareNappe` : ici trois croupes
 * de MÊME pente authorée) lisent UN champ de hauteur sur l'UNION de leurs emprises : chacune pave SES
 * cellules (identité, cutaway, exclusions intactes) mais la hauteur y est celle du champ commun — au
 * joint le versant CONTINUE et la noue s'ouvre à l'angle rentrant, au lieu de deux nappes qui retombent chacune à
 * l'égout. Les traitements d'EXTRÉMITÉ restent par masse : les pignons d'un corps central à versants
 * droits se mesurent sur les masses DÉRIVÉES (« nappes DÉRIVÉES » ci-dessous).
 */
describe('groupe de nappe — un champ de hauteur sur le domaine UNION (#1186)', () => {
  const AILE_O = { x: 0, y: 4, w: 8, h: 8 };
  const AILE_E = { x: 12, y: 4, w: 8, h: 8 };
  const CENTRE = { x: 8, y: 0, w: 4, h: 12 }; // corps ÉTROIT perpendiculaire : ses BOUTS restent libres

  const trio = (): Scene => {
    const scene = emptyScene('scene-test', 24, 20, CAT);
    scene.walls = perimeterWallSegs([AILE_O, AILE_E, CENTRE]);
    scene.architecture = [{
      id: 'corps', style: { id: 'maison' }, storeys: [], facades: [],
      masses: [
        { id: 'aile-o', z: 0, footprint: [AILE_O], niveaux: 1, profilDuToit: 'hip', pitchDeg: 45, material: { id: 'tuile' } },
        { id: 'aile-e', z: 0, footprint: [AILE_E], niveaux: 1, profilDuToit: 'hip', pitchDeg: 45, material: { id: 'tuile' } },
        { id: 'centre', z: 0, footprint: [CENTRE], niveaux: 1, profilDuToit: 'hip', ridge: 'y', pitchDeg: 45, material: { id: 'tuile' } },
      ],
    }];
    return scene;
  };
  const nappeOf = (scene: Scene, massId: string) => nappeDeCorps(resolveNappes(scene, CAT), nappeKey('corps', massId));
  /** Coins d'arête PARTAGÉS par deux masses voisines (le JOINT), avec la masse de chaque côté. */
  const jointCorners = (scene: Scene): { a: string; b: string; v: { x: number; y: number } }[] => {
    const owner = new Map<string, string>();
    for (const mass of effectiveArchitecture(scene, CAT)[0].masses)
      for (const key of nappeOf(scene, mass.id).cells) owner.set(key, mass.id);
    const out: { a: string; b: string; v: { x: number; y: number } }[] = [];
    for (const [key, a] of owner) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy, c0, c1] of [
        [1, 0, { x: x + 1, y }, { x: x + 1, y: y + 1 }],
        [0, 1, { x, y: y + 1 }, { x: x + 1, y: y + 1 }],
      ] as const) {
        const b = owner.get(`${x + dx},${y + dy}`);
        if (!b || b === a) continue;
        out.push({ a, b, v: c0 }, { a, b, v: c1 });
      }
    }
    return out;
  };

  it('les trois masses forment UN groupe : même champ, sur l’UNION de leurs emprises', () => {
    const scene = trio();
    const ids = ['aile-o', 'aile-e', 'centre'].map((id) => nappeOf(scene, id));
    expect(new Set(ids.map((n) => n.groupId)).size).toBe(1);
    expect(new Set(ids.map((n) => n.field))).toHaveLength(1); // LE MÊME objet de champ, pas trois copies
    expect(ids[0].field.domain.size).toBe(8 * 8 + 8 * 8 + 4 * 12);
    for (const n of ids) expect(n.cells.size).toBeLessThan(n.field.domain.size); // chacune ne pave que SA part
  });

  it('au JOINT, le versant CONTINUE : une seule hauteur des deux côtés, au-dessus de l’égout', () => {
    const scene = trio();
    const coins = jointCorners(scene);
    expect(coins.length).toBeGreaterThan(0);
    const egout = nappeOf(scene, 'centre').field.shape.eaveHeightM;
    let auDessus = 0;
    for (const { a, b, v } of coins) {
      const hA = fieldHeightAt(nappeOf(scene, a).field, v);
      const hB = fieldHeightAt(nappeOf(scene, b).field, v);
      expect(hA).toBeCloseTo(hB, 12); // jamais deux vérités de hauteur au même point
      if (hA > egout + 1e-9) auDessus++;
    }
    expect(auDessus).toBeGreaterThan(coins.length / 2); // la double-retombée à l'égout a disparu
  });

  it('la NOUE s’ouvre au coin rentrant du joint — une arête commune qui descend jusqu’à l’égout', () => {
    const scene = trio();
    const egout = nappeOf(scene, 'centre').field.shape.eaveHeightM;
    const pansDe = (section: string) => buildRoofs(scene, undefined, CAT).filter((el) => el.sectionId === section && !el.panId?.startsWith('pignon-'))
      .flatMap((el) => el.faces.filter((f) => ['N', 'E', 'S', 'O'].includes(f.material.part!)));
    // Coin rentrant NORD-OUEST du joint : sommet de grille (8,4), soit le point GP (7.5, 3.5). La noue
    // appartient au CENTRE, dont le versant s'y prolonge : seul, il n'aurait là qu'un égout.
    const auCoin = (edges: [GP, GP][]) => edges.filter((e) => e.some((p) =>
      Math.abs(p.x - 7.5) < 1e-9 && Math.abs(p.y - 3.5) < 1e-9 && Math.abs(p.h - egout) < 1e-9));
    const noue = auCoin(sharedEdges(pansDe('centre')));
    expect(noue.length).toBeGreaterThan(0);
    expect(auCoin(sharedEdges(pansDe('aile-o')))).toEqual([]);
    for (const e of noue) expect(Math.max(e[0].h, e[1].h)).toBeGreaterThan(egout); // elle REMONTE dans la nappe
  });

  it('UNE pente par groupe, refittée sur le domaine — le comble tient sous la borne de comble (#947)', () => {
    const scene = trio();
    const { field } = nappeOf(scene, 'centre');
    const pitches = new Set(['aile-o', 'aile-e', 'centre'].map((id) => nappeOf(scene, id).field.shape.pitch));
    expect(pitches.size).toBe(1);
    // REFIT sur la portée de l'UNION : la pente de chaque masse (45°) n'y tiendrait pas la borne.
    const masse = effectiveArchitecture(scene, CAT)[0].masses.find((m) => m.id === 'centre')!;
    expect(field.shape.pitch).toBeLessThan(resolveMass(scene, masse).shape.pitch);
    let faite = -Infinity;
    for (const key of field.domain) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const)
        faite = Math.max(faite, fieldHeightAt(field, { x: x + dx, y: y + dy }));
    }
    expect(faite).toBeGreaterThan(field.shape.eaveHeightM);
    expect(faite - field.shape.eaveHeightM).toBeLessThanOrEqual(scene.roofDefaults.riseMaxStoreys * WALL_H_M + 1e-9);
  });

  it('un groupe d’UNE masse est le chemin HISTORIQUE : domaine = ses cellules, pavage identique', () => {
    const scene = emptyScene('scene-test', 24, 20, CAT);
    scene.walls = perimeterWallSegs([CENTRE]);
    scene.architecture = [{
      id: 'corps', style: { id: 'maison' }, storeys: [], facades: [],
      masses: [{ id: 'centre', z: 0, footprint: [CENTRE], niveaux: 1, profilDuToit: 'gable', ridge: 'y', pitchDeg: 45, material: { id: 'tuile' } }],
    }];
    const n = nappeOf(scene, 'centre');
    expect(n.field.domain.size).toBe(n.cells.size);
    expect(n.field.shape).toEqual(n.shape);
    const eave = { overhang: 0.3, fasciaDrop: 0.1 };
    const historique = roofPans(n.cells, 'tuile', eave, n.shape);
    expect(roofPans(n.cells, 'tuile', eave, n.field.shape, n.field)).toEqual(historique);
  });

  it('égouts DIFFÉRENTS ⇒ pas de groupe : deux nappes indépendantes, chacune sur son emprise', () => {
    const scene = trio();
    // L'aile ouest se pose sur une terrasse : son égout mesuré n'est plus celui des deux autres.
    coter(scene, 0, WALL_H_M, [...Array(AILE_O.w * AILE_O.h)].map((_, i) => ({
      x: AILE_O.x + (i % AILE_O.w), y: AILE_O.y + Math.floor(i / AILE_O.w),
    })));
    const ouest = nappeOf(scene, 'aile-o');
    const centre = nappeOf(scene, 'centre');
    expect(ouest.field.shape.eaveHeightM).not.toBeCloseTo(centre.field.shape.eaveHeightM, 9);
    expect(ouest.groupId).not.toBe(centre.groupId);
    expect(ouest.field.domain.size).toBe(ouest.cells.size); // aucune union : le comportement d'avant
    expect(centre.groupId).toBe(nappeOf(scene, 'aile-e').groupId); // les deux autres restent groupées
  });
});

/**
 * #1186 — LES MASSES DÉRIVÉES, elles, GROUPENT malgré des pentes distinctes. Une masse `derived` ne se
 * pose pas à la main : `effectiveArchitecture` rejoue la dérivation depuis le PLAN — la scène est donc
 * CONSTRUITE plan compris (#1709), jamais empruntée à une carte de campagne.
 *
 * LE PLAN MINIMAL qui dérive trois masses d'un même étage : deux corps CLOS au rez (`interiorCells`
 * les voit, ils sortent à deux niveaux), séparés par un PASSAGE que rien ne clôt au rez (un seul
 * niveau), et un plancher d'étage qui court d'un bout à l'autre par-dessus les trois. Trois
 * composantes de sommet, trois portées — donc trois pentes fittées — et un seul égout, celui de leur
 * étage : le champ commun, la noue de la maquette.
 */
describe('nappes DÉRIVÉES — trois masses d’étage, trois pentes, UN champ (#1186)', () => {
  const SIZE = 24;
  const OUEST = { x: 1, y: 1, w: 7, h: 14 };
  const PASSAGE = { x: 8, y: 1, w: 3, h: 14 };
  const EST = { x: 11, y: 1, w: 8, h: 14 };

  const dans = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

  /** Le plan, son corps EST posé en `est` : décalé vers le sud, il ouvre un coin RENTRANT à l'étage contre le passage. */
  const plan = (est = EST): Scene => {
    let sc = emptyScene('scene-test', SIZE, SIZE, CAT);
    for (const [z, rects] of [[0, [OUEST, est]], [1, [OUEST, PASSAGE, est]]] as const) {
      const tiles = new Array(SIZE * SIZE).fill(z === 0 ? 'herbe' : 'vide');
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) if (rects.some((r) => dans(r, x, y))) tiles[y * SIZE + x] = 'pierre';
      sc = putLayer(sc, z, tiles);
    }
    // Au rez le PASSAGE n'est clos de rien : un seul niveau. À l'étage, un mur porte chacun des deux bouts de son faîtage.
    const bouts: WallSeg[] = [PASSAGE.y, PASSAGE.y + PASSAGE.h].flatMap((y) => [0, 1, 2].map((i) => ({ x: PASSAGE.x + i, y, z: 1, side: 'N', structure: 'mur-en-pierre' })));
    sc.walls = [...perimeterWallSegs([OUEST, est]), ...bouts];
    sc.architecture = [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }];
    return sc;
  };

  const scene = plan();
  const masses = () => effectiveArchitecture(scene, CAT).find((b) => b.id === 'corps')!.masses.filter((m) => m.z === 1);
  const nappeOf = (massId: string) => nappeDeCorps(resolveNappes(scene, CAT), nappeKey('corps', massId));

  it('la fixture EXERCE le cas : trois masses DÉRIVÉES à l’étage, à trois pentes distinctes', () => {
    const trois = masses();
    expect(trois).toHaveLength(3);
    expect(trois.every((m) => m.derived)).toBe(true);
    expect(new Set(trois.map((m) => resolveMass(scene, m).shape.pitch)).size).toBe(3);
  });

  it('elles GROUPENT quand même : un seul groupe, sur LE même champ commun — la noue de la maquette', () => {
    const nappes = masses().map((m) => nappeOf(m.id));
    expect(new Set(nappes.map((n) => n.groupId)).size).toBe(1);
    expect(new Set(nappes.map((n) => n.field.domain)).size).toBe(1);
    expect(new Set(nappes.map((n) => n.field.shape)).size).toBe(1);
    // Seule la masse dont le profil n'est pas celui du champ commun y ajoute le sien, en enveloppe.
    expect(nappes.filter((n) => n.field.propre).map((n) => n.mass.profilDuToit)).toEqual(['gable']);
  });

  it('aucune face SÉCANTE entre les masses : toute leur couverture émise repose sur UN champ', () => {
    // Deux nappes ne peuvent se croiser que si elles lisent deux hauteurs : chaque sommet de chaque
    // pan des masses d'étage se relit ici sur LE champ du groupe (les débords d'avant-toit, hors nappe
    // par construction, ne sont pas de la couverture).
    const faces = buildRoofs(scene, undefined, CAT).filter((el) => el.cell.z === 1 && !el.panId?.startsWith('pignon-'))
      .flatMap((el) => el.faces.filter((f) => ['N', 'E', 'S', 'O'].includes(f.material.part!)).map((f) => ({ f, field: nappeOf(el.sectionId!).field })));
    expect(faces.length).toBeGreaterThan(0);
    for (const { f, field } of faces)
      for (const p of f.poly) expect(p.h).toBeCloseTo(fieldHeightAt(field, { x: p.x + 0.5, y: p.y + 0.5 }), 9);
  });

  it('au JOINT, le versant CONTINUE au-dessus de l’égout — plus de double retombée', () => {
    const egout = nappeOf(masses()[0].id).field.shape.eaveHeightM;
    const owner = new Map<string, string>();
    for (const mass of masses()) for (const key of nappeOf(mass.id).cells) owner.set(key, mass.id);
    let coins = 0;
    let auDessusEgout = 0;
    for (const [key, a] of owner) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy, c0, c1] of [
        [1, 0, { x: x + 1, y }, { x: x + 1, y: y + 1 }],
        [0, 1, { x, y: y + 1 }, { x: x + 1, y: y + 1 }],
      ] as const) {
        const b = owner.get(`${x + dx},${y + dy}`);
        if (!b || b === a) continue;
        for (const v of [c0, c1]) {
          const hA = fieldHeightAt(nappeOf(a).field, v);
          const hB = fieldHeightAt(nappeOf(b).field, v);
          expect(hA).toBeCloseTo(hB, 12); // une seule hauteur au même point, des deux côtés du joint
          coins++;
          if (hA > egout + 1e-9) auDessusEgout++;
        }
      }
    }
    expect(coins).toBeGreaterThan(0);
    expect(auDessusEgout).toBeGreaterThan(coins * 0.8); // seuls les BOUTS du joint touchent encore l'égout
  });

  /** La masse à deux rampants du groupe, son champ propre (la même masse SEULE), et ses pans émis. */
  const pignonDuGroupe = () => {
    const m = masses().find((x) => x.profilDuToit === 'gable')!;
    const { cells, shape } = nappeOf(m.id);
    const els = buildRoofs(scene, undefined, CAT).filter((el) => el.sectionId === m.id);
    const pans = els.filter((el) => !el.panId?.startsWith('pignon-'))
      .flatMap((el) => el.faces.filter((f) => ['N', 'E', 'S', 'O'].includes(f.material.part!)));
    return { m, cells, shape, pans, pignons: els.filter((el) => el.panId?.startsWith('pignon-')) };
  };

  it('la fixture EXERCE l’enveloppe : un `gable` à 45° dans un champ `hip` plus plat que lui', () => {
    const { m, shape } = pignonDuGroupe();
    expect(m.pitchDeg).toBe(45);
    expect(nappeOf(m.id).field.shape.profile).toBe('hip');
    expect(nappeOf(m.id).field.shape.pitch).toBeLessThan(shape.pitch);
  });

  it('ses pignons se ferment à SA pleine hauteur : ceux de la même masse posée seule', () => {
    const { cells, shape, pignons } = pignonDuGroupe();
    const seule = gableEnds(cells, shape).map((end) => end.poly);
    expect(seule).toHaveLength(2);
    expect(pignons.map((el) => el.faces[0].poly)).toEqual(seule);
  });

  it('la NOUE entre le pignon et la croupe est DROITE : une seule arête de l’égout au faîtage, par versant et par bout', () => {
    const { shape, pans, pignons } = pignonDuGroupe();
    const faite = Math.max(...pignons[0].faces[0].poly.map((p) => p.h)); // le faîtage PROPRE de la masse
    expect(pans).toHaveLength(6); // à chaque bout, ses deux versants propres et le pan du champ commun qui les sépare
    const noues = sharedEdges(pans).filter(([a, b]) => a.h !== b.h);
    expect(noues).toHaveLength(4);
    for (const noue of noues) {
      const [bas, haut] = [...noue].sort((p, q) => p.h - q.h);
      expect(bas.h).toBeCloseTo(shape.eaveHeightM, 9);
      expect(haut.h).toBeCloseTo(faite, 9);
    }
  });

  /** L'enveloppe de la masse à deux rampants de `sc` : ses cases, son champ, ses pans servis et ses faîtières. */
  const enveloppeDe = (sc: Scene) => {
    const m = effectiveArchitecture(sc, CAT).find((b) => b.id === 'corps')!.masses.find((x) => x.z === 1 && x.profilDuToit === 'gable')!;
    const cle = nappeKey('corps', m.id);
    const { cells, field } = nappeDeCorps(resolveNappes(sc, CAT), cle);
    return { cells, field, pans: pansDesNappes(sc, CAT).get(cle)!, faites: piecesDeToitDeLaScene(sc, CAT).filter((f) => f.nappe === cle && f.piece === 'faitiere') };
  };
  const ENVELOPPES = [
    { nom: 'corps alignés', sc: () => scene },
    { nom: 'corps est décalé, noue au coin rentrant', sc: () => plan({ ...EST, y: 4, h: 11 }) },
  ];

  it.each(ENVELOPPES)('$nom : chaque pan de l’enveloppe suit le champ en tout point, jusque dans les cases de la noue', ({ sc }) => {
    const { cells, field, pans } = enveloppeDe(sc());
    expect(field.propre).toBeDefined();
    const dedans = (poly: GP[], x: number, y: number) => {
      let c = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
      }
      return c;
    };
    for (const key of cells) {
      const [x, y] = key.split(',').map(Number);
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 6; j++) {
          const v = { x: x + (i + 0.37) / 6, y: y + (j + 0.61) / 6 };
          const pan = pans.find((p) => dedans(p.face.poly, v.x - 0.5, v.y - 0.5))!;
          const [o] = pan.face.poly;
          expect(o.h + pan.gx * (v.x - 0.5 - o.x) + pan.gy * (v.y - 0.5 - o.y), `(${v.x}, ${v.y})`).toBeCloseTo(fieldHeightAt(field, v), 9);
        }
    }
  });

  it.each(ENVELOPPES)('$nom : aucun faîte ne naît sur la noue, chaque faîtière domine ses deux versants de la pente du champ commun', ({ sc }) => {
    const { field, faites } = enveloppeDe(sc());
    const d = 0.25;
    for (const f of faites) {
      const l = Math.hypot(f.sens.x, f.sens.y);
      const [nx, ny] = [-f.sens.y / l, f.sens.x / l];
      for (const cote of [-1, 1]) {
        const v = { x: f.milieu.x + 0.5 + cote * d * nx, y: f.milieu.y + 0.5 + cote * d * ny };
        expect(f.pied - fieldHeightAt(field, v), f.cle).toBeGreaterThanOrEqual(d * field.shape.pitch - 1e-9);
      }
    }
  });

  it('le champ commun, que rien n’écrit, prend la pente exacte de sa borne : sa crête tombe sur la borne de comble', () => {
    const { field } = nappeOf(masses()[0].id);
    let crete = 0;
    for (const key of field.domain) {
      const [x, y] = key.split(',').map(Number);
      for (const v of [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }]) crete = Math.max(crete, riseAt(v, field.domain, field.shape, field.cache));
    }
    expect(crete).toBeCloseTo(toitureEffective(scene, effectiveArchitecture(scene, CAT)[0], CAT).riseMaxStoreys * METRES_PER_LEVEL, 9);
  });

  it('la masse en `gable` ferme DEUX pignons, les croupes n’en ferment aucun', () => {
    const gables = masses().filter((m) => m.profilDuToit === 'gable');
    expect(gables).toHaveLength(1); // le passage, seule portée sous la borne de comble
    const pignons = buildRoofs(scene, undefined, CAT).filter((el) => el.cell.z === 1 && el.panId?.startsWith('pignon-'));
    expect(pignons).toHaveLength(2);
    expect(new Set(pignons.map((el) => el.sectionId))).toEqual(new Set([gables[0].id]));
  });
});

/**
 * #4471 — ÉTANCHÉITÉ d'un groupe de nappes : toute la couverture qu'émettent ses masses (pans et pignons) se
 * recoud. Chaque arête de pan intérieure au domaine du groupe est portée par DEUX faces : un sommet partagé par
 * deux nappes n'a qu'une hauteur, ou la marche entre elles est fermée par un pignon émergent (`gableEnds`,
 * `voisine`). Les arêtes se comparent ATOMISÉES (coupées à chaque sommet de toutes les faces) : un pan qui
 * coupe une arête au demi-pas quand sa voisine ne la coupe pas laisse deux demi-arêtes seules (fente).
 */
describe('groupe de nappes — étanchéité de la couverture (#4471)', () => {
  type P = { x: number; y: number; h: number };
  /** Arêtes intérieures au domaine portées par UNE seule face, et arêtes portées par plus de deux. */
  const fuites = (scene: Scene, bodyId: string, groupId: string) => {
    const nappes = nappesDeCorps(scene).filter((n) => n.bodyId === bodyId && n.groupId === groupId);
    const domaine = new Set(nappes.flatMap((n) => [...n.cells]));
    const ids = new Set(nappes.map((n) => n.mass.id));
    const polys: P[][] = buildRoofs(scene, undefined, CAT).filter((el) => el.bodyId === bodyId && ids.has(el.sectionId!))
      .flatMap((el) => el.faces.filter((f) => f.material.part !== 'soffite' && f.material.part !== 'fascia'))
      .map((f) => f.poly.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5, h: p.h })));
    const tous = polys.flat();
    const cle = (p: P) => `${p.x.toFixed(6)},${p.y.toFixed(6)},${p.h.toFixed(6)}`;
    const aretes = new Map<string, { a: P; b: P; n: number }>();
    for (const poly of polys)
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length];
        const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 + (b.h - a.h) ** 2;
        const at = (t: number): P => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), h: a.h + t * (b.h - a.h) });
        const ts = [0, 1, ...tous.map((c) => ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y) + (c.h - a.h) * (b.h - a.h)) / l2)
          .filter((t, k) => t > 1e-7 && t < 1 - 1e-7 && Math.hypot(at(t).x - tous[k].x, at(t).y - tous[k].y, at(t).h - tous[k].h) < 1e-6)]
          .sort((u, v) => u - v);
        for (let j = 0; j + 1 < ts.length; j++) {
          if (ts[j + 1] - ts[j] < 1e-9) continue;
          const [p, q] = [at(ts[j]), at(ts[j + 1])];
          const k = [cle(p), cle(q)].sort().join('|');
          const e = aretes.get(k) ?? aretes.set(k, { a: p, b: q, n: 0 }).get(k)!;
          e.n++;
        }
      });
    /** Arête sur le BORD du domaine : une droite de grille avec une case du domaine d'un seul côté. */
    const auBord = ({ a, b }: { a: P; b: P }) => {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const entier = (v: number) => Math.abs(v - Math.round(v)) < 1e-9;
      if (Math.abs(a.x - b.x) < 1e-9 && entier(a.x)) return domaine.has(`${Math.round(a.x) - 1},${Math.floor(my)}`) !== domaine.has(`${Math.round(a.x)},${Math.floor(my)}`);
      if (Math.abs(a.y - b.y) < 1e-9 && entier(a.y)) return domaine.has(`${Math.floor(mx)},${Math.round(a.y) - 1}`) !== domaine.has(`${Math.floor(mx)},${Math.round(a.y)}`);
      return false;
    };
    const liste = [...aretes.values()];
    return {
      faces: polys.length,
      seules: liste.filter((e) => e.n === 1 && !auBord(e)).map((e) => `${cle(e.a)} → ${cle(e.b)}`),
      triples: liste.filter((e) => e.n > 2).length,
    };
  };
  const groupeDe = (scene: Scene, bodyId: string) => {
    const g = nappesDeCorps(scene).find((n) => n.bodyId === bodyId && n.groupId.includes('+'));
    expect(g, 'la fixture ne groupe aucune nappe : rien à recoudre').toBeTruthy();
    return g!.groupId;
  };
  /** Corps à deux niveaux et aile d'étage étroite posée sur un passage, DÉRIVÉS : la croupe du corps et le
   *  pignon de l'aile groupent, et le bout de faîtage de l'aile BUTE contre le corps. */
  const aileDEtage = (): Scene => {
    const SIZE = 30, CORPS = { x: 1, y: 1, w: 14, h: 6 }, AILE = { x: 6, y: 7, w: 4, h: 8 };
    const dans = (r: typeof CORPS, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    let sc = emptyScene('scene-test', SIZE, SIZE, CAT);
    const rez: string[] = [], etage: string[] = [];
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        rez.push(dans(CORPS, x, y) ? 'pierre' : 'herbe');
        etage.push(dans(CORPS, x, y) || dans(AILE, x, y) ? 'pierre' : 'vide');
      }
    sc = putLayer(putLayer(sc, 0, rez), 1, etage);
    sc.walls = perimeterWallSegs([CORPS]);
    sc.architecture = [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }];
    return sc;
  };
  const gable = (id: string, footprint: { x: number; y: number; w: number; h: number }, ridge: 'x' | 'y'): BuildingMass =>
    ({ id, z: 0, footprint: [footprint], niveaux: 1, profilDuToit: 'gable', ridge, pitchDeg: 45, material: { id: 'tuile' } });
  /** Deux `gable` AUTHORÉS de même pente, faîtages croisés : l'aile bute par son bout contre le flanc du corps. */
  const tAuthore = (): Scene => {
    const CORPS = { x: 2, y: 2, w: 8, h: 6 }, AILE = { x: 5, y: 8, w: 2, h: 4 };
    const sc = emptyScene('scene-test', 14, 14, CAT);
    sc.walls = perimeterWallSegs([CORPS, AILE]);
    sc.architecture = [{ id: 'corps', style: { id: 'forge' }, storeys: [], facades: [], masses: [gable('corps', CORPS, 'x'), gable('aile', AILE, 'y')] }];
    return sc;
  };
  /** Deux travées `gable` AUTHORÉES accolées par leur long côté, de même faîtage. */
  const deuxTravees = (): Scene => {
    const NORD = { x: 2, y: 2, w: 6, h: 2 }, SUD = { x: 2, y: 4, w: 6, h: 2 };
    const sc = emptyScene('scene-test', 12, 12, CAT);
    sc.walls = perimeterWallSegs([{ x: 2, y: 2, w: 6, h: 4 }]);
    sc.architecture = [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [gable('nord', NORD, 'x'), gable('sud', SUD, 'x')] }];
    return sc;
  };

  it.each([
    ['relais à étage (demi-pas d’un groupe dérivé)', () => relaisCouvert(CAT), RELAIS_COUVERT.corps],
    ['aile d’étage dérivée qui bute contre une croupe', aileDEtage, 'corps'],
    ['deux `gable` authorés à faîtages croisés', tAuthore, 'corps'],
    ['deux `gable` authorés de même faîtage', deuxTravees, 'corps'],
  ] as const)('%s : aucune arête intérieure n’est vue d’un seul côté', (_cas, scene, bodyId) => {
    const sc = scene();
    const { faces, seules, triples } = fuites(sc, bodyId, groupeDe(sc, bodyId));
    expect(faces).toBeGreaterThan(0);
    expect(seules).toEqual([]);
    expect(triples).toBe(0);
  });

  it('le relais EXERCE le demi-pas : le groupe de son étage pave au demi-pas', () => {
    const groupe = nappesDeCorps(relaisCouvert(CAT)).filter((n) => n.groupId === groupeDe(relaisCouvert(CAT), RELAIS_COUVERT.corps));
    expect(groupe.length).toBeGreaterThan(1);
    expect(groupe.every((n) => n.field.demiPas)).toBe(true);
  });

  it('le bout de faîtage qui bute contre une voisine plus basse se ferme par un pignon ÉMERGENT limité à la marche', () => {
    const sc = aileDEtage();
    const aile = nappesDeCorps(sc).find((n) => n.bodyId === 'corps' && n.mass.profilDuToit === 'gable')!;
    const corps = nappesDeCorps(sc).find((n) => n.bodyId === 'corps' && n.mass.profilDuToit === 'hip')!;
    const ys = [...aile.cells].map((k) => Number(k.split(',')[1]));
    const joint = Math.min(...ys); // le bout NORD de l'aile, contre le corps
    const emergent = buildRoofs(sc, undefined, CAT).find((el) => el.sectionId === aile.mass.id && el.panId?.startsWith('pignon-')
      && el.faces[0].poly.every((p) => Math.abs(p.y + 0.5 - joint) < 1e-9))!;
    expect(emergent, 'aucune fermeture sur le bout jointif').toBeTruthy();
    // Son bas suit la nappe VOISINE, son haut la sienne : ni plus bas que le corps, ni plus haut que l'aile.
    for (const p of emergent.faces[0].poly) {
      const v = { x: p.x + 0.5, y: p.y + 0.5 };
      expect(p.h).toBeGreaterThanOrEqual(fieldHeightAt(corps.field, v) - 1e-9);
      expect(p.h).toBeLessThanOrEqual(fieldHeightAt(aile.field, v) + 1e-9);
    }
    expect(Math.max(...emergent.faces[0].poly.map((p) => p.h))).toBeGreaterThan(Math.min(...emergent.faces[0].poly.map((p) => p.h)));
  });

  it('deux `gable` de même faîtage lisent un champ `gable` : un seul grand pignon par bout, à la pente de leurs masses', () => {
    const sc = deuxTravees();
    const nappes = nappesDeCorps(sc);
    expect(new Set(nappes.map((n) => n.groupId)).size).toBe(1);
    expect(nappes.map((n) => [n.field.shape.profile, n.field.shape.ridge, !!n.field.propre])).toEqual([['gable', 'x', false], ['gable', 'x', false]]);
    // L'union posée SEULE en une masse : la toiture que les deux travées doivent former ensemble.
    const union = new Set(nappes.flatMap((n) => [...n.cells]));
    const seule = gableEnds(union, { ...nappes[0].shape, ridge: 'x' }).map((e) => Math.max(...e.poly.map((p) => p.h)));
    const pignons = buildRoofs(sc, undefined, CAT).filter((el) => el.panId?.startsWith('pignon-')).map((el) => Math.max(...el.faces[0].poly.map((p) => p.h)));
    expect(pignons).toHaveLength(4); // deux bouts × deux travées
    expect(new Set(pignons.map((h) => h.toFixed(9)))).toEqual(new Set(seule.map((h) => h.toFixed(9))));
  });

  it('une masse en enveloppe porte SA forme : faîtage et pente de ses éléments, cap de son ornement de faîte', () => {
    const sc = tAuthore();
    const corps = nappeDeCorps(resolveNappes(sc, CAT), nappeKey('corps', 'corps'));
    expect(corps.field.shape.profile).toBe('hip'); // faîtages croisés : le champ commun est une croupe
    expect(corps.field.propre).toBeTruthy();
    const els = buildRoofs(sc, undefined, CAT).filter((el) => el.sectionId === 'corps');
    expect(els.length).toBeGreaterThan(0);
    for (const el of els) expect([el.profile, el.ridge, el.pitch]).toEqual(['gable', 'x', corps.shape.pitch]);
    const caps = ornementsDuBati(sc, CAT).filter((o) => o.id.startsWith('corps:corps:')).map((o) => o.cap);
    expect(caps).toEqual(['E']); // le faîtage du corps court selon x
  });
});

/** MyEdO/game#6515 — deux bâtiments MITOYENS (deux corps), toits `gable` de faîtage `x`, le premier plus pentu : sa
 *  nappe dépasse celle du voisin au mur qu'ils partagent (x = 6). */
describe('toits mitoyens de deux bâtiments (MyEdO/game#6515)', () => {
  const HAUT = { x: 2, y: 2, w: 4, h: 4 }, BAS = { x: 6, y: 2, w: 4, h: 4 };
  /** `socleDuHaut` : la hauteur (m) du relief sous le premier, qui hausse son égout au-dessus de celui du voisin. */
  const mitoyens = (socleDuHaut = 0): Scene => {
    const sc = emptyScene('scene-test', 12, 8, CAT);
    sc.layers = [{ ...sc.layers[0], height: Array.from({ length: 12 * 8 }, (_, k) => (k % 12 >= HAUT.x && k % 12 < HAUT.x + HAUT.w && Math.floor(k / 12) >= HAUT.y && Math.floor(k / 12) < HAUT.y + HAUT.h ? socleDuHaut : 0)) }];
    sc.walls = perimeterWallSegs([HAUT, BAS]);
    const corps = (id: string, footprint: typeof HAUT, pitchDeg: number) => ({ id, style: { id: 'maison' }, storeys: [], facades: [],
      masses: [{ id, z: 0, footprint: [footprint], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg, material: { id: 'tuile' } } satisfies BuildingMass] });
    sc.architecture = [corps('haut', HAUT, 60), corps('bas', BAS, 30)];
    return sc;
  };
  /** Les soffites et fascias de `scene`, par corps, avec les abscisses de leurs sommets. */
  const avantToitsDe = (scene: Scene) => buildRoofs(scene, undefined, CAT).flatMap((el) => el.faces
    .filter((f) => f.material.part === 'soffite' || f.material.part === 'fascia')
    .map((f) => ({ corps: el.bodyId, xs: f.poly.map((p) => p.x) })));
  /** L'abscisse (cases centrées sur leur coin, comme les `GP`) du mur que les deux corps partagent. */
  const MUR = BAS.x - 0.5;

  it('le pignon du toit le plus haut ferme la marche au-dessus du toit voisin, rien de plus', () => {
    const sc = mitoyens();
    const [haut, bas] = ['haut', 'bas'].map((id) => nappesDeCorps(sc).find((n) => n.bodyId === id)!);
    const pignons = buildRoofs(sc, undefined, CAT).filter((el) => el.bodyId === 'haut' && el.panId?.startsWith('pignon-')
      && el.faces[0].poly.every((p) => Math.abs(p.x - MUR) < 1e-9));
    expect(pignons, 'aucun pignon sur le mur mitoyen').toHaveLength(1);
    for (const p of pignons[0].faces[0].poly) {
      const v = { x: p.x + 0.5, y: p.y + 0.5 };
      expect(p.h).toBeGreaterThanOrEqual(fieldHeightAt(bas.field, v) - 1e-9);
      expect(p.h).toBeLessThanOrEqual(fieldHeightAt(haut.field, v) + 1e-9);
    }
  });

  it('aucun avant-toit ne perce le toit mitoyen né à la même hauteur : chaque corps garde ses soffites et ses fascias de son côté du mur', () => {
    const avantToits = avantToitsDe(mitoyens());
    expect(new Set(avantToits.map((a) => a.corps)), 'les égouts libres portent leur avant-toit').toEqual(new Set(['haut', 'bas']));
    for (const { corps, xs } of avantToits)
      if (corps === 'haut') expect(Math.max(...xs)).toBeLessThanOrEqual(MUR + 1e-9);
      else expect(Math.min(...xs)).toBeGreaterThanOrEqual(MUR - 1e-9);
  });

  it('le toit né plus haut que son voisin déborde au-dessus de lui ; celui du voisin bute contre son mur', () => {
    const avantToits = avantToitsDe(mitoyens(2));
    expect(Math.max(...avantToits.filter((a) => a.corps === 'haut').flatMap((a) => a.xs))).toBeGreaterThan(MUR + 1e-9);
    expect(Math.min(...avantToits.filter((a) => a.corps === 'bas').flatMap((a) => a.xs))).toBeGreaterThanOrEqual(MUR - 1e-9);
  });
});

// Les NAPPES D'EMPRISE (`Scene.emprises`) : une nappe par emprise dans `resolveNappes`, au faîte de son emprise résolue
// (`empriseResolue`), pavée en deux versants coupés à la ligne de faîtage, servie par `pansDesNappes` et `buildRoofs`.
describe('nappes d’emprise', () => {
  /** Une scène de 40 × 40 cases portant l'emprise `id` de contour `contour`, de deux niveaux à 45°, de faîte `ridgeDeg`. */
  const ville = (contour: readonly { x: number; y: number }[], ridgeDeg: number, champs: Partial<Emprise> = {}) =>
    setSceneEmprises(emptyScene('ville', 40, 40, CAT), [{ id: 'maison-a', style: { id: 'maison' }, graine: 7, contour: [...contour], niveaux: 2, pitchDeg: 45, ridgeDeg, ...champs }]);
  const CLE = nappeKey('emprise/maison-a', 'toit');
  const nappeDe = (sc: Scene) => resolveNappes(sc, CAT).get(CLE) as NappeDEmprise;
  /** La distance signée (cases, repère des cases centrées) du point `p` à la droite du faîte d'angle `deg` par (`cx`, `cy`). */
  const auFaite = (p: { x: number; y: number }, cx: number, cy: number, deg: number) =>
    (p.y - cy) * Math.cos((deg * Math.PI) / 180) - (p.x - cx) * Math.sin((deg * Math.PI) / 180);

  it('porte une nappe par emprise : ses cases couvertes, la couverture de son type, l’égout en haut de son dernier étage, le faîte au milieu de sa portée', () => {
    const sc = ville(rectangle(20, 20, 8, 4, 0), 0);
    const nappe = nappeDe(sc);
    const { etages, faite } = empriseResolue(sc, sc.emprises![0], CAT);
    const dernier = etages[etages.length - 1];
    expect(nappe.empriseId).toBe('maison-a');
    expect(nappe.couverture).toBe('tuile');
    expect([...nappe.cells].sort()).toEqual(casesCouvertes(sc).get('maison-a')!.map((c) => `${c.x},${c.y}`).sort());
    expect(nappe.shape.eaveHeightM).toBeCloseTo(dernier.piedM + dernier.hauteurM, 9);
    const pente = sceneMetresPerTile(sc) * Math.tan(Math.PI / 4);
    // Le champ se lit au repère des coins de case : la case (x, y) centrée sur le point (x, y) y est en (x + 0,5, y + 0,5).
    expect(fieldHeightAt(nappe.field, { x: 20.5, y: 20.5 })).toBeCloseTo(nappe.shape.eaveHeightM + pente * faite.demiPortee, 9);
    expect(fieldHeightAt(nappe.field, { x: 16.5, y: 18.5 })).toBeCloseTo(nappe.shape.eaveHeightM, 9);
    expect(fieldHeightAt(nappe.field, { x: 20.5, y: 17.5 }), 'au-delà de l’égout, la nappe ne descend pas sous lui').toBeCloseTo(nappe.shape.eaveHeightM, 9);
  });

  for (const deg of [0, 30, 90])
    it(`pave un faîte à ${deg}° en deux versants coupés à la ligne de faîtage, chaque sommet levé par le champ`, () => {
      const sc = ville(rectangle(20, 20, 8, 4, deg), deg);
      const nappe = nappeDe(sc);
      const pentes = pansDesNappes(sc, CAT).get(CLE)!;
      expect(pentes).toHaveLength(2);
      const cotes = pentes.map((pan) => {
        for (const p of pan.face.poly) expect(p.h, `${pan.id} (${p.x}, ${p.y})`).toBeCloseTo(fieldHeightAt(nappe.field, { x: p.x + 0.5, y: p.y + 0.5 }), 9);
        const ds = pan.face.poly.map((p) => auFaite(p, 20, 20, deg));
        expect(Math.min(...ds) >= -1e-9 || Math.max(...ds) <= 1e-9, `${pan.id} reste d’un côté du faîte`).toBe(true);
        return Math.sign(ds.reduce((a, b) => a + b, 0));
      });
      expect(new Set(cotes)).toEqual(new Set([1, -1]));
      const aire = (poly: readonly GP[]) => Math.abs(poly.reduce((s, p, i) => s + p.x * poly[(i + 1) % poly.length].y - poly[(i + 1) % poly.length].x * p.y, 0)) / 2;
      expect(pentes.reduce((s, pan) => s + aire(pan.face.poly), 0), 'les deux versants pavent tout le contour').toBeCloseTo(8 * 4, 9);
    });

  it('sert ses pans, ses deux pignons à l’apparence de son dernier étage et ses avant-toits, sous la clé de sa nappe', () => {
    const sc = ville(rectangle(20, 20, 8, 4, 0), 0);
    const nappe = nappeDe(sc);
    const elements = buildRoofs(sc, undefined, CAT).filter((el) => el.bodyId === 'emprise/maison-a');
    expect(new Set(elements.map((el) => nappeKey(el.bodyId!, el.sectionId!)))).toEqual(new Set([CLE]));
    const pignons = elements.filter((el) => el.panId!.startsWith('pignon-'));
    const { etages } = empriseResolue(sc, sc.emprises![0], CAT);
    expect(pignons.map((el) => el.faces[0].material)).toEqual([0, 1].map(() => ({ domain: 'structure', id: etages[etages.length - 1].apparence, part: 'face' })));
    for (const el of pignons) expect(Math.max(...el.faces[0].poly.map((p) => p.h))).toBeCloseTo(fieldHeightAt(nappe.field, { x: 20.5, y: 20.5 }), 9);
    const soffites = elements.flatMap((el) => el.faces).filter((f) => f.material.part === 'soffite');
    expect(soffites, 'deux égouts, et deux rives coupées au faîtage à chaque pignon').toHaveLength(6);
  });

  /** Les soffites de l'emprise `maison-a` de `sc` (`buildRoofs`). */
  const soffitesDe = (sc: Scene) => buildRoofs(sc, undefined, CAT).filter((el) => el.bodyId === 'emprise/maison-a')
    .flatMap((el) => el.faces).filter((f) => f.material.part === 'soffite');

  it('ne pose aucun soffite contre un côté mitoyen, ni ne prolonge vers lui ceux de ses voisins', () => {
    // Côtés du rectangle : 0 au nord (y = 18), 1 à l'est (x = 24), 2 au sud (y = 22), 3 à l'ouest (x = 16).
    const soffites = soffitesDe(ville(rectangle(20, 20, 8, 4, 0), 0, { pansOuverts: [0, 1, 2] }));
    const xs = soffites.flatMap((f) => f.poly.map((p) => p.x));
    expect(soffites, 'deux égouts, et la rive est coupée au faîtage').toHaveLength(4);
    expect(Math.min(...xs), 'rien à l’ouest du côté mitoyen').toBeGreaterThanOrEqual(16 - 1e-9);
    expect(Math.max(...xs), 'prolongés à l’angle saillant').toBeGreaterThan(24 + 1e-9);
  });

  it('arrête à l’onglet les soffites d’un angle rentrant : leurs bords extérieurs s’y rejoignent sur la bissectrice', () => {
    const coin = { x: 14, y: 14 };
    const contour = [[10, 10], [20, 10], [20, 14], [14, 14], [14, 20], [10, 20]].map(([x, y]) => ({ x, y }));
    const sc = ville(contour, 0);
    const e = (roofMaterial(nappeDe(sc).couverture, CAT).eaveOverhangM ?? 0) / sceneMetresPerTile(sc);
    const auCoin = soffitesDe(sc).filter((f) => f.poly.some((p) => Math.hypot(p.x - coin.x, p.y - coin.y) < 1e-9));
    expect(auCoin, 'un soffite de chacun des deux côtés du coin').toHaveLength(2);
    const exterieurs = auCoin.map((f) => f.poly.filter((p) => Math.hypot(p.x - coin.x, p.y - coin.y) > 1e-9)
      .reduce((m, p) => (Math.hypot(p.x - coin.x, p.y - coin.y) < Math.hypot(m.x - coin.x, m.y - coin.y) ? p : m)));
    expect(e).toBeGreaterThan(0);
    for (const p of exterieurs) {
      expect(p.x - coin.x, 'sur la bissectrice, vers le dehors').toBeCloseTo(e, 9);
      expect(p.y - coin.y, 'sur la bissectrice, vers le dehors').toBeCloseTo(e, 9);
    }
  });

  it('pose ses faîtières sur un faîte aligné, aucune sur un faîte oblique, sans exception', () => {
    for (const [deg, attendu] of [[0, true], [90, true], [30, false]] as const) {
      const sc = ville(rectangle(20, 20, 8, 4, deg), deg);
      const faitieres = piecesDeToitDeLaScene(sc, CAT).filter((p) => p.nappe === CLE && p.piece === 'faitiere');
      expect(faitieres.length > 0, `${deg}°`).toBe(attendu);
    }
  });

  it('porte la faîtière d’un tronçon de faîte qui ne traverse aucune case couverte sur la case couverte la plus proche de son milieu', () => {
    const contour = [[34.395, 1.265], [34.395, 3.205], [33.755, 3.845], [32.055, 3.745], [28.655, 2.545], [27.115, 3.745], [26.715, 2.015], [27.355, 2.365], [28.855, 1.265]]
      .map(([x, y]) => ({ x: x - 10, y: y + 15 }));
    const sc = ville(contour, 0);
    const couvertes = casesCouvertes(sc).get('maison-a')!;
    const faitieres = piecesDeToitDeLaScene(sc, CAT).filter((p) => p.nappe === CLE && p.piece === 'faitiere')
      .map((p) => ({ p, de: p.milieu.x - Math.abs(p.sens.x) / 2, a: p.milieu.x + Math.abs(p.sens.x) / 2 }));
    // Le faîte à 0° court en `y` = `milieu.y` : il traverse la case (x, y) qui le borde sur plus qu'un coin.
    const traverse = (c: { x: number; y: number }, { p, de, a }: (typeof faitieres)[number]) =>
      Math.abs(p.milieu.y - c.y) < 0.5 && Math.min(a, c.x + 0.5) - Math.max(de, c.x - 0.5) > 1e-9;
    const sansCase = faitieres.filter((f) => !couvertes.some((c) => traverse(c, f)));
    expect(sansCase.length, 'des tronçons de faîte au-dessus de cases qu’elle ne couvre pas').toBeGreaterThan(0);
    for (const { p } of sansCase) {
      const d2 = (c: { x: number; y: number }) => (c.x - p.milieu.x) ** 2 + (c.y - p.milieu.y) ** 2;
      expect(p.cases, p.cle).toHaveLength(1);
      expect(d2(p.cases[0]), p.cle).toBe(Math.min(...couvertes.map(d2)));
    }
    for (const { p } of faitieres) for (const c of p.cases) expect(couvertes.some((k) => k.x === c.x && k.y === c.y), p.cle).toBe(true);
  });
});
