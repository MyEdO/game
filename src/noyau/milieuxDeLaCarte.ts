/**
 * LES MILIEUX D'UN SITE DE LA CARTE (MyEdO/game#7466) : ce que lisent les règles du terrain où se tient un lieu ou une
 * route, déclaré par sa région ou dessiné par le décor de son cadre, et l'eau de ses routes ou dessinée à sa portée. PUR. VDM 12 l.147 ; MSRC 04 l.17
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import {
  carreDeLEcart,
  dansLeContour,
  croisement,
} from '../geometry/contour';
import { longueurHorsDe, traceDansLaMer } from './decorDeCarte';
import { nourrisParLesSiens, type OpDeSubsistance } from '../engine/provisions';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Combatant } from '../engine/types';
import { auCadre, cadreDe, milieuxDe, noeudsDuCadre, ouSeTient, placeById, regionDe, type MapPlace, type OuSurLaCarte, type WorldMap } from './worldMap';
import type { IdDeLieu } from '../lib/idDeLieu';
import { trouveDans } from '../engine/milieux';
import { procedureDeLaVoie } from '../engine/coque';
import type { ActiviteDuTest } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import { estUneAgglomeration } from '../engine/croissances';
import { porteurDuFlow } from './compagnies';
import { memoByRef } from './monde/sceneMemo';
import { memoParIdentite } from '../lib/memoParIdentite';
import { inBattleId } from './monde/combatants';
import { isIndoor } from './monde/scene';
import { terrainSousLeCorps } from './monde/spawn';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

type Point = { x: number; y: number };

/** Le tracé `points`, un point seul ou une ligne brisée, touche-t-il le contour `contour`, en points du cadre. */
function toucheLeContour(points: readonly Point[], contour: readonly Point[]): boolean {
  return points.some((p) => dansLeContour(p, contour))
    || points.slice(1).some((b, i) => contour.some((c, j) => croisement(points[i], b, c, contour[(j + 1) % contour.length]) !== undefined));
}

/** Le tracé `points` sort-il des `contours` : son point seul, ou une part d'un de ses segments (`longueurHorsDe`). */
function sortDesContours(points: readonly Point[], contours: readonly (readonly Point[])[]): boolean {
  const dans = (p: Point) => contours.some((c) => dansLeContour(p, c));
  return points.length === 1 ? !dans(points[0]) : points.slice(1).some((b, i) => longueurHorsDe(points[i], b, { contours, dans }, []) > 0);
}

/** Le milieu que dessine le motif `motif`. */
const milieuDuMotif = (motif: string, cat: Catalogue): string | undefined => collectionDuCatalogue('milieux', cat).find((m) => m.motif === motif)?.id;

/** Le décor où se lit le site `ou` de la carte `carte`, celui de son cadre (`cadreDe`), les nœuds de ce cadre et les points du
 *  site : le lieu, ou le tracé de la route, celle de mer par la mer (`traceDansLaMer`) ; aucun sans décor ni nœud. */
function dessinDuSite(carte: WorldMap, ou: OuSurLaCarte, cat: Catalogue) {
  const cadre = cadreDe(carte, ou);
  const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
  const route = 'lieu' in ou ? undefined : carte.routes.find((r) => r.id === ou.route);
  const noeuds = noeudsDuCadre(carte, cadre);
  const bouts = ('lieu' in ou ? [ou.lieu] : route ? [route.a.id, route.b.id] : []).flatMap((lieu) => noeuds.get(lieu)?.pos ?? []).map(auCadre);
  if (!decor || !bouts.length) return undefined;
  return { decor, noeuds, points: procedureDeLaVoie(route?.voie?.id, cat) === 'mer' ? traceDansLaMer(decor, bouts[0], bouts[1]) : bouts };
}

/** Les milieux de terre du site `ou` de la carte `carte` : ceux que déclare sa région (`milieuxDe`) ; sinon ceux que dessinent,
 *  au décor de son cadre (`dessinDuSite`), les zones qui contiennent le lieu ou que touche le tracé de la route, chacune par son
 *  `milieu` ou celui de son motif, hors des eaux (`milieuxDessines`), et celui du terrain nu du décor pour le lieu ou la part de
 *  route qu'aucune de ces zones ne couvre. MSRC 04 l.61 ; MyEdO/game#7466 */
function terresDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  const declares = milieuxDe(carte, regionDe(carte, ou));
  const dessin = !declares.length && carte && ou && dessinDuSite(carte, ou, cat);
  if (!dessin) return declares;
  const { decor, points } = dessin;
  const touchees = decor.zones.flatMap((z) => {
    const milieu = z.milieu?.id ?? milieuDuMotif(z.motif, cat);
    const contour = z.contour.map(auCadre);
    return milieu !== undefined && toucheLeContour(points, contour) ? [{ milieu, contour }] : [];
  });
  const nu = decor.milieu && sortDesContours(points, touchees.map((z) => z.contour)) ? [decor.milieu.id] : [];
  return [...new Set([...touchees.map((z) => z.milieu).filter((m) => !entreeDe('milieux', m, cat)?.portee), ...nu])];
}

/** Les kilomètres d'une unité du cadre dont les nœuds sont `noeuds` : la médiane, sur les routes de la carte `carte` tracées
 *  dans ce cadre, de leur longueur (`MapRoute.km`) par unité ; aucun sans route. */
function kmParUnite(carte: WorldMap, noeuds: ReturnType<typeof noeudsDuCadre>): number | undefined {
  const rapports = carte.routes.flatMap((r) => {
    const [a, b] = [noeuds.get(r.a.id), noeuds.get(r.b.id)].map((n) => n && auCadre(n.pos));
    const trait = a && b ? Math.hypot(b.x - a.x, b.y - a.y) : 0;
    return trait > 0 ? [r.km / trait] : [];
  }).sort((x, y) => x - y);
  return rapports[Math.floor(rapports.length / 2)];
}

/** Les côtés de la ligne brisée `points`, un point seul compté pour un côté nul. */
const cotesDe = (points: readonly Point[]): { a: Point; b: Point }[] =>
  (points.length === 1 ? [{ a: points[0], b: points[0] }] : points.slice(1).map((b, i) => ({ a: points[i], b })));

/** Les milieux que le décor dessine à la portée `porteeDe`, en kilomètres, du site `ou` de la carte `carte` : ceux de ses zones, de ses tracés et de ses poses
 *  dont le trait en est à cette distance (`kmParUnite`) ou dont la zone le touche ; aucun d'un milieu sans portée. LDB 10 l.915 ; MyEdO/game#6808 */
function milieuxDessines(carte: WorldMap, ou: OuSurLaCarte, porteeDe: (milieu: EntreeDuDataset<'milieux'>) => number | undefined, cat: Catalogue): string[] {
  const dessin = dessinDuSite(carte, ou, cat);
  if (!dessin) return [];
  const { decor, noeuds, points } = dessin;
  const echelle = kmParUnite(carte, noeuds);
  const site = cotesDe(points);
  const zones = decor.zones.map((z) => {
    const contour = z.contour.map(auCadre);
    return { milieu: z.milieu?.id ?? milieuDuMotif(z.motif, cat), contour, trait: [...contour, contour[0]] };
  });
  const traces = [...decor.traces, ...decor.poses.map((p) => ({ motif: p.motif, points: [p.pos] }))].map((t) => ({ milieu: milieuDuMotif(t.motif, cat), contour: [], trait: t.points.map(auCadre) }));
  return [...zones, ...traces].flatMap(({ milieu, contour, trait }) => {
    const entree = entreeDe('milieux', milieu, cat);
    const portee = entree && porteeDe(entree);
    if (!milieu || !portee) return [];
    const rayon = echelle ? portee / echelle : 0;
    return points.some((p) => dansLeContour(p, contour)) || cotesDe(trait).some((t) => site.some((c) => carreDeLEcart(c, t) <= rayon * rayon)) ? [milieu] : [];
  });
}

/** Les milieux d'eau du site `ou` de la carte `carte` : celui dont la `voie` est celle de la route (`MapRoute.voie`),
 *  ou d'une route qui finit au lieu, et ceux que son décor dessine à leur portée (`milieuxDessines`). LDB 10 l.915 */
function eauxDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  if (!carte || !ou) return [];
  const routes = carte.routes.filter((r) => r.voie && ('lieu' in ou ? r.a.id === ou.lieu || r.b.id === ou.lieu : r.id === ou.route));
  const voies = new Set(routes.map((r) => r.voie?.id));
  return [...new Set([...collectionDuCatalogue('milieux', cat).filter((m) => m.voie && voies.has(m.voie.id)).map((m) => m.id), ...milieuxDessines(carte, ou, (m) => m.portee, cat)])];
}

/** Les lieux de la carte `carte` à `km` au plus, à vol d'oiseau (`kmParUnite`), du lieu `depuis`, lui compris, du plus proche au plus lointain. DSLF 018 l.33 */
export function lieuxALaRonde(carte: WorldMap, depuis: IdDeLieu, km: number): MapPlace[] {
  const noeuds = noeudsDuCadre(carte, cadreDe(carte, { lieu: depuis }));
  const echelle = kmParUnite(carte, noeuds) ?? Infinity;
  const centre = noeuds.get(depuis);
  const ecart = (p: MapPlace): number => {
    const noeud = noeuds.get(p.id);
    if (p.id === depuis || !centre || !noeud) return p.id === depuis ? 0 : Infinity;
    const [a, b] = [centre, noeud].map((n) => auCadre(n.pos));
    return Math.hypot(b.x - a.x, b.y - a.y) * echelle;
  };
  return carte.places.map((p) => ({ p, d: ecart(p) })).filter(({ d }) => d <= km).sort((a, b) => a.d - b.d).map(({ p }) => p);
}

/** Les milieux naturels à `km` au plus du lieu `depuis` de la carte `carte` : les siens (`milieuxAuSite`), ceux de ses voisins (`lieuxALaRonde`), chacun au
 *  premier lieu qui le porte, et ceux que le décor y dessine ; aucun que des hommes ont bâti (`milieux.json`, `bati`). LDB 48 l.702 */
export function naturelsALaRonde(carte: WorldMap, depuis: IdDeLieu, km: number, cat: Catalogue): { milieu: string; lieu?: IdDeLieu }[] {
  const trouves = [
    ...lieuxALaRonde(carte, depuis, km).flatMap(({ id }) => milieuxAuSite(carte, { lieu: id }, cat).map((milieu) => ({ milieu, lieu: id }))),
    ...milieuxDessines(carte, { lieu: depuis }, () => km, cat).map((milieu) => ({ milieu })),
  ].filter(({ milieu }) => !entreeDe('milieux', milieu, cat)?.bati);
  return trouves.filter((x, i) => trouves.findIndex((y) => y.milieu === x.milieu) === i);
}

/** Les milieux retenus par carte (`memoByRef`) et catalogue, chaque site sous sa clé. */
const milieuxRetenus = memoByRef((_carte: WorldMap) => memoParIdentite((_cat: Catalogue) => new Map<string, readonly string[]>()));

/** Les milieux du site `ou` de la carte `carte` : ceux de sa terre (`terresDuSite`) et de ses eaux (`eauxDuSite`), lus une
 *  fois par site. VDM 12 l.147 ; MSRC 04 l.61 ; LDB 10 l.915 */
export function milieuxAuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  if (!carte || !ou) return [];
  const retenus = milieuxRetenus(carte)(cat);
  const cle = 'lieu' in ou ? `lieu/${ou.lieu}` : `route/${ou.route}`;
  const milieux = retenus.get(cle) ?? [...new Set([...terresDuSite(carte, ou, cat), ...eauxDuSite(carte, ou, cat)])];
  retenus.set(cle, milieux);
  return milieux;
}

type OuSeTientUnActeur = Pick<Jeu, 'scene' | 'partyPos' | 'worldMap' | 'interlude' | 'battle'> & Parameters<typeof ouSeTient>[0] & Parameters<typeof porteurDuFlow>[0] & Partial<CatalogueDeLaPartie>;

/** Où se tient `acteur` sous l'état `s` : le site de sa compagnie, celle du groupe sans place (`porteurDuFlow`, `ouSeTient`),
 *  et la scène où le groupe se bat ou séjourne, avec les milieux du sol de sa case. CRB 115 l.292 */
