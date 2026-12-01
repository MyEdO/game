import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { marquesDesEtats } from './marquesDesEtats';

const SOURCE = { book: 'livre-de-test', page: 1 };

describe('marquesDesEtats — la marque de chaque État sur son porteur (#3834)', () => {
  it('son nom, sa valeur au-delà d’un, sa teinte, son visuel et son son en boucle', () => {
    const catalogue = catalogueDeTest({
      'etats.json': [
        { id: 'en-flammes', type: 'etats', label: 'En flammes', marqueCouleur: '#ff7a2a', marqueVisuel: 'feu', marqueSon: { id: 'crepitement' }, source: SOURCE },
        { id: 'hemorragique', type: 'etats', label: 'Hémorragique', marqueCouleur: '#d02828', marqueVisuel: 'lueur', source: SOURCE },
      ],
    });
    expect(marquesDesEtats([{ id: 'en-flammes', valeur: 1 }, { id: 'hemorragique', valeur: 3 }], catalogue)).toEqual([
      { id: 'en-flammes', texte: 'En flammes', couleur: '#ff7a2a', visuel: 'feu', son: expect.objectContaining({ id: 'crepitement' }) },
      { id: 'hemorragique', texte: 'Hémorragique 3', couleur: '#d02828', visuel: 'lueur', son: null },
    ]);
  });
});
