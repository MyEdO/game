import { decorDuPlan } from '../noyau/decorDeCarte';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import {
  DESSINS_DES_MOTIFS,
  LARGEUR_DU_SYMBOLE,
  editer,
  emptyNarratif,
  mondeEnVue,
  ouvrirLEdition,
  planDuCadre,
  type GesteDEdition,
  type LieuDuPlan,
  type PlanDeLaCarte,
  type WorldMap,
} from '../noyau/index';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { carteEcrite, emptyWorldMap } from '../noyau/worldMap';
import { planDeLEdition } from './editeur/carte';
import { reperesDuPlan, zonesDeLEditeur } from './editeur/vues';
import { planDeLaCarte } from './ecran/carte';
import type { Bouton, Plan } from './elements';
import { emptyScene } from '../noyau/monde/sceneNeuve';

/** Une carte dont chaque lieu tient son symbole d'une source : sa Taille (un village, une ville), le sien (une capitale,
 *  un motif à variantes), aucune ; son décor : une pose, une forêt semée, un lac, une rivière. */
const CARTE: WorldMap = {
  id: 'carte', label: 'Carte',
  places: [
    { id: lieuDeTest('village'), label: 'Village', pos: { x: 20, y: 40 }, scene: { id: 'village' }, taille: 2 },
    { id: lieuDeTest('ville'), label: 'Ville', pos: { x: 40, y: 50 }, scene: { id: 'ville' }, taille: 3 },
    { id: lieuDeTest('capitale'), label: 'Capitale', pos: { x: 62.5, y: 20.7 }, scene: { id: 'capitale' }, motif: 'lieu/capitale', taille: 4 },
    { id: lieuDeTest('futaie'), label: 'Futaie', pos: { x: 55, y: 30 }, scene: { id: 'futaie' }, motif: 'vegetation/feuillu' },
    { id: lieuDeTest('gue'), label: 'Gué', pos: { x: 90, y: 64 }, scene: { id: 'gue' } },
  ],
  routes: [],
  decor: {
    poses: [{ id: 'chene', motif: 'vegetation/feuillu', pos: { x: 10, y: 10 } }],
    zones: [
      { id: 'foret', motif: 'vegetation/sapin', contour: [{ x: 30, y: 60 }, { x: 50, y: 60 }, { x: 40, y: 80 }], graine: 7 },
      { id: 'lac', motif: 'eau/lac', contour: [{ x: 70, y: 70 }, { x: 80, y: 70 }, { x: 75, y: 80 }], graine: 8 },
    ],
    traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 5, y: 90 }, { x: 30, y: 85 }, { x: 60, y: 95 }] }],
  },
};

/** La position, le symbole et le rang du cartouche de chaque lieu d'un plan. */
const entrees = (lieux: readonly Pick<LieuDuPlan, 'id' | 'x' | 'y' | 'symbole' | 'bandeau'>[]) =>
  lieux.map(({ id, x, y, symbole, bandeau }) => ({ id, x, y, symbole, bandeau }));

describe('le lieu du plan (`lieuDuPlan`) : la partie et l’éditeur le composent une fois', () => {
  function plans() {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE });
    const jeu = mondeEnVue(banc.getState())!;
    const { catalogue } = banc.getState();
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('village')], narratif: emptyNarratif(), worldMap: CARTE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    return { jeu, edition: planDeLEdition(session), catalogue };
  }

  it('chaque lieu à sa position exacte, son symbole et le rang de son cartouche, le même en partie et à l’éditeur', () => {
    const { jeu, edition } = plans();
    expect(entrees(edition.lieux)).toEqual(entrees(jeu.lieux));
    expect([jeu.symbole, edition.symbole]).toEqual([LARGEUR_DU_SYMBOLE, LARGEUR_DU_SYMBOLE]);
    const [village, ville, capitale, futaie, gue] = entrees(jeu.lieux);
    expect([village, ville, capitale, gue]).toEqual([
      { id: 'village', x: 0.2, y: 0.4, symbole: 'lieu/village/1', bandeau: undefined },
      { id: 'ville', x: 0.4, y: 0.5, symbole: expect.stringMatching(/^lieu\/ville\//), bandeau: 'ville' },
      { id: 'capitale', x: 0.625, y: 0.207, symbole: 'lieu/capitale/1', bandeau: 'capitale' },
      { id: 'gue', x: 0.9, y: 0.64, symbole: undefined, bandeau: undefined },
    ]);
    expect(futaie.symbole && futaie.symbole in DESSINS_DES_MOTIFS && futaie.symbole.startsWith('vegetation/feuillu/'), futaie.symbole).toBe(true);
  });

  it('le décor de la carte, composé une fois (`decorDuPlan`), le même en partie et à l’éditeur (#5630)', () => {
    const { jeu, edition, catalogue } = plans();
    expect(jeu.decor.poses.length).toBeGreaterThan(1);
    expect([jeu.decor, edition.decor]).toEqual([decorDuPlan(CARTE, catalogue, () => undefined), decorDuPlan(CARTE, catalogue, () => undefined)]);
  });
});

