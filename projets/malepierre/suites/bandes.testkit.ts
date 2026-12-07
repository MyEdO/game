/** Les deux bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203). */
import type { AdversaireDuCombat, Jeu } from '../../../src/noyau';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { leverLaBande, leverLaBandeAdverse, ouvrir } from '../partie';

/** Un fait du journal de la partie. */
type FaitDuJournal = Extract<Jeu['journal'][number], { sorte: 'fait' }>['fait'];

/** La partie de la graine `graine` et ses deux bandes : `groupe` membres levés au groupe, puis `adverses` dans une
 *  compagnie adverse ; `adversaire`, la bande adverse entière telle qu'une rencontre la nomme ; `faits`, chaque fait
 *  que les levées écrivent au journal, qui ne garde que ses dernières lignes. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieDeLHote; adversaire: AdversaireDuCombat; faits: FaitDuJournal[] } {
  const o = ouvrir(graine);
  const faits: FaitDuJournal[] = [];
  const desabonner = o.partie.abonner((etat, prev) => {
    for (const e of etat.journal) if (e.sorte === 'fait' && !prev.journal.includes(e)) faits.push(e.fait);
  });
  try {
    leverLaBande(o, groupe);
    return { o, adversaire: leverLaBandeAdverse(o, adverses).adversaire, faits };
  } finally {
    desabonner();
  }
}
