/**
 * `MapSpec` — format DÉCLARATIF d'une carte, compilé en `Scene` par `buildScene` (headless-editor).
 *
 * PUR et Node-safe (aucun import d'hôte) : un générateur de projet (`tsx` en Node) l'exécute sans
 * tirer le rendu. `buildScene` ne fait que REJOUER les primitives pures de l'éditeur
 * (`noyau/sceneEdit`) dans un ORDRE FIXE — aucune logique ad hoc, chaque section = un appel de primitive.
 *
 * ORDRE DE COMPILATION (verrouillé par `mapSpec.test.ts`) :
 *   1. base       : `emptyScene(id,w,h)` + scalaires directs (id/nom/… comme les SceneProps de l'éditeur),
 *                   `metresPerTile`/`deplacement`/`ambientLight`/`northDeg`/`flags` via leurs primitives.
 *   2. terrain    : scan des marqueurs (`scanMarkers`) puis parse ASCII (`parseAsciiRows`) par étage,
 *                   posé via `putLayer`. Marqueurs nettoyés → base propre. Les grilles `walled` (box-drawing)
 *                   parsent tuiles + murs d'arête (`parseWalledAscii`) — les murs sont posés à l'étape 4.
 *   3. relief     : hauteurs métriques (`paintHeight`) par cellule — rect / cell / ramp (interpolation), puis
 *                   `cells` (enceinte/tunnel/départ, la bande en corps d'ouvrage) et `cells.stair` (volées : rampe interpolée entre deux
 *                   surfaces + trémie, #780 — connexité verticale DÉRIVÉE, pas d'escalier au
 *                   pathfinding).
 *   4. walls      : murs d'arête (`setEdgeWall` + `patchWall` structure) / diagonales (`toggleDiagonalWall`).
 *   5. architecture : `spec.architecture` copié tel quel (masses/façades), devant le corps d'ouvrage de `cells` —
 *                   non encore validé ; `spec.emprises` par `setSceneEmprises`.
 *   6. entities   : `spec.entities` bruts + heroStart + interprétation du `bind` aux positions scannées.
 *   7. zones      : entryPoints / restZones / effectZones / triggers / dialogues.
 *   8. encounters : `buildEncounters` (terse → entités cachées + members).
 *   8bis. masses  : `deriveArchitectureMasses` COMPLÈTE les masses déclarées (surcharges, #829) avec
 *                   celles dérivées du plancher réel — plus d'obligation de tout couvrir à la main.
 *   9. validation : masses de bâtiment (`validateBuildingMasses`, garde-fou des SURCHARGES) + support
 *                    de plancher (`validateFloorSupport`) + ids de catalogue authorés
 *                    (`assertAuthoredIds`) + schéma de scène (`validerFormeVivante(sceneSchema, …)`) —
 *                    fail-fast, une fois zones/plancher réel connus.
 */
import type {
  Scene,
  SceneEntity,
  SceneEffectZone,
  Trigger,
  Dialogue,
  EncounterMember,
  EncounterDef,
  SceneStationAnchor,
  VictoryCondition,
  WallSecret,
  ArchitectureBody,
  Emprise,
  CellSide,
  WallSeg,
} from './monde/scene';
import type { WallClimb } from './monde/escalade';
import type { WallOverlay } from './monde/habillageDesMurs';
import { canonEdge, emptyScene, porteAuteur, tileAt } from './monde/scene';
import { wallOverlayOf } from './monde/habillageDesMurs';
// PLAGE de pente : la source UNIQUE est le schéma de scène, qui en borne DÉJÀ le parse
// (`sceneRoofDefaultsSchema`/`roofDefaultsSchema`) — deux littéraux ici la feraient diverger en
// silence de la porte qui refuse une scène authorée.
import { PENTE_TOIT_DEG } from '../data/schemas/grammaire/bati';
import { LISTES_DU_TERRAIN } from '../data/schemas/grammaire/terrain';
import { sceneSchema, type Terrain } from '../data/schemas/defs-scenes/scene';
import { wallSegSchema } from '../data/schemas/grammaire/arete';
import { rapportDeFautes, validerFormeVivante } from '../data/schemas/validate';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { idsDe, idsDeLEspaceSous } from '../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
// SOLS NUS : la primitive PARTAGÉE de l'audit de plan (`terrains.json › built`, complément) — la CLI
// `map:check` (famille `etage-sans-appui`) et cette porte jugent le même appui sur le même ensemble.
import { groundTerrains } from './planDefects';
import { estAbsent, terrainAbsent } from './monde/terrain';
import { planStairFlight, applyStairFlight } from './stairFlight';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { FireArc } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { parseAsciiRows, parseWalledAscii, scanMarkers, walledRowsOf } from './monde/asciiMap';
import { buildEncounter, type AuthoredEnemy } from './monde/encounterAuthoring';
import { chebyshev } from '../engine/grid';
import { seatAssignmentDefects, type SeatAssignments } from './monde/seating';
import { massFootprintCells } from './monde/buildings';
import { structureAppearance } from './monde/volume/structures';
import {
  type Pt,
  realFloorAt,
  roofExclusionsByZ,
  deriveArchitectureMasses,
  bodyFootCellsByZ,
  bodyFootCells,
  adoptableOpeningsAt,
  appentisDeCourSansCour,
  rectCoverOf,
} from './sceneEdit/toitures';
import { setEdgeWall, patchWall, toggleDiagonalWall, paintHeight } from './sceneEdit/murs';
import { paintTiles, fillTerrainRect, addLayer, putLayer } from './sceneEdit/terrain';
import { placeEmplacement, setPosteCrew, setPosteSide } from './sceneEdit/postes';
import { pasteEntity } from './sceneEdit/copies';
import { addRestZone } from './sceneEdit/zonesDEffet';
import { setSceneScalaires } from './sceneEdit/porteurs';
import { setNorthDeg, setSceneEmprises, setSceneFlags } from './sceneEdit/racine';
import { edgeWallState } from './sceneEditLecture';
import { HORS_PROJET } from './monde/idsDEntites';

/** Hauteur (m) par défaut d'une ENCEINTE `cells` sans `height` explicite — chemin de ronde à ~4 m (un
 *  « niveau » de relief, cf. `METRES_PER_LEVEL`). */
const CELL_WALL_HEIGHT_M = 4;

/** Un segment de mur DÉCLARATIF : arête cardinale N/E/S/O (canonisée avant écriture) + door/overlay
 *  (`WallOverlay` : `structure` et/ou `appearance`), ou diagonale `\\`/`/` en travers de la case. Plus
 *  large que `scene.WallSeg` (qui n'admet que la forme CANONIQUE N/E) pour laisser l'auteur nommer
 *  n'importe quel côté d'une case. */
export interface WallSpec extends WallOverlay {
  x: number;
  y: number;
  side: CellSide | '\\' | '/';
  z?: number;
  door?: boolean;
  /** L'arête porte une CROISÉE (`WallSeg.window`, arbitrage #1712 du 2026-09-08) : la vue passe, le
   *  passage reste bloqué. */
  window?: boolean;
  /** Croisée aux VOLETS CLOS (`WallSeg.shuttered`, #1712) : la vue ne passe plus. Exige `window`. */
  shuttered?: boolean;
  /** Arête FRANCHISSABLE (`WallSeg.crossable`, #700), croisée ou Structure : on l'enjambe ou on saute par elle, par
   *  un geste explicite — le pathfinding ne la traverse jamais. Exige `window` ou `structure`. */
  crossable?: boolean;
  /** Hauteur d'ALLÈGE (m) de CETTE arête franchissable (`WallSeg.allege`, `LDB 15 l.55`). Exigée par `crossable`. */
  allege?: number;
  /** Hauteur de chute (m) de qui SE SUSPEND d'abord à la croisée (`WallSeg.suspendu`, `EDO 09 l.153`) :
   *  valeur de CETTE fenêtre, offerte au saut seulement sous sa hauteur réelle. Exige `crossable`. */
  suspendu?: number;
  /** Porte SECRÈTE (`WallSeg.secret`, `EDO 58 l.241`) : masquée en jeu tant qu'elle n'est pas révélée.
   *  Exige `door` ; la porte est posée FERMÉE (`closed`). Arête cardinale seulement. Porte sa
   *  `difficulty` (Test de Perception, `LDB 12 l.137`) et sa `face` découvrable — `porteuse` (la case
   *  `(x,y)` canonique), `voisine` (à travers `side`) ou `les-deux` (`EDO 51 l.106`). */
  secret?: WallSecret;
  /** Ce qui tient la porte fermée (`WallSeg.verrous`). Exige `door` ; la porte est posée FERMÉE. */
  verrous?: WallSeg['verrous'];
  /** ESCALADABLE (LDB 15 l.53-57, cf. `WallSeg.climb`) : l'arête sépare deux surfaces de hauteurs
   *  différentes, franchissable en grimpant plutôt qu'à pied. */
  climb?: WallClimb;
}

