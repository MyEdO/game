import { describe, expect, it } from 'vitest';
import { isWalkable, setStructureDown, type Scene, type WallSeg } from './scene';
import { setDoorOpen, setDoorRevealed } from './gestesDePorte';
import { portalsForParty, portalsFromRooms, roomPortals, type RoomPortal } from './roomPortals';
import { pathTo, walkNeighbors, tileKey, type Pt } from './path';
import { effectiveArchitecture } from '../sceneEdit/toitures';
import { massFootprintCells } from './buildings';
import { isRoomZone, occupiedRoomIds, roomsByTile } from './rooms';
import { PIECES_DU_RELAIS, relaisAEtage } from '../../scenes/fixtures/plans.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { cheminsDuGroupe, exploreMovePlan } from './exploreNav';
import { aretesUtilisables } from '../aretes';
import { planFranchissement } from '../fallMove';
import { decorBoiteDeTest, LIVRE_DE_SCENE, structureDeTest } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'structures.json': [
    structureDeTest('mur-en-pierre', 'mur'),
    structureDeTest('mur-a-ossature-en-bois', 'mur'),
    structureDeTest('porte-de-ville', 'porte'),
    structureDeTest('solide-porte-en-bois', 'porte'),
    structureDeTest('porte', 'porte'),
  ],
  'props.json': [decorBoiteDeTest('brasero')],
});

function sceneWithRooms(
  walls: WallSeg[] = [],
  labels: readonly [string, string] = ['Salle orientale', 'Salle occidentale'],
): Scene {
  const scene = emptyScene('scene-test', 5, 4, CAT);
  scene.effectZones = [
    {
      id: 'room-a',
      label: labels[0],
      presentation: 'interior',
      area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 },
    },
    {
      id: 'room-b',
      label: labels[1],
      presentation: 'interior',
      area: { kind: 'rect', x: 2, y: 1, w: 1, h: 1 },
    },
  ];
  scene.walls = walls;
  return scene;
}

function sceneWithExteriorDoors(closed = false): Scene {
  const scene = emptyScene('scene-test', 8, 3, CAT);
  scene.layers[0].tiles.fill('vide');
  for (const [x, y] of [[0, 1], [1, 1], [5, 1], [6, 1]] as const) {
    scene.layers[0].tiles[x + y * 8] = 'herbe';
  }
  scene.effectZones = [
    {
      id: 'room-a',
      label: 'Salle A',
      presentation: 'interior',
      area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 },
    },
    {
      id: 'room-b',
      label: 'Salle B',
      presentation: 'interior',
      area: { kind: 'rect', x: 5, y: 1, w: 1, h: 1 },
    },
  ];
  scene.walls = [
    { x: 0, y: 1, side: 'E', door: true, closed },
    { x: 5, y: 1, side: 'E', door: true, closed },
  ];
  return scene;
}

it('le portail et le trajet mis en cache changent avec la solidité privée du même décor', () => {
  const sc = sceneWithExteriorDoors();
  const dehors = { x: 0, y: 1 };
  const dedans = { x: 1, y: 1 };
  const caisse = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'caisse-devant-la-porte', undefined, CAT));
  sc.entities.push({ id: 'obstacle', kind: 'prop', decor: { id: caisse.id }, pos: dehors });
  const livre = livreDe(CAT);
  const passage = catalogueDeTest({ ...livre, 'props.json': [{ ...caisse, solid: false }] });
  const obstacle = catalogueDeTest({ ...livre, 'props.json': [{ ...caisse, solid: true }] });

  const depuisLaSalle = (cat: typeof passage) => portalsForParty(sc, dedans, cat).map((portail) => portail.to);
  const tracer = (cat: typeof passage) => cheminsDuGroupe(sc, dedans, [], cat).vers(dehors);
  const afficher = (catalogue: typeof passage) => aretesUtilisables({
    scene: sc, visible: new Set(['0,1,0', '1,1,0']), controleur: dedans, activeZ: 0, catalogue,
  }, ['porte']);
  expect(depuisLaSalle(passage)).toContainEqual(dehors);
  expect(afficher(passage)).toHaveLength(1);
  expect(tracer(passage)).toEqual([dedans, dehors]);
  expect(exploreMovePlan(sc, dehors, cheminsDuGroupe(sc, dedans, [], passage), () => true, passage)).toMatchObject({ dest: dehors, portalId: expect.any(String) });
  expect(depuisLaSalle(obstacle)).not.toContainEqual(dehors);
  expect(afficher(obstacle)).toEqual([]);
  expect(tracer(obstacle)).toBeNull();
  expect(depuisLaSalle(passage)).toContainEqual(dehors);
  expect(tracer(passage)).toEqual([dedans, dehors]);
});

