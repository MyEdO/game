/** La Fiche d'une maladie au Codex dit sa Durée, dés ou « jusqu'au traitement ». MSR 53 l.23 ; LDB 20 l.13 */
import { expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { categoryByKey } from './registry';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const maladie = (id: string, duration: MaladieDuBanc['duration']): MaladieDuBanc => ({
  id, type: 'maladies', label: id, desc: 'Maladie témoin.', source, contractDifficulty: 'accessible',
  incubation: { dice: { n: 1, sides: 10, plus: 5 }, unite: 'hours' }, duration, symptoms: [],
});

it('affiche la Durée de chaque maladie de la Fiche', () => {
  const livre = {
    'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
    'maladies.json': [
      maladie('poux-fixture', 'jusquAuTraitement'),
      maladie('autre-fixture', { dice: { n: 1, sides: 10 }, unite: 'days' }),
    ],
  } satisfies LivreDeTest;
  const fiches = categoryByKey('maladies', livre, catalogueDeTest(livre))!.items;
  const duree = (id: string) => fiches.find((i) => i.id === id)?.meta?.find((f) => f.label === 'Durée')?.value;
  expect(duree('poux-fixture')).toBe('jusqu’au traitement');
  expect(duree('autre-fixture')).toBe('1d10 jours');
});
