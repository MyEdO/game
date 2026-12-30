/** Les nappes de toit : pignons, fermetures de comble, groupes, faîtages. */
import { describe, it, expect } from 'vitest';
import { buildRoofs } from './geometrieDuToit';
import { fieldHeightAt, roofPans, nappeKey, resolveMass, resolveNappes, riseAt, type NappeDeCorps, type NappeDEmprise, type RoofShapeSpec } from './toits';
import { gableEnds } from './pignons';
import { nappeDeCorps, pansDesNappes } from './pansDuToit';
import type { GP } from './types';
import { WALL_H_M } from '../iso';
import { roofMaterial } from './matieres';
import { type BuildingMass, type Emprise, type Scene, type WallSeg } from '../scene';
import { putLayer } from '../../sceneEdit/terrain';
import { effectiveArchitecture, toitureEffective } from '../../sceneEdit/toitures';
import { setSceneEmprises } from '../../sceneEdit/racine';
import { casesCouvertes, empriseResolue } from './emprises';
import { rectangle } from './emprises.testkit';
import { METRES_PER_LEVEL } from '../relief';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { encloseRect, perimeterWallSegs } from '../../sceneEdit.testkit';
import { RELAIS_COUVERT, relaisCouvert } from '../../../scenes/fixtures/volumes.testkit';
import { ornementsDuBati } from './ornements';
import { piecesDeToitDeLaScene } from '../piecesDeToit';
import { CAT, coter, isPlanar, rect, S, sharedEdges } from './toits.testkit';
import { emptyScene } from '../sceneNeuve';

/** Les nappes de corps de `scene` (`resolveNappes`). */
const nappesDeCorps = (scene: Scene): NappeDeCorps[] => [...resolveNappes(scene, CAT).values()].filter((n): n is NappeDeCorps => 'mass' in n);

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
