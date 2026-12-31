/**
 * LES RENFORTS QU'UNE BATAILLE FAIT ENTRER À SON BALAYAGE : la vague d'abordage d'une coque, la relève des gens du bord, la
 * réserve du scénario. MDG 65 l.68 ; MDG 79 l.62, l.68
 */
import type { BattleState } from '../etatDeBataille';
import type { Get } from '../flowTypes';
import { faireEntrerLaReserve, SANS_RENFORT, type RenfortsEntres } from '../entreeDesHeros';
import { releverLesGensDuBord } from '../gensDuBordEnBataille';
import { monterLesVagues, resolveShipUnits } from '../shipCrew';

/** Fait entrer les renforts de `battle`, la réserve du scénario à partir de son Round, puis règle ses navires comme des UNITÉS
 *  (`resolveShipUnits`) : une coque COULÉE emporte son équipage par-dessus bord, une coque sans équipage en état est PRISE et sort du
 *  combat, APRÈS que ses vagues sont montées. Mute EN PLACE, rend les entrants et le journal. */
export function balayerLesNavires(get: Get, battle: BattleState): RenfortsEntres {
  const { scene, catalogue } = get();
  const entrees = [
    ...(scene ? [monterLesVagues(get(), battle, scene), releverLesGensDuBord(get, battle, scene)] : []),
    battle.round >= (battle.scenario?.reserve?.auRound ?? Infinity) ? faireEntrerLaReserve(get, battle) : SANS_RENFORT,
  ];
  return { entrants: entrees.flatMap((e) => e.entrants), lignes: [...entrees.flatMap((e) => e.lignes), ...resolveShipUnits(battle.combatants, catalogue)] };
}
