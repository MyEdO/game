import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { schema } from '../../data/schemas/defs/lieux/buildings';
import { buildingFeatures, buildingRoofMaterial, buildingsMeta } from './buildings';

const catalogueVide = catalogueDeTest({});
const toit = { id: idDeFixtureSousCatalogue('material', 'toit-du-banc', 'roof', catalogueVide) };
const plan = { id: idDeFixtureSousCatalogue('material', 'plan-du-banc', 'roof', catalogueVide) };
const ornement = idDeFixtureSousCatalogue('prop', 'cloche-du-banc', undefined, catalogueVide);
const halle = {
  id: 'halle-du-banc',
  type: 'buildings',
  label: 'Halle aux grains',
  maison: 'Bâtiment de test',
  roofMaterial: toit,
  features: [{ id: ornement, anchor: 'ridge' }],
} satisfies NonNullable<LivreDeTest['buildings.json']>[number];
const catA = catalogueDeTest({
  'buildings.json': [halle],
  'props.json': [{
    id: ornement,
    type: 'props',
    label: 'Cloche',
    volume: { capIdentite: 'S', primitives: [] },
  }],
  'materials.json': [
    { ...toit, type: 'materials', label: 'Toit', domain: 'roof', N: '#aaaaaa' },
    { ...plan, type: 'materials', label: 'Plan', domain: 'roof', N: '#bbbbbb' },
    { id: 'relief-du-banc', type: 'materials', label: 'Relief', domain: 'relief', face: '#aaaaaa', foot: '#aaaaaa', shadeDark: 1 },
  ],
});
const catB = catalogueDeTest({ ...livreDe(catA), 'buildings.json': [{
  ...halle, label: 'Marché couvert', roofMaterial: plan, features: [],
}] });

describe('catalogue des bâtiments', () => {
  it('retrouve le libellé, la couverture et les ornements du même id sous chaque catalogue', () => {
    const ref = { id: halle.id };

    expect(buildingsMeta(catA)).toEqual({ [ref.id]: { ...ref, label: 'Halle aux grains' } });
    expect(buildingsMeta(catB)).toEqual({ [ref.id]: { ...ref, label: 'Marché couvert' } });
    expect(buildingsMeta(catA)[ref.id].label).toBe('Halle aux grains');

    expect(buildingRoofMaterial(ref, catA)).toEqual(toit);
    expect(buildingRoofMaterial(ref, catA)).not.toBe(toit);
    expect(buildingRoofMaterial(ref, catB)).toEqual(plan);
    expect(buildingFeatures(ref, catA)).toEqual([{ id: ornement, anchor: 'ridge' }]);
    expect(buildingFeatures(ref, catB)).toEqual([]);
  });

  it('ne prête aucun attribut de bâtiment à une référence absente du catalogue reçu', () => {
    const ref = { id: halle.id };
    expect(buildingsMeta(catalogueVide)).toEqual({});
    expect(buildingRoofMaterial(ref, catalogueVide)).toBeUndefined();
    expect(buildingFeatures(ref, catalogueVide)).toEqual([]);
  });
});

describe('schéma des bâtiments', () => {
  it('admet une couverture du domaine toiture et un ornement du catalogue reçu', () => {
    expect(parserSousCatalogue(schema, [halle], catA).success).toBe(true);
    expect(parserSousCatalogue(schema, [{ ...halle, roofMaterial: plan }], catA).success).toBe(true);
  });

  it.each([
    { valeur: { ...halle, roofMaterial: { id: 'relief-du-banc' } }, chemin: [0, 'roofMaterial'], message: 'relief-du-banc' },
    { valeur: { ...halle, features: [{ id: ornement, anchor: 'toiture' }] }, chemin: [0, 'features', 0, 'anchor'] },
    { valeur: { ...halle, features: [{ id: 'girouette-fantome', anchor: 'ridge' }] }, chemin: [0, 'features', 0, 'id'], message: 'girouette-fantome' },
    { valeur: { ...halle, maison: undefined }, chemin: [0, 'maison'] },
  ])('refuse la valeur de $chemin', ({ valeur, chemin, message }) => {
    const resultat = parserSousCatalogue(schema, [valeur], catA);
    expect(resultat.success).toBe(false);
    const faute = resultat.error!.issues.find((issue) =>
      chemin.every((segment, i) => issue.path[i] === segment),
    );
    expect(faute).toBeDefined();
    if (message) expect(faute?.message).toContain(message);
  });
});
