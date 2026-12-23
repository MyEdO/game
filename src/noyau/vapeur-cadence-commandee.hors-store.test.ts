/**
 * FUITE DE VAPEUR EN CADENCE COMMANDÉE (#1595, #6586) — aucun ordre ne commande le Test d'Initiative de la personne au
 * moteur (`KINDS_HORS_ORDRES`) : le pilote du jour rend la main à son étape au lieu de la jeter d'office, AVANT le reste
 * du jour (MDG 12 l.326-328) ; la journée se clôt UNE fois, après elle.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import { seedBattleRng } from './battleRng';
import { runSeaDay } from './seaVoyageFlow';
import { STEAM_BREAKDOWNS } from '../data';
import type { WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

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
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

/** Graine dont la journée commandée lance une « Fuite de vapeur » (MDG 12 l.313-328) aux dés réels. */
const GRAINE = 30;

describe('#1595 — Fuite de vapeur sous ordres : un seul dénouement de la journée', () => {
  it('la journée s’arrête sur l’étape de la fuite, sans la jeter, puis se clôt une fois', () => {
    expect(STEAM_BREAKDOWNS.some((b) => b.id === 'fuite-de-vapeur')).toBe(true);
    seedBattleRng(GRAINE);
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => (i !== 1 ? h : {
        ...h, skills: [...h.skills, { id: 'metier', characteristic: 'intelligence', advances: 1, spec: 'ingenieur' }],
      })),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: seaMap, travelPlan: null, travelRecap: null, pendingRest: null,
      pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [], partyWiped: false,
      vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], jauges: moralDeTest() },
    } as never);
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { cadence: 'commande' })! });
    const halte = vi.fn();
    const unsub = banc.subscribe((s, prev) => { if (s.pendingRest && !prev.pendingRest) halte(); });
    runSeaDay(get, set);
    const jour = get().pendingCascade!;
    const fuite = jour.participants[jour.cursor];
    expect([fuite.kind, fuite.result], 'le pilote rend la main à la fuite, dé non jeté').toEqual(['mer-fuite-de-vapeur', null]);
    expect(halte, 'la journée ne se clôt pas sous la fuite en attente').not.toHaveBeenCalled();
    get().jetLancer('cascade', fuite.id);
    get().jetValider('cascade');
    unsub();
    expect(halte, 'la journée se clôt UNE fois, à la reprise').toHaveBeenCalledTimes(1);
  });
});
