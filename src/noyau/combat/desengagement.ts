/**
 * Les OPTIONS du Désengagement (LDB 15 l.43-49 ; CRB 035 l.45-51), une par prédicat PUR. Chacune est la source unique que
 * lisent le gate `desengagement` (`noyau/actionRegistry.ts`), l'économie du tour (`noyau/turnEconomy.ts`)
 * et les étapes (`noyau/rompreLeContact.ts`). Purs, ils ne lisent que l'acteur, son combat, le catalogue et sa scène,
 * jamais le store ; ils importent du noyau `combat/advantagePool`, `combat/surnombre`, `mount` et `refusDuTour`.
 */
import { elanDe, regleDElanJoue } from '../../engine/elan';
import { campOf } from '../../engine/relations';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { possesses, testValue } from '../../engine/skills';
import type { BattleState } from '../etatDeBataille';
import { type Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { departSansDesengagement, isEngagedWith } from '../../engine/engagement';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { esquiveInterdite } from '../../engine/jambes';
import { groupAdvantage } from '../../engine/advantagePool';
import { canDisengageWithLessAdvantage, couvreLeDesengagement, retreatAdvantageCost } from '../../engine/combatFeatures/dispatch';
import { spendableAdvantage } from './advantagePool';
import { raisonDuMouvementRefuse, refusDuMouvement } from '../mount';
import { combatValue, defenseValue } from '../../engine/modeDeCombat';
import { refusActionDepensee, refusDeFuirSousEffet, refusDeLaMontureEmportee, refusDuBinome, refusHorsDEtatDAgir, refusPriereImposee } from '../refusDuTour';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { adversairesEngages, estEncerclee } from './surnombre';

/** Le porteur et son combat. */
export interface CtxDeDesengagement {
  active: Combatant;
  battle: BattleState;
}

/** `CtxDeDesengagement` et la scène, que mesurent le binôme de la Fuite (`refusDuBinome`) et l'Encerclé (`estEncerclee`). */
export interface CtxDeFuite extends CtxDeDesengagement {
  scene: Scene | null;
}

/** L'adversaire de référence du Désengagement et de la Fuite, volontaire ou imposée : l'Engagé du couple
 *  (`adversairesEngages`) à la meilleure Compétence de Corps à corps (`combatValue`) ; aucun sans Engagé.
 *  LDB 15 l.49, l.61 ; CRB 035 l.49, l.57 */
export function adversaireDeReference(ctx: CtxDeDesengagement, cat: Catalogue): Combatant | undefined {
  const foes = adversairesEngages(ctx, cat);
  return foes.length ? foes.reduce((a, b) => (combatValue(b, 'melee', undefined, cat) > combatValue(a, 'melee', undefined, cat) ? b : a)) : undefined;
}

/** `foe` est-il Engagé avec un allié de l'acteur qui couvre sa retraite (`couvreLeDesengagement`). CRB 021 l.228 */
function retraiteCouverte({ active, battle }: CtxDeDesengagement, foe: Combatant, cat: Catalogue): boolean {
  return battle.combatants.some((c) => c.id !== active.id && campOf(c) === campOf(active) && !isOutOfAction(c, cat) && isEngagedWith(c, foe, cat) && couvreLeDesengagement(c, cat));
}

/** La voie du départ libre de l'acteur : il quitte chacun de ses Engagés sans se Désengager (`departSansDesengagement`), ou
 *  un allié couvre sa retraite de ceux qui restent (`retraiteCouverte`), fermée à l'acteur Encerclé (`estEncerclee`) ;
 *  `null` sans départ libre. LDB 85 l.373-374 ; Nuée : LDB 85 l.253 ; CRB 021 l.228 ; CRB 035 l.49 ; CRB 115 l.238, l.308 */
export function voieDeDepartLibre(ctx: CtxDeFuite, cat: Catalogue): 'sans-desengagement' | 'retraite-couverte' | null {
  const foes = adversairesEngages(ctx, cat);
  if (!foes.length) return null;
  if (departSansDesengagement(ctx.active, foes, cat)) return 'sans-desengagement';
  if (estEncerclee(ctx.scene, ctx.battle.combatants, ctx.active, cat)) return null;
  return foes.every((f) => departSansDesengagement(ctx.active, [f], cat) || retraiteCouverte(ctx, f, cat)) ? 'retraite-couverte' : null;
}

/** Les adversaires Engagés de l'acteur dont un allié couvre la retraite (`retraiteCouverte`) : il les quitte librement,
 *  et ne se Désengage que des autres ; aucun pour l'acteur Encerclé (`estEncerclee`). CRB 021 l.228 ; CRB 035 l.47, l.49 */
export function adversairesCouverts(ctx: CtxDeFuite, cat: Catalogue): Combatant[] {
  if (estEncerclee(ctx.scene, ctx.battle.combatants, ctx.active, cat)) return [];
  return adversairesEngages(ctx, cat).filter((f) => retraiteCouverte(ctx, f, cat));
}

/** L'acteur a-t-il un départ libre (`voieDeDepartLibre`). */
export function departLibre(ctx: CtxDeFuite, cat: Catalogue): boolean {
  return voieDeDepartLibre(ctx, cat) !== null;
}

/** Voie de l'option « Utiliser l'Avantage » : LDB 15 l.47 ; Impitoyable LDB 10 l.589 ; Retraite stratégique
 *  AA 84 l.36, AA 86 l.71 (`retreatAdvantageCost`) ; le Momentum CRB 035 l.47 ; fermée à l'acteur Encerclé
 *  (`estEncerclee`), CRB 035 l.49. `null` = option fermée. */
export type VoieDAvantage = 'retraite-strategique' | 'impitoyable' | 'avantage-superieur' | 'momentum';
export function voieDAvantage(ctx: CtxDeFuite, cat: Catalogue): VoieDAvantage | null {
  const foes = adversairesEngages(ctx, cat);
  if (!foes.length || estEncerclee(ctx.scene, ctx.battle.combatants, ctx.active, cat)) return null;
  const { active, battle } = ctx;
  if (groupAdvantage(cat)) return spendableAdvantage(battle, active, cat) >= retreatAdvantageCost(active, cat) ? 'retraite-strategique' : null;
  if (canDisengageWithLessAdvantage(active, cat)) return elanDe(active) > 0 ? 'impitoyable' : null;
  if (regleDElanJoue('desengagementParMomentum', cat) && elanDe(active) > 0) return 'momentum';
  return regleDElanJoue('desengagementParAvantageSuperieur', cat) && elanDe(active) > Math.max(...foes.map((f) => elanDe(f))) ? 'avantage-superieur' : null;
}

/** L'option « Utiliser l'Avantage » est-elle ouverte (`voieDAvantage`) ? N'exige pas l'Action. */
export function peutSacrifierLAvantage(ctx: CtxDeFuite, cat: Catalogue): boolean {
  return voieDAvantage(ctx, cat) !== null;
}

/** Représentation (Acrobaties), que le Test du Désengagement prend au lieu de l'Esquive. CRB 035 l.49 */
export const ACROBATIES: RefDesignee = { id: 'representation', spec: 'acrobaties' };

/** Le Test de Représentation (Acrobaties) est-il offert à `mover` au lieu de l'Esquive (`possesses`, sous
 *  `desengagementParAcrobaties`). CRB 035 l.49 ; CRB 020 l.187 */
export const acrobatiesOffertes = (mover: Combatant, cat: Catalogue): boolean =>
  regleDElanJoue('desengagementParAcrobaties', cat) && possesses(mover, ACROBATIES, cat);

/** L'IA prend Représentation (Acrobaties) quand elle lui est offerte et vaut mieux que son Esquive. CRB 035 l.49 */
const acrobatiesMeilleures = (mover: Combatant, cat: Catalogue): boolean =>
  acrobatiesOffertes(mover, cat) && testValue(mover, { skill: ACROBATIES }, undefined, cat) > defenseValue(mover, 'esquive', undefined, undefined, cat);

/** Option « Utiliser l'Esquive » (ou Représentation (Acrobaties)) : LDB 15 l.49 ; LDB 16 l.125 ; LDB 40 l.71 ; l'Encerclé
 *  (`estEncerclee`), CRB 035 l.49 ; l'Esquive fermée (`esquiveInterdite`) sans Représentation (Acrobaties) offerte, LSS 38 l.17. `null` = ouverte, sinon la raison. */
export function refusDEsquiveDeDesengagement({ active, battle, scene }: CtxDeFuite, cat: Catalogue): RaisonDuRefus | null {
  return (estEncerclee(scene, battle.combatants, active, cat) ? { motif: 'encercle' } : null)
    ?? (esquiveInterdite(active) && !acrobatiesOffertes(active, cat) ? { motif: 'esquiveInterdite' } : null)
    ?? refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, cat) ?? refusPriereImposee(active);
}

