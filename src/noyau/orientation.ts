/** Orientation des combattants et du groupe (`facing`, données MONDE `Dir8`). */
import { campOf, seCombattent } from '../engine/relations';
import { isVehicle } from '../engine/coque';
import { facingToward, secteurDe, type Dir8 } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { Scene } from './monde/scene';
import type { BattleState } from './etatDeBataille';
import { corpsDe, directionDesCorps, distanceAuSol, type Corps } from './monde/footprint';
import { corpsQuiPorte } from './mount';
import { seMontreParLeMonde } from './planDeNavire';

/** Les orientations qu'un geste d'attaque ou de Sort écrit dans l'état de combat, chaque combattant de `regards` tourné vers
 *  le second, du corps qui le porte (`corpsQuiPorte`) à celui de l'autre : un corps que la scène montre par le
 *  monde garde son cap (`capEnCombat`), un véhicule aussi, qui ne vire que par son déplacement (`orienterSelonLeChemin`)
 *  ou sa manœuvre (`virerLeNavire`). */
export function avecLesCapsDuGeste(etat: { scene: Scene | null; battle: Pick<BattleState, 'combatants'> | null; facing: Record<string, Dir8>; catalogue?: Catalogue }, regards: readonly (readonly [Combatant, Combatant])[]): { facing: Record<string, Dir8> } {
  const combattants = etat.battle?.combatants ?? [];
  const mobiles = regards.flatMap(([qui, autre]): [string, Dir8][] => {
    const de = corpsDe(corpsQuiPorte(combattants, qui, catalogueDu(etat))), vers = corpsDe(corpsQuiPorte(combattants, autre, catalogueDu(etat)));
    return !de || !vers || isVehicle(qui) || seMontreParLeMonde(etat.scene, qui.id, catalogueDu(etat)) ? [] : [[qui.id, secteurDe(directionDesCorps(etat.scene, de, vers, catalogueDu(etat)))]];
  });
  return { facing: mobiles.length ? { ...etat.facing, ...Object.fromEntries(mobiles) } : etat.facing };
}

export function creerActionsDOrientation(get: Get, set: Set) {
  return {
    orienterVers: (qui, autre) => set((s) => avecLesCapsDuGeste(s, [[qui, autre]])),
    orienterSelonLeChemin: (id, path) => {
      if (!path || path.length < 2 || seMontreParLeMonde(get().scene, id, get().catalogue)) return;
      set((s) => ({ facing: { ...s.facing, [id]: facingToward(path[0], path[path.length - 1], echelleDe(s.scene)) } }));
    },
    // Orientation à l'entrée en combat : un corps que la scène montre par le monde garde son cap (`capEnCombat`) ;
    // sinon la valeur authored (entité de scène), sinon le nord pour un véhicule, vers l'ennemi le plus proche pour un autre.
    orienterLesCombattants: (ids) => {
      const { battle, scene, facing, catalogue: cat } = get();
      if (!battle) return;
      const next: Record<string, Dir8> = { ...facing };
      for (const c of battle.combatants) {
        if (ids && !ids.includes(c.id)) continue;
        if (seMontreParLeMonde(scene, c.id, cat)) {
          delete next[c.id];
          continue;
        }
        if (!c.pos) continue;
        const authored = scene?.entities.find((e) => e.id === c.id)?.facing;
        if (authored) { next[c.id] = authored; continue; }
        if (isVehicle(c)) { next[c.id] = 'N'; continue; }
        const foes = battle.combatants.filter((o) => o.pos && seCombattent(campOf(c), campOf(o)));
        const soi = corpsDe(corpsQuiPorte(battle.combatants, c, cat))!;
        let best: Corps | undefined;
        let bd = Infinity;
        for (const o of foes) {
          const corps = corpsDe(corpsQuiPorte(battle.combatants, o, cat))!;
          const d = distanceAuSol(scene, soi, corps, cat);
          if (d < bd) { bd = d; best = corps; }
        }
        if (best) next[c.id] = secteurDe(directionDesCorps(scene, soi, best, cat));
      }
      set({ facing: next });
    },
  } satisfies FabriqueDuNoyau;
}
