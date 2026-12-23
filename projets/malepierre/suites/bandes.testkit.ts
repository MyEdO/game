/** Les bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203) : deux bandes hors carte, et la campagne dont l'IA mène toutes les bandes (MyEdO/game#5215). */
import { entreeDe, flowFromEffects, type AdversaireDuCombat, type Jeu } from '../../../src/noyau';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import type { Bande } from '../livre';
import { leverLaBande, leverLaBandeAdverse, ouvrir, ouvrirLaCampagne } from '../partie';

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

/** La campagne de la graine `graine` où l'IA mène les huit bandes, le groupe sans membre rallié à la faction `faction`, dont
 *  il lit les fins, et la compagnie de cette faction, `bande`. MyEdO/game#5215 */
export function campagneSansJoueur(graine: number, faction: Bande): { o: PartieDeLHote; bande: AdversaireDuCombat['compagnie'] } {
  const o = ouvrirLaCampagne(graine, []);
  const bande = o.partie.etat().compagnies.find((c) => c.faction === faction)!.id;
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', ops: [{ op: 'changerDeFaction', faction: { id: entreeDe('factions', faction, o.partie.etat().catalogue)!.id } }] }]) });
  return { o, bande };
}
