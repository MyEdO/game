/**
 * LES MILIEUX D'UN SITE DE LA CARTE (MyEdO/game#7466) : ce que lisent les règles du terrain où se tient un lieu ou une
 * route, déclaré par sa région ou dessiné par le décor de son cadre. PUR. VDM 12 l.147 ; MSRC 04 l.17
 */
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dansLeContour } from '../geometry/contour';
import { croisement, longueurHorsDe, traceDansLaMer } from './decorDeCarte';
import { auCadre, cadreDe, milieuxDe, noeudsDuCadre, regionDe, type OuSurLaCarte, type WorldMap } from './worldMap';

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

/** Les milieux du site `ou` de la carte `carte` : ceux que déclare sa région (`milieuxDe`) ; sinon ceux que dessinent,
 *  au décor de son cadre (`cadreDe`), les zones qui contiennent le lieu ou que touche le tracé de la route, celle de mer
 *  par la mer (`traceDansLaMer`), chacune par son `milieu` ou celui de son motif, et celui du terrain nu du décor pour le
 *  lieu ou la part de route qu'aucune de ces zones ne couvre. MSRC 04 l.61 ; MyEdO/game#7466 */
export function milieuxAuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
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
