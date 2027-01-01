/** Les compagnies, leurs logements, leurs prisonniers et leurs villes. */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Geole, Gravite } from '../data/schemas/grammaire/justice';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';
import type { VieDeChef } from '../engine/vieDeChef';
import type { ChefsDuLieu, EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { HommeDuLieu, PosteDuLieu } from '../engine/effectifs';

/** Une valeur JSON : ce qu'une donnée persistée porte sans forme connue du noyau. */
export type ValeurJson = string | number | boolean | null | ValeurJson[] | { [cle: string]: ValeurJson };

/** L'état propre d'un projet, que le noyau garde sans le lire : ses `donnees`, au `format` que le projet dérive de son
 *  type fermé. MyEdO/game#5300 */
export interface ContenuDuProjet {
  format: string;
  donnees: ValeurJson;
}

/** Le logement d'un membre de la réserve : le nœud de la carte de l'état où il se tient (`noeud`), et la minute de jeu
 *  depuis laquelle il s'y tient. LDB 09 l.265 ; MyEdO/game#5474 */
export interface Logement {
  noeud: RefDeLieu;
  depuis: number;
}

/** Le logement quitté à `jusqua`, gardé jusqu'au règlement de ses bornes d'entretien. MyEdO/game#5302 */
export type SejourDeLaReserve = Logement & { jusqua: number };

/** Le chef d'un poste d'un lieu : son profil et son nom (`chefDePosteSchema`) ; `heros`, le héros qui a pris sa place ;
 *  `vacantDepuis`, la minute depuis laquelle nul ne tient le poste, son dernier chef `mort` ou parti ; `vie`, celle du chef, ou du dernier s'il est parti
 *  vivant. MyEdO/game#7672 ; MyEdO/game#7711 */
export type ChefDePoste = Readonly<NonNullable<ChefsDuLieu['garnison']>> & { readonly heros?: { readonly id: string }; readonly vacantDepuis?: number; readonly mort?: true; readonly vie?: VieDeChef };

/** Un travail de défense entrepris à un lieu : ses journées faites, et les hommes que ses postes y ont mis (`noyau/travauxDuLieu.ts`), hors de
 *  son effectif tant qu'ils y sont. EERC 103 l.11-41 */
export interface ChantierDuLieu { readonly journees: number; readonly equipe?: EffectifDuLieu }

/** Des prisonniers de guerre gardés en nombre à un lieu (`noyau/prisonniers.ts`) : leur faction, la minute de leur prise, leurs hommes au
 *  poste qu'ils tenaient ; `chef` : l'homme seul du lot commandait ce poste (`ChefDePoste`), et sa vie ; `rancon` : le prix de tous, en sous de cuivre ;
 *  `essai` : la minute où l'on a tenté de les enrôler. MyEdO/game#7707 */
export interface LotDePrisonniers {
  readonly id: string;
  readonly faction: { readonly id: Id<'faction'> };
  readonly depuis: number;
  readonly hommes: EffectifDuLieu;
  readonly chef?: { readonly lieu: IdDeLieu; readonly poste: PosteDuLieu; readonly nom: string; readonly vie?: VieDeChef };
  readonly rancon?: number;
  readonly essai?: number;
}

/** Une délibération ouverte à une ville : la minute où elle se tranche, et l'issue que chaque voix dit soutenir, par id de siège ou de héros,
 *  `seigneur` pour le sien ; absente : ses penchants. MyEdO/game#7769 */
export interface DeliberationEnCours { readonly echeance: number; readonly dites?: Readonly<Record<string, string>> }

/** Une ville gouvernée telle que la partie l'a changée (`noyau/villes.ts`) : sa caisse, en sous de cuivre ; son impôt, absent :
 *  ordinaire ; `rues`, absent : tenues ; `corvee` : son conseil a mis la milice aux travaux ; ses affaires en cours, par id, et la minute où chacune a été
 *  tranchée ; ses élections, par siège, et leur candidat ; les héros qui y siègent, par siège ; les tentatives faites sur chaque voix ;
 *  les voix qu'un corrupteur a percées, leur rangée d'intégrité et leur revenu tiré, en sous de cuivre ; la minute de la dernière proposition d'un élu. MyEdO/game#7769 */
export interface EtatDeVille {
  readonly caisse: number;
  readonly impot?: import('../engine/gouvernement').NiveauDImpot;
  readonly rues?: import('../engine/gouvernement').SoinDesRues;
  readonly corvee?: true;
  readonly affaires?: Readonly<Record<string, DeliberationEnCours>>;
  readonly tranchees?: Readonly<Record<string, number>>;
  readonly scrutins?: Readonly<Record<string, DeliberationEnCours & { readonly candidat: { readonly id: string } }>>;
  readonly tenus?: Readonly<Record<string, readonly { readonly id: string }[]>>;
  readonly tentatives?: Readonly<Record<string, number>>;
  readonly percees?: Readonly<Record<string, { readonly integrite: string; readonly revenu?: number }>>;
  readonly proposition?: number;
}

/** Un membre de la réserve : le héros, et son logement (`null` : sans logement, il est à la position de sa compagnie, et
 *  le temps lui joue l'entretien de son sac, et sa nuit si sa compagnie se tient au monde, `compagnieAuMonde`).
 *  MyEdO/game#5302 ; MyEdO/game#5474 ; MyEdO/game#5585 */
export interface MembreDeLaReserve {
  readonly heros: Combatant;
  readonly lieu: Logement | null;
  readonly sejoursPasses?: readonly SejourDeLaReserve[];
  /** Absent : il ne vient pas de l'effectif d'un lieu. Son poste et son profil dans l'effectif du lieu où sa compagnie l'a pris
   *  (`noyau/garde.ts`), qu'il y retrouve quand elle se dissout. MyEdO/game#7672 */
  readonly homme?: HommeDuLieu;
  /** Absent : il n'est chef d'aucun poste. Le poste dont il est le chef (`chefDuPoste`), dans la garde d'un lieu mise sur
   *  pied (`mettreSurPied`). MyEdO/game#7672 */
  readonly chef?: PosteDuLieu;
}

/** Une compagnie telle qu'une autre l'a vue : son lieu, la minute, et ses hommes debout alors ; d'un éclaireur, la Carrière
 *  ou la Créature de chacun de ses membres (`composition`, les ids). MyEdO/game#7875 */
export interface BandeVue { readonly lieu: IdDeLieu; readonly minute: number; readonly effectif: number; readonly composition?: readonly string[] }

/** Ce qui se règle d'un captif au départ du tour : le sort que son gardien a choisi, `hommes` ceux que l'essai de la minute `essai` a convaincus de le suivre, `activite` l'Activité qui finit sa captivité ; l'un
 *  des siens reçu en échange (`contre`) ; le rachat d'hommes par leur faction, `montant` sous déjà payés ; ou une rançon payée, en sous, due à qui le gardait. MyEdO/game#7707 */
export type CaptifARegler =
  | { readonly captif: string; readonly sort: 'rancon' | 'liberation' | 'justice' }
  | { readonly captif: string; readonly sort: 'enrolement'; readonly hommes: number; readonly essai: number }
  | { readonly captif: string; readonly sort: 'echange'; readonly contre: string }
  | { readonly captif: string; readonly sort: 'voie'; readonly activite: Id<'activity'> }
  | { readonly captif: string; readonly sort: 'rachat'; readonly montant: number }
  | { readonly verse: number; readonly lieu: IdDeLieu; readonly gardien?: IdDeCompagnie };

/** Un héros retenu loin des siens, ni engagé au groupe ni en réserve : la compagnie d'où il vient, la minute où il l'a quittée, et le
 *  `terme` (minute de jeu) qui le rend, s'il en a un. */
interface HerosRetenu {
  readonly heros: Combatant;
  readonly compagnie: IdDeCompagnie;
  readonly depuis: number;
  readonly terme?: number;
}

/** Un héros hors du jeu, que rend la fin de l'effet qui l'en tient (`ActiveEffect.retireDuJeu`), au `terme` qu'elle a. Posé et retiré par
 *  `noyau/retraitDuJeu.ts`. VDM 39 l.164 ; VDM 57 l.153 */
export interface HorsDuMonde extends HerosRetenu {
  readonly horsDuMonde: true;
}

/** Un héros détenu : le lieu et la geôle qui le gardent, la
 *  gravité du délit qui l'y a mené, et ce qui l'en sort : son `terme` ou le paiement de son `amende` (sous de cuivre) ; sans l'un ni
 *  l'autre, rien ; `ensuite` : les peines qu'il purge après elle ; `homme` : sa place dans l'effectif d'un lieu (`MembreDeLaReserve.homme`). `captif` : c'est un
 *  prisonnier de guerre, que tient la compagnie `gardien`, absente : le lieu ; son `amende` est sa rançon ; `essai` : la minute où il a tenté l'évasion, ou où
 *  on a tenté de l'enrôler. Posé et retiré par `noyau/justiceFlow.ts`. DSLF 085 l.11 ; DSLF 090 ; MyEdO/game#7420 ; MyEdO/game#7707 */
export interface Detenu extends HerosRetenu {
  readonly lieu: RefDeLieu;
  readonly geole: Geole;
  readonly gravite: Gravite;
  readonly amende?: number;
  readonly ensuite?: readonly Peine[];
  readonly homme?: HommeDuLieu;
  readonly captif?: { readonly gardien?: IdDeCompagnie };
  readonly essai?: number;
}

/** Une peine de détention : sa geôle, et ses `jours`, au bout desquels se jouent les ops `puis`, ou son `amende` (sous de
 *  cuivre) ; sans l'un ni l'autre, à vie. DSLF 090 ; MyEdO/game#7420 */
export interface Peine {
  readonly geole: Geole;
  readonly jours?: number;
  readonly amende?: number;
  readonly puis?: readonly GameOp[];
}

/** La fiche gardée d'un PNJ de scène (`EtatDeJeu.fichesDesPnj`) : la scène où il vit et sa fiche, à l'id de son entité. */
export interface FicheDePnjGardee {
  sceneId: string;
  fiche: Combatant;
}