function placeDe(s: OuSeTientUnActeur, acteur: string | undefined, cat: Catalogue) {
  const ailleurs = porteurDuFlow(s, acteur)?.compagnie;
  const ou = ouSeTient(s, ailleurs);
  const lieu = ou && 'lieu' in ou ? s.worldMap && placeById(s.worldMap, ou.lieu) : undefined;
  const scene = !ailleurs && !s.interlude && (s.battle || !ou || 'lieu' in ou) ? s.scene : undefined;
  const pos = s.battle ? inBattleId(s.battle, acteur)?.pos : s.partyPos;
  const sol = scene && pos ? entreeDe('terrains', terrainSousLeCorps(scene, pos, cat), cat)?.milieux ?? [] : [];
  return { ou, lieu, scene, sol };
}

/** Les milieux où se tient `acteur` sous l'état `s` : ceux que déclare sa scène, sinon ceux de son site (`milieuxAuSite`), et
 *  ceux du sol de sa case. CRB 115 l.292 */
export function milieuxDuPorteur(s: OuSeTientUnActeur, acteur: string | undefined): readonly string[] {
  const cat = catalogueDu(s);
  const { ou, scene, sol } = placeDe(s, acteur, cat);
  return [...(scene?.milieux ?? milieuxAuSite(s.worldMap, ou, cat)), ...sol];
}

/** Les milieux où `acteur` fait le Test `test` sous l'état `s` : ceux de l'Activité `activite` dont il est le Test, sinon
 *  ceux où il se tient (`milieuxDuPorteur`). Le site n'en a aucun dans une agglomération (`estUneAgglomeration`), sauf à la
 *  Spécialisation qui se joue hors d'elle (`horsDesMurs`), ni dans une scène d'intérieur (`isIndoor`).
 *  LDB 85 l.29 ; DSLF 125 l.16 */
export function milieuxDuTest(s: OuSeTientUnActeur, acteur: string, test: SujetDuJet, activite?: ActiviteDuTest): readonly string[] {
  if (activite) return activite.milieux;
  const cat = catalogueDu(s);
  const { ou, lieu, scene, sol } = placeDe(s, acteur, cat);
  const horsDesMurs = test.skill && entreeDe('skills', test.skill.id, cat)?.specs?.find((x) => x.id === test.skill?.spec)?.horsDesMurs;
  const sansSite = (scene && isIndoor(scene)) || (lieu && estUneAgglomeration(lieu) && !horsDesMurs);
  return [...(scene?.milieux ?? (sansSite ? [] : milieuxAuSite(s.worldMap, ou, cat))), ...sol];
}

/** Ceux de `bouches`, tous les `membres` par défaut, que nourrit le Talent d'un des `membres` (`nourrisParLesSiens`) à l'un
 *  des `sites`, dont un milieu est de ceux de l'op ; sous `partout`, l'eau du site (`eauxDuSite`) ou chacune de ses terres.
 *  Une op `enRoute` ne vaut que sur une route, hors d'une marche forcée. LDB 10 l.864, l.915 ; CRB 021 l.270, l.324 ;
 *  DSLF 118 l.17 */
export function nourrisAuSite(
  carte: WorldMap | null | undefined, sites: readonly OuSurLaCarte[], membres: readonly Combatant[],
  { marcheForcee, partout, bouches = membres }: { marcheForcee: boolean; partout?: true; bouches?: readonly Combatant[] }, cat: Catalogue,
): Map<string, Combatant> {
  const permise = (op: OpDeSubsistance): boolean => sites.some((ou) => {
    if (op.enRoute && ('lieu' in ou || marcheForcee)) return false;
    if (!partout) return trouveDans(milieuxAuSite(carte, ou, cat), op.milieux, cat);
    const terres = terresDuSite(carte, ou, cat);
    return trouveDans(eauxDuSite(carte, ou, cat), op.milieux, cat) || (terres.length > 0 && terres.every((m) => trouveDans([m], op.milieux, cat)));
  });
  return nourrisParLesSiens(membres, bouches, permise, cat);
}
