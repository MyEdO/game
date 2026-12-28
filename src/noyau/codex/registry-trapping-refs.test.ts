import { describe, it, expect } from 'vitest';
import { categoryByKey, codexLookupById } from './registry';
import type { CodexItem, CodexRow } from './fiche';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { bibliothequeDe } from '../../data/schemas/catalogue/catalogue';
import { FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../../engine/milieuxDeTest.testkit';
import { avecDotations } from '../../data/dotations.fixture';

/** Lignes de la section « Niveau N : … » de l'onglet Progression d'une Carrière. */
const levelRows = (item: CodexItem, levelPrefix: string): CodexRow[] => {
  const prog = item.tabs?.find((t) => t.title === 'Progression');
  const section = prog?.sections.find((s) => s.title.startsWith(levelPrefix));
  return section?.rows ?? [];
};

describe('Codex registry — Possessions de Niveau de Carrière : réf STRUCTURÉE, jamais un libellé re-résolu (#904)', () => {
  it('Umbramancien N3 (Gardien Gris) : {id, type: creature} lie le bestiaire, {id} lie les Possessions, la mention « Apprenti » suit les possessions sous sa nature, en pastille NUE', () => {
    const item = categoryByKey('careers')!.items.find((i) => i.id === 'umbramancien')!;
    const rows = levelRows(item, 'Niveau 3');
    expect(rows.length).toBeGreaterThan(0);

    const creatureRow = rows.find((r) => r.t === 'ref' && r.category === 'creatures');
    expect(creatureRow).toMatchObject({ t: 'ref', category: 'creatures', id: 'cheval-de-guerre-leger' });

    const trappingRow = rows.find((r) => r.t === 'ref' && r.category === 'trappings');
    expect(trappingRow).toMatchObject({ t: 'ref', category: 'trappings', id: 'robe-de-sorcier-ordinaire' });

    // La mention se range sous le sous-titre de sa nature, après toutes les possessions.
    const sousTitre = rows.findIndex((r) => r.t === 'sub' && r.label === 'Personnes');
    const apprenti = rows.findIndex((r) => r.t === 'chip' && r.label === 'Apprenti');
    expect(sousTitre).toBeGreaterThan(rows.findIndex((r) => r === trappingRow));
    expect(apprenti).toBe(sousTitre + 1);
    // CONTRAT du titre : ce libellé n'est JAMAIS re-résolu en référence (#904).
    const refSurLibelle = rows.find((r) => r.t === 'ref' && (r.label === 'Apprenti' || r.show === 'Apprenti'));
    expect(refSurLibelle).toBeUndefined();
  });

  it('Bourgeois N3 (Conseiller municipal) : {id, type: vehicle} lie les Véhicules', () => {
    const item = categoryByKey('careers')!.items.find((i) => i.id === 'bourgeois')!;
    const rows = levelRows(item, 'Niveau 3');
    const vehicleRow = rows.find((r) => r.t === 'ref' && r.category === 'vehicles');
    expect(vehicleRow).toMatchObject({ t: 'ref', category: 'vehicles', id: 'diligence' });
  });

  it('{id, type: engin} lie les Engins de siège, au libellé de la fiche canonique (#4143)', () => {
    const rows = avecDotations('artilleur', { niveau: [{ id: 'canon-petit', type: 'engin' }] }, () =>
      levelRows(categoryByKey('careers')!.items.find((i) => i.id === 'artilleur')!, 'Niveau 1'));
    expect(rows.find((r) => r.t === 'ref' && r.category === 'siegeEngines')).toMatchObject({ t: 'ref', category: 'siegeEngines', id: 'canon-petit', label: 'Canon (petit) (AA)', show: 'Canon (petit)' });
  });
});

// DSLF 125 l.16
describe('Codex registry — la fiche d’une Possession dit ses modificateurs passifs, et leur terrain', () => {
  it('le bonus de DR d’une tenue de fixture, borné à deux milieux', () => {
    const cat = catalogueAvec({
      ...LIVRE_DES_MILIEUX,
      'trappings.json': [{
        type: 'trappings', id: 'tenue-de-fixture', label: 'Tenue', accord: 'feminin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' },
        qualities: [], availability: null, price: null, source: { book: 'deft-steps-light-fingers', page: 132 },
        passive: [{ op: 'skillDRBonus', skill: { id: 'discretion' }, milieux: [FORET, PRAIRIE], bonus: 2 }],
      }],
    });
    expect(codexLookupById('trappings', 'tenue-de-fixture', bibliothequeDe(cat), cat)?.sections).toContainEqual(expect.objectContaining({
      title: 'Modificateurs passifs', rows: [expect.objectContaining({ category: 'skills', id: 'discretion', badge: '+2 DR (terrains : Forêt ou Prairie)' })],
    }));
  });
});