/** Ce qui ferme la Fuite à l'Engagé `ctx.active`. LDB 15 l.61 ; LDB 16 l.125 ; ZI 44 l.53 ; VDM 57 l.117 */
export function refusDeFuir({ active, battle, scene }: CtxDeFuite, cat: Catalogue): RaisonDuRefus | null {
  const mouvement = refusDuMouvement(battle, active, echelleDe(scene), cat);
  return refusDeFuirSousEffet(battle, active, cat) ?? (mouvement && raisonDuMouvementRefuse(active, mouvement)) ?? refusDuBinome(scene, battle, active, cat) ?? refusDeLaMontureEmportee(battle, active, cat);
}

/** `ctx.active` est-il Engagé, et la Fuite lui est-elle ouverte (`refusDeFuir`) ? */
export const peutFuir = (ctx: CtxDeFuite, cat: Catalogue): boolean => adversairesEngages(ctx, cat).length > 0 && !refusDeFuir(ctx, cat);

/** La voie que prend d'office celui qui quitte le contact : l'Avantage s'il est ouvert, sinon l'Esquive, ou Représentation
 *  (Acrobaties) quand elle vaut mieux ou que l'Esquive est fermée, sinon la Fuite ; `null` sans voie. LDB 15 l.43-61 ; CRB 035 l.47-49 */
export type VoieDuDesengagement = 'sacrifier' | 'esquive' | 'acrobaties' | 'fuir';
export function voieDuDesengagement(ctx: CtxDeFuite, cat: Catalogue): VoieDuDesengagement | null {
  if (peutSacrifierLAvantage(ctx, cat)) return 'sacrifier';
  if (!refusDEsquiveDeDesengagement(ctx, cat)) return esquiveInterdite(ctx.active) || acrobatiesMeilleures(ctx.active, cat) ? 'acrobaties' : 'esquive';
  return peutFuir(ctx, cat) ? 'fuir' : null;
}

/** Une option qui ne coûte pas l'Action reste-t-elle ouverte (Avantage, départ libre ou Fuite) ? */
export function desengagementSansAction(ctx: CtxDeFuite, cat: Catalogue): boolean {
  return peutSacrifierLAvantage(ctx, cat) || departLibre(ctx, cat) || peutFuir(ctx, cat);
}
