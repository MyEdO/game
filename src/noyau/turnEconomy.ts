import { chanceDisponible } from './reserveCommune';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { isOutOfAction } from '../engine/poseDesEtats';
import { canStrikeFirst } from '../engine/qualities/dispatch';
import { chanceInterdite } from '../engine/skills';
import { controlsCombatant } from './netOwnership';
import { inBattleId } from './monde/combatants';
import { catalogueDu } from '../engine/catalogueDu';
import { depenseOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/**
 * Ce combattant peut-il AGIR EN PREMIER ce Round (réordonnancement d'initiative) sous `cat` ? Lu par la frise
 * d'initiative pendant la pause de début de Round ; le CONTRÔLE (qui réordonne qui) est filtré par `actFirstIds`
 * (`controlsCombatant`). La Chance n'y paie que si sa dépense `promouvoir` est offerte. Tir rapide :
 * `declencherLeTirPreventif`. Pur. LDB 17 l.25 ; LDB 62 l.296-298 ; LDB 11 l.97-103 ; Lustria 83 l.126 ; #1816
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
  if (!battle || battle.over || !s.pendingRoundStart || s.preemptAiming) return [];
  return battle.order.filter((id) => {
    const c = inBattleId(battle, id);
    return !!c && controlsCombatant(s, c) && canActFirst(c, battle, catalogueDu(s));
  });
}

/** Le RÉORDONNANCEMENT d'initiative est-il gratuit pour `c` ? LDB 62 l.296-298 ; LDB 17 l.25 */
export function freeActFirst(c: Combatant): boolean {
  return canStrikeFirst(c.weapons);
}
