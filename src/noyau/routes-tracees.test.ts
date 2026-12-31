/**
 * LES ROUTES TRACÉES À LA MAIN (MyEdO/game#5629) : une route passe par ses points (`MapRoute.points`) et se mesure à
 * l'échelle de la carte (`WorldMap.echelle`), sauf la distance qu'elle pose.
 */
import { editer } from './edition/gestes';
import { emptyScene } from './monde/sceneNeuve';
import { describe, expect, it } from 'vitest';
import { worldMapSchema } from '../data/schemas/defs-scenes/worldmap';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDeTest, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { planDuCadre } from './carteEnVue';
import { ajouterPassage, deplacerPassage, lierLieux, majLieu, reprojeter, retirerPassage } from './worldMapEdit';
import { kmDeLaRoute, kmDuTrace } from './mesureDesRoutes';
import { carteEcrite, emptyWorldMap, type MapRoute, type WorldMap } from './worldMap';
import { emptyNarratif } from './monde/campaignNarratif';
import { ouvrirLEdition, projetEdite, type GesteDEdition, type SessionDEdition } from './edition/session';
import type { ProjetDEdition } from './sceneEditLecture';

const CAT = catalogueDeTest(NAVIGATION_DE_TEST);
const VILLE = regionDeTest('ville');
const [X, Y, PALAIS, DOCKS] = ['x', 'y', 'palais', 'docks'].map((id) => lieuDeTest(id));
/** Les champs qu'une route de la suite pose en plus de ses bouts. */
type Reste = Pick<MapRoute, 'km' | 'points' | 'voie'>;
const lieu = (id: typeof X, x: number, y: number, region?: typeof VILLE) => ({ id, label: id, pos: { x, y }, scene: { id: 'bourg' }, ...(region && { region: { id: region } }) });
const route = (id: string, a: typeof X, b: typeof X, reste: Reste = {}): MapRoute => ({ id, a: { id: a }, b: { id: b }, modes: ['pied'], ...reste });

/** Deux lieux du monde à 30 centièmes de large l'un de l'autre, reliés par la route `xy`, et la ville à plan, la rue du palais aux
 *  docks ; dix kilomètres par centième de la largeur. */
const CARTE = (reste: Reste = {}): WorldMap => ({
  ...emptyWorldMap('monde'),
  echelle: 10,
  regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 80, y: 80 } } }],
  places: [lieu(X, 20, 50), lieu(Y, 50, 50), lieu(PALAIS, 20, 50, VILLE), lieu(DOCKS, 80, 50, VILLE)],
  routes: [route('xy', X, Y, reste), route('rue', PALAIS, DOCKS, { km: 1 })],
});
const xy = (m: WorldMap) => m.routes[0];
const refus = (m: WorldMap) => (parserSousCatalogue(worldMapSchema, m, CAT).error?.issues ?? []).map((i) => i.path.join('.'));

describe('la distance d’une route tracée (MyEdO/game#5629)', () => {
  it('se mesure à l’échelle de la carte, le long de ses points ; la distance que pose la route l’emporte', () => {
    const [droite, coudee, posee] = [CARTE(), CARTE({ points: [{ x: 20, y: 100 }, { x: 50, y: 100 }] }), CARTE({ km: 7, points: [{ x: 35, y: 90 }] })];
    expect([droite, coudee, posee].map((m) => [kmDeLaRoute(m, xy(m)), kmDuTrace(m, xy(m))])).toEqual([[300, 300], [940, 940], [7, undefined]]);
  });

  it('suit le lieu et le point déplacés', () => {
    const m = CARTE({ points: [{ x: 35, y: 50 }] });
    expect([m, majLieu(m, Y, { pos: { x: 60, y: 50 } }), deplacerPassage(m, 'xy', 0, { x: 5, y: 50 })].map((c) => kmDeLaRoute(c, xy(c)))).toEqual([300, 400, 600]);
  });

  it('manque, elle est refusée sur une carte sans échelle, sur le plan d’une ville et par la mer', () => {
    expect(refus(CARTE())).toEqual([]);
    expect(refus({ ...CARTE(), echelle: undefined })).toEqual(['routes.0.km']);
    const enVille = CARTE();
    expect(refus({ ...enVille, routes: [xy(enVille), route('rue', PALAIS, DOCKS)] })).toEqual(['routes.1.km']);
    expect(refus(CARTE({ voie: { id: 'maritime' } }))).toEqual(['routes.0.km']);
  });

  it('une route liée n’en pose aucune au monde d’une carte à échelle, la sienne par défaut ailleurs', () => {
    const nue = { ...CARTE(), routes: [] };
    const liee = (m: WorldMap, a: string, b: string) => lierLieux(m, 'r', a, b).routes[0].km;
    expect([liee(nue, X, Y), liee(nue, PALAIS, DOCKS), liee({ ...nue, echelle: undefined }, X, Y)]).toEqual([undefined, 10, 10]);
  });
});

