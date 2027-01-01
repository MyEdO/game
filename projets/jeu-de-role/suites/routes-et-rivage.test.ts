/** MyEdO/game#7024, MyEdO/game#7300 sur les paquets livrés : dans chaque cadre décoré d'une carte, chaque bout d'une
 *  route de mer (`MapRoute.voie`) touche la mer, une route de mer se trace dans la mer et une route à pied reste à terre ou
 *  sur un quai, hors du symbole de ses bouts. */
import { describe, expect, it } from 'vitest';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { paquetsJuges } from './projetsLivres.testkit';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { ECRAN_DE_LA_CARTE_DU_MONDE } from '../../../src/noyau/miseEnPageDuPlan';
import { planDepuis } from '../../../src/noyau/carteEnVue';
import { longueurHorsDe, merDuDecor, type MerDuDecor } from '../../../src/noyau/decorDeCarte';
import { CADRE, RAYON_DU_LIEU, auCadre as positionAuCadre } from '../../../src/noyau/routesDuPlan';
import { type WorldMap} from '../../../src/noyau/worldMap';
import { carreDeLaDistanceAuSegment } from '../../../src/geometry/contour';

type Point = { x: number; y: number };

/** Les points du bord du symbole d'un lieu où la mer se cherche, autour de son centre. */
const POINTS_DU_BORD = 16;
/** Le bord du symbole d'un lieu, au cadre autour de son centre : le cercle de son rayon (`RAYON_DU_LIEU`). */
const BORD = Array.from({ length: POINTS_DU_BORD }, (_, i) => {
  const angle = (i / POINTS_DU_BORD) * 2 * Math.PI;
  return { x: Math.cos(angle) * RAYON_DU_LIEU, y: Math.sin(angle) * RAYON_DU_LIEU };
});

/** La terre de la mer `mer` : ses contours, et le contraire de son prédicat. */
const terreDe = (mer: MerDuDecor): Pick<MerDuDecor, 'contours' | 'dans'> => ({ contours: mer.contours, dans: (p) => !mer.dans(p) });

/** Les ouvrages du décor où l'on marche au-dessus de l'eau. */
const OUVRAGES: ReadonlySet<string> = new Set(['ville/quai', 'ville/pont']);
/** L'écart, au cadre, sous lequel un point d'une route est sur un ouvrage : la largeur de son trait. */
const LARGEUR_D_UN_OUVRAGE = 1;
/** Le tronçon de `a` à `b` suit-il l'un des `ouvrages`, tracés au cadre ? */
const surUnOuvrage = (ouvrages: readonly (readonly Point[])[], a: Point, b: Point) => ouvrages.some((o) =>
  [a, b].every((p) => o.slice(1).some((q, i) => carreDeLaDistanceAuSegment(p, o[i], q) <= LARGEUR_D_UN_OUVRAGE ** 2)));

/** Les routes de `livree`, tous ses lieux dévoilés (`MapPlace.when`), tracées dans chacun de ses cadres décorés (le monde, chaque ville à plan), telles que le plan les
 *  trace (`planDepuis`, sorties au bord comprises) : la route, le cadre, si elle est de mer, si l'un de ses bouts est une
 *  sortie (`LieuDuPlan.sortie`), ses deux bouts et son tracé au cadre (`CADRE`), la mer de ce cadre (`merDuDecor`) et ses ouvrages (`OUVRAGES`). */
function routesTracees(livree: WorldMap) {
  const carte = { ...livree, places: livree.places.map(({ when: _devoile, ...p }) => p) };
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: carte });
  const cadres = [null, ...(carte.regions ?? []).filter((r) => r.plan).map((r) => r.id)];
  return cadres.flatMap((cadre) => {
    const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
    if (!decor) return [];
    const mer = merDuDecor(decor);
    const ouvrages = decor.traces.filter((t) => OUVRAGES.has(t.motif)).map((t) => t.points.map(positionAuCadre));
    const plan = planDepuis(banc.getState(), carte, null, ECRAN_DE_LA_CARTE_DU_MONDE, cadre);
    const auCadre = ({ x, y }: Point) => ({ x: x * CADRE.w, y: y * CADRE.h });
    const lieu = (id: string) => plan.lieux.find((l) => l.id === id)!;
    return plan.routes.map((r) => ({
      route: r.route, cadre, mer, ouvrages, sea: carte.routes.find((x) => x.id === r.route)!.voie?.id === 'maritime',
      sortie: !!(lieu(r.de).sortie || lieu(r.vers).sortie), bouts: [lieu(r.de), lieu(r.vers)].map(auCadre), trace: r.trace.map(auCadre),
    }));
  });
}

