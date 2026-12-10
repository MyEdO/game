/**
 * Les OPTIONS du Désengagement (LDB 15 l.43-49 ; CRB 035 l.45-51), une par prédicat PUR. Chacune est la source unique que
 * lisent le gate `desengagement` (`noyau/actionRegistry.ts`), l'économie du tour (`noyau/turnEconomy.ts`)
 * et le flux (`startDisengage`, `noyau/combatFlow.ts`). Purs, ils ne lisent que l'acteur, son combat, le catalogue et, pour la Fuite, sa scène,
 * jamais le store ; ils importent du noyau `combat/advantagePool`, `monde/combatants`, `mount` et `refusDuTour`.
 */
import { elanDe, regleDElanJoue } from '../../engine/elan';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique';
import { possesses, testValue } from '../../engine/skills';
import type { BattleState } from '../etat';
import { type Scene } from '../monde/scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { departSansDesengagement, engagesDe, isEngagedWith } from '../../engine/engagement';
import { isOutOfAction } from '../../engine/conditions';
import { groupAdvantage } from '../../engine/advantagePool';
import { canDisengageWithLessAdvantage, couvreLeDesengagement, retreatAdvantageCost } from '../../engine/combatFeatures/dispatch';
import { spendableAdvantage } from './advantagePool';
import { canMove } from '../mount';
import { defenseTestOf, defenseValue } from '../../engine/combat';
import { refusActionDepensee, refusDuBinome, refusHorsDEtatDAgir, refusPriereImposee } from '../refusDuTour';

/** Le porteur et son combat. */
export interface CtxDeDesengagement {
  active: Combatant;
  battle: BattleState;
}

/** `CtxDeDesengagement` et la scène, que mesure le binôme de la Fuite (`refusDuBinome`). */
export interface CtxDeFuite extends CtxDeDesengagement {
  scene: Scene | null;
}

/** Les adversaires Engagés de l'acteur encore en jeu. */
export function adversairesEngages({ active, battle }: CtxDeDesengagement): Combatant[] {
  return engagesDe(active, battle.combatants);
}

/** `foe` est-il Engagé avec un allié de l'acteur qui couvre sa retraite (`couvreLeDesengagement`). CRB 021 l.228 */
function retraiteCouverte({ active, battle }: CtxDeDesengagement, foe: Combatant, cat: Catalogue): boolean {
  return battle.combatants.some((c) => c.id !== active.id && c.kind === active.kind && !isOutOfAction(c, cat) && isEngagedWith(c, foe, cat) && couvreLeDesengagement(c, cat));
}

/** La voie du départ libre de l'acteur : il quitte chacun de ses Engagés sans se Désengager (`departSansDesengagement`), ou
 *  un allié couvre sa retraite de ceux qui restent (`retraiteCouverte`) ; `null` sans départ libre. LDB 85 l.373-374 ;
 *  Nuée : LDB 85 l.253 ; CRB 021 l.228 */
export function voieDeDepartLibre(ctx: CtxDeDesengagement, cat: Catalogue): 'sans-desengagement' | 'retraite-couverte' | null {
  const foes = adversairesEngages(ctx);
  if (!foes.length) return null;
  if (departSansDesengagement(ctx.active, foes, cat)) return 'sans-desengagement';
  return foes.every((f) => departSansDesengagement(ctx.active, [f], cat) || retraiteCouverte(ctx, f, cat)) ? 'retraite-couverte' : null;
}

/** Les adversaires Engagés de l'acteur dont un allié couvre la retraite (`retraiteCouverte`) : il les quitte librement,
 *  et ne se Désengage que des autres. CRB 021 l.228 ; CRB 035 l.47 */
export function adversairesCouverts(ctx: CtxDeDesengagement, cat: Catalogue): Combatant[] {
  return adversairesEngages(ctx).filter((f) => retraiteCouverte(ctx, f, cat));
}

/** L'acteur a-t-il un départ libre (`voieDeDepartLibre`). */
export function departLibre(ctx: CtxDeDesengagement, cat: Catalogue): boolean {
  return voieDeDepartLibre(ctx, cat) !== null;
}

