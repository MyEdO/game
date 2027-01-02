/**
 * LES ÉLÉMENTS DE LA VUE (#3328), communs aux hôtes qui dessinent la partie : ce qu'un écran montre, en éléments typés
 * d'une union fermée, nommés par forme de donnée et jamais par fenêtre. Chaque élément porte un `id` stable dans sa
 * zone, ses textes déjà traduits et son ton ; un hôte range chaque type dans un composant à lui et n'écrit aucun
 * libellé. Les gestes sont des éléments aussi : chacun porte l'intention qu'il joue (`Jeu`), prête à envoyer.
 */
import type { IssuesDuJet } from '../data/schemas/catalogue/enjeux';
import type { IdDeMotif } from '../data/schemas/motifs';
import { garanti } from '../lib/garanti';
import { libelleDeLaValeur } from './proseDeRangee';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { favorLevelSchema } from '../data/schemas/grammaire/valeurs/recolte';
import {
  humanizeRefus,
  type RaisonDuRefus,
  CADRE_DES_MOTIFS,
  DESSINS_DES_MOTIFS,
  fenetreDuJeu,
  formatMoney,
  argentEnMots,
  fromBrass,
  spellMoney,
  libelleDuStatut,
  type Status,
  gardeRobe,
  heureImperiale,
  jourImperial,
  memoByRef,
  PA_PER_CO,
  PA_PER_SC,
  partsDuGroupe,
  rangeesAPoser,
  refusDuSiege,
  toBrass,
  toDate,
  verbeDeJetDe,
  type Catalogue,
  type Coeur,
  entreeDe,
  libelleDeLUnite,
} from '../noyau/index';
import type {
  CoutDeLaValeur,
  DecorDuPlan,
  Etiquette,
  GesteDEdition,
  GesteDuNoyau,
  GesteFermable,
  GesteDuCompendium,
  GesteDuBrouillon,
  HitLocation,
  IdDeCouche,
  LieuDuPlan,
  FicheDuPorteur,
  Money,
  MotifDePartage,
  PageDeCreation,
  PlanMisEnPage,
  RouteDuPlan,
  SessionDuCompendium,
  UniteDElan,
} from '../noyau/index';
import type { Banniere } from './campDuCombattant';
import { sensDeLaDate } from './ficheDePnj';
import type { ArgumentDuGeste, GesteDeLaFenetre } from './gestes';
import type { EtatPourLaProjection } from './formesDeLaProjection';
import type { AnySlot } from './sauvegardes';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { t } from '../i18n';
import { NOM_DE_VERBE } from './verbes.generated';
import { enTexte } from '../lib/enTexte';

/** Les tons qu'une variation du thème de l'hôte dessine, chacun à son nom. */
export const TONS_DU_THEME = ['reussite', 'echec', 'alerte'] as const;

/** Le ton d'un élément : `neutre`, le style propre du contrôle ; une variation du thème (`TONS_DU_THEME`) ; `ferme`, la
 *  valeur lue d'un contrôle refusé, qui se montre fermée avec lui. */
export type Ton = 'neutre' | (typeof TONS_DU_THEME)[number] | 'ferme';

/** Une chose comptée : son ton, `neutre` pour celle qui reste à prendre ; et, quand la bataille oppose plus de deux camps, le camp
 *  adverse `sien` qui la tient et l'écu de sa faction. */
export interface Jeton { ton: Ton; sien?: Banniere['camp']; blason?: Blason }

/** Une ligne de texte. `detail` : ce qu'elle tait, montré à la demande ; `touche` : la touche qu'elle imprime sans la
 *  jouer (la case libre d'un emplacement rapide). */
export interface Ligne {
  type: 'ligne'; id: string; ton: Ton; texte: string; detail: string | null; touche: Touche | null;
  /** Les pages d'un parcours à étapes, chacune un bouton qui y va : la pressée, l'ouverte ; refusée, une page au-delà de
   *  la première qui ne se quitte pas. Le texte dit l'ouverte et son rang. */
  etapes?: Bouton[];
  /** Une issue du prix avant le dé, en points de pourcentage. Le texte reste lisible seul. */
  enjeu?: { issue: string; pourcent: number; enPlus: boolean; seuil?: number; mefiance?: boolean };
  /** Les deux montants déjà libellés, pour barrer le prix initial. */
  prix?: { de: string; vers: string };
  /** Le libellé qui accompagne le prix, notamment la classe du billet. */
  libellePrix?: string;
  /** Le round, le rang de l'actif dans l'ordre du tour (`null` : avant le premier tour, ou l'actif hors de vue) et le
   *  nombre de tours de l'ordre, que le texte dit ensemble. */
  tour?: { round: number; tour: number | null; tours: number };
  /** Le compte que le texte dit, un jeton par chose comptée. */
  jetons?: Jeton[];
  /** Le jeton du camp adverse que le compte concerne seul. */
  de?: Jeton;
  /** Ce qui reste de ce que le texte dit, et qui décroît. */
  reste?: number;
  /** Le gain que le texte dit dans sa phrase, signé. */
  gain?: string;
  /** L'événement raconté que son texte dit : son titre, le dé qui l'a tiré. */
  evenement?: { titre: string; de: string | null };
  /** Ce que le récit du groupe tait : un fait du tour où ni lui ni son lieu n'ont part, l'ordre qu'il vient de donner, des
   *  tirages, ce qui arrive au membre d'une autre compagnie. MyEdO/game#7827 ; MyEdO/game#7875 */
  horsRecit?: true;
  /** Le texte est la prose d'un livre ou d'une campagne, en Markdown. #6744 */
  markdown?: true;
  /** Le code d'une partie en ligne, que le texte dit dans sa phrase. */
  code?: string;
  /** Le joueur d'un siège de la table en ligne, que le texte nomme avec son état. */
  joueur?: JoueurDuSalon;
  /** ce qu'elle désigne, ouvert (`Bouton.page`). */
  page?: Entite;
  /** l'entrée du catalogue qu'elle nomme, montrée au survol. */
  apercu?: Apercu;
  /** L'icône de ce qu'elle nomme. */
  icone?: string;
}

/** Un joueur à la table en ligne : son nom, ce qu'il y est (`qualite`), s'il est l'hôte, s'il est celui qui regarde, s'il se reconnecte, les héros
 *  que tient son siège, chacun sa carrière (`null` sans carrière). */
export interface JoueurDuSalon { nom: string; qualite: string; hote: boolean; vous: boolean; absent: boolean; heros: { id: string; carriere: string | null }[] }

/** Les touches des emplacements rapides, rang par rang : des actions d'entrée de l'hôte. */
export const TOUCHES_RAPIDES = ['rapide_1', 'rapide_2', 'rapide_3', 'rapide_4', 'rapide_5', 'rapide_6'] as const;

/** Le nom d'une action d'entrée de l'hôte (son `InputMap`), qui dit la touche qu'il y lie. */
export type Touche = (typeof TOUCHES_RAPIDES)[number] | 'fin_de_tour';

/** Ce qu'une chose du catalogue montre au survol : son nom, ce qu'elle est, ses faits en ligne (ses chiffres, ses
 *  qualités) ou en table, chacun son dessin, son nom et sa valeur (`lignes`), en `perte` ce qui coûte, en `somme` le total, le premier paragraphe de son texte au livre (Markdown) et sa source au pied, son dessin (`icone`) (`apercuDuTerme`,
 *  `src/hote/ficheDePnj.ts`). */
export interface Apercu { nom: string; nature?: string; faits?: string; lignes?: readonly { nom: string; valeur: string; icone?: string; ton?: 'perte' | 'somme' }[]; texte?: string; pied?: string; icone?: string }

