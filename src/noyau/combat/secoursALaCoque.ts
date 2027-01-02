/** Les secours que des marins offrent à leur véhicule en combat. */
import { catalogueDu } from '../../engine/catalogueDu';
import { estNavire, isVehicle } from '../../engine/coque';
import { critiquesReparables } from '../../engine/critiquesAuRegistre';
import { pionsSansLigne, tireLaCoque } from '../../engine/shipCritical';
import type { Combatant } from '../../engine/types';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { shipOfCrew } from '../monde/shipPostes';
import { refusHorsDEtatDAgir } from '../refusDuTour';
import type { BattleState } from '../etatDeBataille';

/** Un État récupérable (`EtatData.recover`) du véhicule `coque`, ou l'un de ses Critiques, par sa clé, et le membre d'équipage `marin`
 *  qui le combattrait. */
export interface SecoursALaCoque { marin: Combatant; coque: Combatant; affliction: string }

/** Les secours que l'actif offre à son véhicule : les siens, s'il est de l'équipage (`shipOfCrew`) ; ceux de son équipage sans
 *  tour propre, s'il est le véhicule. Qui n'est pas en état d'agir n'en offre aucun, ni qui ne tient pas la
 *  station que l'État exige (`recover.stations`). EDOC 044 l.103 ; EW 17 l.20 ; MDG 67 l.27, MDG 68 l.24, MDG 70 l.25, l.41 ; MDG 72 l.34 */
export function secoursALaCoque({ active, battle, catalogue }: Partial<CatalogueDeLaPartie> & { active: Combatant; battle: BattleState }): SecoursALaCoque[] {
  const cat = catalogueDu({ catalogue });
  const coque = isVehicle(active) ? active : shipOfCrew(battle.combatants, active.id);
  if (!coque) return [];
  const marins = coque === active ? battle.combatants.filter((c) => coque.crewIds?.includes(c.id) && !battle.order.includes(c.id)) : [active];
  const etats = coque.conditions.flatMap(({ id }) => { const recover = entreeDe('etats', id, cat)?.recover; return recover && pionsSansLigne(coque, id, cat) > 0 ? [{ id, stations: recover.stations }] : []; });
  const critiques = critiquesReparables(coque, cat).map((id) => ({ id, stations: undefined }));
  return marins.filter((m) => !(estNavire(coque, cat) && tireLaCoque(m, cat)) && !refusHorsDEtatDAgir(m, cat)).flatMap((marin) =>
    [...etats, ...critiques].filter(({ stations }) => !stations || stations.some((id) => id === marin.station)).map(({ id }) => ({ marin, coque, affliction: id })));
}