/** Spec de relief EN COORDONNÉES (repli bas niveau ; préférer `elevate` piloté par l'ASCII) : boîte
 *  inclusive `rect`, cellule unique `cell` (UNE case [x,y]), ou rampe interpolée `ramp`. */
export type ReliefSpec =
  | { rect: [number, number, number, number]; height: number; z?: number }
  | { cell: [number, number]; height: number; z?: number }
  | { ramp: [number, number, number, number]; from: number; to: number; z?: number };

/** Enrôle l'entité posée par un marqueur bind dans la rencontre `enc` (côté/IA/monture) — l'id étant
 *  GÉNÉRÉ à la pose (positions venant de l'ASCII), c'est le SEUL moyen de l'ajouter au roster. */
export type BindMember = { enc: string; camp?: EncounterMember['camp']; ai?: boolean; mount?: boolean };

/** Une liaison de marqueur ASCII → pose. `'heroStart'` (départ héros), `{entry}` (point d'entrée),
 *  `{emplacement}` (poste d'artillerie), ou un TEMPLATE partiel de `SceneEntity` (posé par `pasteEntity`). */
export type BindSpec =
  | 'heroStart'
  | { entry: string }
  /** `emplacement` (id d'engin) posé au marqueur : `crew` = id d'équipage servant, `side` = arc de tir naval
   *  (FireArc, absent = pivot libre), `facing` = orientation-monde de l'affût (Dir8), `z` HÉRITÉ de l'étage du
   *  marqueur (grille z1 → affût sur le chemin de ronde). `member` = enrôlement dans la rencontre. */
  | { emplacement: string; crew?: string; side?: FireArc; facing?: Dir8; member?: BindMember }
  | { entity: Partial<SceneEntity>; member?: BindMember }
  | Partial<SceneEntity>;

/** Une rencontre DÉCLARATIVE. `enemies` (terse) → entités FRAÎCHES cachées + members (`buildEncounter`) ;
 *  `members` → enrôle des entités DÉJÀ posées (via `entities`/`bind`) par leur id (PNJ visibles, alliés-IA,
 *  affûts inertes). Les deux fusionnent dans un même roster — plus besoin de `scene.encounters.push` impératif. */
export interface EncounterSpec {
  id: string;
  enemies?: AuthoredEnemy[];
  members?: EncounterMember[];
  surprise?: EncounterDef['surprise'];
  /** Cf. `EncounterDef.embuscade`. */
  embuscade?: EncounterDef['embuscade'];
  /** Cf. `EncounterDef.camps`. */
  camps?: EncounterDef['camps'];
  onVictory?: FlowDeScene;
  /** Cf. `EncounterDef.auRound`. */
  auRound?: EncounterDef['auRound'];
  /** Rencontre invisible en exploration jusqu'au combat (embuscade visuelle) — pose `combat.hiddenUntilCombat`
   *  sur les entités enrôlées via `enemies`. Défaut false (visibles, RAW). */
  hidden?: boolean;
  /** Avantage initial — Manœuvrabilité (AA 84 l.51-63), cf. `EncounterDef.maneuverability`. */
  maneuverability?: EncounterDef['maneuverability'];
  /** Avantage initial — Menace (AA 84 l.51-63), cf. `EncounterDef.threat`. */
  threat?: EncounterDef['threat'];
  /** Avantage initial — Terrain (AA 84 l.51-63), cf. `EncounterDef.terrain`. */
  terrain?: EncounterDef['terrain'];
  /** Objectif de victoire (#197), cf. `EncounterDef.victoryCondition`. Absent = `allEnemiesDead`. */
  victoryCondition?: VictoryCondition;
  /** Cf. `EncounterDef.siege`. */
  siege?: EncounterDef['siege'];
  /** Camp adverse que le lancement nomme, cf. `EncounterDef.adversaire`. */
  adversaire?: EncounterDef['adversaire'];
  /** Cf. `EncounterDef.butinDesVaincus`. */
  butinDesVaincus?: true;
  /** Cf. `EncounterDef.grappins`. */
  grappins?: EncounterDef['grappins'];
  /** Cf. `EncounterDef.deroute`. */
  deroute?: EncounterDef['deroute'];
}

/** RECETTE par LETTRE d'une CASE COMPLÈTE (sol + AU PLUS un rôle/structure dessus) — l'authoring unifié
 *  d'une enceinte : une lettre = la case entière, self-documentée — sol, structure et rôle décrits
 *  d'un seul tenant, à un seul endroit.
 *  - `wall` : ENCEINTE PLEINE. Auto-pose une ZONE REMPART sur la couche z+1 (bloc solide `height` m + chemin
 *    de ronde marchable) → le z0 devient impassable (MASSE DE MUR) ; la bande entière est un corps d'ouvrage à
 *    ciel ouvert, dont la façade du côté `facing` est couronnée (#6529). `structure` = apparence à parapet de cette
 *    façade (id `structureAppearance`). Le sol z0 = `terrain` (fondation).
 *  - `gate` : TUNNEL brèchable. Comme `wall` (chemin de ronde CONTINU au-dessus, gatehouse) MAIS le z0 reste
 *    PASSABLE et une structure-porte (`structure`, herse) est posée sur l'arête EXTÉRIEURE (`facing`) = la
 *    BOUCHE du périmètre. Intacte elle bloque le passage (`wallBetween`) ; abattue → brèche ouverte.
 *  - `hero` : départ du groupe à cette case.
 *  - `stair` : VOLÉE d'escalier (#780). Voir doc du champ ci-dessous. */
export interface CellRecipe {
  /** Sol / FONDATION de la case (défaut = base de l'étage — évite l'herbe surprise sous une enceinte). */
  terrain?: Terrain;
  wall?: { structure: string; facing?: CellSide; height?: number };
  gate?: { structure: string; facing?: CellSide };
  hero?: boolean;
  /** VOLÉE d'escalier : relie la surface de l'étage du run (couche z où la lettre est peinte) au
   *  plancher de l'étage `to`, par une rampe de hauteurs interpolées (Δ≤STEP_MAX_M). Connexité
   *  verticale DÉRIVÉE des hauteurs (surfaceLink) — aucun escalier au pathfinding. */
  stair?: { to: string };
}

