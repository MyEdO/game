/** Les masses de bâtiment d'une scène construite : validation, dérivation, couverture. MyEdO/game#823 */
import { describe, it, expect } from 'vitest';
import { buildScene } from './mapSpec';
import { tileAt, type BuildingMass } from './monde/scene';
import { buildVitrineScene, vitrineSpec } from '../scenes/vitrine-batiments.testkit';
import { perimeterEdges } from './sceneEdit.testkit';
import { PENTE_TOIT_DEG } from '../data/schemas/grammaire/bati';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { builtTerrains, groundTerrains } from './planDefects';
import { tousLesTerrains } from './monde/terrain';
import { CAT } from './mapSpec.testkit';

describe('buildScene — validation FAIL-FAST des masses de bâtiment (#823)', () => {
  const salleZoneMap = [
    '............',
    '.SSSS.......',
    '.SSSS.......',
    '.SSSS.......',
    '.SSSS.......',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
  ].join('\n');
  const goodMass: BuildingMass = {
    id: 'm', z: 0, footprint: [{ x: 1, y: 1, w: 4, h: 4 }], niveaux: 1,
    profilDuToit: 'gable' as const, ridge: 'x' as const, pitchDeg: 40, material: { id: 'tuile' },
  };
  const specWith = (masses: BuildingMass[], patchSpec: Partial<Parameters<typeof buildScene>[0]> = {}) => ({
    id: 't', label: 'T', size: [12, 12] as [number, number], terrain: 'herbe',
    levels: { z0: Array.from({ length: 12 }, () => '.'.repeat(12)).join('\n'), z1: Array.from({ length: 12 }, () => '.'.repeat(12)).join('\n') },
    zoneMap: { z0: salleZoneMap },
    zoneLegend: { S: { id: 'salle', label: 'Salle', presentation: 'interior' as const } },
    walls: perimeterEdges([{ x: 1, y: 1, w: 4, h: 4 }]),
    architecture: [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses }],
    ...patchSpec,
  });

  it('contrôle positif : une masse valide ne lève pas', () => {
    expect(() => buildScene(specWith([goodMass]), CAT)).not.toThrow();
  });

  it('règle 1 — une case déclarée dans une masse hors du plancher réel → lève', () => {
    expect(() => buildScene(specWith([{ ...goodMass, footprint: [{ x: 1, y: 1, w: 5, h: 5 }] }]), CAT))
      .toThrow(/hors du plancher réel/);
  });

  it('règle 2 (révisée #829) — une case de plancher orpheline (masse déclarée trop petite) est DÉRIVÉE, ne lève plus', () => {
    const spec = specWith([{ ...goodMass, footprint: [{ x: 1, y: 1, w: 2, h: 2 }] }]);
    const scene = buildScene(spec, CAT);
    const corps = scene.architecture!.find((b) => b.id === 'corps')!;
    // la masse déclarée (surcharge, 2×2) + au moins une masse DÉRIVÉE qui couvre le reste de la salle.
    expect(corps.masses.length).toBeGreaterThan(1);
    const covered = new Set<string>();
    for (const mass of corps.masses)
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) covered.add(`${x},${y}`);
    for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) expect(covered.has(`${x},${y}`)).toBe(true);
  });

  it('règle 3 — deux masses se chevauchent → lève', () => {
    expect(() => buildScene(specWith([goodMass, { ...goodMass, id: 'm2' }]), CAT))
      .toThrow(/CHEVAUCHÉE/);
  });

  it('règle 4 — masse non contiguë (deux cases diagonales seulement) → lève', () => {
    const zoneMap = [
      '............',
      '.S..........',
      '............',
      '...S........',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ].join('\n');
    expect(() => buildScene(specWith(
      [{ ...goodMass, footprint: [{ x: 1, y: 1, w: 1, h: 1 }, { x: 3, y: 3, w: 1, h: 1 }] }],
      { zoneMap: { z0: zoneMap } },
    ), CAT)).toThrow(/NON CONTIGUË/);
  });

  it('règle 5 — masse carrée (gable/hip) sans `ridge` déclaré → lève ; déclaré = passe', () => {
    expect(() => buildScene(specWith([{ ...goodMass, ridge: undefined }]), CAT))
      .toThrow(/faîtage.*est ambigu/);
    expect(() => buildScene(specWith([goodMass]), CAT)).not.toThrow(); // même emprise carrée, ridge déclaré
  });

  /** #1716 — la plage est celle du SCHÉMA de scène (`PENTE_TOIT_DEG`, source unique du parse et de la
   *  validation) : le test la LIT, il ne la récite pas. Contrat : hors plage ⇒ lève, AUX BORNES ⇒ passe. */
  it('règle 6 — pente hors de la plage sensée `PENTE_TOIT_DEG` → lève ; aux bornes → passe', () => {
    expect(() => buildScene(specWith([{ ...goodMass, pitchDeg: PENTE_TOIT_DEG.min - 1 }]), CAT)).toThrow(/pente .* hors plage sensée/);
    expect(() => buildScene(specWith([{ ...goodMass, pitchDeg: PENTE_TOIT_DEG.max + 1 }]), CAT)).toThrow(/pente .* hors plage sensée/);
    expect(() => buildScene(specWith([{ ...goodMass, pitchDeg: PENTE_TOIT_DEG.min }]), CAT)).not.toThrow();
    expect(() => buildScene(specWith([{ ...goodMass, pitchDeg: PENTE_TOIT_DEG.max }]), CAT)).not.toThrow();
  });

  it('profil `shed` sans `eaveSide` déclaré → lève', () => {
    expect(() => buildScene(specWith([{ ...goodMass, profilDuToit: 'shed' as const, ridge: undefined }]), CAT))
      .toThrow(/sans .eaveSide. déclaré/);
  });

  it('égout `cour` sur une emprise qui n’enclôt aucun vide → lève (#6530)', () => {
    expect(() => buildScene(specWith([{ ...goodMass, profilDuToit: 'shed' as const, ridge: undefined, eaveSide: 'cour' as const }]), CAT))
      .toThrow(/égout .cour. sans cour/);
    expect(() => buildScene(specWith([{ ...goodMass, profilDuToit: 'shed' as const, ridge: undefined, eaveSide: 'S' as const }]), CAT)).not.toThrow();
  });

  it('support de plancher — une case d’étage (z>0) posée sur du vide/de la terre nue → lève ; tolérée nommément = passe', () => {
    const spec = specWith([goodMass], {
      relief: [{ rect: [0, 0, 11, 11], height: 4, z: 1 }],
      terrainRects: [{ rect: [8, 8, 1, 1], terrain: 'plancher' as const, z: 1 }],
    });
    expect(() => buildScene(spec, CAT)).toThrow(/posée sur/);
    expect(() => buildScene({ ...spec, knownUnsupportedFloor: [{ x: 8, y: 8, z: 1 }] }, CAT)).not.toThrow();
  });

  /** #1716 — l'ensemble des sols qui ne portent RIEN est dérivé de `terrains.json › built` (primitive
   *  partagée `groundTerrains`, celle de `map:check`) : le test PARCOURT la donnée, il ne récite aucun
   *  id. La liste récitée d'avant (`herbe`/`terre`/`vide`) laissait la même case passer en silence sur
   *  `sable`, `boue`, `neige`, `eau`, `lave`… */
  it('support de plancher — CHAQUE sol non bâti sous la case lève, CHAQUE surface bâtie porte (#1716)', () => {
    const sur = (dessous: string) => specWith([goodMass], {
      relief: [{ rect: [0, 0, 11, 11] as [number, number, number, number], height: 4, z: 1 }],
      terrainRects: [
        { rect: [8, 8, 1, 1] as [number, number, number, number], terrain: dessous as Terrain, z: 0 },
        { rect: [8, 8, 1, 1] as [number, number, number, number], terrain: 'plancher' as Terrain, z: 1 },
      ],
    });
    const leve = (id: string) => {
      try { buildScene(sur(id), CAT); return false; } catch (e) { return /posée sur/.test(String(e)); }
    };
    expect(groundTerrains(CAT).size, 'aucun sol nu au dataset : la règle mesure un vocabulaire mort').toBeGreaterThan(0);
    expect(builtTerrains(CAT).size, 'aucune surface bâtie au dataset : le contrôle positif ne prouve rien').toBeGreaterThan(0);
    expect(new Set(tousLesTerrains(CAT).map((t) => t.id).filter(leve))).toEqual(groundTerrains(CAT));
  });
});

