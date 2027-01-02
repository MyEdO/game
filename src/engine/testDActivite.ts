/** LE TEST D'UNE ACTIVITÉ, JOUÉ AUTREMENT (op `testDActivite`) : un autre Test ouvre les mêmes issues, hors de l'intermède. VDM 19 l.67, l.101, l.114 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { garanti } from '../lib/garanti';
import { dayIndex } from './clock';
import { isEffectOp, walkFlow, type EffectOp, type Flow, type FlowTestNode } from './flowCore';
import { reecrireFlow } from './marcheDuFlux';

type OpDeTestDActivite = Extract<GameOp, { op: 'testDActivite' }>;

/** La clé au compte du jour (`doseDejaPrise`) du Test que joue `o`. VDM 19 l.15 */
export const cleDuTestDActivite = (o: OpDeTestDActivite): string => `activite:${o.activite.id}`;

/** Le jour de jeu où se joue `o`. */
export const jourDuTest = (o: OpDeTestDActivite, ctx: { now?: number }): number => dayIndex(garanti(ctx.now, o.op, 'heure de la partie'));

/** Une feuille de l'Activité, qui vise son héros, telle que la joue la cible du Test : sa phrase de journal y est une narration. */
function surLaCible(feuille: unknown, activite: string): EffectOp {
  if (isEffectOp(feuille)) return feuille.on === 'heros' ? { ...feuille, on: 'target' } : feuille;
  const { type, desc } = feuille as { type: string; desc?: string };
  if (type !== 'journal') throw new Error(`testDActivite : « ${activite} » porte une feuille « ${type} », que seul l’intermède joue.`);
  return { type: 'ops', on: 'target', ops: desc === undefined ? [] : [{ op: 'narrative', texte: desc }] };
}

/** Le Test de l'Activité de `o`, sur le Test de `o`, ses issues portées par la cible. */
export function epreuveDeLActivite(o: OpDeTestDActivite, cat: Catalogue): FlowTestNode {
  const { flow, label } = garanti(entreeDe('activities', o.activite.id, cat), o.activite.id, 'Activité');
  if (flow?.kind !== 'test') throw new Error(`testDActivite : « ${o.activite.id} » n’a pas de Test.`);
  const porte = reecrireFlow(flow, (n) => (n.kind === 'effet' ? { ...n, effet: surLaCible(n.effet, o.activite.id) as typeof n.effet } : n)) as unknown as FlowTestNode;
  return { ...porte, test: { ...o.test, label } };
}

/** Les Activités dont le Flow `flow` joue le Test (op `testDActivite`). VDM 19 l.67 */
export function testsDActiviteDuFlow<E, T, C, D>(flow: Flow<E, T, C, D>): string[] {
  const ids: string[] = [];
  walkFlow(flow, (n) => {
    if (n.kind === 'effet' && isEffectOp(n.effet)) ids.push(...n.effet.ops.flatMap((o) => (o.op === 'testDActivite' ? [o.activite.id] : [])));
  });
  return ids;
}
