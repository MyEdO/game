/** Les scènes construites des essais. */
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, structureDeTest, terrainDeTest } from './monde/sceneCatalogue.testkit';

export const source = { book: 'livre-de-base', page: 1 };
const canonDeTest = {
  id: 'canon-petit', type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Canon du plan de test',
  categorie: 'distance', subType: { id: 'armes-de-siege' }, siegeFootprint: 2,
  availability: 'limitee', qualities: [], price: { gold: 0, silver: 0, brass: 0 }, source,
} satisfies NonNullable<LivreDeTest['siege-engines.json']>[number];
export const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'terrains.json': [
    ...LIVRE_DE_SCENE['terrains.json'],
    terrainDeTest('pave', { built: true }), terrainDeTest('marbre', { built: true }),
    terrainDeTest('planches', { built: true }),
    terrainDeTest('eau', { ascii: '~', walkable: false }),
  ],
  'buildings.json': [
    ...LIVRE_DE_SCENE['buildings.json'],
    ...['forge', 'chapelle', 'taverne', 'echoppe'].map((id) => ({
      id, type: 'buildings' as const, label: id, maison: 'Type de bâtiment de la vitrine de test.',
      roofMaterial: { id: 'toit-ardoise' as const },
    })),
  ],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'],
    { id: 'chaume', type: 'materials', label: 'Chaume de test', domain: 'roof', couverture: true },
  ],
  'props.json': ['enseigne', 'foyer-de-forge', 'clocheton', 'etal-marche'].map((id) => ({
    id, type: 'props', label: id, volume: { capIdentite: 'S', primitives: [] },
  })),
  'structureAppearance.json': [
    ...['mur-en-bois', 'herse', 'mur-a-ossature-en-bois', 'cloison-basse-a-ossature-en-bois'].map((id) => ({
      id, type: 'structureAppearance' as const, label: id, kit: 'colombage' as const, face: '#665544', post: '#554433',
    })),
    {
      id: 'mur-en-pierre', type: 'structureAppearance', label: 'Mur crénelé du plan de test', kit: 'moellons',
      face: '#665544', post: '#554433',
      parapet: { heightLevelFrac: 0.32, epaisseurM: 0.4, merlonM: 1.2, creneauM: 0.8, merlonHeightPx: 6, cordonM: 0.1, cordonSaillieM: 0.06, arasePx: 3 },
    },
  ],
  'structures.json': [
    structureDeTest('mur-en-bois', 'mur'), structureDeTest('mur-en-pierre', 'mur'),
    structureDeTest('mur-a-ossature-en-bois', 'mur'), structureDeTest('porte-de-ville', 'porte'),
    structureDeTest('herse', 'porte', 'mur'),
  ],
  'creatures.json': ['gobelin', 'brute'].map((id) => ({
    ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id, label: id,
  })),
  'siege-engines.json': [canonDeTest, { ...canonDeTest, id: 'baliste', label: 'Baliste du plan de test' }],
});
