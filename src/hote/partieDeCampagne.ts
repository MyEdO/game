/** LA PARTIE D'UN JEU DE CAMPAGNE (MyEdO/game#5585, MyEdO/game#5994) : ce qu'un projet joué sur la carte de son paquet, où
 *  le temps ne passe que par le tour de campagne (`jouerLeTourDeCampagne`), expose à sa page : l'ouverture, sous les
 *  entrées d'un en-tête (`ouvrirLaCampagne`, MyEdO/game#7230), la sauvegarde
 *  (`SaveGame`), seul état durable, le rechargement, la projection et le tour ; et ce que sa page dit d'un tour joué, la
 *  chronique de ses faits et le lieu et les camps de chacune de ses rencontres. */
import { enListe } from '../lib/enListe';
import {
  lieuDuGroupe,
  nomDeLaRoute,
  paquetDuJeu,
  placeById,
  snapshotSave,
  type BuiltinCampaign,
  type Coeur,
  type EndroitDeLaCarte,
  type EntreeDuJournal,
  type EntreesDeLaPartie,
  type FaitApplique,
  type FlowDeScene,
  type SaveGame,
  endroitAuPlan,
  type PlanMisEnPage,
} from '../noyau/index';
import type { Livre } from '../data/schemas/catalogue/composition';
import { garanti } from '../lib/garanti';
import type { ContenuDUnJeu } from './contenu';
import { refusDesResultats } from './jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type EntreesDeLEntete, type JeuOuvert, type PartieAuGroupe } from './partie';
import { PROJECTION_SANS_BORNE, projeter, type Projection } from './projection';
import {
  jouerLesGestesAttendus,
  choisirSansJoueur,
} from './rencontre';
import { jouerLeTourDeCampagne, type RencontreJouee, type TourJoue } from './tour';

/** L'offre d'un établissement (`prendreLOffre`). */
export interface OffreDuRepaire { etablissement: string; offre: string }

/** Ce qu'un jeu déclare du début de sa campagne : la minute de la partie neuve, l'Effet que joue son ouverture, bâti à
 *  chaque partie, et l'offre qui présente à une compagnie qui se fonde, au lieu de sa faction, les recrues des siens
 *  (`offrirDesRecrues`). MyEdO/game#5215 */
export interface OuvertureDuJeu {
  date: number;
  flow: () => FlowDeScene;
  recrues: OffreDuRepaire;
}

/** La partie d'un jeu de campagne, telle que sa page la joue. */
export interface PartieDeCampagne {
  /** Le jeu ouvert de ses parties, celui des parties dérivées de leurs rencontres (`ouvrirLaRencontre`). */
  contenu: JeuOuvert<Livre>;
  /** Une partie neuve aux dés de la graine `graine`, sous le cœur de règles `coeur` (absent : celui du jeu), sur la carte
   *  du paquet, ses scènes et ses compagnies de départ, celles des factions `humaines` à des joueurs, ouverte à l'écran de
   *  campagne au tour 1. */
  ouvrir(graine: number, coeur?: Coeur, humaines?: readonly string[]): PartieAuGroupe;
  /** Joue l'ouverture du jeu dans la partie neuve `o`, les jets de ses compagnies de départ soldés, dans la scène où elle
   *  se tient, celle du lieu du groupe si elle n'en a aucune : le même début à qui la joue et à qui l'observe ; lève son
   *  refus. MyEdO/game#5215 */
  jouerLOuverture(o: PartieAuGroupe): void;
  /** L'offre qui présente ses recrues à la compagnie qui se fonde ; `undefined` : le jeu n'en a pas. */
  recrues: OffreDuRepaire | undefined;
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

/** Une partie neuve du jeu `contenu` sous les entrées d'en-tête `entrees`, leurs règles maison posées par-dessus celles du
 *  jeu, sur la carte de sa campagne `campagne`, ses scènes et ses compagnies de départ, celles des factions `humaines` à
 *  des joueurs, ouverte à l'écran de campagne au tour 1, à la date de l'`ouverture` du jeu (absente : le début du
 *  calendrier) (`ouvrirAuGroupe`, héros persistés par `persisterLeHeros`, jetons numérotés à partir de `premierJeton`).
 *  MyEdO/game#7230 ; MyEdO/game#5215 */
export function ouvrirLaCampagne<L extends Livre>(campagne: BuiltinCampaign, contenu: JeuOuvert<L>, entrees: EntreesDeLEntete, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'], premierJeton: number, ouverture?: OuvertureDuJeu, humaines?: readonly string[]): PartieAuGroupe {
  const { id, scenes, worldMap, narratif } = paquetDuJeu(campagne);
  const campaignDoc = { scenes, startSceneId: scenes[0].id, narratif, projet: { id } };
  return ouvrirAuGroupe({ ...entrees, regles: { ...contenu.composition.regles, ...entrees.regles } }, contenu, persisterLeHeros, premierJeton, { campaignDoc, worldMap, screen: 'campaign', ...(ouverture ? { gameTime: ouverture.date } : {}) }, humaines);
}

/** La partie du jeu `contenu` sur la carte de sa campagne `campagne`, qui commence à son `ouverture`. */
export function partieDeCampagne<L extends Livre>(campagne: BuiltinCampaign, contenu: ContenuDUnJeu<L>, ouverture?: OuvertureDuJeu): PartieDeCampagne {
  return {
    contenu,
    recrues: ouverture?.recrues,
    ouvrir: (graine, coeur, humaines) => ouvrirLaCampagne(campagne, contenu, entreesDuJeu(graine, {}, coeur), sansPersistance, 0, ouverture, humaines),
    jouerLOuverture(o) {
      if (!ouverture) return;
      jouerLesGestesAttendus(o, [], {}, () => null);
      const { scene, campaignDoc } = o.partie.etat(), lieu = lieuDuGroupe(o.partie.etat());
      if (!scene) o.partie.entrer({ scene: garanti(campaignDoc?.scenes.find((x) => x.id === lieu?.scene.id), lieu?.scene.id ?? 'groupe', 'scène du départ') });
      const raison = refusDesResultats(o, [o.partie.jouerLeFlowDeScene({ flow: ouverture.flow(), commun: true })]);
      if (raison) throw new Error(raison);
    },
    sauver: (o, date) => snapshotSave(o.partie.etat(), date),
    recharger: (save) => rouvrirLaSauvegarde(save, contenu, sansPersistance),
    projeterLaPartie: (o) => projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE),
    jouerLeTour: (o) => jouerLeTourDeCampagne(o, contenu, { choisir: choisirSansJoueur }),
  };
}