export interface MapSpec {
  size: [number, number];
  id: string;
  label: string;
  desc?: string;
  ambiance?: Scene['ambiance'];
  weather?: Scene['weather'];
  visibilite?: Scene['visibilite'];
  integrite?: Scene['integrite'];
  /** Le relief et les sols tracés, tels que la Scène les porte. */
  courbesDeNiveau?: Scene['courbesDeNiveau'];
  terrasses?: Scene['terrasses'];
  montees?: Scene['montees'];
  sols?: Scene['sols'];
  ambientLight?: string;
  metresPerTile?: number;
  /** Déplacement sans cases (`Scene.deplacement`). */
  deplacement?: Scene['deplacement'];
  /** NORD de la carte (`Scene.northDeg`), posé par `setNorthDeg`. */
  northDeg?: number;
  /** Origine du plan relevé (`Scene.origineDuReleve`). */
  origineDuReleve?: Scene['origineDuReleve'];
  batiments?: Scene['batiments'];
  fleuve?: Scene['fleuve'];
  quais?: Scene['quais'];
  pontons?: Scene['pontons'];
  music?: Scene['music'];
  startMessage?: Scene['startMessage'];
  rest?: Scene['rest'];
  flags?: Record<string, boolean>;
  /** Terrain de base (z0 / couche unique). Absent = la semence du catalogue. */
  terrain?: Terrain;
  /** Légende ASCII (char → terrain) partagée par tous les étages. */
  legend?: Record<string, Terrain>;
  /** Char LAISSÉ sous un marqueur nettoyé (marqueur → char de LÉGENDE, ex. `{ B:'W' }` pour poser une pièce
   *  SUR le chemin de ronde 'W' sans y percer un trou). Le char résout ensuite via `legend`. Défaut : `'.'`
   *  → base de l'étage (herbe z0 / vide z1). */
  markerFill?: Record<string, string>;
  /** Grilles ASCII par étage (`z0`/`z1`/…). Sinon une couche pleine de `terrain`. */
  levels?: Record<string, string>;
  /** Grilles BOX-DRAWING par étage (`z0`/`z1`/…) : arêtes DANS l'ASCII (`parseWalledAscii`, (2W+1)×(2H+1)).
   *  Chaque étage → `putLayer(z, tiles)` + les murs d'arête/portes RETOURNÉS (avec `z`). Coexiste avec `levels`
   *  (étages différents) ; MÊME base que `levels` (z0 = `terrain`, z>0 = la tuile ABSENTE). Traité à l'étape 2 (terrain). */
  walled?: Record<string, string>;
  /** Char d'ARÊTE → ce qu'il ÉCRIT sur l'arête d'un étage `walled` (`WallOverlay`) : le char VAUT MUR,
   *  et porte une `structure` destructible (id de `structures.json`, ex. herse `porte-de-ville`), une
   *  `appearance` de rendu sans PV (id de `structureAppearance.json`, ex. cloison `mur-en-bois`), ou
   *  les deux. Ids validés contre les catalogues à la compilation (`assertAuthoredIds`). */
  wallLegend?: Record<string, WallOverlay>;
  /** HAUTEUR (relief) pilotée par l'ASCII (coordonnée-free) : char de LÉGENDE → hauteur métrique
   *  (`{ '4': 4, '3': 3 }` pour une rampe). Toute case portant le char (n'importe quel étage) prend cette hauteur —
   *  remplace les `relief` en coordonnées. */
  elevate?: Record<string, number>;
  /** RECETTE par LETTRE de CASE COMPLÈTE (`CellRecipe`) : `wall` (enceinte pleine), `gate` (tunnel brèchable),
   *  `hero` (départ), `stair` (volée d'escalier, #780). Une lettre `cells` résout son `terrain` dans la
   *  légende ASCII, puis auto-pose sa structure/rôle (zone rempart z+1, herse, heroStart, rampe interpolée
   *  reliant deux surfaces). Point d'entrée UNIFIÉ d'une muraille — mécanisme GÉNÉRAL, toute
   *  forme/épaisseur. */
  cells?: Record<string, CellRecipe>;
  walls?: WallSpec[];
  relief?: ReliefSpec[];
  terrainRects?: { rect: [number, number, number, number]; terrain: Terrain; z?: number }[];
  architecture?: ArchitectureBody[];
  /** Emprises bâties (`Scene.emprises`), posées par `setSceneEmprises`. */
  emprises?: Emprise[];
  /** Cases d'étage dont le plancher NE REPOSE PAS sur quelque chose (vide/terre nue au-dessous) —
   *  défaut de plan MESURÉ et déjà signalé, toléré ICI par la case NOMMÉE (jamais un contournement
   *  silencieux) le temps du lot de correction du plan qui les traite (`validateFloorSupport`). */
  knownUnsupportedFloor?: { x: number; y: number; z: number }[];
  /** Table des marqueurs ASCII (char → pose). Les chars scannés sont nettoyés avant le parse terrain. */
  bind?: Record<string, BindSpec>;
  /** Entités BRUTES (SceneEntity complètes, ids préservés). */
  entities?: SceneEntity[];
  /** OCCUPATION des places assises du mobilier posé (`propId → slotId → occupant`). Ids FIXES
   *  seulement : `propId` comme `entityId` occupant doivent figurer LITTÉRALEMENT dans `entities`.
   *  Un id produit par `bind` naît d'un compteur (`nextEntityId`) et change dès qu'un marqueur bouge
   *  dans la grille — il ne peut pas être une clé d'assise. */
  seatAssignments?: SeatAssignments;
  /** Départ héros : `[x,y]` ou `{x,y,z}`. */
  heroStart?: [number, number] | { x: number; y: number; z?: number };
  entryPoints?: Record<string, [number, number]>;
  restZones?: ({
    rect: { x: number; y: number; w: number; h: number };
  } & Partial<Pick<NonNullable<Scene['restZones']>[number], 'places' | 'qualiteDuRepos'>>)[];
  effectZones?: SceneEffectZone[];
  /** Calque de ZONES DESCRIPTIVES par étage : grille de chars aux dimensions de l'étage (` `/`.` = aucune
   *  zone), compilée en `SceneEffectZone` purement descriptives (nom de pièce, sans effet mécanique). Recale
   *  les noms de pièces DANS la source. Un char = UNE zone contiguë (deux régions du même char = une zone
   *  fusionnée par bounding-box). */
  zoneMap?: Record<string, string | string[]>;
  /** Légende du calque `zoneMap` : char → libellé de zone. Un char de `zoneMap` absent d'ici = échec fail-fast. */
  zoneLegend?: Record<string, { id?: string; label: string; presentation?: 'interior' | 'exterior' }>;
  triggers?: Trigger[];
  dialogues?: Dialogue[];
  encounters?: EncounterSpec[];
  /** Ancres AUTHORÉES des Scènes de bataille sur le plan (S2, Puissance de Bataille) — passées telles
   *  quelles sur la Scène construite (`Scene.stations`), consommées par `battleScenesToStations`. */
  stations?: SceneStationAnchor[];
}

/** Découpe une chaîne ASCII en lignes, en ne retirant QUE les lignes vides de tête/queue (une chaîne
 *  `String.raw` bordée de `\n` ne perd pas ses lignes internes ; une chaîne inline reste intacte). */
function rowsOf(str: string | string[]): string[] {
  if (Array.isArray(str)) return [...str];
  const rows = str.split('\n');
  while (rows.length && rows[0].trim() === '') rows.shift();
  while (rows.length && rows[rows.length - 1].trim() === '') rows.pop();
  return rows;
}

function copyArchitecture(bodies: ArchitectureBody[]): ArchitectureBody[] {
  return bodies.map((body) => ({
    ...body,
    storeys: body.storeys.map((storey) => ({
      ...storey,
      parts: storey.parts.map((part) => ({ ...part, foot: { ...part.foot } })),
      roomZoneIds: [...storey.roomZoneIds],
    })),
    facades: body.facades.map((facade) => ({
      ...facade,
      edges: facade.edges.map((edge) => ({ ...edge })),
      ...(facade.roomZoneIds ? { roomZoneIds: [...facade.roomZoneIds] } : {}),
      ...(facade.features ? { features: facade.features.map((feature) => ({ ...feature, edge: { ...feature.edge } })) } : {}),
    })),
    masses: body.masses.map((mass) => ({
      ...mass,
      footprint: mass.footprint.map((rect) => ({ ...rect })),
    })),
  }));
}

/** Applique une `ReliefSpec` (cellule par cellule) via `paintHeight`. */
function applyRelief(s: Scene, r: ReliefSpec): Scene {
  const z = ('z' in r ? r.z : undefined) ?? 0;
  if ('cell' in r) {
    return paintHeight(s, { x: r.cell[0], y: r.cell[1] }, r.height, 1, z);
  }
  if ('rect' in r) {
    const [x0, y0, x1, y1] = r.rect;
    let out = s;
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) out = paintHeight(out, { x, y }, r.height, 1, z);
    return out;
  }
  // ramp : interpolation linéaire axiale du (from) au (to) le long de la ligne (x0,y0)→(x1,y1).
  const [x0, y0, x1, y1] = r.ramp;
  const steps = chebyshev({ x: x1, y: y1 }, { x: x0, y: y0 });
  let out = s;
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    const x = x0 + Math.round((x1 - x0) * t);
    const y = y0 + Math.round((y1 - y0) * t);
    const height = r.from + (r.to - r.from) * t;
    out = paintHeight(out, { x, y }, height, 1, z);
  }
  return out;
}

/** Compile les recettes `cells.stair` (#780) : chaque composante connexe 4-connexe (même couche z) de
 *  cases `stair` est une VOLÉE — une file LINÉAIRE (jamais ramifiée/cyclique) reliant DEUX surfaces déjà
 *  posées (le sol de l'étage du run et le plancher de l'étage `to`) par une rampe de hauteurs interpolées
 *  (Δ par contremarche ≤ STEP_MAX_M). La connexité verticale est ensuite DÉRIVÉE des hauteurs par
 *  `surfaceLink`/`walkNeighbors` — AUCUN escalier au pathfinding, la volée n'est qu'un relief. Chaque garde
 *  échoue vite plutôt que de compiler une carte incohérente (run mélangé, ramifié, trop court, trémie
 *  bouchée, étage absent, orientation ambiguë). */
function applyStairs(s: Scene, spec: MapSpec, cellCells: { char: string; x: number; y: number; z: number }[], cat: Catalogue): Scene {
  type Cell = { char: string; x: number; y: number; z: number };
  const stairCells = cellCells.filter((c) => spec.cells![c.char].stair);
  if (!stairCells.length) return s;

  const key = (c: { x: number; y: number; z: number }) => `${c.x},${c.y},${c.z}`;
  const byKey = new Map(stairCells.map((c) => [key(c), c]));

  // Composantes connexes 4-connexes PAR couche z (une volée vit sur une seule couche) — BFS.
  const seen = new Set<string>();
  const runs: Cell[][] = [];
  for (const start of stairCells) {
    const k0 = key(start);
    if (seen.has(k0)) continue;
    seen.add(k0);
    const comp: Cell[] = [];
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nk = `${cur.x + dx},${cur.y + dy},${cur.z}`;
        const n = byKey.get(nk);
        if (n && !seen.has(nk)) { seen.add(nk); queue.push(n); }
      }
    }
    runs.push(comp);
  }

  let out = s;
  for (const run of runs) {
    const first = run[0];
    const label = `stair (${first.x},${first.y})`;
    const recs = run.map((c) => spec.cells![c.char].stair!);
    const to = recs[0].to;
    if (recs.some((r) => r.to !== to)) throw new Error(`${label} : volée mélange plusieurs \`to\``);

    const z = first.z;
    const plan = planStairFlight(out, run, z, parseInt(to.replace('z', ''), 10), cat);
    if (!plan.ok) throw new Error(`${label} : ${plan.reason}`);
    out = applyStairFlight(out, plan.steps, z);
  }

  return out;
}

