/** Ce que montre l'écran de la carte du monde, et ce qu'il tient ouvert. */
import type { DessinsDeLHote } from '../../kit/elements';
import type { MembreEnScene } from '../../kit/grandeScene';
import type { GesteDeScene, OutilDeScene } from '../../kit/piecesDeScene';
import type { Consultation, Registre } from '../../kit/registreDeScene';
import type { DessinsDeLaCarte, MondeAMontrer, VueDeLaCarte } from '../carte';
import type { RencontreAMarquer } from '../compagnies';

/** Un panneau du projet, ouvert par son geste de la barre : son id, son nom, sa touche, l'icône de son geste et son contenu (HTML du kit,
 *  un registre, ou chaque compagnie du plan) ;
 *  `aGauche` : il se tient à gauche de la carte, ouvert dès l'arrivée sur un grand écran, et la fiche qu'on y ouvre
 *  s'affiche au panneau de droite ; `auPied` : il s'ouvre sur sa dernière ligne. MyEdO/game#7320 */
export interface PanneauDeLaCarte { id: string; nom: string; touche: string; icone: string; contenu: string | Registre | { compagnies: true }; aGauche?: true; auPied?: true }

/** Ce que le projet montre sur l'écran de la carte : où l'on est (son nom, sa ligne, sa marque), le plan et ses dessins, les rencontres à marquer,
 *  ses panneaux, ses gestes hors de la carte, et ce qui l'avertit (`null` : rien). */
export interface EcranDeLaCarte {
  titre: { nom: string; sous: string; marque?: string };
  monde: MondeAMontrer;
  motifs: DessinsDeLaCarte;
  rencontres: readonly RencontreAMarquer[];
  panneaux: readonly PanneauDeLaCarte[];
  /** Le grand geste ; absent : la carte se regarde. */
  appel?: GesteDeScene;
  gestes: readonly OutilDeScene[];
  avertissement: string | null;
  /** Le groupe au pied. */
  equipe?: readonly MembreEnScene[];
}

/** Le choix du joueur : une compagnie, un lieu, ou un panneau du projet. */
export type Choix = { compagnie: string } | { lieu: string } | { panneau: string; fiche?: Consultation; filtre?: string } | null;

export interface CarteOuverte {
  readonly racine: HTMLElement;
  readonly fond: HTMLElement;
  readonly hud: HTMLElement;
  readonly dessins: DessinsDeLHote;
  readonly modele: () => EcranDeLaCarte;
  /** Le modèle montré, relu à chaque redessin. */
  m: EcranDeLaCarte;
  vue: VueDeLaCarte;
  choix: Choix;
  /** La compagnie que l'écran suit. */
  readonly suivie: string | undefined;
  /** Le panneau de gauche : ouvert, et ce que sa recherche filtre. */
  readonly gauche: { ouvert: boolean; filtre: string };
  /** Le dessin posé de chaque couche de la carte, et celui de ce qui se pose dessus. */
  sol: string;
  lieux: string;
  pose: string;
  /** L'échelle des noms (`echelleDuFond`). */
  echelle: number;
  /** La carte glisse-t-elle sous le pointeur. */
  glisse: boolean;
  /** La vue que le dernier déplacement du pointeur demande, montrée à l'image suivante : une seule par image. */
  aMontrer: VueDeLaCarte | null;
}
