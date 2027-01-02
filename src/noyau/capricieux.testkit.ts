/** Un interlocuteur de scène, et le Trait de fixture qui rend son humeur capricieuse. MSRC 52 l.19-29 */
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { TraitList } from '../engine/statEntry';
import type { Jeu } from './etat';
import { emptyScene } from './monde/sceneNeuve';

export const CAPRICIEUX_DE_TEST = 'capricieux-de-test';
export const TRAIT_CAPRICIEUX = { id: CAPRICIEUX_DE_TEST, type: 'traits', label: 'Capricieux de test', source: { book: 'livre-de-base', page: 0 }, capabilities: { humeurCapricieuse: true } };
/** Pose ce Trait pour les tests du bloc qui l'appelle. */
export const poserLeTraitCapricieux = (): void => poserLeDataset('traits', (livre) => [...livre, TRAIT_CAPRICIEUX] as never);

/** La scène où le groupe parle à un PNJ qui porte `traits` et est des Groupes `groupes`. */
export function interlocuteurDeTest(traits: TraitList, groupes: readonly string[] = []): Pick<Jeu, 'scene' | 'dialogue'> {
  const scene = emptyScene('scene-du-pnj', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: 'humain' }, statblock: { type: 'statblock', label: 'Pnj', char: {}, traits, groupes } } as never);
  return { scene, dialogue: { nodeId: 'n', session: 1, speakerId: 'pnj', dialogue: { id: 'd', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [] }] } as never } };
}
