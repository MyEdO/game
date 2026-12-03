/**
 * La porte rend le statbloc copié d'un profil du bestiaire, qui rend sa fiche (MyEdO/game#5762), et les niveaux d'une
 * carrière, sous un catalogue passé (MyEdO/game#5756).
 */
import { describe, expect, it } from 'vitest';
import { entreeDe, ficheDuCombattant, levelsForCareer, statblockDeLaCreature } from './index';
import { spawnEnemy } from './monde/spawn';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { PorteurDeFiche } from '../engine/statblock';
import type { CreatureData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base' as const, page: 1 };
const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-la-fixture-statbloc', undefined, catalogueDeTest({}));
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture-niveaux', undefined, catalogueDeTest({}));

const niveau = (level: number) => ({
  id: `${CARRIERE}-${level}`, type: 'careerLevels' as const, label: `Niveau ${level}`, source, career: { id: CARRIERE }, level,
  skills: [], talents: [], characteristics: [], status: { tier: 'bronze' as const, standing: level }, trappings: [],
});

const livre = catalogueDeTest({
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, source }],
  'careerLevels.json': [niveau(2), niveau(1)],
});

describe('le statbloc copié d’un profil du bestiaire rend la fiche du profil (#5762)', () => {
  const profil = (id: string, traits: CreatureData['traits'], B: number): EntreeVivante<CreatureData> => ({
    id, type: 'creatures', label: `Profil ${id}`, source, title: null, folder: null,
    char: { M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force: 45, endurance: 30, initiative: 30, agilite: 30, dexterite: null, intelligence: 20, 'force-mentale': 20, sociabilite: null, B },
    traits, optionals: [], skills: [{ id: 'competence-de-force-de-la-fixture', value: 60 }], talents: [{ id: 'talent-de-blessures-de-la-fixture' }],
    trappings: [], spells: [], appearance: { species: ESPECE },
  });
  const traitsImprimes = [{ id: 'trait-de-profil-de-la-fixture' }, { id: 'trait-de-mutation-de-la-fixture', arg: 'mutation-de-la-fixture' }];
  poserLeDataset('traits', (livre) => [...livre,
    { id: 'trait-de-profil-de-la-fixture', type: 'traits', label: 'Trait de profil', desc: '', source,
      passive: [{ op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'capacite-de-tir', mod: 20 }, { op: 'moveMod', mod: 1 }] },
    { id: 'trait-de-mutation-de-la-fixture', type: 'traits', label: 'Trait de mutation', desc: '', source, capabilities: { mutationAtSpawn: 'physique' } },
    { id: 'nuee-de-la-fixture', type: 'traits', label: 'Nuée de la fixture', desc: '', source, capabilities: { swarm: true } }]);
  poserLeDataset('mutations', (livre) => [...livre,
    { id: 'mutation-de-la-fixture', type: 'mutations', label: 'Mutation de la fixture', desc: '', kind: 'physique', source,
      passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }, { op: 'moveMod', mod: -1 }] }]);
  poserLeDataset('talents', (livre) => [...livre,
    { id: 'talent-de-blessures-de-la-fixture', type: 'talents', label: 'Talent de blessures', max: 1, test: null, desc: '', specs: [], source,
      passive: [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'endurance' } }] }]);
  poserLeDataset('skills', (livre) => [...livre,
    { id: 'competence-de-force-de-la-fixture', type: 'skills', label: 'Compétence de Force', characteristic: 'force', acces: 'base', specs: [], desc: '', source }]);
  poserLeDataset('creatures', (livre) => [...livre, profil('profil-de-la-fixture', traitsImprimes, 14), profil('nuee-de-la-fixture', [...traitsImprimes, { id: 'nuee-de-la-fixture' }], 70)]);
  /** La fiche du porteur, hors de ce qui nomme sa créature du Bestiaire. */
  const fiche = (porteur: PorteurDeFiche) => {
    const { profil: _profil, source: _source, ...reste } = ficheDuCombattant(spawnEnemy(porteur, 'porteur', undefined), () => undefined)!;
    return reste;
  };

  it.each(['profil-de-la-fixture', 'nuee-de-la-fixture'])('%s : Trait à modificateur de profil, case « – », mutation imprimée', (id) => {
    const copie = statblockDeLaCreature(entreeDe('creatures', id, catalogueDuProcessus())!);
    expect(fiche({ statblock: copie })).toEqual(fiche({ ref: id }));
  });

  it('la fiche du profil garde son imprimé : « – » vaut 0, le Trait imprimé ne s’y ajoute pas, la mutation si', () => {
    const { caracteristiques, mouvement, blessures, competences } = fiche({ ref: 'profil-de-la-fixture' });
    const valeur = (cle: string) => caracteristiques.find((c) => c.cle === cle)?.valeur;
    expect([valeur('capacite-de-tir'), valeur('force'), valeur('endurance'), mouvement, blessures[1], competences.map((c) => c.valeur)]).toEqual([0, 45, 35, 3, 14, [60]]);
  });
});

describe('niveaux d’une carrière à la porte, sous le catalogue passé', () => {
  it('suivent le catalogue passé, dans l’ordre des niveaux, et non celui du processus', () => {
    expect(levelsForCareer(CARRIERE, livre).map((l) => l.level)).toEqual([1, 2]);
    expect(levelsForCareer(CARRIERE, catalogueDuProcessus())).toEqual([]);
  });
});
