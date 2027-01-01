/** La séance d'un joueur : la partie qu'elle tient, ce qu'il y regarde, et ce qui s'en lit. */
import { t } from '../../../src/i18n';
import type { PartieDeCampagne } from '../../../src/hote/partieDeCampagne';
import type { Visite } from '../immersion';
import type { GroupeEnVisite } from '../groupeEnVille';
import type { SorteDePartie } from '../../../src/hote/coop/protocol';
import { type CoupJoue, type PartieDeLHote, journalRelu } from '../../../src/hote/jouerLeJeu';
import { type AffaireOuverte, type LancementDePartie, type VisiteOuverte, ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { reglesDuStockage } from '../../../src/hote/reglesMaison';
import type { IssueDeLaSemaineZero } from '../../../src/hote/guide';
import type { IssueDeRencontre, RencontreClose } from '../../../src/hote/rencontre';
import type { SemaineAPreparer } from '../../../src/hote/semaine';
import { type JeuQuiRelitSesSauvegardes, avisDesRetraits } from '../../../src/hote/sauvegardes';
import type { Stockage, avecLaMemoire } from '../../../src/lib/stockage';
import type { TenueAuCommerce } from '../../../src/hote/commerce';
import type { BataillesEnFond } from '../../../src/hote/bataillesEnFond';
import type { RosterDuJeu } from '../../../src/hote/roster';
import { musique } from '../musique';
import type { dessinsDeLaPage, installerLaPage } from '../page';
import type { MotsDesCommandes } from '../../kit/commandes';
import type { SujetDeConversation, marcheEnScene } from '../../../src/hote/enScene';
import type { OngletDeFiche } from '../../../src/hote/ficheEnScene';
import { REGARD_NEUF, type RegardAuComptoir } from '../../../src/hote/comptoirEnScene';
import type { VueDeLaSemaine } from '../../kit/semaineDeScene';
import type { RoutePrise } from '../../../src/hote/bilanDeLaRoute';
import { semaineAuJournal, tourDUneSemaine } from '../../../src/hote/bilanDeLaSemaine';
import type { Jeu, Ligne, PanneauDeLHote } from '../../../src/hote/elements';
import type { EcranDeLaCarte, EcranDeLaCarteOuvert } from '../ecranDeLaCarte';
import type { monterLaGestion } from '../pageDeGestion';
import type { PageDuDomaine } from '../partieDeGestion';
import type { monterLeVoile } from '../voile';
import type { monterLEcranDeScene } from '../ecranDeScene';
import { fouilleDuTourJoue } from '../../../src/hote/gainsEnScene';
import { gravureDeLaFouille, rencontreEnScene } from '../../../src/hote/rencontreEnScene';
import { refusDeRendreLaVisite } from '../../../src/hote/tour';

/** La partie n'a pas pu s'écrire au stockage de la page. */
export const EN_MEMOIRE = 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.';

/** Le geste qui rend le groupe à sa route. */
export const REPARTIR = 'Reprendre la route';

/** D'où la page ouvre la partie du groupe, et où sa sortie ramène : son libellé, son nom au menu de pause, et ce que la composition du groupe en dit. */
export const SORTIES = {
  carte: { libelle: 'Retour à la carte', auMenu: 'Revenir à la carte', aide: 'Réunissez jusqu’à quatre héros. Cette partie distincte commence sur la carte initiale et conserve votre observation.' },
  titre: { libelle: 'Écran titre', auMenu: 'Revenir à l’écran titre', aide: 'Réunissez jusqu’à quatre héros : créez-les, ou recrutez-les parmi les voyageurs de la salle.' },
  essai: { libelle: 'Retour à l’éditeur', auMenu: 'Revenir à l’éditeur', aide: '' },
  enLigne: { libelle: t('ecran.table.retour'), auMenu: t('ecran.table.retour'), aide: '' },
};

/** Rend la main à la page, ou lui remet la partie `autre` à ouvrir à la place de celle-ci. */
type SaveGame = ReturnType<PartieDeCampagne['sauver']>;
export type Retour = (autre?: SaveGame) => void;

export interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; annoncer(texte: string): void; fermer(): void };
}

