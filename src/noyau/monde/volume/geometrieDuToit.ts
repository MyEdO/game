/** La géométrie rendue d'un toit : pans, fermetures, apparence dominante. */
import { type Scene, type SceneDesToits, type WallSeg, type WallSide } from '../scene';
import { memoByRef } from '../sceneMemo';
import { aretesA } from '../wallIndex';
import { effectiveArchitecture } from '../../sceneEdit/toitures';
import { massFootprintCells } from '../buildings';
import { empriseResolue } from './emprises';
import { apparenceDArete, edgeKey, facadeEdges, facadeWallFeatureAppearance } from '../facades';
import { cutawayForSection, type ClearedSpace } from './architectureVisibility';
import type { Face, RoofEl } from './types';
import { viewedBuilder, type Viewed, type ViewRule } from './viewTruth';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { parUnitesDeCode } from '../../../lib/ordre.mjs';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { corpsDeLEmprise, EPS, formeDeLaNappe, massSpaceCells, nappeKey, resolveNappes, SECTION_D_EMPRISE, WALL_NB } from './toits';
import { nappeDeCorps, pansDesNappes } from './pansDuToit';
import { pignonsDesNappes, pignonsDuContour } from './pignons';
import { clearedSpace } from './abris';

/** Murs de scène indexés par CASE BORDÉE (`x,y,z`) — mémoïsé par scène. L'index par ARÊTE, lui, est le
 *  PARTAGÉ (`noyau/monde/wallIndex.ts`, même clé `x,y,side,z` qu'`edgeKey`) : `aretesA` rend la liste des
 *  segments d'une arête, `[0]` le premier au sens du document. Mesure sur les 65 scènes livrées
 *  (37 scénarios + 4 campagnes, 3 143 murs) : ZÉRO arête porte plus d'un segment — premier et dernier
 *  sont le même mur, le verdict est celui d'ici. */
const wallCellIndexOf = memoByRef((scene: Pick<Scene, 'walls'>) => {
  const byCell = new Map<string, WallSeg[]>();
  for (const seg of scene.walls ?? []) {
    const z = seg.z ?? 0;
    const [nx, ny] = WALL_NB[seg.side];
    for (const [x, y] of [[seg.x, seg.y], [seg.x + nx, seg.y + ny]] as [number, number][]) {
      const key = `${x},${y},${z}`;
      (byCell.get(key) ?? byCell.set(key, []).get(key)!).push(seg);
    }
  }
  return { byCell };
});

/** Apparence DOMINANTE des murs bordant un ensemble de cases `x,y,z` (ordre d'id à égalité : verdict
 *  déterministe, jamais dépendant de l'ordre d'itération). */
function dominantAppearance(
  scene: Pick<Scene, 'architecture'>,
  index: { byCell: Map<string, WallSeg[]> },
  space: Iterable<string>,
): string | undefined {
  const tally = new Map<string, number>();
  const seen = new Set<WallSeg>();
  for (const key of space)
    for (const seg of index.byCell.get(key) ?? []) {
      if (seen.has(seg)) continue;
      seen.add(seg);
      const id = apparenceDArete(scene, seg);
      tally.set(id, (tally.get(id) ?? 0) + 1);
    }
  return [...tally].sort((a, b) => b[1] - a[1] || parUnitesDeCode(a[0], b[0]))[0]?.[0];
}

/** MATIÈRE d'une fermeture d'architecture (pignon de comble, joint de nappes), lue dans la DONNÉE de la scène, aucun
 *  repli sur un id en dur (#877) : la FAÇADE authorée sur l'une des arêtes `edges`, quand elle route une feature
 *  `gable` ; sinon le premier MUR PHYSIQUE de ces arêtes ; sinon l'apparence DOMINANTE des murs du premier des
 *  `volumes` (cases `x,y,z`) qui en porte. `undefined` = aucun mur ne la porte, elle ne se peint pas. */
export function closureAppearance(
  scene: Pick<Scene, 'architecture' | 'walls'>,
  edges: readonly { x: number; y: number; side: WallSide; z: number }[],
  volumes: readonly Iterable<string>[],
): string | undefined {
  const facades = facadeEdges(scene);
  for (const edge of edges) {
    const facade = facades.get(edgeKey(edge));
    const routed = facade && facadeWallFeatureAppearance(facade.appearance, 'gable');
    if (routed) return routed;
  }
  for (const edge of edges) {
    const seg = aretesA(scene, edge.x, edge.y, edge.side, edge.z)[0];
    if (seg) return apparenceDArete(scene, seg);
  }
  const index = wallCellIndexOf(scene);
  for (const cells of volumes) {
    const dominante = dominantAppearance(scene, index, cells);
    if (dominante) return dominante;
  }
  return undefined;
}

/** Vérité de JEU pilotant le cutaway (PAS une caméra) : positions des ALLIÉS, ÉTAGE COMPRIS. Le `z`
 *  (défaut 0) n'est pas décoratif — c'est lui qui tranche la PIÈCE où se tient l'allié : deux pièces
 *  superposées portent des zones DISTINCTES, et une masse ne couvre que la plage `z-niveaux+1..z`. */
