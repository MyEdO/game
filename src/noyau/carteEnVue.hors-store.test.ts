import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde } from './banc.testkit';
import { carteEnVue, lieuDuPlan, mondeEnVue, motifDuLieu, trajetsDepuis } from './carteEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { initialNet } from './etat';
import { placeById, type MapPlace, type WorldMap } from './worldMap';
import { scenario as maritime } from '../scenes/test-scenarios/14-voyage-maritime';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { scenario as voyage } from '../scenes/test-scenarios/voyage';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { quitterLeLieu } from './lieuFlow';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { fautesDuPlan } from './carteEnVue.testkit';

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

  it('en mer', () => {
    expect(departs(maritime.construire(idsDeTest, CAT).worldMap!, 'route-marienburg', 'p-salzenmund')).toEqual([partir('route-marienburg', 'mer')]);
  });

  it('au fleuve', () => {
    const fleuve = fluvial.construire(idsDeTest, CAT).worldMap!;
    const descente = fleuve.routes.find((r) => r.river)!;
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

  it('en mer, en milles (MDG 13/15 l.57-78)', () => {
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
      travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: route.km, kmDone: 1, interrupted: true },
    });
    banc.getState().ouvrirLaCarte();
    const s = banc.getState();
    return { s, reprendre: carteEnVue(s)?.reprendre, boutons: boutonsDuVerbe(s, 'reprendreLeVoyage') };
  }

  it('chez l’hôte, le siège MJ tenant le monde : le geste offert, refusé en nommant le siège MJ', () => {
    const { s, reprendre, boutons } = reprise(0);
    expect(reprendre).toEqual({ verbe: 'reprendreLeVoyage', args: [] });
    expect(boutons.map((b) => b.refus)).toEqual([refusAuSiegeDuMonde(s)]);
  });

  it('au siège MJ : le geste offert, sans refus', () => {
    expect(reprise(1).boutons.map((b) => b.refus)).toEqual([null]);
  });
});

describe('le monde de la carte, le groupe à aucun lieu (#5583) : son plan, et sous chaque nom son tenant nommé et les compagnies qui s’y tiennent', () => {
  const BOURG = lieuDeTest('bourg');
  const COL = lieuDeTest('col');
  const FERME = lieuDeTest('ferme');
  const carte = (): WorldMap => ({
    id: 'carte', label: 'Carte',
    places: [
      { id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' }, tenant: { faction: { id: GUILDE } }, presences: [GUILDE, LIGUE] },
      { id: COL, label: 'Col', pos: { x: 100, y: 0 }, scene: { id: 'col' } },
      { id: FERME, label: 'Ferme', pos: { x: 0, y: 100 }, scene: { id: 'ferme' } },
    ],
    routes: [{ id: 'r-col', a: { id: BOURG }, b: { id: COL }, km: 10, modes: ['pied'] }],
  });

  /** Le monde d'une partie dont le groupe n'a aucune position ni trajet, aucune fenêtre ouverte, la bande au col, le col
   *  tenu par elle. */
  function monde() {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    const s = banc.getState();
    banc.setState({
      worldMap: carte(), mode: 'exploration', battle: null, worldMapOpen: false, travelPlan: null,
      compagnies: [...avecLaPosition(s, null).compagnies, { id: 'bande', label: 'La bande', reserve: [], position: { lieu: COL } }],
      tenants: { [cleDuNoeud({ lieu: COL })]: { compagnie: { id: 'bande' } } },
    });
    return mondeEnVue(banc.getState());
  }

  it('le plan de chaque lieu et de chaque route, vu de nulle part', () => {
    const plan = monde();
    expect(plan?.lieux.map((l) => [l.id, l.ici])).toEqual([[BOURG, false], [COL, false], [FERME, false]]);
    expect(plan?.routes).toEqual([{ route: 'r-col', de: BOURG, vers: COL, depuisIci: false }]);
  });

  it('sous chaque nom : le bourg à sa faction nommée, le col à la bande qui s’y tient, la ferme à rien', () => {
    expect(monde()?.lieux.map((l) => [l.id, l.lignes])).toEqual([
      [BOURG, [{ genre: 'tenant', nom: 'La guilde' }]],
      [COL, [{ genre: 'compagnie', nom: 'La bande' }]],
      [FERME, []],
    ]);
  });
});

describe('le symbole d’un lieu (`motifDuLieu`) : le sien, sinon celui de sa Taille (MSRC 13 l.44-50)', () => {
  it('chaque Taille, d’un lieu ou de son port, donne son symbole', () => {
    expect([1, 2, 3, 4].map((taille) => motifDuLieu({ taille }))).toEqual(['lieu/hameau', 'lieu/village', 'lieu/ville', 'lieu/grande-ville']);
    expect(motifDuLieu({ port: { taille: 2, richesse: 1, production: [] } })).toBe('lieu/village');
  });

  it('le symbole du lieu l’emporte sur celui de sa Taille ; sans l’un ni l’autre, aucun', () => {
    expect([motifDuLieu({ motif: 'lieu/capitale', taille: 4 }), motifDuLieu({ motif: 'eau/marais' }), motifDuLieu({})]).toEqual(['lieu/capitale', 'eau/marais', undefined]);
  });
});

describe('le rang du cartouche d’un nom (`lieuDuPlan`) : celui que donne le symbole du lieu (#5652)', () => {
  /** Le rang du cartouche du lieu de Taille `taille` et de symbole `motif`. */
  const rang = (marque: Pick<MapPlace, 'taille' | 'motif'>) => lieuDuPlan({ id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'lieu' }, ...marque }, false).bandeau;

  it('la capitale a le sien ; une ville et une grande ville, par leur Taille, celui de ville', () => {
    expect([rang({ motif: 'lieu/capitale', taille: 4 }), rang({ taille: 3 }), rang({ taille: 4 })]).toEqual(['capitale', 'ville', 'ville']);
  });

  it('aucun pour un hameau, un village, un château de Taille 3 au symbole propre, un lieu sans Taille', () => {
    expect([rang({ taille: 1 }), rang({ taille: 2 }), rang({ motif: 'lieu/chateau', taille: 3 }), rang({})]).toEqual([undefined, undefined, undefined, undefined]);
  });
});

