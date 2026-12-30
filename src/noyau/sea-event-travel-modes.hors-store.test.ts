import { describe, expect, it } from 'vitest';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { toBrass } from '../engine/money';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { draineCascade } from './cascade.testkit';
import type { WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const navire = (daysToEvent?: number) => ({
  uid: 'cogue-des-pj',
  vehicleId: 'cogue',
  jauges: moralDeTest(),
  crew: [{ role: 'mousse', count: 15 }],
  ...(daysToEvent === undefined ? {} : { daysToEvent }),
});

const depart = { id: lieuDeTest('A'), label: 'Départ', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } };
const arrivee = { id: lieuDeTest('B'), label: 'Arrivée', pos: { x: 10, y: 0 }, scene: { id: 'quai-b' } };

function monterLeTrajet(route: WorldMap['routes'][number], daysToEvent?: number) {
  const worldMap: WorldMap = {
    id: 'trajets',
    label: 'Trajets',
    places: [depart, { ...arrivee, port: { taille: 3, richesse: 3, production: [] } }],
    routes: [route],
  };
  const banc = ouvrirLeBanc({
    graine: 7,
    etat: {
      worldMap,
      ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }),
      scene: emptyScene('quai-a', 2, 2),
      gameTime: 8 * 60,
      lastUpkeepDay: 0,
      vessel: navire(daysToEvent),
    },
  });
  banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest).slice(0, 3));
  return banc;
}

describe('le délai de l’événement de bord hors des jours de mer détaillés (#4141)', () => {
  it('5e, en rapide sans vivres en cale, le jour suivant lit la maladie contractée en route', () => {
    const banc = monterLeTrajet({ id: 'mer', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' });
    banc.recomposer(catalogueDuJeu5e());
    const get = banc.getState;
    const h = get().party[0];
    h.infectionsDePlaie = 1;
    banc.setState({ vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: 1000 } }, waterLitres: 1000 } });
    const debut = get().gameTime;
    get().partirEnVoyage('mer', 'mer', { fast: true });
    const jours = get().travelPlan!.sea!.fast!.days;
    const jets = draineCascade(get, 100, (e) => e.kind === 'infection-plaie' ? 100 : 1);
    expect(jets.filter((k) => k === 'equipage-voyage-rapide')).toHaveLength(1);
    expect(jets.filter((k) => k === 'infection-plaie')).toHaveLength(1);
    expect(get().party[0].diseases).toMatchObject([{ id: 'blessure-purulente', activeDaysElapsed: jours - 1 }]);
    expect(get().gameTime - debut).toBe(jours * MINUTES_PER_DAY);
    expect(get().pendingShoreLeave).toBeTruthy();
  });

  it.each([undefined, 3])('sur 800 milles en rapide, une Rude épreuve et un palier couvrent 9 jours (compteur %s)', (daysToEvent) => {
    const banc = monterLeTrajet({ id: 'mer', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 800, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }, daysToEvent);
    const get = banc.getState;
    const releve: { dr: number | undefined; mod: number | undefined }[] = [];
    const debut = get().gameTime;
    get().partirEnVoyage('mer', 'mer', { fast: true });
    const planAuDepart = get().travelPlan?.sea;
    expect(planAuDepart?.fast).toEqual({ days: 9, weeks: 1 });
    expect(planAuDepart?.daysAtSea).toBe(0);
    expect(planAuDepart).not.toHaveProperty('daysToEvent');
    expect(get().vessel?.daysToEvent).toBe(daysToEvent);
    const genres = draineCascade(get, 100, (etape) => {
      if (etape.kind !== 'mer-voyage-rapide') return undefined;
      const epreuve = get().pendingCascade!.participants.find((p) => p.kind === 'equipage-voyage-rapide');
      releve.push({ dr: epreuve?.result?.sl, mod: etape.table?.mod });
      return 7;
    });
    expect(genres.filter((kind) => kind === 'equipage-voyage-rapide' || kind === 'mer-voyage-rapide')).toEqual(['equipage-voyage-rapide', 'mer-voyage-rapide']);
    expect(genres).not.toContain('mer-evenement-de-bord');
    banc.reprendreTout();

    const arrive = get();
    expect(releve, 'les DR de la Rude épreuve, moins une semaine en mer').toEqual([{ dr: expect.any(Number), mod: releve[0].dr! - 1 }]);
    expect(arrive.gameTime - debut).toBe(9 * MINUTES_PER_DAY);
    expect(arrive.pendingShoreLeave).toBeTruthy();
    expect(arrive.compagnies[0].routesFinies, 'la route finie').toEqual([{ route: arrive.worldMap!.routes[0].id, jour: dayIndex(arrive.gameTime - 1) }]);
    expect(arrive.travelPlan).toBeNull();
    expect(arrive.vessel?.daysToEvent).toBe(daysToEvent);
  });

  it('le billet de la barge débite le groupe et laisse son propre navire à quai', () => {
    const banc = monterLeTrajet({
      id: 'fleuve', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 16, modes: ['barge-fluviale'], voie: { id: 'fluvial' },
      billets: { 'barge-fluviale': { price: { pont: 13 }, depuis: { id: lieuDeTest('A') }, maison: 'Billet du banc' } },
    }, 3);
    const get = banc.getState;
    banc.setState({
      party: get().party.map((hero) => ({ ...hero, skills: [] })),
      vessel: { ...navire(3), escale: lieuDeTest('A') },
    });
    verserEnBourse(get, banc.setState, get().party[0].id, { gold: 1, silver: 0, brass: 0 });
    const bourse = toBrass(partyMoneyTotal(get));
    const debut = get().gameTime;
    const plans = new Map<string, { mer: boolean; fleuveJoue: boolean }>();
    const arreterDObserver = banc.subscribe(({ travelPlan }) => {
      if (travelPlan) plans.set(travelPlan.mode, { mer: !!travelPlan.sea, fleuveJoue: !!travelPlan.river });
    });

    get().partirEnVoyage('fleuve', 'barge-fluviale', { classeId: 'pont' });
    draineCascade(get);
    banc.reprendreTout();
    arreterDObserver();

    const arrive = get();
    expect(bourse - toBrass(partyMoneyTotal(get))).toBe(3 * 13);
    expect([...plans]).toEqual([['barge-fluviale', { mer: false, fleuveJoue: false }]]);
    expect(arrive.gameTime - debut).toBe(120);
    expect(positionDuGroupe(arrive)?.lieu).toBe('B');
    expect(arrive.vessel).toMatchObject({ uid: 'cogue-des-pj', escale: 'A', daysToEvent: 3 });
  });
});
