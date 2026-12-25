/**
 * TRANSPORT DES CASES d'une donnée de scène (#4392, #6523) : tout ce qu'un schéma de scène positionne en cases suit une
 * même application de cases, par la co-descente de la donnée avec son schéma (`coDescendre`). Un objet de donnée se
 * déplace quand un de ses nœuds de schéma est, par identité, une position de case déclarée (`POSITIONS_DE_CASE`) : un
 * rectangle par ses deux coins, une arête par ses deux cases. La translation d'une scène sur sa grille en est le
 * décalage (`translaterLaScene`) ; le déplacement d'un navire posé, le déplacement rigide de ses ponts (`porterLEntite`).
 */
import { coDescendre, estConteneur } from '../data/schemas/grammaire/descente';
import { architectureEdgeRefSchema, rectSchema, sceneSchema, zoneAreaSchema } from '../data/schemas/defs-scenes/scene';
import { wallSegSchema } from '../data/schemas/grammaire/arete';
import { ptSchema } from '../data/schemas/defs-scenes/communs';
import { setDoorSchema } from '../data/schemas/defs-scenes/effets';
import { ajoutDEmpriseSchema, tourelleDeToitSchema } from '../data/schemas/grammaire/bati';
import { volumeSchema } from '../data/schemas/grammaire/monument';
import { sceneMetresPerTile } from '../geometry/grid';
import { cell2Schema, pointDuPlanSchema, rectDeCasesSchema } from '../data/schemas/grammaire/valeurs';
import { casesDeLArete, coteVers, type CellSide, type Scene } from './monde/scene';
import type { Pt } from './monde/path';

/** Une paire de clés (abscisse, ordonnée) en cases de la grille. */
type PaireDeCase = readonly [string, string];

const XY: readonly PaireDeCase[] = [['x', 'y']];
const [zoneRectangle, zoneDisque] = zoneAreaSchema.options;

/** Les nœuds du schéma de scène qui posent une case de la grille, chacun avec les paires de clés qu'il porte. */
export const POSITIONS_DE_CASE: ReadonlyMap<unknown, readonly PaireDeCase[]> = new Map<unknown, readonly PaireDeCase[]>([
  [ptSchema, XY],
  [cell2Schema, XY],
  [rectDeCasesSchema, XY],
  [rectSchema, XY],
  [architectureEdgeRefSchema, XY],
  [wallSegSchema, XY],
  [setDoorSchema, XY],
  [tourelleDeToitSchema, XY],
  [zoneRectangle, XY],
  [zoneDisque, [['cx', 'cy']]],
]);

/** Les nœuds du schéma de scène à paire de coordonnées qui ne sont pas des cases de la grille, chacun avec sa raison. */
export const HORS_GRILLE: ReadonlyMap<unknown, string> = new Map<unknown, string>([
  [pointDuPlanSchema, 'calage d’un décor dans sa case, de -1 à +1'],
  ...ajoutDEmpriseSchema.options.filter(({ shape }) => 'x' in shape && 'y' in shape).map((o) => [o, 'ajout d’une emprise, en mètres au repère de son côté'] as const),
  ...volumeSchema.options.map((o) => [o, 'volume d’un monument, en mètres au repère de son emprise'] as const),
]);

/** Une application de cases : la case où va chaque case. */
export type CarteDeCases = (p: Pt) => Pt;

/** Le décalage de `(dx, dy)` cases. */
export const decalage = (dx: number, dy: number): CarteDeCases => (p) => ({ x: p.x + dx, y: p.y + dy });

/** L'objet `o` d'une paire de clés (`a`, `b`) porté par `carte` : un rectangle (`w`, `h`) par ses deux coins, une arête
 *  (`side`) par sa case et sa voisine, sinon sa case. Mute `o`. */
function porterLaPaire(o: Record<string, unknown>, [a, b]: PaireDeCase, carte: CarteDeCases): void {
  const en = (x: number, y: number) => carte({ x, y });
  const [x, y] = [o[a] as number, o[b] as number];
  if (typeof o.w === 'number' && typeof o.h === 'number') {
    const [p, q] = [en(x, y), en(x + o.w - 1, y + o.h - 1)];
    Object.assign(o, { [a]: Math.min(p.x, q.x), [b]: Math.min(p.y, q.y), w: Math.abs(q.x - p.x) + 1, h: Math.abs(q.y - p.y) + 1 });
  } else if (typeof o.side === 'string') {
    const [p, q] = casesDeLArete(x, y, o.side as CellSide).map((c) => en(c.x, c.y));
    Object.assign(o, { [a]: p.x, [b]: p.y, side: coteVers(p, q) });
  } else {
    const p = en(x, y);
    Object.assign(o, { [a]: p.x, [b]: p.y });
  }
}

/** `valeur`, donnée du schéma `schema`, dont chaque case posée (`POSITIONS_DE_CASE`) est portée par `carte`. PUR. */
export function porterLesCases<T>(schema: unknown, valeur: T, carte: CarteDeCases): T {
  const copie = structuredClone(valeur);
  coDescendre(schema, copie, (p) => {
    const paires = p.noeuds.map((n) => POSITIONS_DE_CASE.get(n)).find((v) => v !== undefined);
    if (!paires || !estConteneur(p.valeur)) return;
    for (const paire of paires) porterLaPaire(p.valeur as Record<string, unknown>, paire, carte);
    return 'elaguer';
  });
  return copie;
}

/** La scène `scene` dont chaque case posée (`POSITIONS_DE_CASE`) est décalée de `(dx, dy)`. Son relevé reste en place :
 *  l'origine d'une scène qui en porte un recule d'autant de mètres, et ce qui s'y mesure (repères des emprises, fleuve,
 *  quais, pontons) garde ses coordonnées. PUR. */
export function translaterLaScene(scene: Scene, dx: number, dy: number): Scene {
  if (!dx && !dy) return scene;
  const portee = porterLesCases(sceneSchema, scene, decalage(dx, dy));
  if (!scene.origineDuReleve && !scene.emprises && !scene.fleuve && !scene.quais && !scene.pontons) return portee;
  const m = sceneMetresPerTile(scene), { x, z } = scene.origineDuReleve ?? { x: 0, z: 0 };
  return { ...portee, origineDuReleve: { x: x - dx * m, z: z - dy * m } };
}
