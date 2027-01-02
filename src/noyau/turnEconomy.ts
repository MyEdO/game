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
import { porteurEnVue } from './visionDuGroupe';
import { catalogueDu } from '../engine/catalogueDu';
import { depenseOfferteDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/**
 * Ce combattant peut-il AGIR EN PREMIER ce Round (réordonnancement d'initiative) sous `cat` ? Lu par la frise
 * d'initiative pendant la pause de début de Round ; le CONTRÔLE (qui réordonne qui) est filtré par `actFirstIds`
 * (`controlsCombatant`). La Chance n'y paie que si sa dépense `promouvoir` est offerte. Tir rapide :
 * `declencherLeTirPreventif`. Pur. LDB 17 l.25 ; LDB 62 l.296-298 ; LDB 11 l.97-103 ; Lustria 83 l.126 ; #1816
 */
export function canActFirst(c: Combatant, battle: BattleState, cat: Catalogue = catalogueDuProcessus(), pause: Jeu['pendingRoundStart'] = null): boolean {
  if (isOutOfAction(c, cat)) return false;
  if (battle.order[0] === c.id) return false;
  const chance = !!depenseOfferteDe('chance', 'promouvoir', cat) && !chanceInterdite(c, undefined, cat);
  return (chance && chanceDisponible(c, battle.combatants) > 0) || freeActFirst(c, pause, cat);
}

/** Les héros que le choix `debutDuRound.promouvoir` accepte pendant la pause de début de Round : ceux que le siège qui décide
 *  contrôle (`controlsCombatant`) et qui peuvent agir en premier (`canActFirst`). Vide hors pause. LDB 17 l.25. */
export function actFirstIds(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const battle = s.battle;
  if (!battle || battle.over || !s.pendingRoundStart || s.preemptAiming) return [];
  return battle.order.filter((id) => {
    const c = inBattleId(battle, id);
    return !!c && controlsCombatant(s, c) && canActFirst(c, battle, catalogueDu(s), s.pendingRoundStart);
  });
}

/** Le dernier héros placé à la pause de début de Round, que le siège contrôle encore. LDB 17 l.25 */
function dernierPlace(s: Jeu & Partial<CatalogueDeLaPartie>): Combatant | undefined {
  const id = s.preemptAiming ? undefined : s.pendingRoundStart?.places?.slice(-1)[0];
  const c = id === undefined ? undefined : inBattleId(s.battle, id);
  return c && controlsCombatant(s, c) && !isOutOfAction(c, catalogueDu(s)) ? c : undefined;
}

/** Celui après qui joue le dernier héros placé, `null` en tête ou sans lui. LDB 17 l.25 */
export function precedentDuPlace(s: Jeu & Partial<CatalogueDeLaPartie>): string | null {
  const place = dernierPlace(s), order = s.battle?.order ?? [];
  return place ? order[order.indexOf(place.id) - 1] ?? null : null;
}

/** Les combattants en vue du groupe (`porteurEnVue`) après qui le dernier héros placé peut choisir d'agir, dans l'ordre du Round. LDB 17 l.25 ; LDB 62 l.298 */
export function actAfterIds(s: Jeu & Partial<CatalogueDeLaPartie>): string[] {
  const battle = s.battle, place = dernierPlace(s);
  if (!battle || battle.over || !place) return [];
  return battle.order.filter((id) => { const c = inBattleId(battle, id); return id !== place.id && !!c && porteurEnVue(s, id) && !isOutOfAction(c, catalogueDu(s)); });
}

/** Le RÉORDONNANCEMENT d'initiative est-il gratuit pour `c`, son arme Rapide, ou son point de Chance déjà dépensé ce Round ? LDB 62 l.296-298 ; LDB 17 l.25 */
export function freeActFirst(c: Combatant, pause: Jeu['pendingRoundStart'], cat: Catalogue = catalogueDuProcessus()): boolean {
  return canStrikeFirst(c.weapons, cat) || !!pause?.places?.includes(c.id);
}
