/** Le barème d'Artisanat d'un catalogue de fixture (`regles.json › bareme-d-artisanat`). */
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { AVAILABILITIES } from './types';
import { tableTotale } from '../lib/tableTotale';

export const BAREME_DE_TEST: NonNullable<LivreDeTest['regles.json']>[number] = {
  id: 'bareme-d-artisanat', type: 'regles', label: 'Barème de test', source: { book: 'livre-de-test', page: 1 },
  artisanat: {
    gammes: [{ gamme: 'bronze', dr: 4 }, { gamme: 'argent', dr: 8 }, { gamme: 'or', dr: 12 }],
    difficulties: tableTotale(AVAILABILITIES, (d) => (d === 'rare' ? 'complexe' : 'accessible')),
    drParAtout: 3,
    partDuPrix: 50,
  },
};
