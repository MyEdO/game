/**
 * LES SORTIES D'UNE SCÈNE (MyEdO/game#7827) : où l'on quitte à pied la scène d'un lieu vers chacun de ses voisins sur la
 * carte du monde, et l'intérieur d'un de ses établissements vers la rue. Dérivées de la carte et du sol : aucune ne
 * s'écrit dans la scène. PUR.
 */
import { conditionCtxDe } from './bourseFlow';
import { adjacentWalkable } from './monde/exploreNav';
import { cheminsDepuis, type Pt } from './monde/path';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { rectJouable, startOf, type Scene, type SceneEntity } from './monde/scene';
import { memoByRefDeps } from './monde/sceneMemo';
import { entityBlockedAt } from './monde/sceneRules';
import {
  lieuDeLaScene,
  lieuDuGroupe,
  routeEnMer,
  type EtatDuLieuDuGroupe,
  type MapPlace,
  type MapRoute,
  sorteDuProfil,
} from './worldMap';
import { otherEnd, routesCliquables } from './routesDuPlan';
import { catalogueDu } from '../engine/catalogueDu';
import { chebyshev } from '../engine/grid';
import { DIR8_DELTA } from '../geometry/dir8';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';

/** Une sortie : le lieu voisin qu'elle gagne, la case d'où l'on part, et celle où l'on entre en venant de lui. */
export interface SortieDeLaScene { lieu: IdDeLieu; pos: Pt; entree: Pt }

type EtatDesSorties = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'une case perd à s'écarter de la direction du lieu, pour une case gagnée vers lui. */
const ECART_A_LA_DIRECTION = 0.5;
/** Ce que lui coûte, en cases, chaque case voisine qu'un corps occupe. */
const ENCOMBREMENT = 1.5;
/** De combien de cases le groupe est déjà entré dans la scène quand il y arrive par une sortie. */
const PAS_D_ENTREE = 3;
/** Le plus petit écart, en cases, entre deux sorties. */
const ENTRE_DEUX_SORTIES = 4;

const sortiesParScene = memoByRefDeps<Scene, SortieDeLaScene[]>();

/** Un voisin du lieu, et la route qui y mène. */
interface Voisin { lieu: MapPlace; route: MapRoute }

/** Les sorties de la scène `scene` du lieu `ici` vers ses `voisins`, dans leur ordre : pour chacun, la case de la zone
 *  jouable que le départ de la scène atteint à pied, à l'écart des sorties déjà posées : au plus près du quai
 *  (l'établissement `port` de la scène) par une route de mer, sinon la plus avancée dans sa direction sur la carte (le
 *  nord vers y 0, l'ouest vers x 0). */
function sortiesVers(scene: Scene, ici: MapPlace, voisins: readonly Voisin[], cat: Catalogue): SortieDeLaScene[] {
  return sortiesParScene(scene, [ici, cat, ...voisins.flatMap((v) => [v.lieu, v.route])], () => {
    const depart = startOf(scene);
    if (!depart) return [];
    const { x, y, w, h } = rectJouable(scene);
    const [cx, cy] = [x + (w - 1) / 2, y + (h - 1) / 2];
    const chemins = cheminsDepuis(scene, depart, { blocked: new Set() }, cat);
    const z = depart.z ?? 0;
    const atteintes = Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w), z })).flatMap((c) => {
      const chemin = chemins.vers(c);
      return chemin ? [{ c, chemin, gene: Object.values(DIR8_DELTA).filter((d) => entityBlockedAt(scene, c.x + d.gx, c.y + d.gy, z, cat)).length }] : [];
    });
    const quai = scene.entities.find((e) => 'etablissement' in e && e.etablissement?.id === sorteDuProfil('port', cat).id)?.pos;
    const posees: SortieDeLaScene[] = [];
    for (const { lieu: { id, pos }, route } of voisins) {
      const [dx, dy] = [pos.x - ici.pos.x, pos.y - ici.pos.y];
      const loin = Math.hypot(dx, dy) || 1;
      const vaut = ({ c, gene }: typeof atteintes[number]) => (quai && routeEnMer(route, cat) ? -Math.hypot(c.x - quai.x, c.y - quai.y) : ((c.x - cx) * dx + (c.y - cy) * dy - ECART_A_LA_DIRECTION * Math.abs((c.x - cx) * dy - (c.y - cy) * dx)) / loin - ENCOMBREMENT * gene);
      const libres = atteintes.filter(({ c }) => posees.every((p) => chebyshev(p.pos, c) >= ENTRE_DEUX_SORTIES));
      if (!libres.length) continue;
      const { chemin } = libres.reduce((a, b) => (vaut(b) > vaut(a) ? b : a));
      posees.push({ lieu: id, pos: chemin[chemin.length - 1], entree: chemin[Math.max(0, chemin.length - 1 - PAS_D_ENTREE)] });
    }
    return posees;
  });
}

