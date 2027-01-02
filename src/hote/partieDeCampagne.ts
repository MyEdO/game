/** LA PARTIE D'UN JEU DE CAMPAGNE (MyEdO/game#5585, MyEdO/game#5994) : ce qu'un projet joué sur la carte de son paquet, où
 *  le temps ne passe que par le tour de campagne (`jouerLeTourDeCampagne`), expose à sa page : l'ouverture, sous les
 *  entrées d'un en-tête (`ouvrirLaCampagne`, MyEdO/game#7230), la sauvegarde
 *  (`SaveGame`), seul état durable, le rechargement, la projection et le tour ; et ce que sa page dit d'un tour joué, la
 *  chronique de ses faits et le lieu et les camps de chacune de ses rencontres. */
import { t } from '../i18n';
import { enListe } from '../lib/enListe';
import {
  lieuDuGroupe,
  campagneEnPartie,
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
  premierTour,
} from '../noyau/index';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import type { Livre } from '../data/schemas/catalogue/composition';
import { garanti } from '../lib/garanti';
import type { ContenuDUnJeu } from './contenu';
import type { ReglagesDeCampagne } from '../data/schemas/defs-scenes/reglages';
import type { Guide } from './guide';
import type { HerosPret } from './herosPrets';
import { refusDesResultats } from './jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe, rouvrirLaSauvegarde, type EntreesDeLEntete, type JeuOuvert, type PartieAuGroupe } from './partie';
import { PROJECTION_SANS_BORNE, type Projection } from './formesDeLaProjection';
import { projeter } from './projection';
import {
  jouerLesGestesAttendus,
  choisirSansJoueur,
} from './rencontre';
import { jouerLeTourDeCampagne, type RencontreJouee, type TourJoue } from './tour';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** L'offre d'un établissement (`prendreLOffre`). */
export interface OffreDuRepaire { etablissement: string; offre: string }

/** Ce qu'un jeu déclare du début de sa campagne : la minute de la partie neuve, l'Effet que joue son ouverture, bâti à
 *  chaque partie, et l'offre qui présente à une compagnie qui se fonde, au lieu de sa faction, les recrues des siens
 *  (`offrirDesRecrues`). MyEdO/game#5215 */
export interface OuvertureDuJeu {
  date: number;
  flow?: () => FlowDeScene;
  recrues?: OffreDuRepaire;
  /** Le numéro de son premier tour ; absent : 1. */
  tour?: number;
}

/** Ce qu'une partie neuve prend de son lancement : les règles maison que le joueur a changées, les livres qu'il a écartés (absents : ceux du jeu), le cœur de règles, les factions à des
 *  joueurs, le niveau et la garde de ses héros. */
export interface OptionsDUneNeuve {
  regles?: Composition['regles'];
  livresEcartes?: Composition['livresEcartes'];
  coeur?: Coeur;
  humaines?: readonly string[];
  niveau?: string;
  persisterLeHeros?: EntreesDeLaPartie['persisterLeHeros'];
}

