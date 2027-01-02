/**
 * VERROU PAR CONSTRUCTION du gating de carte (#684) — le refus ne vit PAS dans la vue.
 *
 * `routesFrom`/`visiblePlaces` sont des LECTEURS : ils cadrent ce que l'écran propose. Le verrou, lui,
 * est aux deux coutures qui AGISSENT sur la carte, et il tient quel que soit l'appelant (devtools,
 * coop, reprise de sauvegarde, script de recette) :
 *  - `partirEnVoyage` refuse une route dont le `when` est faux — AU MÊME NIVEAU que le refus d'une route
 *    prise à contresens (`from`), et la raison d'auteur (`MapRoute.refus`) part au journal ;
 *  - le naufrage n'échoue jamais le groupe sur un lieu que le récit n'a pas révélé (`MapPlace.when`) :
 *    le balayage du rivage passe par `visiblePlaces`, jamais par `map.places` brut.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { beginShipwreck } from './shipwreck';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { type Scene } from './monde/scene';
import { campaignStart } from '../engine/clock';
import type { TravelPlan } from './devisDeTrajet';
import type { WorldMap } from './worldMap';
import { entreeDeJalon } from '../engine/journal';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const scenePlate = (id: string): Scene => {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  return s;
};

const REFUS = 'Les gardes ont barré le pont de Bögen.';

/** Trois routes entre les MÊMES deux lieux : l'aller, le retour à contresens, et une jumelle fermable. */
const carte: WorldMap = {
  id: 'ch1',
  label: 'Chapitre 1',
  places: [
    { id: lieuDeTest('pa'), label: 'La Diligence', pos: { x: 20, y: 50 }, scene: { id: 'monde-a' } },
    { id: lieuDeTest('pb'), label: 'Altdorf', pos: { x: 70, y: 40 }, scene: { id: 'monde-b' } },
  ],
  routes: [
    { id: 'aller', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, from: { id: lieuDeTest('pa') }, km: 400, modes: ['pied'], perilDie: 0 },
    { id: 'retour', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, from: { id: lieuDeTest('pb') }, km: 400, modes: ['pied'], perilDie: 0 },
    {
      id: 'jumelle-fermable',
      a: { id: lieuDeTest('pa') },
      b: { id: lieuDeTest('pb') },
      from: { id: lieuDeTest('pa') },
      km: 400,
      modes: ['pied'],
      perilDie: 0,
      when: { kind: 'not', of: { kind: 'flag', expr: 'ch1-clos' } },
      refus: { texte: REFUS },
    },
  ],
};

function auDepart(flags: Record<string, boolean> = {}): void {
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    travelPlan: null,
    pendingRest: null,
    pendingCascade: null,
    suspendedCascades: [],
    travelRecap: null,
    battle: null,
  });
  get().chargerLeProjet({ scenes: [scenePlate('monde-a'), scenePlate('monde-b')], entryId: 'monde-a', worldMap: carte, projet: null });
  set({ gameTime: campaignStart(), flags, journal: [] });
}

describe('`partirEnVoyage` — le trajet FERMÉ est refusé au départ, au même niveau que le sens interdit', () => {
  beforeEach(() => auDepart());

  it('route prise à CONTRESENS (`from`) : aucun voyage ne démarre, le refus se dit', () => {
    get().partirEnVoyage('retour', 'pied');
    expect(get().travelPlan).toBeNull();
    expect([get().journal, get().refus?.raison]).toEqual([[], { motif: 'routeASensUnique' }]);
  });

  it('route FERMÉE par le récit (`when` faux) : aucun voyage ne démarre, la raison se dit à l’écran', () => {
    auDepart({ 'ch1-clos': true });
    get().partirEnVoyage('jumelle-fermable', 'pied');
    expect(get().travelPlan).toBeNull();
    expect([get().journal, get().refus?.raison]).toEqual([[], { motif: 'accesReserve', texte: REFUS }]);
  });

  it('la MÊME route, chapitre ouvert : le départ a lieu (le refus vient du `when`, pas de la route)', () => {
    get().partirEnVoyage('jumelle-fermable', 'pied');
    expect(get().refus?.raison).toBeUndefined();
    expect(get().journal).toContainEqual(entreeDeJalon({
      flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('pb'), nom: 'Altdorf' }, distance: { valeur: 400, unite: 'km' }, moyen: { mode: 'pied' },
    }));
  });
});

const carteNaufrage: WorldMap = {
  id: 'mer',
  label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('pa'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'monde-a' } },
    { id: lieuDeTest('pb'), label: 'Erengrad', pos: { x: 100, y: 0 }, scene: { id: 'monde-b' } },
    // Le PLUS PROCHE du point de naufrage — mais le récit ne l'a pas révélé.
    {
      id: lieuDeTest('ile-cachee'),
      label: 'L’Île aux Cormorans',
      pos: { x: 50, y: 0 },
      scene: { id: 'monde-c' },
      when: { kind: 'flag', expr: 'ile-revelee' },
    },
    { id: lieuDeTest('refuge'), label: 'La Crique', pos: { x: 56, y: 0 }, scene: { id: 'monde-d' } },
  ],
  routes: [{ id: 'rmer', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 100, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

/** Traversée coulée à MI-CHEMIN : le point estimé tombe pile sur l'île cachée. */
function enPleineTraversee(flags: Record<string, boolean> = {}): void {
  const plan: TravelPlan = {
    routeId: 'rmer', fromPlaceId: lieuDeTest('pa'), toPlaceId: lieuDeTest('pb'), mode: 'mer',
    hoursPerDay: 6, km: 100, kmDone: 50, diseasesAtStart: [], interrupted: false,
  };
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 2),
    worldMap: carteNaufrage,
    scene: scenePlate('monde-a'),
    travelPlan: plan,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [] },
    pendingCascade: null,
    suspendedCascades: [],
    journal: [],
    battle: null,
    flags,
  });
}

describe('naufrage — le rivage d’échouage se prend dans les lieux RÉVÉLÉS', () => {
  it('lieu non révélé le plus proche : le groupe s’échoue au lieu VISIBLE suivant', () => {
    enPleineTraversee();
    beginShipwreck(banc.getState, set);
    const etape = get().pendingCascade!.participants[0];
    expect(etape.meta!.lieu).toBe('refuge');
  });

  it('lieu révélé : il redevient un rivage possible (le gating est la SEULE différence)', () => {
    enPleineTraversee({ 'ile-revelee': true });
    beginShipwreck(banc.getState, set);
    const etape = get().pendingCascade!.participants[0];
    expect(etape.meta!.lieu).toBe('ile-cachee');
  });
});
