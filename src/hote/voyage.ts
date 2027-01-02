/** Le décor de voyage d'un groupe, commun aux destinations. MyEdO/game#5236, #6459 */
import { arena, avecLaLisiere, sceneEnJeu, type Combatant, type Lisiere } from '../noyau';
import { apparenceDuCombattant } from './figurinesEnVue';
import { terrainDeLaScene } from './projection';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

export interface FondDuVoyage {
  destination: { id: string; nom: string; terrain: string; lumiere: string; lisiere: Lisiere };
  groupe: readonly { c: Combatant; gisant: boolean }[];
}

/** Une scène de la destination, sa lisière semée et les apparences des voyageurs dans leur ordre. */
export function voyageEnVue({ destination: d, groupe }: FondDuVoyage, cat: Catalogue = catalogueDuProcessus()) {
  const arene = arena({ id: `fond-${d.id}`, label: d.nom, w: 7, h: Math.max(4, groupe.length), terrain: d.terrain }, cat);
  const scene = avecLaLisiere({ ...arene, ambientLight: d.lumiere }, d.lisiere, cat);
  return {
    terrain: terrainDeLaScene(sceneEnJeu(scene, cat), cat),
    voyageurs: groupe.map(({ c, gisant }) => ({ apparence: apparenceDuCombattant(c, cat), gisant })),
  };
}
