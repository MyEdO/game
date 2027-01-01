/** Les séquelles d'un membre par nature (`sequellesDe`), LDB 18 l.206, l.237, et son buste. */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import type { Trauma } from '../../src/engine/types';
import { createHero } from '../../src/engine/character';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { apparenceDuCombattant } from '../../src/hote/figurinesEnVue';
import { rendre } from './renduDAventure';
import { busteDuMembre, sequellesDe } from './compositionDAventure';
import { buste } from '../pions/figures';

/** Une séquelle de fixture. */
const sequelle = (uid: string, label: string, issue: Pick<Trauma, 'recoveryDays' | 'needsSurgery'> = {}): Trauma => ({ uid, label, location: 'brasG', ...issue });
const de = (traumas: Trauma[]) => sequellesDe(combattantDeTest({ id: 'a', label: 'Ansgar', camp: 'groupe', traumas })).map((s) => [s.label, s.n, s.issue]);

describe('les séquelles d’un membre (#5205)', () => {
  it('une par nature : leur nombre, et la plus longue convalescence, la chirurgie ou la permanence', () => {
    expect(de([sequelle('t1', 'Déchirure', { recoveryDays: 23 }), sequelle('t2', 'Déchirure', { recoveryDays: 10 }), sequelle('t3', 'Fracture', { needsSurgery: true })]))
      .toEqual([['Déchirure', 2, 'repos 23 j'], ['Fracture', 1, 'chirurgie']]);
    expect(de([sequelle('t4', 'Main amputée')])).toEqual([['Main amputée', 1, 'permanente']]);
    expect(de([])).toEqual([]);
  });
});

describe('le buste d’un membre (#6425)', () => {
  it('a au hameau le visage qu’il a au combat, et chacun le sien', () => {
    const membres = Array.from({ length: 8 }, (_, i) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), id: `membre-${i}` }));
    const auHameau = membres.map((c) => rendre(busteDuMembre(c)));
    expect(auHameau).toEqual(membres.map((c) => buste({ ...apparenceDuCombattant(c), id: c.id }, 'groupe')));
    expect(new Set(auHameau).size).toBeGreaterThan(4);
  });
});
