/** Les ops qu'une conséquence certaine de cycle de symptôme applique sans jet : sans import d'exécution, lue par le schéma
 *  du cycle (`onTickSchema`, data/schemas/defs/sante/symptoms) et par son applieur (`applyOnFailInline`, engine/disease). */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

type OpDe<K extends GameOp['op']> = Extract<GameOp, { op: K }>;
/** Une op que la conséquence certaine d'un cycle applique sans jet (`applyOnFailInline`, engine/disease) : montants et
 *  valeurs littéraux, l'octroi d'un symptôme à sa maladie. MSRC 16 l.101, l.142 ; LDB 20 l.159 */
export type OpDuCycleCertain =
  | (OpDe<'aggravateSymptom'> & { sinon?: OpDuCycleCertain[] })
  | (OpDe<'grantSymptom'> & { disease: NonNullable<OpDe<'grantSymptom'>['disease']> })
  | (Omit<OpDe<'contractDisease'>, 'contraction' | 'parLAuteur'> & { disease: NonNullable<OpDe<'contractDisease'>['disease']> })
  | OpDe<'kill'>
  | (Pick<OpDe<'wounds'>, 'op'> & { amount: number; ignoreTB: true; ignoreAP: true })
  | (Pick<OpDe<'charDamage'>, 'op' | 'characteristic'> & { amount: number })
  | (Pick<OpDe<'condition'>, 'op' | 'id'> & { value?: number });

/** Les champs que l'applieur lit de chaque op : tout autre champ serait ignoré, donc refusé. */
const CHAMPS_LUS: { readonly [K in OpDuCycleCertain['op']]: readonly string[] } = {
  aggravateSymptom: ['op', 'disease', 'symptom', 'gravite', 'sinon'],
  grantSymptom: ['op', 'disease', 'symptom', 'gravite'],
  contractDisease: ['op', 'disease', 'incubation', 'duration'],
  kill: ['op'],
  wounds: ['op', 'amount', 'ignoreTB', 'ignoreAP'],
  charDamage: ['op', 'characteristic', 'amount'],
  condition: ['op', 'id', 'value'],
};

/** `op` est-elle une op de conséquence certaine (`OpDuCycleCertain`), `sinon` d'un `aggravateSymptom` compris ? */
export function estOpDuCycleCertain(op: GameOp): op is OpDuCycleCertain {
  const lus: readonly string[] | undefined = (CHAMPS_LUS as Readonly<Record<string, readonly string[]>>)[op.op];
  if (!lus || !Object.keys(op).every((k) => lus.includes(k))) return false;
  switch (op.op) {
    case 'aggravateSymptom': return (op.sinon ?? []).every(estOpDuCycleCertain);
    case 'grantSymptom':
    case 'contractDisease': return op.disease !== undefined;
    case 'kill': return true;
    case 'wounds': return typeof op.amount === 'number' && op.ignoreTB === true && op.ignoreAP === true;
    case 'charDamage': return typeof op.amount === 'number';
    case 'condition': return op.value === undefined || typeof op.value === 'number';
    default: return false;
  }
}

/** `op` tire-t-elle au dé, sur des rangées en ligne, une conséquence certaine de cycle ? LRCC 65 l.76-80 */
export const estTirageDuCycle = (op: GameOp): boolean =>
  op.op === 'rollTable' && !!op.entries?.every((rangee) => rangee.ops.every(estOpDuCycleCertain));
