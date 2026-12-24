/** Orientation des combattants et du groupe (`facing`, données MONDE `Dir8`). */
import { campOf } from '../engine/relations';
import { isVehicle } from '../engine/coque';
import { facingToward, type Dir8 } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { Pt } from './monde/path';
import { distanceEntre } from '../engine/grid';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { Scene } from './monde/scene';
import type { BattleState } from './etat';
import { seMontreParLeMonde } from './planDeNavire';

/** Les orientations qu'un geste d'attaque ou de Sort écrit dans l'état de combat : un corps que la scène montre par le
 *  monde garde son cap (`capEnCombat`), un véhicule aussi, qui ne vire que par son déplacement (`orienterSelonLeChemin`)
 *  ou sa manœuvre (`virerLeNavire`). */
export function avecLesCapsDuGeste(etat: { scene: Scene | null; battle: Pick<BattleState, 'combatants'> | null; facing: Record<string, Dir8> }, caps: Record<string, Dir8>): { facing: Record<string, Dir8> } {
  const mobiles = Object.entries(caps).filter(([id]) => !seMontreParLeMonde(etat.scene, id) && !etat.battle?.combatants.some((c) => c.id === id && isVehicle(c)));
  return { facing: mobiles.length ? { ...etat.facing, ...Object.fromEntries(mobiles) } : etat.facing };
}

export function creerActionsDOrientation(get: Get, set: Set) {
  return {
    orienterVers: (id, from, to) => {
      if (!from || !to) return;
      set((s) => avecLesCapsDuGeste(s, { [id]: facingToward(from, to, echelleDe(s.scene)) }));
    },
    orienterSelonLeChemin: (id, path) => {
      if (!path || path.length < 2 || seMontreParLeMonde(get().scene, id)) return;
      set((s) => ({ facing: { ...s.facing, [id]: facingToward(path[0], path[path.length - 1], echelleDe(s.scene)) } }));
    },
    // Orientation à l'entrée en combat : un corps que la scène montre par le monde garde son cap (`capEnCombat`) ;
    // sinon la valeur authored (entité de scène), sinon le nord pour un véhicule, vers l'ennemi le plus proche pour un autre.
    orienterLesCombattants: () => {
      const { battle, scene, facing } = get();
      if (!battle) return;
      const next: Record<string, Dir8> = { ...facing };
      for (const c of battle.combatants) {
        if (seMontreParLeMonde(scene, c.id)) {
          delete next[c.id];
          continue;
        }
        if (!c.pos) continue;
        const authored = scene?.entities.find((e) => e.id === c.id)?.facing;
        if (authored) { next[c.id] = authored; continue; }
        if (isVehicle(c)) { next[c.id] = 'N'; continue; }
        const foes = battle.combatants.filter((o) => o.pos && (campOf(o) === 'groupe') !== (campOf(c) === 'groupe'));
        let best: Pt | undefined;
        let bd = Infinity;
        for (const o of foes) {
          const d = distanceEntre(echelleDe(scene), o.pos!, c.pos);
          if (d < bd) { bd = d; best = o.pos!; }
        }
        if (best) next[c.id] = facingToward(c.pos, best, echelleDe(scene));
      }
      set({ facing: next });
    },
  } satisfies FabriqueDuNoyau;
}