describe('le nom de chaque lieu posé sans chevauchement à chaque niveau de zoom, et le plan cadré sur ses lieux (#5642, #5651), sur la carte du Reik marchand et sur une carte serrée', () => {
  /** Le plan du monde, le scénario lancé par la séquence du menu, le groupe à son quai de départ. */
  function plan() {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(fluvial, idsDeTest, banc.getState().catalogue));
    return mondeEnVue(banc.getState())!;
  }
  /** Les ids des lieux nommés au niveau d'indice `n` du plan `p`. */
  const nommesAuNiveau = (p: ReturnType<typeof plan>, n: number) => p.lieux.filter((l) => l.apparition !== null && l.apparition <= n).map((l) => l.id);

  it('à chaque niveau, aucun nom ni ruban ne coupe un autre nom, un autre ruban ni un symbole, chaque nom en cartouche tient dans son ruban, tout reste dans le cadre et dans l’emprise ; au niveau le plus fort, chaque lieu est nommé', () => {
    const p = plan();
    expect(p.lieux.length, 'la carte entière du Reik').toBeGreaterThan(20);
    expect(p.niveaux).toEqual([1, 2, 4]);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('chaque niveau nomme au moins les lieux du précédent ; le premier, ceux que leurs rubans laissent au corps de la carte du monde (#5652, #5644) : Auerswald, Bogenhafen, Dunkelburg et Rottefach au deuxième', () => {
    const p = plan();
    expect(p.niveaux.map((_, n) => nommesAuNiveau(p, n).length)).toEqual([23, 27, 27]);
    expect(nommesAuNiveau(p, 0).sort()).toEqual([
      'p-altdorf', 'p-ardlich', 'p-autler', 'p-brandenburg', 'p-buchedorf', 'p-diesdorf', 'p-eilhart', 'p-finsterbad', 'p-grunburg', 'p-hahnbrandt',
      'p-herzhald', 'p-hornlach', 'p-hugeldal', 'p-jungbach', 'p-kemperbad', 'p-koch', 'p-messingen', 'p-silberwurt', 'p-stockhausen', 'p-ubersreik', 'p-walfen',
      'p-weissbruck', 'p-worlitz',
    ]);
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
    const lieu = (n: number, label: string, x: number, y: number, taille: number) => ({ id: lieuDeTest(`l${n}`), label, pos: { x, y }, scene: { id: `s${n}` }, taille });
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: { id: 'serree', label: 'Serrée', routes: [], places: [
      lieu(0, 'Fiel', 47, 54, 4), lieu(1, 'Fiel', 47, 46, 1), lieu(2, 'Dunes', 45, 51, 3), lieu(3, 'Bourg', 53, 47, 3), lieu(4, 'Castelmont', 47, 50, 4),
    ] } });
    const p = mondeEnVue(banc.getState())!;
    expect(p.lieux.map((l) => l.apparition), 'Castelmont, de Taille 4, nommé au deuxième niveau seulement ; les autres dès le premier').toEqual([0, 0, 0, 0, 1]);
    expect(fautesDuPlan(p)).toEqual([]);
  });

  it('l’emprise garde les proportions du cadre', () => {
    const p = plan();
    expect((p.emprise.largeur * p.cadre.w) / (p.emprise.hauteur * p.cadre.h)).toBeCloseTo(p.cadre.w / p.cadre.h);
  });
});
