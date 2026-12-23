/**
 * LES MILIEUX D'UN SITE DE LA CARTE (MyEdO/game#7466) : ce que lisent les règles du terrain où se tient un lieu ou une
 * route, déclaré par sa région ou dessiné par le décor de son cadre, et l'eau de ses routes. PUR. VDM 12 l.147 ; MSRC 04 l.17
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dansLeContour } from '../geometry/contour';
import { croisement, longueurHorsDe, traceDansLaMer } from './decorDeCarte';
import { nourrisParLesSiens, type OpDeSubsistance } from '../engine/provisions';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import type { Combatant } from '../engine/types';
import { milieuDuVoyage } from '../engine/shipBuild';
import { auCadre, cadreDe, milieuxDe, noeudsDuCadre, ouSeTient, placeById, regionDe, type OuSurLaCarte, type WorldMap } from './worldMap';
import { trouveDans } from '../engine/milieux';
import type { ActiviteDuTest } from '../engine/flowCore';
import { catalogueDu } from '../engine/catalogueDu';
import { estUneAgglomeration } from '../engine/croissances';
import { porteurDuFlow } from './compagnies';
import { isIndoor, tileAt } from './monde/scene';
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

/** Les milieux de terre du site `ou` de la carte `carte` : ceux que déclare sa région (`milieuxDe`) ; sinon ceux que dessinent,
 *  au décor de son cadre (`cadreDe`), les zones qui contiennent le lieu ou que touche le tracé de la route, celle de mer
 *  par la mer (`traceDansLaMer`), chacune par son `milieu` ou celui de son motif, et celui du terrain nu du décor pour le
 *  lieu ou la part de route qu'aucune de ces zones ne couvre. MSRC 04 l.61 ; MyEdO/game#7466 */
function terresDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  const declares = milieuxDe(carte, regionDe(carte, ou));
  if (declares.length || !carte || !ou) return declares;
  const cadre = cadreDe(carte, ou);
  const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
  const route = 'lieu' in ou ? undefined : carte.routes.find((r) => r.id === ou.route);
  const noeuds = noeudsDuCadre(carte, cadre);
  const bouts = ('lieu' in ou ? [ou.lieu] : route ? [route.a.id, route.b.id] : []).flatMap((lieu) => noeuds.get(lieu)?.pos ?? []).map(auCadre);
  if (!decor || !bouts.length) return [];
  const points = route?.sea ? traceDansLaMer(decor, bouts[0], bouts[1]) : bouts;
  const touchees = decor.zones.flatMap((z) => {
    const milieu = z.milieu?.id ?? collectionDuCatalogue('milieux', cat).find((m) => m.motif === z.motif)?.id;
    const contour = z.contour.map(auCadre);
    return milieu !== undefined && toucheLeContour(points, contour) ? [{ milieu, contour }] : [];
  });
  const nu = decor.milieu && sortDesContours(points, touchees.map((z) => z.contour)) ? [decor.milieu.id] : [];
  return [...new Set([...touchees.map((z) => z.milieu), ...nu])];
}

/** Les milieux d'eau du site `ou` de la carte `carte` : celui dont la `voie` est l'eau de la route (`MapRoute.sea`,
 *  `MapRoute.river`), ou d'une route qui finit au lieu. LDB 10 l.915 */
function eauxDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  const routes = !ou ? [] : (carte?.routes ?? []).filter((r) => (r.sea || r.river) && ('lieu' in ou ? r.a.id === ou.lieu || r.b.id === ou.lieu : r.id === ou.route));
  const voies = new Set(routes.map(milieuDuVoyage));
  return collectionDuCatalogue('milieux', cat).filter((m) => m.voie && voies.has(m.voie)).map((m) => m.id);
}

/** Les milieux du site `ou` de la carte `carte` : ceux de sa terre (`terresDuSite`) et de ses eaux (`eauxDuSite`).
 *  VDM 12 l.147 ; MSRC 04 l.61 ; LDB 10 l.915 */
export const milieuxAuSite = (carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] =>
  [...new Set([...terresDuSite(carte, ou, cat), ...eauxDuSite(carte, ou, cat)])];

type OuSeTientUnActeur = Pick<Jeu, 'scene' | 'partyPos' | 'worldMap' | 'interlude' | 'battle'> & Parameters<typeof ouSeTient>[0] & Parameters<typeof porteurDuFlow>[0] & Partial<CatalogueDeLaPartie>;

/** Où se tient `acteur` sous l'état `s` : le site de sa compagnie, celle du groupe sans place (`porteurDuFlow`, `ouSeTient`),
 *  et la scène où le groupe se bat ou séjourne, avec les milieux du sol de sa case. CRB 115 l.292 */
function placeDe(s: OuSeTientUnActeur, acteur: string | undefined, cat: Catalogue) {
  const ailleurs = porteurDuFlow(s, acteur)?.compagnie;
  const ou = ouSeTient(s, ailleurs);
  const lieu = ou && 'lieu' in ou ? s.worldMap && placeById(s.worldMap, ou.lieu) : undefined;
  const scene = !ailleurs && !s.interlude && (s.battle || !ou || 'lieu' in ou) ? s.scene : undefined;
  const pos = s.battle ? s.battle.combatants.find((c) => c.id === acteur)?.pos : s.partyPos;
  const sol = scene && pos ? entreeDe('terrains', tileAt(scene, pos.x, pos.y, pos.z, cat), cat)?.milieux ?? [] : [];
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
