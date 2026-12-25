/** Ce que gênent les meubles d'un bâtiment, une porte qui s'ouvre ou un conduit, et leurs foyers sans conduit. PUR.
 *  MyEdO/game#7260 */
import { dansLeContour, seCoupent } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import { t } from '../../../i18n';
import { battantDePorte, vantauxDePorte } from '../bati/charniere';
import type { Conduit } from '../bati/cheminees';
import type { PorteDuBati } from '../bati/portesDuBati';
import type { obstaclesDesDecors } from '../volume/passagesDuCorps';
import type { ContourDeDecor } from '../volume/partsDesCases';

type CorpsDeMeuble = ReturnType<typeof obstaclesDesDecors>[number];
type Plein = Omit<CorpsDeMeuble, 'decor'>;

/** Les poses d'un battant, du fermé au presque ouvert. */
const POSES_D_UN_BATTANT = 19;

const cotesDe = ({ contour }: Plein) => contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length] }));
const seTouchent = (p: Plein, q: Plein) => p.haut > q.bas + 0.05 && p.bas < q.haut - 0.05
  && (cotesDe(p).some((s) => cotesDe(q).some((u) => seCoupent(s.a, s.b, u.a, u.b))) || dansLeContour(p.contour[0], q.contour) || dansLeContour(q.contour[0], p.contour));

/** Ce que balaient les battants des `portes`. */
const debattements = (portes: readonly PorteDuBati[]) => portes.filter((p) => !p.leveeM).flatMap((p) => vantauxDePorte(p).flatMap((v) => (
  Array.from({ length: POSES_D_UN_BATTANT }, (_, i): Plein => (
    { bas: p.baseM ?? 0, haut: (p.baseM ?? 0) + p.hauteur, contour: battantDePorte(v, i / (POSES_D_UN_BATTANT + 1)).map(({ x, z }) => ({ x, y: z })) })))));

/** Les signalements des `meubles` et des `foyers` d'une scène parmi les `portes` et les `conduits` de son bâti ; `nom` dit un décor par son id. */
export function signalementsDesMeubles({ portes, conduits }: { portes: readonly PorteDuBati[]; conduits: readonly Conduit[] },
  { foyers, meubles }: { foyers: readonly ContourDeDecor[]; meubles: readonly CorpsDeMeuble[] }, nom: (decor: string) => string): { decor: string; dit: string }[] {
  const unObstacle = indexDeBoites([...conduits, ...debattements(portes)].map((o) => [boiteDe(o.contour), o] as const), 1);
  const genants = new Set(meubles.filter((m) => {
    const { x0, y0, x1, y1 } = boiteDe(m.contour);
    return unObstacle({ x: x0, y: y0 }, { x: x1, y: y1 }, (o) => seTouchent(m, o));
  }).map((m) => m.decor));
  const froids = foyers.filter(({ solM, sommetM }) => !conduits.some((c) => Math.abs(c.bas - solM - sommetM) < 1e-6)).map((f) => f.decor);
  return [
    ...[...genants].map((id) => ({ decor: id, dit: t('bati.signalement.meuble-genant', { meuble: nom(id) }) })),
    ...froids.map((id) => ({ decor: id, dit: t('bati.signalement.foyer-sans-conduit', { meuble: nom(id) }) })),
  ];
}