describe('roomPortals — graphe dérivé des pièces', () => {
  it('produit les deux orientations d’un passage entre deux pièces', () => {
    const portals = roomPortals(sceneWithRooms(), CAT).filter((portal) => !portal.exterior);

    expect(portals).toEqual([
      {
        id: '0:1,1:E:room-a:room-b',
        z: 0,
        edge: { x: 1, y: 1, side: 'E' },
        fromZoneId: 'room-a',
        toZoneId: 'room-b',
        kind: 'passage',
        exterior: false,
        from: { x: 1, y: 1 },
        to: { x: 2, y: 1 },
      },
      {
        id: '0:1,1:E:room-b:room-a',
        z: 0,
        edge: { x: 1, y: 1, side: 'E' },
        fromZoneId: 'room-b',
        toZoneId: 'room-a',
        kind: 'passage',
        exterior: false,
        from: { x: 2, y: 1 },
        to: { x: 1, y: 1 },
      },
    ]);
  });

  it('dérive les ids des coordonnées et ids de zones, jamais des labels', () => {
    const first = roomPortals(sceneWithRooms([], ['Cuisine', 'Couloir']), CAT).map((portal) => portal.id);
    const renamed = roomPortals(sceneWithRooms([], ['Autre A', 'Autre B']), CAT).map((portal) => portal.id);

    expect(renamed).toEqual(first);
  });

  it.each([
    [{ x: 1, y: 1, side: 'E', door: true, closed: false } satisfies WallSeg, 'door-open'],
    [{ x: 1, y: 1, side: 'E', door: true, closed: true } satisfies WallSeg, 'door-closed'],
  ] as const)('reflète l’état mécanique d’une porte %s', (wall, kind) => {
    const portals = roomPortals(sceneWithRooms([wall]), CAT).filter((portal) => !portal.exterior);

    expect(portals.map((portal) => portal.kind)).toEqual([kind, kind]);
  });

  it('omet un mur plein fermé entre deux pièces', () => {
    const portals = roomPortals(sceneWithRooms([{ x: 1, y: 1, side: 'E' }]), CAT);

    expect(portals.some((portal) => !portal.exterior)).toBe(false);
  });

  it('l’accès d’une arête à plusieurs segments est celui du PREMIER segment du document', () => {
    const kinds = (walls: WallSeg[]) => roomPortals(sceneWithRooms(walls), CAT).filter((portal) => !portal.exterior).map((portal) => portal.kind);
    const porte: WallSeg = { x: 1, y: 1, side: 'E', door: true, closed: true };
    const mur: WallSeg = { x: 1, y: 1, side: 'E' };
    expect(kinds([porte, mur])).toEqual(['door-closed', 'door-closed']);
    expect(kinds([mur, porte])).toEqual([]);
  });

  it('omet un faux passage entre deux surfaces séparées par une falaise', () => {
    const scene = sceneWithRooms();
    scene.layers[0].height = new Array(20).fill(0);
    scene.layers[0].height![2 + 1 * 5] = 10;

    expect(roomPortals(scene, CAT).some((portal) => !portal.exterior)).toBe(false);
  });

  it('omet une structure intacte et expose son passage une fois abattue', () => {
    const intact = sceneWithRooms([{ x: 1, y: 1, side: 'E', structure: 'mur-en-pierre' }]);
    const breached = setStructureDown(intact, 1, 1, 'E', 0, true);

    expect(roomPortals(intact, CAT).some((portal) => !portal.exterior)).toBe(false);
    expect(roomPortals(breached, CAT).filter((portal) => !portal.exterior).map((portal) => portal.kind)).toEqual([
      'passage',
      'passage',
    ]);

    const gate = sceneWithRooms([{
      x: 1,
      y: 1,
      side: 'E',
      door: true,
      closed: true,
      structure: 'porte-de-ville',
    }]);
    const breachedGate = setStructureDown(gate, 1, 1, 'E', 0, true);
    expect(roomPortals(breachedGate, CAT).filter((portal) => !portal.exterior).map((portal) => portal.kind)).toEqual([
      'passage',
      'passage',
    ]);
  });

  /**
   * Le MATÉRIAU d'une porte n'efface pas sa nature de PORTE. `wallIsOpen` (prédicat canonique,
   * `scene.ts`) traite les deux modes d'ouverture comme INDÉPENDANTS — porte ouverte OU structure
   * abattue — et le BFS de déplacement (`path.ts`) en dépend déjà : une porte bâtie en bois reste
   * franchissable quand on l'ouvre. Le graphe d'accès doit dire la même chose que le déplacement,
   * sinon un seuil qu'on peut emprunter n'est signalé nulle part.
   */
  it.each([
    [false, 'door-open'],
    [true, 'door-closed'],
  ] as const)('signale une porte QUI PORTE UN MATÉRIAU (fermée=%s)', (closed, kind) => {
    const wall: WallSeg = { x: 1, y: 1, side: 'E', door: true, closed, structure: 'mur-a-ossature-en-bois' };
    const portals = roomPortals(sceneWithRooms([wall]), CAT).filter((portal) => !portal.exterior);

    expect(portals.map((portal) => portal.kind)).toEqual([kind, kind]);
  });

  it('produit une sortie extérieure seulement vers une cellule mécaniquement franchissable', () => {
    const scene = emptyScene('scene-test', 4, 4, CAT);
    scene.effectZones = [{
      id: 'room-a',
      label: 'Salle',
      presentation: 'interior',
      area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 },
    }];
    scene.walls = [{ x: 1, y: 1, side: 'N' }];

    const exits = roomPortals(scene, CAT).filter((portal) => portal.exterior);

    expect(exits.map((portal) => portal.to)).not.toContainEqual({ x: 1, y: 0 });
    expect(exits).toContainEqual(expect.objectContaining({
      fromZoneId: 'room-a',
      toZoneId: null,
      exterior: true,
      from: { x: 1, y: 1 },
      to: { x: 2, y: 1 },
    }));
  });

  it('sépare strictement les portails de deux étages superposés', () => {
    const scene = sceneWithRooms([{ x: 1, y: 1, side: 'E', door: true, closed: true }]);
    scene.layers.push({ z: 1, tiles: new Array(20).fill('plancher') });
    scene.effectZones!.push(
      {
        id: 'upper-a',
        label: 'Étage A',
        presentation: 'interior',
        z: 1,
        area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 },
      },
      {
        id: 'upper-b',
        label: 'Étage B',
        presentation: 'interior',
        z: 1,
        area: { kind: 'rect', x: 2, y: 1, w: 1, h: 1 },
      },
    );

    const interior = roomPortals(scene, CAT).filter((portal) => !portal.exterior);

    expect(interior.filter((portal) => portal.z === 0).map((portal) => portal.kind)).toEqual([
      'door-closed',
      'door-closed',
    ]);
    expect(interior.filter((portal) => portal.z === 1).map((portal) => portal.kind)).toEqual([
      'passage',
      'passage',
    ]);
  });

  it('filtre les seuils selon les ids de pièces occupées', () => {
    const portals = portalsFromRooms(sceneWithRooms(), new Set(['room-b']), CAT);

    expect(portals.every((portal) => portal.fromZoneId === 'room-b')).toBe(true);
    expect(portals.some((portal) => portal.toZoneId === 'room-a')).toBe(true);
  });

  it('réoriente vers l’intérieur le portail extérieur atteignable quand aucune pièce n’est occupée', () => {
    const portals = portalsForParty(sceneWithExteriorDoors(), { x: 0, y: 1 }, CAT);

    expect(portals).toEqual([expect.objectContaining({
      id: '0:0,1:E:exterior:room-a',
      fromZoneId: null,
      toZoneId: 'room-a',
      exterior: true,
      from: { x: 0, y: 1 },
      to: { x: 1, y: 1 },
    })]);
  });

  it('expose une porte extérieure fermée depuis sa composante sans dupliquer le seuil', () => {
    const portals = portalsForParty(sceneWithExteriorDoors(true), { x: 0, y: 1 }, CAT);

    expect(portals).toEqual([expect.objectContaining({
      id: '0:0,1:E:exterior:room-a',
      kind: 'door-closed',
      from: { x: 0, y: 1 },
      to: { x: 1, y: 1 },
    })]);
    expect(new Set(portals.map((portal) => portal.id)).size).toBe(portals.length);
  });
});

