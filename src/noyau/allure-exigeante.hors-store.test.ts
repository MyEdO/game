/** La coque de descente qui va plus vite et se manie mal : sa vitesse, le Test du jour, son avarie, et sa réparation au chantier, sur une
 *  Amélioration de fixture. MSRC 39 l.27, l.35-37 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { navalMoveMult } from '../engine/navalTraits';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Combatant, NavalTraitRef } from '../engine/types';
import { garanti } from '../lib/garanti';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applierDe } from './cascade';
import { avecLaPosition } from './compagnies';
import type { CampaignVessel } from './etat';
import { buildRiverDayCascade, continueRiverDayAfterCascade, reparationDeCommande } from './riverVoyageFlow';
import { ameliorationsAuChantier, devisDAmelioration } from './voyageEnMer/chantier';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import type { MapRoute, WorldMap } from './worldMap';
import { vitesseDeDescente } from './etatDeLaDescente';

const SOURCE = { book: 'livre-de-coque', page: 1 };
const RAPIDE = 'coque-rapide-de-test';
const PRIX = 80;
const CAT = catalogueAvec({ 'naval-traits.json': [{
  id: RAPIDE, type: 'naval-traits', label: 'Coque rapide', kind: 'amelioration', desc: 'Fixture.', source: SOURCE,
  passive: [{ op: 'moveScale', num: 2, den: 1 }], reparation: { surcoutPct: 100, crans: 1 },
  allure: { difficulty: 'complexe', echecPct: 50, impressionnantPct: 25, avarie: { vitessePct: 25, prixPct: 50 } },
  install: { installation: { bands: [{ maxLengthM: null, value: PRIX }] } },
}] } as never);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const BARGE = 'barge-fluviale';
const route: MapRoute = { id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 900, modes: [BARGE], voie: { id: 'fluvial' }, inns: true, perilDie: 0 };
const carte = { id: 'm', label: 'Le Reik', places: [{ id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: lieuDeTest('B'), label: 'Aval', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }], routes: [route] } as WorldMap;
const barreur = (): Combatant => ({
  ...combattantDeTest({ id: 'a', label: 'Ana', camp: 'groupe', characteristics: { agilite: 40 }, wounds: blessuresDeBase(12), pos: { x: 5, y: 5 } }),
  skills: [{ id: 'voile', spec: 'barge', characteristic: 'agilite', advances: 20 }, { id: 'metier', spec: 'charpentier', characteristic: 'dexterite', advances: 20 }],
} as Combatant);

/** Le jour de descente du navire de campagne aux Améliorations `upgrades` : ses étapes. */
function descendre(upgrades: NavalTraitRef[] = [{ id: RAPIDE }]) {
  const vessel = { uid: 'barge-1', vehicleId: BARGE, upgrades, escale: lieuDeTest('A'), jauges: moralDeTest() } as unknown as CampaignVessel;
  set({ party: [barreur()], battle: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), pendingCascade: null, suspendedCascades: [], journal: [], worldMap: carte, vessel } as never);
  set({ travelPlan: garanti(planDeDescente(get, route.id, lieuDeTest('A'), lieuDeTest('B'), route, BARGE), route.id, 'plan') });
  return buildRiverDayCascade(get, set, route).steps;
}
const ALLURE = 'fleuve-allure';
/** Le Test du jour de l'allure tombe au DR `sl` : ce que son applier rend. */
function juger(reussi: boolean, sl: number) {
  const etape = garanti(descendre().find((s) => s.kind === ALLURE), ALLURE, 'Test de l’allure');
  const jouee = { ...etape, result: { roll: 32, target: 50, success: verdictFixe(reussi), sl: drFixe(sl) } };
  return applierDe(ALLURE)!(get, set, jouee, get().party[0], { steps: [jouee], index: 0 });
}
const vitesse = () => vitesseDeDescente(route, BARGE, get().travelPlan!.vehicle!, get().travelPlan!.fromPlaceId, CAT);
/** Les km que ferait le jour tel qu'il est posé. */
function kmDuJour(): number {
  continueRiverDayAfterCascade(get, set);
  return garanti(get().travelPlan?.log?.slice(-1)[0], route.id, 'journée close').kmTo;
}