export interface RoofView {
  allies?: { x: number; y: number; z?: number }[];
}

function panCells(face: Face, all: { x: number; y: number }[]): { x: number; y: number }[] {
  const inside = (x: number, y: number) => {
    let hit = false;
    for (let i = 0, j = face.poly.length - 1; i < face.poly.length; j = i++) {
      const a = face.poly[i], b = face.poly[j];
      const cross = (x - a.x) * (b.y - a.y) - (y - a.y) * (b.x - a.x);
      const dot = (x - a.x) * (x - b.x) + (y - a.y) * (y - b.y);
      if (Math.abs(cross) < EPS && dot <= EPS) return true;
      if (a.y > y !== b.y > y && x < a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) hit = !hit;
    }
    return hit;
  };
  const selected = all.filter((cell) => inside(cell.x, cell.y));
  if (selected.length) return selected;
  const cx = face.poly.reduce((sum, point) => sum + point.x, 0) / face.poly.length;
  const cy = face.poly.reduce((sum, point) => sum + point.y, 0) / face.poly.length;
  return [[...all].sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0]];
}

function roofGeometry(scene: SceneDesToits, cat: Catalogue): Viewed<RoofEl, ClearedSpace>[] {
  const out: Viewed<RoofEl, ClearedSpace>[] = [];
  const bodies = effectiveArchitecture(scene, cat);
  const nappes = resolveNappes(scene, cat);
  for (const body of bodies) {
    // ESPACE du CORPS entier : dernière lecture de matière d'une marche (`closureAppearance`).
    const bodySpace = new Set<string>();
    for (const mass of body.masses)
      for (const key of massSpaceCells(mass, massFootprintCells(mass.footprint))) bodySpace.add(key);
    for (const mass of body.masses) {
      // La masse PAVE ses cellules ; la HAUTEUR vient du champ de son groupe de nappe (`resolveNappes`).
      const { cells, roomZoneIds, field } = nappeDeCorps(nappes, nappeKey(body.id, mass.id));
      const forme = formeDeLaNappe(field);
      // Le dégagement se décide au CONTEXTE (espace dégagé, résolu une fois par appel) et non par
      // case de brouillard : une nappe ne porte pas de voile, elle est peinte ou elle ne l'est pas.
      const space = { roomZoneIds, cells: massSpaceCells(mass, cells) };
      const rule: ViewRule<ClearedSpace> = { kind: 'contexte', truth: (cleared) => cutawayForSection(space, cleared) === 'hidden' };
      const sectionCells = [...cells].map((key) => {
        const [x, y] = key.split(',').map(Number);
        return { x, y };
      });
      for (const pan of pansDesNappes(scene, cat).get(nappeKey(body.id, mass.id))!) {
        const panCellsList = panCells(pan.face, sectionCells);
        const minX = Math.min(...panCellsList.map((cell) => cell.x));
        const minY = Math.min(...panCellsList.map((cell) => cell.y));
        out.push({
          off: {
            kind: 'roof',
            key: `roof:${body.id}:${mass.id}:${pan.id}`,
            bodyId: body.id,
            sectionId: mass.id,
            panId: pan.id,
            roomZoneIds: [...roomZoneIds],
            profile: forme.profile,
            ridge: forme.ridge,
            pitch: forme.pitch,
            eaveHeightM: forme.eaveHeightM,
            cell: { x: minX, y: minY, z: mass.z },
            cells: panCellsList,
            material: mass.material.id,
            faces: pan.faces,
            states: {
              visible: true,
              roofOccupied: false,
            },
          },
          rule,
        });
      }

      // ── FERMETURES DE COMBLE (pignons) — pièces de la NAPPE, pas des cloisons de la scène : elles
      //    portent la MÊME `rule` que ses pans, donc le MÊME sort au dégagement — un pignon ne survit
      //    jamais seul à la levée de son toit. Leur MATIÈRE est celle du mur qu'elles prolongent —
      //    d'où une face `domain:'structure'`, peinte avec l'appareillage et le colombage de
      //    ce mur. Le traitement d'extrémité reste celui de LA MASSE (`shape`) — le champ
      //    du groupe donne les hauteurs, il ne décide pas si une extrémité se ferme.
      pignonsDesNappes(scene, cat).get(nappeKey(body.id, mass.id))!.forEach((end, i) => {
        const edges = end.edges.map((edge) => ({ ...edge, z: mass.z }));
        const appearance = closureAppearance(scene, edges, end.marche ? [space.cells, bodySpace] : []);
        if (!appearance) return;
        const minX = Math.min(...end.inside.map((cell) => cell.x));
        const minY = Math.min(...end.inside.map((cell) => cell.y));
        out.push({
          off: {
            kind: 'roof',
            key: `roof:${body.id}:${mass.id}:pignon-${i}`,
            bodyId: body.id,
            sectionId: mass.id,
            panId: `pignon-${i}`,
            roomZoneIds: [...roomZoneIds],
            profile: forme.profile,
            ridge: forme.ridge,
            pitch: forme.pitch,
            eaveHeightM: forme.eaveHeightM,
            cell: { x: minX, y: minY, z: mass.z },
            cells: end.inside,
            material: mass.material.id,
            faces: [{ poly: end.poly, material: { domain: 'structure', id: appearance, part: 'face' }, side: end.edges[0].side, oriented: false }],
            states: { visible: true, roofOccupied: false },
          },
          rule,
        });
      });
    }
  }
  // ── Les NAPPES D'EMPRISE : leurs pans, puis leurs pignons (`pignonsDuContour`) à la face de l'apparence de leur dernier
  //    étage, sous la même règle de dégagement que leurs pans, sur l'espace de leurs cases couvertes.
  for (const [cle, nappe] of nappes) {
    if ('mass' in nappe) continue;
    const corps = corpsDeLEmprise(nappe.empriseId);
    const { etages } = empriseResolue(scene, scene.emprises!.find((e) => e.id === nappe.empriseId)!, cat);
    const space = { roomZoneIds: [], cells: massSpaceCells({ z: nappe.z, niveaux: 1 }, nappe.cells) };
    const rule: ViewRule<ClearedSpace> = { kind: 'contexte', truth: (cleared) => cutawayForSection(space, cleared) === 'hidden' };
    const sectionCells = [...nappe.cells].map((key) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y };
    });
    const element = (panId: string, face: Face, faces: Face[]): Viewed<RoofEl, ClearedSpace> => {
      const cells = panCells(face, sectionCells);
      return {
        off: {
          kind: 'roof',
          key: `roof:${corps}:${SECTION_D_EMPRISE}:${panId}`,
          bodyId: corps,
          sectionId: SECTION_D_EMPRISE,
          panId,
          roomZoneIds: [],
          profile: nappe.shape.profile,
          pitch: nappe.shape.pitch,
          eaveHeightM: nappe.shape.eaveHeightM,
          cell: { x: Math.min(...cells.map((c) => c.x)), y: Math.min(...cells.map((c) => c.y)), z: nappe.z },
          cells,
          material: nappe.couverture,
          faces,
          states: { visible: true, roofOccupied: false },
        },
        rule,
      };
    };
    for (const pan of pansDesNappes(scene, cat).get(cle)!) out.push(element(pan.id, pan.face, pan.faces));
    const apparence = etages[etages.length - 1].apparence;
    pignonsDuContour(nappe.field).forEach((poly, i) => {
      const face: Face = { poly, material: { domain: 'structure', id: apparence, part: 'face' }, oriented: false };
      out.push(element(`pignon-${i}`, face, [face]));
    });
  }
  return out;
}

