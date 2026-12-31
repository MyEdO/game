/**
 * LE POINTEUR DE L'ÉDITEUR DE CARTE (#3508) : appui, glissé et relâché d'un point de la carte, routés vers les
 * écrivains de `../sceneEdit` selon l'outil actif. PUR, sans hôte : l'éditeur désigne la
 * carte par lui, ne fournissant que le point visé. Chaque appel rend l'effet du geste (la scène écrite et
 * si elle ouvre un cran d'annulation, la sélection désignée, la case tracée d'une volée) et le geste en cours, que
 * l'hôte repasse au pas suivant.
 */
import type { IdsDesAutresScenes } from '../monde/idsDEntites';
import { entitesEnCaseEtage } from '../monde/decorIndex';
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { canonEdge, type Scene, type CellSide } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import { ancreDuDecor } from '../monde/footprint';
import { appliquerOutil, validerRectangle, type GesteDOutil } from '../sceneEdit/outils';
import { addArchitectureBody, addFacadeSection } from '../sceneEdit/architecture';
import { moveSel, resizeSel } from '../sceneEdit/selection';
import { poserLeDecorAuPoint } from '../sceneEdit/entites';
import { rectFrom } from '../sceneEdit/terrain';
import { type Pt } from '../sceneEdit/toitures';
import { caseDe } from '../../data/schemas/props.types';
import {
  dansLaCarte,
  empriseDuPinceau,
  hitAt,
  nearestEdge,
  pickArchitectureEdge,
  pickWallEdge,
  type Layers,
  type Sel,
  type SorteDePorteur,
  type Tool,
} from '../sceneEditLecture';
import { FORMULAIRES, selDuPorteur } from '../porteursDuProjet';
import { provenanceDesNavires } from '../planDeNavire';
import { RAYON_DU_LIEU, auCadre } from '../routesDuPlan';
import { pointsPosesDeLaRoute } from '../mesureDesRoutes';
import {
  type WorldMap,
  cadreDe,
} from '../worldMap';
import { lieuDuNoeud, planDuCadre } from '../carteEnVue';
import type { IdDeRegion } from '../../lib/idDeLieu';
import {
  ajouterPassage,
  ajouterPose,
  ajouterTrace,
  ajouterZone,
  deplacerLeSymboleDeVille,
  deplacerPassage,
  deplacerPoi,
  deplacerPoint,
  deplacerPose,
  deplacerSommet,
  deplacerSommetDeRegion,
  majLieu,
  retirerPassage,
  tracerLeContourDeRegion,
} from '../worldMapEdit';
import { decorNeuf, lieuNeuf, poiNeuf, regionNeuve, routeLiee } from '../sceneEdit/surLaCarte';
import { LARGEUR_DU_TRACE } from '../decorDeCarte';
import type { z } from 'zod';
import { idDeMotifDeTraceSchema, idDeMotifDeZoneSchema, idDeMotifPoseSchema } from '../../data/schemas/grammaire/valeurs/motifs';

/** Ce que l'éditeur tient autour du geste : l'outil, la couche, le pinceau, la rencontre que l'outil de rencontre
 *  complète et la fiche qu'il pose, les calques visibles, la sélection, le rectangle du terrain, le mode
 *  architecture (`null` hors de lui) avec la couche de ses arêtes, son action et son corps, le catalogue sous lequel
 *  la pose juge sa fiche (`appliquerOutil`), et les ids d'entité des autres scènes du projet, qu'une pose ne reprend pas. */
export interface ContexteDuPointeur {
  tool: Tool;
  placementDePersonnages?: boolean;
  z: number;
  brush: number;
  encId: string;
  encRef: string;
  layers: Layers;
  sel: Sel;
  terrainRect: boolean;
  architecture: { z: number; action: 'selection' | 'facade'; bodyId: string | null; apparence?: string } | null;
  catalogue: Catalogue;
  autres: IdsDesAutresScenes;
}

/** Un point du plan du document ouvert : la case visée et ses coordonnées fractionnaires de case. Sur la scène, le plan
 *  de `planDuPointeur` ; `f` est le point touché, sur la surface que le rayon frappe (le dessus d'une table) : c'est sa
 *  case, `caseDe(f)`, que désigne et où pose un geste d'entité, pas la case du triangle touché. Sur la carte du monde,
 *  le plan de l'élément `Plan` de l'éditeur, en unités de la position d'un lieu (`MapPlace.pos`, `BORNES_DE_CARTE`) :
 *  le point `(u, v)` du cadre du `Plan` (0..1 sur chaque axe, comme `PointDuPlan`) y vaut
 *  `f = (u, v) × UNITES_DU_PLAN_DE_CARTE`, sa case la partie entière. */
export interface PointDeCarte {
  case: Pt;
  f: Pt;
}

/** Le geste en cours entre l'appui et le relâché. `trait` : un pinceau, `cran` une fois sa première écriture faite,
 *  `trace` les cases que ses écritures ont couvertes ; `volee` : le tracé d'une volée, sa dernière case ;
 *  `rectangle` : un rectangle tiré depuis `depart` ; `deplacement` et `redimension` : la sélection `sel` qu'il
 *  déplace ou redimensionne, `deplace` une fois la scène écrite ; `deplacement` garde le point `depuis` de l'appui et,
 *  pour un décor, sa `prise` : l'écart de son ancre à ce point, que le glissé conserve. */
export type GesteEnCours =
  | { sorte: 'trait'; cran: boolean; trace: readonly Pt[] }
  | { sorte: 'volee'; dernier: Pt }
  | { sorte: 'rectangle'; depart: Pt; rect: RectDeCases }
  | { sorte: 'deplacement'; sel: Sel; depuis: PointDeCarte; prise?: Pt; deplace: boolean }
  | { sorte: 'redimension'; sel: Sel; deplace: boolean }
  | GesteSurLaCarte;

