import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { blesseDeTest } from './combattantDeTest.testkit';
import { endOfRound, hasCondition } from './conditions';
import { desDuTest } from './dice.testkit';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';

const catalogue = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
const contexte = { catalogue, idNeuf: idsDeTest, rng: desDuTest, auteurId: null, label: 'Souffle' };

/** CRB 037 l.51 ; CRB 038 l.154 */
describe('Suffocation en Rounds au cœur 5e', () => {
  it('un seul Round agit puis expire, même dans un contexte plus long', () => {
    const h = blesseDeTest(3, { kind: 'heros', progression: '5e' });
    applyOps(h, [{ op: 'suffocate', durationRounds: 1 }], { ...contexte, defaultDurationRounds: 5 });
    expect(h.wounds.current).toBe(3);
    const fin = () => endOfRound(h, desDuTest, idsDeTest, undefined, catalogue);
    expect(fin().echus).toMatchObject([{ suffocates: true }]);
    expect(h.wounds.current).toBe(2);
    fin();
    expect(h.wounds.current).toBe(2);
  });

  it('les sources simultanées causent une seule perte par Round et zéro PB fait perdre connaissance', () => {
    const h = blesseDeTest(2, { kind: 'heros', progression: '5e', characteristics: { endurance: 30 } });
    applyOps(h, [{ op: 'suffocate', durationRounds: 1 }, { op: 'suffocate' }], { ...contexte, defaultDurationRounds: 2 });
    const fin = () => endOfRound(h, desDuTest, idsDeTest, undefined, catalogue);
    fin();
    expect(h.wounds.current).toBe(1);
    fin();
    expect(h.wounds.current).toBe(0);
    expect(hasCondition(h, 'inconscient', catalogue)).toBe(true);
    expect(h.suffocationCountdown).toBe(3);
    fin();
    expect(h.suffocationCountdown).toBeUndefined();
  });
});
