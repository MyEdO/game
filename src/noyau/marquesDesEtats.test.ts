import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { marquesDesEtats } from './marquesDesEtats';

const SOURCE = { book: 'livre-de-test', page: 1 };

describe('marquesDesEtats — la marque de chaque État sur son porteur (#3834)', () => {
  it('son nom, sa valeur au-delà d’un, sa teinte, son visuel, la famille de son visuel et son son en boucle, et s’il couche son porteur (#5808)', () => {
    const catalogue = catalogueDeTest({
      'etats.json': [
        { id: 'en-flammes', type: 'etats', label: 'En flammes', marqueCouleur: '#ff7a2a', marqueVisuel: 'feu', marqueSon: { id: 'crepitement' }, source: SOURCE },
        { id: 'hemorragique', type: 'etats', label: 'Hémorragique', marqueCouleur: '#d02828', marqueVisuel: 'saignement', source: SOURCE },
        { id: 'a-terre', type: 'etats', label: 'À terre', couche: true, marqueCouleur: '#b08a5a', source: SOURCE },
      ],
    });
    expect(marquesDesEtats([{ id: 'en-flammes', valeur: 1 }, { id: 'hemorragique', valeur: 3 }, { id: 'a-terre', valeur: 1 }], catalogue)).toEqual([
      { id: 'en-flammes', texte: 'En flammes', couleur: '#ff7a2a', visuel: 'feu', famille: 'flammes', son: expect.objectContaining({ id: 'crepitement' }), couche: false },
      { id: 'hemorragique', texte: 'Hémorragique 3', couleur: '#d02828', visuel: 'saignement', famille: 'marques', son: null, couche: false },
      { id: 'a-terre', texte: 'À terre', couleur: '#b08a5a', visuel: null, famille: null, son: null, couche: true },
    ]);
  });
});
