// MyEdO/game#6461
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { jugerSousCatalogue } from '../catalogue/references';
import { coqueDesPonts } from '../grammaire/carte-ascii';
import { cadreDeLaCoque } from '../grammaire/svg';
import { schema } from './vehicles';

/** Un plan d'épreuve de 2 × 1 cases : une cale à 0,5 m sous la flottaison, un pont à 0,8 m au-dessus. */
const PONTS: [string[], Record<string, number>] = [['+ + +\n a a\n+ + +', '+ + +\n b b\n+ + +'], { a: -0.5, b: 0.8 }];
const dessin = (viewBox: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="M0,0L10,10"/></svg>`;
const juge = (entree: Record<string, unknown>) => () => jugerSousCatalogue(catalogueDuProcessus(), () => schema.parse([{ id: 'x', type: 'vehicles', label: 'Navire d’épreuve', maison: 'navire d’épreuve', ...entree }]));

describe('le dessin de la coque d’un navire à ponts (`vehicles.json › dessins`)', () => {
  it('a pour cadre le losange du plan vu de trois quarts, origine au centre à la flottaison, haussé jusqu’au pont le plus bas au-dessus de la cale', () => {
    expect(coqueDesPonts(PONTS)).toEqual({ w: 2, h: 1, hauteurM: 0.8 });
    expect(cadreDeLaCoque({ w: 2, h: 1, hauteurM: 0.8 })).toEqual({ x: -69, y: -57.5, largeur: 138, hauteur: 92 });
    expect(coqueDesPonts([[PONTS[0][0]], PONTS[1]]), 'un plan d’un seul pont n’a pas de coque').toBeNull();
  });

  it('accepte les dessins S et N au cadre du plan, refuse un dessin hors de ce cadre, un cap manquant, ou des dessins sans ponts', () => {
    const bon = dessin('-69 -57.5 138 92');
    expect(juge({ ponts: PONTS, dessins: { S: bon, N: bon } })).not.toThrow();
    expect(juge({ ponts: PONTS, dessins: { S: bon, N: dessin('-90 -200 180 220') } })).toThrow(/cap N porte le viewBox « -90 -200 180 220 », « -69 -57.5 138 92 » attendu/);
    expect(juge({ ponts: PONTS, dessins: { S: bon } })).toThrow(/dessins/);
    expect(juge({ dessins: { S: bon, N: bon } })).toThrow(/sans ponts/);
  });
});