/** Les genres des faits de la vie matérielle d'un membre : son logement payé ou quitté, ce qu'il reçoit, l'argent qu'il
 *  gagne ou perd, la faim et la soif où il tombe ou dont il sort. MyEdO/game#5906 */
const GENRES_DE_LA_VIE_MATERIELLE: ReadonlySet<FaitApplique['genre']> = new Set(['logement', 'possession', 'argent', 'privation']);

/** L'entrée `e` du journal d'un tour va-t-elle à la chronique : un fait du tour, ou un fait de la vie matérielle. */
export const dansLaChronique = (e: EntreeDuJournal): boolean => e.sorte === 'tour' || (e.sorte === 'fait' && GENRES_DE_LA_VIE_MATERIELLE.has(e.fait.genre));

/** Où se tient la rencontre `r` de la partie `o` : son lieu, ou sa route et ses deux bouts, et son nom. */
export function endroitDeLaRencontre(o: PartieAuGroupe, r: RencontreJouee): { ou: EndroitDeLaCarte; nom: string } {
  const carte = o.partie.etat().worldMap!;
  if ('lieu' in r) return { ou: { lieu: r.lieu.lieu }, nom: placeById(carte, r.lieu.lieu)!.label };
  const route = carte.routes.find((x) => x.id === r.route)!;
  return { ou: { entre: [route.a.id, route.b.id], route: route.id }, nom: nomDeLaRoute(carte, route) };
}

/** Celles des rencontres `rencontres` de la partie `o` que montre le plan `monde` de sa carte, chacune où il la montre
 *  (`endroitAuPlan`). */
export function rencontresDuPlan<R extends { ou: EndroitDeLaCarte }>(o: PartieAuGroupe, monde: PlanMisEnPage, rencontres: readonly R[]): R[] {
  return rencontres.flatMap((r) => {
    const ou = endroitAuPlan(o.partie.etat(), monde, r.ou);
    return ou ? [{ ...r, ou }] : [];
  });
}

/** Les camps de la rencontre `r`, « A et B contre C », chaque compagnie par son nom tel que son rapport le porte : une
 *  compagnie dissoute depuis n'est plus à l'état. MyEdO/game#5959, MyEdO/game#6081 */
export function compagniesDeLaRencontre(r: RencontreJouee): string {
  const nom = new Map(r.rapport.compagnies.map((c) => [c.id, c.label]));
  return r.camps.map((camp) => enListe(camp.map((id) => nom.get(id)!))).join(' contre ');
}