/** Le geste en cours sur le plan de la carte du monde : `lieu`, le glissé du lieu `id` appuyé au point `depuis`,
 *  `deplace` une fois la carte écrite ; `pose`, celui d'une pose du décor, `symbole`, celui du symbole de la ville `id`,
 *  comme celui d'un lieu ; `sommet`, `point`, `contour` et
 *  `passage`, celui du sommet de rang `rang` du contour d'une zone du décor, du point de ce rang d'un tracé, du sommet
 *  de ce rang du contour d'une région ou du point de ce rang d'une route, comme celui d'un lieu ;
 *  `liaison`, la route tirée depuis le lieu `depuis`, son bout au point `bout` ; `esquisse`, le contour d'une zone ou le
 *  tracé que l'outil du décor pose (`OUTILS_DU_DECOR`), ou le contour d'une région neuve (outil `region`), ses `points`
 *  appuyés jusqu'ici, hors de la carte tant qu'il n'est pas fini ; `poi`, sur le plan d'un lieu, le glissé de son point d'intérêt `id`, comme celui d'un lieu. */
export type GesteSurLaCarte =
  | { sorte: 'lieu' | 'pose' | 'symbole'; id: string; depuis: Pt; deplace: boolean }
  | { sorte: 'poi'; id: string; depuis: Pt; deplace: boolean }
  | { sorte: 'sommet' | 'point' | 'contour' | 'passage'; id: string; rang: number; depuis: Pt; deplace: boolean }
  | { sorte: 'liaison'; depuis: string; bout: Pt }
  | { sorte: 'esquisse'; points: readonly Pt[] };

/** L'effet d'un pas du pointeur. `scene` : la scène écrite, `cran` vrai quand elle ouvre un cran d'annulation,
 *  faux quand elle prolonge celui du geste ; `sel` (présente) : la sélection désignée, `null` pour aucune ; `encId` :
 *  la rencontre que l'outil de rencontre a complétée ; `volee` : la case que le tracé de volée bascule ;
 *  `architectureFinie` : l'action d'architecture est consommée. */
export interface EffetDuPointeur {
  geste: GesteEnCours | null;
  scene?: Scene;
  cran?: boolean;
  sel?: Sel;
  encId?: string;
  volee?: Pt;
  architectureFinie?: true;
}

const memeCase = (a: Pt, b: Pt) => a.x === b.x && a.y === b.y;

/** Distance (cases) sous laquelle un relâché reste un clic : la sélection ne bouge pas. */
const SEUIL_DU_GLISSE = 0.05;

/** La couche dont le plan porte le point du pointeur : celle des arêtes d'architecture en mode architecture, la
 *  couche éditée sinon. */
export function planDuPointeur(ctx: ContexteDuPointeur): number {
  return ctx.architecture?.z ?? ctx.z;
}

/** La case du point fractionnaire `f` et l'arête de cette case la plus proche de lui. */
function areteDuPoint(f: Pt): { p: Pt; side: CellSide } {
  const p = { x: Math.round(f.x), y: Math.round(f.y) };
  return { p, side: nearestEdge(f.x - p.x, f.y - p.y) };
}

/** L'arête canonique que l'outil murs viserait au point `pt` (cloison ou porte), `null` pour tout autre outil. */
export function areteVisee(ctx: ContexteDuPointeur, pt: PointDeCarte): { x: number; y: number; side: 'N' | 'E' } | null {
  if (ctx.tool.mode !== 'arete' || (ctx.tool.paint !== 'wall' && ctx.tool.paint !== 'door')) return null;
  const { p, side } = areteDuPoint(pt.f);
  return canonEdge(p.x, p.y, side);
}

const gesteDOutil = (ctx: ContexteDuPointeur): GesteDOutil => ({ z: ctx.z, brush: ctx.brush, encId: ctx.encId, encRef: ctx.encRef, autres: ctx.autres });

/** Un pas de pinceau à la case `p` : la gomme ouvre un cran par écriture, les autres pinceaux un seul pour le trait.
 *  Le trait trace l'emprise du pinceau des outils qui la peignent, la seule case `p` de la gomme et des cases d'une
 *  zone. */
function peindre(scene: Scene, ctx: ContexteDuPointeur, trait: Extract<GesteEnCours, { sorte: 'trait' }>, p: Pt): EffetDuPointeur {
  if (trait.trace.some((t) => memeCase(t, p))) return { geste: trait };
  const out = appliquerOutil(scene, ctx.tool, p, gesteDOutil(ctx), ctx.catalogue);
  if (!out || out.scene === scene) return { geste: trait };
  const emprise = ctx.tool.mode === 'gomme' || ctx.tool.mode === 'casesDeZone' ? 1 : ctx.brush;
  const trace = [...trait.trace, ...empriseDuPinceau(scene.dimensions, p, emprise).filter((c) => !trait.trace.some((t) => memeCase(t, c)))];
  return { geste: { sorte: 'trait', cran: true, trace }, scene: out.scene, cran: ctx.tool.mode === 'gomme' || !trait.cran };
}

const rectangle = (p: Pt): EffetDuPointeur => ({ geste: { sorte: 'rectangle', depart: p, rect: { x: p.x, y: p.y, w: 1, h: 1 } } });

/** L'appui de l'outil de sélection : une façade sous le point, la façade posée sur l'arête en action « façade » (de
 *  l'apparence préréglée du crénelage, sur le corps actif, sinon sur un corps neuf du type
 *  `defauts-de-compilation.json › ouvrage`), la chose désignée sous la case en mode architecture ; hors de lui, une arête de mur proche l'emporte sur la case. Une
 *  chose désignée sous la case ouvre son déplacement ; sans elle, une case des ponts d'un navire désigne son entité
 *  (`provenanceDesNavires`), sans la déplacer. */
