/**
 * La porte rend le statbloc copié d'un profil du bestiaire, qui rend la fiche du personnage de ce profil (MyEdO/game#5762,
 * MyEdO/game#5766), et les niveaux d'une carrière, sous un catalogue passé (MyEdO/game#5756).
 */
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { describe, expect, it } from 'vitest';
import { entreeDe, ficheDuCombattant, statblockDeLaCreature } from './index';
import { ficheDuPersonnage } from './monde/sceneNpc';
import type { SceneEntity } from './monde/scene';
import { customStatblockSchema } from '../data/schemas/defs-scenes/communs';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { LOCALISATIONS_DE_COUP } from '../engine/localisations';
import { locationLabel } from '../engine/types';
import type { CreatureData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { sourceDeLaGraine } from './rollSeam';

const source = { book: 'livre-de-base' as const, page: 1 };
const espece = (id: string) => idDeFixtureSousCatalogue('species', id, undefined, catalogueDeTest({}));
const RACE = espece('espece-humanoide-de-la-fixture-niveaux');
const QUADRUPEDE = espece('espece-quadrupede-de-la-fixture-niveaux');
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture-niveaux', undefined, catalogueDeTest({}));

const niveau = (level: number) => ({
  id: `${CARRIERE}-${level}`, type: 'careerLevels' as const, label: `Niveau ${level}`, source, carriere: { id: CARRIERE }, niveau: level,
  skills: [], talents: [], characteristics: [], statut: { tier: 'bronze' as const, standing: level }, trappings: [],
});

const livre = catalogueDeTest({
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, source }],
  'careerLevels.json': [niveau(2), niveau(1)],
});

