import { expect, it } from 'vitest';
import { validateScene } from './validateScene';
import { emptyNarratif } from './monde/campaignNarratif';
import { HEAL_SKILL } from '../engine/healing';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { emptyScene } from './monde/sceneNeuve';

it('la fiche du même veilleur dépend du catalogue reçu', () => {
  const vide = catalogueDeTest({});
  const id = idDeFixtureSousCatalogue('creature', 'veilleuse-du-livre-de-test', undefined, vide);
  const creature: NonNullable<LivreDeTest['creatures.json']>[number] = {
    id, type: 'creatures', label: 'Veilleuse', titre: null, folder: null,
    char: { B: 10, intelligence: 40 }, appearance: { species: 'humain' },
    traits: [], optionals: [], skills: [{ id: idDeFixtureSousCatalogue('skill', HEAL_SKILL, undefined, vide), value: 55 }],
    talents: [], trappings: [], spells: [], source: { book: 'livre-du-catalogue-de-test', page: 1 },
  };
  const skills: LivreDeTest['skills.json'] = [{
    id: HEAL_SKILL, type: 'skills', label: 'Guérison', characteristic: 'intelligence', acces: 'avancee',
    source: creature.source,
  }];
  const commun = {
    'skills.json': skills,
    'planDeBestiaire.json': [{ id: 'humain', type: 'planDeBestiaire', label: 'Humain de la fixture', omis: 'fixture', localisations: 'humanoide', maison: 'fixture' }],
    'trappings.json': [{
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee',
      subType: null, availability: null, qualities: [], price: null, unarmed: true,
      damage: { plusBF: true, flat: 0 }, source: creature.source,
    }],
  } satisfies LivreDeTest;
  const avecGuerison = catalogueDeTest({ ...commun, 'creatures.json': [creature] });
  const sansGuerison = catalogueDeTest({ ...commun, 'creatures.json': [{ ...creature, label: 'Sentinelle', skills: [] }] });
  const presetId = 'veilleuse-de-scene';
  const narratif = { ...emptyNarratif(), presetsPnj: [{ id: presetId, base: { id } }] };
  const s = emptyScene('scene-test', 8, 8, catalogueDuBanc());
  s.entities.push(
    { id: 'start', kind: 'heroStart', pos: { x: 1, y: 1 } },
    { id: 'hors-carte', kind: 'personnage', pos: { x: 8, y: 3 }, presetId },
    { id: 'soeur', kind: 'personnage', label: 'Veilleuse', pos: { x: 2, y: 2 }, presetId, veilleLesMalades: true },
  );

  const diagnostics = [avecGuerison, sansGuerison, avecGuerison].map((cat) => validateScene([s], undefined, narratif, cat));
  const fautes = diagnostics.map((avis) => avis
    .filter((w) => w.level === 'error' && w.scope === 'entity' && w.refId === 'soeur')
    .map((w) => w.message));
  expect(fautes).toEqual([[], ['Veilleuse veille les malades sans la Compétence Guérison sur sa fiche.'], []]);
  const avertissements = diagnostics.map((avis) => avis
    .filter((w) => w.level === 'warn' && w.scope === 'entity' && w.refId === 'hors-carte')
    .map((w) => w.message));
  expect(avertissements).toEqual([
    ['Veilleuse hors carte (8,3)'],
    ['Sentinelle hors carte (8,3)'],
    ['Veilleuse hors carte (8,3)'],
  ]);
});
