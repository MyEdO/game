/**
 * La porte rend le statbloc neuf d'un profil du bestiaire et les niveaux d'une carrière, sous un catalogue passé
 * (MyEdO/game#5756).
 */
import { describe, expect, it } from 'vitest';
import { entreeDe, levelsForCareer, statblockDeLaCreature } from './index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base' as const, page: 1 };
const CREATURE = 'creature-de-la-fixture-statbloc';
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture-niveaux', undefined, catalogueDeTest({}));

const niveau = (level: number) => ({
  id: `${CARRIERE}-${level}`, type: 'careerLevels' as const, label: `Niveau ${level}`, source, career: { id: CARRIERE }, level,
  skills: [], talents: [], characteristics: [], status: { tier: 'bronze' as const, standing: level }, trappings: [],
});

const livre = catalogueDeTest({
  'creatures.json': [{
    id: CREATURE, type: 'creatures', label: 'Créature de la fixture', source, title: null, folder: null,
    char: { M: 4, 'capacite-de-combat': 35, B: 12 }, traits: [{ id: 'trait-de-la-fixture' }], optionals: [],
    skills: [{ id: 'competence-de-la-fixture', value: 45 }], talents: [{ id: 'talent-de-la-fixture' }], trappings: [], spells: [],
    appearance: { species: 'humain' },
  }],
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, source }],
  'careerLevels.json': [niveau(2), niveau(1)],
});

describe('statbloc neuf d’un profil du bestiaire à la porte', () => {
  it('porte le libellé, les Caractéristiques, les Compétences, les Talents et les Traits du profil', () => {
    expect(statblockDeLaCreature(entreeDe('creatures', CREATURE, livre)!)).toEqual({
      type: 'statblock', label: 'Créature de la fixture',
      char: { M: 4, 'capacite-de-combat': 35, B: 12 },
      skills: [{ id: 'competence-de-la-fixture', value: 45 }],
      talents: [{ id: 'talent-de-la-fixture' }],
      traits: [{ id: 'trait-de-la-fixture' }],
    });
  });
});

describe('niveaux d’une carrière à la porte, sous le catalogue passé', () => {
  it('suivent le catalogue passé, dans l’ordre des niveaux, et non celui du processus', () => {
    expect(levelsForCareer(CARRIERE, livre).map((l) => l.level)).toEqual([1, 2]);
    expect(levelsForCareer(CARRIERE, catalogueDuProcessus())).toEqual([]);
  });
});