/** Un corps NON BORNÉ (aucun `storeys[].parts[].foot` — `bodyFootCells` vide) dérive sur TOUT le
 *  plancher que les autres n'ont pas pris : c'est le RÉSIDUEL de la scène, et il n'en tient qu'un. À
 *  DEUX, la dérivation (`deriveArchitectureMasses`) les départage sur le seul ORDRE du tableau
 *  `architecture` — mesuré sur La Diligence : ordre déclaré → `diligence` prend les 654 cases et ses 5
 *  masses, ordre inversé → `architecture-0` les prend toutes. Un tirage au sort silencieux n'est pas
 *  une attribution : `buildScene` REFUSE.
 *  Deux verdicts, dans cet ordre (le second n'est SAIN qu'une fois le premier tenu : à résiduel unique,
 *  ce qu'il dérive ne dépend plus de l'ordre) :
 *  1. CONCURRENCE — ≥2 corps non bornés alors qu'au moins une case de plancher réel n'est déclarée par
 *     personne (hors emprise d'un corps borné, hors masse authorée, hors ciel ouvert).
 *  2. DONNÉE MORTE — un corps non borné qui ne déclare RIEN (aucun `part`, `roomZoneIds`, façade, masse
 *     authorée ni `roofExclusions`) et ne porte AUCUNE masse dérivée : il ne décrit aucun bâti. */
export function validateArchitectureResiduals(scene: Scene, cat: Catalogue = catalogueDuProcessus()): void {
  const bodies = scene.architecture ?? [];
  const unbounded = bodies.filter((body) => bodyFootCells(body).size === 0);
  if (!unbounded.length) return;

  const floorAt = realFloorAt(scene, cat);
  const spokenFor = new Set<string>();
  for (const body of bodies) {
    for (const key of bodyFootCells(body)) spokenFor.add(key);
    for (const mass of body.masses) {
      if (mass.derived) continue;
      for (const key of massFootprintCells(mass.footprint)) spokenFor.add(key);
    }
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) spokenFor.add(key);
  }
  const claimable = new Set<string>();
  for (const z of new Set([0, ...scene.layers.map((layer) => layer.z)]))
    for (const key of floorAt(z)) if (!spokenFor.has(key)) claimable.add(key);

  if (unbounded.length > 1 && claimable.size) {
    const noms = unbounded.map((body) => `« ${body.id} »`).join(', ');
    throw new Error(`corps NON BORNÉS en concurrence (${noms}) : ${claimable.size} case(s) de plancher ne relèvent d'aucune emprise déclarée, et leur attribution ne tient qu'à l'ORDRE du tableau \`architecture\` — déclare l'emprise (\`storeys[].parts[].foot\`) de l'un des deux, ou supprime le corps de trop`);
  }

  for (const body of unbounded) {
    const declare = body.masses.some((mass) => !mass.derived)
      || body.storeys.some((storey) => storey.parts.length || (storey.roomZoneIds ?? []).length)
      || body.facades.length > 0
      || (body.roofExclusions ?? []).length > 0;
    if (declare) continue;
    if (body.masses.some((mass) => massFootprintCells(mass.footprint).size)) continue;
    throw new Error(`corps « ${body.id} » : ne déclare RIEN (aucun volume, zone de pièce, façade, masse ni exclusion) et ne porte aucune masse dérivée — donnée MORTE, retire-le de \`architecture\``);
  }
}

/** Les règles FAIL-FAST d'une masse de bâtiment (#823) — l'auteur est un agent qui ne peut pas juger
 *  son résultat à l'œil : `buildScene` REFUSE une masse incohérente plutôt que de compiler un bâtiment
 *  troué. Chaque message nomme la case/masse fautive et dit QUOI corriger. Une masse à `niveaux` niveaux
 *  COUVRE tous les étages depuis `z − levels + 1` jusqu'à `z` : c'est sur CETTE PLAGE que les règles
 *  comparent, pas seulement l'étage `z` de la masse — sinon un étage entièrement couvert par une masse
 *  à étage serait accusé à tort d'un « plancher sans masse ».
 *  Note #829 : cette fonction tourne sur les masses FINALES (surcharges déclarées + dérivées par
 *  `deriveArchitectureMasses`, cf. `buildScene`). Deux portées : le CORPS (chaque règle se juge sur
 *  les masses d'un corps et, PAR ÉTAGE, sur l'emprise que ce corps y déclare — `bodyFootCellsByZ`,
 *  jamais sur le plancher de la scène entière que `realFloorAt` rend tous corps confondus) ; puis la
 *  SCÈNE (toute case de plancher réel relève d'un corps — masse ou exclusion à ciel ouvert). */