describe('buildScene — dérivation par défaut des masses de bâtiment (#829)', () => {
  const salleZoneMap = [
    '............',
    '.SSSS.......',
    '.SSSS.......',
    '.SSSS.......',
    '.SSSS.......',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
    '............',
  ].join('\n');
  const baseSpec = (patch: Partial<Parameters<typeof buildScene>[0]> = {}) => ({
    id: 't', label: 'T', size: [12, 12] as [number, number], terrain: 'herbe',
    levels: { z0: Array.from({ length: 12 }, () => '.'.repeat(12)).join('\n') },
    zoneMap: { z0: salleZoneMap },
    zoneLegend: { S: { id: 'salle', label: 'Salle', presentation: 'interior' as const } },
    walls: perimeterEdges([{ x: 1, y: 1, w: 4, h: 4 }]),
    ...patch,
  });

  it('AUCUNE masse déclarée → la toiture couvre tout le bâti sans qu\'un auteur ait rien authoré', () => {
    const scene = buildScene(baseSpec({ architecture: [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }] }), CAT);
    const corps = scene.architecture!.find((b) => b.id === 'corps')!;
    expect(corps.masses.length).toBeGreaterThan(0);
    const covered = new Set<string>();
    for (const mass of corps.masses)
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) covered.add(`${x},${y}`);
    for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) expect(covered.has(`${x},${y}`)).toBe(true);
  });

  it('une surcharge explicite PRIME sur la dérivation (cour non coiffée par `roofExclusions`)', () => {
    const scene = buildScene(baseSpec({
      architecture: [{
        id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [],
        roofExclusions: [{ z: 0, rect: { x: 2, y: 2, w: 2, h: 2 } }],
      }],
    }), CAT);
    const corps = scene.architecture!.find((b) => b.id === 'corps')!;
    const covered = new Set<string>();
    for (const mass of corps.masses)
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) covered.add(`${x},${y}`);
    // la cour exclue (2,2)-(3,3) ne reçoit AUCUN toit dérivé…
    for (let y = 2; y <= 3; y++) for (let x = 2; x <= 3; x++) expect(covered.has(`${x},${y}`)).toBe(false);
    // …le reste de la salle reste couvert.
    expect(covered.has('1,1')).toBe(true);
    expect(covered.has('4,4')).toBe(true);
  });

  it('déplacer un mur (agrandir la pièce) fait suivre la toiture — aucune masse à re-déclarer', () => {
    const biggerZoneMap = [
      '............',
      '.SSSSS......',
      '.SSSSS......',
      '.SSSSS......',
      '.SSSSS......',
      '.SSSSS......',
      '............',
      '............',
      '............',
      '............',
      '............',
      '............',
    ].join('\n');
    const scene = buildScene(baseSpec({
      zoneMap: { z0: biggerZoneMap },
      walls: perimeterEdges([{ x: 1, y: 1, w: 5, h: 5 }]), // le mur agrandi lui aussi (#881, walls = source de la pièce)
      architecture: [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }],
    }), CAT);
    const corps = scene.architecture!.find((b) => b.id === 'corps')!;
    const covered = new Set<string>();
    for (const mass of corps.masses)
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) covered.add(`${x},${y}`);
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) expect(covered.has(`${x},${y}`)).toBe(true);
  });

  it('deux corps NON BORNÉS sur la MÊME scène → REFUS nommé, quel que soit l’ORDRE du tableau', () => {
    const deux = [
      { id: 'diligence', style: { id: 'maison' }, storeys: [], facades: [], masses: [] },
      { id: 'architecture-0', style: { id: 'maison' }, storeys: [], facades: [], masses: [] },
    ];
    for (const architecture of [deux, [...deux].reverse()]) {
      let message = '';
      expect(() => { try { buildScene(baseSpec({ architecture }), CAT); } catch (e) { message = (e as Error).message; throw e; } })
        .toThrow(/NON BORNÉS en concurrence/);
      expect(message).toContain('« diligence »');
      expect(message).toContain('« architecture-0 »');
      expect(message).toContain('storeys[].parts[].foot');
    }
  });

  it('un corps non borné qui ne déclare RIEN et ne dérive RIEN est de la donnée MORTE → REFUS avec message de purge', () => {
    // Le corps « salle » est BORNÉ à toute l'emprise bâtie : il ne reste aucune case au corps vide.
    const architecture = [
      { id: 'salle', style: { id: 'maison' }, storeys: [{ id: 'z0', z: 0, parts: [{ id: 'p', foot: { x: 1, y: 1, w: 4, h: 4 } }], roomZoneIds: [] }], facades: [], masses: [] },
      { id: 'architecture-0', style: { id: 'maison' }, storeys: [{ id: 'z0', z: 0, parts: [], roomZoneIds: [] }], facades: [], masses: [] },
    ];
    expect(() => buildScene(baseSpec({ architecture }), CAT)).toThrow(/« architecture-0 ».*donnée MORTE/s);
  });

  it('un SEUL résiduel reste toléré et dérive tout le plancher que les corps bornés n’ont pas pris', () => {
    const scene = buildScene(baseSpec({
      architecture: [
        { id: 'aile', style: { id: 'maison' }, storeys: [{ id: 'z0', z: 0, parts: [{ id: 'p', foot: { x: 1, y: 1, w: 4, h: 2 } }], roomZoneIds: [] }], facades: [], masses: [] },
        { id: 'residuel', style: { id: 'maison' }, storeys: [], facades: [], masses: [] },
      ],
    }), CAT);
    const covered = new Map<string, string>();
    for (const body of scene.architecture!)
      for (const mass of body.masses)
        for (const rect of mass.footprint)
          for (let y = rect.y; y < rect.y + rect.h; y++)
            for (let x = rect.x; x < rect.x + rect.w; x++) covered.set(`${x},${y}`, body.id);
    for (let y = 1; y <= 2; y++) for (let x = 1; x <= 4; x++) expect(covered.get(`${x},${y}`)).toBe('aile');
    for (let y = 3; y <= 4; y++) for (let x = 1; x <= 4; x++) expect(covered.get(`${x},${y}`)).toBe('residuel');
  });
});