/** Le lieu de la ville où se joue un geste de l'interlude (`Activité`, dépôt, commande), par son id : son nom, son dessin au
 *  registre des icônes, son `rang` parmi les lieux, du haut au bas de la carte, ce qu'on y fait (`quoi` ; absent : le nom de ce qui
 *  s'y joue), son `quartier`, ce qui s'y voit sous son nom (`sous`), l'hôte qui y parle, et l'appel du héros qui s'y rend
 *  (`attend`). */
export interface LieuDuGeste { id: string; nom: string; icone: string; rang: number; quoi?: string; quartier?: string; sous?: string; hote?: { nom?: string; portrait?: string; dit: string }; attend?: string }

/** Une puce : un libellé et sa valeur (un État et son nombre, un modificateur et son signe). `detail` : ce qu'elle
 *  change, montré à la demande ; `jeu` : ce qu'elle joue, pressée (le terme d'une fiche ouvre le Compendium sur
 *  l'entrée qu'il désigne), `null` si elle ne se presse pas. */
export interface Puce {
  type: 'puce'; id: string; ton: Ton; libelle: string; valeur: string | null; detail: string | null; jeu: Jeu | null;
  /** l'id de son dessin au registre des icônes (`src/data/schemas/icons`), absent sans dessin. */
  icone?: string;
  /** ce qu'elle désigne, ouvert (`Bouton.page`). */
  page?: Entite;
  /** l'entrée du catalogue qu'elle nomme, montrée au survol ; absent : elle n'en nomme aucune. */
  apercu?: Apercu;
  /** la rubrique et la valeur que le kit dessine à la place des siennes, en toutes lettres (`Bouton.couple`). */
  couple?: { rubrique: string; valeur: string };
  /** ce que `valeur` change, avant et après (le prix marchandé). */
  prix?: { de: string; vers: string };
  /** l'offre qu'elle dit est prise. */
  prise?: boolean;
  /** le dessin de l'offre qu'elle dit. */
  dessin?: string;
  /** ce que sa valeur tient de son plein, de 0 à 1 ; absent : elle ne se mesure pas. */
  part?: number;
}

/** Une jauge : sa valeur courante sur son maximum, et ce qu'elle dit. */
export interface Jauge {
  type: 'jauge'; id: string; ton: Ton; libelle: string; courant: number; max: number; texte: string;
  /** la charge d'une cale ou d'un porteur : ce que l'achat ou l'avitaillement en composition y ajoute. */
  ajout?: number;
  /** la Distance d'une poursuite : ce que l'autre camp y est (`role`) et qui il est, ce qui la clôt à zéro et au maximum ;
   *  `horsManche`, le jet en cours n'est pas celui qui la joue. */
  course?: { role: string; nom: string; issues: readonly [aZero: string, auMax: string]; horsManche?: true };
}

/**
 * Un jet : un Test, un tirage sur table ou un dé nu. Chaque partie est déjà dite (`null` : sans objet, `resultat` avant le
 * dé). À l'écran, le nombre à atteindre, le dé et ses modificateurs.
 */
export interface Jet {
  /** Le premier jet du duel porte ce marqueur quand le noyau fournit les enjeux du marchandage. */
  marchandage?: true;
  /** Activité du voyage motivant ce test, lorsque la rangée la précise. */
  poste?: { nom: string; enjeux?: Readonly<IssuesDuJet> };
  /** ce que son étape résolvait, au bilan d'une suite de Tests (`LigneDeJet.objet`). */
  objet?: string;
  /** `jet`. */
  type: 'jet';
  /** stable dans sa zone. */
  id: string;
  /** le verdict. */
  ton: Ton;
  /** le nom de qui jette ; `null` quand ce qui le montre le dit déjà. */
  qui: string | null;
  /** le nom de ce qui jette sans être quelqu'un : un navire, une armée, l'équipage (`LigneDeJet.porteur`). */
  porteur?: string;
  /** l'id de qui jette, dont l'hôte montre le portrait (`Portrait`) ; `null` : nul ne jette, ou il est hors de vue. */
  combattant: string | null;
  /** le Test, la table ou le dé. */
  libelle: string;
  /** le nombre à atteindre. */
  cible: string | null;
  /** le dé tombé. */
  resultat: string | null;
  /** les Degrés de Réussite. */
  dr: string | null;
  /** la réussite ou l'échec, Succès ou Échec Stupéfiant à son palier, ou ce que la table ou le dé lit. */
  verdict: string | null;
  /** le Test tombé est critique (`DeDuTest.critique`) ; absent sinon. */
  critique?: true;
  /** ce que le dé tombé de cette rangée a fait, quand plusieurs jettent ensemble. */
  suites?: Puce[];
  /** les chances d'un Test que le dé attend, en pour cent et en phrase, dans la scène où l'on marche ; `oppose` : il s'oppose à un
   *  adversaire `connu`, et ce sont celles de l'emporter, ou `inconnu`, et ce sont celles de réussir ce seul jet. */
  chances?: { pourcent: number; dit: string; oppose?: 'connu' | 'inconnu' };
  /** les modificateurs de la cible ou des DR, une puce par part. */
  modificateurs: Puce[];
  /** la composition de la cible (base, Difficulté et ses paliers, écrêtage) et ce que le dé deviendrait, une ligne par part. */
  detail: string | null;
  /** les réserves que son testeur peut dépenser sur ce Test, une puce par réserve (`reserve/<champ>`) ; absent : nul
   *  ne les dépense ici. */
  reserves?: Puce[];
  /** ce qu'il a tiré, ouvert (`Bouton.page`). */
  page?: Entite;
  /** l'entrée du catalogue que son Test nomme (une Compétence, une Caractéristique), montrée au survol (`Puce.apercu`). */
  apercu?: Apercu;
}

/** Une entité de jeu et ce qui la décrit ; `page` : ce qu'elle désigne, ouvert (`Bouton.page`). */
export interface Entite {
  type: 'entite'; id: string; ton: Ton; nom: string; elements: Element[]; page?: Entite;
  /** sa bourse et ce qu'elle contient ; absente : l'écran ne la montre pas, ou elle est à ses éléments. */
  bourse?: Puce;
  /** les armes qu'il tient, une puce par main ; absent : il n'en tient aucune. */
  arme?: Puce[];
  /** les réserves qu'il peut dépenser sur un Test (`Jet.reserves`). */
  reserves?: Puce[];
  /** ses États, une puce chacun ; absent : ils se lisent à ses éléments. */
  etats?: Puce[];
  /** le rechargement de l'arme que son tour recharge, son cumul sur son seuil ; absent : rien à recharger. */
  charge?: Jauge;
  /** les contenances nommées d'une chose : ce qu'elle compte, avec son nom ; absent : elle n'en a pas. */
  compteurs?: Puce[];
  /** le Test spectaculaire d'une armée ce Round, et la Puissance qu'il ôte à l'autre ; absent : à jouer. */
  choc?: { jet: Jet; ote: string };
  /** l'id de son dessin au registre des icônes (`src/data/schemas/icons`), absent sans dessin. */
  icone?: string;
  /** le lieu de la ville où elle se joue (`LieuDuGeste`) ; absent : aucun en particulier. */
  lieu?: LieuDuGeste;
  /** les Tests que la journée jouera à bord, une puce chacun : ce qu'il décide, qui le tient et sa Compétence, son
   *  dessin ; absent hors d'un navire en route. */
  jouera?: Puce[];
  /** l'écu de la faction qu'elle est, ou qu'elle suit. */
  blason?: Blason;
}

