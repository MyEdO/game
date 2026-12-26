/** Les séquelles d'un membre par nature (`sequellesDe`). LDB 18 l.208, l.239 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import type { Trauma } from '../../src/engine/types';
import { sequellesDe } from './compositionDAventure';

/** Une séquelle de fixture. */
const sequelle = (uid: string, label: string, issue: Pick<Trauma, 'recoveryDays' | 'needsSurgery'> = {}): Trauma => ({ uid, label, location: 'brasG', ...issue });
const de = (traumas: Trauma[]) => sequellesDe(combattantDeTest({ id: 'a', label: 'Ansgar', kind: 'heros', traumas })).map((s) => [s.label, s.n, s.issue]);

describe('les séquelles d’un membre (#5205)', () => {
  it('une par nature : leur nombre, et la plus longue convalescence, la chirurgie ou la permanence', () => {
    expect(de([sequelle('t1', 'Déchirure', { recoveryDays: 23 }), sequelle('t2', 'Déchirure', { recoveryDays: 10 }), sequelle('t3', 'Fracture', { needsSurgery: true })]))
      .toEqual([['Déchirure', 2, 'repos 23 j'], ['Fracture', 1, 'chirurgie']]);
    expect(de([sequelle('t4', 'Main amputée')])).toEqual([['Main amputée', 1, 'permanente']]);
    expect(de([])).toEqual([]);
  });
});
