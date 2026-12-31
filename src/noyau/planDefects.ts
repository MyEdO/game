/**
 * Détection PURE des défauts de plan d'une Scène compilée (`buildScene`, ou la Scène d'un projet
 * exporté) — jamais de l'ASCII source. Module PARTAGÉ : consommé par la CLI `scripts/map/check.mts`
 * ET par `validateScene` (donc par l'éditeur de scène) — une seule implémentation, un seul verdict,
 * un seul texte de message.
 */
import { canonEdge, champsDuPlan, heightAt, isDescriptiveZone, porteAuteur, solPraticable, type Scene, type SceneEffectZone } from './monde/scene';
import { aretesA } from './monde/wallIndex';
import { defautDeSuspension, type DefautDeSuspension } from './fallMove';
import { sceneZoneTiles } from './monde/zones';
import { isRoomZone, roomTiles } from './monde/rooms';
import { estAbsent, terrainAbsent, terrainSolidHeightM, terrainWalkable, tousLesTerrains } from './monde/terrain';
import { gradeBetween, METRES_PER_LEVEL } from './monde/relief';
import { memoByRef, memoByRefDeps } from './monde/sceneMemo';
import type { CellSide } from './monde/scene';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { edgeKey, facadeFeatureViz } from './monde/facades';
import { cretesDesFacades } from './monde/volume/creneaux';
import { facadeStructureAppearance } from './monde/volume/structures';
import { sommetDuPignon } from './monde/volume/toits';

/** Terrains BÂTIS : ceux dont l'entrée porte `built` (`TerrainDef.built`) — surface construite qui PORTE
 *  l'étage posé dessus (plancher, dallage, pavage, bloc de maçonnerie). LU au dataset à l'appel : une
 *  entrée retouchée à l'atelier change le verdict d'audit sans rechargement. */
export const builtTerrains = (cat: Catalogue = catalogueDuProcessus()): Set<string> => new Set(tousLesTerrains(cat).filter((t) => t.built).map((t) => t.id));

/** Sols NUS = complément de `builtTerrains()` sur le dataset des terrains (famille 5, toutes cartes) :
 *  sol naturel (`herbe`, `terre`, `route`, `sable`…) comme la tuile ABSENTE (rien du tout). Un terrain déposé
 *  demain sans `built` tombe donc ICI, et un étage posé dessus se signale au lieu de passer en silence. */
export const groundTerrains = (cat: Catalogue = catalogueDuProcessus()): Set<string> => new Set(tousLesTerrains(cat).filter((t) => !t.built).map((t) => t.id));

/** Terrain d'une case pour l'AUDIT DE PLAN : hors bornes et étage absent y valent la tuile ABSENTE
 *  (`terrainAbsent`) — un plan n'a rien à auditer là où rien n'est bâti. Lecture distincte de
 *  `tileAt`, qui rend le terrain du BORD DU MONDE hors grille (#1789). */
export function terrainAt(scene: Pick<Scene, 'dimensions' | 'layers'>, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): string {
  if (x < 0 || y < 0 || x >= scene.dimensions.w || y >= scene.dimensions.h) return terrainAbsent(cat);
  const layer = scene.layers.find((l) => l.z === z);
  if (!layer) return terrainAbsent(cat);
  return layer.tiles[y * scene.dimensions.w + x];
}

/** Étages présents dans la Scène, triés (z croissant). */
export function scenesZ(scene: Scene): number[] {
  return [...new Set(scene.layers.map((l) => l.z))].sort((a, b) => a - b);
}

/** Un mur (plein, porte ou structure) existe-t-il sur cette arête, à cet étage ? Lu à l'index d'arêtes (`aretesA`). */
function edgeExists(scene: Pick<Scene, 'walls'>, x: number, y: number, side: CellSide, z: number): boolean {
  const c = canonEdge(x, y, side);
  return aretesA(scene, c.x, c.y, c.side, z).length > 0;
}

/** Les zones du PLAN de la scène, sujet des familles de zone : ses zones descriptives (`isDescriptiveZone`) dites
 *  intérieures ou extérieures (`presentation`) ; un lieu nommé sans présentation (`lieuxDuPlateau`) n'en est pas. */
export function descriptiveZones(scene: Scene): SceneEffectZone[] {
  return (scene.effectZones ?? []).filter((z) => isDescriptiveZone(z) && z.presentation !== undefined);
}

/** Index `x,y,z → zone DESCRIPTIVE` pour tout étage — lookup O(1). Se calcule une fois par scène et se
 *  passe aux audits qui en dépendent (`scenePlanDefects`) : l'éditeur revalide à chaque frappe. */
function descriptiveZoneIndex(scene: Scene): Map<string, SceneEffectZone> {
  const index = new Map<string, SceneEffectZone>();
  for (const zone of descriptiveZones(scene)) {
    for (const tile of sceneZoneTiles(zone)) index.set(`${tile.x},${tile.y},${tile.z ?? zone.z ?? 0}`, zone);
  }
  return index;
}

export type PlanDefectFamily =
  | 'facade-decalee' | 'mur-manquant' | 'etage-sur-exterior'
  | 'case-sans-zone' | 'etage-sans-appui'
  | 'zone-hors-bati' | 'zone-debordante'
  | 'enceinte-au-bord' | 'mur-arrete-au-bord' | 'mur-en-impasse' | 'porte-orpheline' | 'porte-sur-relief' | 'suspension-hors-saut'
  | 'faitage-hors-pignon' | 'couronne-sans-denivele';

/** OÙ se corrige le défaut — l'éditeur en fait une sélection, le CLI une coordonnée. */
export type PlanDefectAt =
  | { kind: 'cell'; x: number; y: number; z: number }
  | { kind: 'edge'; x: number; y: number; side: CellSide; z: number }
  /** `tiles` = les cases FAUTIVES du défaut, à allumer d'un bloc sur la carte (l'éditeur sélectionne
   *  la zone par `zoneId`, et met en évidence exactement ces cases-là). */
  | { kind: 'zone'; zoneId: string; z: number; tiles: { x: number; y: number; z: number }[] };

/** Cases à ALLUMER pour un défaut de plan : celles que le défaut lui-même désigne — une zone porte ses
 *  cases FAUTIVES (`PlanDefectAt`), qui se comptent souvent par dizaines. PURE : l'éditeur les met en
 *  évidence, la vue les fait défiler, aucun consommateur n'a à monter un composant pour ça. */
export function planFocusTiles(at: PlanDefectAt): { x: number; y: number; z: number }[] {
  return at.kind === 'zone' ? at.tiles : [{ x: at.x, y: at.y, z: at.z }];
}

/** IDENTITÉ d'un défaut de plan : sa famille et l'endroit visé — JAMAIS ses cases, qui décroissent à
 *  mesure qu'on le corrige. C'est par elle qu'on retrouve le MÊME défaut dans des avertissements frais. */
export function planDefectKey(plan: { family: PlanDefectFamily; at: PlanDefectAt }): string {
  const at = plan.at;
  const place =
    at.kind === 'zone' ? `zone:${at.zoneId}`
      : at.kind === 'edge' ? `edge:${at.x}:${at.y}:${at.side}`
        : `cell:${at.x}:${at.y}`;
  return `${plan.family}|${place}|z${at.z}`;
}

/** Cases FRAÎCHES du défaut suivi : `null` si plus aucun avertissement ne le porte (il est corrigé). */
export function planFocusAt(warnings: readonly { plan?: { family: PlanDefectFamily; at: PlanDefectAt } }[], key: string | null): PlanDefectAt | null {
  if (!key) return null;
  for (const w of warnings) if (w.plan && planDefectKey(w.plan) === key) return w.plan.at;
  return null;
}