/** L'écu d'une faction : son `champ` (`#rrggbb`), et son `embleme`, l'id d'un dessin de la garde-robe, au carré `place` de
 *  l'écu de 100 sur 116 ; chacun absent si elle n'en a pas. MyEdO/game#5215 */
export interface Blason { champ?: string; embleme?: string; place?: { x: number; y: number; cote: number }; icone?: string }

/** Un verbe de la partie et ses arguments. */
export interface Appel { type: string; args: unknown[] }

/** La fiche qu'un hôte montre, en statbloc : le porteur qu'elle décrit (`ficheDuPorteur`), par son id, la
 *  possession qu'il a choisie (`objet`, l'`uid` de l'instance qui la désigne, `PossessionDeLaFiche`), et combien il en donne ou en
 *  pose à la fois (`nombre`, une sans lui). Un état de l'hôte, jamais de la partie. */
export interface FicheOuverte { porteur: string; objet?: string; nombre?: number }

/** La création d'un héros qu'un hôte montre : la page ouverte de la création en cours de son siège (`Jeu.creation`,
 *  `creationDuSiege`), `null` pour la première, que `zonesDeLaCreation` lit au brouillon quand il arrive. Un état de
 *  l'hôte, jamais de la partie. */
export interface CreationOuverte { page: PageDeCreation | null }

/** Le Compendium qu'un hôte tient en panneau : sa session, et la fiche d'où un renvoi l'a ouvert, que sa fermeture
 *  rouvre (`null` sans elle). Un état de l'hôte, jamais de la partie. */
export interface CompendiumOuvert { session: SessionDuCompendium; fiche: FicheOuverte | null }

/** Le panneau qu'un hôte tient ouvert par-dessus la partie, un seul à la fois : la fiche d'un combattant, la
 *  création d'un héros ou le Compendium ; `null` sans panneau. */
export type PanneauDeLHote = { fiche: FicheOuverte } | { creation: CreationOuverte } | { compendium: CompendiumOuvert } | null;

/** Un geste de la création : l'ouvrir sur un brouillon neuf, ou sur celui du héros du groupe `heroId` à éditer, jouer
 *  un geste de son brouillon, aller à une page, engager le héros dans le groupe. */
export type GesteDeLaCreation = { geste: 'ouvrir'; args: [heroId?: string, origine?: string] } | { geste: 'engager'; args: [] } | { geste: 'page'; args: [PageDeCreation] } | GesteDuBrouillon;

/** Un geste sur le roster de l'hôte : recruter au groupe le héros d'une entrée, retirer l'entrée du roster, ou
 *  l'exporter en fichier, chacune par l'id de son héros ; choisir un fichier d'export à importer (`importer`). */
export type GesteDuRoster = { recruter: string } | { retirer: string } | { exporter: string } | { importer: true };

/** Une entrée de l'accueil de l'hôte : le jeu au groupe à composer, son monde à observer sans groupe, sa ville à visiter en 3D, les sauvegardes à reprendre, le salon à
 *  rejoindre, le combat d'un scénario de test, l'atelier, l'éditeur de carte, le Compendium. */
export type EntreeDeLAccueil = 'jouer' | 'observer' | 'visiter' | 'reprendre' | 'salon' | 'combat' | 'atelier' | 'editeur' | 'compendium';

/** Ce qu'un joueur fait à la table d'une partie en ligne (`table.ts`) : choisir sa faction, ouvrir la fondation des bandes,
 *  revenir à la partie qu'il joue, retoucher sa bande fondée, entrer dans la cité, revoir la carte ou sa bande une fois ses
 *  ordres donnés, ou confier la bande d'un siège à l'ordinateur. */
export type GesteDeLaTable = 'factions' | 'semaineZero' | 'fonder' | 'reprendre' | 'retoucher' | 'entrer' | 'carte' | 'bande' | 'confier';

/** L'intention qu'un geste joue : un verbe de la partie et ses arguments, celui d'une offre de l'actif compris
 *  (`Offre.geste`), une suite de verbes
 *  joués l'un après l'autre (un geste d'exploration : marcher jusqu'à une case, puis y agir), la fiche que l'hôte
 *  montre (`null` : aucune), qui ne touche pas la partie, un geste de la création d'un héros (`null` : l'abandonne), un
 *  geste de l'éditeur de carte (`editeur/`), avant toute partie, un geste du Compendium (`compendium.ts`, `null` :
 *  le ferme), le groupe composé, l'id de la campagne du jeu à lancer, la partie à quitter, un geste sur le
 *  roster de l'hôte, le cœur de règles sous lequel rouvrir la partie neuve (`groupe.ts`), la faction pour
 *  laquelle la rouvrir (`groupe.ts`), l'emplacement à charger (`sauvegardes.ts`), le panneau des réglages à ouvrir ou à fermer (`reglages.ts`), l'entrée de
 *  l'accueil à suivre (`accueil.ts`), le panneau du salon à ouvrir ou à fermer, le salon à quitter (`salon.ts`), un geste à la
 *  table d'une partie en ligne et le siège qu'il vise, qui prend la suite du groupe anéanti (`heritier`, vrai : en reprenant ce que sa
 *  compagnie tenait), le combat
 *  rejoué hors de la partie à fermer, que l'hôte qui le rejoue ferme (`recitDeLIssue`), le combat fini à rejouer (`offreDeRejouer`),
 *  le piège que l'un des siens s'apprête à poser au déploiement (`deploiementEnVue`). */
export type Jeu = Appel | { suite: Appel[] } | { fiche: FicheOuverte | null } | { creation: GesteDeLaCreation | null } | { edition: GesteDEdition } | { compendium: GesteDuCompendium | null } | { lancer: string } | { quitter: true } | { roster: GesteDuRoster } | { coeur: Coeur } | { niveau: string } | { faction: string } | { charger: AnySlot } | { reglages: boolean } | { accueil: EntreeDeLAccueil } | { salon: boolean | 'quitter' } | { table: GesteDeLaTable; siege?: number } | { heritier: boolean } | { finDuCombat: true } | { rejouerLeCombat: true } | { piege: { poseur: string; sorte: string } };

/**
 * Un geste d'un clic.
 */
