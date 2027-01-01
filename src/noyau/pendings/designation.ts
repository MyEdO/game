import type { IdDeCompagnie } from '../designations';
import type { FacesDeNaissance } from '../../engine/dice';
import type { PorteurDeFiche } from '../../engine/statblock';
import type { Weapon } from '../../engine/types';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { ChoixDeNaissance } from '../../engine/naissanceDuFamilier';
import type { NaissanceEnCours } from './incantation';
import type { Cloture } from './cloture';
import type { DesDuSort } from './coup';

/** La Qualité `id` de l'objet `uid`, de Cible `arg`. DPG 34 l.53 */
export interface CibleARenommer { uid: string; id: string; arg: string }
/** Les individus qu'un flux fait naître hors de toute scène, chacun à l'id que sa fiche portera, un PNJ (`porteur`), celui
 *  d'un preset du narratif (`preset`, `pnjAuPreset`) ou un engagé (`engage`, `ficheDeLEngage`), la compagnie `compagnie`
 *  qui tient leurs dés (absente : le monde), et la suite `suite` du flux, qui reçoit leurs faces tombées quand leur
 *  séquence attend un siège. `sansBourse` : l'argent ne se tire pas avec la fiche (`spawnEnemy`). #7589 */
export type SujetIndividus = { individus: readonly ({ id: string } & ({ porteur: PorteurDeFiche; sansBourse?: true; ajoutes?: import('../../engine/statEntry').TraitsDesignes } | { preset: string } | { engage: import('../creation/engagement').FicheDeCreature }))[]; compagnie?: IdDeCompagnie; suite?: SuiteDeNaissance };
/** La bande qu'une embuscade tire des dangers de la route `route` (`dangersDeLaRoute`), au flux `flux`, et la suite `suite`
 *  du voyage, qui reçoit ses faces tombées. MyEdO/game#7502 ; #7589 */
export type SujetBande = { route: string; flux: string; suite?: SuiteDeNaissance };
/** La bête `naissance.bete` qui naît en Personnage aux `choix`, et la suite `suite` du lien, qui reçoit ses faces tombées.
 *  ADE3 68 l.5-41 ; #7589 */
export type SujetFamilier = { naissance: NaissanceEnCours; choix: ChoixDeNaissance; suite?: SuiteDeNaissance };
/** La suite d'une naissance avant que ses dés ne tombent. #7589 */
export type SuiteDeNaissance = Cloture extends infer C ? C extends { faces: FacesDeNaissance } ? Omit<C, 'faces'> : never : never;
/** Ce qui naît : le PNJ `entite` de la scène `sceneId`, la bête ou le serviteur possédé `bete`, les individus d'un flux, la bande d'une
 *  embuscade, ou une bête en Personnage. #7589 */
export type SujetDeNaissance = { sceneId: string; entite: string } | { bete: string } | SujetIndividus | SujetBande | SujetFamilier;
/** Un dé de la naissance d'un sujet, et la face `graine` de sa graine. #7589 */
export type DeDeNaissance = SujetDeNaissance & { graine: number };

/** Le sous-Flow qu'un auteur joue contre chacun des adversaires `choisis`, `reste` à désigner, l'étape en cours comprise ;
 *  `facultatif` : il peut n'en désigner aucun autre. HEPG 30 ; TOS 28 l.180 ;
 *  TOS 29 */
export type DesignationEnCours = { faire: Flow; choisis: string[]; reste: number; facultatif?: true };
/** L'option de création dont l'étape tire l'accès ou la mutation, et la rangée vécue dont elle tire la Carrière.
 *  HEPG 19 l.13, l.27 ; HEPG 20 l.9 */
export type OptionAuJet = { id: string; rangee?: string };
/** Le lancer garanti d'un Sort qu'un de ses dés fait attendre (`deDuSort`), ceux déjà tombés compris. */
export type SortGaranti = { casterId: string; targetId: string; spellId: string; des?: DesDuSort };

/** L'engin que mène un Test de Conduite et ceux qu'il traverse, dans l'ordre de sa route. EW 18 l.37 */
export interface EperonnageEnRoute { coqueId: string; corps: string[] }

/** Le tir manqué que la voix offre à un des siens : son arme et son Test. LDB 19 l.102 */
export interface TirManque { arme: Weapon; jet: number }

/** Le décor qui surgit ailleurs, et les écarts en cases où il tient. VDM 51 l.165 */
export interface ArriveeDuDecor { decorId: string; source: string; ecarts: [dx: number, dy: number][]; dx?: number }
