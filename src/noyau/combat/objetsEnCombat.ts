/**
 * L'USAGE d'une arme et d'une protection EN COMBAT (MyEdO/game#738) : la première attaque portée avec l'arme, le premier
 * coup encaissé sous l'armure ou le bouclier, une fois par combat et par exemplaire (`BattleState.objetsUtilises`) ;
 * chaque munition tirée est un exemplaire. ADE II 04 l.212
 */
import type { Combatant, ItemInstance } from '../../engine/types';
import { piecesPorteesA } from '../../engine/pieceDArmure';
import { isHeld } from '../../engine/weaponLoad';
import type { CombatHook, CombatHookCtx } from '../combatHooks';
import type { FragmentDeTables } from '../tablesPosees';
import { utiliserLObjetPorte } from '../triggeredEffects';

/** `porteur` use de chacun de ses `objets` dont la magie veille et qu'il n'a pas déjà utilisé dans ce combat. */
function utiliserEnCombat({ get, set, battle, sink }: CombatHookCtx, porteur: Combatant, objets: readonly ItemInstance[]): void {
  const utilises = (battle.objetsUtilises ??= []);
  for (const it of objets) {
    if (it.magieEndormie !== undefined || utilises.includes(it.uid)) continue;
    utilises.push(it.uid);
    for (const entree of utiliserLObjetPorte(get, set, porteur, it)) sink(entree, porteur);
  }
}

const lArmeAttaque: CombatHook = {
  id: 'usage-de-l-arme',
  phase: 'onAttackResolved',
  run: (ctx) => {
    const { self, objet, munition, get, set, sink } = ctx;
    if (!self) return;
    if (objet) utiliserEnCombat(ctx, self, [objet]);
    if (munition) for (const entree of utiliserLObjetPorte(get, set, self, munition)) sink(entree, self);
  },
};

const laProtectionEncaisse: CombatHook = {
  id: 'usage-de-la-protection',
  phase: 'onHitTaken',
  run: (ctx) => {
    const { self, location, get } = ctx;
    if (!self) return;
    const cat = get().catalogue;
    utiliserEnCombat(ctx, self, [
      ...(location ? piecesPorteesA(self, location, cat) : []),
      ...(self.items ?? []).filter((it) => it.shield && isHeld(self, it)),
    ]);
  },
};

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = { crochetsDeCombat: [lArmeAttaque, laProtectionEncaisse] } satisfies FragmentDeTables;
