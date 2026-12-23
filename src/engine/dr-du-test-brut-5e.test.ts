import { expect, it } from 'vitest';
import { sommeDesModificateursDR } from './types';
import { drDuPorteur } from './apportsDeLaFiche';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { drDesTestsBruts, echuAHorloge, echoirLesEffets } from './conditions';
import { deFixe } from './dice.testkit';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps, charDRBonusOf } from './ops';

/** CRB 038 l.159 */
it('un malus d’Agilité brute ne réduit ni la Compétence liée ni deux fois le DR de réussite', () => {
  const catalogue = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
  const h = combattantDeTest();
  const now = 55;
  applyOps(h, [
    { op: 'charDRBonus', characteristic: 'agilite', bonus: -1, testBrut: true, durationDays: { dice: { n: 1, sides: 10 } } },
    { op: 'charDRBonus', characteristic: 'agilite', bonus: 2 },
  ], { now, auteurId: null, label: 'Côtes', rng: deFixe(4), idNeuf: idsDeTest, catalogue });
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite', skill: { id: 'esquive' } }))).toBe(0);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'endurance' }))).toBe(0);
  expect([sommeDesModificateursDR(charDRBonusOf(h, 'agilite', catalogue)), sommeDesModificateursDR(drDuPorteur(h, { teste: { characteristic: 'agilite' } }, false, {}, catalogue).toute)]).toEqual([0, 2]);
  const echu = now + 4 * 24 * 60;
  echoirLesEffets(h, echuAHorloge(echu - 1), [], catalogue);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite' }))).toBe(-1);
  echoirLesEffets(h, echuAHorloge(echu), [], catalogue);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite' }))).toBe(0);
});