function validateBuildingMasses(scene: Scene, cat: Catalogue): void {
  validateArchitectureResiduals(scene, cat); // à qui revient le plancher non déclaré : à UN seul corps
  const isContiguous = (cells: ReadonlySet<string>): boolean => {
    if (cells.size <= 1) return true;
    const start = [...cells][0];
    const seen = new Set([start]);
    const queue = [start];
    for (let i = 0; i < queue.length; i++) {
      const [x, y] = queue[i].split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const key = `${x + dx},${y + dy}`;
        if (cells.has(key) && !seen.has(key)) { seen.add(key); queue.push(key); }
      }
    }
    return seen.size === cells.size;
  };
  const layerZs = new Set(scene.layers.map((l) => l.z));
  const floorAt = realFloorAt(scene, cat);
  /** Ce que CHAQUE corps couvre (masses par étage) ou dispense (ciel ouvert) — relu par la règle de
   *  COMPLÉTUDE de scène, une fois tous les corps passés. */
  const covered: { coverage: Map<number, Map<string, string>>; sky: ReadonlySet<string> }[] = [];

  for (const body of scene.architecture ?? []) {
    // CIEL DÉCLARÉ à la COLONNE : une `roofExclusions` dispense la case de couverture à TOUS ses
    // étages, comme la dérivation qui n'y pose aucune masse (`deriveArchitectureMasses`) —
    // l'exiger à l'étage du dessous réclamerait un toit sous le ciel que l'auteur vient d'ouvrir.
    const sky = new Set<string>();
    for (const cells of roofExclusionsByZ(body, cat).values()) for (const key of cells) sky.add(key);
    // EMPRISE du corps PAR ÉTAGE (`bodyFootCellsByZ`) : `floorAt` rend le plancher de la scène
    // ENTIÈRE (tous corps confondus) et un bâtiment peut se décrire en plusieurs corps SUPERPOSÉS
    // (rez de l'un, étage de l'autre) — la couverture ne s'exige d'un corps qu'aux étages où il
    // déclare un volume, et seulement sur les cases de ce volume.
    const footByZ = bodyFootCellsByZ(body);
    for (const mass of body.masses) {
      if (!Number.isInteger(mass.niveaux) || mass.niveaux < 1)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : \`niveaux\` invalide (${mass.niveaux}) — entier ≥ 1 attendu`);
      if (!Number.isFinite(mass.pitchDeg) || mass.pitchDeg < PENTE_TOIT_DEG.min || mass.pitchDeg > PENTE_TOIT_DEG.max)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : pente ${mass.pitchDeg}° hors plage sensée [${PENTE_TOIT_DEG.min}°, ${PENTE_TOIT_DEG.max}°] — corrige \`pitchDeg\``);
      const cells = massFootprintCells(mass.footprint);
      if (!cells.size)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise vide — \`footprint\` doit contenir au moins un rectangle`);
      if (!isContiguous(cells))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise NON CONTIGUË — une masse est un seul bloc connexe (4-adjacence) ; scinde-la en plusieurs masses`);
      if ((mass.profilDuToit === 'gable' || mass.profilDuToit === 'hip') && !mass.ridge) {
        const xs = [...cells].map((k) => Number(k.split(',')[0]));
        const ys = [...cells].map((k) => Number(k.split(',')[1]));
        const bw = Math.max(...xs) - Math.min(...xs) + 1;
        const bh = Math.max(...ys) - Math.min(...ys) + 1;
        if (bw === bh)
          throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : emprise carrée (${bw}×${bh}) — l'axe de faîtage (\`ridge\`) est ambigu, déclare-le ('x' ou 'y')`);
      }
      if (mass.profilDuToit === 'shed' && !mass.eaveSide)
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : profil \`shed\` sans \`eaveSide\` déclaré — précise le côté d'égout bas ('N'|'E'|'S'|'O'|'cour')`);
      if (appentisDeCourSansCour(mass))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : égout \`cour\` sans cour — l'emprise n'enclôt aucun vide ; ferme l'anneau ou déclare un côté ('N'|'E'|'S'|'O')`);
      if (mass.z !== 0 && !layerZs.has(mass.z))
        throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : étage ${mass.z} inexistant — ajoute la couche ou corrige \`z\``);
    }

    // Règle 1 (silhouette assertée) : au sommet `mass.z` d'une masse — le SEUL étage où son empreinte
    // est une AFFIRMATION explicite de l'auteur — toute case doit être BÂTIE : plancher réel à cet
    // étage, ou OUVERTURE que la dérivation sait coiffer (#1181) — trou enclos de la nappe, case de
    // volée qui débouche à cet étage — portant un plancher plus bas dans la plage de la masse. La
    // géométrie est celle de l'ADOPTION (`adoptableOpeningsAt`, `noyau/sceneEdit/toitures.ts`), partagée et non
    // recopiée : ce qu'une masse a le droit de couvrir sans plancher au sommet est exactement ce que
    // la dérivation adopte. Une encoche de BORD — jamais enclose, sans marche qui y monte — reste
    // refusée quel que soit `niveaux`, et le ciel ouvert se DÉCLARE (`roofExclusions`).
    // Règle 2/3 (couverture/chevauchement) : sur TOUTE la plage `z − levels + 1 … z`, PAS seulement le
    // sommet — une masse à étage COUVRE structurellement ses niveaux inférieurs par construction (les
    // murs vont jusqu'en bas), donc son empreinte y compte comme couverture SANS devoir coïncider
    // exactement avec le plancher intérieur du dessous (une pièce du rez peut être plus subdivisée /
    // moins étiquetée que la silhouette de l'étage qui la coiffe — mesuré sur La Diligence : 48 cases
    // d'étage sans étiquette de zone au rez, légitimes). Chevaucher DEUX masses au même étage reste
    // toujours une erreur, à N'IMPORTE quel niveau de la plage.
    const coverage = new Map<number, Map<string, string>>(); // z → (cellKey → massId propriétaire)
    for (const mass of body.masses) {
      const cells = massFootprintCells(mass.footprint);
      const floorTop = floorAt(mass.z);
      const adoptable = adoptableOpeningsAt(scene, mass.z, cat);
      const bearing = (key: string): boolean => {
        if (!adoptable.has(key)) return false;
        for (let z = mass.z - mass.niveaux + 1; z < mass.z; z++) if (floorAt(z).has(key)) return true;
        return false;
      };
      for (const key of cells)
        if (!floorTop.has(key) && !bearing(key)) {
          const [x, y] = key.split(',').map(Number);
          throw new Error(`masse « ${mass.id} » (corps « ${body.id} ») : case (${x},${y}) hors du plancher réel de l'étage ${mass.z} — retire-la de l'emprise, ou étends/déclare la zone/le plancher qui la justifie`);
        }
      for (let z = mass.z - mass.niveaux + 1; z <= mass.z; z++) {
        const at = coverage.get(z) ?? (coverage.set(z, new Map()).get(z)!);
        for (const key of cells) {
          const owner = at.get(key);
          if (owner && owner !== mass.id) {
            const [x, y] = key.split(',').map(Number);
            throw new Error(`corps « ${body.id} » : case (${x},${y}) à l'étage ${z} CHEVAUCHÉE par les masses « ${owner} » et « ${mass.id} » — les masses doivent partitionner le plancher sans recouvrement`);
          }
          at.set(key, mass.id);
        }
      }
    }
    // Couverture exigée sur TOUT étage où le corps DÉCLARE un volume — pas seulement sur ceux où il
    // a POSÉ une masse : un corps dont l'emprise est bâtie mais qui finit SANS aucune masse (masses
    // authorées retirées et dérivation empêchée — cases déjà revendiquées par la surcharge d'un
    // autre corps) laisserait sinon son plancher nu sans que rien ne le dise.
    for (const [z, foot] of [...footByZ].sort((a, b) => a[0] - b[0])) {
      const at = coverage.get(z) ?? new Map<string, string>();
      const floor = floorAt(z);
      for (const key of floor) {
        if (!foot.has(key)) continue;
        if (sky.has(key)) continue; // #829 : cour à ciel ouvert déclarée — aucune masse n'est due
        if (!at.has(key)) {
          const [x, y] = key.split(',').map(Number);
          throw new Error(`corps « ${body.id} » : case de plancher (${x},${y}) à l'étage ${z} n'appartient à AUCUNE masse — ajoute-la à une masse existante ou crée une masse qui la couvre`);
        }
      }
    }
    covered.push({ coverage, sky });
  }

  // COMPLÉTUDE DE SCÈNE : la règle par-corps ci-dessus ne juge un corps que sur SON emprise déclarée
  // (`bodyFootCellsByZ`) — un `foot` plus PETIT que l'intérieur réellement clos par les murs laissait
  // donc la différence hors de toute masse SANS que rien ne le dise (mesuré : mur 4×4, `foot` 2×2 →
  // 12 cases nues, aucune erreur). Le plancher réel de la scène se juge donc AUSSI en entier : chaque
  // case appartient à la masse d'un corps, ou à l'exclusion à ciel ouvert d'un corps.
  for (const z of [...new Set([0, ...layerZs])].sort((a, b) => a - b)) {
    for (const key of floorAt(z)) {
      if (covered.some(({ coverage, sky }) => coverage.get(z)?.has(key) || sky.has(key))) continue;
      const [x, y] = key.split(',').map(Number);
      throw new Error(`case de plancher (${x},${y}) à l'étage ${z} n'est couverte par AUCUN corps — étends le \`foot\` du corps qui la contient, déclare une masse qui la couvre, ou une \`roofExclusions\` si elle est à ciel ouvert`);
    }
  }
}


/** Une case d'étage (z>0) doit REPOSER sur quelque chose — plancher/pavé au sol, ou une masse de
 *  l'étage inférieur — jamais un sol NU, c.-à-d. tout terrain sans `built` (#825ter, mesuré : 5 cases de La Diligence
 *  posées sur l'herbe, rien ne le détectait). Portée aux SEULS étages qui portent une masse de
 *  bâtiment (`ArchitectureBody.masses`) : un chemin de ronde (corps d'ouvrage de `cells.wall`, sans masse) est un
 *  système DÉJÀ validé à part (#818) — sa surface porte sur la maçonnerie du rempart, jamais un
 *  plancher/pavé, et ce n'est pas ce que cette règle vérifie. `tolerated` = cases DÉJÀ mesurées
 *  fautives sur un plan EXISTANT (`MapSpec.knownUnsupportedFloor`), tolérées ICI le temps du lot de
 *  correction du plan qui les traite — jamais un contournement silencieux : chaque case tolérée est
 *  NOMMÉE par son auteur. */
function validateFloorSupport(scene: Scene, tolerated: ReadonlySet<string>, cat: Catalogue): void {
  if (!(scene.architecture ?? []).some((body) => body.masses.length)) return; // aucun bâtiment authoré
  const { w, h } = scene.dimensions;
  // Sols NUS lus à la DONNÉE (`groundTerrains`, complément de `built`) : réciter trois ids laissait
  // les 14 autres sols nus (`sable`, `boue`, `neige`, `eau`, `lave`…) hors de la règle — la même case
  // d'étage levait sur « herbe » et passait en silence sur « sable ».
  const solsNus = groundTerrains(cat);
  for (const layer of scene.layers) {
    if (layer.z <= 0) continue;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (estAbsent(tileAt(scene, x, y, layer.z, cat), cat)) continue;
        if (tolerated.has(`${x},${y},${layer.z}`)) continue;
        const belowZ = layer.z - 1;
        const belowTerrain = tileAt(scene, x, y, belowZ, cat);
        if (!solsNus.has(belowTerrain)) continue;
        const built = (scene.architecture ?? []).some((body) =>
          body.masses.some((mass) => belowZ >= mass.z - mass.niveaux + 1 && belowZ <= mass.z
            && mass.footprint.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)));
        if (built) continue;
        throw new Error(`case d'étage (${x},${y},z${layer.z}) posée sur « ${belowTerrain} » — un plancher d'étage doit reposer sur une SURFACE BÂTIE (\`terrains.json › built\`) ou sur une masse de l'étage inférieur, jamais sur un sol nu (\`MapSpec.knownUnsupportedFloor\` pour tolérer un défaut de plan déjà mesuré)`);
      }
  }
}

/** Les champs qu'une scène reprend tels quels du plan ; une liste vide ne s'écrit pas. */
const CHAMPS_REPRIS = [
  'label', 'desc', 'ambiance', 'weather', 'visibilite', 'integrite', 'music', 'origineDuReleve', 'batiments', 'fleuve', ...LISTES_DU_TERRAIN,
  'quais', 'pontons', 'rest', 'startMessage',
] as const satisfies readonly (keyof MapSpec & keyof Scene)[];

