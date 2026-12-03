/** Les deux bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203). */
import type { AdversaireDuCombat } from '../../../src/noyau';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { leverLaBande, leverLaBandeAdverse, ouvrir } from '../partie';

/** La partie de la graine `graine` et ses deux bandes : `groupe` membres levés au groupe, puis `adverses` dans une
 *  compagnie adverse ; `adversaire`, la bande adverse entière telle qu'une rencontre la nomme. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieDeLHote; adversaire: AdversaireDuCombat } {
  const o = ouvrir(graine);
  leverLaBande(o, groupe);
  return { o, adversaire: leverLaBandeAdverse(o, adverses).adversaire };
}