export interface PlanDefect {
  family: PlanDefectFamily;
  at: PlanDefectAt;
  /** Grille à corriger (le CLI la cite) : 'walled' = grille de murs, 'zone' = zoneMap. */
  grid: 'walled' | 'zone';
  /** Phrase d'AUTEUR en français, autoportante. */
  message: string;
}

export interface PlanDefectFamilyDef {
  id: PlanDefectFamily;
  /** Titre de rubrique en français d'auteur, SANS numéro (le CLI numérote depuis ce registre). */
  title: string;
  /** SUJET du scan : `floorPair` = une dalle d'étage contre l'étage du dessous (`floorPairs` — sans
   *  second étage, la famille n'a rien à regarder) ; `zone` = les zones déclarées, de plain-pied comprises ;
   *  `floor` = la grille de MURS d'un étage, seule (aucune zone, aucun second étage requis) ; `bati` = l'architecture
   *  authorée (façades et nappes de toit). */
  scope: 'floorPair' | 'zone' | 'floor' | 'bati';
  /** Ce que vaut le défaut à la validation (`validateScene`) : une erreur, ou un avertissement. */
  level: 'error' | 'warn';
}

/** Registre des familles — ORDRE de rapport, source unique des titres et du sujet de chacune. */
export const PLAN_DEFECT_FAMILIES: readonly PlanDefectFamilyDef[] = [
  { id: 'facade-decalee', title: 'Façade décalée entre étages', scope: 'floorPair', level: 'warn' },
  { id: 'mur-manquant', title: 'Mur manquant sur un périmètre', scope: 'floorPair', level: 'warn' },
  { id: 'etage-sur-exterior', title: 'Étage au-dessus du dehors', scope: 'floorPair', level: 'warn' },
  { id: 'case-sans-zone', title: 'Case sans pièce', scope: 'floorPair', level: 'warn' },
  { id: 'etage-sans-appui', title: 'Étage sans appui', scope: 'floorPair', level: 'warn' },
  { id: 'zone-hors-bati', title: 'Zone hors des murs', scope: 'zone', level: 'warn' },
  { id: 'zone-debordante', title: 'Zone débordant de la pièce', scope: 'zone', level: 'warn' },
  { id: 'enceinte-au-bord', title: 'Enceinte collée au bord de la carte', scope: 'floor', level: 'warn' },
  { id: 'mur-arrete-au-bord', title: 'Mur arrêté sur le bord de la carte', scope: 'floor', level: 'warn' },
  { id: 'mur-en-impasse', title: 'Mur en impasse à l’intérieur de la carte', scope: 'floor', level: 'warn' },
  { id: 'porte-orpheline', title: 'Porte posée sur une arête isolée', scope: 'floor', level: 'warn' },
  { id: 'suspension-hors-saut', title: 'Hauteur de suspension qu’aucun saut n’offre', scope: 'floor', level: 'warn' },
  { id: 'faitage-hors-pignon', title: 'Ornement de faîte hors d’un pignon', scope: 'bati', level: 'warn' },
  { id: 'couronne-sans-denivele', title: 'Façade couronnée sans dénivelé', scope: 'bati', level: 'warn' },
  { id: 'porte-sur-relief', title: 'Porte posée sur un relief plein', scope: 'floor', level: 'error' },
];

/** Familles scannées par PAIRE d'étages (`floorPairs`) — les familles de zone et celles de grille de
 *  murs en sont exclues : une scène de plain-pied a des zones et des murs, donc un sujet. */
export type FloorPairFamily = Exclude<PlanDefectFamily, 'zone-hors-bati' | 'zone-debordante' | 'enceinte-au-bord' | 'mur-arrete-au-bord' | 'mur-en-impasse' | 'porte-orpheline' | 'porte-sur-relief' | 'suspension-hors-saut'>;

export interface Defect {
  family: FloorPairFamily;
  /** Étage/case de la GRILLE à corriger (pas forcément l'étage `above` du scan). */
  grid: 'walled';
  z: number;
  x: number;
  y: number;
  side?: CellSide;
  message: string;
}

interface ZoneDefect {
  family: 'etage-sur-exterior' | 'case-sans-zone';
  grid: 'walled' | 'zone';
  z: number;
  x: number;
  y: number;
  message: string;
}

interface Tremie {
  x: number;
  y: number;
  z: number;
  legitimate: boolean;
  detail: string;
}

const isFloor = (scene: Scene, x: number, y: number, z: number, cat: Catalogue) => !estAbsent(terrainAt(scene, x, y, z, cat), cat);

/** 4-voisinage d'une case — foyer unique des parcours de grille de ce module. */
const NEIGHBORS4: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** 8-voisinage — le CONTACT d'une case avec le bâti, par un côté ou par un coin (`supportedFloorCells`). */
const NEIGHBORS8: readonly (readonly [number, number])[] = [...NEIGHBORS4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Composante connexe de vide (à l'étage `z`) qui ATTEINT le bord de la grille — donc communique avec le
 *  dehors véritable — par opposition à une poche de vide ENCERCLÉE par la dalle bâtie (trémie/mezzanine,
 *  garde-corps de galerie sur un vide central). Critère GÉOMÉTRIQUE, ne dépend d'aucune zone déclarée :
 *  marche même sans `zoneMap` (#823 défaut 1), et tranche par la seule géométrie le vide au-dessus d'une
 *  annexe de plain-pied — il rejoint le dehors, donc EXIGE un mur, quelle que soit la présentation
 *  `interior`/`exterior` de la zone du dessous — contre un puits interne, qui n'en exige aucun. */
function exteriorVoidCells(scene: Scene, z: number, cat: Catalogue): Set<string> {
  const { w, h } = scene.dimensions;
  const isVide = (x: number, y: number) => estAbsent(terrainAt(scene, x, y, z, cat), cat);
  const visited = new Set<string>();
  const exterior = new Set<string>();
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      const key0 = `${x0},${y0}`;
      if (visited.has(key0) || !isVide(x0, y0)) continue;
      const stack: [number, number][] = [[x0, y0]];
      const comp: [number, number][] = [];
      visited.add(key0);
      let touchesBorder = false;
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        comp.push([cx, cy]);
        if (cx === 0 || cy === 0 || cx === w - 1 || cy === h - 1) touchesBorder = true;
        for (const [dx, dy] of NEIGHBORS4) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) { touchesBorder = true; continue; }
          const nk = `${nx},${ny}`;
          if (visited.has(nk) || !isVide(nx, ny)) continue;
          visited.add(nk);
          stack.push([nx, ny]);
        }
      }
      if (touchesBorder) for (const [cx, cy] of comp) exterior.add(`${cx},${cy}`);
    }
  }
  return exterior;
}

const NEIGHBOR_EDGE: Record<CellSide, { x: number; y: number }> = { O: { x: -1, y: 0 }, E: { x: 1, y: 0 }, N: { x: 0, y: -1 }, S: { x: 0, y: 1 } };

/** Les quatre côtés d'une case, dans l'ordre du rapport — foyer unique des balayages d'arêtes. */
const SIDES4: readonly CellSide[] = ['N', 'E', 'S', 'O'];

