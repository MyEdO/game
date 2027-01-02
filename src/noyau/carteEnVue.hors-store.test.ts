import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { boiteDeLaMarque, coupe } from './miseEnPageDuPlan';
import { boitesAuNiveau, carteEnVue, factionQuiTient, lieuDuPlan, mondeEnVue, montreAuNiveau, motifDuLieu, trajetsDepuis } from './carteEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { initialNet, type Jeu } from './etat';
import { type Detenu } from './etatDesCompagnies';
import { kmDeLaRoute } from './mesureDesRoutes';
import { placeById, type MapPlace, type WorldMap } from './worldMap';
import { scenario as maritime } from '../scenes/test-scenarios/14-voyage-maritime';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { scenario as voyage } from '../scenes/test-scenarios/voyage';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { quitterLeLieu } from './lieuFlow';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { fautesDuPlan, nomsSurLesRoutes } from './carteEnVue.testkit';
import { toBrass } from '../engine/money';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { especeDApparence } from '../engine/authoringAppearance';
import { careerLabelFor } from '../data/schemas/catalogue/libelles';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';

const CAT = catalogueDuBanc();

/** Le geste de chaque mode de la route `route` vue depuis le lieu `ici` de la carte `carte`. */
function departs(carte: WorldMap, route: string, ici: string) {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: carte });
  const tr = trajetsDepuis(banc.getState(), carte, placeById(carte, lieuDeTest(ici))!).find((x) => x.route === route)!;
  return tr.modes.map((m) => m.geste);
}

/** La carte du scénario `voyage`, sa grand-route offerte aussi en selle. */
function carteAuxTroisModes(): WorldMap {
  const carte = voyage.construire(idsDeTest, CAT).worldMap!;
  return { ...carte, routes: carte.routes.map((r) => (r.id === 'r-grandroute' ? { ...r, modes: ['pied', 'monture', 'diligence'] } : r)) };
}

describe('le départ d’un trajet (`trajetsDepuis`) : un geste par mode, sans cadence, qui part sous les ordres par défaut', () => {
  const partir = (route: string, mode: string) => ({ verbe: 'partirEnVoyage', args: [route, mode] });

  it('à terre, à pied, en selle et en attelage', () => {
    expect(departs(carteAuxTroisModes(), 'r-grandroute', 'p-village')).toEqual(['pied', 'monture', 'diligence'].map((m) => partir('r-grandroute', m)));
  });

  it('la diligence vend chaque classe de place, un départ chacune, de la moins chère à la plus chère ; à pied et en selle, aucune (LDB 51 l.178)', () => {
    const banc = ouvrirLeBanc(), carte = carteAuxTroisModes();
    banc.setState({ worldMap: carte });
    const modes = trajetsDepuis(banc.getState(), carte, placeById(carte, lieuDeTest('p-village'))!).find((x) => x.route === 'r-grandroute')!.modes;
    const [pied, selle, diligence] = modes.map((m) => m.classes);
    expect([pied, selle, diligence.map((c) => c.geste)]).toEqual([[], [], ['exterieur', 'interieur'].map((classeId) => ({ verbe: 'partirEnVoyage', args: ['r-grandroute', 'diligence', { classeId }] }))]);
    expect(toBrass(diligence[0].prix)).toBeLessThan(toBrass(diligence[1].prix));
  });

  it('en mer', () => {
    expect(departs(maritime.construire(idsDeTest, CAT).worldMap!, 'route-marienburg', 'p-salzenmund')).toEqual([partir('route-marienburg', 'mer')]);
  });

  it('au fleuve', () => {
    const fleuve = fluvial.construire(idsDeTest, CAT).worldMap!;
    const descente = fleuve.routes.find((r) => r.voie?.id === 'fluvial')!;
    expect(departs(fleuve, descente.id, descente.a.id).find((g) => g.args[1] === 'barge-fluviale'), 'la barge').toEqual(partir(descente.id, 'barge-fluviale'));
  });
});

