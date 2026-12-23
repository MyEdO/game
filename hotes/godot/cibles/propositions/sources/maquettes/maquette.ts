/**
 * LES MAQUETTES EN DONNÉE (#4411) : un fichier de `maquettes/` est un écran, la liste de ses états. Un état porte ce
 * que l'écran montre (valeurs typées, ids, états, et les mots en chaînes simples) et nomme son gabarit
 * (`../../dispositions.md` § « Par type d'écran ») ; il ne dit jamais où ni comment se dessine ce qu'il porte. La page
 * de rendu (`../rendu.js`) le dessine avec les pièces du kit (`../gestes.js`, `../../kit.md`), `../rendre.mjs` la
 * capture.
 */
import type { ZonesDeLEditeur } from '../../../../../../src/hote/editeur.ts';
import type { monterLeGabarit } from '../../../../../kit/gabarits.ts';
import type { GabaritDuKit, ZonesDuKit } from './elements.ts';

/** Un écran : ses états, chacun à son nom. */
export interface Ecran {
  etats: [Etat, ...Etat[]];
}

export type Etat = EtatDeCombat<'fenetreDeCombat'> | EtatDeCombat<'combat'> | IssueDuCombat | EtatDuKit<'options', 'gestion'> | Nuit | BatailleDeMasse | Interlude | Soins | Commerce | Escale | Voyage | Bord | Exploration | CarteDuMonde | EtatDuKit<'carnet', 'gestion'> | EtatDuKit<'fiche'> | EtatDuKit<'parcours', 'fiche'>
  | EtatDuKit<'accueil', 'ouverture'> | EtatDuKit<'menu', 'ouverture'> | ChapitreAuKit | EtatDuKit<'seance', 'gestion'> | EtatDuKit<'sauvegardes', 'gestion'> | CompagnieAComposer | CompendiumAuKit | EtatDuKit<'salon', 'gestion'> | EtatDEdition | EtatDuKit<'lieu'>;

/** Un état que le kit monte (`Kit.monterLeGabarit`, `monterAuKit` de `../rendu.js`) : son gabarit de maquette `G`, le
 *  gabarit du kit `kit` qui le monte sur les zones `zones` que l'hôte projette, sous la tenue de vue `tenue` (le contrôle
 *  `pressee`, l'`avis` que l'hôte dit, le `plan` d'une édition) ; `survol`, l'id de l'élément survolé, dont la raison de
 *  refus ou le détail se lit en bulle ouverte. */
export interface EtatDuKit<N extends GabaritDuKit, G extends string = N> {
  nom: string;
  gabarit: G;
  kit: N;
  zones: ZonesDuKit<N>;
  tenue?: Parameters<typeof monterLeGabarit<N>>[3];
  survol?: string;
}

/* ───────── le combat ───────── */

/** Un combattant : son nom, le buste qui le dessine (`BUSTES`, `hotes/kit/bustes.ts`), son camp, ses Blessures, ses États. */
export interface Combattant {
  nom: string;
  buste: string;
  ennemi: boolean;
  blessures: number;
  max: number;
  etats: EtatPorte[];
}

/** Un État porté (LDB 16) : son id, son nom, ses exemplaires cumulés. */
export interface EtatPorte {
  etat: 'aTerre' | 'hemorragique';
  nom: string;
  n: number;
}

/** La cour du combat (`../combat/cour.js`), à l'état qu'elle dessine, et ce que la suite du combat y marque : la cible
 *  passée au Tireur gobelin, sa case cernée, le Dôme sur lui ; `videe`, sans ses adversaires ni le voile de fin. */
export interface Cour {
  etat: string;
  marques?: ('vise' | 'cerne' | 'dome')[];
  videe?: true;
}

/** Une case de la grille du champ : sa colonne, sa rangée. */
export type Case = [number, number];

/** La mer du combat naval (`../voyage/navale.js`) : les navires sur la grille (leur case, leur cap, leur camp), les cases
 *  où l'actif peut porter son navire, celles où porte la batterie adverse. */
export interface MerDuCombat {
  navires: { case: Case; cap: 1 | -1; ennemi?: true }[];
  avance: Case[];
  batterie: Case[];
}

/** Un état du combat que le kit monte sur son décor : le tour de l'actif (`GABARITS.combat`, `hotes/kit/gabarits.ts`)
 *  ou la fenêtre qui tient la main (`GABARITS.fenetreDeCombat`), sur la cour ou la mer (`cour`), aux combattants que ses
 *  portraits nomment, chacun son buste et son camp (`combattants`) ; `fiche`, la fiche ouverte au clic d'un rang
 *  (`GABARITS.fiche`), posée sur le tour. */
export type EtatDeCombat<N extends 'combat' | 'fenetreDeCombat'> = EtatDuKit<N> & {
  cour: Cour | MerDuCombat;
  combattants: Record<string, Combattant>;
  fiche?: Pick<EtatDuKit<'fiche'>, 'kit' | 'zones' | 'tenue'>;
};

/** L'issue d'un combat, sur la cour : le récit que l'hôte projette (`recitDeLaFenetre`, `src/hote/recit.ts`), monté par
 *  le kit (`GABARITS.recit`). */
export type IssueDuCombat = EtatDuKit<'recit'> & { cour: Cour };

/** L'éditeur de campagne, sur son plan de travail : les zones de l'éditeur que l'hôte projette (`zonesDeLEditeur`,
 *  `src/hote/editeur.ts`), sa carte (`editeur.carte`) que la maquette dessine sous le plan, et les repères du plan à sa
 *  tenue (`PlanDEdition`), montés par le kit (`GABARITS.edition`) ; `decor`, ce que montre l'esquisse de la scène sous
 *  le plan : la porte choisie, le personnage choisi, le côté du pinceau sous le pointeur. */
