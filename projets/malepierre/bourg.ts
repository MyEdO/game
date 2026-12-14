/**
 * LE BOURG où la bande vend son butin (MyEdO/game#5219) : une scène au schéma de Scène (`buildScene`), le départ du
 * groupe, et à côté un armurier et une tavernière de ville, qui vend vivres et repas ; plan, lumière et marchands sont des
 * valeurs d'adaptation (MyEdO/game#5201 § 7, #5742).
 */
import { buildScene, type Scene } from '../../src/noyau';

/** Le marchand du bourg. */
export const MARCHAND = 'marchand';

/** Le bourg, en plein jour : le groupe part en (1, 1), l'armurier et la tavernière se tiennent à côté. */
export function bourg(): Scene {
  const scene = buildScene({ id: 'bourg', label: 'Bourg', size: [6, 6], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', encounters: [] });
  scene.entities.push({
    id: MARCHAND, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' },
  } satisfies Scene['entities'][number], {
    id: 'taverniere', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 2 }, merchant: { archetype: { id: 'taverniere' }, settlement: 'ville' },
  } satisfies Scene['entities'][number]);
  return scene;
}
