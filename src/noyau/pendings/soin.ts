import type { Difficulty } from '../../engine/types';
import type { DR, JetPose, Verdict } from '../../engine/tests';
import type { HealMode, TestDeSoin } from '../../engine/healing';
import type { RollLineParts } from '../ligneDeJet';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail } from '../../engine/skills';
import type { IdDePlaieDeLOperation } from '../designations';

/** Le soin que porte son étape de cascade (`meta.soin`, `combat/etapeDuSoin.ts`) : qui soigne qui, l'acte, le Test et l'objet
 *  engagé. LDB 09 l.254-269 ; LDB 74 l.41 ; LDB 67 l.13 */
export interface SoinDeclare {
  healerId: string;
  healerName: PlayerText;
  targetId: string;
  mode: HealMode;
  /** Bonus d'Intelligence du soigneur. */
  intBonus: number;
  /** Test déclaré (`refusDuTestDeSoin`, réglage `cascade.test`). */
  test: TestDeSoin;
  /** L'uid de l'objet engagé, Bandages ou remède (réglage `cascade.fourniture`, `refusDeLaFourniture`) ; `null` : aucun. */
  fourniture: string | null;
  /** Valeur du Test déclaré, Soutien fondu. */
  skillValue: number;
  /** Soutien des assistants, fondu dans `skillValue`. LDB 12 */
  support?: SupportDetail;
  difficulty: Difficulty;
  /** La Blessure Critique que vise une opération (choix `infirmerie.plaie`, `plaiesDeLOperation`). */
  plaie?: IdDePlaieDeLOperation;
}

/** Un soin prêt à jouer, la ligne de son jet montée (`rollLine`). */
export type SoinPret = SoinDeclare & { ligne: RollLineParts };

/** Un soin joué : son jet ; `roll` à `null` : aucun dé ne l'a jugé. */
export type SoinJoue = SoinDeclare & (JetPose | { roll: null; sl: DR; success: Verdict });