/** La table d'une partie en ligne, vue de la session d'un de ses joueurs : ce que sa session lui dit. MyEdO/game#5325 */
export interface TableDeLaSession {
  /** Ce que joue sa partie ; `null` : c'est le monde de l'hôte. */
  sorte: SorteDePartie | null;
  /** Montre la table. */
  montrer(): void;
  /** Le joueur dit sa bande prête. */
  fondee(): void;
  /** Le joueur a donné ses ordres de la semaine. */
  ordonnee(): void;
  /** Un geste vient de se jouer dans la partie `o`. */
  jouee(o: PartieDeLHote): void;
  /** HÔTE : l'affaire du tour, ou la fenêtre ouverte au monde, est au joueur du siège `siege`. */
  ailleurs?(siege: number, sorte: 'affaire' | 'jet'): void;
  /** HÔTE : la rencontre que se livrent plusieurs joueurs s'ouvre ; la table la mène, puis `poursuivre` reçoit le travail que
   *  `rendre` en rend. MyEdO/game#6358 */
  partagee?(affaire: Pick<AffaireOuverte, 'derivee' | 'recus'> & { rendre(issue: IssueDeRencontre['issue']): CoupJoue }): void;
  /** INVITÉ : l'affaire reçue est jouée dans `derivee`, sur l'`issue` de sa rencontre, d'une visite sans issue. */
  rendue?(derivee: PartieDeLHote, issue?: RencontreClose['issue']): void;
}

type PartieDuJoueur = ReturnType<typeof ouvrirLaPartieJoueur>;
type Etat = ReturnType<PartieDeLHote['partie']['etat']>;
export type Sortie = typeof SORTIES[keyof typeof SORTIES];
export type Brouillon = ReturnType<PartieDuJoueur['aComposer']>;
/** La semaine que la bande prépare, les membres que le joueur y a choisis, et ce que montre le panneau d'un groupe. */
export interface SemaineOuverte { page: SemaineAPreparer; choisis: readonly string[]; volet: 'ordre' | 'seul' | 'nommer' }

/** Le jeu de campagne d'où la séance s'ouvre, et ce que sa page lui prête. */
export interface Campagne {
  campagne: PartieDeCampagne;
  projet: JeuQuiRelitSesSauvegardes;
  garde: ReturnType<typeof avecLaMemoire>;
  stockage: Stockage | null;
  poser: ReturnType<typeof installerLaPage>;
  decor: readonly string[];
  page: AbortSignal;
  commandes: MotsDesCommandes;
  promenade?: Promenade;
  /** Où le jeu garde les personnages du joueur, d'une partie à l'autre. */
  roster?: RosterDuJeu;
  /** Les batailles que personne ne voit, jouées hors du fil de la page. MyEdO/game#7989 */
  fond?: BataillesEnFond;
  /** Un jeu qui se joue en scène y met ses combats, leur pause réglant ces règles. */
  motDuRetour: string;
}

/** Ce que la séance tient d'une partie neuve dont le jeu a un guide (`Guide`), de la faction choisie à la bande qui se fonde : la vraie campagne, d'où elle s'ouvre, sa faction, sa
 *  graine et son cœur ; la semaine 0 en cours (`restes` : la troupe prêtée telle qu'elle en est, `finir` : ce qui l'arrête), comment elle a fini et qui en revient. MyEdO/game#5215 */
export interface SemaineZero extends Pick<Campagne, 'campagne' | 'roster' | 'fond'> {
  faction: string;
  graine: number;
  coeur: ReturnType<PartieDuJoueur['coeur']>;
  enCours: { restes: ReturnType<PartieDuJoueur['preter']>; finir: () => void } | null;
  issue: IssueDeLaSemaineZero | null;
  /** Rend la main à la table d'une partie en ligne. */
  aLaTable?: () => void;
  pretes: ReturnType<ReturnType<PartieDuJoueur['preter']>> | undefined;
}

/** Qui prend la suite du groupe anéanti : la séance laissée, son monde ouvert, s'il reprend ce que sa compagnie tenait, et le brouillon levé de qui
 *  tient la scène du départ. MyEdO/game#7026 */
export interface Heritage { laissee: EtatDeSeance; reprendre: boolean; brouillon: Brouillon | null }