/** Cases À L'AIR LIBRE d'un étage : remplissage depuis le HORS-GRILLE, avec pour SEULE barrière une
 *  arête MURÉE (`edgeExists` : mur plein, porte, structure, arête grimpable — la géométrie du plan).
 *  Le complément = les cases ENCLOSES, celles qu'une boucle fermée de murs sépare du dehors.
 *
 *  La barrière est l'EXISTENCE du segment, jamais son état : une porte — ouverte, fermée, condamnée —
 *  ferme le périmètre comme un mur, sinon une pièce cesserait d'être une pièce à l'instant où l'on en
 *  pousse la porte. Ce que le passage franchit (`wallIsOpen`) et ce qui délimite un intérieur sont deux
 *  questions distinctes.
 *
 *  Distinct de `exteriorVoidCells`, qui inonde le VIDE d'un étage (les cases sans dalle) et ignore les
 *  murs : là c'est le SURPLOMB d'une dalle qui est en cause, ici l'ENCLOSURE d'une pièce. */
export function outdoorCells(scene: Pick<Scene, 'dimensions' | 'walls'>, z: number): Set<string> {
  const { w, h } = scene.dimensions;
  const outdoor = new Set<string>();
  const stack: [number, number][] = [];
  const push = (x: number, y: number) => {
    const key = `${x},${y}`;
    if (outdoor.has(key)) return;
    outdoor.add(key);
    stack.push([x, y]);
  };
  // GRAINES : les cases de bord que rien ne sépare du hors-grille (le dehors véritable).
  for (let x = 0; x < w; x++) {
    if (!edgeExists(scene, x, 0, 'N', z)) push(x, 0);
    if (!edgeExists(scene, x, h - 1, 'S', z)) push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    if (!edgeExists(scene, 0, y, 'O', z)) push(0, y);
    if (!edgeExists(scene, w - 1, y, 'E', z)) push(w - 1, y);
  }
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    for (const side of SIDES4) {
      const nb = NEIGHBOR_EDGE[side];
      const nx = cx + nb.x;
      const ny = cy + nb.y;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (edgeExists(scene, cx, cy, side, z)) continue;
      push(nx, ny);
    }
  }
  return outdoor;
}

/** `(x,y,z) → la case est-elle à l'air libre ?` — un seul remplissage par étage, mémoïsé : les zones
 *  d'une scène se jugent toutes contre le même plan. */
export function outdoorLookup(scene: Scene): (x: number, y: number, z: number) => boolean {
  const byZ = new Map<number, Set<string>>();
  return (x, y, z) => {
    let cells = byZ.get(z);
    if (!cells) {
      cells = outdoorCells(scene, z);
      byZ.set(z, cells);
    }
    return cells.has(`${x},${y}`);
  };
}

/** Cache par SCÈNE (`memoByRef`, patron canonique unique) des cellules INTÉRIEURES déjà dérivées,
 *  indexées par étage — une scène immuable ne recalcule jamais deux fois le même étage. */
const interiorCellsByScene = memoByRef((_scene: Pick<Scene, 'dimensions' | 'effectZones' | 'walls'>) => new Map<number, ReadonlySet<string>>());

/** Cellules INTÉRIEURES d'un étage — LA source unique de « où est le bâtiment » (#881), consommée par
 *  la toiture (`realFloorAt`, `sceneEdit/toitures.ts`) et par l'enveloppe de rendu (`envelopeEdgesOf`).
 *
 *  `intérieur(z) = CLOS(z) (complément de `outdoorCells`) privé des cases déclarées `presentation:
 *  'exterior'` à cet étage.` L'ENCLOSURE SEULE (une boucle fermée de murs) NE SUFFIT PAS : une enceinte
 *  close n'est pas un bâtiment couvert. Mesuré sur un paquet livré (#881, la propriété entière
 *  est ceinte d'un mur d'enceinte) :
 *   rez    clos 1066 − exterior 472 = 594   (l'auteur avait déclaré 593 `interior` ; écart de 1 case
 *          dérivée sans déclaration, (10,36))
 *   étage  clos  430 − exterior  44 = 386   (l'auteur avait déclaré 373 `interior` ; écart de 13 cases
 *          dérivées sans déclaration — EXACTEMENT ses deux volées d'escalier, qui n'ont aujourd'hui
 *          aucune zone et se faisaient pousser un toit parasite)
 *  Zéro perte aux deux niveaux : sans le filtre `exterior`, les deux cours, le passage couvert et le
 *  potager (472 cases au rez) recevraient une toiture. Le sens de l'authoring s'INVERSE : l'auteur ne
 *  déclare plus le bâtiment (déjà tracé en murs), il déclare seulement ce qui est à ciel ouvert. */
export function interiorCells(scene: Pick<Scene, 'dimensions' | 'effectZones' | 'walls'>, z: number): ReadonlySet<string> {
  const byZ = interiorCellsByScene(scene);
  const cached = byZ.get(z);
  if (cached) return cached;
  const outdoor = outdoorCells(scene, z);
  const exterior = new Set<string>();
  for (const zone of scene.effectZones ?? []) {
    if (zone.presentation !== 'exterior' || (zone.z ?? 0) !== z) continue;
    for (const tile of sceneZoneTiles(zone)) exterior.add(`${tile.x},${tile.y}`);
  }
  const { w, h } = scene.dimensions;
  const out = new Set<string>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const key = `${x},${y}`;
      if (!outdoor.has(key) && !exterior.has(key)) out.add(key);
    }
  byZ.set(z, out);
  return out;
}

const SHIFT: Record<CellSide, [number, number][]> = {
  O: [[-1, 0], [1, 0]],
  E: [[-1, 0], [1, 0]],
  N: [[0, -1], [0, 1]],
  S: [[0, -1], [0, 1]],
};

/** Cases de VOLÉE de `belowZ` : marches dont les cotes montent par crans franchissables (`STEP_MAX_M`,
 *  `relief.ts`) jusqu'au niveau du plancher de `aboveZ` (`METRES_PER_LEVEL` par étage). Le vide de
 *  `aboveZ` posé au-dessus d'une telle marche est une TRÉMIE — l'ouverture par laquelle on monte —,
 *  jamais un « bâti dans le vide ». La case de `aboveZ` doit être vide : MÊME invariant que le plan de
 *  volée de l'éditeur (`stairFlight.ts`, refus « trémie bouchée »). Le seuil de cran vient de
 *  `gradeBetween` — foyer unique, aucune copie ici. */
export function stairFlightCells(scene: Pick<Scene, 'dimensions' | 'layers'>, belowZ: number, aboveZ: number, cat: Catalogue = catalogueDuProcessus()): Set<string> {
  const baseBelow = belowZ * METRES_PER_LEVEL;
  const floorAbove = aboveZ * METRES_PER_LEVEL;
  const { w, h } = scene.dimensions;
  const eligible = (x: number, y: number): boolean =>
    !estAbsent(terrainAt(scene, x, y, belowZ, cat), cat)
    && estAbsent(terrainAt(scene, x, y, aboveZ, cat), cat)
    && heightAt(scene, x, y, belowZ) > baseBelow + 1e-6;

  const cells = new Set<string>();
  const queue: [number, number][] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // GRAINE : le sommet de la volée affleure le plancher du dessus.
      if (!eligible(x, y) || Math.abs(heightAt(scene, x, y, belowZ) - floorAbove) > 1e-6) continue;
      cells.add(`${x},${y}`);
      queue.push([x, y]);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const [cx, cy] = queue[i];
    const hCur = heightAt(scene, cx, cy, belowZ);
    for (const [dx, dy] of NEIGHBORS4) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (cells.has(key) || !eligible(nx, ny)) continue;
      if (gradeBetween(hCur, heightAt(scene, nx, ny, belowZ)) === 'cliff') continue;
      cells.add(key);
      queue.push([nx, ny]);
    }
  }
  return cells;
}