/** Une carte à une ville à plan, Altdorf, et un bourg hors d'elle : le palais et les docks d'Altdorf reliés par une rue,
 *  une colline à son décor ; une route du bourg aux docks, chacune par un point de son cadre. */
const CARTE_A_VILLE = carteEcrite({
  id: 'carte', label: 'Carte',
  regions: [
    { id: 'reikland', label: 'Reikland' },
    { id: 'altdorf', label: 'Altdorf', parent: { id: 'reikland' }, plan: { pos: { x: 30, y: 40 }, decor: { poses: [{ id: 'colline', motif: 'relief/colline', pos: { x: 60, y: 30 } }], zones: [], traces: [] } } },
  ],
  places: [
    { id: 'bourg', label: 'Le Bourg', pos: { x: 10, y: 10 }, scene: { id: 'bourg' }, region: { id: 'reikland' } },
    { id: 'palais', label: 'Le Palais', pos: { x: 20, y: 20 }, scene: { id: 'palais' }, region: { id: 'altdorf' } },
    { id: 'docks', label: 'Les Docks', pos: { x: 80, y: 80 }, scene: { id: 'docks' }, region: { id: 'altdorf' } },
  ],
  routes: [
    { id: 'rue', a: { id: 'palais' }, b: { id: 'docks' }, points: [{ x: 50, y: 45 }], km: 1, modes: ['pied'] },
    { id: 'bourg-docks', a: { id: 'bourg' }, b: { id: 'docks' }, points: [{ x: 18, y: 28 }], km: 20, modes: ['pied'] },
  ],
  decor: { poses: [{ id: 'chene', motif: 'vegetation/feuillu', pos: { x: 50, y: 50 } }], zones: [], traces: [] },
});

/** Les lieux, les routes et le décor d'un plan. */
const projection = (plan: Omit<PlanDeLaCarte, 'routes'> & { routes: readonly Pick<PlanDeLaCarte['routes'][number], 'route' | 'de' | 'vers'>[] }) => ({ lieux: entrees(plan.lieux), routes: plan.routes.map((r) => [r.route, r.de, r.vers]), decor: plan.decor });

describe('un cadre de la carte (`planDuCadre`) : la partie et l’éditeur le projettent une fois (MyEdO/game#4277)', () => {
  function plans() {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: CARTE_A_VILLE });
    const monde = mondeEnVue(banc.getState())!;
    banc.getState().changerDeCadre(regionDeTest('altdorf'));
    const ville = mondeEnVue(banc.getState())!;
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: CARTE_A_VILLE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    return { monde, ville, edition: planDeLEdition(session), villeALEdition: planDeLEdition(editer(session, { geste: 'cadreMontre', cadre: regionDeTest('altdorf') })) };
  }

  it('au cadre du monde, la ville en un symbole d’où part sa route, sa rue retirée : les mêmes lieux, routes et décor', () => {
    const { monde, edition } = plans();
    expect(projection(edition)).toEqual(projection(monde));
    expect(projection(monde).routes).toEqual([['bourg-docks', 'bourg', 'altdorf']]);
    expect(projection(monde).lieux.map((l) => l.id)).toEqual(['bourg', 'altdorf']);
  });

  it('au cadre de la ville, que la session de l’éditeur montre (`cadreMontre`), ses lieux, sa rue, le bout dehors posé au bord et son décor : les mêmes ; la route qui en sort, sans point à ce cadre, n’a de trait qu’à l’éditeur (MyEdO/game#5629)', () => {
    const { ville, villeALEdition } = plans();
    const [enPartie, aLEdition] = [projection(ville), projection(villeALEdition)];
    expect({ ...aLEdition, routes: enPartie.routes }).toEqual(enPartie);
    expect([enPartie.routes, aLEdition.routes]).toEqual([[['rue', 'palais', 'docks']], [['rue', 'palais', 'docks'], ['bourg-docks', 'bourg', 'docks']]]);
    expect(projection(ville).lieux.map(({ id, y }) => [id, y])).toEqual([['palais', 0.2], ['docks', 0.8], ['bourg', 0]]);
    expect(ville.decor.poses.length).toBeGreaterThan(0);
  });
});