function selectionner(scene: Scene, ctx: ContexteDuPointeur, pt: PointDeCarte): EffetDuPointeur {
  const p = caseDe(pt.f.x, pt.f.y);
  if (ctx.placementDePersonnages) {
    // Un mur proche ou un décor sur la même case ne masque pas le personnage. MyEdO/game#6787
    const personnage = entitesEnCaseEtage(scene, p.x, p.y, ctx.z, ctx.catalogue).find((e) => e.kind === 'personnage');
    if (!personnage) return { geste: null, sel: null };
    const sel: Sel = { type: 'entity', id: personnage.id };
    return { geste: { sorte: 'deplacement', sel, depuis: pt, deplace: false }, sel };
  }
  const a = ctx.architecture;
  if (a) {
    const facade = pickArchitectureEdge(scene, pt.f.x, pt.f.y, a.z);
    if (facade) return { geste: null, sel: facade, architectureFinie: true };
    const { p, side } = areteDuPoint(pt.f);
    const corps = a.bodyId ? { scene, id: a.bodyId } : a.apparence !== undefined ? addArchitectureBody(scene, ctx.catalogue['defauts-de-compilation.json'].ouvrage, { x: p.x, y: p.y, w: 1, h: 1 }) : undefined;
    if (a.action === 'facade' && corps) {
      const out = addFacadeSection(corps.scene, corps.id, { ...canonEdge(p.x, p.y, side), ...(a.z ? { z: a.z } : {}) }, a.apparence, ctx.catalogue);
      return out
        ? { geste: null, scene: out.scene, cran: true, sel: { type: 'facadeSection', bodyId: corps.id, id: out.id }, architectureFinie: true }
        : { geste: null, architectureFinie: true };
    }
  } else {
    const mur = pickWallEdge(scene, pt.f.x, pt.f.y, ctx.z);
    if (mur) return { geste: null, sel: { type: 'wall', x: mur.x, y: mur.y, side: mur.side, z: ctx.z } };
  }
  const sel = hitAt(scene, p, ctx.layers, ctx.z, a?.bodyId ?? undefined, pt.f, ctx.catalogue);
  if (!sel) {
    const navire = provenanceDesNavires(scene, ctx.catalogue).cases.get(`${p.x},${p.y},${ctx.z}`);
    return { geste: null, sel: navire === undefined ? null : { type: 'entity', id: navire } };
  }
  const decor = decorDeLaSelection(scene, sel);
  const ancre = decor && ancreDuDecor(scene.entities.find((e) => e.id === decor)!, sceneMetresPerTile(scene), ctx.catalogue);
  const prise = ancre && { x: ancre.x - pt.f.x, y: ancre.y - pt.f.y };
  return { geste: { sorte: 'deplacement', sel, depuis: pt, ...(prise ? { prise } : {}), deplace: false }, sel };
}

/** L'appui au point `pt`. */
export function appuyer(scene: Scene, ctx: ContexteDuPointeur, pt: PointDeCarte): EffetDuPointeur {
  const p = pt.case;
  if (!dansLaCarte(scene, p)) return { geste: null };
  const tool = ctx.tool;
  switch (tool.mode) {
    case 'selection':
      return selectionner(scene, ctx, pt);
    case 'terrain':
      return ctx.terrainRect ? rectangle(p) : peindre(scene, ctx, { sorte: 'trait', cran: false, trace: [] }, p);
    case 'zone':
      return rectangle(p);
    case 'casesDeZone':
    case 'hauteur':
    case 'gomme':
      return peindre(scene, ctx, { sorte: 'trait', cran: false, trace: [] }, p);
    case 'escalier':
      return { geste: { sorte: 'volee', dernier: p }, volee: p };
    case 'entite':
    case 'emplacement':
    case 'entree':
    case 'rencontre':
    case 'arete': {
      const cible = tool.mode === 'arete' ? areteDuPoint(pt.f) : { p: caseDe(pt.f.x, pt.f.y), side: undefined };
      const out = appliquerOutil(scene, tool, cible.p, { ...gesteDOutil(ctx), side: cible.side, point: pt.f }, ctx.catalogue);
      if (!out) return { geste: null };
      return {
        geste: null,
        ...(out.scene !== scene ? { scene: out.scene, cran: true } : {}),
        ...(out.encId && out.encId !== ctx.encId ? { encId: out.encId } : {}),
        ...(out.sel ? { sel: out.sel } : {}),
      };
    }
  }
}

/** La saisie de la poignée de redimensionnement de la sélection. */
export function saisirLaPoignee(ctx: ContexteDuPointeur): GesteEnCours {
  return { sorte: 'redimension', sel: ctx.sel, deplace: false };
}

/** Le glissé du geste `geste` au point `pt` : le même pas qu'à l'appui pour un pinceau, le rectangle étiré, la
 *  sélection déplacée ou redimensionnée (un cran au premier pas réel), la case suivante d'une volée. */
export function glisser(scene: Scene, ctx: ContexteDuPointeur, geste: GesteEnCours | null, pt: PointDeCarte): EffetDuPointeur {
  const p = pt.case;
  if (!geste) return { geste: null };
  switch (geste.sorte) {
    case 'trait':
      return peindre(scene, ctx, geste, p);
    case 'rectangle':
      return { geste: { ...geste, rect: rectFrom(geste.depart, p) } };
    case 'volee':
      return !dansLaCarte(scene, p) || memeCase(p, geste.dernier) ? { geste } : { geste: { sorte: 'volee', dernier: p }, volee: p };
    case 'deplacement':
      if (!geste.deplace && memeCase(p, geste.depuis.case)) return { geste };
      return deplacer(scene, geste, pt, ctx.catalogue);
    case 'redimension':
      return { geste: { ...geste, deplace: true }, scene: resizeSel(scene, geste.sel, p), cran: !geste.deplace };
    case 'lieu':
    case 'symbole':
    case 'poi':
    case 'pose':
    case 'sommet':
    case 'point':
    case 'contour':
    case 'passage':
    case 'liaison':
    case 'esquisse':
      return { geste };
  }
}