/**
 * ÉQUIVALENCE des sorties accessibles, sur le relais à étage (`relaisAEtage`) — le contrat qui autorise à ne
 * plus chercher un chemin PAR porte.
 *
 * ORACLE = la formulation par chemin : « il existe un chemin du groupe jusqu'à la case de la porte »
 * (`pathTo`). Le rendu doit être le MÊME que celui de `portalsForParty`, case de groupe par case de
 * groupe, sur un échantillon qui couvre les quatre situations que le plan présente : DEDANS (zone
 * intérieure), DEHORS, à l'ÉTAGE, et sous un bâti NON ZONÉ — ce dernier est le cas piège, car il
 * emprunte la branche « hors pièce » comme l'extérieur alors que le groupe est sous un toit.
 *
 * L'environnement de traversée est FIXE dans `portalsForParty` (littéral interne : aucune case
 * bloquée, empreinte 1×1, aucun saut, aucune nage/escalade) et AUCUN de ses appelants ne peut le
 * changer — c'est ce qui rend les deux formulations interchangeables. Si cette précondition tombe un
 * jour, ce test tombe avec elle.
 */
describe('portalsForParty — mêmes sorties que la recherche de chemin, sur le relais à étage', () => {
  const scene = relaisAEtage(CAT);

  /** Signature COMPLÈTE d'un accès, hors `id` — lequel est dérivé de champs tous présents ici
   *  (arête, étage, zone de rattachement) : deux accès de même signature portent le même `id`. */
  const sig = (portal: RoomPortal) => JSON.stringify({
    z: portal.z,
    edge: portal.edge,
    kind: portal.kind,
    exterior: portal.exterior,
    fromZoneId: portal.fromZoneId,
    toZoneId: portal.toZoneId,
    from: portal.from,
    to: portal.to,
  });

  /** L'ancienne formulation, gardée ICI comme oracle : un chemin cherché POUR CHAQUE porte. */
  const parCheminJusquACheque = (from: Pt, occupiedZoneIds: ReadonlySet<string>): RoomPortal[] => {
    if (occupiedZoneIds.size) return portalsFromRooms(scene, occupiedZoneIds, CAT);
    return roomPortals(scene, CAT)
      .filter((portal) => portal.exterior
        && portal.toZoneId === null
        && pathTo(scene, from, portal.to, { blocked: new Set() }, CAT) !== null)
      .map((portal) => ({ ...portal, fromZoneId: null, toZoneId: portal.fromZoneId, from: portal.to, to: portal.from }));
  };

  const couvertes = new Set<string>();
  for (const body of effectiveArchitecture(scene, CAT))
    for (const mass of body.masses)
      for (const cell of massFootprintCells(mass.footprint)) {
        const [x, y] = cell.split(',').map(Number);
        for (let z = mass.z - mass.niveaux + 1; z <= mass.z; z++) couvertes.add(`${x},${y},${z}`);
      }

  const casesOu = (garde: (x: number, y: number, z: number) => boolean, z: number, combien: number): Pt[] => {
    const out: Pt[] = [];
    for (let y = 0; y < scene.dimensions.h && out.length < combien; y++)
      for (let x = 0; x < scene.dimensions.w && out.length < combien; x++)
        if (isWalkable(scene, x, y, z, undefined, CAT) && garde(x, y, z)) out.push(z ? { x, y, z } : { x, y });
    return out;
  };
  const zonee = (x: number, y: number, z: number) => roomsByTile(scene).has(tileKey(x, y, z));
  const couverte = (x: number, y: number, z: number) => couvertes.has(`${x},${y},${z}`);

  // Les quatre situations du plan : le bâti couvert NON zoné est la galerie de l'ÉTAGE, d'où le z de chaque ligne.
  const echantillon: [string, Pt[]][] = [
    ['dedans, au rez (zone intérieure)', casesOu((x, y, z) => zonee(x, y, z), 0, 3)],
    ['dehors (ni zone ni toit)', casesOu((x, y, z) => !zonee(x, y, z) && !couverte(x, y, z), 0, 3)],
    ['à l’étage, dans une pièce', casesOu((x, y, z) => zonee(x, y, z), 1, 3)],
    ['à l’étage, sous un bâti NON ZONÉ', casesOu((x, y, z) => couverte(x, y, z) && !zonee(x, y, z), 1, 3)],
  ];

  /** AUCUNE pièce muette : une zone intérieure que l'auteur a percée de portes doit porter au moins un accès.
   *  C'est la mesure qui distingue « l'auteur n'a pas percé » d'« on ne sait plus lire ses portes ». */
  it('aucune pièce du relais n’est privée d’accès', () => {
    const desservies = new Set(roomPortals(scene, CAT)
      .map((portal) => portal.fromZoneId)
      .filter((id): id is string => id !== null));
    const pieces = (scene.effectZones ?? [])
      .filter(isRoomZone);

    expect(pieces.map((zone) => zone.id), 'la carte doit porter ses pièces intérieures').toEqual(PIECES_DU_RELAIS.map((zone) => zone.id));
    expect(pieces.filter((zone) => !desservies.has(zone.id)).map((zone) => zone.id)).toEqual([]);
  });

  it('la carte présente bien les quatre situations (sinon l’échantillon ne prouve rien)', () => {
    for (const [situation, cases] of echantillon) {
      expect(cases.length, `aucune case échantillonnée pour « ${situation} »`).toBeGreaterThan(0);
    }
  });

  it('rend exactement les mêmes accès que la recherche de chemin, case par case', () => {
    for (const [situation, cases] of echantillon) {
      for (const pos of cases) {
        const occupees = occupiedRoomIds(scene, [pos]);
        const attendu = parCheminJusquACheque(pos, occupees).map(sig).sort();
        const obtenu = portalsForParty(scene, pos, CAT).map(sig).sort();
        expect(obtenu, `${situation} — case ${pos.x},${pos.y},${pos.z ?? 0}`).toEqual(attendu);
      }
    }
  }, 180000);
});