describe('la route en vol sur la carte (#7421)', () => {
  it('la partie, l’élément de l’hôte et l’éditeur la disent aérienne, en ligne droite et en km ; la route sans voie ne dit rien, et sans point n’a de trait qu’à l’éditeur (MyEdO/game#5629)', () => {
    const [bourg, palais, docks] = ['bourg', 'palais', 'docks'].map((id) => ({ id }));
    const carte = carteEcrite({ ...CARTE_A_VILLE, regions: [], places: CARTE_A_VILLE.places.map(({ region: _r, ...p }) => p), routes: [
      { id: 'vol', a: bourg, b: docks, km: 80, modes: ['dirigeable-moyen'], voie: { id: 'aerien' } }, { id: 'piste', a: bourg, b: palais, km: 20, modes: ['pied'] },
    ] } as Parameters<typeof carteEcrite>[0]);
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: carte });
    const monde = mondeEnVue(banc.getState())!;
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: carte } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    const vues = [monde.routes, planDeLEdition(session).routes, planDeLaCarte('carte', monde).traits];
    expect(vues.map((routes) => routes.map((r) => [r.voie, r.trace.length]))).toEqual([[['air', 2]], [['air', 2], [undefined, 2]], [['air', 2]]]);
    expect(reperesDuPlan(session).routes).toMatchObject([{ id: 'vol', km: 80, mer: false }, { id: 'piste', mer: false }]);
  });
});

describe('le symbole d’une région à plan dit ce qu’elle est : le motif de son plan, sinon celui d’une ville (MyEdO/game#7024)', () => {
  it('au cadre du monde, la ville sans motif a le symbole et le cartouche d’une ville, la côte à motif de contrée le sien sans cartouche, en partie et à l’éditeur', () => {
    const carte = carteEcrite({
      id: 'carte', label: 'Carte', routes: [],
      places: [{ id: 'palais', label: 'Le Palais', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: 'altdorf' } }, { id: 'colonie', label: 'La Colonie', pos: { x: 50, y: 50 }, scene: { id: 'bourg' }, region: { id: 'cote' } }],
      regions: [{ id: 'altdorf', label: 'Altdorf', plan: { pos: { x: 30, y: 40 } } }, { id: 'cote', label: 'La Côte', plan: { pos: { x: 70, y: 20 }, motif: 'lieu/contree' } }],
    });
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: carte });
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: carte } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    const [jeu, edition] = [entrees(mondeEnVue(banc.getState())!.lieux), entrees(planDeLEdition(session).lieux)];
    expect(edition).toEqual(jeu);
    expect(jeu).toEqual([
      { id: 'altdorf', x: 0.3, y: 0.4, symbole: expect.stringMatching(/^lieu\/ville\/\d+$/), bandeau: 'ville' },
      { id: 'cote', x: 0.7, y: 0.2, symbole: expect.stringMatching(/^lieu\/contree\/\d+$/), bandeau: undefined },
    ]);
    expect(jeu.every((l) => l.symbole! in DESSINS_DES_MOTIFS), 'chaque symbole a son dessin').toBe(true);
  });
});

describe('le surlignage de l’élément du décor sélectionné, quel que soit le décor qui le porte (MyEdO/game#4277)', () => {
  it('la colline du décor d’Altdorf sélectionnée se surligne, comme le chêne du décor du monde', () => {
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: CARTE_A_VILLE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    const surligne = (id: string) => (zonesDeLEditeur(editer(session, { geste: 'selectionner', porteur: { sorte: 'pose', id } }))['editeur.carte'][0] as Plan).surligne;
    const [colline, chene] = [surligne('colline'), surligne('chene')];
    expect(colline).toMatch(/^<path d="M[^"]+" fill="none" stroke="var\(--or-eclat\)"/);
    expect(chene).toMatch(/^<path d="M[^"]+" fill="none" stroke="var\(--or-eclat\)"/);
    expect(colline).not.toBe(chene);
  });
});

