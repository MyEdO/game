import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects, fireScheduledEffects } from './effets/effets';
import { flowFromEffects } from './monde/flow';
import { createHero } from '../engine/character';
import { scheduleAt, dayIndex, toDate, fromDate, MINUTES_PER_DAY, minutesUntilNext } from '../engine/clock';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #668 — extension de `delayedEffect`/`setObjective` au JOUR/DATE ABSOLU (`ScheduleSpec`,
 * résolveur UNIQUE `scheduleAt`, engine/clock). Câblage bout-en-bout par le banc du noyau (patron
 * `src/noyau/bomb-vertical-slice.hors-store.test.ts`, seul cas déjà établi pour `delayedEffect`).
 */
describe('scheduleAt — résolveur ScheduleSpec (engine/clock)', () => {
  it('atDate : résout via fromDate (date impériale absolue)', () => {
    const now = 12345;
    const spec = { atDate: { jour: { mois: 'pflugzeit', jour: 10 }, heure: 9, minute: 30 } };
    const y = toDate(now).annee;
    expect(scheduleAt(now, spec)).toBe(fromDate({ annee: y, mois: 'pflugzeit', jour: 10, heure: 9, minute: 30 }));
  });

  it('afterDays : J+N à atHour:atMinute (défaut minuit)', () => {
    const now = 5 * MINUTES_PER_DAY + 10 * 60; // jour 5, 10:00
    expect(scheduleAt(now, { afterDays: 3, atHour: 0 })).toBe((dayIndex(now) + 3) * MINUTES_PER_DAY);
    expect(scheduleAt(now, { afterDays: 3 })).toBe((dayIndex(now) + 3) * MINUTES_PER_DAY); // défaut minuit
    expect(scheduleAt(now, { afterDays: 2, atHour: 14, atMinute: 30 })).toBe((dayIndex(now) + 2) * MINUTES_PER_DAY + 14 * 60 + 30);
  });

  it('afterMinutes seul : compte à rebours relatif inchangé', () => {
    expect(scheduleAt(1000, { afterMinutes: 60 })).toBe(1060);
    expect(scheduleAt(1000, { afterMinutes: 0 })).toBe(1000);
  });

  it('atHour/atMinute seuls : prochaine occurrence de l’heure du jour inchangée', () => {
    const now = 20 * 60; // 20:00
    expect(scheduleAt(now, { atHour: 22, atMinute: 45 })).toBe(now + minutesUntilNext(now, 22 * 60 + 45));
  });
});

describe('delayedEffect — échéance en JOURS via le store réel', () => {
  beforeEach(() => banc.setState({ battle: null, flags: {}, scheduledEffects: [], gameTime: 5 * MINUTES_PER_DAY + 8 * 60 }));

  function lonePartyAt(wounds: number) {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    poserLesBlessures(h, blessuresDeBase(wounds, wounds, h));
    banc.setState({ party: [h] });
    return h;
  }

  it('afterDays:3, atHour:0 : le flag n’est posé qu’une fois le bon JOUR franchi', () => {
    lonePartyAt(30);
    const now = banc.getState().gameTime;
    const rite: Effect = { type: 'delayedEffect', afterDays: 3, atHour: 0, flow: flowFromEffects([{ type: 'setFlag', flag: 'rituel' }]) };
    applyEffects(banc.getState, banc.setState, [rite]);
    const executeAt = (dayIndex(now) + 3) * MINUTES_PER_DAY;
    expect(banc.getState().scheduledEffects[0].executeAt).toBe(executeAt);

    // Avant l'échéance : le jour J+2 ne déclenche rien.
    banc.getState().avancerLeTemps(executeAt - now - 60);
    fireScheduledEffects(banc.getState, banc.setState);
    expect(banc.getState().flags.rituel).toBeUndefined();
    expect(banc.getState().scheduledEffects).toHaveLength(1);

    // Franchissement du jour cible : le flag est posé.
    banc.getState().avancerLeTemps(60);
    expect(banc.getState().gameTime).toBe(executeAt);
    expect(banc.getState().flags.rituel).toBe(true);
    expect(banc.getState().scheduledEffects).toHaveLength(0);
  });

  it('#668 — `avancerLHorloge`, sans le reste d’`avancerLeTemps`, tire la minuterie', () => {
    lonePartyAt(30);
    const now = banc.getState().gameTime;
    const rite: Effect = { type: 'delayedEffect', afterDays: 2, atHour: 0, flow: flowFromEffects([{ type: 'setFlag', flag: 'x' }]) };
    applyEffects(banc.getState, banc.setState, [rite]);
    const executeAt = (dayIndex(now) + 2) * MINUTES_PER_DAY;

    banc.getState().avancerLHorloge(executeAt - now);
    expect(banc.getState().gameTime).toBe(executeAt);

    expect(banc.getState().flags.x).toBe(true);
    expect(banc.getState().scheduledEffects).toHaveLength(0);
  });
});