describe('la longueur d’un trajet (`trajetsDepuis`) : une distance exacte et son unité', () => {
  /** Le trajet de la route `route` vu depuis le lieu `ici` de la carte `carte`. */
  function trajet(carte: WorldMap, route: string, ici: string) {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: carte });
    return trajetsDepuis(banc.getState(), carte, placeById(carte, lieuDeTest(ici))!).find((x) => x.route === route)!;
  }

  it('à terre, en km, la longueur de la route', () => {
    const carte = carteAuxTroisModes();
    const route = carte.routes.find((r) => r.id === 'r-grandroute')!;
    expect(trajet(carte, 'r-grandroute', 'p-village').distance).toEqual({ valeur: route.km, unite: 'km' });
  });

  it('en mer, en milles (MDG 59-70/78-81 MDG 78 l.56-77)', () => {
    const carte = maritime.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.id === 'route-marienburg')!;
    expect(trajet(carte, 'route-marienburg', 'p-salzenmund').distance).toEqual({ valeur: route.km, unite: 'milles' });
  });
});

describe('la reprise d’un voyage interrompu, à l’écran : refusée au siège qui ne tient pas le monde (#4813, #5298)', () => {
  /** La carte ouverte en route (`quitterLeLieu`, `ouvrirLaCarte`) sur un trajet interrompu, au siège `mySeat` d'une table
   *  au siège MJ 1. */
  function reprise(mySeat: number) {
    const banc = ouvrirLeBanc();
    const carte = fluvial.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({
      worldMap: carte, ...quitterLeLieu(banc.getState()), mode: 'exploration', battle: null,
      net: { ...initialNet(), mode: mySeat === 0 ? 'hote' : 'invite', mySeat, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'Meneuse' }, roomCode: 'ABCDEF' },
      travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: kmDeLaRoute(carte, route), kmDone: 1, diseasesAtStart: [], interrupted: true },
    });
    banc.getState().ouvrirLaCarte();
    const s = banc.getState();
    return { s, reprendre: carteEnVue(s)?.reprendre, boutons: boutonsDuVerbe(s, 'reprendreLeVoyage') };
  }

  it('chez l’hôte, le siège MJ tenant le monde : le geste offert, refusé en nommant le siège MJ', () => {
    const { reprendre, boutons } = reprise(0);
    expect(reprendre).toEqual({ verbe: 'reprendreLeVoyage', args: [] });
    expect(boutons.map((b) => b.refus)).toEqual(['Meneuse décide pour le groupe.']);
  });

  it('au siège MJ : le geste offert, sans refus', () => {
    expect(reprise(1).boutons.map((b) => b.refus)).toEqual([null]);
  });
});

