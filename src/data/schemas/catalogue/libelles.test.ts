import { describe, it, expect } from 'vitest';
import type { Sexe } from '../grammaire/valeurs/apparence';
import { catalogueDeTest, idDeFixtureSousCatalogue } from './catalogueDeTest.testkit';
import { dataLabel } from '../dataLabel';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { rangeesNommees } from './effectTables';
import { libelleDe } from './catalogue';
import { careerLabelFor, displayLabelForSex, entryKey, groupLabel, refLabel } from './libelles';

const CAT_VIDE = catalogueDeTest({});

describe('libellés de carrière', () => {
  it('careerLabelFor accorde le libellé de la carrière du catalogue passé', () => {
    const career = 'carriere-du-livre-de-test';
    const classe = { id: idDeFixtureSousCatalogue('classe', 'classe-du-livre-de-test', undefined, CAT_VIDE) };
    const source = { book: idDeFixtureSousCatalogue('book', 'livre-de-test', undefined, CAT_VIDE), page: 1 };
    const creatureId = 'creature-du-livre-de-test';
    const species = idDeFixtureSousCatalogue('species', 'espece-du-livre-de-test', undefined, CAT_VIDE);
    const catalogueAvecCarriere = (label: string, labelF: string, sex: Sexe) => catalogueDeTest({
      'careers.json': [{ id: career, type: 'careers', class: classe, label, labelF, desc: 'Carrière du livre de test.', source }],
      'creatures.json': [{
        id: creatureId, type: 'creatures', label: 'Créature du livre de test', source, titre: null, folder: null,
        char: {}, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species, sex },
      }],
    });
    const a = catalogueAvecCarriere('Lecteur', 'Lectrice', 'F');
    const b = catalogueAvecCarriere('Rédacteur', 'Rédactrice', 'M');
    const porteur = { career, creatureId };
    expect(careerLabelFor(porteur, a)).toBe('Lectrice');
    expect(careerLabelFor(porteur, b)).toBe('Rédacteur');
    expect(careerLabelFor(porteur, a)).toBe('Lectrice');
    expect(careerLabelFor({ ...porteur, appearanceOverride: { sex: 'M' } }, a)).toBe('Lecteur');
    expect(careerLabelFor({ ...porteur, appearanceOverride: { sex: 'M' }, appearance: { sex: 'F' } }, a)).toBe('Lectrice');
    expect(careerLabelFor({ career }, a)).toBe('Lecteur');
    expect(careerLabelFor({}, a)).toBe('');
    const niveau = { carriere: { id: career }, niveau: 2 };
    expect(entryKey({ ...niveau, label: 'Archiviste' }, a)).toBe('Lecteur · N2 Archiviste');
    expect(entryKey(niveau, b)).toBe('Rédacteur · N2');
  });

  it('displayLabelForSex : accord d’un niveau de carrière', () => {
    expect(displayLabelForSex('F', 'Sergent', 'Sergente')).toBe('Sergente');
    expect(displayLabelForSex('M', 'Sergent', 'Sergente')).toBe('Sergent');
    expect(displayLabelForSex('F', 'Artiste', undefined)).toBe('Artiste');
  });
});

describe('libellé d’une rangée nommée de table d’effets', () => {
  it('refLabel rend le libellé de chaque rangée nommée qui en porte un, jamais son id', () => {
    const cat = catalogueDuProcessus();
    const nommees = rangeesNommees(cat).flatMap(({ rangee }) => (typeof rangee.label === 'string' ? [rangee] : []));
    expect(nommees.length, 'aucune rangée nommée à libellé : l’invariant ne mesure rien').toBeGreaterThan(0);
    for (const rangee of nommees) expect(refLabel('effectTableRows', { id: rangee.id }, undefined, cat)).toBe(dataLabel(rangee.label));
  });
});

describe('un id que le catalogue ignore lève, jamais ne s’affiche', () => {
  const cat = catalogueDuProcessus();

  it('libelleDe rend le libellé de l’entrée, et lève en nommant l’id et le dataset', () => {
    expect(libelleDe('skills', 'calme', cat)).toBe('Calme');
    expect(() => libelleDe('skills', 'id-fantome', cat)).toThrow(/id-fantome/);
  });

  it('refLabel lève sur un id inconnu, et prend le libellé de repli que l’appelant donne', () => {
    expect(() => refLabel('skills', { id: 'id-fantome' }, undefined, cat)).toThrow(/id-fantome/);
    expect(refLabel('skills', { id: 'id-fantome' }, 'Objet narratif', cat)).toBe('Objet narratif');
  });

  it('groupLabel : vide sans Groupe, lève sur un Groupe inconnu', () => {
    expect(groupLabel(null, cat)).toBe('');
    expect(() => groupLabel('groupe-fantome', cat)).toThrow(/groupe-fantome/);
  });
});
