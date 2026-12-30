// MyEdO/game#6522
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { jugerSousCatalogue } from '../../catalogue/references';
import { schema } from './siege-engines';

const dessin = (viewBox: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="M0,0L10,10"/></svg>`;
/** Un engin d'épreuve à qui `entree` donne ses dessins. */
const juge = (entree: Record<string, unknown>) => () => jugerSousCatalogue(catalogueDuProcessus(), () => schema.parse([{
  id: 'x', type: 'siege-engines', label: 'Engin d’épreuve', categorie: 'distance', subType: { id: 'armes-de-siege' }, weaponGroup: { id: 'arbalete' },
  carcasse: { id: 'charrette' }, availability: 'limitee', reach: null, range: 150, damage: { plusBF: false, flat: 12 }, qualities: [], price: { gold: 30, silver: 0, brass: 0 },
  source: { book: 'aux-armes', page: 122 }, ...entree,
}]));

describe('le dessin de l’engin de siège entier (`siege-engines.json › vues`)', () => {
  it('accepte les dessins S et N au cadre de son empreinte au sol (`siegeFootprint`) avec leur sommet, refuse un dessin hors de ce cadre ou un sommet manquant', () => {
    const [une, deux] = [dessin('-90 -200 180 220'), dessin('-180 -400 360 440')];
    expect(juge({ siegeFootprint: undefined, vues: { S: une, N: une }, sommetDesVues: -120 }), 'sans empreinte déclarée, une case').not.toThrow();
    expect(juge({ siegeFootprint: 2, vues: { S: deux, N: deux }, sommetDesVues: -300 })).not.toThrow();
    expect(juge({ siegeFootprint: 2, vues: { S: deux, N: une }, sommetDesVues: -300 })).toThrow(/cap N porte le viewBox « -90 -200 180 220 », « -180 -400 360 440 » attendu/);
    expect(juge({ siegeFootprint: 2, vues: { S: deux, N: deux } })).toThrow(/sommet/);
  });
});