/** Ce que la séance tient de sa partie et de ce que le joueur y regarde. */
export interface EtatDeSeance {
  depart: LancementDePartie['depart'];
  reprise: LancementDePartie['reprise'];
  retour: Retour;
  sortie: Sortie;
  tableEnLigne?: TableDeLaSession;
  semaineZero: SemaineZero | null;
  heritage: Heritage | null;
  /** Le niveau (`Guide.niveaux`) que le joueur tient à l'écran qui les offre ; `null` : il n'est pas ouvert. */
  niveauTenu: string | null;
  joueur: PartieDuJoueur;
  o: PartieDuJoueur['o'];
  /** La visite du site où le groupe est arrivé avec son employeur, jouée dans sa partie dérivée. */
  visite: VisiteOuverte | null;
  /** La partie telle que le dernier geste l'a laissée hors combat, le monde ou la visite en cours : ce que rejoue un combat (`rejeuEnScene`) ; `null` : rien à reprendre. MyEdO/game#8041 */
  avant: SaveGame | null;
  /** La bande telle que sa semaine l'a prise : ses pages montrent encore qui la quitte ou meurt pendant qu'elle se joue. */
  bandeDeLaSemaine: ReadonlyMap<string, Etat['party'][number]>;
  /** Les cases que le groupe vient de parcourir, que la scène montre pas à pas, et la scène que la page montre. */
  chemin: ReturnType<typeof marcheEnScene>;
  sceneVue?: string;
  /** À qui le groupe parle quand s'ouvre l'écran de son lieu : le meneur d'une compagnie de passage, ou ce qui tient un
   *  établissement. */
  aborde: string | null;
  /** Le sujet qu'il aborde avec qui traite ; tout geste joué en revient. */
  sujet: SujetDeConversation | null;
  /** Le chapitre clos que le joueur a lu : `undefined` tant que la page n'a montré aucune scène, qui tient pour lu celui qu'elle trouve. */
  chapitreLu?: string | null;
  /** Les métiers ouverts au meneur (`passagesDuMeneur`) sur lesquels il s'est décidé : `undefined` tant que la page n'a montré aucune scène. */
  metiersVus?: readonly string[];
  /** Qui a parlé en dernier au groupe, et ce qu'il disait en dernier. */
  parole: { id: string; nom: string; dit: string } | null;
  /** `domaine` : une page du domaine du groupe (`domaine`) ; `roles` : ceux de la route qui se prépare ; `pistes` : l'affaire à suivre ;
   *  `visite` : les établissements d'un lieu qui offre plus que son pied n'a de touches. */
  ouvert: 'carte' | 'carnet' | 'compagnie' | 'roles' | 'domaine' | 'pistes' | 'reserve' | null;
  /** La page du domaine ouverte, et ce que le joueur y prépare. */
  domaine: { page: PageDuDomaine; tenue: TenueAuCommerce } | null;
  /** Le membre du groupe que montre la page de sa compagnie. */
  membre: string | null;
  /** La chose ouverte à la page de leurs besoins (`TOUS_LES_BESOINS` : aucune en particulier), `null` à celle de la bande. */
  besoins: string | null;
  /** La troupe que le joueur y a choisie à sa place, et s'il a demandé de renvoyer ce membre. */
  troupe: string | null;
  renvoyer: boolean;
  /** Ce que le joueur songe à faire de la réserve de sa bande. */
  gesteDeReserve: string | null;
  /** L'onglet de la fiche en scène, qui tient d'un membre à l'autre, et le geste à choix que le joueur y a déroulé. */
  onglet: OngletDeFiche;
  deroule: string;
  /** Ce que le joueur regarde de l'échoppe ouverte. */
  regard: RegardAuComptoir;
  /** Le lieu dont le groupe a rejoint la scène : l'écran d'un lieu où il vient d'arriver, ou que le tour a rouvert, y mène. */
  enPlace?: string;
  origine: string | null;
  /** Le joueur a dit où son histoire commence, et choisit qui la vit ; le héros prêt qu'il y a pris. */
  origineDite: boolean;
  pret: string | null;
  /** Le personnage que le joueur compose : son brouillon, le héros qu'il a donné, le volet montré ; `ouvert` : il tient l'écran. */
  enComposition: { brouillon: Brouillon; heros: Etat['party'][number]; volet: 'peuple' | 'metier'; ouvert: boolean; noms: number } | null;
  semaine: SemaineOuverte | null;
  /** La page de la semaine telle que le joueur l'a validée, montrée tant qu'elle se joue. */
  semainePassee: Omit<VueDeLaSemaine, 'attente'> | null;
  /** Ce que la bande a vécu depuis le début de sa semaine, le tour où elle l'a commencée, et vrai quand son bilan attend d'être lu : en
   *  ligne, la partie reçue s'ouvre sur celui de la semaine que l'hôte vient de clore. */
  bilanDu: boolean;
  vecue: ReturnType<typeof semaineAuJournal>;
  tourVecu: number | null;
  /** Combien des moments de cette semaine le joueur a lus, avant son bilan. */
  momentsLus: number;
  /** La bande est entrée dans le quartier qu'elle vient de prendre : ce qui reste de sa semaine et son bilan attendent qu'elle en revienne. */
  auQuartierPris: boolean;
  /** Ce que le journal a dit depuis le dernier geste du joueur, que la scène montre. */
  depuis: number;
  /** Où commence au journal le voyage en cours, que la carte raconte. */
  voyageDepuis: number;
  /** D'où et quand le groupe a pris la route qu'il suit au jour le jour ; `null` : aucune, ou son bilan est lu. MyEdO/game#7967 */
  routeDepuis: RoutePrise | null;
  /** Le lieu que le joueur a choisi sur la carte vue de son camp ; `null` : celui qu'elle choisit. */
  quartier: string | null;
  panneau: PanneauDeLHote;
  refus: string | null;
  journal: Ligne[];
  /** Les lignes de la visite en cours, que le rapport rendu au monde redonne (`repartir`). MyEdO/game#7558 */
  enVisite: Ligne[];
  /** Ce que la séquence en cours donne au groupe, dit à l'écran du lieu où elle le rend. MyEdO/game#7459 */
  recus: CoupJoue['resultats'];
  recusDits: boolean;
  /** La partie se garde dès son départ ; sous une faction, dès la création de son chef commencée ou son premier membre. */
  engagee: boolean;
  /** Ce que le joueur regarde avant son départ, l'id de son entité : une faction à choisir (`factionAChoisir`), un chef ou un membre de sa bande (`fondationDeScene`). */
  regardee?: string;
  /** Ce que le joueur regarde à l'étape de la création ; vide, ce qu'elle a retenu. */
  regarde: string;
  /** Vrai tant que quitter perdrait un groupe entamé, hors de toute sauvegarde : la page demande une réponse. */
  abandon: boolean;
  /** En ligne, ses ordres donnés : la carte ou sa bande, que le joueur relit sans plus rien y jouer. */
  lecture: 'carte' | 'bande' | null;
  retirees: ReturnType<typeof avisDesRetraits>;
  fermerLeLieu: Jeu | null;
  /** La ville où le groupe peut marcher, et sa promenade en cours : `null` tant qu'un combat l'a fermée, à rouvrir ; `dit` : ce qu'elle a annoncé en dernier ; `relire` : sa conversation a changé ; et les gestes
   *  que la séance lui prête (`gestesDePromenade.ts`). */
  destination?: Visite;
  balade?: {
    controle: ReturnType<Promenade['ouvrir']> | null; groupe: GroupeEnVisite; scenario: string; dit: string | null;
    relire(): void; reprendreLaPage(): void;
  };
  /** Un calcul du tour attend que la page ait peint : aucun geste ne part. MyEdO/game#7392 */
  calculDu: boolean;
  /** En ligne, un autre joueur tient l'affaire ou la fenêtre du monde : la suite l'attend (`poursuivre`). */
  ailleurs: boolean;
  /** La carte du tour en cours, montée sur la compagnie qu'elle suit. */
  carte: { suivie: string; ecran: EcranDeLaCarteOuvert; controle: AbortController } | null;
  modele: EcranDeLaCarte | null;
}