/** Éléments `roof` de la scène, DÉRIVÉS des masses de bâtiment et des emprises (`Scene.emprises`). Les corps se lisent par
 *  `effectiveArchitecture` (`noyau/sceneEdit/toitures.ts`) : les masses `derived` se RECALCULENT du plan à
 *  chaque construction — toute mutation de plan (pièce, case, étage, exclusion) fait suivre la
 *  toiture, sans qu'aucune mutation n'ait à la re-matérialiser ; les masses authorées passent
 *  intactes. Une nappe de toit ne prend pas le voile case par case (#818, enveloppe par nature) : pas de paramètre `visible` ici, `roofOccupied` porte SEUL son sort — à
 *  l'échelle de l'ESPACE HABITÉ couvert et de la MASSE vue, jamais de la travée de charpente (loi
 *  `cutawayForSection`, espace et vue résolus par `clearedSpace`), et c'est la SEULE vérité de vue
 *  portée par la règle de chaque pan (#808 : la géométrie, elle, ne bouge pas au pas).
 *  La GÉOMÉTRIE des nappes est mémoïsée (`viewedBuilder`) : un pas ne
 *  re-dérive AUCUNE masse — il ne rejoue que le DÉGAGEMENT, et rend le TABLEAU PRÉCÉDENT tant que
 *  l'espace dégagé ne change pas. Le dégagement est calculé UNE fois par masse et porté par TOUS ses
 *  pans : deux pans d'une même nappe ne se lèvent jamais l'un sans l'autre. */
export function buildRoofs(scene: SceneDesToits, view?: RoofView, cat: Catalogue = catalogueDuProcessus()): RoofEl[] {
  return builderDesToits(cat)(scene, undefined, view);
}

const builderDesToits = memoParIdentite((cat: Catalogue) =>
  viewedBuilder<SceneDesToits, RoofEl, RoofView, ClearedSpace>({
    derive: (scene) => roofGeometry(scene, cat),
    key: () => '', // la géométrie des nappes ne dépend d'AUCUN paramètre de vue
    context: (scene, view) => clearedSpace(scene, view?.allies ?? [], cat),
    withTruth: (off) => ({ ...off, states: { ...off.states, roofOccupied: true } }),
  }));