function sceneDeBase(spec: MapSpec, cat: Catalogue): Scene {
  let s = emptyScene(spec.id, spec.size[0], spec.size[1], cat);
  for (const champ of CHAMPS_REPRIS) {
    const valeur = spec[champ];
    if (valeur !== undefined && !(Array.isArray(valeur) && !valeur.length)) Object.assign(s, { [champ]: valeur });
  }
  const { metresPerTile, deplacement, ambientLight, northDeg } = spec;
  if (metresPerTile !== undefined) s = setSceneScalaires(s, { metresPerTile });
  if (deplacement !== undefined) s = setSceneScalaires(s, { deplacement });
  if (ambientLight !== undefined) s = setSceneScalaires(s, { ambientLight });
  if (northDeg !== undefined) s = setNorthDeg(s, northDeg);
  return setSceneFlags(s, spec.flags ?? {});
}

/** Une lettre du dessin, à sa case. */
interface Lettre { char: string; x: number; y: number; z: number }

/** Ce que l'ASCII d'un plan porte en plus de son terrain : les marqueurs à lier (`bind`), les murs d'arête de `walled`, les
 *  lettres de hauteur (`elevate`) et celles qui sont une recette de case (`cells`). */
interface Releve { marqueurs: { char: string; pos: Pt; z: number }[]; murs: WallSpec[]; hauteurs: Lettre[]; recettes: Lettre[] }

const etageDeLaCle = (cle: string): number => parseInt(cle.replace('z', ''), 10);

/** Pose le terrain de chaque étage du dessin ; rend la scène et ce que le dessin porte en plus. */
function lireLeDessin(scene: Scene, spec: MapSpec, cat: Catalogue): { scene: Scene; releve: Releve } {
  const [w, h] = spec.size;
  const releve: Releve = { marqueurs: [], murs: [], hauteurs: [], recettes: [] };
  const sol = spec.terrain ?? cat['semences-de-scene.json'].terrain.id;
  const baseDe = (z: number): Terrain => (z === 0 ? sol : terrainAbsent(cat));
  // Une lettre de `cells` tient le terrain de sa fondation, avant la légende et les glyphes de `terrains.json`.
  const legende: Record<string, Terrain> = { ...spec.legend };
  for (const [lettre, recette] of Object.entries(spec.cells ?? {})) legende[lettre] = recette.terrain ?? sol;
  const relever = (rangees: readonly string[], z: number, a: (rangee: string, x: number) => string) => {
    for (const [y, rangee] of rangees.entries())
      for (let x = 0; x < w; x++) {
        const char = a(rangee, x);
        if (spec.elevate?.[char] !== undefined) releve.hauteurs.push({ char, x, y, z });
        if (spec.cells?.[char]) releve.recettes.push({ char, x, y, z });
      }
  };
  let s = scene;
  for (const [cle, rangees] of Object.entries(spec.levels ?? {})) {
    const z = etageDeLaCle(cle);
    const { positions, cleaned } = scanMarkers(rowsOf(rangees), Object.keys(spec.bind ?? {}).join(''), spec.markerFill);
    for (const [char, liste] of Object.entries(positions)) for (const pos of liste) releve.marqueurs.push({ char, pos, z });
    s = putLayer(s, z, parseAsciiRows(cleaned, baseDe(z), legende, cat).tiles);
    relever(cleaned, z, (r, x) => r[x] ?? ' ');
  }
  // La grille à traits : chaque rangée recomplétée à 2W+1, les tuiles aux cases impaires, les murs à l'étage de la grille.
  for (const [cle, rangees] of Object.entries(spec.walled ?? {})) {
    const z = etageDeLaCle(cle), completes = walledRowsOf(rangees, w);
    const { tiles, walls } = parseWalledAscii(completes, baseDe(z), legende, { wallLegend: spec.wallLegend, catalogue: cat });
    s = putLayer(s, z, tiles);
    for (const seg of walls) releve.murs.push({ x: seg.x, y: seg.y, side: seg.side, ...(z ? { z } : {}), ...(porteAuteur(seg) ? { door: true } : {}), ...(seg.window ? { window: true } : {}), ...wallOverlayOf(seg) });
    relever(completes.filter((_, i) => i % 2 === 1), z, (r, x) => r[2 * x + 1] ?? ' ');
  }
  if (!spec.levels && !spec.walled) s = putLayer(s, 0, Array.from({ length: w * h }, () => sol));
  for (const { rect: [x, y, rw, rh], terrain, z = 0 } of spec.terrainRects ?? []) s = fillTerrainRect(s, { x, y, w: rw, h: rh }, terrain, z);
  return { scene: s, releve };
}

/** La case voisine de `c` du côté `cote`. */
const voisineDe = ({ x, y }: Pt, cote: CellSide): Pt => ({ N: { x, y: y - 1 }, E: { x: x + 1, y }, S: { x, y: y + 1 }, O: { x: x - 1, y } })[cote];

/** La bande d'un rempart : les cases de mur ou de porte, et ce qui la touche. */
interface Bande { cases: Lettre[]; contient: (p: Pt, z: number) => boolean }
function bandeDe(spec: MapSpec, recettes: readonly Lettre[]): Bande {
  const cases = recettes.filter((c) => spec.cells![c.char].wall || spec.cells![c.char].gate);
  const cles = new Set(cases.map((c) => `${c.x},${c.y},${c.z}`));
  return { cases, contient: ({ x, y }, z) => cles.has(`${x},${y},${z}`) };
}

/** Pose les recettes de case (`cells`) et rend les herses de leurs portes. Un mur est le bloc plein du défaut de compilation, une
 *  porte laisse son sol en tunnel (`gateTunnelAt`) ; l'un et l'autre portent le chemin de ronde à `height` mètres, couche `z + 1`. La
 *  herse tient la bouche de la porte, l'arête `facing` qui borde le dehors de la bande. */
function poserLesRecettes(scene: Scene, spec: MapSpec, recettes: readonly Lettre[], bande: Bande, cat: Catalogue): { scene: Scene; herses: WallSpec[] } {
  const { masse, cheminDeRonde } = cat['defauts-de-compilation.json'];
  const herses: WallSpec[] = [];
  let s = scene;
  for (const c of recettes) {
    const { wall, gate, hero } = spec.cells![c.char], pos = { x: c.x, y: c.y };
    if (wall) s = paintTiles(s, pos, masse.id, 1, c.z);
    if (wall || gate) {
      s = paintTiles(addLayer(s, c.z + 1, cat), pos, cheminDeRonde.id, 1, c.z + 1);
      s = paintHeight(s, pos, wall?.height ?? CELL_WALL_HEIGHT_M, 1, c.z + 1);
    }
    if (gate) {
      const side = gate.facing ?? 'N';
      if (!bande.contient(voisineDe(c, side), c.z)) herses.push({ ...pos, side, ...(c.z ? { z: c.z } : {}), structure: gate.structure });
    }
    if (hero) s = poserLeDepart(s, pos, c.z, cat);
  }
  return { scene: s, herses };
}

const poserLeDepart = (s: Scene, pos: Pt, z: number, cat: Catalogue): Scene =>
  pasteEntity(s, HORS_PROJET, { id: '', kind: 'heroStart', pos, ...(z ? { z } : {}) }, pos, z, cat).scene;

/** La bande est un corps d'architecture du type d'ouvrage des défauts de compilation (#6529) : à l'étage z ses murs pleins, à
 *  z + 1 toute la bande, porte comprise, qui devient la voûte de son passage (`capsSolid`). Sa façade à z + 1, de l'apparence du mur
 *  plein, est couronnée (`cretesDesFacades`) sur chaque arête `facing` qui borde le dehors, sauf la bouche d'une porte dont la
 *  structure porte sa couronne (`StructureAppearanceDef.parapet`, `couronnesDuMonde`). */
function corpsDeLaBande(spec: MapSpec, { cases, contient }: Bande, cat: Catalogue): ArchitectureBody {
  const type = cat['defauts-de-compilation.json'].ouvrage;
  const couronne = Object.values(spec.cells ?? {}).find((r) => r.wall)?.wall?.structure;
  const parties = (ici: readonly Lettre[]) => rectCoverOf(new Set(ici.map((c) => `${c.x},${c.y}`))).map((foot, i) => ({ id: `partie-${i + 1}`, foot }));
  const etages = [...new Set(cases.map((c) => c.z))];
  const aretes = (c: Lettre) => {
    const { wall, gate } = spec.cells![c.char], facing = (wall ?? gate)!.facing ?? 'N';
    if (contient(voisineDe(c, facing), c.z) || (gate && structureAppearance(gate.structure, cat).parapet)) return [];
    return [{ ...canonEdge(c.x, c.y, facing), z: c.z + 1 }];
  };
  return {
    id: type.id,
    style: { id: type.id },
    storeys: etages.flatMap((z) => {
      const ici = cases.filter((c) => c.z === z);
      return [
        { id: `z${z}`, z, parts: parties(ici.filter((c) => spec.cells![c.char].wall)), roomZoneIds: [] },
        { id: `z${z + 1}`, z: z + 1, parts: parties(ici), roomZoneIds: [] },
      ];
    }),
    facades: couronne ? etages.map((z) => ({ id: `couronne-z${z + 1}`, z: z + 1, appearance: couronne, edges: cases.filter((c) => c.z === z).flatMap(aretes) })) : [],
    masses: [],
  };
}