export interface Bouton {
  /** `bouton`. */
  type: 'bouton';
  /** stable dans sa zone. */
  id: string;
  /** ce qu'il fait. */
  libelle: string;
  /** l'intention qu'il joue. */
  jeu: Jeu;
  /** la valeur courante d'un choix, ou l'offre que l'actif vise. */
  presse: boolean;
  /** le geste que la fenêtre joue à l'Entrée. */
  focus: boolean;
  /** pourquoi il ne se joue pas, `null` s'il se joue. */
  refus: string | null;
  /** ce que son libellé tait, montré au survol avant son refus (jamais le refus recopié) ; `null` : rien. */
  detail: string | null;
  /** l'action d'entrée de l'hôte qui le joue comme un clic, imprimée sur lui ; `null` : aucune. */
  touche: Touche | null;
  /** l'id de son dessin au registre des icônes (`src/data/schemas/icons`), absent sans dessin. */
  icone?: string;
  /** ce qu'il désigne, ouvert : son nom nu, ses parts et ses faits en éléments placés par leur id ; le libellé dit le
   *  même en mots, composé dans le même appel. Absent : rien à ouvrir. */
  page?: Entite;
  /** l'entrée du catalogue qu'il nomme, montrée au survol, son refus au pied (`Puce.apercu`). */
  apercu?: Apercu;
  /** la Localisation qu'il vise sur le corps de son choix (`Choix.corps`). */
  localisation?: HitLocation;
  /** l'écran de ce qu'il engage, quand c'est un choix important (`presentationDuChoix`). MyEdO/game#6587 */
  presentation?: Entite;
  /** la rubrique et la valeur que son libellé dit ensemble, que le kit dessine à part (un fait de la fiche du
   *  Compendium dont la valeur se suit). */
  couple?: { rubrique: string; valeur: string };
  /** la place de la barre de l'actif où se dessine l'offre qu'il joue : l'un de ses trois onglets, ses outils, une
   *  pastille posée sur le champ, un État de l'actif, la fin du tour ; à l'accueil, `outils` range l'entrée parmi les
   *  outils ; à l'exploration, une chose de la scène (`champ`), un geste du groupe (`gestes`), un écran à ouvrir
   *  (`ecrans`) ou le retour au lieu (`retour`). */
  place?: 'action' | 'situation' | 'gestes' | 'outils' | 'champ' | 'etat' | 'fin' | 'ecrans' | 'retour';
  /** ce que l'offre prend au tour de l'actif, en un mot ; absent : rien. */
  cout?: string;
  /** l'id du choix de la barre que sa pression ouvre, plusieurs cibles s'offrant à son geste. */
  ouvre?: string;
  /** l'id de ce où s'ancre l'offre qu'il joue : l'entité du champ de sa pastille (`place` `champ`), l'État de l'actif
   *  (`place` `etat`), le jeu d'armes qu'il prend, le lieu de la carte où mène un départ, le héros qu'il poste ou qui le joue à la bataille. */
  sur?: string;
  /** le lieu de la ville où l'interlude le joue (`LieuDuGeste`). */
  lieu?: LieuDuGeste;
  /** le dessin de l'Activité, de l'acte de soin ou du sort (`dessinDuSort`) qu'il joue. */
  dessin?: string;
  /** le Test ou le Talent que demande l'acte ou la voie qu'il choisit. */
  exige?: string;
  /** le prix de ce qu'il choisit. */
  prix?: string;
  /** les classes de place d'un départ payant, un départ chacune, son `prix` par tête, de la moins chère à la plus chère. */
  classes?: Bouton[];
  /** la charge du porteur qu'il choisit, sa place libre en texte ; la part d'un coût que verse le montant qu'il choisit. */
  jauge?: Jauge;
}

/**
 * Un choix parmi des valeurs, chacune un bouton.
 */
export interface Choix {
  /** `liste` quand ses valeurs sont trop nombreuses pour une rangée. */
  type: 'choix' | 'liste';
  /** stable dans sa zone. */
  id: string;
  /** la variation du thème de son libellé. */
  ton: Ton;
  /** ce qu'il choisit. */
  libelle: string;
  /** la liste que la fenêtre attend maintenant ; une rangée de choix ne le prend jamais. */
  focus: boolean;
  /** pourquoi il ne se joue pas, chacune de ses valeurs refusée avec lui. */
  refus: string | null;
  /** ses valeurs. */
  valeurs: Bouton[];
  /** ses valeurs montent, de la moindre à la plus haute : l'hôte passe de l'une à la suivante. */
  echelle?: true;
  /** l'id de son dessin au registre des icônes (`src/data/schemas/icons`), absent sans dessin. */
  icone?: string;
  /** ce qu'il règle, ouvert (`Bouton.page`). */
  page?: Entite;
  /** l'entrée du catalogue qu'il règle, montrée au survol (`Puce.apercu`) ; absent : il n'en règle aucune. */
  apercu?: Apercu;
  /** la famille de la catégorie dont il liste les entrées, qui la précède au fil du Compendium. */
  famille?: string;
  /** ce que l'offre prend au tour de l'actif (`Bouton.cout`). */
  cout?: string;
  /** la place de la barre de l'actif où se dessine l'offre qu'il choisit (`Bouton.place`). */
  place?: NonNullable<Bouton['place']>;
  /** le lieu de la ville où l'interlude le joue (`LieuDuGeste`). */
  lieu?: LieuDuGeste;
  /** l'id de celle de ses deux valeurs qui dit oui, quand l'autre dit non. */
  bascule?: string;
  /** l'id du combattant dont il vise une Localisation (`Bouton.localisation`) ; absent : aucune, ou un corps qui n'a pas celles d'un humain. */
  corps?: string;
}

/** Une valeur d'une saisie à choix : ce qu'elle dit, ce qu'elle vaut, ce que son libellé tait (`detail`), si elle
 *  est la valeur courante, pourquoi elle est refusée, si la donnée la recommande. */
export interface Valeur { libelle: string; detail?: string; exige?: string; valeur: unknown; presse: boolean; refus: string | null; recommandee?: boolean }

/** Une saisie d'un formulaire : sa position parmi les arguments du verbe (`nom`), et son contrôle. `fixe` : posée par
 *  la fenêtre, jamais saisie ; `saisieChoix` : `attente`, ce qui ferme le formulaire tant qu'aucune de ses valeurs
 *  n'est pressée, s'il est requis (`attenteDuChoix`) ;
 *  `saisieMultiligne` : un texte sur plusieurs lignes, saisi tel quel. */
export type Saisie =
  | { type: 'fixe'; id: string; nom: string; optionnel: boolean; valeur: unknown }
  | { type: 'saisieChoix'; id: string; ton: Ton; nom: string; optionnel: boolean; libelle: string; attente: string; valeurs: Valeur[] }
  | { type: 'saisieNombre'; id: string; ton: Ton; nom: string; optionnel: boolean; libelle: string; valeur: number; min: number; max: number; pas: number }
  | { type: 'saisieTexte' | 'saisieMultiligne' | 'saisieJson'; id: string; ton: Ton; nom: string; optionnel: boolean; libelle: string; valeur: string }
  | { type: 'saisieObjet'; id: string; ton: Ton; nom: string; optionnel: boolean; libelle: string; champs: Saisie[] };

/** Un formulaire : ses saisies dans l'ordre des arguments du verbe, puis son bouton ; `refus` : pourquoi il ne se joue
 *  pas. Un formulaire `principal` se distingue dans sa section sans prendre le `focus` clavier de la fenêtre. */
export interface Formulaire {
  type: 'formulaire'; id: string; libelle: string; verbe: string; focus: boolean; principal?: boolean; refus: string | null; champs: Saisie[];
  /** ce qu'il vise, ouvert (`Bouton.page`). */
  page?: Entite;
  /** le lieu de la ville où l'interlude le joue (`LieuDuGeste`). */
  lieu?: LieuDuGeste;
  /** ce qui borne la quantité qu'il règle, une puce chacun. */
  limites?: Puce[];
}

/**
 * Un curseur : un nombre réglé en glissant ou saisi, sans bouton (#4081).
 */
export interface Curseur {
  /** `curseur`. */
  type: 'curseur';
  /** stable dans sa zone. */
  id: string;
  /** la variation du thème de son libellé. */
  ton: Ton;
  /** ce qu'il règle. */
  libelle: string;
  /** sa valeur courante. */
  valeur: number;
  /** sa borne basse. */
  min: number;
  /** sa borne haute. */
  max: number;
  /** l'écart entre deux valeurs voisines. */
  pas: number;
  /**
   * le verbe du geste joué à chaque valeur que le joueur lui donne :
   * `{ type: verbe, args: [...arguments, valeur] }`.
   */
  verbe: string;
  /** les arguments de son geste, avant la valeur. */
  arguments: unknown[];
  /** pourquoi il ne se règle pas, `null` s'il se règle. */
  refus: string | null;
  /** sa valeur dite avec son unité ; absent : un nombre nu. */
  texte?: string;
  /** ce que son libellé tait, montré au survol. */
  aide?: string;
}

