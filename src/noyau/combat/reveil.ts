/** LE RÉVEIL d'un dormeur (`isMagicallyAsleep`) : la seule porte qui ôte son sommeil avant son terme. */
import { isMagicallyAsleep } from '../../engine/conditions';
import { retirerLEtat } from '../../engine/poseDesEtats';
import type { Applique } from '../../engine/faits';
import { spellOps } from '../../engine/flowCore';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { emitCombatEvent } from '../combatEvents';
import type { Get, Set as SetFn } from '../flowTypes';
import { sourcesDesEffetsActifs } from '../triggeredEffects';
import { COND } from '../../engine/etatsNommes';

/** Ce qui dérange un dormeur : un coup reçu, un bruit fort, ou qui le déplace ou le bouscule. LDB 47 l.275 */
export type CauseDeReveil = { par: 'attaque'; auteur: Combatant } | { par: 'bruit' | 'contact' };

/** Un effet que porte `dormeur` lui ôte-t-il l'Inconscient quand il sursaute (`onStartled`) ? LDB 47 l.275 */
const sursauteDansSonSommeil = (dormeur: Combatant, cat: Catalogue): boolean =>
  sourcesDesEffetsActifs(dormeur, cat).some((s) => s.effects.some((e) => e.trigger === 'onStartled'
    && spellOps(e.flow, 'target').some((o) => o.op === 'removeCondition' && o.id?.id === COND.inconscient)));

/** Une attaque tire-t-elle `dormeur` de son sommeil : un effet qu'il porte dit qu'il sursaute, ou ce que coûte son réveil
 *  forcé (`onReveilDuDormeur`) ? LDB 47 l.275 ; MSRC 10 l.157 */
export const uneAttaqueLeReveille = (dormeur: Combatant, cat: Catalogue): boolean => isMagicallyAsleep(dormeur)
  && (sursauteDansSonSommeil(dormeur, cat) || sourcesDesEffetsActifs(dormeur, cat).some((s) => s.effects.some((e) => e.trigger === 'onReveilDuDormeur')));

/** Réveille `dormeur` de `cause`, puis joue ce que son réveil forcé déclenche (`onReveilDuDormeur`). Rien si son sommeil ne
 *  cède pas à cette cause. LDB 47 l.275 ; LDB 16 l.113 ; MSRC 10 l.157 */
export function reveiller(get: Get, set: SetFn, dormeur: Combatant, cause: CauseDeReveil): Applique {
  const lignes: Applique = [];
  if (!isMagicallyAsleep(dormeur)) return lignes;
  const emettre = { get, set, battle: get().battle, self: dormeur, audience: [dormeur], sink: (e: Applique[number]) => lignes.push(e) };
  if (cause.par === 'attaque') { if (uneAttaqueLeReveille(dormeur, get().catalogue)) lignes.push(...retirerLEtat(dormeur, COND.inconscient, 1, get().catalogue)); }
  else if (sursauteDansSonSommeil(dormeur, get().catalogue)) emitCombatEvent('onStartled', { ...emettre, triggerCtx: cause.par === 'bruit' ? { startleCause: 'noise' } : {} });
  if (!isMagicallyAsleep(dormeur)) emitCombatEvent('onReveilDuDormeur', { ...emettre, triggerCtx: cause.par === 'attaque' ? { victim: cause.auteur } : {} });
  return lignes;
}