/** L'id du décor que la sélection désigne, `undefined` pour toute autre sélection. */
function decorDeLaSelection(scene: Scene, sel: Sel): string | undefined {
  return sel?.type === 'entity' && scene.entities.some((e) => e.id === sel.id && e.kind === 'prop') ? sel.id : undefined;
}

/** Le pas d'un déplacement au point `pt` : un décor se pose au point (`poserLeDecorAuPoint` : case, calage, appui),
 *  toute autre sélection à la case ; un cran au premier pas réel. */
function deplacer(scene: Scene, geste: Extract<GesteEnCours, { sorte: 'deplacement' }>, pt: PointDeCarte, cat: Catalogue): EffetDuPointeur {
  const decor = decorDeLaSelection(scene, geste.sel);
  const prise = geste.prise ?? { x: 0, y: 0 };
  const scenePosee = decor ? poserLeDecorAuPoint(scene, decor, { x: pt.f.x + prise.x, y: pt.f.y + prise.y }, cat) : moveSel(scene, geste.sel, pt.case, cat);
  return { geste: { ...geste, deplace: true }, scene: scenePosee, cran: !geste.deplace };
}

/** Le relâché du geste `geste` au point `pt` : un rectangle se valide (zone ou terrain), un décor déplacé se pose au
 *  point du relâché (l'hôte ne rend un glissé qu'au changement de case), tout autre geste finit. */
export function relacher(scene: Scene, ctx: ContexteDuPointeur, geste: GesteEnCours | null, pt: PointDeCarte): EffetDuPointeur {
  if (geste?.sorte === 'deplacement') {
    const bouge = geste.deplace || Math.hypot(pt.f.x - geste.depuis.f.x, pt.f.y - geste.depuis.f.y) >= SEUIL_DU_GLISSE;
    if (!decorDeLaSelection(scene, geste.sel) || !bouge) return { geste: null };
    const effet = deplacer(scene, geste, pt, ctx.catalogue);
    return { geste: null, ...(effet.scene !== scene ? { scene: effet.scene, cran: effet.cran } : {}) };
  }
  if (geste?.sorte !== 'rectangle') return { geste: null };
  const out = validerRectangle(scene, ctx.tool, rectFrom(geste.depart, pt.case), ctx.z);
  return out ? { geste: null, scene: out.scene, cran: true, ...(out.sel ? { sel: out.sel } : {}) } : { geste: null };
}

/** L'effet d'un pas du pointeur sur le plan de la carte du monde : la carte écrite, `cran` vrai quand elle ouvre un cran
 *  d'annulation ; la sélection désignée (présente), `null` pour aucune. */
export interface EffetSurLaCarte {
  geste: GesteEnCours | null;
  carte?: WorldMap;
  cran?: boolean;
  sel?: Sel;
}

/** Le nœud des motifs que pose chaque outil du décor de la carte, celui du motif de l'élément qu'il pose : une pose
 *  (`motif`), une zone (`etendue`), un tracé (`trace`). Son premier motif est celui de l'outil choisi. #5630 */
export const MOTIFS_DES_OUTILS = { motif: idDeMotifPoseSchema, etendue: idDeMotifDeZoneSchema, trace: idDeMotifDeTraceSchema } as const;
const OUTILS_DU_DECOR = Object.keys(MOTIFS_DES_OUTILS) as (keyof typeof MOTIFS_DES_OUTILS)[];

/** Un outil du décor de la carte et le motif qu'il pose, de son nœud (`MOTIFS_DES_OUTILS`). */
export type OutilDuDecor = { [M in (typeof OUTILS_DU_DECOR)[number]]: { mode: M; motif: z.output<(typeof MOTIFS_DES_OUTILS)[M]> } }[(typeof OUTILS_DU_DECOR)[number]];

/** L'outil du décor `mode`, à son premier motif (`MOTIFS_DES_OUTILS`). */
export const outilDuDecor = (mode: OutilDuDecor['mode']): OutilDuDecor => ({ mode, motif: MOTIFS_DES_OUTILS[mode].options[0] }) as OutilDuDecor;

/** Les outils du pointeur sur la carte du monde : sélectionner un lieu, une route, un élément du décor ou une région
 *  (et glisser le lieu, la pose, le sommet ou le point), poser un lieu sur le fond, tirer une route d'un lieu à un autre et la faire passer par un point,
 *  ceux du décor (`OUTILS_DU_DECOR`), et tracer le contour d'une région neuve. */
export const OUTILS_DE_LA_CARTE = ['selection', 'lieu', 'chemin', ...OUTILS_DU_DECOR, 'region'] as const;
export type OutilDeLaCarte = (typeof OUTILS_DE_LA_CARTE)[number];

/** L'outil `outil` est-il un outil du décor (`OUTILS_DU_DECOR`) ? */
export const estOutilDuDecor = <O extends { mode: string }>(outil: O): outil is O & OutilDuDecor => (OUTILS_DU_DECOR as readonly string[]).includes(outil.mode);

/** La demi-largeur du trait, en unités du cadre de la carte (`CADRE`), où un point touche une route, et au moins un
 *  tracé. */
const DEMI_TRAIT = 1.5;

/** La sélection du lieu ou de la route `id`, du type que déclare son porteur (`FORMULAIRES`, `sel`). */
const selDuLieu = (id: string): Sel => ({ type: FORMULAIRES.lieu.sel!, id });
const selDeLaRoute = (id: string): Sel => ({ type: FORMULAIRES.route.sel!, id });

