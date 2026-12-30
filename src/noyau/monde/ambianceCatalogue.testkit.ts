import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, MUR_DE_CHATEAU_DU_BANC, structureDeTest, terrainDeTest } from './sceneCatalogue.testkit';

const source = { book: 'livre-de-base', page: 1 };
const pluie = {
  density: 0.25, fallMs: 8, windMs: { x: 1, z: 0.5 }, largeurM: 0.03, longueurM: 0.4,
  ceilingM: 8, couleur: '#9bb6cb', opacity: 0.45,
};

export const LIVRE_D_AMBIANCE = {
  ...LIVRE_DE_SCENE,
  'ambiance.json': {
    id: 'ambiance', type: 'ambiance', label: 'Ambiance de test',
    fogTint: { visible: 1, explored: 0.4, unknown: 0.1 },
    iso: {
      stageBg: '#12131c',
      weather: {
        pluie: { tint: '#31445a', alpha: 0.15, precip: pluie },
        neige: { tint: '#dee9f6', alpha: 0.2, precip: { ...pluie, fallMs: 2, couleur: '#eff6ff' } },
        'pluie-diluvienne': { tint: '#2c3541', alpha: 0.3, precip: { ...pluie, density: 0.55 }, son: { id: 'orage' } },
      },
      precipitations: { legeres: { tint: '#31445a', alpha: 0.05, precip: { ...pluie, density: 0.05 } } },
      visibilite: {
        brouillard: {
          tint: '#a3aeba', alpha: 0.2,
          brume: { couleur: '#a3aeba', layers: [{ hauteurM: 0.5, alpha: 0.3 }, { hauteurM: 2, alpha: 0.15 }], povTightenK: 0.5 },
        },
      },
    },
    pov: {
      skyTop: '#5687af', fogIndoor: '#151623', fogOutdoor: '#93b3cf',
      depth: {
        outdoor: { farTiles: 26, fogStartT: 14, fogGamma: 1.4 },
        indoor: { farTiles: 12, fogStartT: 5, fogGamma: 2 },
      },
    },
  },
  'calendarPhases.json': [{ id: 'aube', type: 'calendarPhases', label: 'Aube du banc', seuil: 300, icon: 'temps/aube' }],
  'lightLevels.json': [
    { id: 'jour', type: 'lightLevels', label: 'Jour', scalar: 1, baseSightTiles: 40 },
    { id: 'crepuscule', type: 'lightLevels', label: 'Crépuscule', scalar: 0.45, baseSightTiles: 12 },
    { id: 'nuit', type: 'lightLevels', label: 'Nuit', scalar: 0.18, baseSightTiles: 5 },
    { id: 'tenebres', type: 'lightLevels', label: 'Ténèbres', scalar: 0, baseSightTiles: 0 },
  ],
  'lightTones.json': [
    { id: 'flamme', type: 'lightTones', label: 'Flamme du banc', couleur: '#ff9448', intensity: 1 },
    { id: 'lanterne', type: 'lightTones', label: 'Lanterne du banc', couleur: '#ffe6b3', intensity: 0.6 },
  ],
  'props.json': [
    { ...decorBoiteDeTest('feu-camp'), light: { radiusM: 10 } },
    { ...decorBoiteDeTest('brasero'), light: { radiusM: 8 } },
  ],
  'trappings.json': [{
    id: 'lanterne', type: 'trappings', label: 'Lanterne du banc', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source, passive: [{ op: 'light', radiusM: 20, tone: { id: 'lanterne' } }],
  }],
  'traits.json': [
    { id: 'infravision', type: 'traits', label: 'Infravision', source, capabilities: { seesInDark: true } },
    { id: 'vision-nocturne', type: 'traits', label: 'Vision nocturne', source, passive: [{ op: 'grantTalent', talent: { id: 'vision-nocturne' } }] },
  ],
  'talents.json': [{ id: 'vision-nocturne', type: 'talents', label: 'Vision nocturne', source, max: { bonusOf: 'initiative' }, test: null, specs: [], passive: [{ op: 'visionNocturne', rangeM: 20, extensionM: 20 }],
    variants: [{ when: { coeur: '5e' }, source, max: 1 }] }],
  'terrains.json': [
    ...LIVRE_DE_SCENE['terrains.json'],
    terrainDeTest('route', { swatch: '#937454' }),
    terrainDeTest('pave', { built: true }),
    terrainDeTest('sable'),
    terrainDeTest('eau', { walkable: false }),
    terrainDeTest('porte', { opaque: true, built: true }),
  ],
  'structures.json': [
    MUR_DE_CHATEAU_DU_BANC,
    { ...structureDeTest('cloture-en-clayonnage', 'mur'), occulte: false, couvertPenalty: 'intermediaire' },
    structureDeTest('mur-a-ossature-en-bois', 'mur'),
    structureDeTest('solide-porte-en-bois', 'porte'),
    structureDeTest('porte', 'porte'),
  ],
} satisfies LivreDeTest;
