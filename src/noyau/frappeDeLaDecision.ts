/**
 * La frappe que donne l'Action d'une décision de l'IA, l'approche qui la précède comprise : ce qu'en lisent la note des gestes
 * (`gestesDeLIA.ts`) et l'achat d'une Action (`depensesDeLIA.ts`).
 */
import { aiApproachPlan, budgetDeCharge, budgetDeCourse } from './combat/deplacement';
import type { BattleState } from './etatDeBataille';
import type { Get } from './flowTypes';
import { frappeEsperee } from './monde/ai/frappe';
import type { EnemyAction, EnemyTurnInput } from './monde/ai/contrat';
import { echelleDe } from '../geometry/grid';
import { budgetsDAllure, courseGratuite } from './refusDuTour';

/** L'action `b` a-t-elle une approche à jouer : un déplacement, ou la fin de qui peut encore bondir (`MoveEnv.enElan`).
 *  LDB 85 l.63 ; CRB 115 l.37 */
export const approche = (b: EnemyAction, { env }: EnemyTurnInput): b is Extract<EnemyAction, { kind: 'deplacement' | 'fin' }> =>
  b.kind === 'deplacement' || (b.kind === 'fin' && !!env.enElan);

/** Les Blessures espérées de la frappe que l'Action de `b` donne ce tour : la frappe décidée, ou celle qui suit
 *  l'approche au contact qui ne prend pas l'Action (`approcheDe`) ; 0 sinon. LDB 15 l.35-41 ; CRB 036 l.239 */
export function frappeDeLAction(get: Get, battle: BattleState, input: EnemyTurnInput, b: EnemyAction, gratuite?: true): number {
  if (!approche(b, input)) return frappeEsperee(input, b, undefined, gratuite);
  if (b.kind === 'deplacement' && b.fuite) return 0;
  const { plan, allure, auContact } = approcheDe(get, battle, input, b);
  if (!auContact || (allure === 'course' && !courseGratuite(input.enemy, get().catalogue)) || plan.kind !== 'deplacement') return 0;
  return frappeEsperee(input, { kind: 'melee', targetId: plan.thenTargetId }, plan.to, gratuite);
}

/** L'approche `b`, bornée par les budgets de la porte du joueur (`aiApproachPlan`). */
export function approcheDe(get: Get, battle: BattleState, input: EnemyTurnInput, b: Extract<EnemyAction, { kind: 'deplacement' | 'fin' }>): ReturnType<typeof aiApproachPlan> {
  const { scene, catalogue: cat } = get();
  const { enemy } = input;
  const echelle = echelleDe(scene);
  const budgets = budgetsDAllure(scene, battle, enemy, { charge: budgetDeCharge(battle, enemy, null, echelle, cat), course: budgetDeCourse(battle, enemy, echelle, cat) }, cat);
  return aiApproachPlan(input, b, budgets, (cible) => budgetDeCharge(battle, enemy, cible, echelle, cat), (h) => budgetDeCharge(battle, h, null, echelle, cat), cat);
}
