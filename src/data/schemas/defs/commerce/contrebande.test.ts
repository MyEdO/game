/** Les règles de la contrebande et le trafic d'un marché (MyEdO/game#7473). */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { landMarketProfileSchema } from '../../defs-scenes/worldmap';
import { schema } from './contrebande';

const source = { book: 'livre-de-test', page: 1 };
const bien = { cargo: { id: 'drap-de-test' }, nature: { id: 'nature-de-test' } };
const issue = { gagne: { pct: 1 }, perdu: { pct: 0 }, source };
const statut = (id: string, min: number, max: number) => ({ id, min, max, label: id, coutPct: 1, cargaisons: [bien] });
const offre = { statut: { id: 'bas' }, cargaisons: [bien] };
const rumeur = (id: string, min: number, max: number, dit: object) => ({ id, min, max, label: id, ...dit });
const DOC = {
  id: 'contrebande', type: 'contrebande', label: 'Contrebande de test', source,
  natures: [{ id: 'nature-de-test', label: 'Nature', difficulty: 'intermediaire', source }],
  recherche: { facteur: 1, bonusDeCommerce: 1, ragot: 'intermediaire', source },
  generateur: { die: { n: 1, sides: 6 }, source, entries: [statut('bas', 1, 3), statut('haut', 4, 6)] },
  marchandage: { achat: issue, vente: issue },
  charme: { difficulty: 'intermediaire', dr: 1, source },
  foisLePrixDesRumeurs: 1,
  rumeurs: { ragot: 'intermediaire', die: { n: 1, sides: 4 }, source, entries: [rumeur('a', 1, 2, { demande: ['drap-de-test'] }), rumeur('b', 3, 4, { offre })] },
} as const;
const CAT = catalogueDeTest({
  'books.json': [{ id: 'livre-de-test', type: 'books', label: 'Livre de test', abbr: 'LCT', langue: null, folder: null }],
  'cargoes.json': [
    { id: 'drap-de-test', type: 'cargoes', label: 'Drap', voie: 'terre', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source },
    { id: 'algue-de-test', type: 'cargoes', label: 'Algue', voie: 'mer', price: { printemps: 1, ete: 1, automne: 1, hiver: 1 }, source },
  ],
  'contrebande.json': DOC,
} as unknown as Parameters<typeof catalogueDeTest>[0]);

const fautes = (doc: object) => (parserSousCatalogue(schema, { ...DOC, ...doc }, CAT).error?.issues ?? []).map((i) => i.path.join('.'));
const rumeurs = (...entries: object[]) => ({ rumeurs: { ...DOC.rumeurs, entries } });
const generateur = (...entries: object[]) => ({ generateur: { ...DOC.generateur, entries } });
const fautesDuMarche = (...trafic: object[]) => (parserSousCatalogue(landMarketProfileSchema, { produits: [], trafic }, CAT).error?.issues ?? []).map((i) => i.path.join('.'));

describe('les règles de la contrebande (`contrebande.json`)', () => {
  it('les statuts et les rumeurs couvrent leur dé d’un seul tenant', () => {
    expect(fautes({})).toEqual([]);
    expect(fautes(generateur(statut('bas', 1, 3), statut('haut', 5, 6)))).toEqual(['generateur.entries']);
    expect(fautes(rumeurs(rumeur('a', 1, 3, { demande: ['drap-de-test'] })))).toEqual(['rumeurs.entries']);
  });

  it('une rumeur dit une demande, une offre, ou les deux', () => {
    const b = DOC.rumeurs.entries[1];
    expect(fautes(rumeurs(rumeur('a', 1, 2, {}), b))).toEqual(['rumeurs.entries.0.demande']);
    expect(fautes(rumeurs(rumeur('a', 1, 2, { demande: ['drap-de-test'], offre }), b))).toEqual([]);
  });

  it('une cargaison désigne un bien terrestre et une nature déclarée', () => {
    const avec = (b: object) => fautes(generateur({ ...statut('bas', 1, 3), cargaisons: [b] }, statut('haut', 4, 6)));
    expect(avec({ ...bien, nature: { id: 'nature-absente' } })).toEqual(['generateur.entries.0.cargaisons.0.nature.id']);
    expect(avec({ ...bien, cargo: { id: 'algue-de-test' } })).toEqual(['generateur.entries.0.cargaisons.0.cargo.id']);
  });
});

describe('le trafic d’un marché (`landMarketProfileSchema.trafic`)', () => {
  it('chaque statut, déclaré, y paraît au plus une fois', () => {
    const trafic = (id: string) => ({ statut: { id }, cargaisons: [bien] });
    expect(fautesDuMarche(trafic('bas'), trafic('haut'))).toEqual([]);
    expect(fautesDuMarche(trafic('bas'), trafic('bas'))).toHaveLength(1);
    expect(fautesDuMarche(trafic('absent'))).toEqual(['trafic.0.statut.id']);
  });
});
