import type { FireArc, ContexteDEquipage, LigneDeDR } from '../../engine/types';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { RefusNonTentable } from '../../engine/journal';
import type { PairedSense } from '../../engine/ops';
import type { JetPose, JetTente } from '../../engine/tests';
import type { RollParticipant, MultiPending } from '../rollFlowFactory';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';

/** Un contributeur au Test d'équipage de MANŒUVRE (MDG 14) : un marin à un rôle, son jet propre. PJ →
 *  interactif (Chance/Résilience sur SON jet) ; marin PNJ → témoin (`interactive:false`, auto-roulé à l'ouverture). */
export interface ShipManeuverParticipant extends RollParticipant {
  /** Rôle tenu (crew-roles.json) — sa meilleure compétence décide la valeur du jet. */
  roleId: string;
  /** Rôle ESSENTIEL du Test (son DR compte double, MDG 14 l.19). */
  essential: boolean;
  /** Marin déjà engagé dans un AUTRE Test d'équipage ce Round → cumul à +2 crans de Difficulté (Manque de bras, l.53). */
  cumul?: boolean;
  /** Compétence de Navigation du navire (`navigationDuNavire`), posée à la construction :
   *  spécialise la Compétence du rôle (`competencesDuRole`, MDG 13 l.18-19). */
  navigation: RefDesignee;
  /** Le contexte du jet de rôle (`jetDuRole`), que lit le jet de la rangée. MDG 09 l.54 ; DPG 21 l.159 */
  contexte: ContexteDEquipage;
  /** Sens NARRATIVEMENT sollicité par CE Test précis (ex. Vigie du phare, MDG 13 l.337 — visuel), posé
   *  À LA CONSTRUCTION de l'étape par l'appelant qui connaît le contexte (`buildVoyageCrewStep`, kind
   *  `'equipage-phare'`, `voyageEnMer/equipage.ts`). Restreint les `skillMod` sense-scopés (Surdité, LDB 18) via
   *  `crewRoleValue`/`testValue`. Absent pour les Tests d'équipage sans sens narratif dédié
   *  (manœuvre, bordée…). */
  sense?: PairedSense;
  result: JetTente | null;
  /** Refus NOMMÉ du contributeur qui ne peut pas tenter son rôle (`crewRoleValue().refus`, LDB 09 l.30) :
   *  `result` naît `ECHEC_SANS_JET`, la rangée est un témoin sans dé. */
  refus?: RefusNonTentable;
}
/** Contributeur ARTILLEUR d'un Tir de batterie (MDG 14) — MÊME forme qu'un rôle de manœuvre (un rôle,
 *  son DR) : alias du contributeur de Test d'équipage (une seule structure pour les 3 flux jumeaux). */
export type ShipBatteryParticipant = ShipManeuverParticipant;
/** TIR DE BATTERIE en Test d'équipage (MDG 14 l.128) : les Artilleurs lancent, DR sommés (essentiel ×2) + DR plats du navire →
 *  un **DR PARTAGÉ** qui remplace le jet de touche de chaque pièce du bord `side` qui porte sur `targetId`. */
export interface PendingShipBattery extends MultiPending<ShipBatteryParticipant> {
  /** Ce qui a admis la bordée de ses tireurs. LDB 40 l.25-31 */
  passe: LaissezPasser;
  shipId: string;
  targetId: string;
  /** Bord qui porte (dérivé de la cible via `targetArc`) — détermine les pièces qui tirent. */
  side: FireArc;
  essentialRoleId?: string;
  /** Manque de bras global (MDG 14 l.55) : −2 DR/tranche de 10 % manquant + plafond Succès Minime. */
  undercrew?: { dr: number; capSuccesMinime: boolean };
  /** DR plats du Test d’équipage, dont les lignes nommées `modsDR`. */
  extraDR?: number;
  modsDR?: LigneDeDR[];
}
/** Manœuvre navale en TEST D'ÉQUIPAGE (MDG 13-14) : chaque rôle tenu lance son Test, les DR sont sommés (rôle
 *  essentiel ×2) + les DR plats du navire ; le total tient lieu de DR de Navigation. La direction (`turnSteps`, choisie
 *  au pré-jet OptionChooser) s'applique à la confirmation (`jetValider('manoeuvreDuNavire')`). */
export interface PendingShipManeuver extends MultiPending<ShipManeuverParticipant> {
  shipId: string;
  /** Virage choisi parmi ceux qu'admet la pose du navire (`viragesAdmis`) : >0 tribord, <0 bâbord, 0 tout droit, en
   *  crans d'octant. */
  turnSteps: number;
  /** La distance choisie par le pilote d'un aéronef, en mètres (`distanceMaximaleEnVol`) ; absente d'un bateau.
   *  DPG 28 l.19 ; DPG 29 l.54 */
  distance?: number;
  /** id du rôle essentiel (DR ×2) — lu du type de Test 'manoeuvre'. */
  essentialRoleId?: string;
  /** Manque de bras global (MDG 14 l.55) : −2 DR/tranche de 10 % manquant + plafond Succès Minime. */
  undercrew?: { dr: number; capSuccesMinime: boolean };
  /** DR plats du navire au total du Test d'équipage (`drPlatsDEquipage`). */
  extraDR?: number;
}
/** CHANSON DE MARIN en attente (Talent, MDG 09 l.32-40) : le chanteur choisit sa chanson CONNUE (pré-jet,
 *  OptionChooser — specs du Talent) puis lance son Test de **Divertissement (Chant)** ; sur un succès,
 *  l'effet (`crewOps`/`captainOps` de `sea-shanties.json`) est posé sur TOUT l'équipage pour
 *  « trois minutes plus un nombre de minutes égal au DR » (l.38). Une chanson par QUART (l.40). */
export interface PendingShanty {
  shipId: string;
  singerId: string;
  /** Chanson choisie (id `sea-shanties.json`) — null tant que le chanteur n'a pas choisi (pré-jet). */
  shantyId: string | null;
  result: JetPose | null;
  rerolled?: boolean;
  forcee?: true;
}
