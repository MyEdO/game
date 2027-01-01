/**
 * LA SUSPENSION D'UN OBJET (op `suspendreLObjet`) : tout ce que ses effets donnent se tait puis revient, chiffre, capacité et
 * Blessures, sans toucher un autre effet ni l'effet qui porte la suspension. MSRC 10 l.113
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { effectiveArmourAt, effectiveChar } from './characteristics';
import { combattantDeTest } from './combattantDeTest.testkit';
import { echoirLesEffets, echuAHorloge } from './conditions';
import { testStatePenalty } from './porteeDUnTest';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { charDRBonusOf } from './ops/passifs';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { effetsAgissants } from './suspension';
import { sommeDesModificateursDR, type Combatant } from './types';

const EPEE = { kind: 'objet', id: 'epee' } as const;
const poser = (c: Combatant, ops: GameOp[], jusqua: number, source: { kind: 'objet'; id: string } = EPEE) =>
  applyOps(c, ops, { idNeuf: idsDeTest, auteurId: null, now: 0, defaultUntilTime: jusqua, label: source.id, source });
const releve = (c: Combatant) => ({
  force: effectiveChar(c, 'force'), endurance: effectiveChar(c, 'endurance'), volonte: effectiveChar(c, 'force-mentale'),
  pa: effectiveArmourAt(c, 'corps'), dr: sommeDesModificateursDR(charDRBonusOf(c, 'force-mentale', catalogueDuProcessus())), tests: testStatePenalty(c), max: c.wounds.max,
});

describe('op suspendreLObjet (MSRC 10 l.113)', () => {
  let c: Combatant;
  let nu: ReturnType<typeof releve>;
  beforeEach(() => {
    c = combattantDeTest({ id: 'c', label: 'C', camp: 'groupe' });
    applyOps(c, [], { idNeuf: idsDeTest, auteurId: null });
    nu = releve(c);
    poser(c, [
      { op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'endurance', mod: 10 }, { op: 'charMod', characteristic: 'force-mentale', mod: 10 },
      { op: 'ap', amount: 2 }, { op: 'charDRBonus', characteristic: 'force-mentale', bonus: 1 }, { op: 'testMod', amount: -20 },
    ] as GameOp[], 100);
  });

  it('Caractéristiques, PA, DR, Tests et Blessures se taisent, puis reviennent à l’heure', () => {
    const plein = releve(c);
    expect(plein).toEqual({ force: nu.force + 10, endurance: nu.endurance + 10, volonte: nu.volonte + 10, pa: nu.pa + 2, dr: nu.dr + 1, tests: nu.tests - 20, max: nu.max + 4 });
    poser(c, [{ op: 'suspendreLObjet', origine: { id: 'epee' } } as GameOp], 10);
    expect(releve(c)).toEqual(nu);
    expect(c.wounds.current).toBeLessThanOrEqual(nu.max);
    echoirLesEffets(c, echuAHorloge(10), []);
    expect(releve(c)).toEqual(plein);
  });

  it('l’effet d’un autre objet agit toujours, et l’effet qui suspend, de même source, ne se suspend pas', () => {
    poser(c, [{ op: 'testMod', amount: -5 } as GameOp], 100, { kind: 'objet', id: 'dague' });
    poser(c, [{ op: 'suspendreLObjet', origine: { id: 'epee' } } as GameOp], 10);
    expect(testStatePenalty(c)).toBe(nu.tests - 5);
    expect(effetsAgissants(c).map((e) => !!e.suppressedSource)).toEqual([false, true]);
  });
});