/** Voie de l'option « Utiliser l'Avantage » : LDB 15 l.47 ; Impitoyable LDB 10 l.591 ; Retraite stratégique
 *  AA 11 l.37, AA 13 l.74 (`retreatAdvantageCost`) ; le Momentum CRB 035 l.47. `null` = option fermée. */
export type VoieDAvantage = 'retraite-strategique' | 'impitoyable' | 'avantage-superieur' | 'momentum';
export function voieDAvantage(ctx: CtxDeDesengagement, cat: Catalogue): VoieDAvantage | null {
  const foes = adversairesEngages(ctx);
  if (!foes.length) return null;
  const { active, battle } = ctx;
  if (groupAdvantage()) return spendableAdvantage(battle, active) >= retreatAdvantageCost(active) ? 'retraite-strategique' : null;
  if (canDisengageWithLessAdvantage(active)) return elanDe(active) > 0 ? 'impitoyable' : null;
  if (regleDElanJoue('desengagementParMomentum', cat) && elanDe(active) > 0) return 'momentum';
  return regleDElanJoue('desengagementParAvantageSuperieur', cat) && elanDe(active) > Math.max(...foes.map((f) => elanDe(f))) ? 'avantage-superieur' : null;
}

/** L'option « Utiliser l'Avantage » est-elle ouverte (`voieDAvantage`) ? N'exige pas l'Action. */
export function peutSacrifierLAvantage(ctx: CtxDeDesengagement, cat: Catalogue): boolean {
  return voieDAvantage(ctx, cat) !== null;
}

/** Représentation (Acrobaties), que le Test du Désengagement prend au lieu de l'Esquive. CRB 035 l.49 */
export const ACROBATIES: RefDesignee = { id: 'representation', spec: 'acrobaties' };

/** Le Test de Représentation (Acrobaties) est-il offert à `mover` au lieu de l'Esquive (`possesses`, sous
 *  `desengagementParAcrobaties`). CRB 035 l.49 ; CRB 020 l.185 */
export const acrobatiesOffertes = (mover: Combatant, cat: Catalogue): boolean =>
  regleDElanJoue('desengagementParAcrobaties', cat) && possesses(mover, ACROBATIES, cat);

/** Ce que teste le Désengagement de `mover` : l'Esquive, ou Représentation (Acrobaties). LDB 15 l.49 ; CRB 035 l.49 */
export const testeDuDesengagement = (mover: Combatant, parAcrobaties: boolean, cat: Catalogue): SujetDuJet =>
  (parAcrobaties ? { skill: ACROBATIES } : defenseTestOf(mover, 'esquive', undefined, undefined, cat));

/** L'IA prend Représentation (Acrobaties) quand elle lui est offerte et vaut mieux que son Esquive. CRB 035 l.49 */
export const acrobatiesMeilleures = (mover: Combatant, cat: Catalogue): boolean =>
  acrobatiesOffertes(mover, cat) && testValue(mover, { skill: ACROBATIES }, undefined, cat) > defenseValue(mover, 'esquive', undefined, undefined, cat);

/** Option « Utiliser l'Esquive » : LDB 15 l.49 ; LDB 16 l.125 ; LDB 40 l.74. `null` = ouverte, sinon la raison. */
export function refusDEsquiveDeDesengagement({ active, battle }: CtxDeDesengagement): string | null {
  return refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active) ?? refusPriereImposee(active);
}

/** LDB 15 l.61 ; LDB 16 l.125 ; ZI 13 l.193 ; VDM 09 l.354 */
export function peutFuir(ctx: CtxDeFuite): boolean {
  const { active, battle, scene } = ctx;
  return !active.activeEffects?.some((effect) => effect.fleeForbidden)
    && adversairesEngages(ctx).length > 0
    && canMove(battle, active, sceneMetresPerTile(scene))
    && !refusDuBinome(scene, battle, active);
}

/** Une option qui ne coûte pas l'Action reste-t-elle ouverte (Avantage, départ libre ou Fuite) ? */
export function desengagementSansAction(ctx: CtxDeFuite, cat: Catalogue): boolean {
  return peutSacrifierLAvantage(ctx, cat) || departLibre(ctx, cat) || peutFuir(ctx);
}
