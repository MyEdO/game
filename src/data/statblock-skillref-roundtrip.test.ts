import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { parserSousCatalogue } from './schemas/catalogue/references';
import {
  parseSkillRef, parseTalentRef, parseTraitInstance, type LecturesDeTrait, type SkillRef, type TalentRef,
} from './schemas/catalogue/refFormatLivre';
import { traitInstanceSchema, type TraitPose } from './schemas/grammaire/reference';

const source = { book: 'livre-de-test', page: 1 };
const trait = { type: 'traits', source, desc: 'Trait de fixture.' } as const;
const indice = { label: 'Indice' };
const cat = catalogueDeTest({
  'books.json': [{ id: source.book, type: 'books', label: 'Livre de test', abbr: 'T', language: null, folder: null }],
  'traits.json': [
    { ...trait, id: 'armure', label: 'Armure', indice, parLocalisation: true, specsOpen: true },
    { ...trait, id: 'arme', label: 'Arme', indice, attaque: true, specsOpen: true },
    { ...trait, id: 'souffle', label: 'Souffle', indice, difficulte: true, specsOpen: true },
    { ...trait, id: 'haine', label: 'Aversion', specsSource: 'ciblesPsy' },
    { ...trait, id: 'peur', label: 'Peur', indice },
  ],
  'groups.json': [{ id: 'guilde', type: 'groups', label: 'Artisans' }],
  'characteristics.json': [{ id: 'force', type: 'characteristics', label: 'Force', desc: 'Caractéristique de fixture.', abr: 'F', nature: 'roll', source }],
});

const ids = new Map([
  ['Étude', 'etude'], ['Geste', 'geste'], ['Aversion', 'haine'], ['Armure', 'armure'],
  ['Arme', 'arme'], ['Peur', 'peur'], ['Souffle', 'souffle'],
]);
const specs = new Map([['Écrit', 'texte'], ['Parole', 'voix']]);
const difficultes = new Map([['Difficile', 'difficile'], ['Cran de fixture', 'presqueImpossible']]);

function lireId(label: string, courant: Catalogue): string {
  expect(courant).toBe(cat);
  return ids.get(label) ?? '';
}

const lireSpec: Parameters<typeof parseSkillRef>[2] = (label, dataset, id, courant) => {
  expect(courant).toBe(cat);
  expect(id).toBe(dataset === 'skills' ? 'etude' : 'geste');
  return specs.get(label) ?? label;
};

const lectures: LecturesDeTrait = {
  id: lireId,
  spec: (label, sourceDeSpec, courant) => {
    expect(courant).toBe(cat);
    if (sourceDeSpec === 'difficulties') return difficultes.get(label);
    expect(sourceDeSpec).toBe('ciblesPsy');
    return label === 'Artisans' ? 'guilde' : undefined;
  },
  caracDuSigle: (sigle, courant) => {
    expect(courant).toBe(cat);
    return sigle === 'F' ? 'force' : undefined;
  },
  emplacementsDesPieces: (courant) => {
    expect(courant).toBe(cat);
    return () => undefined;
  },
};

describe('saisie de Compétences et de Talents au format livre', () => {
  // LDB 09 l.40
  const competences: [string, SkillRef][] = [
    ['Étude 48', { id: 'etude', value: 48 }],
    ['Étude (Écrit) 80', { id: 'etude', spec: 'texte', value: 80 }],
    ['Étude (Note libre) 52', { id: 'etude', spec: 'Note libre', value: 52 }],
    ['Étude (Au choix) 65', { id: 'etude', choix: true, value: 65 }],
    ['Étude (Écrit ou Parole) 50', { id: 'etude', choix: ['texte', 'voix'], value: 50 }],
  ];
  it.each(competences)('%s', (texte, ref) => expect(parseSkillRef(texte, lireId, lireSpec, cat)).toEqual(ref));

  // LDB 10 l.17 ; ZI 01 l.287
  const talents: [string, TalentRef][] = [
    ['Geste', { id: 'geste' }],
    ['Geste 3', { id: 'geste', times: 3 }],
    ['Geste (Main gauche)', { id: 'geste', spec: 'Main gauche' }],
  ];
  it.each(talents)('%s', (texte, ref) => expect(parseTalentRef(texte, lireId, lireSpec, cat)).toEqual(ref));
});

describe('saisie et validation des Traits au format livre', () => {
  const zones = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
  const poses: [string, TraitPose][] = [
    ['Aversion (Artisans)', { id: 'haine', arg: 'guilde' }],
    ['Peur 8+', { id: 'peur', value: 8 }],
    ['Peur 1-3', { id: 'peur', plage: { min: 1, max: 3 } }],
    ['Peur (7-9)', { id: 'peur', plage: { min: 7, max: 9 } }],
    ['Armure (Peau 1)', { id: 'armure', arg: 'Peau', value: 1, matiere: 'peau' }],
    ['Armure (Corps 2, Bras 4)', { id: 'armure', parLocalisation: { ...zones, corps: 2, brasG: 4, brasD: 4 } }],
    ['Arme (BF)', { id: 'arme', value: { bonusOf: 'force' } }],
    ['Arme (BF +4)', { id: 'arme', value: { sum: [{ bonusOf: 'force' }, 4] } }],
    ['Arme (Crocs) +10 (Peur)', { id: 'arme', value: 10, arg: 'Crocs', confere: [{ id: 'peur' }] }],
    ['Arme +11 (Aversion (Artisans))', { id: 'arme', value: 11, confere: [{ id: 'haine', arg: 'guilde' }] }],
    ['Souffle +10 (Vapeur, Difficulté Difficile (–20))', { id: 'souffle', value: 10, arg: 'Vapeur', difficulte: 'difficile' }],
    ['Souffle +10 (Difficulté Cran de fixture)', { id: 'souffle', value: 10, difficulte: 'presqueImpossible' }],
    ['Souffle +10 (Vapeur, Difficulté Inconnue (–20))', { id: 'souffle', value: 10, arg: 'Vapeur, Difficulté Inconnue (–20)' }],
  ];
  it.each(poses)('%s', (texte, pose) => {
    expect(parseTraitInstance(texte, lectures, cat)).toEqual(pose);
    expect(parserSousCatalogue(traitInstanceSchema, pose, cat).success).toBe(true);
  });

  it('juge les champs du Trait selon les capacités déclarées', () => {
    for (const pose of [
      { id: 'peur', value: 2, matiere: 'metal' },
      { id: 'peur', value: 2, plage: { min: 1, max: 2 } },
      { id: 'peur', plage: { min: 2, max: 1 } },
      { id: 'armure', arg: 'Peau', parLocalisation: { ...zones, tete: 1 } },
      { id: 'peur', value: 60, confere: [{ id: 'haine' }] },
      { id: 'arme', value: 6, difficulte: 'difficile' },
      { id: 'arme', value: { dice: { n: 1, sides: 10 } } },
    ]) expect(parserSousCatalogue(traitInstanceSchema, pose, cat).success, JSON.stringify(pose)).toBe(false);
    expect(parserSousCatalogue(traitInstanceSchema, { id: 'armure', value: 2, matiere: 'metal' }, cat).success).toBe(true);
  });

  it('conserve une liste saisie comme un seul argument que le registre fermé refuse', () => {
    const saisie = parseTraitInstance('Aversion (Artisans, Soldats)', lectures, cat);
    expect(saisie).toEqual({ id: 'haine', arg: 'Artisans, Soldats' });
    expect(parserSousCatalogue(traitInstanceSchema, saisie, cat).success).toBe(false);
  });
});