describe('le monde de la carte, le groupe à aucun lieu (#5583) : son plan, le tenant de chaque lieu, et les établissements de chaque lieu', () => {
  const BOURG = lieuDeTest('bourg');
  const COL = lieuDeTest('col');
  const FERME = lieuDeTest('ferme');
  const carte = (): WorldMap => ({
    id: 'carte', label: 'Carte',
    places: [
      {
        id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' }, tenant: { faction: { id: GUILDE } }, presences: [GUILDE, LIGUE],
        services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } }, { id: etablissementDeTest('taverne'), kind: { id: 'taverne' } }],
      },
      { id: COL, label: 'Col', pos: { x: 100, y: 0 }, scene: { id: 'col' } },
      { id: FERME, label: 'Ferme', pos: { x: 0, y: 100 }, scene: { id: 'ferme' } },
    ],
    routes: [
      { id: 'r-col', a: { id: BOURG }, b: { id: COL }, points: [{ x: 50, y: 20 }], km: 10, modes: ['pied'] },
      { id: 'r-ferme', a: { id: BOURG }, b: { id: FERME }, km: 10, modes: ['pied'] },
    ],
  });

  /** Le monde d'une partie dont le groupe n'a aucune position ni trajet, aucune fenêtre ouverte, la bande au col, le col
   *  tenu par elle. */
  function monde(detenus: Detenu[] = []) {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    const s = banc.getState();
    banc.setState({
      detenus, worldMap: carte(), mode: 'exploration', battle: null, worldMapOpen: false, travelPlan: null,
      compagnies: [...avecLaPosition(s, null).compagnies, { id: 'bande', label: 'La bande', reserve: [], position: { lieu: COL } }],
      tenants: { [cleDuNoeud({ lieu: COL })]: { compagnie: { id: 'bande' } } },
    });
    return mondeEnVue(banc.getState());
  }

  it('le plan de chaque lieu et de chaque route au chemin posé, vu de nulle part ; une route sans point n’a pas de trait (MyEdO/game#5629)', () => {
    const plan = monde();
    expect(plan?.lieux.map((l) => [l.id, l.ici])).toEqual([[BOURG, false], [COL, false], [FERME, false]]);
    const bout = (id: string) => (({ x, y }) => ({ x, y }))(plan!.lieux.find((l) => l.id === id)!);
    expect(plan?.routes, 'une piste tracée de l’un de ses bouts à l’autre par son point (#7300)').toEqual([{ route: 'r-col', de: BOURG, vers: COL, trace: [bout(BOURG), { x: 0.5, y: 0.2 }, bout(COL)], depuisIci: false }]);
  });

  it('le tenant de chaque lieu tel que la tenue le voit (`tenueDuLieu`) : le bourg à sa faction, le col à la bande qui le tient, la ferme à personne ; la bande se lit aux compagnies du plan, à son lieu (#5958, #5989)', () => {
    const plan = monde();
    expect(plan?.lieux.map((l) => [l.id, l.tenant])).toEqual([
      [BOURG, { genre: 'faction', id: GUILDE, nom: 'La guilde' }], [COL, { genre: 'compagnie', id: 'bande', nom: 'La bande' }], [FERME, null],
    ]);
    expect(plan?.compagnies.map((c) => [c.id, c.nom, c.ou])).toContainEqual(['bande', 'La bande', { lieu: COL }]);
  });
  it('la faction qui tient un lieu en jeu (`factionQuiTient`) : son tenant posé en partie, sinon celui d’auteur, celle de la compagnie qui le tient ; aucune sans elle (MyEdO/game#7563)', () => {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    const compagnie = (faction?: typeof GUILDE) => ({ id: 'bande' as never, label: 'La bande', reserve: [], position: { lieu: COL }, ...(faction && { faction }) });
    const tient = (tenants: Jeu['tenants'], faction?: typeof GUILDE) => {
      banc.setState((s) => ({ worldMap: carte(), tenants, compagnies: [...s.compagnies.filter((c) => c.id === s.compagnieDuGroupe), compagnie(faction)] }));
      return [BOURG, COL].map((l) => factionQuiTient(banc.getState(), l));
    };
    expect(tient({})).toEqual([GUILDE, undefined]);
    const parLaBande = { [cleDuNoeud({ lieu: BOURG })]: { faction: { id: LIGUE } }, [cleDuNoeud({ lieu: COL })]: { compagnie: { id: 'bande' as never } } };
    expect(tient(parLaBande)).toEqual([LIGUE, undefined]);
    expect(tient(parLaBande, GUILDE)).toEqual([LIGUE, GUILDE]);
  });
  it('les établissements de chaque lieu (`placeServices`), par leur nom : l’auberge et la taverne du bourg, aucun au col ni à la ferme (#5906)', () => {
    const nom = (id: 'auberge' | 'taverne') => bibliothequeAvecLesFactions()['lieux-services.json']!.find((d) => d.id === id)!.label;
    expect(monde()?.lieux.map((l) => [l.id, l.etablissements])).toEqual([[BOURG, [nom('auberge'), nom('taverne')]], [COL, []], [FERME, []]]);
  });
  it('un établissement nomme les détenus qu’il garde (MyEdO/game#7420)', () => {
    const { id } = carte().places.find((p) => p.id === BOURG)!.services![0];
    const nu = monde()!.lieux.find((l) => l.id === BOURG)!.etablissements[0];
    const detenu = (nom: string): Detenu => ({ heros: combattantDeTest({ id: nom, label: nom, camp: 'groupe' }), compagnie: 'bande', lieu: { lieu: BOURG, etablissement: id }, geole: 'poste', gravite: 'mineur', depuis: 0 });
    expect(monde([detenu('Ulla'), detenu('Rolf')])?.lieux.find((l) => l.id === BOURG)?.etablissements[0]).toBe(`${nu} (en captivité : Ulla, Rolf)`);
  });
});

