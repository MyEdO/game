/**
 * La réaction de Porte-Bouclier : une fois par Round, bouclier en main, le porteur perd son Avantage ou son Momentum
 * (`shieldReactionCost`) pour repousser un adversaire, ou, au cœur 5e, pour prêter les PA de son bouclier à un allié
 * adjacent qui n'en tient pas. AA 86 l.79 ; CRB 021 l.592
 */
import type { Combatant, EffectSource, Weapon } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Scene } from '../monde/scene';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { ReactionDeBouclier } from '../pendings/test';
import { bouclierPorte } from '../../engine/items/lots';
import { regleDElanJoue, type RegleDElan } from '../../engine/elan';
import { shieldReactionCost } from '../../engine/combatFeatures/dispatch';
import { echelleDe } from '../../geometry/grid';
import { enUnites } from '../../engine/grid';
import { alliesAuContactParmi } from './surnombre';
import { avantageDuCoup, campSpend, direAuJournal, etatDAvantage } from './advantagePool';

/** La poussée de la réaction, en mètres. AA 86 l.79 ; CRB 021 l.592 */
const METRES_DE_LA_POUSSEE = 2;

/** La poussée de la réaction à l'échelle de `scene`, une case au moins sur une grille. AA 86 l.79 ; CRB 021 l.592 */
export const casesDeLaPoussee = (scene: Scene | null): number => enUnites(METRES_DE_LA_POUSSEE, echelleDe(scene), (n) => Math.max(1, Math.round(n)));


/** Le bouclier de la réaction en défense de `defenseur`, `parade` l'arme de sa Parade quand il pare : sous
 *  `porteBouclierApresOpposeGagne`, celui qu'il porte (`bouclierPorte`), quel que soit son Test opposé ; sinon l'arme de
 *  sa Parade. AA 86 l.79 ; CRB 021 l.592 ; CRB 036 l.9 */
export const bouclierDeLaDefense = (defenseur: Combatant, parade: Weapon | undefined, cat: Catalogue): Weapon | undefined =>
  (regleDElanJoue('porteBouclierApresOpposeGagne', cat) ? bouclierPorte(defenseur, cat) : parade);

/** `c` porte la réaction sous la règle `regle`, au bouclier `bouclier` : celui qu'il porte pour la poussée
 *  (`bouclierPorte`), celui qui lui sert de bouclier pour le prêt de ses PA (`bouclierUtilisable`). CRB 021 l.592 ;
 *  CRB 087 l.40 */
export const reactionDeBouclierPortee = (c: Combatant, bouclier: Weapon | undefined, regle: RegleDElan, cat: Catalogue): boolean =>
  regleDElanJoue(regle, cat) && shieldReactionCost(c, bouclier, cat) > 0;

/** `c` peut-il encore jouer ce Round la réaction portée au bouclier `bouclier` sous la règle `regle`. CRB 021 l.592 */
export const reactionDeBouclierOuverte = (c: Combatant, bouclier: Weapon | undefined, regle: RegleDElan, cat: Catalogue): boolean =>
  reactionDeBouclierPortee(c, bouclier, regle, cat) && !c.usedShieldReactionRound;

/** Le prix de la réaction de `c` au bouclier `bouclier` sous la règle `regle` quand il peut la payer ce Round de son
 *  Avantage `disponible` : ouverte (`reactionDeBouclierOuverte`) et payable ; `null` sinon. CRB 021 l.592 */
export function prixDeLaReaction(disponible: number, c: Combatant, bouclier: Weapon | undefined, regle: RegleDElan, cat: Catalogue): number | null {
  if (!reactionDeBouclierOuverte(c, bouclier, regle, cat)) return null;
  const cout = shieldReactionCost(c, bouclier, cat);
  return disponible >= cout ? cout : null;
}

/** La poussée au bouclier de `attaquant` est-elle payable après la touche `res` de `arme` sur `cible`, son gain
 *  `differe` ou non : son prix (`prixDeLaReaction`) au bouclier qu'il porte (`bouclierPorte`), sur l'Avantage que la
 *  touche lui laisse (`avantageDuCoup`). CRB 021 l.592 ; CRB 037 l.11 */
export function pousseeAuBouclierPayable(
  battle: BattleState | null, attaquant: Combatant, cible: Combatant, arme: Weapon, res: Parameters<typeof avantageDuCoup>[1], differe: boolean, cat: Catalogue,
): boolean {
  const apres = avantageDuCoup('touche', res, arme, attaquant, cible, etatDAvantage(battle, attaquant, cible, cat), differe, cat).etat;
  return prixDeLaReaction(apres.attaquant, attaquant, bouclierPorte(attaquant, cat), 'porteBouclierApresOpposeGagne', cat) !== null;
}

/** `c` paie sa réaction `cout`, que nomme `entite` : il le perd, au journal, et la réaction de ce Round est employée. AA 86 l.79 ; CRB 021 l.592 */
export function payerLaReaction(get: Get, set: SetFn, c: Combatant, cout: number, entite?: EffectSource): void {
  direAuJournal(get, set, c, campSpend(get, c, cout), entite);
  c.usedShieldReactionRound = true;
}

/** Les alliés adjacents de `c` (`alliesAuContactParmi`) qui ne portent pas de bouclier (`bouclierPorte`). CRB 021 l.592 */
export const alliesSansBouclier = (scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): Combatant[] =>
  alliesAuContactParmi(scene, battle.combatants, c, cat).filter((a) => !bouclierPorte(a, cat));

/** Les réactions qu'offre la défense au bouclier : les Dégâts sous `porteBouclierDegats`, la poussée. AA 86 l.79 ;
 *  CRB 021 l.592 */
export const reactionsDuBouclier = (cat: Catalogue): ReactionDeBouclier[] =>
  (regleDElanJoue('porteBouclierDegats', cat) ? ['degats', 'repousser'] : ['repousser']);

/** La réaction `kind` ne part que sur une défense gagnée : les Dégâts, et la poussée sous `porteBouclierApresOpposeGagne`.
 *  AA 86 l.79 ; CRB 021 l.592 */
export const reactionSurDefenseGagnee = (kind: ReactionDeBouclier, cat: Catalogue): boolean =>
  kind === 'degats' || regleDElanJoue('porteBouclierApresOpposeGagne', cat);