/** Celui des `points` que touche le point `f`, le plus proche : un lieu de la carte, un point d'intérêt du plan d'un
 *  lieu, dont les médaillons ont la même taille. */
function pointSous<P extends { pos: Pt }>(points: readonly P[], f: Pt): P | undefined {
  const c = auCadre(f);
  const distance = (pos: Pt) => { const q = auCadre(pos); return Math.hypot(q.x - c.x, q.y - c.y); };
  return points.filter((p) => distance(p.pos) <= RAYON_DU_LIEU).sort((a, b) => distance(a.pos) - distance(b.pos))[0];
}

/** La carte projetée à un cadre (`planDuCadre`) : ce que le pointeur y touche. MyEdO/game#4277 */
type CadreVu = ReturnType<typeof planDuCadre>;

/** La carte `carte` projetée au cadre `cadre` (`planDuCadre`), sur tous ses lieux et toutes ses routes, sous le
 *  catalogue `cat`. MyEdO/game#4277 */
const cadreVu = (carte: WorldMap, cadre: IdDeRegion | null, cat: Catalogue): CadreVu => planDuCadre(carte, cadre, carte, () => undefined, cat);

/** Le nœud du cadre `vu` que touche le point `f`, le plus proche (`pointSous`), et sa sorte : `lieu`, un lieu du cadre ;
 *  `dehors`, un lieu d'un autre cadre posé au bord, bout d'une route qui sort de la ville, son id celui du lieu que
 *  désigne sa sortie (`lieuDuNoeud`) ; `symbole`, le symbole d'une ville, son id celui de sa région. MyEdO/game#4277,
 *  MyEdO/game#7300 */
function noeudSous(vu: CadreVu, f: Pt): { sorte: 'lieu' | 'dehors' | 'symbole'; id: string } | undefined {
  const n = pointSous(vu.noeuds, f);
  if (!n) return undefined;
  if (!('pos' in n.porteur)) return { sorte: 'symbole', id: n.id };
  return { sorte: !n.l.sortie && vu.carte.places.some((x) => x.id === n.id) ? 'lieu' : 'dehors', id: lieuDuNoeud(n.l) };
}

/** La distance, en unités du cadre, du point `c` du cadre au segment du plan de `a` à `b`. */
function distanceAuSegment(c: Pt, a: Pt, b: Pt): number {
  return Math.sqrt(carreDeLaDistanceAuSegment(c, auCadre(a), auCadre(b)));
}

/** Celui des `traits` dont la distance au point `f` (`distance`, au point du cadre) le touche, sous sa demi-largeur
 *  (`demiLargeur`), le plus proche. */
function traitSous<T>(traits: readonly T[], f: Pt, distance: (t: T, c: Pt) => number, demiLargeur: (t: T) => number): T | undefined {
  const c = auCadre(f);
  return traits.map((t) => ({ t, d: distance(t, c) })).filter(({ t, d }) => d <= demiLargeur(t)).sort((a, b) => a.d - b.d)[0]?.t;
}

/** La route du cadre `vu` dont le trait, chaque tronçon de son tracé (`trace`), touche le point `f`, la plus proche.
 *  MyEdO/game#4277, MyEdO/game#7300 */
function routeSous(vu: CadreVu, f: Pt): CadreVu['routes'][number] | undefined {
  return traitSous(vu.routes, f, (r, c) => Math.min(...r.trace.slice(1).map((b, i) => distanceAuSegment(c, r.trace[i], b))), () => DEMI_TRAIT);
}

/** Le sommet ou le point, parmi ceux des `elements` (`points`), que touche le point `f`, le plus proche (`pointSous`) :
 *  l'id de son élément et son rang. */
const rangSous = <E extends { id: string }>(elements: readonly E[], points: (e: E) => readonly Pt[], f: Pt) =>
  pointSous(elements.flatMap((e) => points(e).map((pos, rang) => ({ pos, id: e.id, rang }))), f);

/** Le glissé qu'ouvre, au point `f`, le point touché d'une route posée au cadre `cadre` de la carte `carte`
 *  (`pointsPosesDeLaRoute`), sa route sélectionnée ; aucun sans lui. MyEdO/game#5629 */
function prendreLePassage(carte: WorldMap, cadre: IdDeRegion | null, f: Pt): EffetSurLaCarte | undefined {
  const passage = rangSous(carte.routes, (r) => pointsPosesDeLaRoute(carte, r, cadre), f);
  return passage && { geste: { sorte: 'passage', id: passage.id, rang: passage.rang, depuis: f, deplace: false }, sel: selDeLaRoute(passage.id) };
}

/** L'appui de l'outil chemin au point `f` hors d'un nœud, la carte `carte` vue `vu` à son cadre `cadre` : un point de route touché ouvre son glissé
 *  (`prendreLePassage`) ; sinon la route touchée passe par `f`, au rang du tronçon touché, sur un cran, et ce point se glisse ;
 *  une route d'un autre cadre (`cadreDe`) se sélectionne seulement. MyEdO/game#5629 */
function tracerLaRoute(carte: WorldMap, cadre: IdDeRegion | null, vu: CadreVu, f: Pt): EffetSurLaCarte {
  const pris = prendreLePassage(carte, cadre, f);
  if (pris) return pris;
  const vue = routeSous(vu, f);
  const route = vue && carte.routes.find((r) => r.id === vue.route);
  if (!route) return { geste: null };
  if (cadreDe(carte, { route: route.id }) !== cadre) return { geste: null, sel: selDeLaRoute(route.id) };
  const ecarts = vue.trace.slice(1).map((b, i) => distanceAuSegment(auCadre(f), vue.trace[i], b));
  const rang = Math.min(ecarts.indexOf(Math.min(...ecarts)), route.points?.length ?? 0);
  return { geste: { sorte: 'passage', id: route.id, rang, depuis: f, deplace: true }, carte: ajouterPassage(carte, route.id, rang, f), cran: true, sel: selDeLaRoute(route.id) };
}

