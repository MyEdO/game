/** Les scènes éditées des essais. */
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, structureDeTest, TABLE_DU_BANC } from './monde/sceneCatalogue.testkit';

export const AUTRE_PERSONNAGE = 'autre-personnage-de-scene-test';
export const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'creatures.json': [
    ...LIVRE_DU_PERSONNAGE['creatures.json'],
    { ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id: AUTRE_PERSONNAGE, label: 'Autre personnage de la scène de test' },
  ],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'],
    { id: 'chaume', type: 'materials', label: 'Chaume de test', domain: 'roof', couverture: true },
  ],
  'props.json': [TABLE_DU_BANC, decorBoiteDeTest('brasero'), decorBoiteDeTest('tonneau')],
  'structures.json': [
    structureDeTest('mur-a-ossature-en-bois', 'mur'),
    structureDeTest('solide-porte-en-bois', 'porte'),
    structureDeTest('porte', 'porte'),
  ],
});
