/**
 * Un bâtiment d'arêtes changé de place en jeu : son corps d'architecture, ses tuiles et leurs hauteurs, ses murs, portes et
 * drapeaux, ses emprises, ses zones d'effet et de repos, et ce qui s'y trouve suivent un même décalage de cases ; le sol qu'il quitte et celui qu'il couvre
 * s'échangent. La scène garde ses déplacements (`SceneDeLaPartie.batimentsDeplaces`), rejoués sur sa base au retour. VDM 51 l.165
 */
import { architectureBodySchema } from '../data/schemas/defs-scenes/architecture';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import { empriseSchema } from '../data/schemas/grammaire/bati';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { structureFaceCells } from '../engine/structures';
import { sceneMetresPerTile } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { collapsedTileKey, FABRIQUES_DE_CLE_D_ARETE, isWalkable, type ArchitectureBody, type Layer, type Scene, type WallSeg } from './monde/scene';
import { poserLesSols, type BatimentDeplace, type SceneDeLaPartie } from './monde/sceneDeLaPartie';
import { porterLEntite } from './planDeNavire';
import { bodyFootCells } from './sceneEdit/toitures';
import { decalage, porterLesCases } from './translationDeLaScene';

const cle = (x: number, y: number): string => `${x},${y}`;
const lire = (k: string): [number, number] => { const [x, y] = k.split(',').map(Number); return [x, y]; };
const corpsDe = (scene: Pick<Scene, 'architecture'>, id: string): ArchitectureBody | undefined => scene.architecture?.find((b) => b.id === id);
/** Les cases que borde l'arête `w`, ou celle qu'elle coupe en biais. */
const casesDuMur = (w: Pick<WallSeg, 'x' | 'y' | 'side'>): { x: number; y: number }[] => structureFaceCells({ structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } });
const mursDe = ({ walls = [] }: Pick<Scene, 'walls'>, cases: ReadonlySet<string>): WallSeg[] =>
  walls.filter((w) => casesDuMur(w).some((c) => cases.has(cle(c.x, c.y))));

/** Le corps d'architecture que borde l'arête `w`. */
export const batimentDeLArete = (scene: Pick<Scene, 'architecture'>, w: Pick<WallSeg, 'x' | 'y' | 'side'>): string | undefined =>
  scene.architecture?.find((b) => { const cases = bodyFootCells(b); return casesDuMur(w).some((c) => cases.has(cle(c.x, c.y))); })?.id;

/** La case du centre de l'emprise `e`. */
const centreDuContour = ({ contour }: Pick<NonNullable<Scene['emprises']>[number], 'contour'>): { x: number; y: number } => {
  const milieu = (cle: 'x' | 'y'): number => Math.round((Math.min(...contour.map((p) => p[cle])) + Math.max(...contour.map((p) => p[cle]))) / 2);
  return { x: milieu('x'), y: milieu('y') };
};

/** Les cases du bâtiment `id`, tous étages confondus. */
export const casesDuBatiment = (scene: Pick<Scene, 'architecture'>, id: string): ReadonlySet<string> => { const b = corpsDe(scene, id); return b ? bodyFootCells(b) : new Set(); };

/** Le bâtiment `id` tient-il `(dx, dy)` cases plus loin : sur un sol praticable, à l'écart de toute autre arête et de tout autre
 *  bâtiment, sans mur mitoyen à arracher ? VDM 51 l.165 */
export function batimentTientEn(scene: Scene, { corps, dx, dy }: BatimentDeplace, cat: Catalogue): boolean {
  const cases = casesDuBatiment(scene, corps);
  if (!cases.size || scene.deplacement === 'libre') return false;
  const siens = new Set(mursDe(scene, cases));
  const autres = new Set((scene.architecture ?? []).filter((b) => b.id !== corps).flatMap((b) => [...bodyFootCells(b)]));
  const neuves = new Set([...cases].map((k) => { const [x, y] = lire(k); return cle(x + dx, y + dy); }));
  return [...neuves].every((k) => cases.has(k) || (!autres.has(k) && scene.layers.every(({ z }) => isWalkable(scene, ...lire(k), z, undefined, cat) === (z === 0))))
    && !mursDe(scene, neuves).some((w) => !siens.has(w))
    && ![...siens].some((w) => casesDuMur(w).some((c) => autres.has(cle(c.x, c.y))));
}