/** Familles 1 (façade décalée) et 2 (mur manquant) — arêtes du périmètre bâti de `aboveZ` dont le vide de
 *  l'autre côté (au MÊME étage `aboveZ`) communique avec le dehors véritable (`exteriorVoidCells`). Refuse
 *  de rendre un verdict sans AUCUNE zone descriptive déclarée (ceinture, symétrique à `auditZoneCoverage`
 *  ci-dessous) : un heuristique géométrique non corroboré par la moindre donnée d'auteur reste un pari —
 *  un faux positif est pire qu'un défaut raté. `applyFilter=false` reproduit le faux positif mesuré sans
 *  le filtre (garde de non-régression, `check.test.ts`). Le vide surplombant une marche de volée
 *  (`stairFlightCells`) est une trémie : aucune de ces deux familles ne s'y prononce. */
export function auditFacade(
  scene: Scene,
  aboveZ: number,
  belowZ: number,
  applyFilter = true,
  zoneIndex: Map<string, SceneEffectZone> = descriptiveZoneIndex(scene),
  cat: Catalogue = catalogueDuProcessus(),
): Defect[] {
  if (zoneIndex.size === 0) return [];
  const exterior = exteriorVoidCells(scene, aboveZ, cat);
  const flight = stairFlightCells(scene, belowZ, aboveZ, cat);
  const outside = (x: number, y: number) => {
    const { w, h } = scene.dimensions;
    if (x < 0 || y < 0 || x >= w || y >= h) return true;
    return exterior.has(`${x},${y}`);
  };
  const out: Defect[] = [];
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      if (!isFloor(scene, x, y, aboveZ, cat)) continue;
      for (const side of SIDES4) {
        const nb = NEIGHBOR_EDGE[side];
        const ax = x + nb.x;
        const ay = y + nb.y;
        if (isFloor(scene, ax, ay, aboveZ, cat)) continue; // arête interne à la dalle
        if (flight.has(`${ax},${ay}`)) continue; // trémie d'une volée de relief (`stairFlightCells`)
        if (applyFilter && !outside(ax, ay)) continue; // vide encerclé par la dalle → écarté
        const hasAbove = edgeExists(scene, x, y, side, aboveZ);
        if (!hasAbove) {
          out.push({ family: 'mur-manquant', grid: 'walled', z: aboveZ, x, y, side, message: `Mur manquant — l'étage ${aboveZ} s'arrête dans le vide à l'arête ${side} de (${x},${y}) : ferme le périmètre, ou retire cette case de plancher.` });
          continue;
        }
        if (edgeExists(scene, x, y, side, belowZ)) continue; // aligné sur le mur du dessous
        const shifted = SHIFT[side].some(([dx, dy]) => edgeExists(scene, x + dx, y + dy, side, belowZ));
        if (shifted) out.push({ family: 'facade-decalee', grid: 'walled', z: aboveZ, x, y, side, message: `Façade décalée — le mur ${side} de (${x},${y}) à l'étage ${aboveZ} ne tombe pas sur le mur du dessous.` });
      }
    }
  }
  return out;
}

/** Cases de la dalle d'étage `aboveZ` qui PORTENT — critère STRUCTUREL : ce qui reprend la charge, pas
 *  une distance. Trois façons de porter, et seulement trois :
 *  - APPUI DIRECT — le dessous est bâti (`builtTerrains()`) ;
 *  - LINTEAU — le long d'un axe (x ou y), la case atteint un appui direct des DEUX côtés sans quitter
 *    la dalle : arche, pont, porte cochère qui enjambe la voie des calèches (`mapSpec.ts`, recette
 *    `gate`). Une travée reprise à ses deux bouts n'a pas de portée à borner ;
 *  - ENCORBELLEMENT — un surplomb porté d'un seul côté ne se PROPAGE pas : le groupe de cases en
 *    surplomb (composante connexe des cases ni directes ni en linteau) ne tient que si CHACUNE de ses
 *    cases est AU CONTACT du bâti du dessous — par un côté ou par un coin (`NEIGHBORS8`), sans quoi le
 *    centre d'une travée portée par quatre piliers d'angle passerait pour un porte-à-faux. Dès qu'une
 *    case du groupe pend derrière une autre, le groupe entier est un porte-à-faux, et chacune de ses
 *    cases se signale.
 *  Aucun seuil : le verdict ne dépend d'aucune échelle métrique de Scène (`metresPerTile`) ni d'aucune
 *  valeur à régler. Calculé une fois par paire d'étages, partagé par les familles 3 et 5. */
export function supportedFloorCells(scene: Scene, aboveZ: number, belowZ: number, cat: Catalogue = catalogueDuProcessus()): Set<string> {
  const { w, h } = scene.dimensions;
  const inSlab = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && isFloor(scene, x, y, aboveZ, cat);
  const batis = builtTerrains(cat);
  const builtBelow = (x: number, y: number) => batis.has(terrainAt(scene, x, y, belowZ, cat));
  const slab: [number, number][] = [];
  const direct = new Set<string>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inSlab(x, y)) continue;
      slab.push([x, y]);
      if (builtBelow(x, y)) direct.add(`${x},${y}`);
    }
  }

  /** Un appui direct est-il atteint en filant dans cette direction sans quitter la dalle ? */
  const bearingTowards = (x: number, y: number, dx: number, dy: number): boolean => {
    for (let nx = x + dx, ny = y + dy; inSlab(nx, ny); nx += dx, ny += dy) if (direct.has(`${nx},${ny}`)) return true;
    return false;
  };
  const spanned = (x: number, y: number): boolean =>
    (bearingTowards(x, y, 1, 0) && bearingTowards(x, y, -1, 0))
    || (bearingTowards(x, y, 0, 1) && bearingTowards(x, y, 0, -1));

  const supported = new Set(direct);
  const overhang: [number, number][] = [];
  for (const [x, y] of slab) {
    const key = `${x},${y}`;
    if (supported.has(key)) continue;
    if (spanned(x, y)) supported.add(key);
    else overhang.push([x, y]);
  }

  const pending = new Set(overhang.map(([x, y]) => `${x},${y}`));
  const touchesBuilt = (x: number, y: number) => NEIGHBORS8.some(([dx, dy]) => builtBelow(x + dx, y + dy));
  const seen = new Set<string>();
  for (const [x0, y0] of overhang) {
    const key0 = `${x0},${y0}`;
    if (seen.has(key0)) continue;
    seen.add(key0);
    const stack: [number, number][] = [[x0, y0]];
    const group: [number, number][] = [];
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      group.push([cx, cy]);
      for (const [dx, dy] of NEIGHBORS4) {
        const nk = `${cx + dx},${cy + dy}`;
        if (seen.has(nk) || !pending.has(nk)) continue;
        seen.add(nk);
        stack.push([cx + dx, cy + dy]);
      }
    }
    if (group.every(([x, y]) => touchesBuilt(x, y))) for (const [x, y] of group) supported.add(`${x},${y}`);
  }
  return supported;
}

/** Familles 3 (étage au-dessus d'une zone exterior) et 4 (case sans zone déclarée) — scan des cases de
 *  la dalle d'étage `aboveZ` contre la zone descriptive déclarée à `belowZ`. Vide si la carte n'authore
 *  aucun `zoneMap`/`zoneLegend` (rien à contredire). La famille 3 ne se prononce que sur une case que
 *  rien ne porte (`supportedFloorCells`) : un balcon, un encorbellement au contact du bâti, une galerie
 *  reprise de part et d'autre surplombent légitimement une zone `exterior`. La famille 4 reste par case : une case
 *  recouverte sans zone déclarée manque de donnée d'auteur, appui ou pas. */
