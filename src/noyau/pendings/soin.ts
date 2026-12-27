import type { Difficulty } from '../../engine/types';
import type { CibleMesuree, DR, Verdict } from '../../engine/tests';
import type { HealMode, TestDeSoin } from '../../engine/healing';
import type { RollLineParts } from '../ligneDeJet';
import type { PendingBase } from '../rollFlowFactory';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail } from '../../engine/skills';
import type { IdDePlaieDeLOperation } from '../designations';

/** Soin de Guérison en attente (LDB 09-Compétences) : flux modale — « Lancer » (jetLancer('soins')) → Chance
 *  (relance / +1 DR) → Résilience → « Appliquer » (jetValider('soins')). Soigneur/cible résolus par `actorIn`
 *  (combat ⇄ groupe, cf. combatOrParty). `intBonus` figé à l'ouverture. La CHIRURGIE n'est pas un
 *  mode de pendingHeal : c'est une opération « armée » sur l'infirmerie (noyau/medicFlow). */
export interface PendingHeal extends Pick<CibleMesuree, 'sources'> {
  healerId: string;
  healerName: PlayerText;
  targetId: string;
  /** L'acte (réglage `soins.mode`). Hors combat, `chirurgie`/`reeducation` : le brouillon de l'opération que
   *  `jetLancer('soins')` arme (`acteDeSoin.ts`). */
  mode: HealMode;
  intBonus: number; // Bonus d'Intelligence du soigneur
  /** Test déclaré (`refusDuTestDeSoin`, réglage `soins.test`). */
  test: TestDeSoin;
  /** L'uid de l'objet engagé, Bandages ou remède (réglage `soins.fourniture`, `refusDeLaFourniture`) ; `null` : aucun. */
  fourniture: string | null;
  skillValue: number; // valeur du Test déclaré — Soutien FONDU (Guérison)
  /** SOUTIEN (LDB 12) des assistants de soin, déjà fondu dans `skillValue` — porté pour l'affichage. */
  support?: SupportDetail;
  difficulty: Difficulty; // 'intermediaire' (+0, LDB 09 l.243)
  /** Ligne du jet montée à l'ouverture (`rollLine`) — lue par la fenêtre. */
  ligne: RollLineParts;
  target: number; // cible effective (affichage)
  /** Écrêtage de `target`, mesuré avec elle (`engine/tests.cibleMesuree`). */
  clamped?: number;
  roll: number | null; // null tant que pas lancé (Chance possible ensuite)
  success: Verdict;
  sl: DR; // DR
  rerolled?: boolean;
  /** La Blessure Critique visée par le brouillon d'une opération (choix `infirmerie.plaie`, `plaiesDeLOperation`). */
  plaie?: IdDePlaieDeLOperation;
}

/** CRB 038 l.27+88 ; LDB 10 l.184. Le Test simple n’a pas de cumul. */
export interface PendingSurgery extends PendingBase, Pick<CibleMesuree, 'sources'> {
  test?: TestDeSoin;
  healerId: string; // chirurgien (héros → influence ; PNJ → no-op)
  targetId: string; // patient opéré
  /** La ligne de la passe, figée à son ouverture sur l'opération armée (`rollLine`, Soutien LDB 12 compris) : ce que
   *  la fenêtre annonce et ce que le résolveur jette. */
  ligne: RollLineParts;
  intBonus: number; // Bonus d'Intelligence du chirurgien
  target: number; // cible effective d'une passe
  /** Écrêtage de `target`, mesuré avec elle (`engine/tests.cibleMesuree`). */
  clamped?: number;
  roll: number | null; // null tant que pas lancé (Chance possible ensuite)
  success: Verdict;
  sl: DR; // DR de la passe
  drCible?: number; // DR cumulé cible (LDB 10) — recopié de medic.surgery (DrBar)
  cumDR?: number; // DR cumulé courant — recopié de medic.surgery (DrBar)
}
