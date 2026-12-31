/**
 * LES MILIEUX D'UN SITE DE LA CARTE (MyEdO/game#7466) : la région qui en déclare l'emporte ; sinon les zones du décor du
 * cadre, chacune par son `milieu` ou celui de son motif, et le terrain nu hors d'elles. VDM 75 l.40 ; MSRC 07 l.5, MSRC 08 l.11
 *
 * La carte : un bois de conifères (x 10..30) et une lande (x 20..40) qui se recouvrent, un bosquet du même motif que le
 * bois (x 60..70) qui déclare la prairie, un lac (x 80..90) sans milieu, une mer (y 50..90) et la côte boisée (y 0..40).
 */
import { describe, expect, it } from 'vitest';
import { milieuxAuSite, naturelsALaRonde } from './milieuxDeLaCarte';
import { carteEcrite, enVille, type WorldMap } from './worldMap';
import { decorSchema, type ZoneDeCarte } from '../data/schemas/grammaire/decor';
import { catalogueDeTest, NAVIGATION_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE, QUARTIER, VILLE } from '../engine/milieuxDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

const MOTIFS: Record<string, string> = { [CONIFERES]: 'vegetation/sapin', [FORET]: 'vegetation/feuillu', [QUARTIER]: 'eau/mer' };
const CAT = catalogueDeTest({ ...NAVIGATION_DE_TEST, 'milieux.json': LIVRE_DES_MILIEUX['milieux.json'].map((m) => ({ ...m, ...(MOTIFS[m.id] && { motif: MOTIFS[m.id] }), ...(m.id === VILLE && { bati: true, voie: { id: 'fluvial' } }), ...(m.id === QUARTIER && { voie: { id: 'maritime' } }) })) } as never); // motifs posés sur les milieux de la fixture

const maison = { maison: 'fixture' };
const zone = (id: string, motif: ZoneDeCarte['motif'], [x0, x1]: [number, number], [y0, y1]: [number, number] = [0, 40], milieu?: typeof FORET) => ({
  id, motif, graine: 1, contour: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }],
  ...(milieu && { milieu: { id: milieu }, provenanceDuMilieu: maison }),
});
const ZONES = [zone('bois', 'vegetation/sapin', [10, 30]), zone('lande', 'vegetation/feuillu', [20, 40]), zone('bosquet', 'vegetation/sapin', [60, 70], undefined, PRAIRIE), zone('lac', 'eau/lac', [80, 90])];
const lieu = (id: string, x: number, region?: string, y = 10) => ({ id, label: id, pos: { x, y }, scene: { id }, ...(region && { region: { id: region } }) });
const route = (id: string, a: string, b: string, champs: object = {}) => ({ id, a: { id: a }, b: { id: b }, km: 1, modes: ['pied'], ...champs });

const carte = (decor: object = {}): WorldMap => carteEcrite({
  id: 'carte', label: 'Carte',
  regions: [
    { id: 'fief', label: 'Fief', milieux: [VILLE], provenanceDesMilieux: maison },
    { id: 'muette', label: 'Muette' },
    { id: 'cite', label: 'Cité', plan: { pos: { x: 15, y: 10 }, decor: { poses: [], traces: [], zones: [zone('parc', 'vegetation/feuillu', [50, 100])] } } },
  ],
  places: [
    lieu('nu', 5), lieu('sapins', 15), lieu('lisiere', 25), lieu('feuillus', 35, 'muette'), lieu('plaine', 50), lieu('bosquet', 65), lieu('ilot', 85),
    lieu('chateau', 15, 'fief'), lieu('jardin', 55, 'cite'), lieu('place', 15, 'cite'),
  ],
  routes: [route('traversee', 'nu', 'plaine'), route('sous-bois', 'sapins', 'lisiere'), route('piste', 'plaine', 'nu', { region: { id: 'fief' } }), route('sortie', 'jardin', 'nu'), route('allee', 'place', 'jardin')],
  decor: { poses: [], traces: [], zones: ZONES, ...decor },
});
const NUE = { milieu: { id: PRAIRIE }, provenanceDuMilieu: maison };
const auLieu = (id: string, c = carte()) => milieuxAuSite(c, { lieu: lieuDeTest(id) }, CAT);
const surLaRoute = (id: string, c = carte()) => milieuxAuSite(c, { route: id }, CAT);