/** Ce que la séance pose sous sa section. */
interface Page extends Pick<ReturnType<typeof monterLaGestion>, 'afficher' | 'brancher' | 'combat'> {
  section: HTMLElement;
  controle: AbortController;
  vie: AbortSignal;
  dessins: ReturnType<typeof dessinsDeLaPage>;
  /** Le personnage que la page montre hors de la partie : un chef prêt, un héros du roster, un figurant, un membre de la bande avant sa semaine. */
  horsPartie: NonNullable<Parameters<typeof dessinsDeLaPage>[1]>;
  route: HTMLElement;
  voile: ReturnType<typeof monterLeVoile>;
  grandeScene: ReturnType<typeof monterLEcranDeScene>;
}
export type Seance = Campagne & EtatDeSeance & Page;

/** La partie joueur que la séance ouvre au `lancement`, neuve aux règles maison réglées pour le jeu à l'écran titre, son roster et ses
 *  batailles en fond compris. MyEdO/game#8053 */
export const joueurDe = ({ campagne, projet, garde, roster, fond }: Pick<Campagne, 'campagne' | 'projet' | 'garde' | 'roster' | 'fond'>, lancement: LancementDePartie) =>
  ouvrirLaPartieJoueur(campagne, lancement.reprise ? lancement : { ...lancement, regles: lancement.regles ?? reglesDuStockage(garde, projet) }, roster, fond);

