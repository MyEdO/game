import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest } from './dice.testkit';
import { avecSequelles, reinjuryBleed, removeSurgicalTrauma, stampCriticalEscalation, type SequelleNeuve } from './trauma';

/** CRB 038 l.163+166+169+190 */
it('la chirurgie ferme une seule plaie, l’absorption des Dégâts ne protège pas de la réouverture artérielle', () => {
  const cat = composer({}, { coeur: '5e', regles: {} });
  const c = combattantDeTest();
  const poses: SequelleNeuve[] = [];
  for (const sur of ['degats', 'blessures'] as const) {
    stampCriticalEscalation(poses, { bleedOnReinjury: { label: sur, amount: sur === 'degats' ? 2 : 1, sur } },
      'corps', c, desDuTest, undefined, undefined, cat);
  }
  c.traumas = avecSequelles([], poses);
  expect(reinjuryBleed(c, 'jambeG', { degats: 7, blessures: 2 })).toBe(0);
  expect(reinjuryBleed(c, 'corps', { degats: 0, blessures: 0 })).toBe(0);
  expect(reinjuryBleed(c, 'corps', { degats: 7, blessures: 0 })).toBe(2);
  expect(reinjuryBleed(c, 'corps', { degats: 7, blessures: 1 })).toBe(3);
  removeSurgicalTrauma(c, c.traumas[0].uid);
  expect(reinjuryBleed(c, 'corps', { degats: 7, blessures: 0 })).toBe(0);
  expect(reinjuryBleed(c, 'corps', { degats: 7, blessures: 1 })).toBe(1);
});