/** La longueur, au cadre, du tracé `trace` hors de `mer` hors du symbole de ses `bouts`, tronçon par tronçon
 *  (`longueurHorsDe`). */
const horsDe = (trace: readonly Point[], mer: Pick<MerDuDecor, 'contours' | 'dans'>, bouts: readonly Point[]) =>
  trace.slice(1).reduce((somme, b, i) => somme + longueurHorsDe(trace[i], b, mer, bouts), 0);

const CARTES = listerProjetsLivres().flatMap((rel) => {
  const carte = paquetsJuges(lireProjetLivre)(rel).worldMap;
  return carte ? [[rel, carte] as const] : [];
});
/** Les routes tracées de chaque carte livrée (`routesTracees`), chacune avec son paquet ; à l'intérieur d'un test, où le banc s'ouvre. */
const tracees = () => CARTES.flatMap(([rel, carte]) => routesTracees(carte).map((r) => ({ rel, ...r })));
const nommer = (r: ReturnType<typeof tracees>[number]) => `${r.rel} : ${r.route} (cadre ${r.cadre ?? 'monde'}${r.sortie ? ', vers une sortie' : ''})`;

describe('un port est au rivage de son cadre — paquets livrés (MyEdO/game#7024)', () => {
  it('les paquets livrés portent des routes de mer sur une carte décorée, au monde ET dans le plan d’une région, et vers une sortie de plan', () => {
    const mer = tracees().filter((r) => r.sea);
    expect(mer.some((r) => r.cadre === null), 'une route de mer au cadre du monde au moins').toBe(true);
    expect(mer.some((r) => r.cadre !== null), 'une route de mer dans le plan d’une région au moins').toBe(true);
    expect(mer.some((r) => r.sortie), 'une route de mer vers une sortie de plan au moins').toBe(true);
  });

  it('sur chaque carte livrée, le symbole de chaque bout d’une route de mer touche la mer de son cadre', () => {
    const fautes = tracees().filter((r) => r.sea).flatMap((r) => r.bouts
      .filter((b) => ![{ x: 0, y: 0 }, ...BORD].some((d) => r.mer.dans({ x: b.x + d.x, y: b.y + d.y })))
      .map((b) => `${nommer(r)} : bout (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) à terre`));
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});

describe('une route de mer passe par la mer, une route à pied reste à terre ou sur un quai — paquets livrés (MyEdO/game#7024, MyEdO/game#7300)', () => {
  it('les paquets livrés portent des routes à pied sur une carte décorée, au monde ET dans le plan d’une région', () => {
    const pistes = tracees().filter((r) => !r.sea);
    expect(pistes.some((p) => p.cadre === null), 'une route à pied au cadre du monde au moins').toBe(true);
    expect(pistes.some((p) => p.cadre !== null), 'une route à pied dans le plan d’une région au moins').toBe(true);
  });

  it('sur chaque carte livrée, chaque tronçon du tracé d’une route de mer reste en mer hors du symbole de ses bouts', () => {
    const fautes = tracees().filter((r) => r.sea).map((r) => ({ r, hors: horsDe(r.trace, r.mer, r.bouts) }))
      .filter(({ hors }) => hors > 0).map(({ r, hors }) => `${nommer(r)}, ${hors.toFixed(2)} unités du cadre hors de la mer`);
    expect(fautes, fautes.join('\n')).toEqual([]);
  });

  it('sur chaque carte livrée, le tracé d’une route à pied ne passe dans aucune mer de son cadre hors du symbole de ses bouts et des quais', () => {
    const fautes = tracees().filter((r) => !r.sea).map((r) => ({
      r, enMer: r.trace.slice(1).reduce((somme, b, i) => somme + (surUnOuvrage(r.ouvrages, r.trace[i], b) ? 0 : longueurHorsDe(r.trace[i], b, terreDe(r.mer), r.bouts)), 0),
    }))
      .filter(({ enMer }) => enMer > 0).map(({ r, enMer }) => `${nommer(r)}, ${enMer.toFixed(2)} unités du cadre en mer`);
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});
