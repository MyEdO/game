/**
 * Métamorphose en créature. LDB 48 l.23, l.25, l.27
 *
 * RÉUTILISE la machinerie d'effets existante plutôt qu'un sous-système dédié : le remplacement de
 * Caractéristique = un `charMod` DIFFÉRENTIEL (la cible atteint la valeur de la créature ; les PB
 * sont recalés par `blessuresReconciliees` au passage, et le bonus est RETIRÉ à l'expiration) ; chaque Trait = un
 * `grantTrait` (retiré à l'expiration aussi). Tout est donc auto-restitué à la fin du Sort par `endOfRound` / la purge
 * d'horloge — aucun handler de restauration custom.
 */
import type { Combatant } from './types';
import type { GameOp } from './ops';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { baseWithTraits } from './characteristics';
import { garanti } from '../lib/garanti';

/** id de créature de la forme actuelle (op `polymorph` ou `transform` en cours), sinon `undefined`
 *  (forme de base). Le DERNIER effet `morphRef` actif l'emporte ; restitué seul à l'expiration de l'effet. */
export function liveMorphRef(c: Combatant): string | undefined {
  let ref: string | undefined;
  for (const e of c.activeEffects ?? []) if (e.morphRef) ref = e.morphRef;
  return ref;
}

export function polymorphOps(target: Combatant, ref: string, cat: Catalogue): GameOp[] {
  const cr = garanti(entreeDe('creatures', ref, cat), ref, 'créature de la métamorphose');
  const ops: GameOp[] = [];
  // F/E/Ag/Dex de la créature, par DIFFÉRENCE (effectiveChar = base + bonus = valeur de la créature).
  for (const k of ['force', 'endurance', 'agilite', 'dexterite'] as const) {
    const v = cr.char[k];
    if (typeof v === 'number') {
      const diff = v - baseWithTraits(target, k, cat);
      if (diff !== 0) ops.push({ op: 'charMod', characteristic: k, mod: diff });
    }
  }
  // `TraitData.nonTransferable` (LDB 48 l.23). L'op accorde le Trait posé de la créature, résolu pour la cible.
  for (const trait of cr.traits ?? []) {
    if (entreeDe('traits', trait.id, cat)?.nonTransferable) continue;
    ops.push({ op: 'grantTrait', trait });
  }
  return ops;
}