/** Un point du plan : son nom, sa position dans le cadre du plan (0..1 sur chaque axe), son ton, et les éléments
 *  qui se posent sous lui ; son symbole (`symbole`, clé de `DESSINS_DES_MOTIFS`, absent : un cercle) et le rang du
 *  cartouche de son nom (`bandeau`, `'ville'` ou `'capitale'`, absent : un nom sans cartouche), ceux de son `LieuDuPlan`.
 *  Sur un plan dont le noyau pose les noms (`Plan.noms`), ce qu'il montre à chaque niveau de `Plan.niveaux`
 *  (`auNiveau`) ; absent, son nom se pose sous lui. */
export interface PointDuPlan {
  type: 'point'; id: string; nom: string; x: number; y: number; ton: Ton; elements: Element[]; symbole?: string; bandeau?: LieuDuPlan['bandeau'];
  auNiveau?: PointAuNiveau[];
  /** L'id de l'emblème du lieu (`LieuDuPlan.embleme`, une entrée `embleme` de la garde-robe), en pastille au coin de sa
   *  marque ; absent : aucun. MyEdO/game#5638 */
  embleme?: string;
  /** La teinte de l'écu de sa marque (`teinteDeLEcu`), une couleur `#rrggbb` ou un jeton `carte-*` du kit, au coin de sa marque ; absente :
   *  aucun écu. MyEdO/game#5985, MyEdO/game#7024 */
  tenant?: string;
  /** La direction unitaire où sort le bout d'une route posé au bord du plan (`LieuDuPlan.sortie`), en flèche à la
   *  place d'un symbole ; absente : un lieu. MyEdO/game#7024 */
  sortie?: LieuDuPlan['sortie'];
  /** Le dessin du lieu au registre des icônes, celui de son premier établissement. */
  dessin?: string;
  /** Ce qu'est le lieu : le libellé de sa Taille, sinon son premier établissement ; vide sans l'un ni l'autre. */
  nature?: string;
}

/** Ce qu'un point du plan montre à un niveau de zoom : l'échelle de son symbole, en largeurs de `Plan.symbole`
 *  (`marqueAuNiveau`, 1 sans symbole), et son nom posé (`etiquetteAuNiveau` : `null`, masqué). */
export interface PointAuNiveau { echelle: number; etiquette: Etiquette | null }

/** Le pion d'une compagnie sur le plan (`PlanMisEnPage.compagnies`) : son id et son nom, la teinte de sa faction (sa
 *  couleur `#rrggbb` ou un jeton `carte-*` du kit, `teintesDesFactions`), son effectif, l'id de l'emblème de sa faction (absent sans lui), la largeur
 *  de son écu au premier niveau en fraction de la largeur du cadre (`LARGEUR_DU_PION` symboles ; au niveau de zoom `z`,
 *  divisée par `z` comme un symbole), où se plante la pointe de son écu à chaque niveau de `Plan.niveaux`
 *  (`piedsDesPions`, en fractions du cadre), et les sommets du tracé qui lui reste jusqu'au lieu qu'elle vise en marche
 *  (`resteDuTrajet`, en fractions du cadre ; aucun : elle se tient à un lieu). MyEdO/game#5985 ; MyEdO/game#7308 */
export interface PionDuPlan {
  id: string; nom: string; teinte: string; effectif: number; embleme?: string; largeur: number;
  auNiveau: { x: number; y: number }[];
  reste: { x: number; y: number }[];
}

/** Un trait du plan, d'un point à l'autre (leurs ids), tracé par la ligne brisée `trace`, ses sommets de `de` à `vers`
 *  en fractions du plan comme un point (`RouteDuPlan.trace`), à son ton et, pour une route, à sa voie
 *  (`RouteDuPlan.voie`). MyEdO/game#7300 */
export interface TraitDuPlan { id: string; de: string; vers: string; trace: RouteDuPlan['trace']; voie?: RouteDuPlan['voie']; ton: Ton }

/** Un plan : des points nommés posés dans un cadre, et les traits qui les relient ; `unites`, ce que vaut le côté du
 *  cadre au pointeur qui joue sur lui, absent quand aucun n'y joue ; `symbole`, la largeur d'un symbole en fraction de
 *  la largeur du plan (`LARGEUR_DU_SYMBOLE`) ; `decor`, le décor de la carte (`DecorDuPlan`), vide sur un plan qui n'en montre aucun ;
 *  `esquisse`, à l'éditeur, le contour ou le tracé du décor en cours (`EsquisseDuPlan`) ; `surligne`, à l'éditeur,
 *  l'élément du décor sélectionné cerné, en fragment SVG `<path>` au cadre de la carte (`CADRE`, `surligneDuDecor`) ;
 *  chacun `null` sans lui. */
export interface Plan {
  type: 'plan';
  id: string;
  /** Le nom de la carte. */
  nom?: string;
  points: PointDuPlan[];
  traits: TraitDuPlan[];
  unites?: number;
  /** Les côtés de son cadre (`CADRE` pour un plan de la carte du monde), que l'hôte garde à l'échelle uniforme en
   *  centrant son `emprise` dans la place qu'il lui donne : un carré du cadre reste carré à l'écran ; `null` pour un
   *  plan schématique dont l'emprise remplit sa place. */
  cadre: PlanMisEnPage['cadre'] | null;
  /** La part du cadre qu'il montre, en fractions de sa largeur et de sa hauteur (`PlanMisEnPage.emprise`) ; le cadre
   *  entier (`EMPRISE_ENTIERE`) sur un plan dont le noyau ne la mesure pas. */
  emprise: PlanMisEnPage['emprise'];
  /** Le corps d'une ligne sous un nom (fraction de la largeur du plan), l'interligne (en corps) et le halo du texte
   *  (fraction du corps) des noms que le noyau pose (`PlanMisEnPage`) ; `null` : chaque nom se pose sous son point. */
  noms: Pick<PlanMisEnPage, 'corps' | 'interligne' | 'halo'> | null;
  /** La boîte, en pixels, que l'hôte lui donne au moins (`PlanMisEnPage.ecran`), celle où le noyau mesure le corps de
   *  ses noms ; `null` : la place que son panneau lui donne. */
  ecran: PlanMisEnPage['ecran'] | null;
  /** Ses niveaux de zoom (`PlanMisEnPage.niveaux`) : le premier montre son emprise, chaque autre la rapproche de son
   *  facteur ; un seul sur un plan qui ne se zoome pas. MyEdO/game#5708 */
  niveaux: readonly number[];
  /** Le pion de chaque compagnie qui s'y tient (`PionDuPlan`) ; aucun sur un plan sans compagnies. MyEdO/game#5985 */
  pions: PionDuPlan[];
  symbole: number;
  decor: DecorDuPlan;
  esquisse: EsquisseDuPlan | null;
  surligne: string | null;
  /** Le navire qui suit ce trajet (`bord/navire`), sous un jet où son bord ne s'ouvre pas. */
  navire?: Entite;
}

/** Le contour d'une zone ou le tracé du décor, ou le contour d'une région, qui s'esquisse à l'outil de l'éditeur `outil`
 *  (`etendue`, `trace`, `region`), avant sa pose sur la carte : le motif de l'outil (`IdDeMotif`), `null` pour une
 *  région, et les points appuyés jusqu'ici, dans le cadre du plan (0..1 sur chaque axe) ; seul le tracé se clôt sur son
 *  dernier point, un contour sur son premier. */
export interface EsquisseDuPlan { outil: 'etendue' | 'trace' | 'region'; motif: IdDeMotif | null; points: { x: number; y: number }[] }