describe('les milieux d’un lieu (`milieuxAuSite`)', () => {
  it('une zone donne le milieu de son motif, deux zones leur union, sans que la région muette y change rien', () => {
    expect([auLieu('sapins'), auLieu('lisiere'), auLieu('feuillus')]).toEqual([[CONIFERES], [CONIFERES, FORET], [FORET]]);
  });

  it('hors de toute zone à milieu, le terrain nu du décor, aucun sans lui ; une zone à milieu l’emporte sur lui', () => {
    expect([auLieu('nu'), auLieu('ilot')]).toEqual([[], []]);
    expect(['nu', 'ilot', 'sapins'].map((id) => auLieu(id, carte(NUE)))).toEqual([[PRAIRIE], [PRAIRIE], [CONIFERES]]);
  });

  it('la région qui en déclare surcharge le dessin, sans union', () => {
    expect([auLieu('chateau'), surLaRoute('piste')]).toEqual([[VILLE], [VILLE]]);
  });

  it('la zone qui déclare son milieu surcharge celui de son motif', () => {
    expect(auLieu('bosquet')).toEqual([PRAIRIE]);
  });

  it('un lieu du plan d’une ville lit le décor de la ville, pas celui du monde ; ni zone ni milieu dessiné ne le met en ville', () => {
    expect([auLieu('jardin'), auLieu('place', carte(NUE)), surLaRoute('allee')]).toEqual([[FORET], [], [FORET]]);
    expect([enVille(carte(), { lieu: lieuDeTest('jardin') }, CAT), enVille(carte(), { lieu: lieuDeTest('chateau') }, CAT)]).toEqual([false, true]);
    const enQuartier = carte({ zones: [zone('faubourg', 'vegetation/sapin', [0, 10], undefined, VILLE)] });
    expect([auLieu('nu', enQuartier), enVille(enQuartier, { lieu: lieuDeTest('nu') }, CAT)]).toEqual([[VILLE], false]);
  });

  it('à la ronde d’un lieu, les milieux naturels et le lieu qui les porte ; la région bâtie ne s’y dit pas, une région naturelle si', () => {
    const autour = (c: WorldMap) => naturelsALaRonde(c, lieuDeTest('chateau'), 0, CAT).filter(({ lieu: l }) => l === 'chateau').map(({ milieu }) => milieu);
    const sauvage = carte();
    sauvage.regions = sauvage.regions!.map((r) => (r.id === 'fief' ? { ...r, milieux: [PRAIRIE] } : r)) as never;
    expect([auLieu('chateau'), autour(carte())]).toEqual([[VILLE], []]);
    expect([auLieu('chateau', sauvage), autour(sauvage)]).toEqual([[PRAIRIE], [PRAIRIE]]);
  });

  it('nulle part, ou sans carte : aucun', () => {
    expect([milieuxAuSite(carte(NUE), undefined, CAT), milieuxAuSite(null, { lieu: lieuDeTest('nu') }, CAT)]).toEqual([[], []]);
  });
});

describe('les milieux d’une route (`milieuxAuSite`)', () => {
  it('chaque zone que son trait traverse sans y finir, ou qui le contient en entier', () => {
    expect([surLaRoute('traversee'), surLaRoute('sous-bois')]).toEqual([[CONIFERES, FORET], [CONIFERES, FORET]]);
    const large = carte({ zones: [zone('foret', 'vegetation/feuillu', [0, 100])] });
    expect(surLaRoute('sous-bois', large)).toEqual([FORET]);
  });

  it('le terrain nu s’ajoute à la route qui sort des zones, pas à celle qui n’en sort pas (MSRC 08 l.11)', () => {
    expect([surLaRoute('traversee', carte(NUE)), surLaRoute('sous-bois', carte(NUE))]).toEqual([[CONIFERES, FORET, PRAIRIE], [CONIFERES, FORET]]);
  });

  it('une route passe par ses points : son détour quitte les zones que son trait droit traverse (MyEdO/game#5629)', () => {
    const detour = { ...carte(), routes: [route('traversee', 'nu', 'plaine', { points: [{ x: 5, y: 60 }, { x: 50, y: 60 }] })] };
    expect(surLaRoute('traversee', carteEcrite(detour))).toEqual([]);
  });

  it('une route qui sort de la ville part du symbole de celle-ci', () => {
    expect(surLaRoute('sortie')).toEqual([CONIFERES]);
  });

  it('une route de mer se lit par la mer, pas à travers la côte', () => {
    const cotiere = carteEcrite({
      id: 'carte', label: 'Carte', places: [lieu('port', 10, undefined, 50), lieu('anse', 90, undefined, 50)],
      routes: [route('cabotage', 'port', 'anse', { voie: { id: 'maritime' }, modes: ['navire'] }), route('corniche', 'port', 'anse')],
      decor: { poses: [], traces: [], zones: [zone('mer', 'eau/mer', [0, 100], [20, 100]), zone('cap', 'vegetation/feuillu', [40, 60], [0, 60])] },
    });
    expect([surLaRoute('cabotage', cotiere), surLaRoute('corniche', cotiere)]).toEqual([[QUARTIER], [QUARTIER, FORET]]);
  });
});