/**
 * TRÉMIE de volée (#1181) — bout en bout : la volée ouvre le plancher de l'étage, la dérivation fait
 * ADOPTER la colonne ouverte par la nappe voisine, et la garde de complétude l'accepte (une masse a le
 * droit de coiffer une case sans plancher à son sommet dès lors que la colonne est bâtie dans sa plage).
 */
describe('buildScene — la nappe passe AU-DESSUS de la trémie d’une volée (#1181)', () => {
  const VOLEE = ['3,3', '3,4', '3,5', '3,6'];
  const spec = {
    id: 't', label: 'T', size: [8, 8] as [number, number], terrain: 'herbe' as const,
    levels: {
      z0: ['........', '.PPPPPP.', '.PPPPPP.', '.PPEPPP.', '.PPEPPP.', '.PPEPPP.', '.PPEPPP.', '........'].join('\n'),
      z1: ['........', '.QQQQQQ.', '.QQQQQQ.', '........', '........', '........', '........', '........'].join('\n'),
    },
    legend: { P: 'plancher' as const, Q: 'plancher' as const },
    elevate: { Q: 4 }, // le plancher d'étage à sa cote (METRES_PER_LEVEL) — la volée y monte
    cells: { E: { terrain: 'pierre' as const, stair: { to: 'z1' } } },
    walls: perimeterEdges([{ x: 1, y: 1, w: 6, h: 6 }]),
    architecture: [{ id: 'corps', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }],
  };

  it('la volée ouvre bien une trémie dans le plancher de l’étage', () => {
    const scene = buildScene(spec, CAT);
    for (const key of VOLEE) {
      const [x, y] = key.split(',').map(Number);
      expect(tileAt(scene, x, y, 1, CAT)).toBe('vide');
      expect(tileAt(scene, x, y, 0, CAT)).not.toBe('vide');
    }
  });

  it('la trémie est COUVERTE par la masse de l’étage — et la garde de complétude l’accepte', () => {
    const scene = buildScene(spec, CAT); // ne lève pas : la colonne est bâtie sous la nappe qui la coiffe
    const cellsOfMass = (mass: BuildingMass) => {
      const out = new Set<string>();
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) out.add(`${x},${y}`);
      return out;
    };
    const masses = scene.architecture!.flatMap((body) => body.masses);
    const porteuse = (key: string) => masses.find((mass) => cellsOfMass(mass).has(key));
    for (const key of VOLEE) {
      expect(porteuse(key), key).toBeDefined();
      expect(porteuse(key)!.z, key).toBe(1);
    }
    expect(porteuse('3,3')!.id).toBe(porteuse('3,2')!.id); // MÊME nappe que le plancher d'étage voisin
  });
});