const estOblique = (side: WallSpec['side']): side is '\\' | '/' => side === '\\' || side === '/';

/** Les champs d'arête du mur `wall`, validés par `wallSegSchema`. */
function champsDuMur(spec: MapSpec, s: Scene, wall: WallSpec, cat: Catalogue): Partial<WallSeg> {
  const { x, y, side, z = 0 } = wall;
  const champs: Partial<WallSeg> = {
    ...(wall.structure ? { structure: wall.structure } : {}),
    ...(wall.window ? { window: true } : {}),
    ...(wall.shuttered ? { shuttered: true } : {}),
    ...(wall.crossable ? { crossable: true } : {}),
    ...(wall.allege !== undefined ? { allege: wall.allege } : {}),
    ...(wall.suspendu !== undefined ? { suspendu: wall.suspendu } : {}),
    ...(wall.climb ? { climb: wall.climb } : {}),
    ...(wall.secret ? { secret: wall.secret, closed: true } : {}),
    ...(wall.verrous ? { verrous: wall.verrous, closed: true } : {}),
  };
  const compile = parserSousCatalogue(wallSegSchema, {
    ...(estOblique(side) ? { x, y, side } : canonEdge(x, y, side)), ...(z ? { z } : {}), ...(wall.door ? { door: true } : {}), ...champs,
  }, cat);
  if (compile.success) return champs;
  // Un id inconnu se nomme par la source de l'auteur (`assertAuthoredIds`) avant l'arête compilée.
  assertAuthoredIds(spec, s, cat);
  throw new Error(`buildScene: WallSpec (${x},${y},${side}) — ${compile.error.issues.map((i) => i.message).join(' ; ')}`);
}

/** Pose le pan diagonal `wall`, qui habille un coin fermé et ne barre rien : sans deux arêtes murées à adoucir, il se refuse. #781 */
function poserUnPan(s: Scene, { x, y, side, z = 0, window, shuttered, appearance }: WallSpec & { side: '\\' | '/' }): Scene {
  const ferme = (a: CellSide, b: CellSide) => edgeWallState(s, x, y, a, z) === 'wall' && edgeWallState(s, x, y, b, z) === 'wall';
  if (!(side === '\\' ? ferme('N', 'O') || ferme('S', 'E') : ferme('N', 'E') || ferme('S', 'O')))
    throw new Error(`buildScene: pan diagonal (${x},${y}) sans coin orthogonal muré — orthogonalise l'enveloppe ou adosse le pan à deux murs pleins formant le coin qu'il adoucit (mouvement/vision restent orthogonaux, cf. scene.ts WallSide)`);
  const pose = toggleDiagonalWall(s, x, y, side, z);
  return window || appearance
    ? patchWall(pose, x, y, side, z, { ...(window ? { window: true } : {}), ...(shuttered ? { shuttered: true } : {}), ...(appearance ? { appearance } : {}) })
    : pose;
}

/** Pose les murs `murs` : les arêtes orthogonales d'abord, que lisent les pans diagonaux. */
function poserLesMurs(scene: Scene, spec: MapSpec, murs: readonly WallSpec[], cat: Catalogue): Scene {
  let s = scene;
  for (const wall of murs) {
    const { x, y, side, z = 0, appearance } = wall;
    const champs = champsDuMur(spec, s, wall, cat);
    if (estOblique(side)) continue;
    s = setEdgeWall(s, x, y, side, z, wall.door ? 'door' : 'wall');
    if (!(wall.structure || appearance || wall.window || wall.climb || wall.secret || wall.verrous)) continue;
    const c = canonEdge(x, y, side);
    s = patchWall(s, c.x, c.y, c.side, z, { ...champs, ...(appearance ? { appearance } : {}) });
  }
  for (const wall of murs) if (estOblique(wall.side)) s = poserUnPan(s, { ...wall, side: wall.side });
  return s;
}

/** Un combattant posé par un marqueur, et la rencontre qu'il rejoint. */
interface Enrole { enc: string; member: EncounterMember }
const enroler = (id: string, { enc, camp, ai, mount }: BindMember): Enrole =>
  ({ enc, member: { entityId: { id }, ...(camp ? { camp } : {}), ...(ai ? { ai } : {}), ...(mount ? { mount } : {}) } });

/** Pose ce que `bind` attache au marqueur `pos`, étage `etage`, et inscrit à `enroles` le combattant qui en naît. */
function lierUnMarqueur(s: Scene, bind: BindSpec, pos: Pt, etage: number, enroles: Enrole[], cat: Catalogue): Scene {
  if (bind === 'heroStart') return pasteEntity(s, HORS_PROJET, { id: '', kind: 'heroStart', pos }, pos, 0, cat).scene;
  if ('entry' in bind) return { ...s, entryPoints: { ...s.entryPoints, [bind.entry]: { x: pos.x, y: pos.y } } };
  if ('emplacement' in bind) {
    // L'affût prend l'étage de son marqueur : au premier, le chemin de ronde.
    const pose = placeEmplacement(s, HORS_PROJET, bind.emplacement, pos, etage, bind.facing, cat);
    if (!pose) return s;
    if (bind.member) enroles.push(enroler(pose.id, bind.member));
    const arme = bind.crew ? setPosteCrew(pose.scene, pose.id, [bind.crew], cat) : pose.scene;
    return bind.side ? setPosteSide(arme, pose.id, bind.side, cat) : arme;
  }
  const { entity, member } = 'entity' in bind ? bind : { entity: bind, member: undefined };
  const z = entity.z ?? 0;
  const pose = pasteEntity(s, HORS_PROJET, { ...(entity as SceneEntity), id: '', kind: entity.kind ?? 'personnage', pos, ...(z ? { z } : {}) }, pos, z, cat);
  if (member) enroles.push(enroler(pose.id, member));
  return pose.scene;
}

/** Pose les entités écrites, le départ du groupe et ce que `bind` attache aux marqueurs ; rend les combattants enrôlés. */
function peupler(scene: Scene, spec: MapSpec, marqueurs: Releve['marqueurs'], cat: Catalogue): { scene: Scene; enroles: Enrole[] } {
  let s = spec.entities?.length ? { ...scene, entities: [...scene.entities, ...spec.entities] } : scene;
  if (spec.heroStart) {
    const { x, y, z = 0 }: Pt & { z?: number } = Array.isArray(spec.heroStart) ? { x: spec.heroStart[0], y: spec.heroStart[1] } : spec.heroStart;
    s = poserLeDepart(s, { x, y }, z, cat);
  }
  const enroles: Enrole[] = [];
  for (const { char, pos, z } of marqueurs) {
    const bind = spec.bind?.[char];
    if (bind) s = lierUnMarqueur(s, bind, pos, z, enroles, cat);
  }
  return { scene: s, enroles };
}

/** Pose l'assise écrite, qui ne nomme que des ids fixes de `entities` : celui que `bind` fabrique change avec la grille. */
function asseoir(scene: Scene, spec: MapSpec, cat: Catalogue): Scene {
  if (!spec.seatAssignments) return scene;
  const fixes = new Set((spec.entities ?? []).map((e) => e.id));
  const exigerFixe = (id: string, quoi: string) => {
    if (!fixes.has(id)) throw new Error(`buildScene: seatAssignments n'accepte que des ids fixes de \`entities\` — ${quoi} « ${id} » n'y figure pas (un id posé par \`bind\` est généré et change avec la grille)`);
  };
  for (const [decor, places] of Object.entries(spec.seatAssignments)) {
    exigerFixe(decor, 'le décor');
    for (const occupant of Object.values(places)) if (occupant.kind === 'entite') exigerFixe(occupant.entityId.id, "l'occupant");
  }
  const s = { ...scene, seatAssignments: spec.seatAssignments };
  const defauts = seatAssignmentDefects(s, cat);
  if (defauts.length) throw new Error(`buildScene: ${defauts.map((d) => d.message).join(' ; ')}`);
  return s;
}

/** Les zones que dessine le calque `zoneMap` (#782) : par étage, les cases d'une même lettre, dans leur rectangle. */
function zonesDuCalque(spec: MapSpec): SceneEffectZone[] {
  const zones = new Map<string, { char: string; z: number; tiles: { x: number; y: number; z: number }[] }>();
  for (const [cle, dessin] of Object.entries(spec.zoneMap ?? {})) {
    const z = etageDeLaCle(cle);
    for (const [y, rangee] of rowsOf(dessin).entries())
      for (let x = 0; x < rangee.length; x++) {
        const char = rangee[x];
        if (char === ' ' || char === '.') continue;
        if (!spec.zoneLegend?.[char]) throw new Error(`zoneMap: char inconnu « ${char} » (étage ${cle}, ligne ${y})`);
        const zone = zones.get(`${char}|${z}`) ?? { char, z, tiles: [] };
        zones.set(`${char}|${z}`, zone);
        zone.tiles.push({ x, y, z });
      }
  }
  return [...zones.values()].map(({ char, z, tiles }) => {
    const { id, label, presentation } = spec.zoneLegend![char];
    const xs = tiles.map((c) => c.x), ys = tiles.map((c) => c.y);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { id: id ?? `zone-${char}-z${z}`, label, presentation, area: { kind: 'rect', x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 }, tiles, z };
  });
}

