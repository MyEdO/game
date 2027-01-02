import type { PropData } from '../../data/schemas/props.types';
import type { EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeVivante } from '../../data/schemas/datasets';

type TerrainDeTest = EntreeVivante<EntreeDuDataset<'terrains'>>;

export function terrainDeTest(id: string, champs: Partial<TerrainDeTest> = {}): TerrainDeTest {
  return {
    id,
    type: 'terrains',
    label: id,
    maison: 'Sol de la scène de test',
    walkable: true,
    priority: 0,
    swatch: '#665544',
    stops: {},
    ...champs,
  };
}

export const LIVRE_DE_SCENE = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'semences-de-scene.json': {
    id: 'semences-de-scene',
    type: 'semences-de-scene',
    label: 'Semences de scène de test',
    maison: 'Semences pour les scènes fabriquées par les suites.',
    ambiance: 'exterieur',
    metresPerTile: 2,
    terrain: { id: 'herbe' },
    reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
    roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
    facade: { id: 'mur-a-ossature-en-bois' },
    lieu: 'Lieu du banc',
    carte: 'Carte du banc',
    profil: 'Profil du banc',
  },
  'defauts-de-compilation.json': {
    id: 'defauts-de-compilation',
    type: 'defauts-de-compilation',
    label: 'Défauts de compilation de test',
    maison: 'Valeurs des plans fabriqués par les suites.',
    cheminDeRonde: { id: 'pierre' },
    masse: { id: 'mur' },
    pont: { id: 'planches' },
    large: { id: 'eau' },
    ouvrage: { id: 'ouvrage' },
    plancherDEmprise: { id: 'plancher' },
    enversDEmprise: { id: 'ombre' },
  },
  'buildings.json': [{
    id: 'maison', type: 'buildings', label: 'Maison du banc', maison: 'Type du bâtiment de test.', roofMaterial: { id: 'tuile' },
  }, {
    id: 'ouvrage', type: 'buildings', label: 'Ouvrage du banc', maison: 'Type à ciel ouvert de test.',
  }],
  'materials.json': [
    ...['terre', 'pierre', 'pilier'].map((id) => ({ id, type: 'materials' as const, label: id, domain: 'relief' as const, face: '#665544' })),
    { id: 'toit-ardoise', type: 'materials', label: 'Ardoise de test', domain: 'roof', couverture: true },
    { id: 'tuile', type: 'materials', label: 'Tuile de test', domain: 'roof', couverture: true },
    { id: 'bois-chene', type: 'materials', label: 'Chêne de test', domain: 'prop', couleur: '#665544', roughness: 1, metalness: 0 },
    { id: 'ombre', type: 'materials', label: 'Ombre de test', domain: 'prop', couleur: '#110f0e', roughness: 1, metalness: 0 },
  ],
  'terrains.json': [
    terrainDeTest('herbe', { ascii: 'h' }),
    terrainDeTest('pierre', { built: true }),
    terrainDeTest('plancher', { built: true }),
    terrainDeTest('terre'),
    terrainDeTest('dalle', { built: true }),
    terrainDeTest('mur', { walkable: false, opaque: true, built: true, bordDuMonde: true, solidHeightM: 4 }),
    terrainDeTest('vide', { walkable: false, absence: true }),
  ],
} satisfies LivreDeTest;

export const PERSONNAGE_DE_SCENE = 'personnage-de-scene-test';

const especeDeTest = idDeFixtureSousCatalogue('planDeBestiaire', PERSONNAGE_DE_SCENE, undefined, catalogueDeTest({}));

export const LIVRE_DU_PERSONNAGE = {
  'creatures.json': [{
    id: PERSONNAGE_DE_SCENE,
    type: 'creatures',
    label: 'Personnage de la scène de test',
    titre: null,
    folder: null,
    char: {
      M: 4, B: 12, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30,
      initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
    },
    traits: [],
    optionals: [],
    skills: [],
    talents: [],
    trappings: [],
    spells: [],
    appearance: { species: especeDeTest },
    source: { book: 'livre-de-base', page: 1 },
  }],
  'planDeBestiaire.json': [{
    id: especeDeTest, type: 'planDeBestiaire', label: 'Apparence du personnage de test', omis: 'Pas de rendu attendu.', localisations: 'humanoide', maison: 'fixture',
  }],
  'encumbranceTiers.json': [{
    id: 'sans-encombrement', type: 'encumbranceTiers', label: 'Sans encombrement', tier: 0, movePenalty: 0, moveFloor: 0,
    agilityPenalty: 0, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source: { book: 'livre-de-base', page: 1 },
  }],
} satisfies LivreDeTest;

export const structureDeTest = (
  id: string, kind: 'mur' | 'porte', edgeKind?: 'mur',
): NonNullable<LivreDeTest['structures.json']>[number] => ({
  id, type: 'structures', label: id, kind, edgeKind, char: { BE: 2, B: 8 }, traits: [], metier: { id: 'metier', spec: 'charpentier' }, size: 'grande',
  maison: 'Structure du plan de test.', source: { book: 'livre-de-base', page: 1 },
});

export const TABLE_DU_BANC = {
  id: 'table-ronde-4-tabourets',
  type: 'props',
  label: 'Table ronde du banc',
  solid: true,
  volume: { capIdentite: 'S', primitives: [
    { kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM: 1.6, yM: 1.6, hM: 0.8 }, material: 'bois-chene' },
  ] },
  places: [
    { id: 'place-1', usage: 'asseoir', anchor: { xM: 0, yM: 0.96, hM: 0.46 }, facing: 'N', approach: { x: 0, y: 1 } },
    { id: 'place-2', usage: 'asseoir', anchor: { xM: -0.96, yM: 0, hM: 0.46 }, facing: 'E', approach: { x: -1, y: 0 } },
    { id: 'place-3', usage: 'asseoir', anchor: { xM: 0, yM: -0.96, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
    { id: 'place-4', usage: 'asseoir', anchor: { xM: 0.96, yM: 0, hM: 0.46 }, facing: 'O', approach: { x: 1, y: 0 } },
  ],
} satisfies PropData;

export const MUR_DE_CHATEAU_DU_BANC: NonNullable<LivreDeTest['structures.json']>[number] = {
  ...structureDeTest('mur-de-chateau', 'mur'),
  couvertPenalty: 'tresDifficile',
};

export function decorBoiteDeTest(id: PropData['id'], xM = 1, yM = 1, hM = 1): PropData {
  return {
    id,
    type: 'props',
    label: id,
    volume: {
      capIdentite: 'S',
      primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: hM / 2 }, size: { xM, yM, hM }, material: 'bois-chene' }],
    },
  };
}
