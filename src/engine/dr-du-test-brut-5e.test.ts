import { expect, it } from 'vitest';
import { sommeDesModificateursDR } from './types';
import { drDuPorteur } from './apportsDeLaFiche';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { drDesTestsBruts } from './porteeDUnTest';
import { echuAHorloge, echoirLesEffets } from './conditions';
import { deFixe } from './dice.testkit';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import type { TestDesigne } from './skills';

const ESQUIVE = { id: 'esquive', type: 'skills', label: 'Esquive', characteristic: 'agilite', acces: 'base', source: { book: 'livre-de-base', page: 1 } } as const;

/** CRB 038 l.159 */
it('un malus d’Agilité brute ne réduit pas la Compétence liée, et se compte une fois avec les autres DR du Test brut', () => {
  const catalogue = composer({ ...LIVRE_D_EXPOSITION, 'skills.json': [...LIVRE_D_EXPOSITION['skills.json'], ESQUIVE] }, { coeur: '5e', regles: {} });
  const h = combattantDeTest();
  const now = 55;
  opsAuxDes(h, [
    { op: 'charDRBonus', characteristic: 'agilite', bonus: -1, testBrut: true, durationDays: { dice: { n: 1, sides: 10 } } },
    { op: 'charDRBonus', characteristic: 'agilite', bonus: 2 },
  ], { now, auteurId: null, label: 'Côtes', idNeuf: idsDeTest, catalogue }, deFixe(4));
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite', skill: { id: 'esquive' } }))).toBe(0);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'endurance' }))).toBe(0);
  const duPorteur = (teste: TestDesigne) => sommeDesModificateursDR(drDuPorteur(h, { teste }, false, {}, catalogue).toute);
  expect([duPorteur({ characteristic: 'agilite' }), duPorteur({ skill: { id: 'esquive' } })]).toEqual([1, 2]);
  const echu = now + 4 * 24 * 60;
  echoirLesEffets(h, echuAHorloge(echu - 1), [], catalogue);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite' }))).toBe(-1);
  echoirLesEffets(h, echuAHorloge(echu), [], catalogue);
  expect(sommeDesModificateursDR(drDesTestsBruts(h, { characteristic: 'agilite' }))).toBe(0);
});
