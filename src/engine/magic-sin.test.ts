/** Péché et Colère Divine. LDB 40 l.36 */
import { describe, it, expect } from 'vitest';
import { uniteDeLaColere } from './magic';

describe('uniteDeLaColere (LDB 40 l.36)', () => {
  it('dé des unités ≤ Péchés → Colère à ce dé (même logique sur réussite ou échec : le jet seul compte)', () => {
    expect([uniteDeLaColere(42, 3), uniteDeLaColere(33, 3), uniteDeLaColere(61, 3)]).toEqual([2, 3, 1]);
  });

  it('dé des unités > Péchés → pas de Colère', () => {
    expect([uniteDeLaColere(45, 3), uniteDeLaColere(99, 3)]).toEqual([null, null]);
  });

  it('unités 0 (jets en -0 et 00) comptent comme 0 → toujours ≤ Péchés dès 1 Péché', () => {
    expect([uniteDeLaColere(30, 1), uniteDeLaColere(100, 1)]).toEqual([0, 0]);
  });

  it('à 0 Péché, la règle ne mord pas (le risque naît d\'avoir péché — section LDB 40 l.46)', () => {
    expect([uniteDeLaColere(30, 0), uniteDeLaColere(1, 0)]).toEqual([null, null]);
  });
});
