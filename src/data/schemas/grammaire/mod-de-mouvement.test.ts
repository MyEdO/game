/** `moveMod` scindé : formule et échelle par DR sur le canal exécuté, nombre résolu sur le canal passif. LRCC 23 l.467 */
import { describe, it, expect } from 'vitest';
import { gameOpSchema, passifsDe } from './mecanique/declarationsRecursives';

const HATE = { op: 'moveMod', mod: { bonusOf: 'force-mentale' }, parDR: { every: 2, amount: 1 } };

describe('moveMod — exécuté à formule, passif en nombre', () => {
  it('une liste exécutée admet la formule et l’échelle par DR', () => {
    expect(gameOpSchema.safeParse(HATE).success).toBe(true);
  });

  it('une liste passive admet un nombre', () => {
    expect(passifsDe().safeParse([{ op: 'moveMod', mod: -1 }]).success).toBe(true);
  });

  it.each([
    ['une formule', { op: 'moveMod', mod: { bonusOf: 'force-mentale' } }],
    ['une échelle par DR', { op: 'moveMod', mod: 1, parDR: { every: 2, amount: 1 } }],
  ])('une liste passive refuse %s', (_, op) => {
    expect(passifsDe().safeParse([op]).success).toBe(false);
  });
});