/** L'appui de la sélection au point `pt` du cadre `cadre` de la carte `carte`, vu `vu`, hors d'un nœud : un point de route touché (`prendreLePassage`), une pose touchée du décor du cadre, un sommet d'une zone, un point d'un tracé ou un sommet du contour d'une région touché se sélectionne et ouvre son glissé
 *  (`rangSous`) ; sinon se sélectionne la route touchée, puis le tracé touché, puis la zone dont le contour contient le
 *  point (la dernière posée, dessinée dessus), puis la région dont le contour le contient (la dernière déclarée) ;
 *  sinon rien. #5630 MyEdO/game#5490 */
function selectionnerSurLaCarte(carte: WorldMap, cadre: IdDeRegion | null, vu: CadreVu, pt: PointDeCarte): EffetSurLaCarte {
  const passage = prendreLePassage(carte, cadre, pt.f);
  if (passage) return passage;
  const decor = vu.carte.decor ?? { poses: [], zones: [], traces: [] };
  const pose = pointSous(decor.poses, pt.f);
  if (pose) return { geste: { sorte: 'pose', id: pose.id, depuis: pt.f, deplace: false }, sel: selDuPorteur('pose', pose.id) };
  const sommet = rangSous(decor.zones, (z) => z.contour, pt.f);
  if (sommet) return { geste: { sorte: 'sommet', id: sommet.id, rang: sommet.rang, depuis: pt.f, deplace: false }, sel: selDuPorteur('etendue', sommet.id) };
  const point = rangSous(decor.traces, (t) => t.points, pt.f);
  if (point) return { geste: { sorte: 'point', id: point.id, rang: point.rang, depuis: pt.f, deplace: false }, sel: selDuPorteur('trace', point.id) };
  const contours = vu.carte.regions.flatMap((r) => (r.contour ? [{ id: r.id, contour: r.contour }] : []));
  const sommetDeRegion = rangSous(contours, (r) => r.contour, pt.f);
  if (sommetDeRegion) return { geste: { sorte: 'contour', id: sommetDeRegion.id, rang: sommetDeRegion.rang, depuis: pt.f, deplace: false }, sel: selDuPorteur('region', sommetDeRegion.id) };
  const route = routeSous(vu, pt.f);
  if (route) return { geste: null, sel: selDeLaRoute(route.route) };
  const trace = traitSous(decor.traces, pt.f, (t, c) => Math.min(...t.points.slice(1).map((b, i) => distanceAuSegment(c, t.points[i], b))),
    (t) => Math.max(DEMI_TRAIT, (t.largeur ?? LARGEUR_DU_TRACE) / 2));
  if (trace) return { geste: null, sel: selDuPorteur('trace', trace.id) };
  const zone = decor.zones.filter((z) => dansLeContour(pt.f, z.contour)).pop();
  if (zone) return { geste: null, sel: selDuPorteur('etendue', zone.id) };
  const region = contours.filter((r) => dansLeContour(pt.f, r.contour)).pop();
  return { geste: null, sel: region ? selDuPorteur('region', region.id) : null };
}

/** L'effet de l'élément neuf `neuf` de sorte `sorte` posé sur la carte, sélectionné, sur un cran ; aucun s'il est refusé. */
const posee = (neuf: { carte: WorldMap; id: string } | undefined, sorte: SorteDePorteur): EffetSurLaCarte =>
  (neuf ? { geste: null, carte: neuf.carte, cran: true, sel: selDuPorteur(sorte, neuf.id) } : { geste: null });

/** L'appui au point `pt` sur l'esquisse du geste `geste` : un point de plus, ou, appuyé sur le bout qui la clôt (son
 *  premier point pour un contour, `contour`, son dernier sinon ; `RAYON_DU_LIEU`), l'esquisse finie par `finir` s'il en a
 *  au moins trois pour un contour, deux sinon ; un appui sur ce bout avant le compte ne fait rien. */
function esquisser(geste: GesteEnCours | null, pt: PointDeCarte, contour: boolean, finir: (points: readonly Pt[]) => EffetSurLaCarte): EffetSurLaCarte {
  const points = geste?.sorte === 'esquisse' ? geste.points : [];
  const bout = contour ? points[0] : points[points.length - 1];
  if (!bout || !pointSous([{ pos: bout }], pt.f)) return { geste: { sorte: 'esquisse', points: [...points, pt.f] } };
  if (points.length < (contour ? 3 : 2)) return { geste: { sorte: 'esquisse', points } };
  return finir(points);
}

/** L'appui de l'outil du décor `outil` au point `pt` du cadre `cadre` de la carte `carte`, le geste `geste` en cours :
 *  l'outil motif pose une pose neuve au point, sélectionnée ; l'outil etendue esquisse un contour qu'il ferme en zone
 *  neuve, l'outil trace un tracé qu'il finit en tracé neuf (`esquisser`) ; l'élément neuf sélectionné (`decorNeuf`), au
 *  motif de l'outil, au décor du cadre. #5630 MyEdO/game#4277 */
function appuyerAuDecor(carte: WorldMap, cadre: IdDeRegion | null, outil: OutilDuDecor, geste: GesteEnCours | null, pt: PointDeCarte): EffetSurLaCarte {
  if (outil.mode === 'motif') return posee(decorNeuf(carte, 'poses', (c, id) => ajouterPose(c, { id, motif: outil.motif, pos: pt.f }, cadre)), 'pose');
  return outil.mode === 'etendue'
    ? esquisser(geste, pt, true, (points) => posee(decorNeuf(carte, 'zones', (c, id) => ajouterZone(c, id, outil.motif, points, cadre)), 'etendue'))
    : esquisser(geste, pt, false, (points) => posee(decorNeuf(carte, 'traces', (c, id) => ajouterTrace(c, id, outil.motif, points, cadre)), 'trace'));
}

