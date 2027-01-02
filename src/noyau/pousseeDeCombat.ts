import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { distanceEntre } from '../engine/grid';
import { mannedPosteWeapon } from '../engine/items/postes';
import { bus, EVT } from './bus';
import { entiteDAction, evDuGeste, evLines, prolonger } from './combatLog';
import { applyOps } from '../engine/ops';
import type { BattleState } from './etatDeBataille';
import type { Get, Set } from './flowTypes';
import {
  mountMovement,
  segmentJoue,
  mouvementDonne,
} from './mount';
import { gacherLaVisee } from './visee';
import { captureMoveSnapshot } from './monde/combatGeometry';
import { inBattleId } from './monde/combatants';
import { tileKey, type Pt } from './monde/path';
import { type Scene } from './monde/scene';
import { echelleDe, echelleDuFait } from '../geometry/grid';
import { emettreLaFormation, posteDeLaBataille, translaterFormation } from './monde/shipPostes';
import { decalage } from './translationDeLaScene';
import { pushCrewOk, pushEligible, pushReachable } from './siegePush';
import { nomDe } from '../engine/nom';

/** ADE II 29 l.124, l.149 ; LDB 13 l.79, l.106. */
export function preparerPoussee(battle: BattleState, scene: Scene, active: Combatant, cat: Catalogue) {
  const origin = active.pos;
  const poste = active.mannedPoste;
  const movement = mountMovement(battle, active, echelleDe(scene), cat);
  if (battle.over || !origin || !poste || !pushEligible(active, cat) || (battle.movementUsed ?? 0) >= movement) return null;
  const hull = posteDeLaBataille(poste.item.uid, battle.combatants)?.porteur;
  const arme = mannedPosteWeapon(active, poste, cat);
  if (!hull?.pos || !arme || !pushCrewOk(poste, arme, battle.combatants, cat)) return null;
  return { origin, poste, hull, reachable: pushReachable(battle, scene, active, hull, cat) };
}

/** L'action `poussee` (`actions.json`), cause du Mouvement que la poussée ôte aux servants de l'engin. */
const POUSSEE = { kind: 'action', id: 'poussee' } as const;

/** LDB 13 l.79, l.106. */
export function executerPoussee(get: Get, set: Set, active: Combatant, to: Pt): boolean {
  const { battle, scene } = get();
  if (!battle || !scene) return false;
  const plan = preparerPoussee(battle, scene, active, get().catalogue);
  if (!plan || !plan.reachable.has(tileKey(to.x, to.y, to.z))) return false;
  const snapshot = segmentJoue(battle) ? battle.moveSnapshot ?? null : captureMoveSnapshot(battle, get().facing);
  const delta = { x: to.x - plan.origin.x, y: to.y - plan.origin.y };
  const deplaces = translaterFormation(battle.combatants, scene, [plan.hull.id, ...plan.hull.crewIds ?? [], ...plan.poste.crewIds ?? []], decalage(delta.x, delta.y), get().catalogue);
  if (!deplaces) return false;
  emettreLaFormation(deplaces, plan.hull.id);
  const servants = (plan.poste.crewIds ?? []).flatMap((id) => {
    const servant = id === active.id ? undefined : inBattleId(battle, id);
    return servant && !servant.loseNextMovement ? [servant] : [];
  });
  for (const id of plan.poste.crewIds ?? []) gacherLaVisee(get().battle, inBattleId(battle, id), 'mouvement', get().catalogue);
  const faits = servants.map((servant) => evLines(applyOps(servant, [{ op: 'loseTurn', what: 'movement' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source: POUSSEE }), 'detail', servant.id));
  const engin = { id: plan.hull.id, nom: nomDe(plan.hull) };
  const log = prolonger(get(), battle.log, [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'pousser', engin, cases: distanceEntre(echelleDe(scene), delta, { x: 0, y: 0 }), ...echelleDuFait(scene) }, entiteDAction('poussee')), ...faits.flat()]);
  set({
    battle: {
      ...get().battle!,
      moveSnapshot: snapshot && { ...snapshot, poussee: engin }, ...mouvementDonne(scene, battle, active, get().catalogue), movedPreAction: battle.movedPreAction || !battle.acted, action: null, reachable: new Map(), preview: null, log,
    },
  });
  bus.emit(EVT.SCENE_DIRTY);
  return true;
}
