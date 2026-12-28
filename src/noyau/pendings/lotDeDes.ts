/**
 * LE LOT DE DÉS (#1426) : les dés du monde qui tombent ensemble, à l'ouverture d'un étal, d'une échoppe ou d'une transaction,
 * portés par leur étape de cascade (`CascadeStep.lot`). MyEdO/game#7588
 */
import type { DiceSpec } from '../../engine/dice';
import type { PlayerText } from '../../i18n/playerText';
import type { LotDuMarche } from '../etalLotFlow';
import type { MultiPending, RollParticipant } from '../fluxDeJet/contrat';

/** UN dé du lot : une rangée POSABLE, sans acteur. `value` est le total NATUREL de ses dés `spec`, tombé ou reposé ; `auMJ` :
 *  seul le siège MJ le lit. */
export interface DeTombe extends RollParticipant {
  /** Ce que CE dé décide, en clair (« Présence d’un marchand (≤ 40) », « Quantité — Vin »). */
  label: PlayerText;
  spec: DiceSpec;
  value: number;
  auMJ?: true;
  result: null;
}

/** Les dés du lot `lot`, dont le générateur se rejoue à la validation sur les dés posés. */
export interface LotDeDes extends MultiPending<DeTombe> { lot: LotDuMarche }
