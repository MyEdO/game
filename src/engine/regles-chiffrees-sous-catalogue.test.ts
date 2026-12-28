import { describe, expect, it } from 'vitest';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ligneDeValeur } from './reglesChiffrees';

const GANTELET = 'retenue-du-gantelet-verrouille';
const RETENUE = 'retenue';

type Rangee = NonNullable<EntreeDuDataset<'regles'>['rangees']>[number];

const rangee = (valeur: number): Rangee => ({
  id: RETENUE, label: 'Retenue', famille: 'circonstance', value: valeur,
});

const catalogueDuGantelet = (rangees: Rangee[]) => catalogueDeTest({
  'regles.json': [{
    id: GANTELET, type: 'regles', label: 'Gantelet verrouillé', desc: '',
    source: { book: 'aux-armes', page: 94 }, rangees,
  }],
});

describe('modificateur de règle sous catalogue', () => {
  it('relit la même rangée dans chacun des deux catalogues', () => {
    const a = catalogueDuGantelet([rangee(-10)]);
    const b = catalogueDuGantelet([rangee(-30)]);

    expect(ligneDeValeur(GANTELET, RETENUE, undefined, a)!.value).toBe(-10);
    expect(ligneDeValeur(GANTELET, RETENUE, undefined, b)!.value).toBe(-30);
    expect(ligneDeValeur(GANTELET, RETENUE, undefined, a)!.value).toBe(-10);
  });
});
