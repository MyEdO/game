import { describe, it, expect } from 'vitest';
import { conditionSchema } from './mecanique/conditions';
import { prixDuChoixSchema, prixSchema } from './mecanique/valeursDOp';

/** CONTRAT (MyEdO/game#5489) : seul le prix d'un nœud `choix` DÉFINIT une valeur liée (`{tire, de}`, `de` requis), tirée
 *  à la porte au départ du Flow ; le prix des autres porteurs reste sans tirage ; la Condition `money` ne lit qu'un
 *  montant. MDG 79 l.164-166 */
const RANCON = { tire: 'rancon', de: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: 240 } } };
const prix = (brass: unknown) => ({ montant: { brass }, payeur: 'groupe' });
const messages = (r: { error?: { issues: { message: string }[] } }): string[] => (r.error?.issues ?? []).map((i) => i.message);

describe('le prix d’un `choix` définit sa valeur liée', () => {
  it('admet `{tire, de}`, à la racine ou niché, et le rend tel quel', () => {
    for (const brass of [RANCON, { sum: [RANCON, { times: { of: { tailleDuNavire: true }, facteur: 12 } }] }, 240]) {
      expect(prixDuChoixSchema.parse(prix(brass))).toEqual(prix(brass));
    }
  });

  it('refuse la relecture `{tire}` sans définition, et un dé hors de la définition', () => {
    const sansDe = prixDuChoixSchema.safeParse(prix({ tire: 'rancon' }));
    expect([sansDe.success, messages(sansDe).some((m) => m.includes('donne-lui son tirage'))]).toEqual([false, true]);
    expect(prixDuChoixSchema.safeParse(prix({ dice: { n: 2, sides: 10 } })).success).toBe(false);
  });
});

describe('le prix des autres porteurs reste sans tirage', () => {
  it('refuse la valeur liée, et le message nomme `{tire}`', () => {
    const r = prixSchema.safeParse(prix(RANCON));
    expect([r.success, messages(r).some((m) => m.includes('{tire}'))]).toEqual([false, true]);
  });
});

describe('la Condition `money` ne lit qu’un montant', () => {
  it('admet exactement un montant en couronnes, pistoles et sous', () => {
    const montant = { kind: 'money', atLeast: { gold: 1, silver: 2, brass: 3 } };
    expect(conditionSchema.parse(montant)).toEqual(montant);
    expect(conditionSchema.safeParse({ kind: 'money', atLeast: { brass: { tire: 'rancon' } } }).success).toBe(false);
  });
});