export type EtatDEdition = EtatDuKit<'edition'> & { zones: Pick<ZonesDeLEditeur, 'editeur.carte'>; decor?: { porte?: boolean; personnage?: string; pinceau?: number } };

/* ───────── les lieux et la route ───────── */

/** Le trajet sur la carte : son titre, d'où, vers où, la part faite. */
export interface Trajet {
  titre: string;
  de: string;
  vers: string;
  part: number;
}

/** Une journée de route, de descente ou en mer au kit, ou une poursuite : le décor que peint la page, ceux que ses Tests
 *  nomment quand un ennemi y est, la vapeur du navire, le barrage qui ferme le fleuve. */
export interface Voyage extends EtatDuKit<'trajet', 'lieu-et-voyage'> {
  decor: 'route' | 'fleuve' | 'traversee' | 'mer' | 'foret';
  combattants?: Record<string, Combattant>;
  vapeur?: true;
  barrage?: true;
}

/** Le bord au kit : les postes, la station du héros choisi, ou les Activités de la semaine. */
export type Bord = EtatDuKit<'bord', 'lieu-et-voyage'> & { decor: 'bord' };

/** La bataille de masse au kit : les Scènes et leurs postés, le Test spectaculaire, l'issue. */
export type BatailleDeMasse = EtatDuKit<'bataille', 'lieu-et-voyage'> & { decor: 'champ' };

/** L'interlude en ville au gabarit `lieu` du kit, les noms de la ville sur son plan. */
export type Interlude = EtatDuKit<'lieu', 'lieu-et-voyage'> & { decor: 'ville' };

/* ───────── la nuit ───────── */

/** La nuit au kit, écran unique de l'auberge et de la halte ; la `qualite` de l'établissement, que montre sa salle. */
export interface Nuit extends EtatDuKit<'nuit', 'lieu-et-voyage'> {
  decor: 'auberge' | 'taverne' | 'bivouac';
  qualite?: 'pietre' | 'normale' | 'grande';
}

/* ───────── les soins ───────── */

/** Les soins au kit : le médecin d'un lieu dans son cabinet, ou les héros entre eux dans la salle. */
export type Soins = EtatDuKit<'soins', 'lieu-et-voyage'> & { decor: 'cabinet' | 'salle' };

/* ───────── le commerce ───────── */

/** Le commerce au kit : la halle ou le quai, ses services, ce que l'on y compose ou traite. */
export interface Commerce extends EtatDuKit<'commerce', 'lieu-et-voyage'> {
  decor: 'halle' | 'quai';
}

/** L'escale au kit : le quai, ou la cour du relais derrière son `enceinte` ; le `trajet` que sa carte montre. */
export interface Escale extends EtatDuKit<'escale', 'lieu-et-voyage'> {
  decor: 'quai' | 'relais';
  enceinte?: 'aucune' | 'palissade' | 'rempart';
  trajet?: Trajet;
}

/* ───────── l'exploration et le récit ───────── */

/** Ce que peint le décor d'une scène (`peindreLExploration`, `../rendu.js`) : la salle ou la route, le regard tenu
 *  (`REGARDS`, `src/noyau/monde/aretes.ts`), où se tient le groupe dans la salle, la chose survolée ou celle à qui l'on
 *  parle, les pas du meneur qui marche vers elle ; la dague au sol, l'avis et la croisée qui luisent, la place des gestes
 *  du groupe ; `recule`, elle s'assombrit derrière une page. */
export interface DecorDeScene {
  lieu: 'salle' | 'grand-route';
  regard?: 'tactique' | 'plateau' | 'immersion';
  groupeEn?: 'entree' | 'comptoir' | 'avis';
  survol?: string;
  trajet?: true;
  dague?: true;
  avis?: true;
  croisee?: true;
  colonne?: true;
  recule?: true;
}

/** Une scène explorée, et ce qui s'y pose, au gabarit `exploration` du kit, sur son décor peint. */
export type Exploration = EtatDuKit<'exploration', 'lieu-et-voyage'> & { decor: DecorDeScene };

/** La carte du monde au kit, sur le Reikland à l'encre. */
export type CarteDuMonde = EtatDuKit<'carteDuMonde', 'lieu-et-voyage'> & { decor: 'reikland' };

/* ───────── le héros : sa création, sa fiche, sa progression ───────── */

/** Une Caractéristique du profil, par son abréviation. */
export type Carac = 'M' | 'CC' | 'CT' | 'F' | 'E' | 'I' | 'Ag' | 'Dex' | 'Int' | 'FM' | 'Soc' | 'B';

/* ───────── l'accueil et le système ───────── */

/** Un instant de la partie : le lieu, le jour, le mois et l'année impériale, l'heure. */
export interface Instant {
  lieu: string;
  jour: number;
  mois: string;
  annee: number;
  heure: string;
}

/** Le chapitre qui s'ouvre ou se clôt, au gabarit `chapitre` du kit, devant son décor peint. */
export type ChapitreAuKit = EtatDuKit<'chapitre', 'ouverture'> & { decor: 'relais' | 'altdorf' };

/** La compagnie à composer au kit, dans la salle commune que peint la maquette (`decor`). */
export type CompagnieAComposer = EtatDuKit<'gestion'> & { decor: 'compagnie' };

/** Le Compendium au kit, plein écran de consultation ; sa liste n'écrit qu'un extrait de la catégorie : les initiales du
 *  rail, et le compte de la catégorie entière hors d'une recherche (`extrait`). */
export type CompendiumAuKit = EtatDuKit<'compendium', 'consultation'> & { extrait: { lettres: string; entrees?: number } };