describe('les compagnies sur le plan du monde (#5858) : chacune à son lieu, ou en marche au point de son trajet', () => {
  const BOURG = lieuDeTest('bourg');
  const COL = lieuDeTest('col');
  /** Une femme de la carrière du Soldat : son nom s'accorde (#7525). */
  const SOLDATE = { career: 'soldat', appearance: { species: especeDApparence('humains'), sex: 'F' } } satisfies Partial<Combatant>;
  const membre = (id: string, label: string, o: Partial<Combatant> = {}) => ({ heros: combattantDeTest({ id, label, camp: 'groupe', ...o }), lieu: null });

  /** Le plan d'une partie où la bande de la guilde se tient au col, la colonne marche du bourg au col depuis la minute 0
   *  pour arriver à la minute 240, la partie à la minute 60, et la compagnie sans membre se tient au bourg. */
  function plan() {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    const s = banc.getState();
    banc.setState({
      worldMap: {
        id: 'carte', label: 'Carte', routes: [{ id: 'r-col', a: { id: BOURG }, b: { id: COL }, km: 10, modes: ['pied'] }],
        places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' } }, { id: COL, label: 'Col', pos: { x: 100, y: 0 }, scene: { id: 'col' } }],
      },
      mode: 'exploration', battle: null, worldMapOpen: false, travelPlan: null, gameTime: 60,
      compagnies: [
        ...avecLaPosition(s, null).compagnies,
        { id: 'bande', label: 'La bande', reserve: [membre('b1', 'Ulla')], position: { lieu: COL }, faction: GUILDE },
        { id: 'colonne', label: 'La colonne', reserve: [membre('c1', 'Rolf'), membre('c2', 'Hanna', SOLDATE), membre('c3', 'Otto', { dead: true })], position: null },
        { id: 'vide', label: 'La vide', reserve: [], position: { lieu: BOURG } },
        { id: 'aneantie', label: 'L’anéantie', reserve: [membre('d1', 'Ansel', { dead: true })], position: { lieu: BOURG } },
      ],
      tourDeCampagne: {
        numero: 1, debut: 0, graine: 0, ordres: {}, rencontres: [],
        trajets: { colonne: { route: 'r-col', mode: 'pied', depuis: { lieu: BOURG }, vers: { lieu: COL }, depart: 0, heures: 4, H: 6, arrivee: 240, aConfronterDepuis: 0, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: 0 } },
      },
    });
    return mondeEnVue(banc.getState())!;
  }

  it('la bande à son lieu, sa faction nommée ; la colonne au quart de sa route ; la compagnie sans membre à son lieu ; pas le groupe, sans position ; la carrière d’un membre à son genre (#7525) ; un mort n’y compte pas, une compagnie que la mort a vidée n’y est plus', () => {
    expect(plan().compagnies).toEqual([
      { id: 'bande', nom: 'La bande', faction: { id: GUILDE, nom: 'La guilde' }, membres: [{ id: 'b1', nom: 'Ulla', carriere: null }], effectif: 1, ou: { lieu: COL } },
      {
        id: 'colonne', nom: 'La colonne', faction: null, membres: [{ id: 'c1', nom: 'Rolf', carriere: null }, { id: 'c2', nom: 'Hanna', carriere: careerLabelFor(SOLDATE, catalogueDuBanc()) }], effectif: 2,
        ou: { marche: { route: 'r-col', de: BOURG, vers: COL, depart: 0, arrivee: 240, part: 0.25 } },
      },
      { id: 'vide', nom: 'La vide', faction: null, membres: [], effectif: 0, ou: { lieu: BOURG } },
    ]);
  });
});