/**
 * RÈGLE 1, géométrie PARTAGÉE avec l'adoption (#1181) — une masse ne coiffe une case sans plancher à
 * son sommet que là où la dérivation sait ADOPTER la colonne : trou ENCLOS de la nappe, ou case de
 * volée qui débouche à cet étage (`adoptableOpeningsAt`). Une simple colonne « bâtie plus bas dans la
 * plage » ne suffit pas : une encoche de BORD passait alors dès `levels ≥ 2`, en déclarant bâtie une
 * case que rien ne coiffe.
 */
describe('buildScene — règle 1 : seule une OUVERTURE adoptable dispense du plancher au sommet (#1181)', () => {
  /** Corps 1..6 × 1..4, étage complet SAUF la case `trou` (`ligne` = la rangée trouée du z1). */
  const specTrou = (z1: string[], levels: number) => ({
    id: 't', label: 'T', size: [8, 8] as [number, number], terrain: 'herbe' as const,
    levels: {
      z0: ['........', '.PPPPPP.', '.PPPPPP.', '.PPPPPP.', '.PPPPPP.', '........', '........', '........'].join('\n'),
      z1: z1.join('\n'),
    },
    legend: { P: 'plancher' as const, Q: 'plancher' as const },
    elevate: { Q: 4 },
    walls: perimeterEdges([{ x: 1, y: 1, w: 6, h: 4 }]),
    architecture: [{
      id: 'corps', style: { id: 'maison' }, storeys: [], facades: [],
      masses: [{
        id: 'toit', z: 1, footprint: [{ x: 1, y: 1, w: 6, h: 4 }], niveaux: levels,
        profilDuToit: 'gable' as const, ridge: 'x' as const, pitchDeg: 42, material: { id: 'tuile' },
      }],
    }],
  });
  /** Encoche au BORD de l'étage (6,4) : jamais enclose (elle communique avec le dehors), aucune
   *  marche n'y monte — un trou d'authoring, à REFUSER quel que soit le nombre de niveaux. */
  const ENCOCHE_DE_BORD = ['........', '.QQQQQQ.', '.QQQQQQ.', '.QQQQQQ.', '.QQQQQ..', '........', '........', '........'];
  /** Trou ENCLOS (5,3), entouré de plancher d'étage sur ses quatre côtés : la nappe le coiffe. */
  const TROU_ENCLOS = ['........', '.QQQQQQ.', '.QQQQQQ.', '.QQQQ.Q.', '.QQQQQQ.', '........', '........', '........'];

  it('une encoche de BORD est refusée à 1 comme à 2 niveaux — la plage ne la rend pas bâtie', () => {
    for (const levels of [1, 2])
      expect(() => buildScene(specTrou(ENCOCHE_DE_BORD, levels) as never, CAT), `levels=${levels}`)
        .toThrow(/case \(6,4\) hors du plancher réel de l'étage 1/);
  });

  it('un trou ENCLOS de la nappe passe, dès que la masse descend jusqu’au plancher qui le porte', () => {
    expect(() => buildScene(specTrou(TROU_ENCLOS, 2) as never, CAT)).not.toThrow();
    expect(() => buildScene(specTrou(TROU_ENCLOS, 1) as never, CAT)).toThrow(/case \(5,3\) hors du plancher réel de l'étage 1/);
  });
});

describe('buildScene — la couverture des masses se juge sur l\'EMPRISE du corps (#1158)', () => {
  type Foot = { x: number; y: number; w: number; h: number };
  const A: Foot = { x: 1, y: 1, w: 4, h: 4 };
  const B: Foot = { x: 7, y: 1, w: 3, h: 3 };

  const body = (id: string, foot: Foot, footprint: Foot[] = [foot]) => ({
    id, style: { id: 'maison' },
    storeys: [{ id: `${id}-z0`, z: 0, parts: [{ id: `${id}-volume`, foot }], roomZoneIds: [`piece-${id}`] }],
    facades: [],
    masses: footprint.map((rect, i) => ({
      id: `toit-${id}-${i}`, z: 0, footprint: [{ ...rect }], niveaux: 1,
      profilDuToit: 'gable' as const, ridge: 'x' as const, pitchDeg: 42, material: { id: 'tuile' },
    })),
  });

  const specOf = (bodies: ReturnType<typeof body>[], foots: Foot[]) => ({
    id: 't', label: 'T', size: [12, 12] as [number, number], terrain: 'herbe',
    levels: { z0: Array.from({ length: 12 }, () => '.'.repeat(12)).join('\n') },
    architecture: bodies,
    walls: perimeterEdges(foots),
    terrainRects: foots.map((f) => ({ rect: [f.x, f.y, f.w, f.h] as [number, number, number, number], terrain: 'plancher' as const })),
    zoneMap: {
      z0: Array.from({ length: 12 }, (_, y) => Array.from({ length: 12 }, (_, x) => {
        if (x >= A.x && x < A.x + A.w && y >= A.y && y < A.y + A.h) return 'S';
        if (x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h) return 'T';
        return '.';
      }).join('')).join('\n'),
    },
    zoneLegend: {
      S: { id: 'piece-corps-a', label: 'Salle A', presentation: 'interior' as const },
      T: { id: 'piece-corps-b', label: 'Salle B', presentation: 'interior' as const },
    },
  });

  it('deux corps DISJOINTS, chacun couvrant sa propre emprise → compile', () => {
    expect(() => buildScene(specOf([body('corps-a', A), body('corps-b', B)], [A, B]), CAT)).not.toThrow();
  });

  it('une case de SA PROPRE emprise laissée nue par la masse authorée est DÉRIVÉE — par CE corps, jamais par le voisin', () => {
    const trou: Foot = { x: B.x, y: B.y, w: B.w, h: B.h - 1 }; // la rangée y=3 de « corps-b » reste nue
    const scene = buildScene(specOf([body('corps-a', A), body('corps-b', B, [trou])], [A, B]), CAT);
    const b = scene.architecture!.find((bd) => bd.id === 'corps-b')!;
    const comble = b.masses.find((m) => m.derived);
    expect(comble?.footprint).toEqual([{ x: B.x, y: B.y + B.h - 1, w: B.w, h: 1 }]);
    const a = scene.architecture!.find((bd) => bd.id === 'corps-a')!;
    expect(a.masses.every((m) => m.footprint.every((r) => r.x >= A.x && r.x + r.w <= A.x + A.w
      && r.y >= A.y && r.y + r.h <= A.y + A.h))).toBe(true);
  });

  it('non-régression mono-corps : la masse couvrant toute l\'emprise compile, et la couvre bien', () => {
    const scene = buildScene(specOf([body('corps-a', A)], [A]), CAT);
    const corps = scene.architecture!.find((b) => b.id === 'corps-a')!;
    const covered = new Set<string>();
    for (const mass of corps.masses)
      for (const rect of mass.footprint)
        for (let y = rect.y; y < rect.y + rect.h; y++)
          for (let x = rect.x; x < rect.x + rect.w; x++) covered.add(`${x},${y}`);
    for (let y = A.y; y < A.y + A.h; y++)
      for (let x = A.x; x < A.x + A.w; x++) expect(covered.has(`${x},${y}`)).toBe(true);
  });

  it('deux corps à volumes DÉCLARÉS : aucun ne dérive sur le plancher de l\'autre, quel que soit leur rang dans le tableau', () => {
    // « corps-a » (1er du tableau) n'a POSÉ de masse que sur SON emprise ; « corps-b » n'en déclare
    // aucune. Sans borne d'emprise, la dérivation de « corps-a » balayait la scène entière et coiffait
    // l'emprise de « corps-b » — matériau et pente du MAUVAIS corps, et « corps-b » restait nu.
    // Portée : les corps à `storeys` déclarés. Un corps SANS volume (`storeys: []`) reste non borné,
    // donc sensible à l'ordre — cas suivant, et #1172.
    const scene = buildScene(specOf([body('corps-a', A), { ...body('corps-b', B), masses: [] }], [A, B]), CAT);
    const [a, b] = scene.architecture!;
    const cellsOf = (bd: typeof a): Set<string> => {
      const out = new Set<string>();
      for (const mass of bd.masses)
        for (const rect of mass.footprint)
          for (let y = rect.y; y < rect.y + rect.h; y++)
            for (let x = rect.x; x < rect.x + rect.w; x++) out.add(`${x},${y}`);
      return out;
    };
    for (const key of cellsOf(a)) {
      const [x, y] = key.split(',').map(Number);
      expect(x >= A.x && x < A.x + A.w && y >= A.y && y < A.y + A.h).toBe(true);
    }
    // …et « corps-b », borné à SA propre emprise, dérive enfin SON toit.
    expect(b.masses.some((m) => m.derived)).toBe(true);
    for (let y = B.y; y < B.y + B.h; y++)
      for (let x = B.x; x < B.x + B.w; x++) expect(cellsOf(b).has(`${x},${y}`)).toBe(true);
  });

  it('un corps d\'emprise BÂTIE qui finit sans AUCUNE masse (plancher pris par la surcharge d\'un autre) → lève en nommant CE corps', () => {
    // « corps-a » authore une masse sur l'emprise de « corps-b » : ces cases sont revendiquées, la
    // dérivation de « corps-b » ne peut plus rien poser — son plancher resterait nu en silence.
    const spec = specOf([
      { ...body('corps-a', A), masses: [...body('corps-a', A).masses, ...body('corps-b', B).masses] },
      { ...body('corps-b', B), masses: [] },
    ], [A, B]);
    expect(() => buildScene(spec, CAT))
      .toThrow(/corps « corps-b » : case de plancher \(\d+,\d+\) à l'étage 0 n'appartient à AUCUNE masse/);
  });

  it('corps SANS storeys (emprise vide — bâtiment en cours de saisie à l\'éditeur) : dérivation non bornée, tolérée telle quelle', () => {
    const scene = buildScene({
      id: 't', label: 'T', size: [12, 12] as [number, number], terrain: 'herbe',
      levels: { z0: Array.from({ length: 12 }, () => '.'.repeat(12)).join('\n') },
      walls: perimeterEdges([A]),
      architecture: [{ id: 'corps-sans-volume', style: { id: 'maison' }, storeys: [], facades: [], masses: [] }],
    }, CAT);
    expect(scene.architecture![0].masses.length).toBeGreaterThan(0);
  });
});

describe('buildScene — couverture PAR ÉTAGE et COMPLÉTUDE de scène (#1158)', () => {
  const N = 12;
  const grid = (at: (x: number, y: number) => string) =>
    Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => at(x, y)).join('')).join('\n');
  const salle = { x: 1, y: 1, w: 4, h: 4 };
  const dedans = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const toit = (id: string, z: number, foot: { x: number; y: number; w: number; h: number }) => ({
    id, z, footprint: [foot], niveaux: 1, profilDuToit: 'gable' as const, ridge: 'x' as const, pitchDeg: 42, material: { id: 'tuile' },
  });
  const socle = {
    id: 't', label: 'T', size: [N, N] as [number, number], terrain: 'herbe',
    terrainRects: [{ rect: [salle.x, salle.y, salle.w, salle.h] as [number, number, number, number], terrain: 'plancher' as const }],
    walls: perimeterEdges([salle]),
    zoneMap: { z0: grid((x, y) => (dedans(salle, x, y) ? 'S' : '.')) },
    zoneLegend: { S: { id: 'piece-rez', label: 'Salle', presentation: 'interior' as const } },
  };
  const toitees = (scene: ReturnType<typeof buildScene>): Set<string> => {
    const out = new Set<string>();
    for (const body of scene.architecture ?? [])
      for (const mass of body.masses)
        for (const r of mass.footprint)
          for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.add(`${x},${y}`);
    return out;
  };

  // Un bâtiment décrit en DEUX corps SUPERPOSÉS : le rez (4×4 à z0) et l'étage en retrait (2×2 à z1),
  // chacun avec SON storey et SA masse. Jugée sur l'emprise tous-étages confondus, la couverture
  // exigeait du corps du rez qu'il coiffe l'étage du voisin — et du corps de l'étage qu'il coiffe le rez.
  const etage = { x: 2, y: 2, w: 2, h: 2 };
  const deuxCorps = {
    ...socle,
    levels: {
      z0: grid(() => '.'),
      z1: grid((x, y) => (dedans(etage, x, y) ? 'P' : '.')), // base d'étage = 'vide' hors 'P'
    },
    legend: { P: 'plancher' as const },
    elevate: { P: 3 },
    architecture: [
      {
        id: 'corps-rez', style: { id: 'maison' },
        storeys: [{ id: 'rez-z0', z: 0, parts: [{ id: 'rez-v', foot: salle }], roomZoneIds: ['piece-rez'] }],
        facades: [], masses: [toit('toit-rez', 0, salle)],
      },
      {
        id: 'corps-etage', style: { id: 'maison' },
        storeys: [{ id: 'et-z1', z: 1, parts: [{ id: 'et-v', foot: etage }], roomZoneIds: [] }],
        facades: [], masses: [toit('toit-etage', 1, etage)],
      },
    ],
  };

  it('bâtiment en DEUX corps (rez à z0, étage en retrait à z1) : compile, chaque corps gardant SES masses', () => {
    const scene = buildScene(deuxCorps, CAT);
    const rez = scene.architecture!.find((b) => b.id === 'corps-rez')!;
    const et = scene.architecture!.find((b) => b.id === 'corps-etage')!;
    expect(rez.masses.map((m) => ({ id: m.id, z: m.z }))).toEqual([{ id: 'toit-rez', z: 0 }]);
    expect(et.masses.map((m) => ({ id: m.id, z: m.z }))).toEqual([{ id: 'toit-etage', z: 1 }]);
  });

  const avecFoot = (foot: { x: number; y: number; w: number; h: number } | null) => ({
    ...socle,
    levels: { z0: grid(() => '.') },
    architecture: [{
      id: 'corps', style: { id: 'maison' },
      storeys: foot ? [{ id: 'z0', z: 0, parts: [{ id: 'v', foot }], roomZoneIds: ['piece-rez'] }] : [],
      facades: [], masses: [],
    }],
  });

  it('un `foot` plus PETIT que l\'intérieur clos par les murs LÈVE — la différence ne restait couverte par rien', () => {
    expect(() => buildScene(avecFoot({ x: 1, y: 1, w: 2, h: 2 }), CAT))
      .toThrow(/case de plancher \(\d+,\d+\) à l'étage 0 n'est couverte par AUCUN corps/);
  });

  it('contrôle — corps SANS volume déclaré (dérivation non bornée) : compile et coiffe TOUT l\'intérieur', () => {
    const scene = buildScene(avecFoot(null), CAT);
    expect(toitees(scene).size).toBe(salle.w * salle.h);
  });
});