/**
 * Mémoïsation par IDENTITÉ de scène (`memoByRef`) : elle ne tient que parce que toute mutation rend
 * une NOUVELLE référence (`setDoorOpen`/`setStructureDown` reconstruisent `scene` ET `scene.flags`).
 * Les deux moitiés du contrat se verrouillent donc ensemble — un mémo qui ne se rafraîchit jamais
 * serait pire que pas de mémo du tout : il figerait les portes dans leur état de départ.
 */
describe('roomPortals — mémoïsé par scène, et rafraîchi dès qu’elle change', () => {
  it('la MÊME scène rend le MÊME tableau (le mémo sert : aucune réénumération)', () => {
    const scene = sceneWithRooms();

    expect(roomPortals(scene, CAT)).toBe(roomPortals(scene, CAT));
  });

  it('une scène MODIFIÉE (porte ouverte, réf neuve) rend un résultat rafraîchi', () => {
    const surLEdge = (portals: readonly RoomPortal[]) =>
      portals.find((portal) => portal.edge.x === 0 && portal.edge.y === 1 && portal.edge.side === 'E');

    const ferme = sceneWithExteriorDoors(true);
    const avant = roomPortals(ferme, CAT);
    expect(surLEdge(avant)?.kind).toBe('door-closed');

    const ouvert = setDoorOpen(ferme, 0, 1, 'E', 0, true);
    expect(ouvert, 'ouvrir une porte doit rendre une NOUVELLE scène').not.toBe(ferme);

    const apres = roomPortals(ouvert, CAT);
    expect(apres, 'la scène a changé : le mémo doit avoir été refait').not.toBe(avant);
    expect(surLEdge(apres)?.kind).toBe('door-open');
  });
});

