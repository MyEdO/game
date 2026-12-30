/** ADE II 29 l.124, l.142, l.144, l.147, l.149 */
import type { Combatant, ShipPoste, Weapon } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeSiege } from '../data/schemas/catalogue/objets';
import type { BattleState } from './etatDeBataille';
import { mannedPosteWeapon } from '../engine/items/postes';
import { warMachineCrewRequired, warMachineCrewPenalty } from '../engine/warMachineCrew';
import { exposedCrew } from '../engine/shipCritical';
import { distanceDeContact, footprintN, footprintTiles } from './monde/footprint';
import { corpsEnPlace, moveEnv } from './monde/combatGeometry';
import {
  reachable,
  tileKey,
  tileFromKey,
  walkComponentAt,
  walkComponentsFrom,
  porteeFiltree,
} from './monde/path';
import { isWalkable, type Scene } from './monde/scene';
import { planifierTranslationFormation, posteDeLaBataille } from './monde/shipPostes';
import { decalage } from './translationDeLaScene';
import { campOf } from '../engine/relations';

/** ADE II 29 l.124, l.147, l.149 */
export function isPushableEngine(w: Pick<Weapon, 'subType' | 'qualities'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return groupeDeSiege(w.subType, cat) && warMachineCrewRequired(w, cat) > 0;
}

/** ADE II 29 l.124 ; #210 */
export function isMeleeWarMachine(w: Pick<Weapon, 'type' | 'qualities'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return w.type === 'melee' && warMachineCrewRequired(w, cat) > 0;
}

/** La COQUE/l'affût portant la pièce de MÊLÉE que sert `actor` (#210) : l'adjacence/allonge d'une pièce
 *  de mêlée servie (bélier) se mesure depuis L'EMPREINTE DE LA PIÈCE, pas depuis celle du chef qui la
 *  sert — le chef reste le testeur/déclencheur, sa position propre ne donne plus la portée. `undefined`
 *  si `actor` ne sert aucune pièce, ou si la pièce servie est à DISTANCE (baliste/canon : géométrie du
 *  chef inchangée, cf. `firedAttackBlock`/`firedWeapon`). KIND-AGNOSTIQUE (aucun id d'arme en dur). PUR. */
export function meleeWarMachineHullOf(actor: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const poste = actor.mannedPoste;
  // `poste.item.kind` PORTE déjà le type d'arme (melee/ranged) — filtrer ICI évite de dériver l'arme
  // complète (`mannedPosteWeapon`) pour CHAQUE poste à distance (bordée navale, artillerie) sur CHAQUE
  // calcul de distance : cette dérivation n'est due qu'aux pièces de mêlée, jamais aux autres.
  if (!poste || poste.item.kind !== 'melee') return undefined;
  const w = mannedPosteWeapon(actor, poste, cat);
  if (!w || !isMeleeWarMachine(w, cat)) return undefined;
  return posteDeLaBataille(poste.item.uid, combatants)?.porteur;
}

/** ADE II 29 l.124, l.149. */
export function pushEligible(active: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  const poste = active.mannedPoste;
  if (!poste || poste.crewIds?.[0] !== active.id) return false;
  const w = mannedPosteWeapon(active, poste, cat);
  return !!w && isPushableEngine(w, cat);
}

/** ADE II 29 l.124. */
export function pushCrewOk(poste: ShipPoste, weapon: Weapon, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  const required = warMachineCrewRequired(weapon, cat);
  if (required <= 0) return true;
  const crew = (poste.crewIds ?? []).map((id) => combatants.find((c) => c.id === id)).filter((c): c is Combatant => !!c);
  return !warMachineCrewPenalty(exposedCrew(crew).length, required).unusable;
}

/** ADE II 29 l.147, l.149 ; #156 */
export function pushMovement(cat: Catalogue = catalogueDuProcessus()): number {
  return regle('engin-de-siege-vitesse-de-poussee', cat);
}

/** État de la case « Pousser » de la console — SOURCE UNIQUE du gate d'affordance, découplée du reste
 *  des conditions de surface (Action dispo / Sonné / Brisé, qui vivent dans `CombatConsole`).
 *  `show` = `active` est chef d'un engin poussable RÉSOLU (arme + affût présents) ; `undercrew` = visible mais
 *  Équipe sous la moitié requise → bouton DÉSACTIVÉ (parité tir sous-effectif, `firedAttackBlock`). PUR. */
export function pushSlot(active: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): { show: boolean; undercrew: boolean } {
  const poste = pushEligible(active, cat) ? active.mannedPoste : undefined;
  const w = poste ? mannedPosteWeapon(active, poste, cat) : undefined;
  const show = !!poste && !!w && !!posteDeLaBataille(poste.item.uid, combatants);
  return { show, undercrew: show && !pushCrewOk(poste!, w!, combatants, cat) };
}

/** L'empreinte N×N de `hull` ancrée en (x,y) tient-elle (praticable, hors `blocked`) ? Réplique locale de
 *  `footFits` (path.ts, non exportée) — même convention de clé (`tileKey`). PUR. */
function hullFootFits(scene: Scene, x: number, y: number, n: number, blocked: Set<string>): boolean {
  for (let dy = 0; dy < n; dy++)
    for (let dx = 0; dx < n; dx++) {
      if (!isWalkable(scene, x + dx, y + dy) || blocked.has(tileKey(x + dx, y + dy, 0))) return false;
    }
  return true;
}

