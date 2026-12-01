/**
 * FUITE DE VAPEUR EN CADENCE COMMANDÉE (#1595) — la sauvegarde d'Initiative (`pendingSteamSave`) suspend
 * la journée AVANT son reste (MDG 12 l.326-328) ; le pilote immédiat n'en clôt pas le jour en
 * parallèle : la journée se clôt UNE fois, à la reprise par la sauvegarde (`jetValider('fuiteDeVapeur')`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import { seedBattleRng } from './battleRng';
import { buildSeaPlan, runSeaDay } from './seaVoyageFlow';
import { STEAM_BREAKDOWNS } from '../data';
import type { WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const seaMap: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], sea: true, seaHeading: 'est' }],
};

/** Graine dont la journée commandée lance une « Fuite de vapeur » (MDG 12 l.313-328) aux dés réels. */
const GRAINE = 19;

describe('#1595 — Fuite de vapeur sous ordres : un seul dénouement de la journée', () => {
  it('la journée attend la sauvegarde, puis se clôt une fois', () => {
    expect(STEAM_BREAKDOWNS.some((b) => b.id === 'fuite-de-vapeur')).toBe(true);
    seedBattleRng(GRAINE);
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: seaMap, travelPlan: null, travelRecap: null, pendingRest: null,
      pendingCascade: null, suspendedCascades: [], pendingSteamSave: null, gameTime: 8 * 60, lastUpkeepDay: 0, journal: [], partyWiped: false,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], morale: { score: 75, lastMoraleWeek: 0, factors: [] } },
    } as never);
    set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { cadence: 'commande' })! });
    const halte = vi.fn();
    const unsub = banc.subscribe((s, prev) => { if (s.pendingRest && !prev.pendingRest) halte(); });
    runSeaDay(get, set);
    const save = get().pendingSteamSave;
    expect(save, 'la Fuite de vapeur a ouvert sa sauvegarde').toBeTruthy();
    expect(halte, 'la journée ne se clôt pas sous la sauvegarde en attente').not.toHaveBeenCalled();
    get().jetLancer('fuiteDeVapeur');
    get().jetValider('fuiteDeVapeur');
    unsub();
    expect(halte, 'la journée se clôt UNE fois, à la reprise').toHaveBeenCalledTimes(1);
  });
});
