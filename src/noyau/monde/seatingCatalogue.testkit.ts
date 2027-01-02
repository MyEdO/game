import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import type { PropData } from '../../data/schemas/props.types';
import { decorBoiteDeTest, LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, TABLE_DU_BANC } from './sceneCatalogue.testkit';

// Le plateau circulaire laisse la même empreinte une fois tourné en diagonale.
const tableRonde: PropData = {
  ...TABLE_DU_BANC,
  volume: { capIdentite: 'S', primitives: [
    { kind: 'cylinder', center: { xM: 0, yM: 0, hM: 0.78 }, axis: 'h', radiusM: 0.84, longueurM: 0.08, sides: 16, material: 'bois-chene' },
  ] },
};

const tableMurale = {
  ...decorBoiteDeTest('table-murale-2-tabourets', 3, 1),
  solid: true,
  places: [
    { id: 'place-1', usage: 'asseoir', anchor: { xM: 1, yM: -0.4, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
    { id: 'place-2', usage: 'asseoir', anchor: { xM: -1, yM: -0.4, hM: 0.46 }, facing: 'S', approach: { x: 0, y: -1 } },
  ],
} satisfies PropData;

export const LIVRE_DES_ASSISES = {
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'trappings.json': [
    {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
      availability: null, qualities: [], price: null, source: { book: 'livre-de-base', page: 1 },
      unarmed: true, damage: { plusBF: true, flat: 0 },
    },
    {
      id: 'bourse', type: 'trappings', label: 'Bourse du convive', accord: 'feminin', categorie: 'trapping', subType: null,
      availability: null, qualities: [], price: null, source: { book: 'livre-de-base', page: 1 },
      container: { capacity: 1 },
    },
  ],
  'props.json': [
    tableRonde,
    tableMurale,
    { ...decorBoiteDeTest('comptoir-droit'), solid: true },
    { ...decorBoiteDeTest('lit'), solid: true },
  ],
} satisfies LivreDeTest;

export const LIVRE_D_INTERACTION = {
  ...LIVRE_DES_ASSISES,
  'reglesOptionnelles.json': [...LIVRE_DES_ASSISES['reglesOptionnelles.json'], {
    id: 'conserver-les-apparences', type: 'reglesOptionnelles', label: 'Conserver les apparences',
    citation: 'LDB 08 l.93-101', group: 'Social', kind: 'flag', default: false,
  }],
} satisfies LivreDeTest;

export const CONVIVE = 'convive-du-banc';

const vide = catalogueDeTest({});
const source = { book: 'livre-de-base', page: 1 };
const espece = idDeFixtureSousCatalogue('species', 'espece-du-convive', undefined, vide);
const colonne = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-du-convive', 'colonne', vide);
const carriere = idDeFixtureSousCatalogue('career', 'carriere-du-convive', undefined, vide);
const classe = idDeFixtureSousCatalogue('classe', 'classe-du-convive', undefined, vide);
const caracteristiques = combattantDeTest().characteristics;

export const LIVRE_DU_CONVIVE = {
  'species.json': [{
    id: espece, type: 'species', label: 'Espèce du convive', refChar: { id: 'humain' }, refCareer: { id: colonne },
    movement: 4, fate: { fate: 2, resilience: 1, extra: 0 }, baseChar: caracteristiques,
    skills: [], talents: [], grantGroups: [], source,
  }],
  'classes.json': [{ id: classe, type: 'classes', label: 'Classe du convive', desc: 'Classe de test.', source, trappings: [] }],
  'careers.json': [{ id: carriere, type: 'careers', label: 'Carrière du convive', desc: 'Carrière de test.', class: { id: classe }, source }],
  'careerLevels.json': [{
    id: `${carriere}-1`, type: 'careerLevels', label: 'Premier niveau du convive', source,
    carriere: { id: carriere }, niveau: 1, skills: [], talents: [], characteristics: [],
    statut: { tier: 'argent', standing: 1 }, trappings: [],
  }],
  'motivations.json': [{ id: 'curieux', type: 'motivations', label: 'Curieux', reconnue: [], source }],
  'pregens.json': [{
    id: CONVIVE, type: 'pregens', label: 'Convive', desc: 'Fiche du convive de test.', source,
    species: { id: espece }, carrieres: { [carriere]: 1 }, initiales: caracteristiques,
    charAdvances: {}, skills: [], talents: [], trappings: [], spells: [],
    fate: 2, resilience: 1, xp: 0, motivation: { id: 'curieux' }, age: 30, sex: 'M',
    richesse: { monnaie: 'brass', count: { fixed: 0 } },
  }],
} satisfies LivreDeTest;
