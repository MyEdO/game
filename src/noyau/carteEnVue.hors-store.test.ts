import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde } from './banc.testkit';
import { carteEnVue, mondeEnVue, motifDuLieu, trajetsDepuis } from './carteEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { initialNet } from './etat';
import { placeById, type WorldMap } from './worldMap';
import { scenario as maritime } from '../scenes/test-scenarios/14-voyage-maritime';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { scenario as voyage } from '../scenes/test-scenarios/voyage';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { quitterLeLieu } from './lieuFlow';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';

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

describe('le monde de la carte, le groupe à aucun lieu (#5583) : son plan, la tenue de chaque lieu et les compagnies qui s’y tiennent', () => {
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
    const plan = monde()?.plan;
    expect(plan?.lieux.map((l) => [l.id, l.ici, l.trajets])).toEqual([[BOURG, false, []], [COL, false, []], [FERME, false, []]]);
    expect(plan?.routes).toEqual([{ route: 'r-col', de: BOURG, vers: COL, depuisIci: false }]);
  });

  it('exactement les lieux tenus ou occupés : le bourg à sa faction et ses présentes, le col à la bande qui s’y tient', () => {
    expect(monde()?.lieux).toEqual([
      { lieu: BOURG, tenue: { tenant: { genre: 'faction', id: GUILDE, nom: 'La guilde' }, presentes: [{ id: GUILDE, nom: 'La guilde' }, { id: LIGUE, nom: 'La ligue' }] }, compagnies: [] },
      { lieu: COL, tenue: { tenant: { genre: 'compagnie', id: 'bande', nom: null }, presentes: [] }, compagnies: [{ id: 'bande', nom: 'La bande' }] },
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
