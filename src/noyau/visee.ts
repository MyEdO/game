/**
 * LA VISÉE — qui la perd (`gacherLaVisee`, `estUneDefense`) et qui elle vise (`ciblesDeLaVisee`), selon la fiche `viser`
 * (`regles.json`) de l'édition de la partie. Le bonus qu'elle donne est au moteur (`viseLaCible`).
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ESQUIVE } from '../engine/combat';
import { isOutOfAction } from '../engine/conditions';
import { campOf } from '../engine/relations';
import type { JetDeTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etat';
import type { VoileDeVue } from './monde/lineOfSight';
import { sourcesEnVue } from './monde/porteurs';
import type { Scene } from './monde/scene';

/** Ce que fait un combattant qui vise : une Action, un Mouvement de son tour, que l'annulation défait, ou tout autre geste
 *  (gratuit, défense jetée). */
type GesteDuTireur = 'action' | 'mouvement' | 'autre';

/** `c` fait un geste : sa visée est perdue par une Action, comme la tâche de plusieurs Rounds qu'il menait (`tache`), et sous `perdueATout` par tout autre geste. L'annulation du
 *  Mouvement ne la rend que perdue par lui (`MoveSnapshot.visee`). Mute `c` et l'instantané de `battle`.
 *  LDB 14 l.61 ; CRB 036 l.175 ; MDG 13 l.676 */
export function gacherLaVisee(battle: Pick<BattleState, 'moveSnapshot'> | null | undefined, c: Combatant | null | undefined, geste: GesteDuTireur, cat: Catalogue): void {
  if (geste === 'action') delete c?.tache;
  if (!c || (geste !== 'action' && !entreeDe('regles', 'viser', cat)?.perdueATout)) return;
  if (geste !== 'mouvement') delete battle?.moveSnapshot?.visee[c.id];
  if (c.aiming) c.aiming = false;
}

/** Le jet `jet` défend-il son porteur : il s'oppose à ce qui le vise (`JetDeTest.enDefense`), ou c'est une Esquive.
 *  CRB 036 l.175 */
export const estUneDefense = (jet: JetDeTest): boolean =>
  !!jet.enDefense || ('skill' in jet.teste && jet.teste.skill?.id === ESQUIVE.id);

/** Les adversaires en vue que `tireur` peut prendre en joue, hors celui qu'il vise déjà ; `null` quand la visée ne retient
 *  pas sa cible (`cibleRetenue`). CRB 036 l.175 */
export function ciblesDeLaVisee(battle: BattleState, scene: Scene | null, voile: VoileDeVue, tireur: Combatant, cat: Catalogue): Combatant[] | null {
  if (!entreeDe('regles', 'viser', cat)?.cibleRetenue) return null;
  if (!scene) return [];
  const visee = typeof tireur.aiming === 'object' ? tireur.aiming.cible : undefined;
  return [...sourcesEnVue(battle, scene, voile, tireur, (c) => campOf(c) !== campOf(tireur) && c.id !== visee && !isOutOfAction(c, cat), cat)];
}
