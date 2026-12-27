import { describe, it, expect } from 'vitest';
import type { SpellDuration } from './spellDuration';
import { formatSpellDuration } from './spellRangeFormat';

describe('spellRangeFormat — affichage DÉRIVÉ de la Durée', () => {
  const ds: [SpellDuration, string][] = [
    [{ kind: 'instant' }, 'Instantané'],
    [{ kind: 'rounds', value: { bonusOf: 'force-mentale' } }, '(Bonus de Force Mentale) Rounds'],
    [{ kind: 'clock', value: 1, unite: 'hours' }, '1 heure'],
    [{ kind: 'clock', value: { charOf: 'force-mentale' }, unite: 'minutes' }, '(Force Mentale) minutes'],
    [{ kind: 'clock', value: 1, de: { n: 1, sides: 10 }, unite: 'hours' }, '1d10 heures'],
    [{ kind: 'clock', value: { charOf: 'force-mentale' }, de: { n: 1, sides: 10 }, unite: 'minutes' }, '(Force Mentale) × 1d10 minutes'],
    [{ kind: 'untilDawn' }, "Jusqu'au lever du soleil"],
  ];
  for (const [d, prose] of ds) it(JSON.stringify(d), () => expect(formatSpellDuration(d)).toBe(prose));

  it('le marqueur « + » de fin de Durée (LDB 47 l.311, #543) s’affiche', () => {
    expect(formatSpellDuration({ kind: 'rounds', value: { bonusOf: 'force-mentale' }, plus: true })).toBe('(Bonus de Force Mentale) Rounds +');
    expect(formatSpellDuration({ kind: 'clock', value: { bonusOf: 'force-mentale' }, unite: 'minutes', plus: true })).toBe('(Bonus de Force Mentale) minutes +');
  });
});
