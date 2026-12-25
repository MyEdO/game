import type { Combatant, LigneDeModificateur, Weapon } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { BattleState } from '../etat';
import type { PoseDeZone } from '../monde/zones';
import { t } from '../../i18n';
import { campOf } from '../../engine/relations';
import { qualiteACapacite } from '../../engine/qualities/dispatch';
import { ligneDeRegle, refDeRegle } from '../../engine/reglesChiffrees';
import { attackTestOf } from '../../engine/combat';
import { aidantsEligibles, peutTenter, soutienDe } from '../../engine/skills';

/** Les observateurs du tir de `tireur` sur `cible` : ses alliés en état d'agir qui la voient (`voitLaCible`), hors des
 *  servants de la pièce. DPG 27 l.38, l.54 */
function observateursDuTir(battle: BattleState, tireur: Combatant, cible: Combatant, voitLaCible: (de: PoseDeZone['centre']) => boolean, cat: Catalogue): Combatant[] {
  const servants = new Set([tireur.id, ...(tireur.mannedPoste?.crewIds ?? [])]);
  return battle.combatants.filter((c) => !servants.has(c.id) && c.id !== cible.id && c.pos && campOf(c) === campOf(tireur) && peutTenter(c, undefined, cat) && voitLaCible({ ...c.pos, altitude: c.altitude }));
}

/** Les lignes d'un tir à l'arme `arme` que la vue de la cible règle : `horsDeVue`, la pénalité du tir indirect et l'aide
 *  des observateurs qui peuvent soutenir le Test (`aidantsEligibles`) ; en vue, la pénalité de l'arme qu'un observateur doit régler, faute de lui. DPG 27 l.38, l.54 */
export function lignesDeLaVisee(
  battle: BattleState, tireur: Combatant, cible: Combatant, arme: Weapon, horsDeVue: boolean, voitLaCible: (de: PoseDeZone['centre']) => boolean, cat: Catalogue,
): LigneDeModificateur[] {
  const observee = qualiteACapacite(arme, 'sansObservateur', cat)?.qualite;
  if (!horsDeVue && !observee) return [];
  const observateurs = observateursDuTir(battle, tireur, cible, voitLaCible, cat);
  if (!horsDeVue) return observateurs.length ? [] : [{ label: observee!.def.key, value: observee!.caps!.sansObservateur!, famille: 'circonstance', ref: { category: 'qualities', id: observee!.id } }];
  const penalite = ligneDeRegle('tir-indirect', 'cible-hors-de-vue', undefined, cat);
  const test = attackTestOf(tireur, arme, 'distance', { cat });
  const { bonus, avantage } = soutienDe(tireur, test, aidantsEligibles(observateurs, tireur, test, undefined, cat).map((c) => c.id), cat);
  const aide: readonly LigneDeModificateur[] = avantage ?? (bonus ? [{ label: t('roll.observateur'), value: bonus, famille: 'jet', ref: refDeRegle('soutien') }] : []);
  return [...(penalite ? [penalite] : []), ...aide];
}