/** Le portrait d'un combattant : son corps, celui que l'hôte monte au plateau (`combattant`, son id), vu en buste. */
export interface Portrait { type: 'portrait'; id: string; combattant: string; plan?: PlanDuPortrait }
/** Où se tient une figure de sa bande : `fond`, qui dépasse les autres ; `sol`, une bête à leurs pieds. */
export type PlanDuPortrait = 'fond' | 'sol';

export const portraitDe = (combattant: string): Portrait => ({ type: 'portrait', id: 'portrait', combattant });

/** Une icône : son id au registre des icônes (`src/data/schemas/icons`), dont l'hôte tient le dessin (`dessinDeLIcone`,
 *  `./icones`). */
export interface Icone { type: 'icone'; id: string; icone: string }

/** Les dessins des symboles d'un plan (`Plan`) : le cadre de chaque dessin, chaque dessin par sa clé `<motif>/<n>`, et
 *  les emblèmes de la garde-robe par leur id (`DessinsDeLaCarte`), lus à l'appel sur la garde-robe vivante. MyEdO/game#5638 #1692 */
export const motifsDesPlans = () => ({
  ...CADRE_DES_MOTIFS, dessins: DESSINS_DES_MOTIFS, emblemes: Object.fromEntries(gardeRobe.flatMap((e) => (e.kind === 'embleme' ? [[e.id, e.svg]] : []))),
});

/** L'écu de la faction `f` au catalogue `cat` (`Blason`). MyEdO/game#5215 */
export function blasonDeLaFaction(f: { champDeLEcu?: string; couleur?: string; embleme?: { id: string } }, cat: Catalogue): Blason {
  const embleme = f.embleme && entreeDe('gardeRobe', f.embleme.id, cat);
  const champ = f.champDeLEcu ?? f.couleur;
  return {
    ...(champ ? { champ } : {}), ...(embleme ? { embleme: embleme.id } : {}),
    ...(embleme?.kind === 'embleme' && embleme.surLEcu ? { place: embleme.surLEcu } : {}),
  };
}

/** Un fond d'ambiance : son id au registre des fonds (`src/data/schemas/fonds`), dont l'hôte tient le dessin. */
export interface Fond { type: 'fond'; id: string; fond: string }

/** Un paysage : ses couches, de la plus lointaine à la plus proche, chacune l'id d'un dessin du registre des paysages
 *  (`src/data/schemas/paysages`), dont l'hôte tient le dessin et qu'il trace l'une sur l'autre ; `voie`, la
 *  procédure de la voie qu'il montre. */
export interface Paysage { type: 'paysage'; id: string; paysage: IdDeCouche[]; voie?: RouteDuPlan['voie'] }

/** Un élément de la vue. */
export type Element = Ligne | Puce | Jauge | Jet | Entite | Plan | Portrait | Icone | Fond | Paysage | Bouton | Choix | Curseur | Formulaire | Saisie;

/** Les bornes d'une saisie de nombre sans réglage : tout entier sur 32 bits, qu'un contrôle au pas de 1 tient
 *  exactement (le pas se cale sur l'écart à la borne, en réels). */
export const SANS_BORNE = { min: -(2 ** 31), max: 2 ** 31 - 1, pas: 1 };

/** Un bouton qui joue `jeu`. */
export const bouton = (id: string, libelle: string, jeu: Jeu, presse = false, refus: string | null = null): Bouton => ({
  type: 'bouton', id, libelle, jeu, presse, focus: false, detail: null, touche: null, refus,
});

/** Un geste du noyau (`GesteDuNoyau`) en bouton, pressé quand il dit l'état courant, refusé avec sa raison. */
export const boutonDeGeste = (id: string, libelle: string, g: GesteDuNoyau, refus: string | null, presse = false): Bouton =>
  bouton(id, libelle, { type: g.verbe, args: g.args }, presse, refus);

/** Un formulaire d'un geste du noyau : chaque argument que le geste pose en saisie fixe, puis `saisies` ; son refus rédigé sous `cat`. */
export function formulaireDuNoyau(id: string, libelle: string, f: { geste: { verbe: string; args: unknown[] }; refus: RaisonDuRefus | null }, saisies: Saisie[], cat: Catalogue): Formulaire {
  const fixes = f.geste.args.map((valeur, i): Saisie => ({ type: 'fixe', id: `${id}/${i}`, nom: String(i), optionnel: false, valeur }));
  return { type: 'formulaire', id, libelle, verbe: f.geste.verbe, focus: false, refus: humanizeRefus(f.refus, cat), champs: [...fixes, ...saisies.map((x) => ({ ...x, id: `${id}/${x.id}` }))] };
}

/** Un geste du noyau nommé en bouton (`boutonDeGeste`), son refus rédigé sous `cat`. */
export const boutonDuNoyau = (id: string, g: GesteFermable & { libelle: string }, cat: Catalogue): Bouton => boutonDeGeste(id, g.libelle, g.geste, humanizeRefus(g.refus, cat));


/** Un choix (ou une liste) parmi les boutons `valeurs`. */
export const choix = (id: string, libelle: string, valeurs: Bouton[], type: Choix['type'] = 'choix'): Choix => ({
  type, id, ton: 'neutre', libelle, focus: false, refus: null, valeurs,
});

/** Une entité `id` de nom `nom`, faite de `elements`, à son ton. */
export const entite = (id: string, nom: string, elements: Element[], ton: Ton = 'neutre'): Entite => ({ type: 'entite', id, ton, nom, elements });

/** Une ligne. */
export const ligne = (id: string, texte: string, ton: Ton = 'neutre', detail: string | null = null): Ligne => ({ type: 'ligne', id, ton, texte, detail, touche: null });

/** L'instant de jeu `minutes` au lieu `lieu`, en entité `id` nommée de ce lieu : sa date impériale (`date`), son heure
 *  (`heure`). */
export function instantDeJeu(id: string, lieu: string, minutes: number, cat: Catalogue): Entite {
  const d = toDate(minutes, cat);
  return entite(id, lieu, [{ ...ligne('date', jourImperial(d)), ...sensDeLaDate(d, cat) }, ligne('heure', heureImperiale(d))]);
}

/** Une puce : son libellé, sa valeur, ce qu'elle tait. */
export const puce = (id: string, libelle: string, valeur: string | null, detail: string | null = null, ton: Ton = 'neutre'): Puce => ({ type: 'puce', id, ton, libelle, valeur, detail, jeu: null });

/** L'élan dans son unité `unite` : ce qu'il vaut, et au survol ce qu'il change. */
export function puceDElan(id: string, unite: UniteDElan, valeur: string, ton: Ton = 'neutre'): Puce {
  const nom = libelleDeLUnite('nom', undefined, unite);
  return { ...puce(id, nom, valeur, null, ton), apercu: { nom, texte: libelleDeLUnite('aide', undefined, unite) } };
}

/** Le Statut `statut`, sous le nom `libelle`, et au survol ce qu'il dit d'une personne. LDB 08 l.9-22 */
export const puceDeStatut = (id: string, statut: Status, libelle = t('codex.fiche.statut'), ton: Ton = 'neutre'): Puce =>
  ({ ...puce(id, libelle, libelleDuStatut(statut), null, ton), apercu: { nom: libelle, texte: t('ecran.statut.aide') } });

/** La bourse `libelle` qui contient `montant`, épelé au survol (`spellMoney`). LDB 58 l.26-33 */
export const puceDeBourse = (montant: Money, libelle = t('ecran.bourse')): Puce => ({ ...puce('bourse', libelle, formatMoney(montant)), apercu: { nom: libelle, faits: spellMoney(montant) } });