/**
 * #1416 LOT 1 — l'accessibilité des sorties se lit sur un ÉTIQUETAGE de composantes marchables bâti
 * PAR SCÈNE (`walkComponentAt`), jamais par une exploration en largeur plein-carte à chaque pas. Deux
 * contrats le verrouillent : le résultat est le MÊME que celui de l'exploration (gardée ici comme
 * ORACLE), et son coût ne vit pas dans le pas.
 */
const relais = relaisAEtage(CAT);

/** La formulation de RÉFÉRENCE, gardée comme oracle : une exploration en largeur par appel. */
function parExplorationEnLargeur(scene: Scene, from: Pt, occupiedZoneIds: ReadonlySet<string>): RoomPortal[] {
  if (occupiedZoneIds.size) return portalsFromRooms(scene, occupiedZoneIds, CAT);
  const start = { x: from.x, y: from.y, z: from.z ?? 0 };
  const reached = new Set<string>([tileKey(start.x, start.y, start.z)]);
  const queue: Pt[] = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const next of walkNeighbors(scene, queue[i], CAT)) {
      const k = tileKey(next.x, next.y, next.z ?? 0);
      if (reached.has(k)) continue;
      reached.add(k);
      queue.push(next);
    }
  }
  return roomPortals(scene, CAT)
    .filter((portal) => portal.exterior
      && portal.toZoneId === null
      && reached.has(tileKey(portal.to.x, portal.to.y, portal.to.z ?? 0)))
    .map((portal) => ({
      ...portal,
      fromZoneId: null,
      toZoneId: portal.fromZoneId,
      from: portal.to,
      to: portal.from,
    }));
}

