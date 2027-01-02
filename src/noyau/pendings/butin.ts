import type { PlayerText } from '../../i18n/playerText';
import type { Combatant, ItemInstance } from '../../engine/types';
import type { NoeudDeRepartition } from '../../engine/flowCore';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Money } from '../../engine/money';
import type { IdDeLigneDeButin } from '../designations';
import type { MotifDeDepense } from '../../engine/trainDeVie';
import type { LancerDuSort } from './coup';

/** Une répartition en cours de désignation : `rang` sur `total`, parmi les combattants `ids`. `groupes`, d'une répartition sans
 *  effets propres : le lancer qui touche, et qui la Zone d'Effet couvre encore autour de chaque désignable. VDM 39 l.186 ; VDM 45 l.230 */
export interface RepartitionEnCours {
  noeud: NoeudDeRepartition<Effect>; rang: number; total: number; ids: readonly string[];
  groupes?: { lancer: LancerDuSort; couverts: Readonly<Record<string, readonly string[]>> };
  /** Où se tenait chaque cible déjà désignée, sous `dispersion`. TT 11 l.418 */
  reperes?: readonly Pick<Combatant, 'pos' | 'camp' | 'size' | 'footprint'>[];
}

/** Une ligne de butin d'équipement ATTRIBUABLE par portrait — partagée entre l'écran de victoire et la fenêtre de loot
 *  (fouille/Test/dialogue). Elle se désigne par son
 *  `uid`, posé à sa création, et se livre par `livrerLeButin` : un objet NEUF (`effect`, l'Effet `giveTrapping`
 *  d'origine conservé tel quel, `gearFromEffects`) ou une instance qui CHANGE DE PORTEUR (`transfert`,
 *  `butinDesVaincus`). */
export type LootGear = {
  uid: IdDeLigneDeButin;
  label: string;
} & (
  | { effect: Extract<Effect, { type: 'giveTrapping' }>; transfert?: undefined }
  | { transfert: TransfertDeButin; effect?: undefined }
);
/** Le lot (`lotDeLObjet` : l'objet en tête, puis son contenu) que le combattant `porteur` laisse au butin, figé à sa
 *  création : la ligne le porte, car un porteur retiré de la scène ne laisse aucune autre copie. */
export interface TransfertDeButin {
  porteur: string;
  lot: ItemInstance[];
}
/** Butin HORS victoire (fouille d'un décor, branche de Test, dialogue…) : fenêtre d'attribution
 *  « qui l'emporte ? » — même brique que l'écran de victoire. `gold` est DÉJÀ crédité à la bourse
 *  (affichage), `messages` = textes d'ambiance (Effets `journal` du même lot). */
export interface PendingLoot {
  title: PlayerText;
  messages?: string[];
  gold?: Money;
  gear: LootGear[];
}

/** Ce que le groupe paiera à parts réglables (`reglerLaPart`) au motif `depense`. MyEdO/game#3004 */
export interface DepenseCommune { depense: MotifDeDepense; montant: Money }
