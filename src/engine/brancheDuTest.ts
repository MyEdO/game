/** LA BRANCHE D'UN TEST, cuite de ce que son jet a dit : qui l'a jeté (`avecLesParticipants`), ce qu'il a testé (`avecLaTestee`). */
import type { ArbreDeFlow } from '../data/schemas/grammaire/mecanique/fabrique';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { isEffectOp, parOption } from './flowCore';

/** La branche `flow` d'un Test, chaque feuille passée par `f` ; un `test` imbriqué cuit ses branches à sa propre résolution. Immuable. */
function cuireLaBranche<E, T, C, D>(flow: ArbreDeFlow<E, T, C, D>, f: (feuille: Extract<ArbreDeFlow<E, T, C, D>, { kind: 'effet' }>) => ArbreDeFlow<E, T, C, D>): ArbreDeFlow<E, T, C, D> {
  const cuire = (n: ArbreDeFlow<E, T, C, D>): ArbreDeFlow<E, T, C, D> => cuireLaBranche(n, f);
  switch (flow.kind) {
    case 'sequence': return { ...flow, etapes: flow.etapes.map(cuire) };
    case 'si': return { ...flow, alors: cuire(flow.alors), ...(flow.sinon ? { sinon: cuire(flow.sinon) } : {}) };
    case 'choix': return parOption(flow, cuire);
    case 'repartition': return flow.effects ? { ...flow, effects: cuire(flow.effects) } : flow;
    case 'pourChaque':
    case 'repeter': return { ...flow, faire: cuire(flow.faire) };
    case 'quantite': return { ...flow, puis: cuire(flow.puis) };
    case 'test': return flow;
    case 'effet': return f(flow);
  }
}

/** La branche `flow` d'un Test que les héros `participants` ont jeté, chaque feuille `on:'participants'` cuite en une
 *  `sequence` d'une feuille `on:'heros'` par participant (`cuireLaBranche`). LDB 12 l.189, l.200 ; #4834 ; #6561 */
export const avecLesParticipants = <E, T, C, D>(flow: ArbreDeFlow<E, T, C, D>, participants: readonly string[]): ArbreDeFlow<E, T, C, D> =>
  cuireLaBranche(flow, (n) => (isEffectOp(n.effet) && n.effet.on === 'participants'
    ? { kind: 'sequence', etapes: participants.map((heroId) => ({ ...n, effet: { ...n.effet, on: 'heros', heroId } })) }
    : n));

/** La branche `flow` d'un Test, chaque jeton d'inversion `competenceDuTest` de ses feuilles nommant ce que le Test a jeté, `teste`
 *  (`cuireLaBranche`). LDB 23 l.203-207 ; AA 85 l.44-48 */
export const avecLaTestee = <E, T, C, D>(flow: ArbreDeFlow<E, T, C, D>, teste: SujetDuJet): ArbreDeFlow<E, T, C, D> =>
  cuireLaBranche(flow, (n) => (isEffectOp(n.effet)
    ? { ...n, effet: { ...n.effet, ops: n.effet.ops.map((o): GameOp => {
      if (o.op !== 'grantReverseToken' || !o.competenceDuTest) return o;
      return { ...o, competenceDuTest: undefined, ...(teste.skill ? { skill: teste.skill } : { characteristic: teste.characteristic }) };
    }) } }
    : n));