export function auditZoneCoverage(
  scene: Scene,
  aboveZ: number,
  belowZ: number,
  zoneIndex: Map<string, SceneEffectZone> = descriptiveZoneIndex(scene),
  supported: ReadonlySet<string> | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ZoneDefect[] {
  if (zoneIndex.size === 0) return [];
  const appuis = supported ?? supportedFloorCells(scene, aboveZ, belowZ, cat);
  const out: ZoneDefect[] = [];
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      if (!isFloor(scene, x, y, aboveZ, cat)) continue;
      const zone = zoneIndex.get(`${x},${y},${belowZ}`);
      if (!zone) {
        out.push({ family: 'case-sans-zone', grid: 'zone', z: belowZ, x, y, message: `Case sans pièce — (${x},${y}) est recouverte par l'étage ${aboveZ} mais n'appartient à aucune zone : rattache-la à une pièce en peignant l'emprise de la zone voulue sur elle, ou crée la pièce qui manque.` });
      } else if (zone.presentation === 'exterior' && !appuis.has(`${x},${y}`)) {
        out.push({ family: 'etage-sur-exterior', grid: 'walled', z: aboveZ, x, y, message: `Étage au-dessus du dehors — (${x},${y}) porte un plancher à l'étage ${aboveZ} au-dessus de « ${zone.label} », déclarée en extérieur, sans rien qui le porte : ni repris des deux côtés par du bâti (linteau, arche, porte cochère), ni au contact du bâti (encorbellement). Pose un appui bâti sous ce surplomb, ou retire cette case de plancher.` });
      }
    }
  }
  return out;
}

/** Famille 5 — case d'étage dont le dessous est du sol NU (`groundTerrains`) et que rien ne PORTE
 *  (`supportedFloorCells`) : elle flotte. Une travée qui enjambe un chemin de calèches, reprise par du
 *  bâti de part et d'autre, n'est pas un défaut, quelle que soit la largeur du passage. */
export function auditUnsupportedFloor(
  scene: Scene,
  aboveZ: number,
  belowZ: number,
  groundTerrains: ReadonlySet<string>,
  supported: ReadonlySet<string> | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Defect[] {
  const appuis = supported ?? supportedFloorCells(scene, aboveZ, belowZ, cat);
  const out: Defect[] = [];
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      if (!isFloor(scene, x, y, aboveZ, cat) || appuis.has(`${x},${y}`)) continue;
      const below = terrainAt(scene, x, y, belowZ, cat);
      if (groundTerrains.has(below)) out.push({ family: 'etage-sans-appui', grid: 'walled', z: aboveZ, x, y, message: `Étage sans appui — (${x},${y}) porte un plancher à l'étage ${aboveZ} au-dessus de « ${below} », sans rien qui le porte : ni repris des deux côtés par du bâti (linteau, arche, porte cochère), ni au contact du bâti (encorbellement). Pose un appui bâti sous ce surplomb, ou retire cette case de plancher.` });
    }
  }
  return out;
}

/** Cases d'une zone qui ne sont PAS des cases de PIÈCE — celles à retailler, à refermer ou à doter d'un
 *  sol. Une pièce, c'est un SOL sous une ENCLOSURE : la case porte un plancher au sens large (`isFloor` —
 *  n'importe quel terrain plutôt que le vide) ET les murs la séparent du dehors (`outdoorLookup`). Le
 *  MATÉRIAU du sol n'entre pas dans le verdict : une forge, des écuries, une brasserie ont un sol de
 *  terre battue, un passage couvert est une route qui passe sous le bâtiment. La trémie close d'une volée
 *  (`stairFlightCells`) est de la pièce qu'elle perce. */
export function zoneOutsideBuildingTiles(
  scene: Scene,
  zone: SceneEffectZone,
  outdoor: (x: number, y: number, z: number) => boolean = outdoorLookup(scene),
  cat: Catalogue = catalogueDuProcessus(),
  tremie: (x: number, y: number, z: number) => boolean = tremieLookup(scene, cat),
): { x: number; y: number; z: number }[] {
  const z = zone.z ?? 0;
  return roomTiles(zone)
    .map((t) => ({ x: t.x, y: t.y, z }))
    .filter((t) => outdoor(t.x, t.y, t.z) || (!isFloor(scene, t.x, t.y, t.z, cat) && !tremie(t.x, t.y, t.z)));
}

/** `(x,y,z) → la case est-elle la trémie d'une volée montée de l'étage du dessous (`stairFlightCells`) ?`, un seul
 *  parcours par étage. */
function tremieLookup(scene: Scene, cat: Catalogue = catalogueDuProcessus()): (x: number, y: number, z: number) => boolean {
  const byZ = new Map<number, Set<string>>();
  const dessous = new Map(floorPairs(scene));
  return (x, y, z) => {
    const belowZ = dessous.get(z);
    if (belowZ === undefined) return false;
    let cells = byZ.get(z);
    if (!cells) {
      cells = stairFlightCells(scene, belowZ, z, cat);
      byZ.set(z, cells);
    }
    return cells.has(`${x},${y}`);
  };
}

/** Familles 6 et 7 — la zone de pièce tient-elle DANS le bâtiment ? Sujet : les seules zones descriptives
 *  déclarées `interior` ; une zone `exterior` (cour, jardin) est faite pour être à ciel ouvert, elle n'a
 *  rien à refermer. Indépendante de `floorPairs` : une scène de plain-pied a des zones, donc un verdict.
 *  Le défaut porte ses cases fautives (`at.tiles`) : l'auteur les voit toutes allumées d'un coup au lieu
 *  de les déduire du chiffre. */
export function auditZoneFootprint(scene: Scene, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  const out: PlanDefect[] = [];
  const outdoor = outdoorLookup(scene), tremie = tremieLookup(scene, cat); // un seul remplissage par étage, partagé par toutes les zones
  for (const zone of scene.effectZones ?? []) {
    if (!isRoomZone(zone)) continue;
    const tiles = roomTiles(zone);
    if (!tiles.length) continue;
    const z = zone.z ?? 0;
    const off = zoneOutsideBuildingTiles(scene, zone, outdoor, cat, tremie);
    if (!off.length) continue;
    const inside = tiles.length - off.length;
    const at: PlanDefectAt = { kind: 'zone', zoneId: zone.id, z, tiles: off };
    if (inside === 0) {
      out.push({
        family: 'zone-hors-bati', at, grid: 'zone',
        message: `${zone.label} — la zone n'est enclose nulle part : aucune de ses ${tiles.length} cases n'est à la fois posée sur un sol et refermée par des murs. Ferme le périmètre de murs autour d'elle, déplace-la dans le bâtiment, ou déclare-la en extérieur si c'est une cour.`,
      });
    } else {
      const pct = Math.round((inside / tiles.length) * 100);
      const dehors = off.filter((t) => outdoor(t.x, t.y, t.z)).length, sansSol = off.length - dehors;
      const fautes = [...(dehors ? [`${dehors} hors des murs`] : []), ...(sansSol ? [`${sansSol} sans plancher`] : [])].join(', ');
      const gestes = [...(dehors ? ["prolonge les murs autour d'elles"] : []), ...(sansSol ? ['pose-leur un plancher'] : [])].join(', ');
      out.push({
        family: 'zone-debordante', at, grid: 'zone',
        message: `${zone.label} — la zone déborde de la pièce : ${inside} de ses ${tiles.length} cases seulement en sont (${pct} %), ${fautes} — retire de son emprise les cases allumées, ou ${gestes}.`,
      });
    }
  }
  return out;
}

/** Famille informative — trémies (case sans plancher d'étage entourée d'au moins 3/4 voisins bâtis).
 *  LÉGITIME selon l'un OU l'autre des deux modèles d'escalier du moteur : le char de la grille `walled`
 *  du dessous résout une recette `cells.stair` (`stairChars`), ou la case est une marche de volée de
 *  relief (`stairFlightCells`). Sinon reportée comme trou SUSPECT (à vérifier, jamais un défaut compté). */
