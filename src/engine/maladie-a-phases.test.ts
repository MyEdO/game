import { enJours, auxDes, ecouler } from './maladie.testkit';
/**
 * LA MALADIE À PHASES : au terme de sa Durée, ses symptômes cèdent la place à ceux de la phase suivante de `suite`, pour
 * la durée tirée de cette phase, dans l'ordre ; au terme de la dernière, elle guérit. Lustria 79 l.17-19
 *
 * Maladie et symptômes DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { contractDisease, type PorteurDeMaladies } from './disease';
import { MINUTES_PER_DAY } from './clock';
import { desEnSuite } from './dice.testkit';
import { fixtureText } from '../i18n/fixtureText';

const vide = catalogueDeTest({});
const symptome = (id: string) => idDeFixtureSousCatalogue('symptome', id, undefined, vide);
const [NAUSEE, FIEVRE, MALAISE] = ['nausee', 'fievre', 'malaise'].map(symptome);
const A_PHASES = 'maladie-a-phases-de-fixture';
const catalogue = catalogueDeTest({
  'maladies.json': [{
    id: A_PHASES, type: 'maladies', label: 'Maladie à phases de fixture', source: { book: 'lustria', page: 186 },
    contractDifficulty: 'facile', incubation: { dice: { n: 2, sides: 10 }, unite: 'minutes' },
    duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [{ symptom: NAUSEE }],
    suite: [
      { duration: { dice: { n: 2, sides: 10 }, unite: 'hours' }, symptoms: [FIEVRE] },
      { duration: { dice: { n: 2, sides: 10 }, unite: 'days' }, symptoms: [MALAISE] },
    ],
  }],
});

describe('la maladie à phases (Lustria 79 l.17-19)', () => {
  it('Nausée pour sa Durée, puis Fièvre pour 2d10 heures, puis Malaise pour 2d10 jours, puis guérison', () => {
    const porteur: PorteurDeMaladies = { id: 'porteur', label: fixtureText('Porteur'), camp: 'groupe', diseases: [] };
    porteur.diseases = [contractDisease(A_PHASES, { incubation: 'instant', duration: enJours(1) }, catalogue)!];
    const etat = () => (porteur.diseases ?? []).map((d) => [d.symptoms.map((s) => s.symptom), d.minutesLeft]);
    const releves = [etat()];
    ecouler(porteur, MINUTES_PER_DAY, auxDes(desEnSuite([3, 4]), catalogue), catalogue);
    releves.push(etat());
    ecouler(porteur, 7 * 60, auxDes(desEnSuite([1, 1]), catalogue), catalogue);
    releves.push(etat());
    ecouler(porteur, 2 * MINUTES_PER_DAY, auxDes(desEnSuite([]), catalogue), catalogue);
    releves.push(etat());
    expect(releves).toEqual([
      [[[NAUSEE], MINUTES_PER_DAY]],
      [[[FIEVRE], 7 * 60]],
      [[[MALAISE], 2 * MINUTES_PER_DAY]],
      [],
    ]);
  });
});
