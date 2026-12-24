import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { deFixe } from './dice.testkit';
import { ecoulerLeTourDe, tickDurations } from './conditions';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { opsAuxDes } from './opsAuxDes.testkit';
import { avantageDuTest } from './reverseToken';
import { getTestPolicy } from './testPolicy';
import { cibleDuTest } from './tests';
import type { Combatant, ReverseQuery } from './types';

const catalogue = composer({
  ...LIVRE_D_EXPOSITION,
  'skills.json': ['athletisme', 'escalade', 'esquive', 'discretion'].map((id) => ({
    ...LIVRE_D_EXPOSITION['skills.json'][0], id, label: id, characteristic: 'agilite', movement: id !== 'discretion',
  })),
}, { coeur: '5e', regles: {} });
const contexte = { catalogue, idNeuf: idsDeTest, auteurId: 'autre', label: 'Désavantage temporaire' };
const desavantage = { op: 'grantReverseToken', sens: 'desavantage', illimite: true } as const;
const cible = cibleDuTest(30, undefined, 0, getTestPolicy(catalogue));
const solde = (h: Combatant, q: ReverseQuery) => avantageDuTest(h, q, 19, cible, catalogue)?.solde ?? 0;

/** CRB 038 l.179+181+185 */
describe('Désavantage temporaire au cœur 5e', () => {
  it('porte sur toute la famille jusqu’à la fin du Tour du blessé', () => {
    const h = combattantDeTest({ id: 'blesse' });
    applyOps(h, [{ ...desavantage, characteristic: 'agilite', jusquALaFinDuTourDuPorteur: true }], contexte);
    expect(solde(h, { characteristic: 'force' })).toBe(0);
    expect(solde(h, { characteristic: 'agilite' })).toBe(-1);
    ecoulerLeTourDe(h, 'autre', 'tour', catalogue);
    expect(solde(h, { skill: { id: 'discretion' } })).toBe(-1);
    ecoulerLeTourDe(h, h.id, 'tour', catalogue);
    expect(solde(h, { characteristic: 'agilite' })).toBe(0);
  });

  it('ne vise que les Tests de déplacement, avec un décompte indépendant de chaque durée', () => {
    const h = combattantDeTest({ characteristics: { endurance: 30 } });
    const jeton = { ...desavantage, movementOnly: true } as const;
    const de = { dice: { n: 1, sides: 10 } };
    opsAuxDes(h, [
      { ...jeton, durationRounds: { minimum: 1, of: { sum: [de, { times: { of: { bonusOf: 'endurance' }, factor: -1 } }] } } },
      { ...jeton, durationRounds: de },
    ], contexte, deFixe(5));
    expect(solde(h, { skill: { id: 'discretion' } })).toBe(0);
    for (const id of ['athletisme', 'escalade', 'esquive']) expect(solde(h, { skill: { id } })).toBe(-2);
    for (const attendu of [-2, -1, -1, -1, 0]) {
      tickDurations(h, catalogue);
      expect(solde(h, { skill: { id: 'esquive' } })).toBe(attendu);
    }
  });
});