/** Les sorties de la scène `scene` du lieu `ici` vers les voisins que le groupe connaît (`routesCliquables`) ; aucune
 *  quand la scène n'a pas de dehors autour de sa zone jouable (`Scene.zoneJouable`). */
function sortiesDuLieuDansSaScene(s: EtatDesSorties, ici: MapPlace, scene: Scene): SortieDeLaScene[] {
  if (!scene.zoneJouable || !s.worldMap) return [];
  const { places } = s.worldMap;
  const cat = catalogueDu(s);
  const routes = routesCliquables(s.worldMap, ici.id, conditionCtxDe(s)).map(({ route }) => route).sort((a, b) => Number(routeEnMer(a, cat)) - Number(routeEnMer(b, cat)));
  return sortiesVers(scene, ici, places.flatMap((lieu): Voisin[] => {
    const route = routes.find((r) => otherEnd(r, ici.id) === lieu.id);
    return route ? [{ lieu, route }] : [];
  }), cat);
}

/** L'établissement du lieu `ici` dont la scène `scene` est l'intérieur (`PlaceService.scene`) ; `undefined` si elle ne
 *  l'est d'aucun. */
const interieurDe = (ici: MapPlace | undefined, scene: string | undefined) =>
  ici?.services?.find((x) => x.scene !== undefined && x.scene.id === scene);

/** Le groupe se tient-il à l'intérieur d'un établissement de son lieu ? */
export const aLInterieur = (s: EtatDuLieuDuGroupe & Pick<Jeu, 'scene'>): boolean => interieurDe(lieuDuGroupe(s), s.scene?.id) !== undefined;

/** Les sorties de la scène où se tient le groupe : vers les voisins dans la scène de son lieu, vers ce lieu à l'intérieur
 *  d'un de ses établissements, là où l'on y entre ; aucune ailleurs. */
export function sortiesDeLaScene(s: EtatDesSorties): SortieDeLaScene[] {
  const ici = lieuDuGroupe(s);
  if (!ici || !s.scene) return [];
  if (s.scene.id === ici.scene.id) return sortiesDuLieuDansSaScene(s, ici, s.scene);
  const seuil = interieurDe(ici, s.scene.id) && startOf(s.scene);
  return seuil ? [{ lieu: ici.id, pos: seuil, entree: seuil }] : [];
}

/** Où le groupe entre dans la scène `scene` de son lieu : devant la porte de l'établissement qu'il quitte, sinon par la
 *  sortie qui ramène au lieu dont il quitte la scène ; `undefined` sans l'une ni l'autre. */
export function entreeDansLaScene(s: EtatDesSorties, scene: Scene): Pt | undefined {
  const ici = lieuDuGroupe(s);
  if (!ici) return undefined;
  const quitte = interieurDe(ici, s.scene?.id);
  const porte = quitte && porteDe(scene, quitte.id);
  const depart = startOf(scene);
  if (porte) return (depart && adjacentWalkable(scene, porte, depart, catalogueDu(s))) ?? undefined;
  const depuis = lieuDeLaScene(s.worldMap, s.scene?.id);
  return depuis && sortiesDuLieuDansSaScene(s, ici, scene).find((x) => x.lieu === depuis.id)?.entree;
}

/** L'entité de `scene` où l'on entre dans l'établissement `id`. */
const porteDe = (scene: Scene, id: string): SceneEntity | undefined => scene.entities.find((e) => e.etablissement?.id === id);

/** Ce qui mène le groupe à la personne `qui` depuis la scène de son lieu où il se tient : elle, si la scène la montre ; la
 *  porte de l'établissement où elle est ; ou dehors, `'sortir'`, quand il est à l'intérieur d'un autre ; `null` si aucune
 *  scène du lieu ne la porte. */
export function versLaPersonne(s: EtatDesSorties, qui: string): { entite: string } | 'sortir' | null {
  const ici = lieuDuGroupe(s);
  if (!ici || !s.scene) return null;
  const porte = (scene: Scene | undefined) => !!scene?.entities.some((e) => e.id === qui);
  if (porte(s.scene)) return { entite: qui };
  const la = ici.services?.find((x) => x.scene && porte(sceneDuRegistre(x.scene.id)));
  if (s.scene.id !== ici.scene.id) return la || porte(sceneDuRegistre(ici.scene.id)) ? 'sortir' : null;
  const entree = la && porteDe(s.scene, la.id);
  return entree ? { entite: entree.id } : null;
}
