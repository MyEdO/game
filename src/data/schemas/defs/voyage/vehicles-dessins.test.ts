// MyEdO/game#6461, MyEdO/game#6491
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { jugerSousCatalogue } from '../../catalogue/references';
import { coqueDesPonts } from '../../grammaire/carte-ascii';
import { cadreDeLaCoque, cadreDeLEmpreinte } from '../../grammaire/svg';
import { schema } from './vehicles';

/** Un plan d'épreuve de 2 × 1 cases : une cale à 0,5 m sous la flottaison, un pont à 0,8 m au-dessus. */
const PONTS: [string[], Record<string, number>] = [['+ + +\n a a\n+ + +', '+ + +\n b b\n+ + +'], { a: -0.5, b: 0.8 }];
const dessin = (viewBox: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><path d="M0,0L10,10"/></svg>`;
const juge = (entree: Record<string, unknown>) => () => jugerSousCatalogue(catalogueDuProcessus(), () => schema.parse([{ id: 'x', type: 'vehicles', label: 'Navire d’épreuve', maison: 'navire d’épreuve', source: { book: 'livre-de-base', page: 1 }, voies: [{ voie: { id: 'terrestre' } }], ...entree }]));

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

describe('le dessin du véhicule entier (`vehicles.json › vues`)', () => {
  it('a pour cadre celui d’un décor multiplié par l’empreinte, origine au centre de l’empreinte', () => {
    expect(cadreDeLEmpreinte(1)).toEqual({ x: -90, y: -200, largeur: 180, hauteur: 220 });
    expect(cadreDeLEmpreinte(3)).toEqual({ x: -270, y: -600, largeur: 540, hauteur: 660 });
  });

  it('refuse un dessin dont une coordonnée n’est pas un nombre', () => {
    const bon = dessin('-90 -200 180 220');
    expect(juge({ vues: { S: bon, N: bon.replace('M0,0', 'MNaN,NaN') }, sommetDesVues: -120 })).toThrow(/cap N porte « NaN » pour coordonnée/);
  });

  it('accepte les dessins S et N au cadre de son empreinte avec leur sommet, refuse un dessin hors de ce cadre, un cap ou un sommet manquant', () => {
    const [une, deux] = [dessin('-90 -200 180 220'), dessin('-180 -400 360 440')];
    expect(juge({ vues: { S: une, N: une }, sommetDesVues: -120 }), 'sans empreinte déclarée, une case').not.toThrow();
    expect(juge({ hull: { char: { endurance: 30, B: 20 }, bodyShape: 'vehicule', footprint: 2 }, vues: { S: deux, N: deux }, sommetDesVues: -300 })).not.toThrow();
    expect(juge({ hull: { char: { endurance: 30, B: 20 }, bodyShape: 'vehicule', footprint: 2 }, vues: { S: deux, N: une }, sommetDesVues: -300 })).toThrow(/cap N porte le viewBox « -90 -200 180 220 », « -180 -400 360 440 » attendu/);
    expect(juge({ vues: { N: une }, sommetDesVues: -120 })).toThrow(/vues/);
    expect(juge({ vues: { S: une, N: une } })).toThrow(/sommet/);
    expect(juge({ sommetDesVues: -120 })).toThrow(/sommet/);
  });
});