export function auditStairwells(scene: Scene, aboveZ: number, belowZ: number, stairChars: Set<string> | undefined, charAt: (x: number, y: number) => string, cat: Catalogue = catalogueDuProcessus()): Tremie[] {
  const out: Tremie[] = [];
  const flight = stairFlightCells(scene, belowZ, aboveZ, cat);
  for (let y = 0; y < scene.dimensions.h; y++) {
    for (let x = 0; x < scene.dimensions.w; x++) {
      if (isFloor(scene, x, y, aboveZ, cat)) continue;
      const below = terrainAt(scene, x, y, belowZ, cat);
      if (estAbsent(below, cat)) continue; // rien à trouer : pas dans le bâti
      const covered = NEIGHBORS4.filter(([dx, dy]) => isFloor(scene, x + dx, y + dy, aboveZ, cat)).length;
      if (covered < 3) continue;
      const ch = charAt(x, y);
      const byRecipe = stairChars?.has(ch) ?? false;
      const byRelief = flight.has(`${x},${y}`);
      out.push({ x, y, z: aboveZ, legitimate: byRecipe || byRelief, detail: byRecipe
        ? `trémie d'escalier (z${belowZ}='${ch}' en ${x},${y}) — LÉGITIME, ne pas combler`
        : byRelief
          ? `trémie de volée (marche cotée ${heightAt(scene, x, y, belowZ)} m à z${belowZ} en ${x},${y}) — LÉGITIME, ne pas combler`
          : `trou de plancher NON EXPLIQUÉ en (${x},${y}) (z${belowZ}='${ch}') — à vérifier` });
    }
  }
  return out;
}

/** Étages consécutifs (z, z-1) de la Scène — paires scannées par les audits par étage. */
export function floorPairs(scene: Scene): [number, number][] {
  const zs = scenesZ(scene);
  const pairs: [number, number][] = [];
  for (let i = 1; i < zs.length; i++) pairs.push([zs[i], zs[i - 1]]);
  return pairs;
}

/** Segments d'arête CARDINAUX d'un étage — les seuls qui ferment un périmètre : une diagonale
 *  (`'\\'`/`'/'`) traverse une case sans s'accrocher à deux coins de la trame. */
function cardinalWalls(scene: Scene, z: number): WallSegment[] {
  return (scene.walls ?? [])
    .filter((w) => (w.z ?? 0) === z && (w.side === 'N' || w.side === 'E'))
    .map((w) => ({ x: w.x, y: w.y, side: w.side as 'N' | 'E' }));
}

/** Les deux COINS de trame qu'un segment relie : `N` de (x,y) va de (x,y) à (x+1,y), `E` de (x,y) va
 *  de (x+1,y) à (x+1,y+1). Deux segments qui partagent un coin sont chaînés. */
function wallVertices(seg: WallSegment): [string, string] {
  return seg.side === 'N'
    ? [`${seg.x},${seg.y}`, `${seg.x + 1},${seg.y}`]
    : [`${seg.x + 1},${seg.y}`, `${seg.x + 1},${seg.y + 1}`];
}

/** Famille 8 — un étage MURÉ dont plus AUCUNE case n'est à l'air libre (`outdoorCells` vide). Le
 *  remplissage du dehors s'amorce PAR le bord de la grille : une enceinte posée au ras de ce bord
 *  n'y laisse aucune graine, tout l'étage bascule en `interiorCells` et la carte entière reçoit une
 *  toiture. Le site du défaut est l'arête N de (0,0) : quand le dehors est vide, le bord est muré
 *  partout — la case (0,0) serait une graine sans mur sur son N comme sur son O. */
export function auditEnclosureAtBorder(scene: Scene, z: number): PlanDefect[] {
  if (!cardinalWalls(scene, z).length || outdoorCells(scene, z).size > 0) return [];
  return [{
    family: 'enceinte-au-bord',
    at: { kind: 'edge', x: 0, y: 0, side: 'N', z },
    grid: 'walled',
    message: `Enceinte collée au bord de la carte — aucune case de l'étage ${z} n'est à l'air libre : les murs enferment la grille entière, donc tout y passe pour l'intérieur d'un bâtiment (toiture comprise). Mets l'enceinte en retrait d'au moins une case du bord, ou déclare en extérieur les zones à ciel ouvert qu'elle entoure.`,
  }];
}

type WallSegment = { x: number; y: number; side: 'N' | 'E' };

/** Graphe des murs d'un étage : les segments CARDINAUX et le DEGRÉ de chaque coin de trame (nombre de
 *  segments qui s'y accrochent). Foyer unique des familles qui raisonnent sur les EXTRÉMITÉS de mur —
 *  un coin de degré 1 est un bout libre, un coin de degré 3 une jonction en T. */
function wallGraph(scene: Scene, z: number): { segs: WallSegment[]; degree: Map<string, number> } {
  const segs = cardinalWalls(scene, z);
  const degree = new Map<string, number>();
  for (const seg of segs) for (const v of wallVertices(seg)) degree.set(v, (degree.get(v) ?? 0) + 1);
  return { segs, degree };
}

/** Coin de trame posé sur le BORD de la grille — l'amorce du dehors, pas un mur (famille 9). */
function vertexOnBorder(scene: Scene, v: string): boolean {
  const { w, h } = scene.dimensions;
  const [vx, vy] = v.split(',').map(Number);
  return vx === 0 || vy === 0 || vx === w || vy === h;
}

/** Famille 9 — mur dont une extrémité s'arrête sur le BORD de la carte sans rencontrer d'autre
 *  segment. Le bord n'est pas un mur : c'est l'amorce du dehors. Une pièce adossée au bord et close
 *  par ses seuls murs internes reste donc OUVERTE — elle ne porte ni plancher réel, ni enveloppe, ni
 *  toiture. Un coin de degré 3 (jonction en T d'une cloison) n'est pas une extrémité : seul le
 *  degré 1 l'est. */
export function auditWallDeadEndsAtBorder(scene: Scene, z: number): PlanDefect[] {
  const { segs, degree } = wallGraph(scene, z);
  const out: PlanDefect[] = [];
  for (const seg of segs) {
    for (const v of wallVertices(seg)) {
      if (degree.get(v) !== 1 || !vertexOnBorder(scene, v)) continue;
      out.push({
        family: 'mur-arrete-au-bord',
        at: { kind: 'edge', x: seg.x, y: seg.y, side: seg.side, z },
        grid: 'walled',
        message: `Mur arrêté sur le bord de la carte — le mur ${seg.side} de (${seg.x},${seg.y}) à l'étage ${z} finit au coin (${v}) sans rencontrer d'autre mur, et ce coin est sur le bord de la grille. Le bord n'est pas un mur : c'est par lui que le dehors entre, donc la pièce qu'il devait fermer reste ouverte et ne porte ni plancher réel, ni enveloppe, ni toiture. Prolonge les murs le long du bord jusqu'à refermer la boucle, ou mets le bâtiment en retrait du bord.`,
      });
    }
  }
  return out;
}

/** Famille 10 — porte posée sur une arête ISOLÉE : à son étage, aucun autre segment de mur ne partage
 *  l'un de ses deux coins de trame (`wallVertices`). Une porte n'est pas un objet posé sur le sol : c'est
 *  le segment de mur lui-même, percé. Isolée, elle n'ouvre sur rien — elle se contourne par les deux
 *  côtés, ne ferme aucune pièce, et le rendu lui dresse un chambranle en plein air. Seules les arêtes
 *  CARDINALES comptent (une diagonale ne s'accroche à aucun coin de la trame, cf. `cardinalWalls`).
 *  La partition PAR ÉTAGE est déjà portée par la clé de coin (`wallVertices` y met le `z`) : aucun mur
 *  d'un autre étage n'y rattache une porte. Mesuré : 0 porte orpheline sur les 4 paquets livrés. */
