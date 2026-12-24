import { chanceDisponible } from './reserveCommune';
import type { Combatant } from '../engine/types';
import type { BattleState, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { isOutOfAction } from '../engine/conditions';
import { campOf } from '../engine/relations';
import { canStrikeFirst } from '../engine/qualities/dispatch';
import { chanceInterdite } from '../engine/skills';
import { ACTION_GATES, actionGate, type ActionCtx } from './actionRegistry';
import type { GateDAction } from '../data/schemas/defs/actions';
import { desengagementSansAction } from './combat/desengagement';
import { controlsCombatant } from './netOwnership';
import { inBattleId } from './monde/combatants';
import { catalogueDu } from '../engine/catalogueDu';
import { depenseOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/**
 * Le héros actif a-t-il ENCORE une option UTILE ce tour ? (R6 du diagnostic lisibilité-combat). Sert au
 * garde-fou « tour gâché » et au surlignage « Fin du tour ».
 *
 * Les prédicats viennent du REGISTRE (`ACTION_GATES`, `src/noyau/actionRegistry.ts`) : ce module et
 * les surfaces (console, barre) lisent LA MÊME table — il n'y a plus de 2ᵉ dérivation manuscrite ici
 * (la divergence entre les deux dérivations a déjà coûté un bug, Détermination, commit `0e14119b`).
 * Pur : les gates consommés ne lisent que l'acteur et son combat.
 */
export function hasMeaningfulOption(ctx: ActionCtx): boolean {
  if (campOf(ctx.active) !== 'groupe') return false;
  // Action disponible · Mouvement restant · désengagement sans Action (LDB 15 l.47, LDB 85 l.253, l.373-374) · Piétinement gratuit
  // (LDB 85) · attaque d'Arme gratuite de Frénésie (LDB 21 l.33) · dépense de Détermination sans État offerte et payable
  // (LDB 17 l.59-60).
  const gates: GateDAction[] = [
    'action-libre',
    'mouvement-restant',
    'pietinement-gratuit',
    'attaque-libre-frenesie',
  ];
  return gates.some((g) => ACTION_GATES[g](ctx).ok)
    || ['determination-psychologie', 'determination-critique', 'determination-ivresse'].some((id) => actionGate(id, ctx).ok)
    || desengagementSansAction(ctx, catalogueDu(ctx));
}

/**
 * Ce combattant peut-il AGIR EN PREMIER ce Round (réordonnancement d'initiative) sous `cat` ? Lu par la frise
 * d'initiative pendant la pause de début de Round ; le CONTRÔLE (qui réordonne qui) est filtré par `actFirstIds`
 * (`controlsCombatant`). La Chance n'y paie que si sa dépense `promouvoir` est offerte. Tir rapide :
 * `declencherLeTirPreventif`. Pur. LDB 17 l.25 ; LDB 62 l.298-300 ; LDB 11 l.97-103 ; Lustria 83 l.126 ; #1816
 */
export function canActFirst(c: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (isOutOfAction(c)) return false;
  if (battle.order[0] === c.id) return false;
  const chance = !!depenseOfferteDe('chance', 'promouvoir', cat) && !chanceInterdite(c, undefined, cat);
  return (chance && chanceDisponible(c, battle.combatants) > 0) || canStrikeFirst(c.weapons);
}

/** Les héros que le choix `debutDuRound.promouvoir` accepte pendant la pause de début de Round : ceux que le siège qui décide
 *  contrôle (`controlsCombatant`) et qui peuvent agir en premier (`canActFirst`). Vide hors pause. LDB 17 l.25. */
export function actFirstIds(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const battle = s.battle;
  if (!battle || battle.over || !s.pendingRoundStart) return [];
  return battle.order.filter((id) => {
    const c = inBattleId(battle, id);
    return !!c && controlsCombatant(s, c) && canActFirst(c, battle, catalogueDu(s));
  });
}

/** Le RÉORDONNANCEMENT d'initiative est-il gratuit pour `c` ? LDB 62 l.298-300 ; LDB 17 l.25 */
export function freeActFirst(c: Combatant): boolean {
  return canStrikeFirst(c.weapons);
}
