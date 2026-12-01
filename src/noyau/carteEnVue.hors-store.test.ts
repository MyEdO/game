import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde } from './banc.testkit';
import { carteEnVue, trajetsDepuis } from './carteEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { initialNet } from './etat';
import { placeById, type WorldMap } from './worldMap';
import { scenario as maritime } from '../scenes/test-scenarios/14-voyage-maritime';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { scenario as voyage } from '../scenes/test-scenarios/voyage';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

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
  /** La carte ouverte au lieu de départ d'un trajet interrompu, au siège `mySeat` d'une table au siège MJ 1. */
  function reprise(mySeat: number) {
    const banc = ouvrirLeBanc();
    const carte = fluvial.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({
      worldMap: carte, ...avecLaPosition(banc.getState(), { lieu: route.a.id }), mode: 'exploration', battle: null, worldMapOpen: true,
      net: { ...initialNet(), mode: mySeat === 0 ? 'hote' : 'invite', mySeat, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'Meneuse' }, roomCode: 'ABCDEF' },
      travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: route.km, kmDone: 1, interrupted: true },
    });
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