/** Un nombre à régler, de `min` à `max` ; `jeu`, le geste qui le retient. */
export const curseur = (id: string, libelle: string, [valeur, min, max]: [number, number, number], jeu: { type: string; args: unknown[] }, plus: Partial<Curseur> = {}): Curseur =>
  ({ type: 'curseur', id, ton: 'neutre', libelle, valeur, min, max, pas: 1, verbe: jeu.type, arguments: jeu.args, refus: null, ...plus });

/** Les bourses du groupe dans la dépense ou la vente commune `depense` de `montant` (`partsDuGroupe`) et leur total : entre plusieurs, la part d'un
 *  héros que tient le siège qui regarde se règle (`reglerLaPart`), sauf étape `fermee`. MyEdO/game#3004 */
export function partsDeBourse(etat: Parameters<typeof partsDuGroupe>[0], depense: MotifDePartage, montant: Money, fermee = false, lignes = partsDuGroupe(etat, montant, depense)): (Puce | Curseur)[] {
  const total = toBrass(montant), parTete = total / lignes.length, pot = lignes.reduce((n, p) => n + toBrass(p.part), 0);
  const pas = [PA_PER_CO, PA_PER_SC].find((n) => parTete >= n) ?? 1;
  return [...lignes.map((p): Puce | Curseur => {
    const id = `part/${p.heros}`, jeu = { type: NOM_DE_VERBE.reglerLaPart, args: [depense, p.heros] };
    if (fermee || lignes.length < 2 || refusDuSiege(etat, jeu)) return puce(id, p.nom, formatMoney(p.part), formatMoney(p.bourse));
    if (depense === 'vente') return curseur(id, p.nom, [Math.round((100 * toBrass(p.part)) / (pot || 1)), 0, 100], jeu, { pas: 5, texte: formatMoney(p.part), aide: formatMoney(p.bourse) });
    return curseur(id, p.nom, [toBrass(p.part), 0, Math.min(toBrass(p.bourse), total)], jeu, { pas, texte: formatMoney(p.part), aide: formatMoney(p.bourse) });
  }), puce('part/total', t('ecran.commerce.total'), formatMoney(montant))];
}

/** Le prêt `pret` d'un porteur : ce qu'il doit encore, et au survol son créancier, l'intérêt de la prochaine échéance et les impayés. ADE3 07 l.13-29 */
export const puceDuPret = (pret: NonNullable<FicheDuPorteur['pret']>): Puce => ({
  ...puce('pret', t('ecran.pret'), argentEnMots(fromBrass(pret.montant)), null, pret.impayes ? 'alerte' : 'neutre'),
  apercu: { nom: t('ecran.pret'), lignes: [
    { nom: t('ecran.pret.creancier'), valeur: pret.creancier }, { nom: t('ecran.pret.interet'), valeur: argentEnMots(fromBrass(pret.interet)) },
    ...(pret.impayes ? [{ nom: t('ecran.pret.impayes'), valeur: String(pret.impayes) }] : []),
  ] },
});

/** Un nom dit avec ce qu'il coûte (`null` : rien), en PX, en prix, en Faveur due ou en marchandise. */
export const avecCout = (nom: string, cout: CoutDeLaValeur | null): string =>
  (cout === null ? nom : t('ecran.aCout', { nom, prix: 'px' in cout ? t('ecran.px', { px: cout.px }) : 'faveur' in cout ? t('ecran.faveurDue', { faveur: libelleDeValeur(favorLevelSchema, cout.faveur) }) : 'fret' in cout ? t('ecran.enMarchandise', { n: cout.fret.enc, nom: cout.fret.nom }) : formatMoney(cout.prix) }));

/** Une jauge de `courant` sur `max`, dite `texte` (« courant / max » à défaut). */
export const jauge = (id: string, libelle: string, [courant, max]: readonly [number, number], texte = t('ecran.jauge', { courant, max })): Jauge =>
  ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte });

/** Les arguments du geste `g`, l'argument `nom` valant `valeur` : chaque argument posé par la fenêtre, puis la valeur
 *  courante de chaque argument requis ; un argument optionnel sans valeur clôt la liste. */
function argumentsAvec(g: GesteDeLaFenetre, nom: string, valeur: unknown): unknown[] {
  const args: unknown[] = [];
  for (const a of g.arguments) {
    if (a.nom === nom) args.push(valeur);
    else if (a.saisie === 'fixe' || !a.optionnel) args.push(a.valeur);
    else break;
  }
  return args;
}

/** L'appel que joue le geste `g` en bouton : son verbe sur ses arguments (`argumentsAvec`). */
export const appelDuGeste = (g: GesteDeLaFenetre): Appel => ({ type: g.verbe, args: argumentsAvec(g, '', null) });

/** Au-delà de ce nombre de valeurs, un choix se rend en liste plutôt qu'en rangée de boutons. */
export const CHOIX_EN_BOUTONS = 7;

/** Une rangée de la table que tire l'étape courante, et l'appel qui la pose. */
export type RangeePosable = ReturnType<typeof rangeesAPoser>[number] & { jeu: Appel };

/** Les rangées que le geste qui fixe le dé, s'il s'offre parmi `gestes`, laisse poser à l'étape courante de `etat`
 *  (`rangeesAPoser`). */
export function rangeesPosables(etat: EtatPourLaProjection, gestes: readonly GesteDeLaFenetre[]): RangeePosable[] {
  const etape = fenetreDuJeu(etat)?.etape;
  const fixer = gestes.find((g) => g.verbe === NOM_DE_VERBE.jetImposerLeResultat && g.ouvert && !g.raison);
  const libre = fixer?.arguments.find((a) => a.saisie === 'nombre');
  return etape && fixer && libre ? rangeesAPoser(etat, etape).map((r) => ({ ...r, jeu: { type: fixer.verbe, args: argumentsAvec(fixer, libre.nom, r.naturel) } })) : [];
}

/** La valeur `valeur` de l'argument `a` est-elle retenue : la valeur courante d'un choix ; d'une sélection, celle dont
 *  la liste ôte un membre à la liste courante (le clic qui le retire). */
function estPressee(a: ArgumentDuGeste, valeur: unknown): boolean {
  if (a.saisie !== 'selection') return valeur === a.valeur;
  const courante: unknown[] = Array.isArray(a.valeur) ? a.valeur : [];
  return Array.isArray(valeur) && valeur.length < courante.length && valeur.every((x) => courante.includes(x));
}

/** La valeur objet d'un choix sérialisée (`jsonCanonique`), retenue par identité (#6574). */
const canoniqueDeLObjet = memoByRef((valeur: object): string => jsonCanonique(valeur));

type ValeurDeLArgument = NonNullable<ArgumentDuGeste['valeurs']>[number];

/** L'argument que le geste `g` fait choisir. */
const argumentAChoisir = (g: GesteDeLaFenetre): ArgumentDuGeste => garanti(g.arguments.find((a) => a.nom === g.aChoisir), g.cle, 'argument à choisir');

/** La valeur que la donnée recommande dans la rangée de choix `g`, si elle est ouverte. */
const valeurRecommandee = (g: GesteDeLaFenetre): ValeurDeLArgument | undefined =>
  (g.rendu === 'choix' && !g.raison ? argumentAChoisir(g).valeurs?.find((v) => v.recommandee && !v.refus) : undefined);

/** Les valeurs de l'argument à choisir `a` du geste `g`, chacune un bouton qui joue le geste avec elle, refusée avec
 *  le geste, le oui d'une bascule détaillé par la note de son réglage ; son id, la clé du
 *  geste et la valeur sérialisée, ne dépend pas de son rang ni de son libellé. `focus` : la valeur qui le prend. */
