import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { blesseDeTest } from './combattantDeTest.testkit';
import { endOfRound, hasCondition, suffoquerDesLaPose } from './conditions';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';

/** LDB 18 l.344-346 ; CRB 037 l.51 ; CRB 038 l.154 */
describe.each(['4e', '5e'] as const)('Suffocation en Rounds au cœur %s', (coeur) => {
  const catalogue = composer(LIVRE_D_EXPOSITION, { coeur, regles: {} });
  const contexte = { catalogue, idNeuf: idsDeTest, auteurId: null, label: 'Souffle' };
  it('un seul Round agit puis expire, même dans un contexte plus long', () => {
    const h = blesseDeTest(3, { camp: 'groupe', ...(coeur === '5e' ? { progression: coeur } : {}) });
    applyOps(h, [{ op: 'suffocate', durationRounds: 1 }], { ...contexte, defaultDurationRounds: 5 });
    expect(h.wounds.current).toBe(3);
    const fin = () => endOfRound(h, idsDeTest, undefined, catalogue);
    expect(fin().echus).toMatchObject([{ suffocates: true }]);
    expect(h.wounds.current).toBe(2);
    fin();
    expect(h.wounds.current).toBe(2);
  });

  it('les sources simultanées causent une seule perte par Round et zéro PB fait perdre connaissance', () => {
    const h = blesseDeTest(2, { camp: 'groupe', ...(coeur === '5e' ? { progression: coeur } : {}), characteristics: { endurance: 30 } });
    applyOps(h, [{ op: 'suffocate', durationRounds: 1 }, { op: 'suffocate' }], { ...contexte, defaultDurationRounds: 2 });
    const fin = () => endOfRound(h, idsDeTest, undefined, catalogue);
    fin();
    expect(h.wounds.current).toBe(1);
    fin();
    expect(h.wounds.current).toBe(0);
    expect(hasCondition(h, 'inconscient', catalogue)).toBe(true);
    expect(h.suffocationCountdown).toBe(3);
    fin();
    expect(h.suffocationCountdown).toBeUndefined();
  });

  it('posée après le décompte du Round, elle le joue, une fois, et se renouvelle sans se doubler (VDM 09 l.300)', () => {
    const h = blesseDeTest(2, { camp: 'groupe', ...(coeur === '5e' ? { progression: coeur } : {}), characteristics: { endurance: 30 } });
    const pertes = [true, true, true, true, false].map((dedans) => {
      endOfRound(h, idsDeTest, undefined, catalogue);
      suffoquerDesLaPose([h], catalogue, () => { if (dedans) applyOps(h, [{ op: 'suffocate', durationRounds: 1 }], contexte); });
      return [h.wounds.current, h.suffocationCountdown];
    });
    expect(pertes).toEqual([[1, undefined], [0, 3], [0, 2], [0, 1], [0, undefined]]);
  });
});
