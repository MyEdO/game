/** Le plateau que lisent les notes des gestes de l’IA (`gestesDeLIA.ts`), et les mesures qu’elles partagent. #5042 */
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import { surFichesFigees } from '../engine/fichesFigees';
import { memoParIdentite } from '../lib/memoParIdentite';
import { canTakeAction, isOutOfAction } from '../engine/conditions';
import { elanDe, poserLElan } from '../engine/elan';
import { armeTenueDe } from '../engine/items/lots';
import { campOf, effectivelyHostile } from '../engine/relations';
import { type TestDesigne } from '../engine/skills';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from '../engine/types';
import { garanti } from '../lib/garanti';
import { type Offre } from './actionRegistry';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { adversairesEngages } from './combat/surnombre';
import { spendableAdvantage } from './combat/advantagePool';
import { type BattleState } from './etat';
import type { Get } from './flowTypes';
import { adversairesDe } from './monde/ai/frappe';
import { type CauseDeLaDecision, type DecisionDeLIA, type EnemyTurnInput } from './monde/ai/contrat';
import { bestAttackEV, HORIZON_DE_BENEFICE, valeurDUnAvantage, type OpEvalCtx } from './monde/aiSpellValue';
import { chanceDuTest } from './monde/chanceDuTest';
import { inBattleId } from './monde/combatants';
import type { SoinPret } from './pendings/soin';

type Etat = ReturnType<Get>;

export const CALME: TestDesigne = { skill: { id: 'calme' } };

/** Le moment du tour de l'IA qu'une note regarde : l'acteur, l'entrée de sa décision, et cette décision. */
export interface MomentDeLIA { get: Get; moi: Combatant; input: EnemyTurnInput; decision: DecisionDeLIA }

export interface Plateau extends MomentDeLIA {
  s: Etat;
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
  /** Chaque Round sans lui coûte des Blessures, ou il tient le cap d'un véhicule lancé : il passe avant toute décision qui n'est pas imposée. */
  urgent?: true;
  /** L'Action mène elle-même le véhicule : retenue, elle remplace le cap à tenir. */
  mene?: true;
}

export type ValeurDuGeste = (x: Plateau, offre: Offre) => readonly Evaluation[];
/** Ce que gagne `sujet` à être changé par `changer` pendant `rounds` Rounds : ses coups espérés en plus, ceux de ses
 *  engagés, à défaut de son adversaire de référence, en moins, et l'Avantage que la réserve de son camp y prend (`valeurDUnAvantage`). */
export function gainDuClone(x: Plateau, sujet: Combatant, rounds: number, changer: (clone: Combatant) => Combatant | void): number {
  const clone = structuredClone(sujet);
  const change = changer(clone) ?? clone;
  const foe = effectivelyHostile(x.moi, sujet) ? x.moi : x.foe;
  const engages = adversairesEngages({ active: sujet, battle: x.battle }, x.cat);
  const menaces = engages.length ? engages : foe ? [foe] : [];
  return surFichesFigees([change], () => {
    const attaque = bestAttackEV(change, foe, x.cat) - x.coup(sujet, foe);
    return rounds * (attaque + menaces.reduce((n, m) => n + x.coup(m, sujet) - bestAttackEV(m, change, x.cat), 0)) + (elanDe(change) - elanDe(sujet)) * valeurDUnAvantage(sujet, foe, x.cat);
  });
}

export const chanceDuSien = (x: Plateau, test: TestDesigne, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT): number => chanceDuTest(test, x.moi, x.moi, difficulty, x.cat);
export const armeDeMelee = (c: Combatant) => c.weapons.find((w) => w.type === 'melee');
/** L'élan que `sujet` ne peut plus dépenser. */
export const sansElan = (perdu: number) => (clone: Combatant): void => poserLElan(clone, Math.max(0, elanDe(clone) - perdu));
export const siens = (x: Plateau): Combatant[] => x.battle.combatants.filter((c) => campOf(c) === campOf(x.moi) && !c.dead && !c.exitReason);

/** Un autre des siens a son tour et de quoi agir : le sursis d'un Round lui profite. */
export const unDesSiensAgit = (x: Plateau): boolean => siens(x).some((c) => c.id !== x.moi.id && x.battle.order.includes(c.id) && !isOutOfAction(c, x.cat) && canTakeAction(c, x.cat));

/** Un pas d'élan de plus à l'acteur, le Round qu'il dure au moins. LDB 09 l.108, l.219 */
export const gainDUnPas = memoParIdentite((x: Plateau): number => gainDuClone(x, x.moi, 1, (c) => poserLElan(c, elanDe(c) + 1)));

export const sansLArme = (uid: string | undefined) => (clone: Combatant): void => { clone.weapons = clone.weapons.filter((w) => armeTenueDe(w, clone.weapons).uid !== uid); };

/** Le plateau que lisent les notes de ce moment. */
export function plateauDe(moment: MomentDeLIA): Plateau {
  const { get, moi, input, decision } = moment;
  const s = get();
  const battle = garanti(s.battle, moi.id, 'combat du tour');
  const { action } = decision;
  const visee = 'targetId' in action ? action.targetId : 'thenTargetId' in action ? action.thenTargetId : undefined;
  const foe = inBattleId(battle, visee) ?? adversairesDe(input)[0] ?? null;
  const adverse = foe && effectivelyHostile(moi, foe) ? foe : null;
  const coups = memoParIdentite((_c: Combatant) => new Map<Combatant | null, number>());
  return {
    ...moment, s, battle, cat: s.catalogue, foe: adverse,
    coup: (c, sur) => coups(c).get(sur) ?? garanti(coups(c).set(sur, bestAttackEV(c, sur, s.catalogue)).get(sur), c.id, 'coup mesuré'),
    ops: { elan: spendableAdvantage(battle, moi), refEnemy: adverse, horizon: HORIZON_DE_BENEFICE, catalogue: s.catalogue, combatants: battle.combatants, scene: s.scene, lieu: input.lieu },
  };
}