/** La partie d'un jeu de campagne, telle que sa page la joue. */
export interface PartieDeCampagne {
  /** Ce dont partent ses parties neuves : la campagne et son ouverture. */
  depart: { readonly campagne: BuiltinCampaign; readonly ouverture?: OuvertureDuJeu };
  /** Le jeu ouvert de ses parties, celui des parties dérivées de leurs rencontres (`ouvrirLaRencontre`). */
  contenu: JeuOuvert<Livre>;
  /** Ses héros prêts ; vide, le groupe se compose à sa table. */
  prets: readonly HerosPret[];
  /** Les Activités que la semaine d'une bande préfère pour chacun, la première qui lui est offerte l'emportant (`preparerLaSemaine`). MyEdO/game#7875 */
  semaine: readonly string[];
  /** Une partie neuve aux dés de la graine `graine`, sous le cœur de règles `coeur` (absent : celui du jeu), sans proposer les livres `livresEcartes`, et les règles maison `regles`
   *  posées par-dessus celles du jeu, sur la carte du paquet, ses scènes et ses compagnies de départ, celles des factions `humaines` à des
   *  joueurs, au niveau `niveau` (`JeuOuvert.niveaux`), ouverte à l'écran de campagne au tour 1 ; `persisterLeHeros` garde ses héros hors
   *  de sa sauvegarde (absent : aucun). */
  ouvrir(graine: number, options?: OptionsDUneNeuve): PartieAuGroupe;
  /** Joue l'ouverture du jeu dans la partie neuve `o`, les jets de ses compagnies de départ soldés, dans la scène où elle
   *  se tient, celle du lieu du groupe si elle n'en a aucune : le même début à qui la joue et à qui l'observe ; lève son
   *  refus. MyEdO/game#5215 */
  jouerLOuverture(o: PartieAuGroupe): void;
  /** L'offre qui présente ses recrues à la compagnie qui se fonde ; `undefined` : le jeu n'en a pas. */
  recrues: OffreDuRepaire | undefined;
  /** Ce qui guide le joueur (`Guide`) : sa semaine 0, ses niveaux, ses bulles ; `undefined` : le jeu commence par la fondation. MyEdO/game#5215 */
  guide: Guide | undefined;
  /** Ses films : celui de son ouverture, et celui de chaque faction choisie. */
  films: ReglagesDeCampagne['films'];
  /** La sauvegarde de la partie `o`, datée de `date`. */
  sauver(o: PartieAuGroupe, date: string): SaveGame;
  /** La partie de la sauvegarde `save`, rouverte aux dés et sur la carte que la sauvegarde a gardés. */
  recharger(save: SaveGame, persisterLeHeros?: EntreesDeLaPartie['persisterLeHeros']): PartieAuGroupe;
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
  return ouvrirAuGroupe({ ...entrees, regles: { ...contenu.composition.regles, ...entrees.regles } }, contenu, persisterLeHeros, premierJeton, { ...campagneEnPartie(campagne), screen: 'campaign', ...(ouverture ? { gameTime: ouverture.date } : {}), ...(ouverture?.tour === undefined ? {} : { tourDeCampagne: premierTour(ouverture.date, entrees.graine, ouverture.tour) }) }, humaines);
}

/** La partie du jeu `contenu` sur la carte de sa campagne `campagne`, qui commence à son `ouverture`, ses héros prêts `prets`, les Activités préférées de ses semaines `semaine`, son joueur guidé par `guide`, ses `films`. */
export function partieDeCampagne<L extends Livre>(campagne: BuiltinCampaign, contenu: ContenuDUnJeu<L>, { ouverture, prets = [], semaine = [], guide, films }: { ouverture?: OuvertureDuJeu; prets?: readonly HerosPret[]; semaine?: readonly string[]; guide?: Guide; films?: ReglagesDeCampagne['films'] } = {}, cat: Catalogue = catalogueDuProcessus()): PartieDeCampagne {
  return {
    depart: { campagne, ouverture },
    contenu,
    prets,
    semaine,
    recrues: ouverture?.recrues,
    guide,
    films,
    ouvrir: (graine, { regles = {}, livresEcartes, coeur, humaines, niveau, persisterLeHeros = sansPersistance } = {}) => ouvrirLaCampagne(campagne, contenu, { ...entreesDuJeu(graine, regles, coeur, livresEcartes, contenu.cadence, cat), niveau }, persisterLeHeros, 0, ouverture, humaines),
    jouerLOuverture(o) {
      if (!ouverture?.flow) return;
      jouerLesGestesAttendus(o, [], {}, () => null);
      const { scene, campaignDoc } = o.partie.etat(), lieu = lieuDuGroupe(o.partie.etat());
      if (!scene) o.partie.entrer({ scene: garanti(campaignDoc?.scenes.find((x) => x.id === lieu?.scene.id), lieu?.scene.id ?? 'groupe', 'scène du départ') });
      const raison = refusDesResultats(o, [o.partie.jouerLeFlowDeScene({ flow: ouverture.flow(), commun: true })]);
      if (raison) throw new Error(raison);
    },
    sauver: (o, date) => snapshotSave(o.partie.etat(), date),
    recharger: (save, persisterLeHeros = sansPersistance) => rouvrirLaSauvegarde(save, contenu, persisterLeHeros, undefined, undefined, cat),
    projeterLaPartie: (o) => projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE),
    jouerLeTour: (o) => jouerLeTourDeCampagne(o, contenu, { choisir: choisirSansJoueur }),
  };
}