/** Signature d'un accès, hors `id` — lequel est réécrit par `portalsForParty` à partir de champs tous
 *  présents ici (arête, étage, zone de rattachement) : deux accès de même signature portent le même `id`. */
const signature = ({ id: _id, ...reste }: RoomPortal) => JSON.stringify(reste);

/** Un étage à 3 m : deux salles, une porte secrète entre elles et une croisée au-dessus de la cour. */
const croiseeDeLaCour = emptyScene('cour-au-pied-de-la-croisee', 8, 5, CAT);
croiseeDeLaCour.layers.push({
  z: 1,
  tiles: croiseeDeLaCour.layers[0].tiles.map((_, i) =>
    i % 8 >= 1 && i % 8 <= 4 && Math.floor(i / 8) >= 1 && Math.floor(i / 8) <= 3 ? 'plancher' : 'vide'),
  height: new Array(40).fill(3),
});
croiseeDeLaCour.effectZones = [
  { id: 'bureau', label: 'Bureau', presentation: 'interior', z: 1, area: { kind: 'rect', x: 1, y: 1, w: 2, h: 3 } },
  { id: 'cache', label: 'Cache', presentation: 'interior', z: 1, area: { kind: 'rect', x: 3, y: 1, w: 2, h: 3 } },
  { id: 'salle-basse', label: 'Salle basse', presentation: 'interior', area: { kind: 'rect', x: 1, y: 1, w: 2, h: 3 } },
];
croiseeDeLaCour.walls = [
  { x: 2, y: 1, side: 'E', z: 1 },
  { x: 2, y: 2, side: 'E', z: 1, door: true, closed: true, secret: { difficulty: 'complexe', face: 'porteuse' } },
  { x: 2, y: 3, side: 'E', z: 1 },
  { x: 4, y: 1, side: 'E', z: 1, window: true, crossable: true, allege: 1, suspendu: 2 },
];

it('la croisée mène à la cour sans devenir un portail, la porte secrète apparaît une fois révélée', () => {
  const depuis = { x: 4, y: 1, z: 1 };
  const vers = { x: 5, y: 1, z: 0 };
  expect(planFranchissement(croiseeDeLaCour, depuis, vers, CAT))
    .toEqual({ kind: 'fall', metres: 3, to: vers, suspendu: 2, allege: 1 });
  const portails = (s: Scene) => roomPortals(s, CAT).filter((p) => p.z === 1);
  expect(portails(croiseeDeLaCour)).toEqual([]);
  const revelee = setDoorRevealed(croiseeDeLaCour, 2, 2, 'E', 1, true);
  expect(portails(revelee).map(({ fromZoneId, toZoneId, kind }) => [fromZoneId, toZoneId, kind]))
    .toEqual([['bureau', 'cache', 'door-closed'], ['cache', 'bureau', 'door-closed']]);
});

