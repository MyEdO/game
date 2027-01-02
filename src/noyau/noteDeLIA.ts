/** CE QUE LIT ET REND LA NOTE d'un geste de l'IA : le plateau du moment, et les façons de jouer l'offre (`gestesDeLIA.ts`). */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { Offre } from './verbesDeLaBarre';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { Get } from './flowTypes';
import type { CauseDeLaDecision, DecisionDeLIA, EnemyTurnInput } from './monde/ai/contrat';
import type { SoinPret } from './pendings/soin';
import type { OpEvalCtx } from './monde/pesees';
import type { BattleState } from './etatDeBataille';

/** Le moment du tour de l'IA qu'une note regarde : l'acteur, l'entrée de sa décision, et cette décision. */
export interface MomentDeLIA { get: Get; moi: Combatant; input: EnemyTurnInput; decision: DecisionDeLIA }

export interface Plateau extends MomentDeLIA {
  s: ReturnType<Get>;
  battle: BattleState;
  cat: Catalogue;
  /** L'adversaire de référence : celui que vise la décision, sinon le premier. */
  foe: Combatant | null;
  ops: OpEvalCtx & { elan: number };
  /** Le meilleur coup attendu d'un combattant sur un autre (`bestAttackEV`), mesuré une fois. */
  coup(c: Combatant, foe: Combatant | null): number;
}

/** Une façon de jouer l'offre, et ce qu'elle vaut. */
export interface Evaluation {
  /** Ce qu'elle rapporte en Blessures-équivalent, l'unité d'`opValue`, que `DecisionDeLIA.peser` pèse. */
  valeur?: number;
  /** Ce que la décision y gagne ou y perd, déjà pesé, à l'échelle de `DecisionDeLIA.utilite`. */
  utilite?: number;
  /** Les seules Blessures que l'adverse `cible` y perd (`DecisionDeLIA.peser`) ; absentes : aucune. */
  blessures?: () => number;
  /** Celui qui reçoit l'effet, l'acteur à défaut. */
  cible?: Combatant;
  /** Le geste, celui de l'offre à défaut. */
  geste?: GesteDuNoyau;
  /** Le combattant à cliquer, l'offre armée. */
  clic?: Combatant;
  /** Le soin à ouvrir d'un trait au clic. */
  soin?: SoinPret;
  /** Le choix à prendre dans l'étape que le geste ouvre. */
  choix?: string;
  /** Ce que le geste prend, le coût de l'offre à défaut. */
  economie?: Offre['economie'];
  /** Ce que le geste lève de ce qui impose la décision. */
  leve?: CauseDeLaDecision;
  /** Le geste marche, puis prend l'Action. */
  marche?: true;
  /** Chaque Round sans lui coûte des Blessures, il tient le cap d'un véhicule lancé, ou il achève un Inconscient (`ia-acheve`) : il passe avant toute décision qui n'est pas imposée. */
  urgent?: true;
  /** L'Action mène elle-même le véhicule : retenue, elle remplace le cap à tenir. */
  mene?: true;
}

export type ValeurDuGeste = (x: Plateau, offre: Offre) => readonly Evaluation[];
/** `decision` : la lecture qui la joue déjà ; `horsDeLIA` : pourquoi l'IA ne la joue pas. */
export type Classement = ValeurDuGeste | { decision: string } | { horsDeLIA: string };
