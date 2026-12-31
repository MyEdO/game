import { describe, expect, it } from 'vitest';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { SeaEventDef } from '../engine/seaVoyage';
import type { VehicleData } from '../engine/types';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { emptyScene } from './monde/scene';
import { healVesselHull, setVesselHull } from './voyageEnMer/coque';
import { runSeaDay } from './voyageEnMer/journee';
import { appliquerAuNavire } from './navireOps';
import { seedBattleRng } from './battleRng';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre } from './cascade.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const NAVIRE: Omit<VehicleData, 'id'> & { id: string } = {
  id: 'voilier-dessai',
  type: 'vehicles',
  label: 'Voilier d’essai',
  icon: 'voyage/navire-a-voile',
  source: { book: 'mer-des-griffes', page: 93 },
  hull: { char: { endurance: 45, B: 50 }, bodyShape: 'vehicule', footprint: 3 }, voies: [{ voie: { id: 'maritime' } }],
  manoeuvre: 0, ship: {
    crew: 15, longueurM: 25, capacity: 300,
    traits: [],
  }, propulsions: [{ propulsion: { id: 'voile' }, m: 5, crew: 8, spec: 'cogue' }],
};

const USURE: SeaEventDef = {
  id: 'usure-dessai',
  label: 'Usure de la coque',
  desc: 'La coque s’abîme.',
  min: 44,
  max: 47,
  infligeUsure: true,
  source: { book: 'mer-des-griffes', page: 132 },
  consequence: {
    kind: 'effet',
    effet: { type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10 } }, ignoreTB: true, ignoreAP: true }] },
  },
};

function jouerUnJourDUsure(current: number) {
  const base = catalogueDuBanc();
  const evenements = base['sea-events.json'];
  const catalogue = catalogueDeTest({
    ...bibliothequeDe(base),
    'vehicles.json': [...base['vehicles.json'], NAVIRE],
    'sea-events.json': { ...evenements, boardEvents: { ...evenements.boardEvents, entries: [USURE] } },
  });
  const { getState: get, setState: set } = ouvrirLeBanc({ catalogue });
  seedBattleRng(3);
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: emptyScene('port-a', 2, 2),
    vessel: {
      uid: 'navire-1',
      vehicleId: NAVIRE.id,
      jauges: moralDeTest(),
      wounds: { current, max: 50 },
    },
  });
  const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), { id: 'mer', km: 550, seaHeading: 'est' }, { cadence: 'jourParJour' })!;
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: USURE.id } } });
  runSeaDay(get, set);
  avanceJusquAuGenre(get, 'operationsDe');
  avanceEtapeCascade(get, () => 7);
  return { get, set };
}

describe('Usure du voyage (MDG 79 l.79)', () => {
  it('ne compte que les Blessures effectivement perdues, même si le dé dépasse la coque restante', () => {
    const { get } = jouerUnJourDUsure(1);
    expect(get().vessel).toMatchObject({ usure: 1, wounds: { current: 0, max: 50 } });
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(0);
  });

  it('conserve la part d’Usure quand la coque est encore blessée et ne la recrée pas après guérison complète', () => {
    const courantAvantUsure = 35;
    const { get, set } = jouerUnJourDUsure(courantAvantUsure);
    const apres = get().vessel!;
    const perte = 7;
    expect(apres).toMatchObject({ usure: perte, wounds: { current: courantAvantUsure - perte, max: 50 } });

    const courantApresSoin = 50 - perte;
    setVesselHull(get, set, courantApresSoin, 50);
    expect(get().vessel).toMatchObject({ usure: perte, wounds: { current: courantApresSoin, max: 50 } });

    healVesselHull(get, set, get().travelPlan!.vehicle!, perte, { label: 'Calfatage' });
    expect(get().vessel!.wounds).toEqual({ current: 50, max: 50 });
    expect(get().vessel!.usure).toBeUndefined();
    appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] }, {
      idNeuf: get().forgerUnId, auteurId: null, label: 'Écueil',
    });
    expect(get().vessel!.wounds).toEqual({ current: 45, max: 50 });
    expect(get().vessel!.usure).toBeUndefined();
  });
});