/**
 * Cases de POUSSÉE atteignables (#210 : formation à empreinte RÉELLE, ≥1 sur le bélier ADE II) — le CHEF se
 * déplace en 1×1 (lui-même), mais une destination n'est retenue que si l'EMPREINTE DE L'ENGIN
 * (`footprintN(hull)`) tiendrait à sa position RÉSULTANTE et la formation pourrait translater — contre TOUS les obstacles (`moveEnv`) SAUF l'engin, SA PROPRE Équipe et ses occupants (`crewIds`),
 * qui translatent AVEC la poussée et ne sont donc jamais des obstacles à eux-mêmes. Sans ce retrait, l'engin
 * bloquerait sa PROPRE case de départ (`occupied` ne connaît que le CHEF, jamais l'engin qu'il pousse) et
 * aucune poussée ne serait jamais possible dès que `footprintN(hull) > 1`. Au déplacement libre, l'atteinte du chef où la
 * formation tient (`planifierTranslationFormation`). PUR (lit `battle`, ne mute rien).
 */
export function pushReachable(battle: BattleState, scene: Scene, active: Combatant, hull: Combatant, cat: Catalogue = catalogueDuProcessus()): Map<string, number> {
  if (!active.pos || !hull.pos) return new Map();
  const origin = active.pos;
  const crewIds = new Set([...hull.crewIds ?? [], ...active.mannedPoste?.crewIds ?? []]);
  const planifier = planifierTranslationFormation(battle.combatants, scene, [hull.id, ...crewIds]);
  if (scene.deplacement === 'libre') {
    const corps = corpsEnPlace(scene, battle.combatants, active.altitude, (c) => c.id !== active.id && c.id !== hull.id && !crewIds.has(c.id), cat);
    return porteeFiltree(reachable(scene, origin, pushMovement(cat), { blocked: new Set(), corps }, cat), (k) => {
      const { x, y } = tileFromKey(k);
      return (x !== origin.x || y !== origin.y) && !!planifier(decalage(x - origin.x, y - origin.y));
    });
  }
  const blocked = new Set(moveEnv(scene, battle, active, cat).blocked);
  for (const c of battle.combatants) {
    if ((c.id !== hull.id && !crewIds.has(c.id)) || !c.pos) continue;
    for (const t of footprintTiles(c.pos, footprintN(c))) blocked.delete(tileKey(t.x, t.y, c.pos.z ?? 0));
  }
  const delta = { x: hull.pos.x - active.pos.x, y: hull.pos.y - active.pos.y };
  const n = footprintN(hull);
  const raw = reachable(scene, active.pos, pushMovement(cat), { blocked, foot: 1 });
  const out = new Map<string, number>();
  for (const [k, d] of raw) {
    const { x, y } = tileFromKey(k);
    if (d > 0 && hullFootFits(scene, x + delta.x, y + delta.y, n, blocked)
      && planifier(decalage(x - origin.x, y - origin.y))) out.set(k, d);
  }
  return out;
}

/** La machine de mêlée posée en `ici` sur `scene` a-t-elle fini : nulle structure à abattre pour vaincre
 *  (`VictoryCondition`), et chacun des `adversaires` joignable à pied de là (`walkComponentsFrom`) ? L'IA la laisse alors
 *  pour le combat. PUR. Valeur maison. MyEdO/game#7632 */
export function machineSansEmploi(battle: BattleState, scene: Scene, ici: NonNullable<Combatant['pos']>, adversaires: readonly Combatant[], cat: Catalogue): boolean {
  if (battle.victoryCondition?.type === 'destroyStructure') return false;
  const atteintes = walkComponentsFrom(scene, ici, cat);
  return adversaires.every(({ pos }) => !pos || atteintes.has(walkComponentAt(scene, pos.x, pos.y, pos.z ?? 0, cat) ?? -1));
}

/** Une machine de mêlée du camp de `actor`, qu'il ne sert pas, gagne-t-elle encore l'une des `structures` : son chef et son
 *  équipe la servent (`pushEligible`, `pushCrewOk`), elle n'en touche aucune, et une poussée (`pushReachable`) l'en
 *  rapproche ? Tant qu'elle marche, l'IA lui laisse la place devant la porte. PUR. Valeur maison. MyEdO/game#7632 */
export function machineEnMarche(battle: BattleState, scene: Scene, actor: Combatant, structures: readonly Combatant[], cat: Catalogue): boolean {
  return battle.combatants.some((chef) => {
    const poste = chef.mannedPoste;
    if (campOf(chef) !== campOf(actor) || !poste || !pushEligible(chef, cat) || poste.crewIds?.includes(actor.id)) return false;
    const hull = meleeWarMachineHullOf(chef, battle.combatants, cat);
    const arme = mannedPosteWeapon(chef, poste, cat);
    if (!hull?.pos || !chef.pos || !arme || !pushCrewOk(poste, arme, battle.combatants, cat)) return false;
    const reste = (pos: NonNullable<Combatant['pos']>) => Math.min(...structures.map((st) => distanceDeContact(scene, { ...hull, pos }, st, cat)));
    const ici = reste(hull.pos);
    const [dx, dy] = [hull.pos.x - chef.pos.x, hull.pos.y - chef.pos.y];
    return ici > 1 && [...pushReachable(battle, scene, chef, hull, cat).keys()].map(tileFromKey).some(({ x, y }) => reste({ ...hull.pos!, x: x + dx, y: y + dy }) < ici);
  });
}
