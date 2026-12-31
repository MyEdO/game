/** La mort lente par suffocation, en combat et hors combat : LDB 18 l.34, l.344 ; LDB 17 l.29. */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { resolveRoundBoundary } from './combat/passageDuTour';
import { faitsDuJournal } from './combatLog.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { testScene } from '../scenes/scene.testkit';
import { inDeathCondition } from '../engine/conditions';
import { suffocationTick } from '../engine/suffocation';
import { TIME_COST } from '../engine/timeCost';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Prive `c` d'air et joue ses Rounds de suffocation (`suffocationTick`) jusqu'à la mort lente. */
function asphyxier(c: Combatant): void {
  c.activeEffects = [...(c.activeEffects ?? []), { label: 'Privé d’air', bonus: 0, duration: { scale: 'rounds', left: 99 }, suffocates: true }];
  for (let round = 0; round < 99 && !inDeathCondition(c); round++) suffocationTick(c);
  expect(inDeathCondition(c), 'la suffocation mène à la mort lente').toBe(true);
}

describe('mort lente par suffocation en fin de Round (`resolveRoundBoundary`)', () => {
  it('sans Destin : le décès porte la cause suffocation', () => {
    const { E } = heroFaceAUnEnnemi(banc, testScene());
    E.fate = 0;
    asphyxier(E);
    resolveRoundBoundary(banc.getState, banc.setState);
    const mort = reluDans(banc.getState, E);
    expect([mort.dead, mort.deces]).toEqual([true, expect.objectContaining({ genre: 'suffocation' })]);
    expect(faitsDuJournal(banc.getState().battle!.log, 'mort')).toEqual([{ kind: 'mort', fait: { genre: 'mort', cible: E.id, camp: campOf(E), cause: 'suffocation', valeur: -1 } }]);
  });

  it('avec Destin : la suspension porte la cause suffocation, que le sort accepté garde', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.fate = 1;
    asphyxier(H);
    resolveRoundBoundary(banc.getState, banc.setState);
    expect(banc.getState().pendingFateSave).toEqual({ heroId: H.id, source: 'slow', cause: { genre: 'suffocation' } });
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(reluDans(banc.getState, H).deces).toMatchObject({ genre: 'suffocation' });
  });
});

describe('mort lente par suffocation hors combat (`finDuRoundDAgonie`)', () => {
  it('sans Destin : le Round écoulé constate le décès par suffocation', () => {
    const p = combattantDeTest({ id: 'p', label: 'Asphyxié', camp: 'groupe', fate: 0, wounds: blessuresDeBase(12, 1) });
    asphyxier(p);
    banc.setState({ mode: 'exploration', battle: null, party: [p], pendingCascade: null, journal: [] });
    banc.getState().laisserPasserLeTemps(TIME_COST.combatRound);
    const mort = banc.getState().party.find((c) => c.id === 'p')!;
    expect([mort.dead, mort.deces]).toEqual([true, expect.objectContaining({ genre: 'suffocation' })]);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'mort')).toEqual([{ genre: 'mort', cible: 'p', camp: 'groupe', cause: 'suffocation', valeur: -1 }]);
  });
});