describe('setObjective — échéance posée sur Objective.deadline (#668)', () => {
  beforeEach(() => banc.setState({ battle: null, flags: {}, objectives: [], gameTime: 5 * MINUTES_PER_DAY + 8 * 60 }));

  it('afterDays:2, atHour:0 : pose deadline = (dayIndex(now)+2)*1440', () => {
    const now = banc.getState().gameTime;
    const eff: Effect = { type: 'setObjective', id: 'obj', titre: 'Retrouver le Grimm', desc: 'Retrouver le Grimm', afterDays: 2, atHour: 0 };
    applyEffects(banc.getState, banc.setState, [eff]);
    const obj = banc.getState().objectives.find((o) => o.id === 'obj');
    expect(obj?.deadline).toBe((dayIndex(now) + 2) * MINUTES_PER_DAY);
  });

  it('sans ScheduleSpec : deadline reste undefined (compat #668)', () => {
    const eff: Effect = { type: 'setObjective', id: 'obj2', titre: 'Sans échéance', desc: 'Sans échéance' };
    applyEffects(banc.getState, banc.setState, [eff]);
    const obj = banc.getState().objectives.find((o) => o.id === 'obj2');
    expect(obj?.deadline).toBeUndefined();
  });
});

describe('effets de temps sous le catalogue de la partie', () => {
  const source = { book: 'livre-du-banc', page: 1 } as const;

  it('refuse une phase absente du catalogue sans avancer l’horloge', () => {
    const catalogue = catalogueDeTest({
      'calendarPhases.json': [
        { id: 'soir', type: 'calendarPhases', label: 'Soir du banc', seuil: 1170, icon: 'temps/aube', source },
      ],
    });
    const get: Banc['getState'] = () => ({ ...banc.getState(), catalogue });
    banc.setState({ battle: null, gameTime: 200 });

    expect(() => applyEffects(get, banc.setState, [{ type: 'setTime', phase: 'aube' }]))
      .toThrow(/phase d'ancre « aube ».*ids présents : soir/);
    expect(banc.getState().gameTime).toBe(200);
  });

  it.each([
    { joursDuPremierMois: 3, aube: 350, executeAt: 4 * MINUTES_PER_DAY + 555 },
    { joursDuPremierMois: 5, aube: 430, executeAt: 6 * MINUTES_PER_DAY + 555 },
  ])('lit un premier mois de $joursDuPremierMois jours et une aube à $aube minutes', ({ joursDuPremierMois, aube, executeAt }) => {
    const catalogue = catalogueDeTest({
      'calendarMonths.json': [
        { id: 'gel', type: 'calendarMonths', label: 'Gel', jours: joursDuPremierMois, source },
        { id: 'pluie', type: 'calendarMonths', label: 'Pluie', jours: 6, source },
      ],
      'calendarWeekdays.json': [
        { id: 'foire', type: 'calendarWeekdays', label: 'Foire', source },
      ],
      'calendarPhases.json': [
        { id: 'aube', type: 'calendarPhases', label: 'Aube du banc', seuil: aube, icon: 'temps/aube', source },
      ],
    });
    const get: Banc['getState'] = () => ({ ...banc.getState(), catalogue });
    const atDate = { jour: { mois: 'pluie', jour: 2 }, heure: 9, minute: 15 };
    banc.setState({
      battle: null, gameTime: 200, objectives: [], scheduledEffects: [],
      party: [combattantDeTest({ id: 'voyageur', camp: 'groupe' })],
    });

    applyEffects(get, banc.setState, [
      { type: 'setTime', phase: 'aube' },
      { type: 'delayedEffect', atDate, flow: flowFromEffects([{ type: 'setFlag', flag: 'rituel' }]) },
      { type: 'setObjective', id: 'rituel', titre: 'Accomplir le rituel', desc: 'Accomplir le rituel', atDate },
    ]);

    const etat = banc.getState();
    expect(etat.gameTime).toBe(aube);
    expect(etat.scheduledEffects.map((e) => e.executeAt)).toEqual([executeAt]);
    expect(etat.objectives).toMatchObject([{ id: 'rituel', deadline: executeAt }]);
  });
});
