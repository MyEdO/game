import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  ancreDePhase,
  aubeApresNuits,
  campaignStart,
  dawnMinute,
  dayPhase,
  daysPerYear,
  dureeEnJours,
  duskMinute,
  formatImperial,
  formatJourImperial,
  fromDate,
  isNight,
  isTravelDaylight,
  MINUTES_PER_DAY,
  minutesParSemaine,
  minutesUntilNext,
  rangDuMois,
  scheduleAt,
  semainesCompletes,
  termineUneSemaine,
  toDate,
  type ImperialDate,
} from './clock';

const source = { book: 'livre-du-banc', page: 1 } as const;

function calendrier(version: 'A' | 'B') {
  const varianteA = version === 'A';
  const phases = [
    { id: 'nuit', type: 'calendarPhases', label: `Nuit ${version}`, seuil: 1300, icon: 'temps/nuit', source },
    { id: 'crepuscule', type: 'calendarPhases', label: `Crépuscule ${version}`, seuil: varianteA ? 1000 : 1100, icon: 'temps/crepuscule', source },
    { id: 'aube', type: 'calendarPhases', label: `Aube ${version}`, seuil: varianteA ? 350 : 430, icon: 'temps/aube', source },
  ] as const;
  return catalogueDeTest({
    'calendarMonths.json': [
      { id: 'gel', type: 'calendarMonths', label: `Gel ${version}`, jours: varianteA ? 2 : 3, source },
      { id: 'pluie', type: 'calendarMonths', label: `Pluie ${version}`, jours: varianteA ? 3 : 4, source },
    ],
    'calendarIntercalary.json': [
      { id: 'an-neuf', type: 'calendarIntercalary', label: `An neuf ${version}`, afterMonth: -1, source },
      { id: 'fete', type: 'calendarIntercalary', label: `Fête ${version}`, afterMonth: 0, source },
    ],
    'calendarWeekdays.json': (varianteA ? ['atelier', 'foire', 'marche'] : ['atelier', 'foire', 'marche', 'repos'])
      .map((id) => ({ id, type: 'calendarWeekdays' as const, label: `${id} ${version}`, source })),
    'calendarPhases.json': varianteA ? phases : [phases[1], phases[2], phases[0]],
  });
}

const catA = calendrier('A');
const catB = calendrier('B');
const jour = MINUTES_PER_DAY;

describe('calendrier impérial sous catalogue', () => {
  it('dérive l’année, le début de campagne et les semaines de chaque catalogue', () => {
    expect([catA, catB, catA].map((cat) => ({
      annee: daysPerYear(cat),
      debut: campaignStart(cat),
      jours: dureeEnJours({ semaines: 2 }, cat),
      an: dureeEnJours({ ans: 1 }, cat),
      minutes: minutesParSemaine(cat),
      completes: semainesCompletes(7, cat),
      semaineEntiere: termineUneSemaine(6, cat),
    }))).toEqual([
      { annee: 7, debut: 6 * jour + 480, jours: 6, an: 7, minutes: 3 * jour, completes: 2, semaineEntiere: true },
      { annee: 9, debut: 8 * jour + 480, jours: 8, an: 9, minutes: 4 * jour, completes: 1, semaineEntiere: false },
      { annee: 7, debut: 6 * jour + 480, jours: 6, an: 7, minutes: 3 * jour, completes: 2, semaineEntiere: true },
    ]);
  });

  it('convertit la date et les minutes dans les deux sens, y compris avant l’époque', () => {
    for (const cat of [catA, catB, catA]) {
      const retour = (d: ImperialDate): number => fromDate(d.intercalaire
        ? { annee: d.annee, heure: d.heure, minute: d.minute, intercalaire: d.intercalaire.id }
        : { annee: d.annee, heure: d.heure, minute: d.minute, mois: d.mois.index, jour: d.jour }, cat);
      for (const min of [-2 * jour, -1, 0, jour, 3 * jour, 4 * jour, 8 * jour + 90, campaignStart(cat)]) {
        expect(retour(toDate(min, cat))).toBe(min);
      }
    }
  });

  it('place les intercalaires hors mois et enchaîne les jours de semaine de part et d’autre', () => {
    expect(toDate(0, catA)).toEqual({
      annee: 2512, heure: 0, minute: 0, intercalaire: { id: 'an-neuf', nom: 'An neuf A' },
      mois: null, jour: null, semaine: null,
    });
    expect(toDate(2 * jour, catA).semaine).toEqual({ id: 'foire', nom: 'foire A' });
    expect(toDate(3 * jour, catA)).toMatchObject({ intercalaire: { id: 'fete', nom: 'Fête A' }, semaine: null });
    expect(toDate(4 * jour, catA)).toMatchObject({
      mois: { id: 'pluie', nom: 'Pluie A', index: 1 }, jour: 1, semaine: { id: 'marche', nom: 'marche A' },
    });
    expect(toDate(4 * jour, catB)).toMatchObject({ intercalaire: { id: 'fete', nom: 'Fête B' }, semaine: null });
  });

  it('formate les noms et le cycle de la date que porte le catalogue', () => {
    const midi = 4 * jour + 14 * 60 + 30;
    expect(formatImperial(midi, catA)).toBe('1 Pluie A 2512 CI · 14:30');
    expect(formatImperial(midi, catB)).toBe('Fête B 2512 CI · 14:30');
    expect(formatJourImperial(midi, catA)).toBe('marche A · 1 Pluie A 2512 CI');
    expect(formatJourImperial(midi, catB)).toBe('Fête B 2512 CI');
  });

  it('compte les mois d’un rang continu, un jour intercalaire dans le mois qui le précède', () => {
    const base = 2512 * 2;
    const rangs = (cat: typeof catA, jours: number[]) => jours.map((j) => rangDuMois(j * jour, cat) - base);
    expect(rangs(catA, [-1, 0, 1, 2, 3, 4, 6, 7, 8])).toEqual([-1, -1, 0, 0, 0, 1, 1, 1, 2]);
    expect(rangs(catB, [0, 3, 4, 5, 8, 9])).toEqual([-1, 0, 0, 1, 1, 1]);
  });

  it('programme une date absolue dans l’année courante du catalogue', () => {
    const spec = { atDate: { jour: { mois: 1, jour: 2 }, heure: 12, minute: 15 } };
    expect(scheduleAt(8 * jour, spec, catA)).toBe(12 * jour + 12 * 60 + 15);
    expect(scheduleAt(8 * jour, spec, catB)).toBe(6 * jour + 12 * 60 + 15);
  });
});