describe('l’eau d’une route (`MapRoute.voie`)', () => {
  it('la route et ses deux bouts portent le milieu de sa voie, en plus de leur terre déclarée ou dessinée ; une route de terre, aucun', () => {
    const [bois, rive] = [{ id: 'bois', label: 'Bois', milieux: [FORET], provenanceDesMilieux: maison }, { region: { id: 'bois' } }];
    const c = carteEcrite({
      id: 'carte', label: 'Carte', regions: [bois], places: [lieu('amont', 5, 'bois'), lieu('aval', 15), lieu('port', 90)],
      routes: [route('descente', 'amont', 'aval', { voie: { id: 'fluvial' }, ...rive }), route('chemin', 'amont', 'aval', rive), route('cabotage', 'aval', 'port', { voie: { id: 'maritime' } })],
      decor: { poses: [], traces: [], zones: [zone('pins', 'vegetation/sapin', [10, 30])] },
    });
    expect([surLaRoute('descente', c), surLaRoute('chemin', c), auLieu('amont', c)]).toEqual([[FORET, VILLE], [FORET], [FORET, VILLE]]);
    expect([auLieu('port', c), new Set(auLieu('aval', c))]).toEqual([[QUARTIER], new Set([CONIFERES, VILLE, QUARTIER])]);
  });
});

describe('l’eau dessinée à portée d’un lieu ou d’une route (`portee`) — LDB 10 l.911', () => {
  const EAUX: Record<string, object> = { [VILLE]: { motif: 'eau/riviere', portee: 5 }, [QUARTIER]: { motif: 'eau/lac', portee: 5 }, [PRAIRIE]: { motif: 'eau/marais' } };
  const cat = catalogueDeTest({ 'milieux.json': LIVRE_DES_MILIEUX['milieux.json'].map((m) => ({ ...m, ...EAUX[m.id] })) } as never);
  /** Une unité du cadre vaut `km` : une rivière à x = 14, un lac de x = 60 à 80, un marais de x = 95 à 100. */
  const riveraine = (km = 1) => carteEcrite({
    id: 'carte', label: 'Carte', regions: [{ id: 'bois', label: 'Bois', milieux: [FORET], provenanceDesMilieux: maison }],
    places: [lieu('gue', 10, undefined, 0), lieu('loin', 20, undefined, 0), lieu('lande', 40, undefined, 0), lieu('barque', 70, undefined, 20), lieu('rive', 84, undefined, 0), lieu('ponton', 57, undefined, 30), lieu('tourbe', 94, undefined, 0), lieu('hutte', 10, 'bois', 0)],
    routes: [route('bac', 'gue', 'loin', { km: 10 * km }), route('chemin', 'loin', 'lande', { km: 20 * km }), route('piste', 'rive', 'tourbe', { km: 10 * km }), route('detour', 'lande', 'rive', { km: 9000 })],
    decor: { poses: [], zones: [zone('etang', 'eau/lac', [60, 80]), zone('tourbiere', 'eau/marais', [95, 100])], traces: [{ id: 'cours', motif: 'eau/riviere', points: [{ x: 14, y: 0 }, { x: 14, y: 100 }] }] },
  });
  const eaux = (c: WorldMap, ...ids: string[]) => ids.map((id) => milieuxAuSite(c, { lieu: lieuDeTest(id) }, cat));

  it('le lieu à portée du tracé ou du bord de la zone, ou dans elle, à l’échelle de ses routes ; le motif sans portée, sur place seulement', () => {
    expect(eaux(riveraine(), 'gue', 'loin', 'lande', 'barque', 'rive', 'tourbe')).toEqual([[VILLE], [], [], [QUARTIER], [QUARTIER], []]);
    expect(eaux(riveraine(2), 'gue', 'loin', 'lande', 'barque', 'rive', 'tourbe')).toEqual([[], [], [], [QUARTIER], [], []]);
  });

  it('la route qui franchit l’eau ou la longe à portée, pas celle qui en reste loin', () => {
    expect(['bac', 'chemin', 'piste', 'detour'].map((id) => milieuxAuSite(riveraine(), { route: id }, cat))).toEqual([[VILLE], [], [QUARTIER], [QUARTIER]]);
    expect(milieuxAuSite(riveraine(3), { route: 'bac' }, cat)).toEqual([VILLE]);
  });

  it('le contour d’une zone se ferme sur son premier sommet', () => {
    expect(eaux(riveraine(), 'ponton')).toEqual([[QUARTIER]]);
  });

  it('s’ajoute aux milieux que déclare la région', () => {
    expect(eaux(riveraine(), 'hutte')).toEqual([[FORET, VILLE]]);
  });
});

describe('le milieu d’un décor porte sa provenance', () => {
  it('celui d’une zone et celui du terrain nu se refusent sans elle', () => {
    const { provenanceDuMilieu: _, ...sans } = zone('z', 'eau/marais', [0, 1], undefined, FORET) as Record<string, unknown>;
    const vide = { poses: [], traces: [], zones: [] };
    const fautes = [{ ...vide, zones: [sans] }, { ...vide, milieu: { id: FORET } }].map((d) => parserSousCatalogue(decorSchema, d, CAT).error?.issues.map((i) => i.path.join('.')));
    expect(fautes).toEqual([['zones.0.provenanceDuMilieu'], ['provenanceDuMilieu']]);
  });
});