/** Le contour `points` fermé à l'outil region au cadre `cadre` de la carte `carte`, vu `vu`, la sélection `sel` : celui
 *  de la région sélectionnée du cadre qui n'en a pas (`tracerLeContourDeRegion`), sinon celui d'une région neuve, fille
 *  de la ville du cadre (`regionNeuve`), sélectionnée, sur un cran. MyEdO/game#5490 MyEdO/game#4277 */
function contourDeRegion(carte: WorldMap, cadre: IdDeRegion | null, vu: CadreVu, sel: Sel, points: readonly Pt[]): EffetSurLaCarte {
  const sansContour = sel?.type === 'region' ? vu.carte.regions.find((r) => r.id === sel.id && !r.contour) : undefined;
  if (!sansContour) return posee(regionNeuve(carte, cadre, points), 'region');
  return posee({ carte: tracerLeContourDeRegion(carte, sansContour.id, points), id: sansContour.id }, 'region');
}

/** L'appui au point `pt` du cadre `cadre` de la carte `carte` (`cadreVu`), à l'outil `outil` (`OUTILS_DE_LA_CARTE`), le
 *  geste `geste` en cours, la sélection `sel`, les lieux neufs liés à la première des scènes `scenes` : à tout outil de
 *  la carte, un nœud touché (`noeudSous`) se sélectionne : un lieu du cadre ouvre son glissé, ou à l'outil chemin la
 *  route tirée depuis lui ; un lieu posé au bord n'ouvre que cette route ; le symbole d'une ville sélectionne sa région
 *  et ouvre son glissé, jamais une route. Hors d'un nœud, un outil du décor pose au point, au décor du cadre
 *  (`appuyerAuDecor`), l'outil region esquisse un contour qu'il ferme sur la région sélectionnée `sel` du cadre qui n'en
 *  a pas, ou en région neuve (`esquisser`, `contourDeRegion`), la sélection désigne ce qu'elle touche
 *  (`selectionnerSurLaCarte`), l'outil lieu pose un lieu neuf au point, au cadre, sélectionné (`lieuNeuf`), l'outil
 *  chemin fait passer la route touchée par le point (`tracerLaRoute`). Un autre outil ne fait rien. MyEdO/game#4277 */
export function appuyerSurLaCarte(
  carte: WorldMap, cadre: IdDeRegion | null, scenes: readonly { id: string }[], outil: { mode: string } | OutilDuDecor, geste: GesteEnCours | null, sel: Sel, pt: PointDeCarte, cat: Catalogue,
): EffetSurLaCarte {
  const vu = cadreVu(carte, cadre, cat);
  const noeud = noeudSous(vu, pt.f);
  if (noeud) {
    if (!OUTILS_DE_LA_CARTE.includes(outil.mode as OutilDeLaCarte)) return { geste: null };
    if (noeud.sorte === 'symbole') return { geste: outil.mode === 'chemin' ? null : { sorte: 'symbole', id: noeud.id, depuis: pt.f, deplace: false }, sel: selDuPorteur('region', noeud.id) };
    const sel = selDuLieu(noeud.id);
    if (outil.mode === 'chemin') return { geste: { sorte: 'liaison', depuis: noeud.id, bout: pt.f }, sel };
    return { geste: noeud.sorte === 'lieu' ? { sorte: 'lieu', id: noeud.id, depuis: pt.f, deplace: false } : null, sel };
  }
  if (estOutilDuDecor(outil)) return appuyerAuDecor(carte, cadre, outil, geste, pt);
  if (outil.mode === 'region') return esquisser(geste, pt, true, (points) => contourDeRegion(carte, cadre, vu, sel, points));
  if (outil.mode === 'selection') return selectionnerSurLaCarte(carte, cadre, vu, pt);
  if (outil.mode === 'chemin') return tracerLaRoute(carte, cadre, vu, pt.f);
  if (outil.mode !== 'lieu') return { geste: null };
  const pose = lieuNeuf(carte, pt.f, scenes, cadre, cat);
  return { geste: null, carte: pose.carte, cran: true, sel: selDuLieu(pose.id) };
}

/** La carte `carte` où le glissé `geste` pose ce qu'il glisse au point `pos` : le lieu (`majLieu`, borné), le symbole
 *  de la ville (`deplacerLeSymboleDeVille`, borné), la pose (`deplacerPose`), le sommet du contour de la zone
 *  (`deplacerSommet`), le point du tracé (`deplacerPoint`), le sommet du contour de la région
 *  (`deplacerSommetDeRegion`) ou le point de la route (`deplacerPassage`). MyEdO/game#4277 */
function poseeAuGlisse(carte: WorldMap, geste: Extract<GesteEnCours, { sorte: 'lieu' | 'symbole' | 'pose' | 'sommet' | 'point' | 'contour' | 'passage' }>, pos: Pt): WorldMap {
  switch (geste.sorte) {
    case 'lieu':
      return majLieu(carte, geste.id, { pos });
    case 'symbole':
      return deplacerLeSymboleDeVille(carte, geste.id, pos);
    case 'pose':
      return deplacerPose(carte, geste.id, pos);
    case 'sommet':
      return deplacerSommet(carte, geste.id, geste.rang, pos);
    case 'point':
      return deplacerPoint(carte, geste.id, geste.rang, pos);
    case 'contour':
      return deplacerSommetDeRegion(carte, geste.id, geste.rang, pos);
    case 'passage':
      return deplacerPassage(carte, geste.id, geste.rang, pos);
  }
}

