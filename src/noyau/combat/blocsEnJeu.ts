/** LES BLOCS EN JEU : ceux que le groupe a encore à battre, et la bataille qui se poursuit sans lui. MyEdO/game#5210 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { ciblesDeLAcharne } from '../../engine/psychology';
import { adverseAuGroupe, campOf, CAMPS_ADVERSES, type Camp, type CampDeLaRencontre } from '../../engine/relations';
import { blocDuCamp } from '../blocs';
import type { BattleState } from '../etatDeBataille';
import type { Jeu } from '../etat';
import type { Get } from '../flowTypes';
import { blocsAdversesAuCombat } from '../objectifDeBataille';
import { bandeTenue } from '../sieges';
import { campDeLInvoque } from '../summonFlow';

/** Les blocs adverses du groupe encore au combat (`blocsAdversesAuCombat`), où un invoqué renaîtra, ou, les ennemis à défaut, d'un acharné
 *  qui a encore qui frapper (`ciblesDeLAcharne`). SWC 06 l.85 ; VDM 78 l.109 */
export function adversesEnJeu(get: Get, battle: BattleState): CampDeLaRencontre[] {
  const attendus = new Set<Camp>((battle.reconstitutions ?? []).flatMap(({ respawn, cancelFlag }) =>
    (respawn && !(cancelFlag && get().flags[cancelFlag]) ? [blocDuCamp(battle, campDeLInvoque(battle, respawn.caster, respawn.summon.camp))] : [])));
  for (const c of battle.combatants) if (!isOutOfAction(c, get().catalogue) && ciblesDeLAcharne(c, battle.combatants, get().catalogue).length) attendus.add(adverseAuGroupe(campOf(c)) ? campOf(c) : 'ennemis');
  const debout = blocsAdversesAuCombat(get(), battle, get().catalogue);
  return CAMPS_ADVERSES.filter((bloc) => adverseAuGroupe(bloc) && (debout.includes(bloc) || attendus.has(bloc)));
}

/** Le groupe sorti, la bataille se finit-elle sans lui : au moins deux des blocs `adverses` s'y battent, et un joueur y tient un
 *  combattant (`bandeTenue`), ou aucun n'y a pris part. MyEdO/game#5210 */
export function seFinitSansLeGroupe(s: Jeu, battle: BattleState, adverses: readonly Camp[], cat: Catalogue): boolean {
  if (adverses.length < 2) return false;
  const tenus = battle.combatants.filter((c) => bandeTenue(s, c));
  return tenus.length ? tenus.some((c) => adverses.includes(campOf(c)) && !isOutOfAction(c, cat)) : !!s.tourDeCampagne;
}
