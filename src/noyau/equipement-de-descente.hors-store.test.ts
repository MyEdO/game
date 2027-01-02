/** Ce que l'équipement d'un bateau change à sa descente : sa voilure au vent du jour, ses volets dans le courant, sur des
 *  Améliorations de fixture. MSRC 39 l.73, l.125, l.133 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import type { CampaignVessel } from './etat';
import { buildRiverDayCascade } from './riverVoyageFlow';
import type { MapRoute, WorldMap } from './worldMap';
import { vitesseDeDescente } from './etatDeLaDescente';

const VOILE = 'voilure-de-test', VOLETS = 'volets-de-test', AVIRONS = 'bateau-a-rames-de-test', BARGE = 'barge-fluviale';
const amelioration = (id: string, champs: object) => ({ id, type: 'naval-traits' as const, label: id, kind: 'amelioration' as const, desc: 'Fixture.', source: { book: 'livre-de-coque', page: 1 }, ...champs });
const barge = garanti(catalogueAvec({})['vehicles.json']?.find((v) => v.id === BARGE), BARGE, 'bateau');
const CAT = catalogueAvec({
  'naval-traits.json': [amelioration(VOILE, { ventDuFleuve: { arriere: { ajout: 7 } } }), amelioration(VOLETS, { mVersLAval: 2 })],
  'vehicles.json': [{ ...barge, id: AVIRONS, label: 'Bateau à rames de test', propulsions: barge.propulsions!.filter((p) => p.propulsion.id === 'avirons') }],
} as never);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const get = () => banc.getState();

const AMONT = lieuDeTest('A'), AVAL = lieuDeTest('B');
const reik = (champs: Partial<MapRoute> = {}): MapRoute => ({ id: 'r-reik', a: { id: AMONT }, b: { id: AVAL }, km: 900, modes: [BARGE], voie: { id: 'fluvial' }, inns: true, perilDie: 0, aval: { id: AVAL }, ...champs }) as MapRoute;
const barreur = (): Combatant => ({
  ...combattantDeTest({ id: 'a', label: 'Ana', camp: 'groupe', characteristics: { agilite: 40 }, wounds: blessuresDeBase(12), pos: { x: 5, y: 5 } }),
  skills: [{ id: 'voile', spec: 'barge', characteristic: 'agilite', advances: 20 }, { id: 'ramer', characteristic: 'force', advances: 20 }],
} as Combatant);

/** Le bateau de campagne aux Améliorations `ids`, parti de `depuis` sur `route`. */
function partir(ids: string[], { route = reik(), depuis = AMONT, bateau = BARGE } = {}) {
  const carte = { id: 'm', label: 'Le Reik', places: [{ id: AMONT, label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: AVAL, label: 'Aval', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }], routes: [{ ...route, modes: [bateau] }] } as unknown as WorldMap;
  const vessel = { uid: 'barge-1', vehicleId: bateau, upgrades: ids.map((id) => ({ id })), escale: depuis, jauges: moralDeTest() } as unknown as CampaignVessel;
  banc.setState({ party: [barreur()], battle: null, ...avecLaPosition(get(), { lieu: depuis }), pendingCascade: null, suspendedCascades: [], journal: [], worldMap: carte, vessel } as never);
  banc.setState({ travelPlan: garanti(planDeDescente(get, route.id, depuis, depuis === AMONT ? AVAL : AMONT, carte.routes[0], bateau), route.id, 'plan') });
  return { route: carte.routes[0], coque: get().travelPlan!.vehicle!, bateau, depuis };
}

describe('la voilure au vent du jour (MSRC 39 l.125, l.133)', () => {
  const pourcentage = (ids: string[], bateau?: string) => {
    const { route } = partir(ids, { bateau });
    buildRiverDayCascade(get, (e) => banc.setState(e), route);
    return get().travelPlan!.river!.day!.pourcentageDuVent;
  };
  it('ajoute ses points au vent de la journée', () => {
    expect(pourcentage([VOILE]) - pourcentage([])).toBe(7);
  });
  it('ne sert qu’à un bateau qui va à la voile', () => {
    expect(pourcentage([VOILE], AVIRONS)).toBe(pourcentage([], AVIRONS));
  });
});

describe('les volets dans le courant (MSRC 39 l.73)', () => {
  const gain = (champs: Parameters<typeof partir>[1]) => {
    const vitesse = (ids: string[]) => { const { route, coque, bateau, depuis } = partir(ids, champs); return vitesseDeDescente(route, bateau, coque, depuis, CAT); };
    return vitesse([VOLETS]) - vitesse([]);
  };
  it('gagnent leurs points de Mouvement vers l’aval, rien vers l’amont ni sur une eau sans courant', () => {
    expect([gain({}), gain({ depuis: AVAL }), gain({ route: reik({ courantNegligeable: true }) }), gain({ route: reik({ aval: undefined }) })]).toEqual([2, 0, 0, 0]);
  });
});