/** Le glissé du geste `geste` au point `pt` du plan de la carte `carte` : le lieu, le symbole, la pose, le sommet ou le point glissé
 *  posé au point (`poseeAuGlisse`), un cran au premier pas réel, hors de la case de son appui ; le bout de la route tirée
 *  suit le point. */
export function glisserSurLaCarte(carte: WorldMap, geste: GesteEnCours | null, pt: PointDeCarte): EffetSurLaCarte {
  if (geste?.sorte === 'liaison') return { geste: { ...geste, bout: pt.f } };
  if (geste?.sorte !== 'lieu' && geste?.sorte !== 'symbole' && geste?.sorte !== 'pose' && geste?.sorte !== 'sommet' && geste?.sorte !== 'point' && geste?.sorte !== 'contour' && geste?.sorte !== 'passage') return { geste };
  if (!geste.deplace && memeCase(pt.case, { x: Math.floor(geste.depuis.x), y: Math.floor(geste.depuis.y) })) return { geste };
  return { geste: { ...geste, deplace: true }, carte: poseeAuGlisse(carte, geste, pt.f), cran: !geste.deplace };
}

/** L'effet d'un pas du pointeur sur le plan d'un lieu de la carte du monde (`EffetSurLaCarte`), et le point d'intérêt
 *  qu'il désigne (présent), `null` pour aucun. */
export interface EffetSurLePlanDuLieu extends Omit<EffetSurLaCarte, 'sel'> {
  poi?: string | null;
}

/** Les outils du pointeur sur le plan d'un lieu : sélectionner un point d'intérêt (et le glisser), en poser un sur le
 *  fond (épingler). */
export const OUTILS_DU_PLAN_DU_LIEU = ['selection', 'epingler'] as const;
export type OutilDuPlanDuLieu = (typeof OUTILS_DU_PLAN_DU_LIEU)[number];

/** L'appui au point `pt` du plan du lieu `lieu` de la carte `carte`, à l'outil `outil` (`OUTILS_DU_PLAN_DU_LIEU`), les
 *  points neufs menant à la première des scènes `scenes` : un point d'intérêt touché se désigne et ouvre son glissé ;
 *  hors d'eux, l'outil epingler pose un point neuf au point, désigné (`poiNeuf`), la sélection n'en désigne aucun. Un autre
 *  outil ne fait rien. */
export function appuyerSurLePlanDuLieu(carte: WorldMap, lieu: string, scenes: Parameters<typeof poiNeuf>[3], outil: string, pt: PointDeCarte): EffetSurLePlanDuLieu {
  if (!OUTILS_DU_PLAN_DU_LIEU.includes(outil as OutilDuPlanDuLieu)) return { geste: null };
  const touche = pointSous(carte.places.find((p) => p.id === lieu)?.poi ?? [], pt.f);
  if (touche) return { geste: { sorte: 'poi', id: touche.id, depuis: pt.f, deplace: false }, poi: touche.id };
  const pose = outil === 'epingler' ? poiNeuf(carte, lieu, pt.f, scenes) : undefined;
  return pose ? { geste: null, carte: pose.carte, cran: true, poi: pose.id } : { geste: null, poi: null };
}

/** Le glissé du geste `geste` au point `pt` du plan du lieu `lieu` de la carte `carte` : le point d'intérêt glissé posé
 *  au point (`deplacerPoi`, borné), un cran au premier pas réel, hors de la case de son appui. */
export function glisserSurLePlanDuLieu(carte: WorldMap, lieu: string, geste: GesteEnCours | null, pt: PointDeCarte): EffetSurLePlanDuLieu {
  if (geste?.sorte !== 'poi') return { geste };
  if (!geste.deplace && memeCase(pt.case, { x: Math.floor(geste.depuis.x), y: Math.floor(geste.depuis.y) })) return { geste };
  return { geste: { ...geste, deplace: true }, carte: deplacerPoi(carte, lieu, geste.id, pt.f), cran: !geste.deplace };
}

/** Le relâché du geste `geste` au point `pt` du cadre `cadre` de la carte `carte` (`cadreVu`, sous le catalogue `cat`) :
 *  la route tirée relie son lieu de départ au lieu touché, du cadre ou posé au bord, jamais au symbole d'une ville
 *  (`noeudSous`, `routeLiee`, refusée comme `lierLieux`), sélectionnée, sur un cran ; l'esquisse du décor attend
 *  l'appui suivant ; un point de route glissé sur un bout ou un point voisin de sa route s'y fond (`retirerPassage`) ; tout autre geste finit.
 *  MyEdO/game#4277 ; MyEdO/game#5629 */
export function relacherSurLaCarte(carte: WorldMap, cadre: IdDeRegion | null, geste: GesteEnCours | null, pt: PointDeCarte, cat: Catalogue): EffetSurLaCarte {
  if (geste?.sorte === 'esquisse') return { geste };
  if (geste?.sorte === 'passage') {
    const trace = cadreVu(carte, cadre, cat).routes.find((r) => r.route === geste.id)?.trace ?? [];
    const voisins = [trace[geste.rang], trace[geste.rang + 2]].flatMap((pos) => (pos ? [{ pos }] : []));
    return geste.deplace && pointSous(voisins, pt.f) ? { geste: null, carte: retirerPassage(carte, geste.id, geste.rang), cran: false } : { geste: null };
  }
  if (geste?.sorte !== 'liaison') return { geste: null };
  const vers = noeudSous(cadreVu(carte, cadre, cat), pt.f);
  const liee = vers && vers.sorte !== 'symbole' && routeLiee(carte, geste.depuis, vers.id);
  return liee ? { geste: null, carte: liee.carte, cran: true, sel: selDeLaRoute(liee.id) } : { geste: null };
}
