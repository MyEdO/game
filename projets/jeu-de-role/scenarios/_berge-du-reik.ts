/** La rive du Reik où une barge est amarrée : le socle des scènes du scénario « Rencontres du Reik ». MyEdO/game#6595 */
import { buildScene, type Catalogue, type MapSpec, type Scene } from '../../../src/noyau';

/** Le pont principal de la barge, et la hauteur de la rive qui l'affleure (`vehicles.json › ponts`). */
export const PONT = 1;
const HAUTEUR_DU_PONT = 0.8;
/** La case du pont arrière que la rive touche. */
export const PONT_ARRIERE = { x: 4, y: 3 } as const;

/** Une rive de 14 cases sur 12 : l'eau au nord, une barge amarrée le long du bord, l'herbe au sud. */
export const bergeDuReik = ({ barge, entities = [], ...spec }: Pick<MapSpec, 'id' | 'label'> & Partial<MapSpec> & { barge: string }, cat: Catalogue): Scene => buildScene({
  size: [14, 12],
  terrain: 'eau',
  terrainRects: [{ rect: [0, 5, 14, 7], terrain: 'herbe' }],
  relief: [{ rect: [0, 5, 13, 11], height: HAUTEUR_DU_PONT }],
  heroStart: [4, 8],
  ...spec,
  entities: [
    { id: 'barge', kind: 'personnage', vehicule: { id: 'barge-fluviale' }, pos: { x: 6, y: 2 }, facing: 'E', label: barge },
    { id: 'bitte', kind: 'prop', decor: { id: 'bitte-d-amarrage' }, pos: { x: 2, y: 5 } },
    ...entities,
  ],
}, cat);
