/** MDG 81 l.96-110 ; MSRC 40 l.67-76 */
import { marchandisesDe } from './cargo.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { rollSeasonalCargo, tableDesCargaisons } from './cargo';
import { auxDes, deFixe, deSelonLaPlage } from './dice.testkit';
import { facesDuDe, deDeLaTableTiree } from './tables';

const source = { book: 'livre-fixture', page: 1 } as const;
const cargaisons: NonNullable<LivreDeTest['cargoes.json']> = [
  { id: 'cereales', type: 'cargoes', voie: 'mer', label: 'Céréales', price: { printemps: 2, ete: 1, automne: 0.5, hiver: 1 }, source },
  { id: 'armes', type: 'cargoes', voie: 'mer', label: 'Armes', price: { printemps: 6, ete: 5, automne: 4, hiver: 5 }, source },
  { id: 'produits-de-luxe-mer', type: 'cargoes', voie: 'mer', label: 'Produits de luxe', price: { printemps: 25, ete: 25, automne: 25, hiver: 25 }, source },
  { id: 'pieces-detachees-de-navire', type: 'cargoes', voie: 'mer', label: 'Pièces détachées de navire', price: { printemps: 8, ete: 7, automne: 6, hiver: 7 }, source },
];

const tableDeTest: NonNullable<LivreDeTest['cargaisons-aleatoires.json']>[number] = {
  id: 'table-de-fret-du-test',
  type: 'cargaisons-aleatoires',
  label: 'Table de fret du test',
  voie: 'mer',
  saison: 'printemps',
  die: { n: 1, sides: 100 },
  source,
  entries: [
    { id: 'cereales', min: 1, max: 5 },
    { id: 'armes', min: 6, max: 8 },
    { id: 'produits-de-luxe-mer', min: 9, max: 90 },
    { id: 'pieces-detachees-de-navire', min: 91, max: 100 },
  ],
};

const cat = catalogueDeTest({ 'cargoes.json': cargaisons, 'cargaisons-aleatoires.json': [tableDeTest] });

describe('rollSeasonalCargo — la colonne de la voie et de la saison, à son dé', () => {
  it('voie mer, printemps : un jet de 3 rend les Céréales du catalogue de test', () => {
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(3)), cat).id).toBe('cereales');
  });

  it('chaque borne de rangée rend la marchandise de la colonne', () => {
    const { voie, saison, entries } = tableDeTest;
    expect(tableDesCargaisons(voie, saison, cat).id).toBe(tableDeTest.id);
    for (const rangée of entries) {
      expect(rollSeasonalCargo(voie, saison, auxDes(deFixe(rangée.min)), cat).id).toBe(rangée.id);
      expect(rollSeasonalCargo(voie, saison, auxDes(deFixe(rangée.max)), cat).id).toBe(rangée.id);
    }
  });

  it('signale un jet dont la rangée a été retirée par une surcharge', () => {
    const avecTrou = catalogueDeTest({
      'cargoes.json': cargaisons,
      'cargaisons-aleatoires.json': [{ ...tableDeTest, entries: tableDeTest.entries.filter((rangée) => rangée.id !== 'armes') }],
    });
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(6)), cat).id).toBe('armes');
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(5)), avecTrou).id).toBe('cereales');
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(9)), avecTrou).id).toBe('produits-de-luxe-mer');
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(100)), avecTrou).id).toBe('pieces-detachees-de-navire');
    expect(() => rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(6)), avecTrou)).toThrow('[rangée de table] « 6 » introuvable');
  });

  it('le dé lancé est celui du document : la plage tirée finit sur sa face la plus haute', () => {
    const hautes: number[] = [];
    const rng = deSelonLaPlage((_min, max) => (hautes.push(max), max));
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(rng), cat).id).toBe('pieces-detachees-de-navire');
    expect(hautes).toEqual([facesDuDe(deDeLaTableTiree(tableDeTest))]);
  });

  it('lit la colonne et les marchandises sous le même catalogue à chaque tirage', () => {
    const autre = catalogueDeTest({
      'cargoes.json': cargaisons.map((c) => c.id === 'armes' ? { ...c, label: 'Armes du second livre' } : c),
      'cargaisons-aleatoires.json': [{
        ...tableDeTest,
        entries: tableDeTest.entries.map((r) => r.min === 1 ? { ...r, id: 'armes' } : r),
      }],
    });
    const tirer = (catalogue: typeof cat) => rollSeasonalCargo('mer', 'printemps', auxDes(deFixe(3)), catalogue);
    expect(tirer(cat)).toMatchObject({ id: 'cereales', label: 'Céréales' });
    expect(tirer(autre)).toMatchObject({ id: 'armes', label: 'Armes du second livre' });
    expect(tirer(cat)).toMatchObject({ id: 'cereales', label: 'Céréales' });
    const labels = (catalogue: typeof cat) => marchandisesDe('mer', catalogue).map(({ label }) => label);
    expect(labels(cat)).toContain('Armes');
    expect(labels(autre)).toContain('Armes du second livre');
    expect(labels(cat)).toContain('Armes');
  });
});
