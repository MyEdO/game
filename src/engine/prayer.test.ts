import { describe, it, expect } from 'vitest';
import { discreetPrayerDifficulty } from './prayer';

describe('« Prêchez ma sœur ! » — Prière discrète (LDB 40 l.42)', () => {
  it('à voix haute : Difficulté inchangée', () => {
    expect(discreetPrayerDifficulty('intermediaire', false)).toBe('intermediaire');
  });
  it('murmurée : un cran plus difficile', () => {
    expect(discreetPrayerDifficulty('intermediaire', true)).toBe('complexe');
    expect(discreetPrayerDifficulty('accessible', true)).toBe('intermediaire');
    expect(discreetPrayerDifficulty('difficile', true)).toBe('tresDifficile');
  });
  it('bornée à la Difficulté la plus dure', () => {
    expect(discreetPrayerDifficulty('impossible', true)).toBe('impossible');
  });
});