const valeursDuChoix = (g: GesteDeLaFenetre, a: ArgumentDuGeste, focus?: ValeurDeLArgument): Bouton[] =>
  (a.valeurs ?? []).map((v): Bouton => ({
    type: 'bouton', id: `${g.cle}/${typeof v.valeur === 'object' && v.valeur !== null ? canoniqueDeLObjet(v.valeur) : jsonCanonique(v.valeur)}`, libelle: libelleDeLaValeur(v), jeu: { type: g.verbe, args: argumentsAvec(g, a.nom, v.valeur) },
    presse: estPressee(a, v.valeur), focus: v === focus, detail: v.detail ?? (v.valeur === true ? a.note : null), touche: null, refus: v.refus ?? g.raison, ...(v.exige ? { exige: v.exige } : {}),
  }));

/** Le geste `g` n'a qu'un oui à dire : sa valeur porte alors son nom, sans libellé au-dessus. */
const seuleConsentie = (g: GesteDeLaFenetre): boolean => {
  const valeurs = g.arguments.find((a) => a.nom === g.aChoisir)?.valeurs;
  return valeurs?.length === 1 && valeurs[0].valeur === true;
};

/** Ce qui ferme un formulaire tant que sa saisie à choix requise `libelle` attend sa valeur. MyEdO/game#5742 */
export const attenteDuChoix = (libelle: string): string => t('ecran.formulaire.aChoisir', { libelle });

/** Une saisie d'une valeur à choisir parmi des valeurs nommées, chacune fermée par sa raison et pressée si elle est
 *  saisie d'avance. */
export const saisieDeValeurs = (nom: string, libelle: string, valeurs: readonly { libelle: string; valeur: string; refus: string | null; presse?: boolean }[]): Saisie =>
  ({ type: 'saisieChoix', id: nom, ton: 'neutre', nom, optionnel: false, libelle, attente: attenteDuChoix(libelle), valeurs: valeurs.map((v) => ({ presse: false, ...v })) });

/** La saisie de l'argument `a`, sous l'id `id`. */
function saisie(id: string, a: ArgumentDuGeste): Saisie {
  const base = { id, nom: a.nom, optionnel: a.optionnel };
  const dite = { ...base, ton: 'neutre' as const, libelle: a.libelle ?? a.nom };
  switch (a.saisie) {
    case 'fixe': return { ...base, type: 'fixe', valeur: a.valeur };
    case 'choix':
    case 'selection': return { ...dite, type: 'saisieChoix', attente: attenteDuChoix(dite.libelle), valeurs: (a.valeurs ?? []).map((v) => ({ libelle: libelleDeLaValeur(v), ...(v.detail ? { detail: v.detail } : {}), valeur: v.valeur, presse: estPressee(a, v.valeur), refus: v.refus })) };
    case 'nombre': {
      const bornes = a.bornes ? { min: a.bornes.min, max: a.bornes.max, pas: a.bornes.pas ?? 1 } : SANS_BORNE;
      return { ...dite, type: 'saisieNombre', valeur: typeof a.valeur === 'number' ? a.valeur : Math.min(Math.max(0, bornes.min), bornes.max), ...bornes };
    }
    case 'objet': return { ...dite, type: 'saisieObjet', champs: (a.champs ?? []).map((c) => saisie(`${id}/${c.nom}`, c)) };
    case 'texte': return { ...dite, type: 'saisieTexte', valeur: a.valeur == null ? '' : enTexte(a.valeur) };
    case 'multiligne': return { ...dite, type: 'saisieMultiligne', valeur: a.valeur == null ? '' : enTexte(a.valeur) };
    case 'json': return { ...dite, type: 'saisieJson', valeur: a.valeur == null ? '' : JSON.stringify(a.valeur) };
  }
}

/** La valeur qui dit oui parmi les boutons `valeurs` de l'argument `a`, quand il n'attend que vrai ou faux. */
const ouiOuNon = (a: ArgumentDuGeste, valeurs: readonly Bouton[]): Pick<Choix, 'bascule'> => {
  const oui = a.valeurs?.length === 2 && a.valeurs.some((v) => v.valeur === false) ? a.valeurs.findIndex((v) => v.valeur === true) : -1;
  return oui < 0 ? {} : { bascule: valeurs[oui].id };
};

/** Les verbes qui font avancer une fenêtre : hors d'un jet, ou son lancer et sa validation. */
const DEROULE_LE_JET: ReadonlySet<ReturnType<typeof verbeDeJetDe>> = new Set([null, 'lancer', 'valider']);

/** L'identité de l'élément d'un geste : la sienne, puis la rangée qu'il vise quand la fenêtre en joue plusieurs. */
export const idDuGeste = (g: Pick<GesteDeLaFenetre, 'cle' | 'rangee'>): string => (g.rangee === undefined ? g.cle : `${g.cle}/${g.rangee}`);

/** Les gestes ouverts de la fenêtre, chacun en élément d'après son rendu, refusé avec sa raison. Le geste que le
 *  drive de la fenêtre joue maintenant (`attendu`) prend le focus quand il en prend un ; à défaut, dans une rangée de choix, la valeur
 *  que la donnée recommande (`ValeurDuReglage.recommandee`, #7289) ; à défaut le premier bouton qui n'est pas un réglage et, parmi les verbes de jet, celui qui lance ou qui valide. */
export function elementsDesGestes(gestes: readonly GesteDeLaFenetre[]): (Bouton | Choix | Formulaire)[] {
  const ouverts = gestes.filter((g) => g.ouvert);
  const attendu = ouverts.find((g) => g.attendu && g.rendu !== 'choix' && g.rendu !== 'selection');
  const recommandee = attendu ? undefined : ouverts.map(valeurRecommandee).find((v) => v !== undefined);
  const focus = attendu ?? (recommandee ? undefined : ouverts.find((g) => g.rendu === 'bouton' && !g.reglage && DEROULE_LE_JET.has(verbeDeJetDe(g.verbe))));
  return ouverts.map((g) => {
    const enFocus = g === focus;
    switch (g.rendu) {
      case 'bouton': return { type: 'bouton', id: idDuGeste(g), libelle: g.libelle, jeu: appelDuGeste(g), presse: false, focus: enFocus, detail: null, touche: null, refus: g.raison };
      case 'choix': {
        const a = argumentAChoisir(g), valeurs = valeursDuChoix(g, a, recommandee);
        const nommee = seuleConsentie(g) ? { libelle: '', valeurs: valeurs.map((v) => ({ ...v, libelle: g.libelle })) } : { libelle: g.libelle, valeurs };
        return { type: 'choix', id: idDuGeste(g), ton: 'neutre', focus: enFocus, refus: g.raison, ...nommee, ...ouiOuNon(a, valeurs) };
      }
      case 'liste': return { type: 'liste', id: idDuGeste(g), ton: 'neutre', libelle: g.libelle, focus: enFocus, refus: g.raison, valeurs: valeursDuChoix(g, argumentAChoisir(g)) };
      case 'selection': {
        const valeurs = valeursDuChoix(g, argumentAChoisir(g));
        return { type: valeurs.length > CHOIX_EN_BOUTONS ? 'liste' : 'choix', id: idDuGeste(g), ton: 'neutre', libelle: g.libelle, focus: enFocus, refus: g.raison, valeurs };
      }
      case 'formulaire': return { type: 'formulaire', id: idDuGeste(g), libelle: g.libelle, verbe: g.verbe, focus: enFocus, refus: g.raison, champs: g.arguments.map((a) => saisie(`${idDuGeste(g)}/${a.nom}`, a)) };
    }
  });
}

/** Les éléments (ou les rangées) d'une zone, chacun à sa place : son id, unique dans sa zone. */
export const places = <E extends { id: string }>(zone: readonly E[]): ReadonlyMap<string, E> => new Map(zone.map((e) => [e.id, e]));
