/** Les scènes des essais du verdict. */
import type { Warning } from './validateScene/avis';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, TABLE_DU_BANC, structureDeTest, terrainDeTest } from './monde/sceneCatalogue.testkit';
import { profilDeTest } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

export const source = { book: 'livre-de-base', page: 1 };
export const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'terrains.json': [
    ...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('pave', { built: true }), terrainDeTest('eau', { walkable: false }),
  ],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'],
    { id: 'plan-du-banc', type: 'materials', label: 'Plan du banc', domain: 'roof', vueDeDessus: true },
  ],
  'structures.json': [
    structureDeTest('porte', 'porte'), structureDeTest('solide-porte-en-bois', 'porte'),
    structureDeTest('mur-a-ossature-en-bois', 'mur'), structureDeTest('mur-en-bois', 'mur'), structureDeTest('mur-en-pierres-seches', 'mur'),
    { ...structureDeTest('cloture-en-clayonnage', 'mur'), occulte: false },
  ],
  'structureAppearance.json': ['mur', 'auberge-relais-imperiale'].map((id) => ({
    id, type: 'structureAppearance', label: id, kit: 'colombage', face: '#665544', post: '#554433',
  })),
  'creatures.json': [...LIVRE_DU_PERSONNAGE['creatures.json'], ...['brute', 'gobelin'].map((id) => ({
    ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id, label: `${id} de la scène de test`,
  }))],
  'species.json': [{
    id: 'humains-reiklander', type: 'species', label: 'Espèce jouable du banc', refChar: { id: 'humain' }, refCareer: { id: 'humain' },
    movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(), skills: [], talents: [], grantGroups: [], source,
  }],
  'planDeBestiaire.json': [
    ...LIVRE_DU_PERSONNAGE['planDeBestiaire.json'],
    ...['amibe', 'goule', 'sangsue-geante'].map((id) => ({ id, type: 'planDeBestiaire' as const, label: id, omis: 'Pas de rendu attendu.', localisations: 'humanoide' as const, maison: 'fixture' })),
  ],
  'traits.json': [{ id: 'corruption', type: 'traits', label: 'Corruption', specsSource: 'exposureLevels', source }],
  'props.json': [
    TABLE_DU_BANC,
    ...['coffre', 'bureau', 'chaise', 'stalle-ecurie', 'abreuvoir'].map((id) => ({
      id, type: 'props' as const, label: id, volume: { capIdentite: 'S' as const, primitives: [] },
    })),
    { id: 'brasero', type: 'props', label: 'Brasero de test', solid: true, volume: { capIdentite: 'S', primitives: [
      { kind: 'box', center: { xM: 0, yM: 0, hM: 0.4 }, size: { xM: 0.8, yM: 0.8, hM: 0.8 }, material: 'bois-chene' },
    ] } },
  ],
  'lieux-services.json': [
    { id: 'auberge', type: 'lieux-services', profil: 'auberge', label: 'Auberge', icon: 'repos/lit', hebergement: true },
    { id: 'temple', type: 'lieux-services', label: 'Temple', icon: 'foi/chapelle' },
    { id: 'port', type: 'lieux-services', profil: 'port', label: 'Port', icon: 'voyage/ancre' },
  ],
  'vehicles.json': [{
    id: 'diligence', type: 'vehicles', label: 'Diligence de test', icon: 'voyage/diligence', source,
    hull: { char: { endurance: 40, B: 50 }, bodyShape: 'vehicule', footprint: 2 }, voies: [{ voie: { id: 'terrestre' } }],
  }],
  'apparences.json': [
    { id: 'epee', type: 'apparences', label: 'Épée' },
    { id: 'hache', type: 'apparences', label: 'Hache' },
    { id: 'hache_naine', type: 'apparences', label: 'Hache naine', shape: { id: 'hache' } },
  ],
  'weaponGroups.json': [{ id: 'base', type: 'weaponGroups', label: 'Groupe de test', kind: 'weapon', source }],
  'activities.json': [{
    id: 'charge', type: 'activities', label: 'Charge du banc', icon: 'journal/charge', sceneKind: 'combat', contexts: ['bataille-round'],
    rounds: 2, source,
  }],
  'books.json': [{ id: source.book, type: 'books', label: 'Livre du banc', abbr: 'Banc', langue: 'fr', folder: null }],
  'skills.json': [
    { id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'force', acces: 'base', source },
    { id: 'perception', type: 'skills', label: 'Perception', characteristic: 'initiative', acces: 'base', source },
  ],
  'disponibilite.json': {
    id: 'disponibilite', type: 'disponibilite', label: 'Disponibilité au port du banc',
    dispoPct: [], barterRatios: [], colonneParTaille: { 1: 'village' }, provenanceDeColonneParTaille: { maison: 'Taille du port de test.' },
  },
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: 'arme-simple', type: 'trappings', label: 'Arme de test', accord: 'feminin', categorie: 'melee', subType: { id: 'base' },
    enc: 1, availability: 'commune', reach: 'Moyenne', localisation: null, pa: null, damage: { plusBF: true, flat: 4 },
    qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source,
  }],
});

export function base() {
  const s = emptyScene('scene-test', 5, 5, CAT);
  s.id = 'A';
  return s;
}
export const msgs = (w: Warning[]) => w.map((x) => x.message);