/** Pose les points d'entrée, les zones, les déclencheurs et les dialogues du plan. */
function poserLesZones(scene: Scene, spec: MapSpec): Scene {
  let s = scene;
  if (spec.entryPoints) {
    const entryPoints = { ...s.entryPoints };
    for (const [nom, [x, y]] of Object.entries(spec.entryPoints)) entryPoints[nom] = { x, y };
    s = { ...s, entryPoints };
  }
  for (const { rect, places, qualiteDuRepos } of spec.restZones ?? []) {
    const pose = addRestZone(s, rect);
    s = pose.scene;
    if (places || qualiteDuRepos)
      s = { ...s, restZones: (s.restZones ?? []).map((z, i) => (i === pose.idx ? { ...z, ...(places ? { places } : {}), ...(qualiteDuRepos ? { qualiteDuRepos } : {}) } : z)) };
  }
  const zones = [...(spec.effectZones ?? []), ...zonesDuCalque(spec)];
  if (zones.length) s = { ...s, effectZones: [...(s.effectZones ?? []), ...zones] };
  if (spec.triggers?.length) s = { ...s, triggers: [...s.triggers, ...spec.triggers] };
  if (spec.dialogues?.length) s = { ...s, dialogues: [...s.dialogues, ...spec.dialogues] };
  return s;
}

/** Pose les rencontres : leurs ennemis en entités neuves, leurs membres déjà posés, et les `enroles` de `bind`, dont une rencontre
 *  que le plan ne déclare pas naît. */
function poserLesRencontres(s: Scene, spec: MapSpec, enroles: readonly Enrole[]): Scene {
  const entities = [...s.entities], encounters: EncounterDef[] = [];
  const enrolesDe = (id: string) => enroles.filter((b) => b.enc === id).map((b) => b.member);
  for (const { members = [], grappins, deroute, camps, embuscade, enemies = [], ...e } of spec.encounters ?? []) {
    const built = buildEncounter({ ...e, enemies });
    entities.push(...built.entities);
    encounters.push({
      ...built.encounter, members: [...(built.encounter.members ?? []), ...members, ...enrolesDe(e.id)],
      ...(grappins ? { grappins } : {}), ...(deroute ? { deroute } : {}),
      ...(camps ? { camps } : {}), ...(embuscade ? { embuscade } : {}),
    });
  }
  const declarees = new Set(encounters.map((e) => e.id));
  for (const id of new Set(enroles.map((b) => b.enc))) if (!declarees.has(id)) encounters.push({ id, members: enrolesDe(id) });
  return { ...s, entities, encounters };
}

/** Compile un `MapSpec` en `Scene`, ses ids jugés sous `cat` — PUR, rejoue les primitives de `sceneEdit` dans l'ordre
 *  figé (cf. header). */
export function buildScene(spec: MapSpec, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { scene, releve } = lireLeDessin(sceneDeBase(spec, cat), spec, cat);
  let s = scene;
  for (const r of spec.relief ?? []) s = applyRelief(s, r);
  for (const { char, x, y, z } of releve.hauteurs) s = paintHeight(s, { x, y }, spec.elevate![char], 1, z);

  const bande = bandeDe(spec, releve.recettes);
  const batie = poserLesRecettes(s, spec, releve.recettes, bande, cat);
  s = batie.scene;
  if (bande.cases.length) s = { ...s, architecture: [...(s.architecture ?? []), corpsDeLaBande(spec, bande, cat)] };
  s = applyStairs(s, spec, releve.recettes, cat);
  s = poserLesMurs(s, spec, [...releve.murs, ...batie.herses, ...(spec.walls ?? [])], cat);
  if (spec.architecture?.length) s = { ...s, architecture: [...copyArchitecture(spec.architecture), ...(s.architecture ?? [])] };
  if (spec.emprises) s = setSceneEmprises(s, spec.emprises);

  const peuplee = peupler(s, spec, releve.marqueurs, cat);
  s = poserLesZones(asseoir(peuplee.scene, spec, cat), spec);
  s = poserLesRencontres(s, spec, peuplee.enroles);
  if (spec.stations) s = { ...s, stations: spec.stations };

  // Les masses se dérivent (#829) puis se valident (#823) contre le plancher réel, une fois les zones connues.
  if (spec.architecture?.length) {
    s = { ...s, architecture: deriveArchitectureMasses(s, cat) };
    validateBuildingMasses(s, cat);
  }
  validateFloorSupport(s, new Set((spec.knownUnsupportedFloor ?? []).map((c) => `${c.x},${c.y},${c.z}`)), cat);
  assertAuthoredIds(spec, s, cat);
  // La scène compilée passe la porte de tout document de scène (unicité des ids à clé comprise).
  const refus = validerFormeVivante(sceneSchema, s, cat);
  if (refus) throw new Error(rapportDeFautes(`buildScene « ${spec.id} »`, refus.fautes));
  return s;
}

/**
 * Tous les ids de CATALOGUE authorés par un `MapSpec`, validés à la compilation contre `cat` —
 * un id faux ne produirait sinon qu'un `console.warn` DEV au rendu (`noyau/monde/volume/missing.ts`) et la
 * carte se construirait avec une arête sans matière. La garde porte sur TOUTES les sources d'id du
 * spec, jamais sur la seule table la plus récente : `wallLegend` (y compris un char déclaré mais absent
 * de la grille), les arêtes COMPILÉES (`walled`, `walls[]`, diagonales, herses de `cells`),
 * `cells.wall/gate`. Même politique fail-fast que la collision de graines de
 * `zonesFromSeeds` : un plan faux ne se joue pas à moitié.
 */
function assertAuthoredIds(spec: MapSpec, scene: Scene, cat: Catalogue): void {
  const inconnus: { source: string; quoi: string; id: string; catalogue: string }[] = [];
  const structureIds = idsDe('structure', cat);
  const appearanceIds = idsDeLEspaceSous('structureAppearance.json', cat)!;
  // Un MÊME id faux est atteint par plusieurs sources (le char de `wallLegend` ET chacune des arêtes
  // qu'il a posées) : une faute = UNE ligne, nommée par la source la PLUS PROCHE de l'auteur — les
  // tables du spec sont parcourues avant les arêtes compilées.
  const vus = new Set<string>();
  const signale = (quoi: string, id: string, catalogue: string, source: string) => {
    const cle = `${quoi} « ${id} »`;
    if (vus.has(cle)) return;
    vus.add(cle);
    inconnus.push({ source, quoi, id, catalogue });
  };
  const structure = (id: string | undefined, source: string) => {
    if (id !== undefined && !structureIds.has(id)) signale('structure', id, 'structures.json', source);
  };
  const appearance = (id: string | undefined, source: string) => {
    if (id !== undefined && !appearanceIds.has(id)) signale('apparence', id, 'structureAppearance.json', source);
  };
  for (const [ch, overlay] of Object.entries(spec.wallLegend ?? {})) {
    structure(overlay.structure, `wallLegend['${ch}']`);
    appearance(overlay.appearance, `wallLegend['${ch}']`);
  }
  for (const seg of scene.walls ?? []) {
    for (const [juger, id] of [[structure, seg.structure], [appearance, seg.appearance]] as const) juger(id, `arête (${seg.x},${seg.y},${seg.side}) z${seg.z ?? 0}`);
  }
  for (const [ch, rec] of Object.entries(spec.cells ?? {})) {
    appearance(rec.wall?.structure, `cells.${ch}.wall.structure`); // apparence de façade (cf. `CellRecipe`)
    structure(rec.gate?.structure, `cells.${ch}.gate.structure`);
  }
  if (inconnus.length)
    throw new Error(
      `buildScene « ${spec.id} » : id(s) de catalogue inconnu(s) —\n  ` +
        inconnus.map((e) => `${e.source} : ${e.quoi} « ${e.id} » absent(e) de ${e.catalogue}`).join('\n  '),
    );
}

/** Arène dégagée + point de départ des héros. Preset MINCE
 *  au-dessus de `buildScene` (headless-editor) : 16×10, départ à gauche-milieu, terrain par défaut de `buildScene`. */
export function arena(opts: {
  id: string;
  label: string;
  w?: number;
  h?: number;
  terrain?: Terrain;
  heroStart?: { x: number; y: number };
}, cat: Catalogue = catalogueDuProcessus()): Scene {
  const w = opts.w ?? 16;
  const h = opts.h ?? 10;
  const hs = opts.heroStart ?? { x: 2, y: Math.floor(h / 2) };
  return buildScene({
    id: opts.id,
    label: opts.label,
    desc: 'Arène de test.',
    size: [w, h],
    terrain: opts.terrain,
    heroStart: [hs.x, hs.y],
  }, cat);
}
