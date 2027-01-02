/** Le choix d'une défense : la meilleure réaction d'un combattant contre un coup, un tir ou une manœuvre, et les Compétences
 *  dont il peut se défendre. LDB 13 l.108-110, l.161-167 */
import type { Combatant, Weapon } from '../../engine/types';
import { armeContreLeTir, bestRangedDefense, meilleureDefense, type DefenseCandidate } from '../../engine/meilleureDefense';
import { refKey } from '../../engine/careerSlots';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { catalogueDu } from '../../engine/catalogueDu';
import { sansEsquive } from '../../engine/jambes';
import { knowsCastingSkill } from '../../engine/magic';
import { maxBy } from '../../engine/pick';
import { campOf } from '../../engine/relations';
import { caracteristiquesDeDefense, combatSubstitute } from '../../engine/skillCombatApps';
import { testValue } from '../../engine/skills';
import { regleActive, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { sceneMetresPerTile } from '../../geometry/grid';
import { garanti } from '../../lib/garanti';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { vehiculeDeBord } from '../monde/shipPostes';
import { activeCombatant, type JeuAvecCatalogue } from './arme';
import { defenseEnv } from './environnement';
import { bouclierQuiCouvreEnJeu } from './surnombre';
import type { BattleState } from '../etatDeBataille';
import {
  defaultParryWeapon,
  defenseTestOf,
  ESQUIVE,
  substitutionJetee,
  type ContexteDeDefense,
  type DefenseMode,
  type LignesDeDefense,
  type ModeDeDefenseArmee,
  type SubstitutionJetee,
} from '../../engine/modeDeCombat';
import { esquiveSeule } from '../../engine/toucheResolue';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { incantationArcane } from '../../engine/canauxDeMagie';

/** La défense de `defender` par la Compétence que lui ouvre la station qu'il tient d'un véhicule en marche
 *  (`combatSubstitute`), celle de plus haute valeur ; `undefined` sans aucune. EDOC 047 l.5 */
export function substitutDeLaStation(defender: Combatant, combatants: readonly Combatant[], cat: Catalogue): SubstitutionJetee | undefined {
  const ouvertes = combatSubstitute(defender, null, 'defense', cat, vehiculeDeBord(combatants, defender, cat)).map(({ skillId }): RefDesignee => ({ id: skillId }));
  const competence = maxBy(ouvertes, (skill) => testValue(defender, { skill }, undefined, cat))?.item;
  return competence && substitutionJetee(defender, competence, cat);
}

/** La réaction de `defender` à une Melee Attack jouée contre `contre` : la meilleure de celles qu'il a (`meilleureDefense`),
 *  l'Esquive seule quand il ne pare pas (`esquiveSeule`), avec `combatants` la Compétence de sa station
 *  (`substitutDeLaStation`), et la Caractéristique qu'il oppose à l'attaquant (`caracteristiquesDeDefense`).
 *  LDB 13 l.161-167 ; EDOC 047 l.5 ; VDM 67 l.19 */
export function defenseChoisie(defender: Combatant, cat: Catalogue, contre: ContexteDeDefense, combatants: readonly Combatant[] = []): DefenseCandidate {
  const armees: ModeDeDefenseArmee[] = sansEsquive(defender) ? ['parade'] : esquiveSeule(defender, cat) ? ['esquive'] : ['parade', 'esquive'];
  const station = substitutDeLaStation(defender, combatants, cat);
  const opposees = contre.attaquant ? caracteristiquesDeDefense(defender, contre.attaquant, cat).map(({ characteristic }) => substitutionJetee(defender, { characteristic }, cat)) : [];
  const substituees = [...(station ? [station] : []), ...opposees].map((sub) => ({ mode: 'substituee' as const, sub }));
  return garanti(meilleureDefense<DefenseCandidate>(defender, [...armees.map((mode) => ({ mode })), ...substituees], contre, cat), defender.id, 'défense');
}

/** Le mode de `defenseChoisie`, Parade ou Esquive sans `combatants`. */
export function bestDefenseMode(defender: Combatant, cat: Catalogue, contre: ContexteDeDefense): ModeDeDefenseArmee;
export function bestDefenseMode(defender: Combatant, cat: Catalogue, contre: ContexteDeDefense, combatants: readonly Combatant[]): DefenseMode;
export function bestDefenseMode(defender: Combatant, cat: Catalogue, contre: ContexteDeDefense, combatants?: readonly Combatant[]): DefenseMode {
  return defenseChoisie(defender, cat, combatants ? contre : { ...contre, attaquant: undefined }, combatants).mode;
}

/** Ce contre quoi `defenseur` se défend du coup de mêlée ou de la manœuvre de `attaquant` : son arme de parade, l'arme
 *  `arme` qui le frappe, et ses lignes de contexte (`defenseEnv`). */
export function contexteEnMelee(s: JeuAvecCatalogue, defenseur: Combatant, attaquant: Combatant, arme: Weapon | undefined): ContexteDeDefense & { defenseEnv: LignesDeDefense } {
  const parryWeapon = defaultParryWeapon(defenseur, catalogueDu(s));
  return { parryWeapon, vsWeapon: arme, defenseEnv: defenseEnv(s, defenseur, attaquant, parryWeapon), attaquant };
}

/** La défense de `cible` contre le tir de `arme` par `attaquant`, à `distance` cases (`bestRangedDefense`), `undefined`
 *  sans opposition, et ses lignes de contexte à l'arme qui parera. LDB 13 l.135 ; LDB 14 l.40-44, l.79, l.182 ; CRB 024 l.31 */
export function defenseAuTir(
  s: JeuAvecCatalogue, attaquant: Combatant, cible: Combatant, arme: Weapon, distance: number,
): { meilleure: ReturnType<typeof bestRangedDefense>; lignes: LignesDeDefense } {
  const cat = catalogueDu(s);
  const lignes = defenseEnv(s, cible, attaquant, armeContreLeTir(cible, cat));
  const meilleure = bestRangedDefense(
    objetDuNarratif(s.campaignNarratif, cat), attaquant, cible, arme, distance, true, sceneMetresPerTile(s.scene), bouclierQuiCouvreEnJeu(s, cible, attaquant, arme, cat), cat, lignes);
  return { meilleure, lignes };
}

/** La clé (`refKey`) de la Compétence de la meilleure défense de `c`, hors de toute attaque : la posture prise sans la désigner. */
export function cleDeLaMeilleureDefense(c: Combatant, cat: Catalogue): string | undefined {
  const { skill } = defenseTestOf(c, bestDefenseMode(c, cat, {}), undefined, undefined, cat);
  return skill && refKey(skill.id, skill.spec);
}

/** Les Compétences dont `c` peut se défendre sur le champ, chacune une fois : la Parade de l'arme principale puis de chaque
 *  arme de mêlée tenue, l'Esquive, celle que lui ouvre un adversaire ou sa station, et la Langue du Contresort ; aucune quand
 *  la règle `combat-sur-la-defensive` est éteinte.
 *  LDB 13 l.108-110, l.161-167 ; LDB 09 l.207, l.287 ; EDOC 047 l.5 ; CRB 034 l.43-45 ; LDB 46 l.159-165 */
export function competencesDeDefense(battle: Pick<BattleState, 'combatants'>, c: Combatant, cat: Catalogue): RefDesignee[] {
  if (!regleActive('combat-sur-la-defensive', cat)) return [];
  const parantes = esquiveSeule(c, cat) && !sansEsquive(c) ? [] : [undefined, ...c.weapons.filter((w) => w.type === 'melee')];
  const adversaires = battle.combatants.filter((x) => campOf(x) !== campOf(c) && !isOutOfAction(x, cat));
  const station = substitutDeLaStation(c, battle.combatants, cat)?.competence;
  const incantation = incantationArcane().skill;
  const refs: RefDesignee[] = [
    ...parantes.flatMap((w) => defenseTestOf(c, 'parade', w, undefined, cat).skill ?? []),
    ...(sansEsquive(c) ? [] : [ESQUIVE]),
    ...adversaires.flatMap((x) => combatSubstitute(c, x, 'defense', cat)).map(({ skillId }) => ({ id: skillId })),
    ...(station?.id ? [station] : []),
    ...(knowsCastingSkill(c, incantation, cat) ? [incantation] : []),
  ];
  return [...new Map(refs.map((r) => [refKey(r.id, r.spec), { id: r.id, ...(r.spec ? { spec: r.spec } : {}) }])).values()];
}

/** La Compétence de défense de `c` dont la clé (`refKey`) est `cle`, `undefined` quand il ne s'en défend pas. */
export const competenceDeDefenseDe = (battle: Pick<BattleState, 'combatants'>, c: Combatant, cle: string | undefined, cat: Catalogue): RefDesignee | undefined =>
  competencesDeDefense(battle, c, cat).find((ref) => refKey(ref.id, ref.spec) === cle);

/** Les clés des Compétences de défense de l'actif du combat de `s`. */
export function clesDeDefenseDeLActif(s: JeuAvecCatalogue): string[] {
  const actif = s.battle && activeCombatant(s.battle);
  return s.battle && actif ? competencesDeDefense(s.battle, actif, catalogueDu(s)).map((ref) => refKey(ref.id, ref.spec)) : [];
}

/** L'offre de la posture sur la Compétence `candidate` : sa clé, qu'elle porte en argument, et son nom. */
export function offreDeDefense(candidate: unknown, cat: Catalogue) {
  const ref = candidate as RefDesignee;
  const cle = refKey(ref.id, ref.spec);
  return { porteurId: cle, args: { competenceDeDefense: cle }, label: refLabel('skills', ref, undefined, cat) };
}