export function auditOrphanDoors(scene: Scene, z: number): PlanDefect[] {
  const { degree } = wallGraph(scene, z);
  const out: PlanDefect[] = [];
  for (const wall of scene.walls ?? []) {
    if (!porteAuteur(wall) || (wall.z ?? 0) !== z || (wall.side !== 'N' && wall.side !== 'E')) continue;
    const seg = { x: wall.x, y: wall.y, side: wall.side };
    if (wallVertices(seg).some((v) => (degree.get(v) ?? 0) > 1)) continue;
    out.push({
      family: 'porte-orpheline',
      at: { kind: 'edge', x: seg.x, y: seg.y, side: seg.side, z },
      grid: 'walled',
      message: `Porte posée sur une arête isolée — la porte ${seg.side} de (${seg.x},${seg.y}) à l'étage ${z} ne touche aucun autre mur par ses coins : elle n'ouvre sur rien, se contourne des deux côtés et se dresse seule au rendu. Rattache-la au mur qu'elle devait percer, ou retire-la.`,
    });
  }
  return out;
}

/** Famille 14 (MyEdO/game#6518) — porte posée sur un RELIEF PLEIN : d'aucune des deux cases que sépare son arête, à son étage, on ne
 *  rejoint l'autre à pied, à quelque étage qu'elle porte un sol : l'une est un bloc plein (`terrainSolidHeightM`), ou
 *  une falaise les coupe (`gradeBetween`). Rien ne s'ouvre derrière elle : le rendu la dessine sur le flanc d'un
 *  bloc. Une arête au bord de la grille ou d'un plancher absent n'est pas jugée ici, ni une diagonale, qui n'a pas de
 *  case voisine. */
export function auditDoorsOnRelief(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  type Case = { x: number; y: number };
  const plein = (c: Case, etage: number) => terrainSolidHeightM(terrainAt(scene, c.x, c.y, etage, cat), cat) > 0;
  const rejoint = (de: Case, vers: Case) => !plein(de, z) && scenesZ(scene).some((etage) =>
    !estAbsent(terrainAt(scene, vers.x, vers.y, etage, cat), cat) && !plein(vers, etage)
    && gradeBetween(heightAt(scene, de.x, de.y, z), heightAt(scene, vers.x, vers.y, etage)) !== 'cliff');
  const out: PlanDefect[] = [];
  for (const wall of scene.walls ?? []) {
    if (!porteAuteur(wall) || (wall.z ?? 0) !== z || (wall.side !== 'N' && wall.side !== 'E')) continue;
    const [ici, la]: Case[] = [{ x: wall.x, y: wall.y }, wall.side === 'N' ? { x: wall.x, y: wall.y - 1 } : { x: wall.x + 1, y: wall.y }];
    if ([ici, la].some((c) => estAbsent(terrainAt(scene, c.x, c.y, z, cat), cat)) || rejoint(ici, la) || rejoint(la, ici)) continue;
    const bloc = [ici, la].find((c) => plein(c, z));
    out.push({
      family: 'porte-sur-relief',
      at: { kind: 'edge', x: wall.x, y: wall.y, side: wall.side, z },
      grid: 'walled',
      message: bloc
        ? `Porte posée sur un relief plein — la porte ${wall.side} de (${wall.x},${wall.y}) à l'étage ${z} donne sur la case (${bloc.x},${bloc.y}), un bloc plein où l'on n'entre pas. Perce le bloc d'un passage praticable, bâtis-y une pièce, ou retire la porte.`
        : `Porte posée sur un relief plein — la porte ${wall.side} de (${wall.x},${wall.y}) à l'étage ${z} sépare deux cases que ${Math.abs(heightAt(scene, ici.x, ici.y, z) - heightAt(scene, la.x, la.y, z))} m de dénivelé coupent : elle s'ouvre sur un à-pic. Mets ses deux cases de niveau, ou retire la porte.`,
    });
  }
  return out;
}

/** Famille 11 (#1179) — mur dont une extrémité s'arrête EN PLEIN PLANCHER, sans rencontrer d'autre
 *  segment : une cloison qui ne rejoint rien ne ferme rien, elle se contourne par son bout. Symétrique
 *  intérieure de la famille 9 — même graphe, même critère de degré 1 —, avec la même forme d'exemption :
 *  un coin dont l'un des 4 QUADRANTS (les quatre cases qui le touchent) n'est pas CONTOURNABLE n'est pas
 *  une extrémité. Hors grille, c'est le bord, l'amorce du dehors ; sinon c'est le terrain qui tranche,
 *  par le seul critère du pas (`terrainWalkable`, et l'à-pic `gradeBetween` entre deux quadrants voisins) : vide, eau, masse
 *  de maçonnerie, fosse, lave, flanc d'un étage. Une
 *  cloison qui meurt là ne laisse aucun bout à contourner — garde-corps de galerie sur un puits interne
 *  (`exteriorVoidCells`), refend qui meurt au bord d'un balcon, cloison qui bute sur un rocher. Quand
 *  les DEUX coins d'un segment sont libres, le message le dit isolé. Un coin de degré 3 (jonction en T)
 *  n'est pas une extrémité. */
export function auditWallDeadEndsInside(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  const { segs, degree } = wallGraph(scene, z);
  /** Le bout du mur se CONTOURNE-t-il ? Vrai quand les 4 quadrants du coin se foulent au pas, sans à-pic de l'un à l'autre. */
  const contournable = (v: string) => {
    if (vertexOnBorder(scene, v)) return false;
    const [vx, vy] = v.split(',').map(Number);
    const quadrants = [[vx - 1, vy - 1], [vx, vy - 1], [vx, vy], [vx - 1, vy]];
    const hauteurs = quadrants.map(([cx, cy]) => heightAt(scene, cx, cy, z));
    return quadrants.every(([cx, cy]) => terrainWalkable(terrainAt(scene, cx, cy, z, cat), cat))
      && hauteurs.every((h, i) => gradeBetween(h, hauteurs[(i + 1) % hauteurs.length]!) !== 'cliff');
  };
  const out: PlanDefect[] = [];
  for (const seg of segs) {
    const libres = wallVertices(seg).filter((v) => degree.get(v) === 1 && contournable(v));
    const isole = libres.length === 2;
    for (const v of libres) {
      out.push({
        family: 'mur-en-impasse',
        at: { kind: 'edge', x: seg.x, y: seg.y, side: seg.side, z },
        grid: 'walled',
        message: isole
          ? `Mur en impasse à l’intérieur de la carte — le mur ${seg.side} de (${seg.x},${seg.y}) à l'étage ${z} est ISOLÉ : ses deux coins (dont ${v}) sont libres, en plein plancher. Il ne ferme aucune pièce et se contourne des deux bouts. Chaîne-le aux murs qu'il devait rejoindre, ou retire-le.`
          : `Mur en impasse à l’intérieur de la carte — le mur ${seg.side} de (${seg.x},${seg.y}) à l'étage ${z} finit au coin (${v}) sans rencontrer d'autre mur, en plein plancher : ni bord de grille, ni à-pic n'arrêtent la cloison là. Elle ne ferme aucune pièce — le pas contourne son bout. Prolonge-la jusqu'au mur qu'elle devait rejoindre, ou retire-la.`,
      });
    }
  }
  return out;
}

