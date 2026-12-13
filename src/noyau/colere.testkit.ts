/** Le kit de la Colère des dieux jouée par le flux réel : une Bénédiction priée, sa Maladresse, la rangée tirée au dé
 *  posé. LDB 40 l.46, l.56-89 */
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { setDesFixes } from '../engine/fixedDie';
import { drFixe } from '../engine/tests.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import type { Banc } from './banc.testkit';

/** La Bénédiction `spellId` priée par `caster` (`peche` Points de Péché) sur `cible`, Test à 41 réussi : son dé des
 *  unités (1) n'excède pas le Péché, la Colère se tire ; son dé naturel tombe à `deDeTable` (rangée `deDeTable` +
 *  10 × `peche`). `avantLaTable` joue entre le Test et la table. Rend le journal. Les dés sont fixés jusqu'à
 *  `resetDesFixes`. */
export function prierSousLaColere(
  banc: Banc, caster: Combatant, cible: Combatant, spellId: string,
  o: { peche: number; deDeTable: number; avantLaTable?: () => void },
): EntreeDuJournal[] {
  setDesFixes(true);
  caster.sinPoints = o.peche;
  banc.setState({ party: caster.id === cible.id ? [caster] : [caster, cible] });
  const result: CastResult = { cast: true, roll: 41, target: 60, sl: drFixe(1), isCritical: false, isFumble: false };
  banc.setState({ pendingCast: { casterId: caster.id, targetId: cible.id, spellId, missile: false, result } });
  banc.getState().jetValider('incantation');
  o.avantLaTable?.();
  draineEtapes(banc.getState, 50, poseSurDeNonTombe(o.deDeTable));
  return banc.getState().journal;
}