describe('portalsForParty — mêmes sorties que l’exploration en largeur, sur des plans bâtis', () => {
  const cartes: [string, Scene][] = [
    ['relais à étage', relais],
    ['croisée vers la cour et porte secrète', croiseeDeLaCour],
  ];

  /** Échantillon de positions : cases MARCHABLES réparties sur toute la carte (toutes couches) ET
   *  cases NON marchables (le groupe peut se tenir sur une case que le pas ne peut pas fouler — la
   *  branche où le départ n'a aucune étiquette et emprunte celles de ses voisins). */
  const positions = (scene: Scene, combien: number): Pt[] => {
    const marchables: Pt[] = [];
    const bloquees: Pt[] = [];
    const { w, h } = scene.dimensions;
    for (const l of scene.layers)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const p: Pt = l.z ? { x, y, z: l.z } : { x, y };
          (isWalkable(scene, x, y, l.z, undefined, CAT) ? marchables : bloquees).push(p);
        }
    const prends = (source: Pt[], n: number) => {
      const pas = Math.max(1, Math.floor(source.length / n));
      return source.filter((_, i) => i % pas === 0).slice(0, n);
    };
    return [...prends(marchables, combien), ...prends(bloquees, Math.ceil(combien / 2))];
  };

  it.each(cartes)('%s — accès identiques, case par case', (nom, scene) => {
    const cases = positions(scene, 24);
    expect(cases.length, `${nom} : échantillon vide`).toBeGreaterThan(12);
    let horsPiece = 0;
    for (const pos of cases) {
      const occupees = occupiedRoomIds(scene, [pos]);
      if (!occupees.size) horsPiece++;
      const attendu = parExplorationEnLargeur(scene, pos, occupees).map(signature);
      const obtenu = portalsForParty(scene, pos, CAT).map(signature);
      expect(obtenu, `${nom} — case ${pos.x},${pos.y},${pos.z ?? 0}`).toEqual(attendu);
    }
    // Sans cases HORS pièce, l'échantillon ne prouverait rien : la branche mesurée serait le
    // raccourci `portalsFromRooms`, pas l'accessibilité à pied.
    expect(horsPiece, `${nom} : aucune case hors pièce échantillonnée`).toBeGreaterThan(8);
  }, 120000);

  it('des sorties sont bien RETENUES et d’autres ÉCARTÉES (sinon l’équivalence serait vide)', () => {
    const scene = relais;
    const rendus = new Set<number>();
    for (const pos of positions(scene, 24)) {
      const occupees = occupiedRoomIds(scene, [pos]);
      if (occupees.size) continue;
      rendus.add(portalsForParty(scene, pos, CAT).length);
    }
    const total = roomPortals(scene, CAT).filter((p) => p.exterior && p.toZoneId === null).length;

    expect(total, 'la carte doit porter des sorties extérieures').toBeGreaterThan(0);
    expect([...rendus].some((n) => n > 0), 'aucune sortie retenue nulle part').toBe(true);
    expect([...rendus].some((n) => n < total), 'toutes les sorties retenues partout : rien n’est écarté').toBe(true);
  });
});

/**
 * COÛT : le travail d'accessibilité appartient à la SCÈNE, pas au PAS. Mesuré par une sonde qui
 * compte les LECTURES de la scène (Proxy) — observable indépendante de l'implémentation : un pas qui
 * refouille la carte lit forcément ses couches/tuiles des milliers de fois.
 */
describe('portalsForParty — le coût vit dans la scène, plus dans le pas (#1416)', () => {
  it('après le premier calcul, 40 pas ne relisent presque plus la carte', () => {
    const brute = relais;
    let lectures = 0;
    const scene = new Proxy(brute, {
      get(cible, prop, recepteur) { lectures++; return Reflect.get(cible, prop, recepteur); },
    }) as Scene;
    const { w, h } = brute.dimensions;
    const cases: Pt[] = [];
    // Cases HORS pièce : la branche mesurée est l'accessibilité à pied, pas le raccourci des pièces.
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (isWalkable(brute, x, y, 0, undefined, CAT) && !roomsByTile(brute).has(tileKey(x, y, 0))) cases.push({ x, y });

    portalsForParty(scene, cases[0], CAT);
    const premier = lectures;
    lectures = 0;
    for (let i = 0; i < 40; i++) portalsForParty(scene, cases[(i * 17) % cases.length], CAT);
    const quaranteS = lectures;

    expect(premier, 'le premier calcul fouille bien la carte : au moins une lecture par case de chaque couche').toBeGreaterThan(w * h * brute.layers.length);
    expect(quaranteS / 40, 'un pas doit coûter O(portes), pas O(carte)').toBeLessThan(premier / 100);
  });
});
