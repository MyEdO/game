import { describe, it, expect } from 'vitest';
import {
  documentDuNarratif, indiceDuNarratif, nomDePreset, objetDuNarratif, objetInstanciableDuNarratif,
  objetsInstanciablesDuProjet, presetDuNarratif, resolvePresetCreature,
} from './resolveursDuNarratif';
import { emptyNarratif } from './campaignNarratif';
import { catalogueDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { idDe } from '../../data/schemas/grammaire/ref';
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';

/** Un narratif de projet passé en ARGUMENT (#2817) : aucun store n'est chargé ni importé ici. */
const LAME = 'campagne-lame-maudite';
const DAGUE = 'dague-du-livre-de-test';
const SOURCE = { book: 'livre-du-catalogue-de-test', page: 1 };
const humain = {
  id: 'humain-du-livre-de-test',
  type: 'creatures',
  label: 'Humain',
  title: null,
  folder: null,
  char: { B: 10 },
  appearance: { species: 'humain' },
  traits: [],
  optionals: [],
  skills: [],
  talents: [],
  trappings: [],
  spells: [],
  source: SOURCE,
} satisfies NonNullable<LivreDeTest['creatures.json']>[number];
const objet = (id: string, label: string): NarratifBlock['objets'][number] => ({
  id, type: 'trappings', accord: 'masculin', label, categorie: 'trapping', subType: null, qualities: [],
  availability: null, price: null, source: SOURCE,
});
const catalogue = catalogueDeTest({
  'creatures.json': [humain],
  'trappings.json': [objet(DAGUE, 'Dague')],
});
const HUMAIN = jugerSousCatalogue(catalogue, () => idDe('creature').parse(humain.id));
const narratif: NarratifBlock = {
  ...emptyNarratif(),
  presetsPnj: [{ id: 'pnj-baron', base: { id: HUMAIN }, profil: { label: 'Le Baron' } }],
  objets: [objet(LAME, 'Lame maudite')],
  documents: [{ id: 'doc-lettre', titre: 'Lettre scellée', prose: 'Une lettre.' } as NarratifBlock['documents'][number]],
  indices: [{ id: 'ind-lettre', affaireId: 'aff-x', kind: 'indice', titre: 'Lettre', stades: [{ id: 's1', prose: 'Une lettre.' }] }],
};

describe('résolveurs de la couche de campagne sur un narratif passé en argument (#767, #2817)', () => {
  it('résout le preset, l’objet, le document et l’indice du narratif donné', () => {
    expect(presetDuNarratif(narratif)('pnj-baron')?.profil?.label).toBe('Le Baron');
    expect(objetDuNarratif(narratif, catalogue)(LAME)?.label).toBe('Lame maudite');
    expect(documentDuNarratif(narratif)('doc-lettre')?.titre).toBe('Lettre scellée');
    expect(indiceDuNarratif(narratif)('ind-lettre')?.titre).toBe('Lettre');
  });

  it('résout la dague dans le catalogue et la lame dans le narratif', () => {
    expect(objetDuNarratif(narratif, catalogue)(DAGUE)?.label).toBe('Dague');
    expect(objetDuNarratif(null, catalogue)(LAME)).toBeUndefined();
    expect(objetDuNarratif(null, catalogue)(DAGUE)?.label).toBe('Dague');
    expect(presetDuNarratif(undefined)('pnj-baron')).toBeUndefined();
  });

  it('alterne les catalogues de repli pour un même narratif et donne la priorité à l’objet embarqué', () => {
    const a = catalogueDeTest({
      'trappings.json': [objet(DAGUE, 'Dague forgée'), objet(LAME, 'Lame du livre A')],
    });
    const b = catalogueDeTest({
      'trappings.json': [objet(DAGUE, 'Dague ciselée'), objet(LAME, 'Lame du livre B')],
    });
    const resoudreA = objetDuNarratif(narratif, a);
    expect(resoudreA(DAGUE)?.label).toBe('Dague forgée');
    expect(resoudreA(LAME)).toBe(narratif.objets[0]);

    const resoudreB = objetDuNarratif(narratif, b);
    expect(resoudreB(DAGUE)?.label).toBe('Dague ciselée');
    expect(resoudreB(LAME)).toBe(narratif.objets[0]);

    expect(resoudreA(DAGUE)?.label).toBe('Dague forgée');
    expect(objetDuNarratif(narratif, a)(DAGUE)?.label).toBe('Dague forgée');
    expect(objetInstanciableDuNarratif(narratif, a)(DAGUE)?.label).toBe('Dague forgée');
    expect(objetsInstanciablesDuProjet(narratif, catalogue).map((tr) => tr.id)).toEqual([DAGUE, LAME]);
  });

  it('`resolvePresetCreature` fusionne la base du catalogue et le profil du preset', () => {
    const r = resolvePresetCreature('pnj-baron', presetDuNarratif(narratif), catalogue)!;
    expect(r.creature.label).toBe('Le Baron');
    expect(r.creature.char).toEqual(humain.char);
    expect(nomDePreset({ id: 'pnj-sans-label', base: { id: HUMAIN } }, catalogue)).toBe(humain.label);
    expect(resolvePresetCreature('pnj-baron', presetDuNarratif(emptyNarratif()), catalogue)).toBeUndefined();
  });

  it('un profil sans base prend l’identité de son preset, jamais une identité saisie', () => {
    const profil = { label: 'Gus', char: humain.char, traits: [] };
    const seul: NarratifBlock = { ...emptyNarratif(), presetsPnj: [{ id: 'pnj-gus', profil }] };
    expect(resolvePresetCreature('pnj-gus', presetDuNarratif(seul), catalogue)!.creature).toEqual({ ...profil, id: 'pnj-gus' });
  });

  it('un narratif édité (nouvelle identité) se résout à neuf, l’ancien garde ses entrées', () => {
    const edite: NarratifBlock = { ...narratif, presetsPnj: [{ id: 'pnj-baron', base: { id: HUMAIN }, profil: { label: 'Le Baron renommé' } }] };
    expect(presetDuNarratif(edite)('pnj-baron')?.profil?.label).toBe('Le Baron renommé');
    expect(presetDuNarratif(narratif)('pnj-baron')?.profil?.label).toBe('Le Baron');
  });
});
