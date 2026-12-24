/** LE RÉVEIL d'un dormeur (`isMagicallyAsleep`) : la seule porte qui ôte son sommeil avant son terme. */
import { COND, isMagicallyAsleep, retirerLEtat } from '../../engine/conditions';
import type { Applique } from '../../engine/faits';
import { spellOps } from '../../engine/flowCore';
import type { Combatant } from '../../engine/types';
import { emitCombatEvent } from '../combatEvents';
import type { Get, Set as SetFn } from '../flowTypes';
import { sourcesDesEffetsActifs } from '../triggeredEffects';

/** Ce qui dérange un dormeur : un coup reçu, un bruit fort, ou qui le déplace ou le bouscule. LDB 47 l.277 */
export type CauseDeReveil = { par: 'attaque'; auteur: Combatant } | { par: 'bruit' | 'contact' };

/** Un effet que porte `dormeur` lui ôte-t-il l'Inconscient quand il sursaute (`onStartled`) ? LDB 47 l.277 */
const sursauteDansSonSommeil = (dormeur: Combatant): boolean =>
  sourcesDesEffetsActifs(dormeur).some((s) => s.effects.some((e) => e.trigger === 'onStartled'
    && spellOps(e.flow, 'target').some((o) => o.op === 'removeCondition' && o.id?.id === COND.inconscient)));

/** Réveille `dormeur` de `cause`, puis joue ce que son réveil forcé déclenche (`onReveilDuDormeur`) : une attaque le tire de
 *  tout sommeil ; un bruit ou un contact, du seul sommeil dont un effet dit qu'il sursaute. Rien s'il ne dort pas.
 *  LDB 47 l.277 ; LDB 16 l.113 ; MSRC 04 l.258 */
export function reveiller(get: Get, set: SetFn, dormeur: Combatant, cause: CauseDeReveil): Applique {
  const lignes: Applique = [];
  if (!isMagicallyAsleep(dormeur)) return lignes;
  const emettre = { get, set, battle: get().battle, self: dormeur, audience: [dormeur], sink: (e: Applique[number]) => lignes.push(e) };
  if (cause.par === 'attaque') lignes.push(...retirerLEtat(dormeur, COND.inconscient, 1, get().catalogue));
  else if (sursauteDansSonSommeil(dormeur)) emitCombatEvent('onStartled', { ...emettre, triggerCtx: cause.par === 'bruit' ? { startleCause: 'noise' } : {} });
  if (!isMagicallyAsleep(dormeur)) emitCombatEvent('onReveilDuDormeur', { ...emettre, triggerCtx: cause.par === 'attaque' ? { victim: cause.auteur } : {} });
  return lignes;
}