/** Les genres des faits de la vie matérielle d'un membre : son logement payé ou quitté, ce qu'il reçoit, l'argent qu'il
 *  gagne ou perd, la faim et la soif où il tombe ou dont il sort. MyEdO/game#5906 */
const GENRES_DE_LA_VIE_MATERIELLE: ReadonlySet<FaitApplique['genre']> = new Set(['logement', 'possession', 'argent', 'privation']);

/** L'entrée `e` du journal d'un tour va-t-elle à la chronique : un fait du tour, ou un fait de la vie matérielle. */
export const dansLaChronique = (e: EntreeDuJournal): boolean => e.sorte === 'tour' || (e.sorte === 'fait' && GENRES_DE_LA_VIE_MATERIELLE.has(e.fait.genre));

/** Une rencontre qu'un tour a révélée, telle que sa page la dit : son lieu, ou sa route et ses deux bouts, son nom, ses
 *  camps, « A et B contre C », et son combat, `null` quand elle s'est résumée sans combat (`resumerLaRencontre`). */
export interface RencontreDite { ou: EndroitDeLaCarte; nom: string; camps: string; combat: RencontreJouee['combat'] | null }

/** Celles des rencontres `rencontres` de la partie `o` que montre le plan `monde` de sa carte, chacune où il la montre
 *  (`endroitAuPlan`). */
export function rencontresDuPlan<R extends { ou: EndroitDeLaCarte }>(o: PartieAuGroupe, monde: PlanMisEnPage, rencontres: readonly R[]): R[] {
  return rencontres.flatMap((r) => {
    const ou = endroitAuPlan(o.partie.etat(), monde, r.ou);
    return ou ? [{ ...r, ou }] : [];
  });
}

/** Les rencontres du tour joué `tour`, dans l'ordre où son journal les révèle (`poserLesRencontres`), et celles que plusieurs camps se disputent encore (`suivreLIssue`), jouées ou résumées,
 *  chacune sous les noms que son fait garde : une compagnie dissoute depuis n'est plus à l'état. MyEdO/game#5959,
 *  MyEdO/game#6081, MyEdO/game#5982 */
export function rencontresDuTour({ rencontres, journal }: TourJoue): RencontreDite[] {
  const jouees = [...rencontres];
  return journal.flatMap((e, rang): RencontreDite[] => {
    if (e.sorte !== 'tour') return [];
    const enLice = e.fait.genre === 'issue' && e.fait.vaincus ? new Set([...e.fait.vainqueurs ?? [], ...e.fait.attendent ?? []].map((c) => c.id)) : undefined;
    const fait = enLice ? journal.slice(0, rang).flatMap((x) => (x.sorte === 'tour' && x.fait.genre === 'rencontre' && x.fait.camps.flat().some((c) => enLice.has(c.id)) ? [x.fait] : [])).pop() : e.fait;
    if (fait?.genre !== 'rencontre') return [];
    const enPresence = enLice ? fait.camps.filter((camp) => camp.some((c) => enLice.has(c.id))) : fait.camps;
    const cle = (camps: readonly (readonly string[])[]) => JSON.stringify(camps.map((camp) => camp.join()).sort());
    const camps = cle(enPresence.map((camp) => camp.map((c) => c.id)));
    const i = jouees.findIndex((r) => cle(r.camps) === camps);
    const [jouee] = i < 0 ? [] : jouees.splice(i, 1);
    return [{
      ...('lieu' in fait
        ? { ou: { lieu: fait.lieu.id }, nom: fait.lieu.nom }
        : { ou: { entre: [fait.route[0].id, fait.route[1].id], route: fait.idDeRoute }, nom: t('carte.route', { depart: fait.route[0].nom, arrivee: fait.route[1].nom }) }),
      camps: enPresence.map((camp) => enListe(camp.map((c) => c.nom))).join(' contre '),
      combat: jouee?.combat ?? null,
    }];
  });
}
