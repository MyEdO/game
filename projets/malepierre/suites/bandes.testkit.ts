/** Les deux bandes du projet malepierre levées par sa façade (`leverLeMembre`, `leverLaBandeAdverse`), chaque membre
 *  créé par le brouillon suivant de la partie mené (`brouillonMene`) (MyEdO/game#5202, MyEdO/game#5203). */
import { brouillonDeLaPartie, type AdversaireDuCombat } from '../../../src/noyau';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { brouillonMene, leverLaBandeAdverse, leverLeMembre, ouvrir } from '../partie';

/** La partie de la graine `graine` et ses deux bandes : `groupe` membres levés au groupe, puis `adverses` dans une
 *  compagnie adverse ; `adversaire`, la bande adverse entière telle qu'une rencontre la nomme. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieDeLHote; adversaire: AdversaireDuCombat } {
  const o = ouvrir(graine);
  for (let i = 0; i < groupe; i++) leverLeMembre(o, brouillonMene(brouillonDeLaPartie(graine, o.brouillons++)));
  return { o, adversaire: leverLaBandeAdverse(o, adverses).adversaire };
}