describe('le statbloc copié d’un profil du bestiaire rend la fiche du personnage de ce profil (#5762, #5766)', () => {
  const ARME = idDeFixtureSousCatalogue('trapping', 'arme-de-la-fixture-statbloc', undefined, catalogueDeTest({}));
  const profil = (id: string, traits: CreatureData['traits'], B: number, species: typeof RACE): EntreeVivante<CreatureData> => ({
    id, type: 'creatures', label: `Profil ${id}`, source, titre: null, folder: null,
    char: { M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force: 45, endurance: 30, initiative: 30, agilite: 30, dexterite: null, intelligence: 20, 'force-mentale': 20, sociabilite: null, B },
    traits, optionals: [],
    skills: [{ id: 'competence-de-force-de-la-fixture', value: 60 }, { id: 'competence-a-specialites-de-la-fixture', choix: true, value: 50 }],
    talents: [{ id: 'talent-de-blessures-de-la-fixture' }], trappings: [{ id: ARME }], spells: [], appearance: { species },
  });
  const traitsImprimes = [
    { id: 'trait-de-profil-de-la-fixture' }, { id: 'trait-de-mutation-de-la-fixture', arg: 'mutation-de-la-fixture' },
    { id: 'trait-d-arme-de-la-fixture', value: 8, arg: ARME }, { id: 'trait-d-armure-de-la-fixture', value: 1 },
  ];
  poserLeDataset('traits', (livre) => [...livre,
    { id: 'trait-de-profil-de-la-fixture', type: 'traits', label: 'Trait de profil', desc: '', source,
      passive: [{ op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'capacite-de-tir', mod: 20 }, { op: 'moveMod', mod: 1 }] },
    { id: 'trait-de-mutation-de-la-fixture', type: 'traits', label: 'Trait de mutation', desc: '', source, capabilities: { mutationAtSpawn: 'physique' } },
    { id: 'trait-d-arme-de-la-fixture', type: 'traits', label: 'Trait d’arme', desc: '', source, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', attaque: true, bfInclus: true },
    { id: 'trait-d-armure-de-la-fixture', type: 'traits', label: 'Trait d’armure', desc: '', source, indice: { label: 'Indice' }, parLocalisation: true },
    { id: 'nuee-de-la-fixture', type: 'traits', label: 'Nuée de la fixture', desc: '', source, capabilities: { swarm: true, constructionDeNuee: { blessures: 5, capaciteDeCombat: 10 } } }]);
  poserLeDataset('mutations', (livre) => [...livre,
    { id: 'mutation-de-la-fixture', type: 'mutations', label: 'Mutation de la fixture', desc: '', kind: 'physique', source,
      passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }, { op: 'moveMod', mod: -1 }] }]);
  poserLeDataset('talents', (livre) => [...livre,
    { id: 'talent-de-blessures-de-la-fixture', type: 'talents', label: 'Talent de blessures', max: 1, desc: '', specs: [], source,
      passive: [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'endurance' } }] }]);
  poserLeDataset('skills', (livre) => [...livre,
    { id: 'competence-de-force-de-la-fixture', type: 'skills', label: 'Compétence de Force', characteristic: 'force', acces: 'base', specs: [], desc: '', source },
    { id: 'competence-d-auteur-de-la-fixture', type: 'skills', label: 'Compétence d’auteur', characteristic: 'force', acces: 'base', specs: [], desc: '', source },
    { id: 'competence-a-specialites-de-la-fixture', type: 'skills', label: 'Compétence à spécialités', characteristic: 'agilite', acces: 'base', desc: '', source,
      specs: [{ id: 'specialite-a', label: 'Spécialité A' }, { id: 'specialite-b', label: 'Spécialité B' }, { id: 'specialite-c', label: 'Spécialité C' }] }]);
  poserLeDataset('trappings', (livre) => [...livre,
    { id: ARME, type: 'trappings', label: 'Arme de la fixture', accord: 'feminin', categorie: 'melee', subType: null, availability: null, price: null, source, damage: { plusBF: true, flat: 3 }, reach: null, qualities: [] }]);
  poserLeDataset('planDeBestiaire', (livre) => [...livre,
    { id: RACE, type: 'planDeBestiaire', label: 'Espèce humanoïde de la fixture', omis: 'fixture', localisations: 'humanoide', source },
    { id: QUADRUPEDE, type: 'planDeBestiaire', label: 'Espèce quadrupède de la fixture', omis: 'fixture', localisations: 'quadrupede', source }]);
  poserLeDataset('creatures', (livre) => [...livre,
    profil('profil-de-la-fixture', traitsImprimes, 14, RACE),
    profil('nuee-de-la-fixture', [...traitsImprimes, { id: 'nuee-de-la-fixture' }], 70, RACE),
    profil('bete-de-la-fixture', traitsImprimes, 14, QUADRUPEDE)]);
  /** La fiche du personnage, hors de ce qui nomme sa créature du Bestiaire. */
  const fiche = (ent: SceneEntity) => {
    const { profil: _profil, source: _source, ...reste } = ficheDuCombattant(ficheDuPersonnage(ent, () => undefined, sourceDeLaGraine)!, () => undefined);
    return reste;
  };
  const personnage = (creature: string): SceneEntity => ({ kind: 'personnage', id: `pnj-${creature}`, pos: { x: 1, y: 1 }, creature: { id: creature } });

  it.each(['profil-de-la-fixture', 'nuee-de-la-fixture', 'bete-de-la-fixture'])('%s : Trait à modificateur de profil, case « – », mutation imprimée, dotation, espèce, Compétence au choix', (id) => {
    const ent = personnage(id);
    const copie = statblockDeLaCreature(entreeDe('creatures', id, catalogueDuProcessus())!, ent.id, sourceDeLaGraine);
    expect(parserSousCatalogue(customStatblockSchema, copie, catalogueDuProcessus()).error?.issues).toBeUndefined();
    expect(fiche({ ...ent, statblock: copie })).toEqual(fiche(ent));
  });

  it('la fiche du profil garde son imprimé : « – » le reste, le Trait imprimé ne s’y ajoute pas, la mutation si ; son arme est l’objet de sa dotation', () => {
    const { caracteristiques, mouvement, blessures, competences, armes, armure } = fiche(personnage('bete-de-la-fixture'));
    const valeur = (cle: string) => caracteristiques.find((c) => c.cle === cle)?.valeur;
    expect([valeur('capacite-de-tir'), valeur('force'), valeur('endurance'), mouvement, blessures[1]]).toEqual([null, 45, 35, 3, 14]);
    expect(competences.map((c) => [c.id, c.valeur])).toEqual([['competence-de-force-de-la-fixture', 60], ['competence-a-specialites-de-la-fixture', 50]]);
    expect(competences[1].spec).toMatch(/^specialite-[abc]$/);
    expect(armes.map((a) => [a.renvoi, a.profil.degats?.total])).toEqual([[{ categorie: 'trappings', id: ARME }, 8]]);
    expect(armure.map((a) => [a.localisation.nom, a.pa])).toEqual(LOCALISATIONS_DE_COUP.map((l) => [locationLabel(l, 'quadrupede'), 1]));
  });

  it('les Compétences et les options d’auteur de l’entité valent sur le statbloc comme sur le profil (#5774)', () => {
    const combat = {
      skills: [{ id: 'competence-d-auteur-de-la-fixture', value: 70 }],
      optionals: [{ id: 'trait-de-profil-de-la-fixture' }, { id: 'nuee-de-la-fixture' },
        { note: 'swap' as const, label: 'Octroi de la fixture', remove: [], grant: [{ characteristic: 'agilite' as const, value: 10 }, { id: 'competence-a-specialites-de-la-fixture', spec: 'specialite-b', value: 5 }] }],
    };
    const ent: SceneEntity = { ...personnage('bete-de-la-fixture'), combat };
    const copie = statblockDeLaCreature(entreeDe('creatures', 'bete-de-la-fixture', catalogueDuProcessus())!, ent.id, sourceDeLaGraine);
    const duProfil = fiche(ent);
    expect(fiche({ ...ent, statblock: copie })).toEqual(duProfil);
    expect(duProfil.competences.map((c) => [c.id, c.valeur])).toContainEqual(['competence-d-auteur-de-la-fixture', 80]);
    expect(duProfil.armure.map((a) => a.localisation.nom)).toEqual(LOCALISATIONS_DE_COUP.map((l) => locationLabel(l, 'humanoide')));
  });
});

describe('niveaux d’une carrière à la porte, sous le catalogue passé', () => {
  it('suivent le catalogue passé, dans l’ordre des niveaux, et non celui du processus', () => {
    expect(levelsForCareer(CARRIERE, livre).map((l) => l.niveau)).toEqual([1, 2]);
    expect(levelsForCareer(CARRIERE, catalogueDuProcessus())).toEqual([]);
  });
});