/** L'état d'une séance à l'ouverture de `lancement`. */
export const etatDeDepart = (jeu: Campagne, lancement: LancementDePartie, retour: Retour, sortie: Sortie, tableEnLigne?: TableDeLaSession): EtatDeSeance =>
  etatDuJoueur(jeu, joueurDe(jeu, lancement), lancement, retour, sortie, tableEnLigne);

/** L'état d'une séance qui prend la partie de `joueur`, partie de `depart`, ou de sa `reprise`. */
export function etatDuJoueur({ projet, stockage, fond }: Campagne, joueur: PartieDuJoueur, { depart, reprise }: Pick<LancementDePartie, 'depart' | 'reprise'>, retour: Retour, sortie: Sortie, tableEnLigne?: TableDeLaSession): EtatDeSeance {
  const { o } = joueur;
  const etat = o.partie.etat();
  if (etat.tourDeCampagne) fond?.preparer();
  const bilanDu = !!reprise && tableEnLigne?.sorte === 'semaine' && etat.tourDeCampagne!.numero > 1;
  return {
    depart, reprise, retour, sortie, tableEnLigne, semaineZero: null, heritage: null, niveauTenu: null, joueur, o, visite: null, avant: null, bandeDeLaSemaine: new Map(), chemin: [], aborde: null, parole: null, sujet: null,
    ouvert: null, domaine: null, membre: null, besoins: null, troupe: null, renvoyer: false, gesteDeReserve: null, onglet: 'combat', deroule: '', regard: REGARD_NEUF,
    enPlace: reprise && etat.scene ? joueur.lieu() : undefined, origine: null, origineDite: false, pret: null, enComposition: null,
    semaine: null, semainePassee: null, bilanDu, vecue: semaineAuJournal(etat, bilanDu), tourVecu: null, momentsLus: 0, auQuartierPris: false, depuis: 0, voyageDepuis: 0, routeDepuis: null,
    quartier: null, panneau: null, refus: null, journal: reprise ? journalRelu(o) : [], enVisite: [],
    recus: tableEnLigne?.sorte === 'semaine' ? [{ issue: 'appliquee', evenements: [], journal: fouilleDuTourJoue(etat) }] : [], recusDits: false,
    engagee: !!reprise, regarde: '', abandon: false, lecture: null, retirees: avisDesRetraits(stockage, projet), fermerLeLieu: null,
    calculDu: false, ailleurs: false, carte: null, modele: null,
  };
}

