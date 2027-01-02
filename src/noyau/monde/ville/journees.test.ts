/** La journée d'un habitant, et l'écart qui lui est propre. MyEdO/game#8168 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { validateDataset } from '../../../data/schemas/validate';
import journeesTypes from '../../../data/journees-types.json';
import { fromDate, MINUTES_PER_DAY, toDate } from '../../../engine/clock';
import type { HabitantDeVille } from './gens';
import { momentsDuJour } from './journees';

const CAT = catalogueDuProcessus();
const habitant = (id: string, journees: string[], equipe = 0): HabitantDeVille => ({ id, quartier: 'q', vie: 'v', logis: { local: 'l' }, menage: 'm', journees, equipe, habitudes: {} });
const jourDe = (semaine: string) => Array.from({ length: 9 }, (_, j) => j + 40).find((j) => toDate(j * MINUTES_PER_DAY, CAT).semaine?.id === semaine)!;
const heures = (h: HabitantDeVille, jour: number) => momentsDuJour(h, jour, CAT).map(({ debut, fin, role }) => [debut - jour * MINUTES_PER_DAY, fin - jour * MINUTES_PER_DAY, role]);

describe('La journée d’un habitant', () => {
  it('suit sa journée type, à un écart stable d’au plus vingt minutes', () => {
    const [ada, jour] = [habitant('ada', ['jour']), jourDe('backertag')];
    const [dormir, lever, emploi] = heures(ada, jour), ecart = Number(lever[0]) - 330;
    expect([dormir, lever, emploi]).toEqual([[1290 - 1440 + ecart, 330 + ecart, 'dormir'], [330 + ecart, 390 + ecart, 'logis'], [390 + ecart, 720 + ecart, 'emploi']]);
    const ecarts = Array.from({ length: 200 }, (_, i) => Number(heures(habitant('h' + i, ['jour']), jour).find(([, , role]) => role === 'emploi')![0]) - 390);
    expect([Math.min(...ecarts), Math.max(...ecarts)]).toEqual([-20, 20]);
  });

  it('tient les heures de la relève sans écart, chaque équipe à la sienne', () => {
    const releve = ['releve-du-matin', 'releve-du-soir', 'releve-de-nuit'], jour = jourDe('backertag');
    const emplois = [0, 1, 2].map((equipe) => heures(habitant('garde' + equipe, releve, equipe), jour).filter(([, , role]) => role === 'emploi'));
    expect(emplois).toEqual([[[300, 780, 'emploi']], [[780, 1260, 'emploi']], [[1260, 1740, 'emploi']]]);
  });

  it('vit un jour intercalaire comme un Festag', () => {
    const roles = (jour: number) => heures(habitant('ada', ['jour']), jour).map(([, , role]) => role);
    const intercalaire = fromDate({ annee: 2513, intercalaire: 'mitterfruhl', heure: 0, minute: 0 }, CAT) / MINUTES_PER_DAY;
    expect(toDate(intercalaire * MINUTES_PER_DAY, CAT).intercalaire).not.toBeNull();
    expect(roles(intercalaire)).toEqual(roles(jourDe('festag')));
    expect(roles(intercalaire)).toContain('temple');
    expect(roles(jourDe('wellentag'))).not.toContain('temple');
  });
});

describe('Une journée type', () => {
  const avec = (moments: unknown[]) => validateDataset('journees-types.json', [{ ...journeesTypes[0], moments }], CAT);
  const AU_LIT = { debut: 1200, minutes: 720, role: 'dormir' }, LEVE = { debut: 480, minutes: 720, role: 'logis' };
  it('se refuse trouée, disputée, ou sortie à la bascule', () => {
    expect(validateDataset('journees-types.json', structuredClone(journeesTypes), CAT)).toBeNull();
    expect(avec([AU_LIT, LEVE])).toBeNull();
    expect(avec([AU_LIT, { ...LEVE, minutes: 620 }])).toContain('un trou à 18 h 20');
    expect(avec([AU_LIT, { ...LEVE, minutes: 780 }])).toContain('se disputent');
    expect(avec([AU_LIT, LEVE, { debut: 600, minutes: 100, role: 'jeu', jours: ['festag'] }, { debut: 660, minutes: 60, role: 'temple', jours: ['festag', 'marktag'] }])).toContain('se disputent');
    expect(avec([{ ...AU_LIT, role: 'taverne' }, LEVE])).toContain('Une sortie se tient entre 6 h et 4 h');
    expect(avec([AU_LIT, LEVE, { debut: 1200, minutes: 600, role: 'logis', jours: ['festag'] }])).toContain('finit au plus tard à 5 h');
    expect(avec([AU_LIT, LEVE, { debut: 600, minutes: 60, role: 'jeu', jours: ['lundi'] }])).toContain('lundi');
  });
});
