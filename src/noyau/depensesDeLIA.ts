/**
 * Ce que l'IA achète à la réserve de son camp hors du menu des gestes : l'Effort supplémentaire de sa frappe et l'Action
 * supplémentaire. AA 84 l.35, l.37
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { groupAdvantage } from '../engine/advantagePool';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { spendableAdvantage } from './combat/advantagePool';
import { PRIX_DE_L_EFFORT, sourceDeLEffort } from './combat/effort';
import { buildAiInput } from './combat/vueIA';
import { minutesDePriere } from './effets/soins';
import { actionDePlusOfferte, ouvrirLActionDePlus, refusDAcheterUneAction } from './endTurnGuard';
import type { BattleState } from './etatDeBataille';
import type { Get } from './flowTypes';
import { frappeDeLAction } from './frappeDeLaDecision';
import { decisionNotee } from './monde/ai';
import { adversairesDe } from './monde/ai/frappe';
import { expectedDamage } from './monde/aiSpellValue';
import { prixALaReserve, valeurDUnAvantage } from './monde/valeurDUneManoeuvre';
import { inBattleId } from './monde/combatants';

/** L'Avantage que l'acteur met en Effort supplémentaire à sa frappe de `arme` sur `cible` : la dépense dont les Blessures espérées en plus
 *  passent le plus le prix ; 0 : aucune. AA 84 l.35 */
export function effortDeLIA(get: Get, moi: Combatant, cible: Combatant, arme: Weapon): number {
  const { battle, catalogue: cat } = get();
  if (!battle || !groupAdvantage(cat)) return 0;
  const reserve = spendableAdvantage(battle, moi, cat);
  const offerts = Math.max(0, reserve - PRIX_DE_L_EFFORT + 1);
  const frappe = (effort?: number): number => expectedDamage(moi, cible, arme, { kind: arme.type, ...(effort ? { effort: sourceDeLEffort(effort, cat) } : {}) }, cat);
  const nue = frappe();
  return Array.from({ length: offerts }, (_, k) => k + PRIX_DE_L_EFFORT)
    .reduce((mieux, n) => { const gain = frappe(n) - nue - prixALaReserve(moi, cible, n, reserve, cat); return gain > mieux.gain ? { n, gain } : mieux; }, { n: 0, gain: 0 }).n;
}

/** Ce que ferait l'acteur d'une Action de plus, sur la bataille `apres` où elle lui est rendue. */
function decisionDeLActionDePlus(get: Get, moi: Combatant, battle: BattleState) {
  const apres = ouvrirLActionDePlus(moi, battle, get().catalogue);
  const input = buildAiInput(moi, () => ({ ...get(), battle: apres }));
  return { apres, input, decision: decisionNotee(input) };
}

/** L'acteur prend-il l'Action de plus qui lui est offerte : toujours, sauf si sa prière vaut mieux. ADE II 21 l.236 ; LDB 43 l.97 */
export function prendSonActionDePlus(get: Get, moi: Combatant): boolean {
  const { battle, catalogue: cat } = get();
  return !!battle && actionDePlusOfferte(moi, battle, cat)
    && (!minutesDePriere(get(), moi.id) || decisionDeLActionDePlus(get, moi, battle).decision.action.kind !== 'prier');
}

/** L'acteur achète-t-il une Action à la réserve de son camp : ce qu'il ferait d'elle vaut plus que son prix. AA 84 l.37 */
export function acheteUneAction(get: Get, moi: Combatant): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle || refusDAcheterUneAction(battle, moi, cat)) return false;
  const cout = garanti(entreeDe('actions', 'action-supplementaire', cat)?.coutEnAvantage, 'action-supplementaire', 'coût en Avantage');
  if (spendableAdvantage(battle, moi, cat) < cout) return false;
  const { apres, input, decision } = decisionDeLActionDePlus(get, moi, battle);
  const { action } = decision;
  const foe = ('targetId' in action ? inBattleId(battle, action.targetId) : undefined) ?? adversairesDe(input)[0];
  if (!foe) return false;
  const prix = cout * valeurDUnAvantage(moi, foe, cat);
  if (action.kind === 'melee' || action.kind === 'tir' || action.kind === 'deplacement') return frappeDeLAction(get, apres, input, action) > prix;
  return (action.kind === 'incantation' || action.kind === 'incantationDeZone' || action.kind === 'attaqueDeZone') && decision.utilite > decision.peser(foe, prix);
}
