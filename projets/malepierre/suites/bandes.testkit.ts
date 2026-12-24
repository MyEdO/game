/** Les bandes du projet malepierre levées par sa façade (`leverLaBande`, `leverLaBandeAdverse`) (MyEdO/game#5202,
 *  MyEdO/game#5203) : deux bandes hors carte, et sa campagne ouverte, gardée et relue comme sa page le fait, à un joueur ou
 *  dont l'IA mène toutes les bandes (MyEdO/game#5215). */
import { entreeDe, flowFromEffects, initialNet, type AdversaireDuCombat, type Jeu, type ResultatDeLAppel, type SaveGame } from '../../../src/noyau';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import type { Bande } from '../livre';
import { leverLaBande, leverLaBandeAdverse, ouvrir, partie } from '../partie';

const tenue = (o: Pick<PartieDeLHote, 'partie' | 'jetons'>): PartieDeLHote => ({ partie: o.partie, jetons: o.jetons, lignes: 0, jour: null });

/** La campagne neuve de la graine `graine`, chaque bande de `humaines` à un joueur, son ouverture jouée, le groupe sans
 *  membre dans la scène de son lieu. */
export function ouvrirLaCampagne(graine: number, humaines: readonly Bande[]): PartieDeLHote {
  const o = partie.ouvrir(graine, undefined, humaines);
  partie.jouerLOuverture(o);
  return tenue(o);
}
export const sauver = (o: PartieDeLHote, date: string): SaveGame => partie.sauver(o, date);
export const recharger = (save: SaveGame): PartieDeLHote => tenue(partie.recharger(save));

/** Ouvre une session en ligne, l'hôte et son invité présents, la compagnie `bande` affectée au siège de l'invité. */
export function ouvrirLaSession(o: PartieDeLHote, bande: AdversaireDuCombat['compagnie']): void {
  o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
  o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, 1] });
}

/** Ouvre un interlude d'une semaine pour la bande de `o`. MyEdO/game#5673 */
export const ouvrirLInterlude = (o: PartieDeLHote): ResultatDeLAppel =>
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', weeks: 1 }]), label: 'Interlude' });

/** Renvoie de la partie `o` les membres de la bande `adversaire`. */
export const renvoyerLaBandeAdverse = (o: PartieDeLHote, adversaire: AdversaireDuCombat): ResultatDeLAppel =>
  o.partie.renvoyerLesHeros(adversaire.membres, 'compagnie');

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
