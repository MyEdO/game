/** #1667 C-a — le tableau corps ou esprit de la mutation (LDB 19 l.76-81 ; ADE II 02 l.172-177 ; NADJ 15 l.173) :
 *  un document par race du catalogue, chaque race tirée, les rangées d'un document couvrent son dé d'un seul tenant. */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../validate';
import { catalogueDeTest, documentDeRaceDeTest, livreDe } from '../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

const FICHIER = 'mutation-nature.json';
const livre = livreDe(catalogueDuProcessus());
/** Le catalogue de la suite : deux races de fixture, seules au catalogue des races. */
const RACES = ['race-de-fixture-a', 'race-de-fixture-b'];
const cat = catalogueDeTest({ ...livre, 'races.json': RACES.map((id) => documentDeRaceDeTest(id, { book: 'livre-de-base', page: 1 })) });

type Rangee = { id: string; min: number; max: number };
const document = (race: string, entries: Rangee[]) => ({
  id: `nature-${race}`, type: 'mutation-nature', label: race, race, die: { n: 1, sides: 100 }, source: { book: 'livre-de-base', page: 183 }, entries,
});
const moitie: Rangee[] = [{ id: 'physique', min: 1, max: 50 }, { id: 'mentale', min: 51, max: 100 }];
const toutes = () => RACES.map((race) => document(race, moitie));

describe('mutation-nature.json — un document par race du catalogue, son dé couvert', () => {
  it('accepte un document par race, chacun couvrant le d100 d’un seul tenant', () => {
    expect(validateDataset(FICHIER, toutes(), cat)).toBeNull();
  });

  it('REFUSE, en le nommant, un trou entre deux rangées', () => {
    const docs = toutes();
    docs[0] = document(docs[0].race, [{ id: 'physique', min: 1, max: 50 }, { id: 'mentale', min: 52, max: 100 }]);
    expect(validateDataset(FICHIER, docs, cat)).toMatch(/mutation-nature\.json › nature-race-de-fixture-a : les rangées ne couvrent pas le 1d100 d'un seul tenant/);
  });

  it('REFUSE, en la nommant, une race tirée par deux documents', () => {
    const docs = [...toutes(), { ...document('race-de-fixture-b', moitie), id: 'nature-bis' }];
    expect(validateDataset(FICHIER, docs, cat)).toMatch(/nature-bis : la race « race-de-fixture-b » est déjà celle du document « nature-race-de-fixture-b »/);
  });

  it('REFUSE, en la nommant, une race du catalogue qu’aucun document ne tire', () => {
    expect(validateDataset(FICHIER, toutes().filter((d) => d.race !== 'race-de-fixture-b'), cat)).toMatch(/aucun document ne tire la nature de la mutation de la race « race-de-fixture-b »/);
  });

  it('REFUSE, en la nommant, une race absente du catalogue', () => {
    expect(validateDataset(FICHIER, [...toutes(), document('race-absente', moitie)], cat)).toMatch(/race-absente/);
  });

  it('REFUSE, en la nommant, une rangée qui tire un Tableau de Corruption hors des deux natures', () => {
    const docs = toutes();
    docs[0] = document(docs[0].race, [{ id: 'edoc-phys-khorne', min: 1, max: 50 }, { id: 'mentale', min: 51, max: 100 }]);
    expect(validateDataset(FICHIER, docs, cat)).toMatch(/nature-race-de-fixture-a : la rangée 1-50 tire « edoc-phys-khorne », qui n'est pas une nature de mutation/);
  });
});
