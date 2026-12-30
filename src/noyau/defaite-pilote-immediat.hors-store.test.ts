/**
 * LA DÉFAITE HORS COMBAT, PAR TOUT PILOTE (#1595) — une séquence close hors combat constate la
 * non-viabilité du groupe (`checkPartyWiped`) AVANT tout dénouement, qu'elle soit pilotée par la modale
 * (`dispatchCascadeDone`) ou par le pilote IMMÉDIAT (`runCascadeImmediate`, cadence commandée). Un
 * groupe entièrement à terre n'ouvre pas son campement : l'écran de défaite prend la main, le voyage et
 * la halte sont purgés.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { runSeaDay, continueSeaDayAfterCascade } from './voyageEnMer/journee';
import { runCascadeImmediate } from './piloteDeCascade';
import { checkPartyWiped } from './partyWipe';
import { setCadence } from '../engine/cadence';
import type { VoyageCadence } from './voyageCadence';
import { runRiverDays } from './riverVoyageFlow';
import { verserEnBourse } from './bourse.testkit';
import { seedBattleRng } from './battleRng';
import { buildScene } from './mapSpec';
import { createHero, skillCharacteristicById } from '../engine/character';
import { draineCascade } from './cascade.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { WorldMap } from './worldMap';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer, planDeDescente } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const aTerre = (party: Combatant[]): Combatant[] => party.map((h) => ({ ...h, conditions: [{ id: 'inconscient', value: 1 }] }));
const issue = () => ({ partyWiped: get().partyWiped, travelPlan: get().travelPlan, pendingRest: get().pendingRest });
const DEFAITE = { partyWiped: true, travelPlan: null, pendingRest: null };

const seaMap: WorldMap = {
  id: 'm', label: 'Mer',
  places: [
    { id: 'A', label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: 'B', label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'r1', a: { id: 'A' }, b: { id: 'B' }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
} as never;

function journeeDeMer(cadence: VoyageCadence): void {
  seedBattleRng(1);
  set({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: seaMap, travelPlan: null, travelRecap: null, pendingRest: null,
    pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() }, journal: [], partyWiped: false,
  } as never);
  const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0] as never, { cadence })!;
  set({ travelPlan: plan, party: aTerre(get().party) });
  runSeaDay(get, set);
  draineCascade(get, 80);
}

function journeeDeFleuve(cadence: VoyageCadence): void {
  seedBattleRng(7);
  const g = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'batelier', label: 'Gunnar', seed: 11, id: 'r-gunnar' });
  for (const [id, adv] of [['ramer', 50], ['voile', 45]] as const) g.skills.push({ id, characteristic: skillCharacteristicById(id), advances: adv } as never);
  const o = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Otto', seed: 12, id: 'r-otto' });
  get().fixerLeGroupe([g, o]);
  const quai = (id: string, label: string) => buildScene({ id, label, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] } as never);
  get().chargerLeProjet({ scenes: [quai('quai-a', 'A'), quai('quai-b', 'B')], entryId: 'quai-a', worldMap: {
    id: 'm', label: 'Reik',
    places: [{ id: 'A', label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: 'B', label: 'B', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }],
    routes: [{ id: 'r-reik', a: { id: 'A' }, b: { id: 'B' }, km: 45, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0 }],
  } as never, projet: null });
  set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [], partyWiped: false } as never);
  verserEnBourse(get, set, get().party[0].id, { gold: 500, silver: 0, brass: 0 });
  const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence })!;
  set({ travelPlan: plan, party: aTerre(get().party) });
  runRiverDays(get, set);
  draineCascade(get, 80);
}

describe('#1595 — un groupe à terre est vaincu, quel que soit le pilote de sa journée', () => {
  for (const cadence of ['commande', 'jourParJour'] as const) {
    it(`mer, cadence ${cadence} : défaite, voyage et halte purgés`, () => {
      journeeDeMer(cadence);
      expect(issue()).toEqual(DEFAITE);
    });
    it(`fleuve, cadence ${cadence} : défaite, voyage et halte purgés`, () => {
      journeeDeFleuve(cadence);
      expect(issue()).toEqual(DEFAITE);
    });
  }
});

describe('#1595 — le pilote immédiat s’arrête sur un groupe anéanti EN VOL', () => {
  it('l’étape 1 anéantit le groupe : l’étape 2 n’est jamais appliquée, retour `undefined`', () => {
    set({ battle: null, pendingCascade: null, suspendedCascades: [], partyWiped: false, journal: [], party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) } as never);
    const vus: string[] = [];
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, sondeWipe: (g, s, step) => {
      vus.push(step.id);
      if (step.id === 'a') { s({ party: aTerre(g().party) }); checkPartyWiped(g, s); }
      return undefined;
    } } });
    const steps: CascadeStep[] = [{ id: 'a', kind: cleDeFixture('sondeWipe'), label: fixtureText('A') }, { id: 'b', kind: cleDeFixture('sondeWipe'), label: fixtureText('B') }];
    const r = runCascadeImmediate(get, set, steps, { title: fixtureText('T'), purpose: 'test' });
    expect(get().partyWiped).toBe(true);
    expect(r).toBeUndefined();
    expect(vus).toEqual(['a']);
  });
});

describe('#1595 — relâche à terre résolue sur place : un groupe à terre n’accoste pas', () => {
  it('désertion en surface I, groupe à terre : défaite, et l’accostage n’est jamais finalisé', () => {
    seedBattleRng(1);
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: seaMap, travelPlan: null, travelRecap: null, pendingRest: null, pendingShoreLeave: null,
      pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest({ score: 30 }), crew: [{ role: 'mousse', count: 15 }] }, journal: [], partyWiped: false,
    } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0] as never)!;
    set({ travelPlan: { ...plan, kmDone: plan.km - 5, sea: { ...plan.sea!, daysAtSea: 5, milesToday: 5, weather: { ...plan.sea!.weather, vent: 'calme-plat' } } } });
    continueSeaDayAfterCascade(get, set);
    draineCascade(get, 80);
    expect(get().pendingShoreLeave, 'l’accostage attend le choix de relâche').toBeTruthy();

    set({ party: aTerre(get().party) });
    setCadence('rapide');
    get().fenetreChoisir('relacheATerre', 'accorder', true);

    expect(get().partyWiped).toBe(true);
    expect(get().journal.some((l) => texteRedige(l).includes('Événement de port')), 'aucun événement de port sous l’écran de défaite').toBe(false);
    expect(get().scene?.id, 'aucune transition vers le port').toBe('port-a');
  });
});