describe('phases du jour sous catalogue', () => {
  it('résout le palier par son seuil, même avant le premier palier après minuit', () => {
    expect(dayPhase(0, catA)).toEqual({ id: 'nuit', label: 'Nuit A', icon: 'temps/nuit', isNight: true });
    expect(dayPhase(380, catA)).toEqual({ id: 'aube', label: 'Aube A', icon: 'temps/aube', isNight: false });
    expect(dayPhase(380, catB)).toEqual({ id: 'nuit', label: 'Nuit B', icon: 'temps/nuit', isNight: false });
    expect(dayPhase(1000, catA).id).toBe('crepuscule');
    expect(dayPhase(1000, catB).id).toBe('aube');
  });

  it('résout par id les ancres de voyage et l’aube qui clôt le repos', () => {
    expect([catA, catB, catA].map((cat) => [dawnMinute(cat), duskMinute(cat), aubeApresNuits(380, 2, cat)])).toEqual([
      [350, 1000, 2 * jour + 350],
      [430, 1100, jour + 430],
      [350, 1000, 2 * jour + 350],
    ]);
    expect(aubeApresNuits(350, 1, catA)).toBe(jour + 350);
    expect(isTravelDaylight(380, catA)).toBe(true);
    expect(isTravelDaylight(380, catB)).toBe(false);
    expect(isTravelDaylight(1000, catA)).toBe(false);
    expect(isTravelDaylight(1000, catB)).toBe(true);
  });

  it('signale une phase d’ancre absente du catalogue', () => {
    const catalogueSansPhases = catalogueDeTest({});
    expect(() => aubeApresNuits(380, 2, catalogueSansPhases)).toThrow(/phase d'ancre « aube ».*ids présents : \(aucun\)/);
    const phases = [{ id: 'aube', seuil: 350 }, { id: 'soir', seuil: 1200 }];
    expect(ancreDePhase(phases, 'aube')).toBe(350);
    expect(() => ancreDePhase(phases, 'crepuscule')).toThrow(/phase d'ancre « crepuscule ».*ids présents : aube, soir/);
  });

  it('détermine l’obscurité à sa propre frontière', () => {
    expect([0, 299, 300, 1319, 1320].map((minute) => isNight(minute))).toEqual([true, true, false, false, true]);
  });

  it('calcule l’attente jusqu’à une minute du jour, éventuellement le lendemain', () => {
    expect(minutesUntilNext(14 * 60, 22 * 60)).toBe(8 * 60);
    expect(minutesUntilNext(23 * 60, 22 * 60)).toBe(23 * 60);
    expect(minutesUntilNext(22 * 60, 22 * 60)).toBe(0);
  });
});