describe('une coque qui double la vitesse d’une descente (MSRC 39 l.27, l.35)', () => {
  it('double la vitesse, et demande chaque jour un Test de Navigation au barreur, après celui du jour', () => {
    const genres = descendre().map((s) => s.kind);
    const rapide = vitesse();
    expect(genres.indexOf(ALLURE)).toBe(genres.indexOf('fleuveNavigation') + 1);
    expect(descendre().find((s) => s.kind === ALLURE)).toMatchObject({ actorId: 'a', difficulty: 'complexe' });
    expect(descendre([]).some((s) => s.kind === ALLURE)).toBe(false);
    expect(rapide).toBe(2 * vitesse());
  });

  it('un bateau qui dérive ne le demande pas', () => {
    descendre();
    poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
    expect(buildRiverDayCascade(get, set, route).steps.some((s) => s.kind === ALLURE)).toBe(false);
  });

  it('réussi, le jour garde sa vitesse ; manqué, la normale ; à l’Impressionnant, la moitié de la normale', () => {
    descendre([]);
    const normale = kmDuJour();
    const apres = (reussi: boolean, sl: number) => { juger(reussi, sl); return kmDuJour() / normale; };
    expect(apres(true, 0)).toBeCloseTo(2, 1);
    for (const sl of [0, -1, -2, -3]) expect(apres(false, sl), `${sl} DR`).toBeCloseTo(1, 1);
    for (const sl of [-4, -5]) expect(apres(false, sl), `${sl} DR`).toBeCloseTo(0.5, 1);
    expect(get().vessel!.upgrades).toEqual([{ id: RAPIDE }]);
  });

  it('à l’Échec Stupéfiant, la coque s’abîme sur le navire comme en route, le journal le dit, et le lendemain va à la moitié de la normale sans Test', () => {
    descendre([]);
    const normale = vitesse();
    const rendu = juger(false, -6);
    expect(JSON.stringify(rendu)).toContain('abîmée');
    expect(get().travelPlan!.river!.day!.allurePct).toBe(25);
    for (const porteur of [get().vessel!, get().travelPlan!.vehicle!]) expect(porteur.upgrades).toEqual([{ id: RAPIDE, endommagee: true }]);
    expect(vitesse()).toBe(normale / 2);
    expect(buildRiverDayCascade(get, set, route).steps.some((s) => s.kind === ALLURE)).toBe(false);
  });

  it('une réparation en route de cette coque durcit d’un cran (MSRC 39 l.37)', () => {
    const difficulte = (upgrades: NavalTraitRef[]) => {
      descendre(upgrades);
      poserSurLaCoqueDuTrajet(banc, 'hors-de-controle');
      return garanti(reparationDeCommande(get), route.id, 'réparation').difficulty;
    };
    expect([difficulte([]), difficulte([{ id: RAPIDE }])]).toEqual(['complexe', 'difficile']);
  });
});

describe('la réparation de la coque abîmée au chantier (MSRC 39 l.35)', () => {
  const navire = (upgrades: NavalTraitRef[]) => ({ vehicleId: BARGE, upgrades });
  it('le chantier la propose à la moitié du prix de la pose, et ne propose pas celle qui est intacte', () => {
    const offertes = (upgrades: NavalTraitRef[]) => ameliorationsAuChantier(navire(upgrades), [], null, undefined, CAT).filter((d) => d.traitId === RAPIDE).map((d) => [d.label, d.gold]);
    expect(offertes([])).toEqual([['Coque rapide', PRIX]]);
    expect(offertes([{ id: RAPIDE }])).toEqual([]);
    expect(offertes([{ id: RAPIDE, endommagee: true }])).toEqual([['Coque rapide : réparation', PRIX / 2]]);
    expect(devisDAmelioration(navire([{ id: RAPIDE }]), RAPIDE, 1, [], null, undefined, CAT).gold).toBe(PRIX);
  });
  it('abîmée, elle ne laisse que la moitié de la vitesse normale', () => {
    expect(navalMoveMult([{ id: RAPIDE }], CAT)).toEqual({ num: 2, den: 1 });
    const { num, den } = navalMoveMult([{ id: RAPIDE, endommagee: true }], CAT);
    expect(num / den).toBe(0.5);
  });
});