const SUSPENSION_FAUTIVE: Readonly<Record<DefautDeSuspension, string>> = {
  'trop-haute': 'elle n’est pas inférieure à la hauteur réelle du saut par cette croisée',
  'plain-pied': 'la croisée est de plain-pied : on l’enjambe, on ne saute pas',
};

/** Famille 12 (#700) — hauteur de suspension d'une croisée (`WallSeg.suspendu`, `EDO 09 l.153`) que le
 *  saut n'offre jamais : `defautDeSuspension` (`noyau/fallMove.ts`) juge chaque pas qui traverse
 *  l'arête depuis une case où l'on se tient. */
export function auditSuspensions(scene: Scene, z: number, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  const out: PlanDefect[] = [];
  for (const wall of scene.walls ?? []) {
    if (wall.suspendu === undefined || (wall.z ?? 0) !== z || (wall.side !== 'N' && wall.side !== 'E')) continue;
    const ici = { x: wall.x, y: wall.y, z };
    const la = wall.side === 'N' ? { x: wall.x, y: wall.y - 1, z } : { x: wall.x + 1, y: wall.y, z };
    const defauts = [[ici, la], [la, ici]]
      .filter(([from]) => solPraticable(scene, from.x, from.y, z, undefined, cat))
      .flatMap(([from, to]) => defautDeSuspension(scene, from, to, cat) ?? []);
    for (const d of new Set(defauts)) {
      out.push({
        family: 'suspension-hors-saut',
        at: { kind: 'edge', x: wall.x, y: wall.y, side: wall.side, z },
        grid: 'walled',
        message: `Hauteur de suspension jamais offerte — la croisée ${wall.side} de (${wall.x},${wall.y}) à l'étage ${z} porte \`suspendu: ${wall.suspendu}\` m, mais ${SUSPENSION_FAUTIVE[d]}. Corrige la hauteur, ou retire-la.`,
      });
    }
  }
  return out;
}

/** Famille 13 (#4790) — ornement de façade dont la vignette se pose au faîte (`FacadeFeatureViz.base: 'faite'`) sur une
 *  arête qu'aucun pignon ne prolonge (`sommetDuPignon`) : il ne se pose pas (`ornementsDuBati`). */
export function auditFaitages(scene: Scene, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  const out: PlanDefect[] = [];
  for (const body of scene.architecture ?? [])
    for (const section of body.facades)
      for (const feature of section.features ?? []) {
        if (facadeFeatureViz(section.appearance, feature.kind)?.base !== 'faite') continue;
        const { x, y, side } = feature.edge;
        const z = feature.edge.z ?? section.z;
        if (sommetDuPignon(scene, { x, y, side, z }, cat)) continue;
        out.push({
          family: 'faitage-hors-pignon',
          at: side === 'N' || side === 'E' ? { kind: 'edge', x, y, side, z } : { kind: 'cell', x, y, z },
          grid: 'walled',
          message: `Ornement de faîte hors d’un pignon — « ${feature.id} », sur la façade « ${section.id} », est posé à l'arête ${side} de (${x},${y}) à l'étage ${z}, qu'aucun pignon ne prolonge : il ne se pose pas. Déplace-le sur une arête de pignon, ou retire-le.`,
        });
      }
  return out;
}

/** Famille 14 (#6529) — arête d'une façade couronnée (apparence à `parapet`) sans mur d'arête à son étage, dont aucune
 *  des deux cases ne domine l'autre d'un pas : elle ne porte pas de crête (`cretesDesFacades`). */
function auditCouronnes(scene: Scene, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  const couronnees = new Set(cretesDesFacades(scene, cat).map((c) => edgeKey(c.arete)));
  const out: PlanDefect[] = [];
  for (const body of scene.architecture ?? [])
    for (const section of body.facades) {
      if (!facadeStructureAppearance(section.appearance, cat).parapet) continue;
      for (const edge of section.edges) {
        if (edge.side === '/' || edge.side === '\\') continue;
        const z = edge.z ?? section.z;
        const { x, y, side } = canonEdge(edge.x, edge.y, edge.side);
        if (couronnees.has(edgeKey({ x, y, side, z })) || aretesA(scene, x, y, side, z).length) continue;
        out.push({
          family: 'couronne-sans-denivele',
          at: { kind: 'edge', x, y, side, z },
          grid: 'walled',
          message: `Façade couronnée sans dénivelé — l'arête ${side} de (${x},${y}) à l'étage ${z}, de la façade « ${section.id} » du corps « ${body.id} », ne sépare pas une maçonnerie d'un contrebas d'au moins un pas : son parapet ne se dresse pas. Élève la case maçonnée, ou retire l'arête de la façade.`,
        });
      }
    }
  return out;
}

/** Position d'un défaut d'étage, dans le vocabulaire partagé `PlanDefectAt`. */
function defectAt(d: Defect | ZoneDefect): PlanDefectAt {
  return 'side' in d && d.side
    ? { kind: 'edge', x: d.x, y: d.y, side: d.side, z: d.z }
    : { kind: 'cell', x: d.x, y: d.y, z: d.z };
}

/** Mémo du POINT D'ENTRÉE (`memoByRefDeps`) : clé = les couches de la scène, que garde toute écriture qui ne peint pas ;
 *  dépendances = les champs que lisent les audits (`champsDuPlan`, puis l'architecture et la toiture que lisent
 *  `auditFaitages` et `auditCouronnes`) et le catalogue qui fournit les terrains et les décors. Une écriture non spatiale
 *  (libellé, description, météo) ne
 *  refait donc aucun audit, et chaque scène d'un projet garde le sien. Le tableau rendu est PARTAGÉ entre appels : ses
 *  consommateurs le lisent, ils ne le mutent pas. */
const planDefectsMemo = memoByRefDeps<Scene['layers'], PlanDefect[]>();

/** POINT D'ENTRÉE UNIQUE — toutes les familles, tous les étages. PUR. */
export function scenePlanDefects(scene: Scene, cat: Catalogue = catalogueDuProcessus()): PlanDefect[] {
  return planDefectsMemo(scene.layers, [cat, ...champsDuPlan(scene), scene.architecture, scene.roofDefaults], () => buildPlanDefects(scene, cat));
}

function buildPlanDefects(scene: Scene, cat: Catalogue): PlanDefect[] {
  const zoneIndex = descriptiveZoneIndex(scene);
  const solsNus = groundTerrains(cat);
  const out: PlanDefect[] = [];
  for (const [aboveZ, belowZ] of floorPairs(scene)) {
    const supported = supportedFloorCells(scene, aboveZ, belowZ, cat); // un seul parcours pour les familles 3 et 5
    const perFloor: (Defect | ZoneDefect)[] = [
      ...auditFacade(scene, aboveZ, belowZ, true, zoneIndex, cat),
      ...auditZoneCoverage(scene, aboveZ, belowZ, zoneIndex, supported, cat),
      ...auditUnsupportedFloor(scene, aboveZ, belowZ, solsNus, supported, cat),
    ];
    for (const d of perFloor) out.push({ family: d.family, at: defectAt(d), grid: d.grid, message: d.message });
  }
  out.push(...auditZoneFootprint(scene, cat));
  for (const z of scenesZ(scene)) out.push(...auditEnclosureAtBorder(scene, z), ...auditWallDeadEndsAtBorder(scene, z), ...auditWallDeadEndsInside(scene, z, cat), ...auditOrphanDoors(scene, z), ...auditDoorsOnRelief(scene, z, cat), ...auditSuspensions(scene, z, cat));
  out.push(...auditFaitages(scene, cat), ...auditCouronnes(scene, cat));
  return out;
}