describe('le surlignage du lieu sélectionné sur chaque nœud qui le désigne (MyEdO/game#7300)', () => {
  it('au plan d’Altdorf, un clic sur la sortie de mer du bourg allume ses deux sorties, la piste et la mer', () => {
    const altdorf = regionDeTest('altdorf');
    const carte: WorldMap = {
      ...emptyWorldMap('monde'),
      regions: [{ id: altdorf, label: 'Altdorf', plan: { pos: { x: 50, y: 50 } } }],
      places: [
        { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 10, y: 10 }, scene: { id: 'atelier' } },
        { id: lieuDeTest('docks'), label: 'Docks', pos: { x: 80, y: 80 }, scene: { id: 'atelier' }, region: { id: altdorf } },
      ],
      routes: [
        { id: 'chemin', a: { id: lieuDeTest('bourg') }, b: { id: lieuDeTest('docks') }, km: 20, modes: ['pied'] },
        { id: 'mer', a: { id: lieuDeTest('docks') }, b: { id: lieuDeTest('bourg') }, km: 30, modes: ['navire'], voie: { id: 'maritime' } },
      ],
    };
    const enVille = ([{ geste: 'document', document: 'carte' }, { geste: 'cadreMontre', cadre: altdorf }, { geste: 'outil', outil: { mode: 'selection' } }] as GesteDEdition[])
      .reduce(editer, ouvrirLEdition({ scenes: [emptyScene('atelier', 8, 8)], narratif: emptyNarratif(), worldMap: carte } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }));
    const { pos } = planDuCadre(carte, altdorf, carte, () => undefined, enVille.catalogue).noeuds.find((n) => n.id === 'bourg/mer')!;
    const point = { case: { x: Math.floor(pos.x), y: Math.floor(pos.y) }, f: pos };
    const clic = ([{ geste: 'appui', point }, { geste: 'relache', point }] as GesteDEdition[]).reduce(editer, enVille);
    const plan = zonesDeLEditeur(clic)['editeur.carte'][0] as Plan;
    expect(clic.sel).toEqual({ type: 'place', id: 'bourg' });
    expect(plan.points.filter((p) => p.id.startsWith('bourg')).map((p) => [p.id, p.ton])).toEqual([['bourg', 'alerte'], ['bourg/mer', 'alerte']]);
  });
});

describe('la bascule de cadre à l’inspecteur d’une ville (MyEdO/game#4277)', () => {
  it('« Ouvrir le plan » montre la ville ; son plan montré, « Revenir à » son cadre parent, pressé, montre le monde', () => {
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: CARTE_A_VILLE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    const bascule = (s: typeof session) => zonesDeLEditeur(s)['editeur.inspecteur'].find((e) => e.id === 'region/plan') as Bouton | undefined;
    const choisie = editer(session, { geste: 'selectionner', porteur: { sorte: 'region', id: 'altdorf' } });
    expect([bascule(choisie)?.libelle, bascule(choisie)?.presse, bascule(choisie)?.jeu]).toEqual(['Ouvrir le plan', false, { edition: { geste: 'cadreMontre', cadre: 'altdorf' } }]);
    const ouverte = editer(choisie, { geste: 'cadreMontre', cadre: regionDeTest('altdorf') });
    expect([ouverte.cadreMontre, bascule(ouverte)?.libelle, bascule(ouverte)?.presse, bascule(ouverte)?.jeu]).toEqual(['altdorf', 'Revenir à Carte', true, { edition: { geste: 'cadreMontre', cadre: null } }]);
    expect(bascule(editer(session, { geste: 'selectionner', porteur: { sorte: 'region', id: 'reikland' } })), 'une région sans plan n’en offre pas').toBeUndefined();
  });
});

describe('donner et retirer le plan d’une région à son inspecteur (MyEdO/game#4277)', () => {
  it('une région sans plan offre « Donner un plan », qui le lui donne ; une ville, « Retirer le plan », qui dit jeter son décor, et le retire', () => {
    const session = editer(ouvrirLEdition({ scenes: [emptyScene('bourg')], narratif: emptyNarratif(), worldMap: CARTE_A_VILLE } as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }), { geste: 'document', document: 'carte' });
    const bouton = (s: typeof session, id: string) => zonesDeLEditeur(s)['editeur.inspecteur'].find((e) => e.id === id) as Bouton | undefined;
    const presser = (s: typeof session, id: string) => editer(s, (bouton(s, id)!.jeu as { edition: Parameters<typeof editer>[1] }).edition);
    const region = (s: typeof session, id: string) => s.historique.present.projet.worldMap!.regions!.find((r) => r.id === id)!;
    const reikland = editer(session, { geste: 'selectionner', porteur: { sorte: 'region', id: 'reikland' } });
    const altdorf = editer(session, { geste: 'selectionner', porteur: { sorte: 'region', id: 'altdorf' } });
    expect([bouton(reikland, 'region/plan/donner')?.libelle, bouton(reikland, 'region/plan/retirer'), bouton(altdorf, 'region/plan/retirer')?.libelle, bouton(altdorf, 'region/plan/donner')])
      .toEqual(['Donner un plan', undefined, 'Retirer le plan (son décor est jeté)', undefined]);
    expect(region(presser(reikland, 'region/plan/donner'), 'reikland').plan).toBeDefined();
    expect(region(presser(altdorf, 'region/plan/retirer'), 'altdorf').plan).toBeUndefined();
  });
});