describe('le tracé d’une route par ses points (MyEdO/game#5629)', () => {
  const tracees = (m: WorldMap, cadre: typeof VILLE | null) => Object.fromEntries(planDuCadre(m, cadre, m, () => undefined, CAT).routes.map((r) => [r.route, r.trace]));

  it('passe par eux au cadre où ses deux lieux se séparent, et un point hors du plan de la ville est refusé', () => {
    const m = CARTE({ points: [{ x: 30, y: 20 }, { x: 40, y: 80 }] });
    const rue = { ...m, routes: [xy(m), { ...m.routes[1], points: [{ x: 50, y: 10 }] }] };
    expect(tracees(rue, null).xy).toEqual([{ x: 20, y: 50 }, { x: 30, y: 20 }, { x: 40, y: 80 }, { x: 50, y: 50 }]);
    expect(tracees(rue, VILLE).rue).toEqual([{ x: 20, y: 50 }, { x: 50, y: 10 }, { x: 80, y: 50 }]);
    expect(refus({ ...rue, routes: [xy(m), { ...m.routes[1], points: [{ x: 50, y: 110 }] }] })).toEqual(['routes.1.points']);
  });

  it('le retrait du dernier point retire le champ', () => {
    const m = CARTE();
    const passee = ajouterPassage(m, 'xy', 0, { x: 30, y: 20 });
    expect([xy(ajouterPassage(passee, 'xy', 1, { x: 140, y: 80 })).points, retirerPassage(passee, 'xy', 0)]).toEqual([[{ x: 30, y: 20 }, { x: 100, y: 80 }], m]);
  });

  it('la carte écrite puis relue garde ses points et son échelle', () => {
    const m = CARTE({ points: [{ x: 30, y: 20 }] });
    expect(carteEcrite(JSON.parse(JSON.stringify(m)))).toEqual(m);
  });

  it('les points d’une route qui entre au plan d’une ville y sont portés avec ses lieux', () => {
    const avant = CARTE({ km: 5, points: [{ x: 35, y: 50 }] });
    const enVille = { ...avant, places: avant.places.map((p) => (p.id === X || p.id === Y ? { ...p, region: { id: VILLE } } : p)) };
    const apres = reprojeter(avant, enVille);
    const [x, y] = [X, Y].map((id) => apres.places.find((p) => p.id === id)!.pos);
    expect(xy(apres).points![0].x).toBeCloseTo((x.x + y.x) / 2, 0);
    expect(xy(apres).points).not.toEqual(xy(avant).points);
    expect(reprojeter(avant, avant)).toEqual(avant);
  });
});

describe('le tracé d’une route au pointeur de l’éditeur (MyEdO/game#5629)', () => {
  const pt = (x: number, y: number) => ({ case: { x: Math.floor(x), y: Math.floor(y) }, f: { x, y } });
  const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]) => gestes.reduce(editer, s);
  const glisse = (x: number, y: number, x2: number, y2: number): GesteDEdition[] => [{ geste: 'appui', point: pt(x, y) }, { geste: 'glisse', point: pt(x2, y2) }, { geste: 'relache', point: pt(x2, y2) }];
  const outil = (mode: 'chemin' | 'selection'): GesteDEdition => ({ geste: 'outil', outil: { mode } });
  const ouverte = (m: WorldMap) => jouer(ouvrirLEdition({ scenes: [emptyScene('bourg', 6, 6)], narratif: emptyNarratif(), worldMap: m } as ProjetDEdition, { duDepot: false }, CAT), { geste: 'document', document: 'carte' });
  const etat = (s: SessionDEdition) => [xy(projetEdite(s).worldMap!).points, s.sel, s.historique.passe.length];
  const SEL = { type: 'route', id: 'xy' };
  const POSEE = jouer(ouverte(CARTE()), outil('chemin'), ...glisse(35, 50, 35, 20));

  it('l’outil Chemin pose un point sur la route touchée et le glisse, sur un cran ; un second se range à son tronçon', () => {
    expect(etat(POSEE)).toEqual([[{ x: 35, y: 20 }], SEL, 1]);
    expect(etat(jouer(POSEE, ...glisse(27.5, 35, 20, 20)))).toEqual([[{ x: 20, y: 20 }, { x: 35, y: 20 }], SEL, 2]);
  });

  it('la sélection glisse un point posé ; l’annulation le rend', () => {
    const glissee = jouer(POSEE, outil('selection'), ...glisse(35, 20, 40, 80));
    expect(etat(glissee)).toEqual([[{ x: 40, y: 80 }], SEL, 2]);
    expect(etat(jouer(glissee, { geste: 'annuler' }))[0]).toEqual([{ x: 35, y: 20 }]);
  });

  it('un point glissé sur un bout de sa route se retire', () => {
    expect(etat(jouer(POSEE, ...glisse(35, 20, 50, 50)))[0]).toBeUndefined();
  });

  it('un appui hors de toute route ne change rien', () => {
    expect(projetEdite(jouer(POSEE, ...glisse(80, 20, 90, 20)))).toBe(projetEdite(POSEE));
  });
});
