import type { Scene } from '../noyau/monde/scene';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { buildEncounter } from '../noyau/monde/encounterAuthoring';

const W = 22;
const H = 16;

const MATIERES_ET_TOIT_DE_TEST = {
  reliefDefaults: { cliff: { id: 'terre' }, ramp: { id: 'terre' }, deck: { id: 'pierre' }, pilier: { id: 'pilier' } },
  roofDefaults: { material: { id: 'toit-ardoise' }, pitchDeg: 45, riseMaxStoreys: 1 },
} satisfies Pick<Scene, 'reliefDefaults' | 'roofDefaults'>;

/** Matières et toit des scènes du banc, indépendants de la semence du jeu à défaut de catalogue. */
export function reliefEtToitureDeTest(cat?: Catalogue): Pick<Scene, 'reliefDefaults' | 'roofDefaults'> {
  const { reliefDefaults, roofDefaults } = cat?.['semences-de-scene.json'] ?? MATIERES_ET_TOIT_DE_TEST;
  return structuredClone({ reliefDefaults, roofDefaults });
}

/**
 * Scène de FIXTURE pour les tests de combat (neutre, sans contenu de campagne), construite à l'appel
 * (#1692). Grille d'herbe praticable + un point de départ héros. Dimensions et `heroStart` fixés pour
 * rester un drop-in (les tests qui se déplacent relativement à (6,10) restent valides). Rencontre
 * `enc-mutants` (3 Mutants) : les tests de combat font `lancerLeCombat('enc-mutants')` puis adaptent les
 * combattants à leur cas (Taille, États…).
 */
export function testScene(): Scene {
  const enc = buildEncounter({
    id: 'enc-mutants',
    enemies: [
      { creature: { id: 'mutant' }, pos: { x: 16, y: 11 } },
      { creature: { id: 'mutant' }, pos: { x: 18, y: 12 } },
      { creature: { id: 'mutant' }, pos: { x: 17, y: 13 } },
    ],
  });
  return {
    type: 'scene',
    ...reliefEtToitureDeTest(),
    id: 'test-fixture',
    label: 'Terrain de test',
    desc: 'Scène neutre pour les tests de combat.',
    dimensions: { w: W, h: H },
    ambiance: 'exterieur',
    layers: [{ z: 0, tiles: new Array(W * H).fill('herbe') as Terrain[] }],
    entities: [{ id: 'start', kind: 'heroStart', pos: { x: 6, y: 10 } }, ...enc.entities],
    dialogues: [],
    triggers: [],
    encounters: [enc.encounter],
    flags: {},
  };
}