describe('l’emblème d’un lieu et de la faction d’une compagnie sur le plan (#5638)', () => {
  const BOURG = lieuDeTest('bourg');
  const EMBLEME = { id: 'taureau-rouge' } as const;

  it('un lieu à emblème en porte l’id, un lieu sans n’en porte aucun', () => {
    const lieu = (marque: Pick<MapPlace, 'embleme'>) => lieuDuPlan({ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' }, ...marque }, false, undefined);
    expect([lieu({ embleme: EMBLEME }).embleme, 'embleme' in lieu({})]).toEqual([EMBLEME.id, false]);
  });

  it('une compagnie porte l’emblème de sa faction au catalogue de la partie, aucun quand sa faction n’en a pas', () => {
    const banc = ouvrirLeBanc({ catalogue: composer({ ...BIBLIOTHEQUE, 'factions.json': [
      { type: 'factions', id: GUILDE, label: 'La guilde', source: { book: 'livre-de-base', page: 1 }, embleme: EMBLEME },
      { type: 'factions', id: LIGUE, label: 'La ligue', source: { book: 'livre-de-base', page: 1 } },
    ] }, { regles: {} }) });
    const s = banc.getState();
    banc.setState({
      worldMap: { id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' } }] },
      mode: 'exploration', battle: null, worldMapOpen: false, travelPlan: null,
      compagnies: [
        ...avecLaPosition(s, null).compagnies,
        { id: 'bande', label: 'La bande', reserve: [], position: { lieu: BOURG }, faction: GUILDE },
        { id: 'garde', label: 'La garde', reserve: [], position: { lieu: BOURG }, faction: LIGUE },
      ],
    });
    expect(mondeEnVue(banc.getState())!.compagnies.map((c) => c.faction)).toEqual([
      { id: GUILDE, nom: 'La guilde', embleme: EMBLEME.id },
      { id: LIGUE, nom: 'La ligue' },
    ]);
  });
});

describe('le symbole d’un lieu (`motifDuLieu`) : le sien, sinon celui de sa Taille (MSRC 40 l.41-47)', () => {
  it('chaque Taille donne son symbole', () => {
    expect([1, 2, 3, 4].map((taille) => motifDuLieu({}, taille))).toEqual(['lieu/hameau', 'lieu/village', 'lieu/ville', 'lieu/grande-ville']);
  });

  it('le symbole du lieu l’emporte sur celui de sa Taille ; sans l’un ni l’autre, aucun', () => {
    expect([motifDuLieu({ motif: 'lieu/capitale' }, 4), motifDuLieu({ motif: 'eau/marais' }, undefined), motifDuLieu({}, undefined)]).toEqual(['lieu/capitale', 'eau/marais', undefined]);
  });
});

describe('le rang du cartouche d’un nom (`lieuDuPlan`) : celui que donne le symbole du lieu (#5652)', () => {
  /** Le rang du cartouche du lieu de Taille `taille` et de symbole `motif`. */
  const rang = (marque: Pick<MapPlace, 'motif'>, taille?: number) => lieuDuPlan({ id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'lieu' }, ...marque }, false, taille).bandeau;

  it('la capitale a le sien ; une ville et une grande ville, par leur Taille, celui de ville', () => {
    expect([rang({ motif: 'lieu/capitale' }, 4), rang({}, 3), rang({}, 4)]).toEqual(['capitale', 'ville', 'ville']);
  });

  it('aucun pour un hameau, un village, un château de Taille 3 au symbole propre, un lieu sans Taille', () => {
    expect([rang({}, 1), rang({}, 2), rang({ motif: 'lieu/chateau' }, 3), rang({})]).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('le nom de chaque lieu posé sans chevauchement à chaque niveau de zoom, et le plan cadré sur ses lieux (#5642, #5651), sur la carte du Reik marchand et sur une carte serrée', () => {
  /** Le plan du monde, le scénario lancé par la séquence du menu, le groupe à son quai de départ. */
  function plan() {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(fluvial, idsDeTest, banc.getState().catalogue));
    return mondeEnVue(banc.getState())!;
  }
  /** L'id d'un emblème de lieu ; le placement ne lit que sa présence, l'id d'essai ne nomme aucune entrée. */
  type IdDEmbleme = NonNullable<MapPlace['embleme']>['id'];
  const EMBLEME_D_ESSAI = 'embleme-d-essai' as IdDEmbleme;
  /** Le plan du monde de la carte de lieux `places`, de Taille `taille`, de symbole `motif`, tenus par la faction
   *  `tenant` et portant l'emblème `embleme`, reliés par les `routes` (rangs de leurs deux bouts), chacune par son milieu, le groupe nulle part. */
  const planDe = (places: readonly { nom: string; x: number; y: number; taille: number; motif?: 'lieu/capitale'; tenant?: typeof GUILDE; embleme?: IdDEmbleme }[], routes: readonly (readonly [number, number])[] = []) => {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    banc.setState({ worldMap: { id: 'serree', label: 'Serrée', routes: routes.map(([a, b], n) => ({ id: `r${n}`, a: { id: lieuDeTest(`l${a}`) }, b: { id: lieuDeTest(`l${b}`) }, points: [{ x: (places[a].x + places[b].x) / 2, y: (places[a].y + places[b].y) / 2 }], km: 10, modes: ['pied'] })), places: places.map(({ nom, x, y, taille, motif, tenant, embleme }, n) => ({ id: lieuDeTest(`l${n}`), label: nom, pos: { x, y }, scene: { id: `s${n}` }, taille, ...(motif && { motif }), ...(tenant && { tenant: { faction: { id: tenant } } }), ...(embleme && { embleme: { id: embleme } }) })) } });
    return mondeEnVue(banc.getState())!;
  };
  /** Une capitale au centre, huit hameaux serrés autour d'elle, chacun tenu par `tenant` (absent : par personne) et
   *  portant l'emblème `embleme` (absent : aucun). */
  const capitaleCernee = (tenant?: (n: number) => typeof GUILDE, embleme?: IdDEmbleme) => planDe([
    { nom: 'Grande-Cité', x: 50, y: 50, taille: 4, motif: 'lieu/capitale', ...(tenant && { tenant: tenant(8) }), ...(embleme && { embleme }) },
    ...[[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([dx, dy], n) => ({ nom: `Hameau ${n}`, x: 50 + 5 * dx, y: 50 + 7.8 * dy, taille: 1, ...(tenant && { tenant: tenant(n) }), ...(embleme && { embleme }) })),
  ]);

  it('à chaque niveau, aucun nom ni ruban ne coupe un autre nom, un autre ruban ni un symbole, chaque nom en cartouche tient dans son ruban, tout reste dans le cadre et dans l’emprise ; au niveau le plus fort, chaque lieu est nommé', () => {
    const p = plan();
    expect(p.lieux.length, 'la carte entière du Reik').toBeGreaterThan(20);
    expect(p.niveaux).toEqual([1, 2, 4]);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('à aucun niveau un nom ne coupe le trait d’une route : les routes arrêtent les noms (#5708)', () => {
    const p = plan();
    expect(p.routes.length, 'les routes du Reik').toBeGreaterThan(10);
    expect(p.niveaux.flatMap((_, n) => nomsSurLesRoutes(p, n))).toEqual([]);
  });

  it('un lieu d’où partent des routes dans toutes les directions ne pose son nom sur aucune d’elles sous le niveau le plus fort, et se nomme au plus fort (#5708)', () => {
    const rayons = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    const p = planDe([
      { nom: 'Carrefour', x: 50, y: 50, taille: 2 },
      ...rayons.map(([dx, dy], n) => ({ nom: `Bout ${n}`, x: 50 + 30 * dx, y: 50 + 30 * dy, taille: 1 })),
    ], rayons.map((_, n) => [0, n + 1] as const));
    expect(p.routes.length).toBe(rayons.length);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('un lieu de rang fort cerné de lieux serrés qui ne sont pas encore nommés est nommé dès le premier niveau : leurs symboles ne l’arrêtent pas (#5728)', () => {
    const p = capitaleCernee();
    expect(p.lieux[0].apparition).toBe(0);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('sur une carte serrée dont chaque lieu est tenu et porte un emblème, aucun nom ne coupe les armes d’un lieu à aucun niveau, et chaque lieu reste nommé au plus fort (#5989, #5638)', () => {
    const p = capitaleCernee((n) => (n % 2 ? LIGUE : GUILDE), EMBLEME_D_ESSAI);
    expect(p.lieux.map((l) => l.tenant?.nom), 'chaque lieu tenu par une faction nommée').toEqual(['La guilde', ...Array.from({ length: 8 }, (_, n) => (n % 2 ? 'La ligue' : 'La guilde'))]);
    expect(p.lieux.every((l) => l.embleme === EMBLEME_D_ESSAI), 'chaque lieu porte son emblème').toBe(true);
    const cote = p.symbole * p.cadre.w;
    expect(boiteDeLaMarque(cote, { embleme: true, tenant: true }).l, 'les armes débordent du symbole').toBeGreaterThan(cote);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('un lieu dont le symbole couperait un nom déjà posé à un niveau n’y est pas nommé : il y reste son symbole réduit (#5728)', () => {
    const p = capitaleCernee();
    const { symboles, textes } = boitesAuNiveau(p, 0, 1);
    const nomDeLaCapitale = textes.find((t) => t.id === p.lieux[0].id)!.boites;
    const sousLeNom = p.lieux.filter((_, j) => j > 0 && nomDeLaCapitale.some((b) => coupe(b, symboles[j])));
    expect(sousLeNom.length, 'le nom de la capitale couvre le symbole d’un hameau').toBeGreaterThan(0);
    expect(sousLeNom.map((l) => montreAuNiveau(l, 0))).toEqual(sousLeNom.map(() => false));
  });

  it('le lieu du groupe, les bouts des routes ouvertes depuis lui et la capitale sont nommés dès le premier niveau, au bord du cadre compris (#5644)', () => {
    const p = plan();
    const ici = p.lieux.find((l) => l.ici)!;
    const bouts = p.routes.filter((r) => r.depuisIci).map((r) => (r.de === ici.id ? r.vers : r.de));
    const capitale = p.lieux.find((l) => l.bandeau === 'capitale')!;
    expect(bouts.length).toBeGreaterThan(0);
    const tete = p.lieux.filter((l) => [ici.id, ...bouts, capitale.id].includes(l.id));
    expect(tete.map((l) => [l.id, l.apparition])).toEqual(tete.map((l) => [l.id, 0]));
  });

  it('un nom posé à un niveau tient à chaque niveau plus fort : il n’y coupe aucun nom apparu à ce niveau, sur une carte serrée', () => {
    const p = planDe([
      { nom: 'Fiel', x: 47, y: 54, taille: 4 }, { nom: 'Fiel', x: 47, y: 46, taille: 1 }, { nom: 'Dunes', x: 45, y: 51, taille: 3 },
      { nom: 'Bourg', x: 53, y: 47, taille: 3 }, { nom: 'Castelmont', x: 47, y: 50, taille: 4 },
    ]);
    expect(p.lieux.some((l) => !montreAuNiveau(l, 0)), 'la carte serrée ne nomme pas chaque lieu au premier niveau').toBe(true);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('l’emprise garde les proportions du cadre', () => {
    const p = plan();
    expect((p.emprise.largeur * p.cadre.w) / (p.emprise.hauteur * p.cadre.h)).toBeCloseTo(p.cadre.w / p.cadre.h);
  });
});
