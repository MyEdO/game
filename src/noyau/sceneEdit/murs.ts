import type { Scene, CellSide, WallSeg, WallSide } from '../monde/scene';
import { canonEdge, porteAuteur, secretAuteur, verrousAuteur } from '../monde/scene';
import { aretesA } from '../monde/wallIndex';
import { edgeWallState, empriseDuPinceau } from '../sceneEditLecture';
import type { Pt } from './toitures';

// ── Outil MURS (arêtes + portes + diagonales). Une cloison est stockée sous forme CANONIQUE N/E : le S
//    d'une case = le N de la case du dessous, le O = le E de la case de gauche → chaque arête n'existe
//    qu'une fois, quel que soit le côté cliqué. ──
// L'ARÊTE d'une case a UN terme, `CellSide` (`./scene`) : ce module n'en déclare pas un second.

/** Pose / change / retire l'arête à l'état `want`. Source unique de l'écriture d'une cloison cardinale.
 *  `structure` (id de `structures.json`) pose le MATÉRIAU en même temps que l'arête — l'outil de dessin
 *  porte son matériau, l'auteur n'a pas à repasser par l'inspecteur segment par segment (#830). */
export function setEdgeWall(scene: Scene, x: number, y: number, side: CellSide, z: number, want: 'none' | 'wall' | 'door', structure?: string): Scene {
  const e = canonEdge(x, y, side);
  const others = (scene.walls ?? []).filter((w) => !(w.x === e.x && w.y === e.y && w.side === e.side && (w.z ?? 0) === z));
  if (want === 'none') return { ...scene, walls: others.length ? others : undefined };
  const seg: WallSeg = { x: e.x, y: e.y, side: e.side, ...(z ? { z } : {}), ...(want === 'door' ? { door: true } : {}), ...(structure ? { structure } : {}) };
  return { ...scene, walls: [...others, seg] };
}

/** Clic de l'outil : l'arête prend l'état `want`, ou disparaît si elle l'avait déjà (toggle). */
export function toggleEdgeWall(scene: Scene, x: number, y: number, side: CellSide, z: number, want: 'wall' | 'door', structure?: string): Scene {
  return setEdgeWall(scene, x, y, side, z, edgeWallState(scene, x, y, side, z) === want ? 'none' : want, structure);
}

/** Diagonale `\\`/`/` en travers de la case (x,y) — une seule par case : poser l'autre la REMPLACE,
 *  re-cliquer la même l'enlève. */
export function toggleDiagonalWall(scene: Scene, x: number, y: number, diag: '\\' | '/', z: number): Scene {
  const isDiagHere = (w: WallSeg) => w.x === x && w.y === y && (w.z ?? 0) === z && (w.side === '\\' || w.side === '/');
  const others = (scene.walls ?? []).filter((w) => !isDiagHere(w));
  if (aretesA(scene, x, y, diag, z).length) return { ...scene, walls: others.length ? others : undefined };
  return { ...scene, walls: [...others, { x, y, side: diag, ...(z ? { z } : {}) }] };
}

/** Forme CANONIQUE compacte d'un segment d'arête : on n'écrit que les champs significatifs (pas de z:0,
 *  pas de door:false, closed sans porte, secret et verrous hors porte fermée, fenêtre sur une porte, shuttered sans
 *  fenêtre, allège et suspendu hors arête franchissable — croisée ou Structure —, structure vide, Blessures perdues sans elle) — même convention que `setEdgeWall`. */
function normWall(w: WallSeg): WallSeg {
  const porte = porteAuteur(w);
  const secret = secretAuteur(w);
  const verrous = verrousAuteur(w);
  const fenetre = !porte && !!w.window;
  const franchissable = !porte && (fenetre || !!w.structure) && !!w.crossable;
  return {
    x: w.x, y: w.y, side: w.side,
    ...(w.z ? { z: w.z } : {}),
    ...(porte ? { door: true } : {}),
    ...(porte && w.closed ? { closed: true } : {}),
    ...(w.structure ? { structure: w.structure } : {}),
    ...(w.structure && w.blessuresPerdues ? { blessuresPerdues: w.blessuresPerdues } : {}),
    ...(w.appearance ? { appearance: w.appearance } : {}),
    ...(porte && w.closed && secret ? { secret } : {}),
    ...(porte && w.closed && verrous.length ? { verrous: [...verrous] } : {}),
    ...(fenetre ? { window: true } : {}),
    ...(fenetre && w.shuttered ? { shuttered: true } : {}),
    ...(franchissable ? { crossable: true } : {}),
    ...(franchissable && w.allege !== undefined ? { allege: w.allege } : {}),
    ...(franchissable && w.suspendu !== undefined ? { suspendu: w.suspendu } : {}),
    ...(w.climb ? { climb: w.climb } : {}),
  };
}

/** Patche le segment-mur canonique (x,y,side,z) : applique `patch` puis re-normalise (drop des champs
 *  vides). No-op (réf préservée par `map`) si aucun segment à cette arête. PUR — calqué sur `setEdgeWall`. */
export function patchWall(scene: Scene, x: number, y: number, side: WallSide, z: number, patch: Partial<WallSeg>): Scene {
  return {
    ...scene,
    walls: (scene.walls ?? []).map((w) =>
      w.x === x && w.y === y && w.side === side && (w.z ?? 0) === z ? normWall({ ...w, ...patch }) : w,
    ),
  };
}

/** Outil HAUTEUR : peint la hauteur métrique de la surface (`metres` : +1 estrade, +4 toit, −2 fosse,
 *  0 plat) sur un carré de côté `brush` centré sur p, sur la couche `z`. Crée le tableau `height`
 *  (rempli de 0) au besoin. Hauteur PORTEUSE (marchabilité/combat/chute, cf. `relief.ts`). */
export function paintHeight(scene: Scene, p: Pt, metres: number, brush: number, z = 0): Scene {
  const cases = empriseDuPinceau(scene.dimensions, p, brush);
  if (!cases.length) return scene;
  const { w, h } = scene.dimensions;
  const layer = scene.layers.find((l) => l.z === z) ?? scene.layers[0];
  const height = [...(layer.height ?? new Array(w * h).fill(0))];
  for (const c of cases) height[c.y * w + c.x] = metres;
  return { ...scene, layers: scene.layers.map((l) => (l.z === layer.z ? { ...l, height } : l)) };
}
