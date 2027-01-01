/** Une manche de taverne CLOSE, montée à la main : une rangée par camp, aux dés posés. */
import type { TestResult } from '../engine/tests';
import type { PlayerText } from '../i18n/playerText';
import { TESTE_DE_TEST } from './cascade.testkit';
import type { BatchParticipant } from './pendings/cascade';
import type { MancheClose } from './sequenceContract';
import { HABITUE, type TavernPayload } from './taverne/partie';
import { TAVERN_ROUND_KIND } from './taverne/genres';

/** Un camp de la manche : son porteur, sa valeur nue et le jet qu'elle a donné. */
export interface CampDeManche {
  id: string;
  base: number;
  jet: Pick<TestResult, 'roll' | 'target' | 'sl' | 'success' | 'secondeLecture'>;
}

/** La manche `round` de la partie `p`, intitulée `label`, close sur les jets des `camps`, à la Difficulté `difficulty`. */
export function mancheDeTaverneClose(
  label: PlayerText, p: Pick<TavernPayload, 'gameId' | 'opponentName' | 'stakeBrass'>, round: number, difficulty: BatchParticipant['difficulty'], camps: readonly CampDeManche[],
): MancheClose {
  return {
    participants: [{
      id: `${TAVERN_ROUND_KIND}-${round}`, kind: TAVERN_ROUND_KIND, label,
      participants: camps.map(({ id, base, jet }) => ({
        id, label: id, teste: TESTE_DE_TEST, difficulty, base, target: jet.target, interactive: id !== HABITUE, result: jet,
      })),
      meta: { gameId: p.gameId, opponentName: p.opponentName, stakeBrass: p.stakeBrass, round },
    }],
  };
}
