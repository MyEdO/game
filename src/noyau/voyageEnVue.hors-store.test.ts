import { kmDeLaRoute } from './mesureDesRoutes';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { voyageEnVue } from './voyageEnVue';
import type { AirRecapChrome } from './airVoyageFlow';
import type { RecapEvent, RecapLine } from './recapLine';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { TABLES_D_ETAPE, rangeeDeFixture, tablesDEtapeDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { degreDuCiel } from '../engine/ciel';
import { scenario } from '../scenes/test-scenarios/15-commerce-fluvial';
import { entreeDeNarration } from '../engine/journal';
import { fixtureText } from '../i18n/fixtureText';

const CAT = catalogueDuBanc();

describe('la voie d’un trajet en vue', () => {
  it('un passage payé suit le milieu de son véhicule : la barge descend le fleuve, le marcheur de la même carte tient la route', () => {
    const banc = ouvrirLeBanc();
    const carte = scenario.construire(idsDeTest, CAT).worldMap!;
    const voie = (mode: string) => {
      const route = carte.routes.find((r) => r.modes.includes(mode))!;
      banc.setState({ worldMap: carte, travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode, departAt: 0, hoursPerDay: 6, km: kmDeLaRoute(carte, route), kmDone: 12, diseasesAtStart: [], interrupted: false } });
      return voyageEnVue(banc.getState())!.voie;
    };
    expect([voie('barge-fluviale'), voie('pied')]).toEqual(['fluvial', 'terrestre']);
  });
});

describe('la distance d’un trajet en vue', () => {
  it('à terre, en km exacts : la distance du trajet et la part faite, sans arrondi', () => {
    const banc = ouvrirLeBanc();
    const carte = scenario.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({ worldMap: carte, travelPlan: {
      routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: 30, kmDone: 24.5, diseasesAtStart: [], interrupted: false,
    } });
    expect(voyageEnVue(banc.getState())).toMatchObject({ unite: 'km', km: 30, fait: 24.5, mode: { id: 'pied', nom: 'À pied' } });
  });
});

describe('les journées closes d’un trajet en vue (#4574)', () => {
  it('à terre : chaque jour clos en données, ses bornes exactes, sa météo par id et nom sans le jet, ses lignes, ses jets et ses événements avec le dé de leur table', () => {
    const banc = ouvrirLeBanc();
    const carte = scenario.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, 'tables.json': [...(livre['tables.json'] ?? []), ...tablesDEtapeDeFixture({ n: 1, sides: 100 }, (c) => [rangeeDeFixture(`rencontre-${c}`)])] }));
    const evenement: RecapEvent = {
      source: { table: TABLES_D_ETAPE[2], id: 'rencontre-dangereuses' }, jet: { naturel: 40, effectif: 40 }, tone: 'echec',
    };
    const ligne: RecapLine = { entree: entreeDeNarration(fixtureText('Le groupe force l’allure.')), phase: 'route' };
    banc.setState({ worldMap: carte, travelPlan: {
      routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: 30, kmDone: 24.5, diseasesAtStart: [], interrupted: false,
      log: [{ kmFrom: 0, kmTo: 12.5, hours: 6.5, lines: [ligne], weather: { id: 'pluie', roll: 77 }, events: [evenement] }],
    } });
    expect(voyageEnVue(banc.getState())!.journees).toEqual([{
      depuis: 0, jusqua: 12.5, heures: 6.5, meteo: { id: 'pluie', nom: degreDuCiel('temps', 'pluie').label },
      lignes: [ligne], evenements: [{ rangee: { category: 'effectTableRows', id: 'rencontre-dangereuses' }, jet: { naturel: 40, effectif: 40 }, tone: 'echec', de: { n: 1, sides: 100 }, deBord: false }], entrees: [], mer: null, fleuve: null, air: null,
    }]);
  });

  it('en vol : l’instantané du jour, tel que le plan le porte', () => {
    const banc = ouvrirLeBanc();
    const carte = scenario.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    const air: AirRecapChrome = { tranches: [{ debut: 360, minutes: 360, vent: { force: 'fort', direction: 'arriere' }, km: 40 }], altitude: 100 };
    banc.setState({ worldMap: carte, travelPlan: {
      routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 24, km: 90, kmDone: 40, diseasesAtStart: [], interrupted: false,
      log: [{ kmFrom: 0, kmTo: 40, hours: 6, lines: [], air }],
    } });
    expect(voyageEnVue(banc.getState())!.journees).toMatchObject([{ mer: null, fleuve: null, air }]);
  });
});

describe('la cadence d’un trajet en vue', () => {
  const fixer = (cadence: string) => ({ cadence, geste: { verbe: 'fixerLaCadence', args: [cadence] } });
  /** La cadence du trajet à pied de la carte fluviale, ses `orders` posés tels quels, en mode `mode`. */
  function cadence(orders: { cadence: 'commande' | 'jourParJour' } | undefined, mode: 'local' | 'hote' = 'local') {
    const banc = ouvrirLeBanc();
    const carte = scenario.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({
      worldMap: carte, net: { ...banc.getState().net, mode },
      travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: kmDeLaRoute(carte, route), kmDone: 0, diseasesAtStart: [], interrupted: false, ...(orders ? { orders } : {}) },
    });
    const v = voyageEnVue(banc.getState())!;
    return { joue: v.cadence, gestes: v.cadences };
  }

  const gestes = [fixer('jourParJour'), fixer('commande')];
  it('sous ordres : la cadence jouée, et le geste qui fixe chacune, celle du défaut en premier', () => {
    expect(cadence({ cadence: 'commande' })).toEqual({ joue: 'commande', gestes });
  });

  it('jour par jour : la cadence jouée, et le geste qui fixe chacune', () => {
    expect(cadence({ cadence: 'jourParJour' })).toEqual({ joue: 'jourParJour', gestes });
  });

  it('un plan sans ordres se joue jour par jour', () => {
    expect(cadence(undefined).joue).toBe('jourParJour');
  });

  it('hors mode local, la cadence n’a aucun effet : jour par jour, aucun geste', () => {
    expect(cadence({ cadence: 'commande' }, 'hote')).toEqual({ joue: 'jourParJour', gestes: [] });
  });
});