describe('vitrine des bâtiments — chaque corps porte SON toit (#1158)', () => {
  it('la vitrine intacte compile, et chaque corps garde sa seule masse authorée', () => {
    const scene = buildVitrineScene(CAT);
    for (const body of scene.architecture!) {
      expect(body.masses).toHaveLength(1);
      expect(body.masses[0].id).toBe(`toit-${body.id}`);
    }
  });

  it('un corps privé de sa masse la DÉRIVE sur SA propre emprise — aucun voisin ne la lui prend', () => {
    const spec = {
      ...vitrineSpec,
      architecture: vitrineSpec.architecture!.map((body) => (body.id === 'vit-maison' ? { ...body, masses: [] } : body)),
    };
    const scene = buildScene(spec, CAT);
    const maison = scene.architecture!.find((b) => b.id === 'vit-maison')!;
    const taverne = scene.architecture!.find((b) => b.id === 'vit-taverne')!;
    // La maison couvre son emprise (21,4)-(27,10) par une masse DÉRIVÉE…
    expect(maison.masses).toHaveLength(1);
    expect(maison.masses[0].derived).toBe(true);
    expect(maison.masses[0].footprint).toEqual([{ x: 21, y: 4, w: 7, h: 7 }]);
    // …et la taverne garde SA seule masse authorée, sur SON emprise.
    expect(taverne.masses).toHaveLength(1);
    expect(taverne.masses[0].derived).toBeUndefined();
    expect(taverne.masses[0].footprint).toEqual([{ x: 3, y: 3, w: 15, h: 10 }]);
  });
});
