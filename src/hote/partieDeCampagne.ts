/** LA PARTIE D'UN JEU DE CAMPAGNE (MyEdO/game#5585, MyEdO/game#5994) : ce qu'un projet joué sur la carte de son paquet, où
 *  le temps ne passe que par le tour de campagne (`jouerLeTourDeCampagne`), expose à sa page : l'ouverture, la sauvegarde
 *  (`SaveGame`), seul état durable, le rechargement, la projection et le tour ; et ce que sa page dit d'un tour joué, la
 *  chronique de ses faits et le lieu et les camps de chacune de ses rencontres. */
import {
  nomDeLaRoute,
  paquetDuJeu,
  placeById,
  snapshotSave,
  type BuiltinCampaign,
  type Coeur,
  type EntreeDuJournal,
  type FaitApplique,
  type SaveGame,
} from '../noyau/index';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { ContenuDUnJeu } from './contenu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type PartieAuGroupe } from './partie';
import { PROJECTION_SANS_BORNE, projeter, type Projection } from './projection';
import { jouerLeTourDeCampagne, type RencontreJouee, type TourJoue } from './tour';

/** La partie d'un jeu de campagne, telle que sa page la joue. */
export interface PartieDeCampagne {
  /** Une partie neuve aux dés de la graine `graine`, sous le cœur de règles `coeur` (absent : celui du jeu), sur la carte
   *  du paquet, ses scènes et ses compagnies de départ, ouverte à l'écran de campagne au tour 1. */
  ouvrir(graine: number, coeur?: Coeur): PartieAuGroupe;
  /** La sauvegarde de la partie `o`, datée de `date`. */
  sauver(o: PartieAuGroupe, date: string): SaveGame;
  /** La partie de la sauvegarde `save`, rouverte aux dés et sur la carte que la sauvegarde a gardés. */
  recharger(save: SaveGame): PartieAuGroupe;
  /** La projection de la partie `o`, sans borne. */
  projeterLaPartie(o: PartieAuGroupe): Projection;
  /** Joue le tour de campagne de la partie `o` ; rend ses rencontres jouées et le journal de ses appels au monde. */
  jouerLeTour(o: PartieAuGroupe): TourJoue;
}

/** Le projet ne garde aucun héros hors de sa sauvegarde. */
const sansPersistance = (): void => {};

/** La partie du jeu `contenu` sur la carte de sa campagne `campagne`. */
export function partieDeCampagne<L extends Livre>(campagne: BuiltinCampaign, contenu: ContenuDUnJeu<L>): PartieDeCampagne {
  return {
    ouvrir: (graine, coeur) => {
      const { id, scenes, worldMap, narratif } = paquetDuJeu(campagne);
      const campaignDoc = { scenes, startSceneId: scenes[0].id, narratif, projet: { id } };
      return ouvrirAuGroupe(entreesDuJeu(graine, contenu.composition.regles, coeur), contenu, sansPersistance, 0, { campaignDoc, worldMap, screen: 'campaign' });
    },
    sauver: (o, date) => snapshotSave(o.partie.etat(), date),
    recharger: (save) => rouvrirLaSauvegarde(save, contenu, sansPersistance),
    projeterLaPartie: (o) => projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE),
    jouerLeTour: (o) => jouerLeTourDeCampagne(o, contenu),
  };
}

/** Les genres des faits de la vie matérielle d'un membre : son logement payé ou quitté, ce qu'il reçoit, l'argent qu'il
 *  gagne ou perd, la faim et la soif où il tombe ou dont il sort. MyEdO/game#5906 */
const GENRES_DE_LA_VIE_MATERIELLE: ReadonlySet<FaitApplique['genre']> = new Set(['logement', 'possession', 'argent', 'privation']);

/** L'entrée `e` du journal d'un tour va-t-elle à la chronique : un fait du tour, ou un fait de la vie matérielle. */
export const dansLaChronique = (e: EntreeDuJournal): boolean => e.sorte === 'tour' || (e.sorte === 'fait' && GENRES_DE_LA_VIE_MATERIELLE.has(e.fait.genre));

/** Où se tient la rencontre `r` de la partie `o` : son lieu, ou les deux bouts de sa route, et son nom. */
export function endroitDeLaRencontre(o: PartieAuGroupe, r: RencontreJouee): { ou: { lieu: string } | { entre: [string, string] }; nom: string } {
  const carte = o.partie.etat().worldMap!;
  if ('lieu' in r) return { ou: { lieu: r.lieu.lieu }, nom: placeById(carte, r.lieu.lieu)!.label };
  const route = carte.routes.find((x) => x.id === r.route)!;
  return { ou: { entre: [route.a.id, route.b.id] }, nom: nomDeLaRoute(carte, route) };
}

/** Les noms `noms` en liste : « A », « A et B », « A, B et C ». */
const enListe = (noms: readonly string[]): string => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}`);

/** Les camps de la rencontre `r`, « A et B contre C », chaque compagnie par son nom tel que son rapport le porte : une
 *  compagnie dissoute depuis n'est plus à l'état. MyEdO/game#5959, MyEdO/game#6081 */
export function compagniesDeLaRencontre(r: RencontreJouee): string {
  const nom = new Map(r.rapport.compagnies.map((c) => [c.id, c.label]));
  return r.camps.map((camp) => enListe(camp.map((id) => nom.get(id)!))).join(' contre ');
}