/** `couche` dont les cases `cases` sont décalées, celles qu'elles couvrent prenant la place qu'elles quittent. */
function decalerLaCouche(couche: Layer, cases: readonly string[], w: number, dx: number, dy: number): Layer {
  const rang = (k: string) => { const [x, y] = lire(k); return y * w + x; };
  const vers = cases.map((k) => { const [x, y] = lire(k); return cle(x + dx, y + dy); });
  const quittees = cases.filter((k) => !vers.includes(k)), couvertes = vers.filter((k) => !cases.includes(k));
  const porter = <T>(avant: readonly T[]): T[] => {
    const apres = [...avant];
    cases.forEach((k, i) => { apres[rang(vers[i])] = avant[rang(k)]; });
    quittees.forEach((k, i) => { apres[rang(k)] = avant[rang(couvertes[i])]; });
    return apres;
  };
  return { ...couche, tiles: porter(couche.tiles), ...(couche.height ? { height: porter(couche.height) } : {}) };
}

/** `scene` où le bâtiment `deplacement.corps` a suivi son décalage, sans juger de sa place (`batimentTientEn`). PUR. */
export function deplacerLeBatiment(scene: SceneDeLaPartie, deplacement: BatimentDeplace, cat: Catalogue): SceneDeLaPartie {
  const { corps, dx, dy } = deplacement;
  const cases = casesDuBatiment(scene, corps);
  if (!cases.size || (!dx && !dy)) return scene;
  const carte = decalage(dx, dy), liste = [...cases], { w } = scene.dimensions, mpt = sceneMetresPerTile(scene);
  const siens = new Set(mursDe(scene, cases));
  const cles = new Map(scene.layers.flatMap(({ z }) => [
    ...liste.map((k): [string, string] => { const [x, y] = lire(k); return [collapsedTileKey(x, y, z), collapsedTileKey(x + dx, y + dy, z)]; }),
    ...[...siens].flatMap((m) => FABRIQUES_DE_CLE_D_ARETE.map((f): [string, string] => [f(m.x, m.y, m.side, z), f(m.x + dx, m.y + dy, m.side, z)])),
  ]));
  const dedans = (p: { x: number; y: number }): boolean => cases.has(cle(p.x, p.y));
  const zone = <Z extends { area: object }>(z: Z): boolean => { const a = z.area as { x?: number; y?: number; cx?: number; cy?: number }; return dedans({ x: a.x ?? garanti(a.cx, corps, 'case de la zone'), y: a.y ?? garanti(a.cy, corps, 'case de la zone') }); };
  const nues = scene.solsPoses?.couches ?? scene.layers;
  const { solsPoses, ...nue } = scene;
  return poserLesSols({
    ...nue,
    layers: nues.map((c) => decalerLaCouche(c, liste, w, dx, dy)),
    architecture: scene.architecture?.map((b) => (b.id === corps ? porterLesCases(architectureBodySchema, b, carte) : b)),
    walls: scene.walls?.map((m) => (siens.has(m) ? { ...m, x: m.x + dx, y: m.y + dy } : m)),
    entities: scene.entities.map((e) => {
      if (!dedans(e.pos)) return e;
      const { facing: _cap, ...porte } = porterLEntite(e, carte, 0, mpt, cat);
      return { ...porte, ...(e.facing && { facing: e.facing }) };
    }),
    ...(scene.emprises ? {
      emprises: scene.emprises.map((e) => {
        if (!dedans(centreDuContour(e))) return e;
        const portee = porterLesCases(empriseSchema, e, carte);
        return e.repere ? { ...portee, repere: { ...e.repere, x: e.repere.x + dx * mpt, z: e.repere.z + dy * mpt } } : portee;
      }),
    } : {}),
    ...(scene.restZones ? { restZones: scene.restZones.map((z) => (dedans(z.rect) ? { ...z, rect: { ...z.rect, x: z.rect.x + dx, y: z.rect.y + dy } } : z)) } : {}),
    ...(scene.effectZones ? { effectZones: scene.effectZones.map((z) => (zone(z) ? porterLesCases(sceneSchema.shape.effectZones, [z], carte)[0] : z)) } : {}),
    flags: Object.fromEntries(Object.entries(scene.flags ?? {}).map(([k, v]) => [cles.get(k) ?? k, v])),
    batimentsDeplaces: [...(scene.batimentsDeplaces ?? []), deplacement],
  } as SceneDeLaPartie, solsPoses?.poses ?? []);
}
