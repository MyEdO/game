/** Ce que gênent les décors d'un bâtiment, une porte qui s'ouvre, un conduit, une fenêtre, l'étage du dessus, le toit ou leur pareil, et leurs foyers sans conduit. PUR.
 *  MyEdO/game#7260 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { dansLeContour, seCoupent } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import { t } from '../../../i18n';
import { battantDePorte, vantauxDePorte } from '../bati/charniere';
import { combleHabitable } from '../bati/combleHabitable';
import type { Conduit } from '../bati/cheminees';
import type { PorteDuBati } from '../bati/portesDuBati';
import { boucheLaVitre, DEVANT_M, type Vitre } from '../bati/vitres';
import { EYE_H } from '../relief';
import { reperesDuReleve } from '../reperesDuReleve';
import type { Scene } from '../scene';
import type { PlanDuBatiment } from './plan';
import { decorsDuBati, ecransDesDecors, obstaclesDesDecors } from '../volume/passagesDuCorps';

type CorpsDeMeuble = ReturnType<typeof obstaclesDesDecors>[number];
type Plein = Omit<CorpsDeMeuble, 'decor'>;

/** Ce qu'un décor peut dépasser (m) d'un plancher sans y paraître. */
const EPAISSEUR_M = 0.03;

/** Les poses d'un battant, du fermé au presque ouvert. */
const POSES_D_UN_BATTANT = 19;

const cotesDe = ({ contour }: Plein) => contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length] }));
const seTouchent = (p: Plein, q: Plein) => p.haut > q.bas + 0.05 && p.bas < q.haut - 0.05
  && (cotesDe(p).some((s) => cotesDe(q).some((u) => seCoupent(s.a, s.b, u.a, u.b))) || dansLeContour(p.contour[0], q.contour) || dansLeContour(q.contour[0], p.contour));

const milieuDe = (contour: Plein['contour']) => {
  const { x0, y0, x1, y1 } = boiteDe(contour);
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
};

/** Ce que balaient les battants des `portes`. */
const debattements = (portes: readonly PorteDuBati[]) => portes.filter((p) => !p.leveeM).flatMap((p) => vantauxDePorte(p).flatMap((v) => (
  Array.from({ length: POSES_D_UN_BATTANT }, (_, i): Plein => (
    { bas: p.baseM ?? 0, haut: (p.baseM ?? 0) + p.hauteur, contour: battantDePorte(v, i / (POSES_D_UN_BATTANT + 1)).map(({ x, z }) => ({ x, y: z })) })))));

/** Les décors du comble de chaque maison de `scene` dont un coin passe la couverture. */
function decorsATraversLeToit(scene: Scene, ecrans: ReturnType<typeof ecransDesDecors>) {
  const { enReleve } = reperesDuReleve(scene), poses = ecrans.map((d) => ({ ...d, milieu: milieuDe(d.contour) }));
  return [...new Set((scene.emprises ?? []).flatMap((e) => {
    const murs = e.contour.map(enReleve), dedans = poses.filter((d) => dansLeContour(d.milieu, murs));
    const comble = dedans.length ? combleHabitable(e, scene) : undefined;
    return comble && !comble.aCiel ? dedans.filter(({ bas, haut, contour }) => bas >= comble.sol - EPAISSEUR_M
      && contour.some(({ x, y }) => haut > comble.sol + comble.hauteurLibre(x, y) + EPAISSEUR_M)).map((d) => d.decor) : [];
  }))];
}

/** Les signalements des décors de `scene` parmi les `portes`, les `conduits`, les `vitres` et les `plans` de son bâti ; `nom` dit un décor par son id. */
export function signalementsDesMeubles(scene: Scene, cat: Catalogue, { portes, conduits, vitres, plans }: {
  portes: readonly PorteDuBati[]; conduits: readonly Conduit[]; vitres: ReadonlyMap<string, readonly Vitre[]>; plans: readonly Pick<PlanDuBatiment, 'planchers'>[];
}, nom: (decor: string) => string): { decor: string; dit: string }[] {
  const { enReleve } = reperesDuReleve(scene);
  const touches = <T>(corps: readonly CorpsDeMeuble[], index: ReturnType<typeof indexDeBoites<T>>, touche: (o: T, m: CorpsDeMeuble) => boolean) => [...new Set(corps.filter((m) => {
    const { x0, y0, x1, y1 } = boiteDe(m.contour);
    return index({ x: x0, y: y0 }, { x: x1, y: y1 }, (o) => touche(o, m));
  }).map((m) => m.decor))];
  const ecrans = ecransDesDecors(scene, cat), foyers = decorsDuBati(scene, cat).foyers, enBoites = (pleins: readonly Plein[]) => indexDeBoites(pleins.map((o) => [boiteDe(o.contour), o] as const), 1);
  const vantaux = debattements(portes);
  // Un décor accroché ne barre pas le pas, mais il ne pend pas pour autant dans une porte.
  const genants = [...new Set([...touches(obstaclesDesDecors(scene, cat, EYE_H), enBoites([...conduits, ...vantaux]), seTouchent), ...touches(ecrans, enBoites(vantaux), seTouchent)])];
  const bouchent = touches(ecrans, indexDeBoites([...vitres.values()].flat().map((v) => [boiteDe([v.a, v.b], DEVANT_M), v] as const), 1), boucheLaVitre);
  const planchers = plans.flatMap((p) => p.planchers);
  const percent = [...new Set(ecrans.filter(({ decor, bas, haut, contour }) => {
    const centre = milieuDe(contour);
    return !foyers.some((f) => f.decor === decor) && planchers.some((p) => bas < p.sol - EPAISSEUR_M && haut > p.sol + EPAISSEUR_M
      && dansLeContour(centre, p.contour) && !p.trous.some((t) => dansLeContour(centre, t)));
  }).map((e) => e.decor))];
  const froids = foyers.filter((f) => {
    const centre = milieuDe(f.map(enReleve));
    return !conduits.some((c) => Math.abs(c.bas - f.solM - f.sommetM) < 1e-6 && dansLeContour(centre, c.contour));
  }).map((f) => f.decor);
  const places = new Set<string>(), doubles = scene.entities.filter((d) => {
    if (d.kind !== 'prop') return false;
    const place = [d.decor?.id, d.sur, d.z ?? 0, d.pos.x.toFixed(3), d.pos.y.toFixed(3)].join('|'), prise = places.has(place);
    places.add(place);
    return prise;
  }).map((d) => d.id);
  return ([['bati.signalement.meuble-genant', genants], ['bati.signalement.meuble-en-double', doubles], ['bati.signalement.fenetre-bouchee', bouchent], ['bati.signalement.meuble-dans-l-etage', percent],
    ['bati.signalement.meuble-a-travers-le-toit', decorsATraversLeToit(scene, ecrans)], ['bati.signalement.foyer-sans-conduit', froids]] as const)
    .flatMap(([cle, ids]) => ids.map((id) => ({ decor: id, dit: t(cle, { meuble: nom(id) }) })));
}
