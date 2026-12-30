/** LES ALLIANCES EN PLEIN COMBAT : l'effet `changerDeBloc` range un camp dans un autre bloc (`noyau/blocs.ts`). MyEdO/game#5275 */
import { mirrorPools, type AdvantagePools } from '../../engine/advantagePool';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { clearEngagementOf } from '../../engine/engagement';
import { entreeDeJalon } from '../../engine/journal';
import { bandeDe, campOf, type CampDeLaRencontre } from '../../engine/relations';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bus, EVT } from '../bus';
import { blocDuCamp, blocsDe, campDesigne, campsDuBloc, campsPresents, projeterLesBlocs, rangerLeCamp } from '../blocs';
import { journaliser } from '../combatLog';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import { batailleEnCours } from '../objectifDeBataille';
import { tableTotale } from '../../lib/tableTotale';

/** Les réserves d'Avantage de `battle` sous les camps `camps`, où `camp` a changé de bloc : il emporte la sienne, au prorata de ses
 *  combattants au combat, arrondie en dessous ; deux blocs qui s'allient réunissent les leurs. PUR. AA 84 l.11-13 ; MyEdO/game#5275 */
function reservesApres(battle: BattleState, pools: Readonly<AdvantagePools>, camps: BattleState['camps'], camp: CampDeLaRencontre, cat: Catalogue): AdvantagePools {
  const ancien = blocDuCamp(battle, camp), total = pools[ancien] ?? 0;
  const rompus = campsDuBloc(battle, ancien).filter((c) => c !== camp);
  const auCombat = battle.combatants.filter((c) => !isOutOfAction(c, cat) && campOf(c) === ancien);
  const part = rompus.length ? Math.floor(total * auCombat.filter((c) => bandeDe(c) === camp).length / Math.max(1, auCombat.length)) : total;
  const neuves: AdvantagePools = tableTotale(blocsDe({ camps }, campsPresents(battle)), () => 0);
  const verser = (c: CampDeLaRencontre, n: number): void => { const bloc = blocDuCamp({ camps }, c); neuves[bloc] = (neuves[bloc] ?? 0) + n; };
  for (const [bloc, n] of Object.entries(pools) as [CampDeLaRencontre, number][]) if (bloc !== ancien) verser(bloc, n);
  verser(camp, part);
  if (rompus.length) verser(rompus[0], total - part);
  return neuves;
}

/** `camp` quitte ses alliés, puis s'allie au bloc de `avec`, ou se bat seul : les engagements entre nouveaux alliés tombent, les
 *  réserves d'Avantage se partagent, et le journal dit la rupture et l'alliance. MyEdO/game#5275 */
export function changerDeBloc(get: Get, set: SetFn, camp: CampDeLaRencontre, avec?: CampDeLaRencontre): void {
  const battle = batailleEnCours(get());
  if (!battle) return;
  const { catalogue } = get();
  const camps = rangerLeCamp(battle.camps ?? {}, camp, avec);
  const presents = campsPresents(battle);
  const allies = (b: Pick<BattleState, 'camps'>): CampDeLaRencontre[] => campsDuBloc(b, blocDuCamp(b, camp)).filter((c) => c !== camp && presents.includes(c));
  const avant = allies(battle), apres = allies({ camps });
  const advantagePools = battle.advantagePools && reservesApres(battle, battle.advantagePools, camps, camp, catalogue);
  const blocs = new Map(battle.combatants.map((c) => [c.id, campOf(c)]));
  projeterLesBlocs({ camps }, battle.combatants);
  for (const c of battle.combatants) {
    const rallies = battle.combatants.filter((o) => campOf(o) === campOf(c) && blocs.get(o.id) !== blocs.get(c.id));
    if (rallies.length) clearEngagementOf([c, ...rallies], c.id);
  }
  if (advantagePools) mirrorPools(advantagePools, battle.combatants);
  set({ battle: { ...battle, camps, advantagePools } });
  const jalon = (moment: 'alliance' | 'rupture', autres: readonly CampDeLaRencontre[]) => (presents.includes(camp) && autres.length
    ? [entreeDeJalon({ flux: 'combat', moment, camp: campDesigne(battle, camp), avec: autres.map((c) => campDesigne(battle, c)) })] : []);
  journaliser(get, set, [...jalon('rupture', avant.filter((c) => !apres.includes(c))), ...jalon('alliance', apres.filter((c) => !avant.includes(c)))], 'information');
  bus.emit(EVT.SCENE_DIRTY);
}
