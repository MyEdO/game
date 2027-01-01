/** Les pièges d'un piégeur : ce que sa pose les rend durs à voir, ce qu'ils font à qui les traverse. CRB 027 l.100-180 */
import type { Pieges, SorteDePiege } from '../data/schemas/grammaire/piege';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { EMPTY_FLOW, type Flow } from './flowCore';
import { estAuDR } from './formule';
import { easeDifficulty } from './tests';
import { modificateurDeDifficulte, type Difficulty } from './types';

/** La Difficulté de repérer le piège posé au DR `dr`. CRB 027 l.171-180 */
export const reperageDuPiege = ({ reperage }: Pieges, dr: number): Difficulty => (reperage.find(({ drMin = 0 }) => dr >= drMin) ?? reperage[reperage.length - 1]).difficulty;

/** La Difficulté de désarmer un piège de la sorte `sorte`. CRB 027 l.138 */
export const desarmementDuPiege = ({ crans }: Pieges, { difficulty }: SorteDePiege): Difficulty => easeDifficulty(difficulty, -crans);

/** De combien de DR la Difficulté `d` est plus dure qu'un Test Intermédiaire. CRB 024 l.56-77 */
export const duretePourLaFouille = (d: Difficulty): number => -modificateurDeDifficulte(d, '5e');

/** L'op `op`, les Dégâts `degats` de la lame ajoutés à ses Blessures. CRB 027 l.160 */
const avecLaLame = (op: GameOp, degats: number): GameOp =>
  (op.op === 'wounds' && typeof op.amount === 'object' && 'dice' in op.amount && !estAuDR(op.amount.dice) ? { ...op, amount: { dice: { ...op.amount.dice, plus: (op.amount.dice.plus ?? 0) + degats } } } : op);

/** Ce que joue la traversée du piège `sorte` : le Test de Perception à `reperage`, et, raté, ce que le piège fait, `degats` étant ceux de sa lame.
 *  CRB 027 l.128-134 */
export function flowDuPiege(regle: Pieges, sorte: SorteDePiege, reperage: Difficulty, degats: number): Flow {
  const ops = sorte.declenche.map((op) => avecLaLame(op, degats));
  const sur = (liste: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
  const coup: Flow = sorte.autourM === undefined ? sur(ops) : { kind: 'pourChaque', who: { autourDe: 'cible', radiusM: sorte.autourM }, faire: sur(ops) };
  return { kind: 'test', test: { skill: regle.reperer, difficulty: reperage }, reussite: EMPTY_FLOW, echec: { kind: 'sequence', etapes: [coup, sur([...regle.declenche])] } };
}