/** La partie que la page montre et joue : la visite en cours, sinon le monde. */
export const table = (seance: Pick<EtatDeSeance, 'visite' | 'o'>) => seance.visite?.derivee ?? seance.o;
export const etat = (seance: Pick<EtatDeSeance, 'visite' | 'o'>) => table(seance).partie.etat();
/** La bande telle que sa semaine l'a prise : ses pages montrent encore qui la quitte ou meurt pendant qu'elle se joue. */
export const retenirLaBande = (seance: Seance) => { seance.bandeDeLaSemaine = new Map(etat(seance).party.map((h) => [h.id, h])); };
/** Le niveau où se joue la partie, celui que le guide conseille d'abord si elle n'en a pas. */
export const niveauDe = (seance: Seance): string => etat(seance).niveau ?? seance.campagne.guide!.conseiller(null).niveau;
// La campagne a des origines à choisir au départ. MyEdO/game#7827
export const enHistoire = (seance: Seance) => !!etat(seance).campaignNarratif?.origines.length;
// La partie se joue en scène : le lieu en plein écran, d'où s'ouvrent la carte, le carnet et la compagnie, un seul à
// la fois ; jamais ce que le joueur relit, ses ordres donnés. MyEdO/game#7827 ; MyEdO/game#7875
export const seJoueEnScene = (seance: Seance) => commencee(seance) && !seance.lecture;
// Le temps se déroule de lui-même, le groupe rendu à la main où il arrive : sans tour de campagne, ou sous un tour qui la lui rend ; sans quoi le joueur donne les ordres du tour
// depuis la carte, puis le finit. MyEdO/game#7827
export const auJourLeJour = (seance: Seance) => seJoueEnScene(seance) && !seance.visite && (!etat(seance).tourDeCampagne || !!etat(seance).reglageDuTour?.rendLaMain);
/** Un tour de la partie dure-t-il des semaines, et non des heures ? */
export const aLaSemaine = (seance: Seance) => tourDUneSemaine(etat(seance));
/** Les dés du monde tombent-ils sans fenêtre (`ReglageDuTour.desDuMondeDOffice`), celle d'un autre siège exceptée ? MyEdO/game#7875 */
export const desDuMondeDOffice = (seance: Seance) => seJoueEnScene(seance) && !seance.visite && !!etat(seance).reglageDuTour?.desDuMondeDOffice && seance.joueur.siegeDeLaFenetre() === null;
/** Ce qu'une fenêtre dit en scène. */
export const auDevant = (seance: Seance, s: ReturnType<typeof etat>) => (seJoueEnScene(seance) ? { scene: { rencontre: rencontreEnScene(s), gravure: gravureDeLaFouille(s) } } : {});
export const dire = (seance: Seance, lignes: readonly Ligne[]) => { (seance.visite ? seance.enVisite : seance.journal).push(...lignes); };
/** La partie est-elle entrée dans sa campagne, son groupe fondé : une reprise au départ fixe ne se garde qu'une fois entrée. */
export const commencee = (seance: Seance) => seance.joueur.avancement() === 'enCampagne' || (!!seance.reprise && (seance.tableEnLigne ? seance.tableEnLigne.sorte !== 'fondation' : seance.depart !== undefined));
/** Le groupe de la partie est-il entamé : un membre, ou une création commencée. */
export const entamee = (seance: Seance) => seance.joueur.avancement() !== 'sansMembre' || !!etat(seance).creation;
export const refusDuGeste = (seance: Seance, jeu: Jeu): string | null => (seance.lecture && ('type' in jeu || 'suite' in jeu || 'creation' in jeu) ? t('ecran.table.donnes') : seance.joueur.refusDuJeu(jeu));
/** Pourquoi la visite ne se quitte pas : le site ouvert, ou dont la rangée ne se connaît qu'à l'entrée. */
export const refusDeRepartir = (seance: Seance): string | null => (seance.visite ? refusDeRendreLaVisite(etat(seance), seance.visite.visite) : null);
/** Ferme la ville où le groupe marche, et rend la page à sa séance ; `aRouvrir` : il y reviendra dès qu'il aura la main. */
export const rangerLaPromenade = (seance: Seance, aRouvrir = false) => {
  const { balade } = seance;
  if (!balade) return;
  const { controle } = balade;
  balade.controle = null;
  if (!aRouvrir) seance.balade = undefined;
  controle?.fermer();
  seance.section.hidden = false;
};

/** Met `neuf` à la place de ce que la séance montrait et tenait de sa partie. */
export function remplacer(seance: Seance, neuf: EtatDeSeance): void {
  rangerLaPromenade(seance);
  seance.semaine?.page.fermer();
  seance.carte?.controle.abort();
  Object.assign(seance, { chapitreLu: undefined, metiersVus: undefined, sceneVue: undefined, regardee: undefined }, neuf);
}
/** Ferme la partie joueur et rend la page à l'observation. */
export const quitter = (seance: Seance) => {
  if (seance.tableEnLigne) return seance.tableEnLigne.montrer();
  fermer(seance);
  seance.retour();
};
export const fermer = (seance: Seance) => {
  musique.jouer(null);
  rangerLaPromenade(seance);
  seance.semaine?.page.fermer();
  seance.afficher({ type: 'repos', refus: null });
  seance.controle.abort();
  seance.o.partie.fermer();
  seance.heritage?.laissee.o.partie.fermer();
};
