/**
 * La réaction de Porte-Bouclier : une fois par Round, bouclier en main, le porteur perd son Avantage ou son Momentum
 * (`shieldReactionCost`) pour repousser un adversaire, ou, au cœur 5e, pour prêter les PA de son bouclier à un allié
 * adjacent qui n'en tient pas. AA 13 l.84 ; CRB 021 l.592
 */
import type { Combatant, Weapon } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import type { BattleState } from '../etat';
import type { Get } from '../flowTypes';
import type { ReactionDeBouclier } from '../pendings';
import { isShieldItem } from '../../engine/items';
import { isOutOfAction } from '../../engine/conditions';
import { applyActiveEffect } from '../../engine/effetsActifs';
import type { Applique } from '../../engine/faits';
import { regleDElanJoue, type RegleDElan } from '../../engine/elan';
import { featuresOf, shieldReactionCost } from '../../engine/combatFeatures/dispatch';
import { protectriceAP } from '../../engine/qualities/dispatch';
import { sceneMetresPerTile } from '../../geometry/grid';
import { campAuContact } from '../monde/combatGeometry';
import { campSpend, spendableAdvantage } from './advantagePool';

/** La poussée de la réaction, en mètres. AA 13 l.84 ; CRB 021 l.592 */
const METRES_DE_LA_POUSSEE = 2;

/** La poussée de la réaction en cases de `scene`, une au moins. AA 13 l.84 ; CRB 021 l.592 */
export const casesDeLaPoussee = (scene: Scene | null): number => Math.max(1, Math.round(METRES_DE_LA_POUSSEE / sceneMetresPerTile(scene)));

/** Le bouclier que tient `c`. */
export const bouclierTenu = (c: Combatant): Weapon | undefined => c.weapons.find(isShieldItem);

/** Le bouclier de la réaction en défense de `defenseur`, `parade` l'arme de sa Parade quand il pare : sous
 *  `porteBouclierApresOpposeGagne`, celui qu'il tient, quel que soit son Test opposé ; sinon l'arme de sa Parade.
 *  AA 13 l.84 ; CRB 021 l.592 ; CRB 036 l.9 */
export const bouclierDeLaDefense = (defenseur: Combatant, parade: Weapon | undefined, cat: Catalogue): Weapon | undefined =>
  (regleDElanJoue('porteBouclierApresOpposeGagne', cat) ? bouclierTenu(defenseur) : parade);

/** `c` porte la réaction sous la règle `regle`, bouclier en main. CRB 021 l.592 */
export const reactionDeBouclierPortee = (c: Combatant, regle: RegleDElan, cat: Catalogue): boolean =>
  regleDElanJoue(regle, cat) && shieldReactionCost(c, bouclierTenu(c), cat) > 0;

/** `c` peut-il encore jouer ce Round la réaction portée sous la règle `regle`, son prix se jugeant à la réaction.
 *  CRB 021 l.592 */
export const reactionDeBouclierOuverte = (c: Combatant, regle: RegleDElan, cat: Catalogue): boolean =>
  reactionDeBouclierPortee(c, regle, cat) && !c.usedShieldReactionRound;

/** Le prix de la réaction de `c` sous la règle `regle` quand il peut la payer ce Round : ouverte (`reactionDeBouclierOuverte`)
 *  et payable ; `null` sinon. CRB 021 l.592 */
export function prixDeLaReaction(battle: BattleState | null, c: Combatant, regle: RegleDElan, cat: Catalogue): number | null {
  if (!reactionDeBouclierOuverte(c, regle, cat)) return null;
  const cout = shieldReactionCost(c, bouclierTenu(c), cat);
  return spendableAdvantage(battle, c) >= cout ? cout : null;
}

/** `c` paie sa réaction `cout` : il le perd, et la réaction de ce Round est employée. AA 13 l.84 ; CRB 021 l.592 */
export function payerLaReaction(get: Get, c: Combatant, cout: number): void {
  campSpend(get, c, cout);
  c.usedShieldReactionRound = true;
}

/** Les alliés adjacents de `c` qui ne tiennent pas de bouclier. CRB 021 l.592 */
export const alliesSansBouclier = (scene: Scene | null, battle: BattleState, c: Combatant): Combatant[] =>
  campAuContact(scene, battle, c).filter((a) => a.id !== c.id && !isOutOfAction(a) && !bouclierTenu(a));

/** `c` prête à `allie` les PA de son bouclier (`protectriceAP`) jusqu'à la fin du Round, au prix de sa réaction.
 *  CRB 021 l.592 ; #6163 (lecture maison : un effet actif d'un Round) */
export function preterLaProtection(get: Get, c: Combatant, allie: Combatant, cout: number, cat: Catalogue): Applique {
  const bouclier = bouclierTenu(c)!;
  const source = featuresOf(c, cat).find(({ def }) => def.advantageDefenseReaction)!.ctx.source;
  payerLaReaction(get, c, cout);
  const sortie: Applique = [];
  applyActiveEffect(allie, { label: bouclier.label, source, bonus: 0, duration: { scale: 'rounds', left: 1 }, apAll: protectriceAP(bouclier, undefined, cat) }, sortie, cat);
  return sortie;
}

/** Les réactions qu'offre la défense au bouclier : les Dégâts sous `porteBouclierDegats`, la poussée. AA 13 l.84 ;
 *  CRB 021 l.592 */
export const reactionsDuBouclier = (cat: Catalogue): ReactionDeBouclier[] =>
  (regleDElanJoue('porteBouclierDegats', cat) ? ['degats', 'repousser'] : ['repousser']);

/** La réaction `kind` ne part que sur une défense gagnée : les Dégâts, et la poussée sous `porteBouclierApresOpposeGagne`.
 *  AA 13 l.84 ; CRB 021 l.592 */
export const reactionSurDefenseGagnee = (kind: ReactionDeBouclier, cat: Catalogue): boolean =>
  kind === 'degats' || regleDElanJoue('porteBouclierApresOpposeGagne', cat);
