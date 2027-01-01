/**
 * Les formes qu'un Sort laisse au choix de son lanceur : celles d'une arme invoquée, ou les bêtes d'une métamorphose. Lues
 * par la fenêtre, le réglage, la désignation et l'IA. LDB 47 l.319 ; LDB 48 l.23 ; CRB 070 l.415 ; CRB 071 l.27
 */
import type { SpellData } from '../data';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { conjureFormOptions } from './conjuredWeapons';
import { buildActorView } from './actorView';
import { evalCondition } from './conditionsDuFlux';
import { reecrireFlow } from './marcheDuFlux';
import { spellEffectOps, type Flow } from './flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from './types';

/** Une forme offerte, par l'id de son arme (et le Groupe qui la manie) ou de sa créature. */
export type FormeAuChoix = { de: 'trappings'; id: string; groupe: string } | { de: 'creatures'; id: string };

const RIEN: Flow = { kind: 'sequence', etapes: [] };

/** Les ops de `sort` qui donnent une forme, sous la branche que chaque Condition ouvre à `lanceur`. VDM 69 l.213-219 */
export function opsDeFormeDuSort(sort: Pick<SpellData, 'effects'>, lanceur: Combatant, cat: Catalogue): Extract<GameOp, { op: 'grantWeapon' | 'polymorph' }>[] {
  const donneUneForme = (o: GameOp) => (o.op === 'grantWeapon' || o.op === 'polymorph' ? [o] : []);
  if (!spellEffectOps(sort.effects).some((o) => donneUneForme(o).length)) return [];
  const caster = buildActorView(lanceur, cat);
  return spellEffectOps(reecrireFlow(sort.effects as Flow, (n) =>
    (n.kind === 'si' ? (evalCondition(n.condition, { flags: {}, gameTime: 0, caster }, cat) ? n.alors : n.sinon ?? RIEN) : n))).flatMap(donneUneForme);
}

/** Les formes que `sort` offre à `lanceur`, la première tenue faute de choix ; aucune quand il n'en laisse pas le choix. */
export function formesAuChoix(sort: Pick<SpellData, 'effects'>, lanceur: Combatant, cat: Catalogue): FormeAuChoix[] {
  for (const op of opsDeFormeDuSort(sort, lanceur, cat)) {
    if (op.op === 'grantWeapon' && op.chooseForm)
      return conjureFormOptions(lanceur, cat, op.formesDe).map(({ weapon, group }) => ({ de: 'trappings', id: weapon, groupe: group }));
    if (op.op === 'polymorph' && op.creatures.length > 1) return op.creatures.map((id) => ({ de: 'creatures', id }));
  }
  return [];
}
