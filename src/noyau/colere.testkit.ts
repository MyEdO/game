/** Le kit de la Colère des dieux jouée par le flux réel : une Bénédiction priée, sa Maladresse, la rangée tirée au dé
 *  posé. LDB 40 l.46, l.56-89 */
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { setDesFixes } from '../engine/fixedDie';
import { drFixe } from '../engine/tests.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import type { Banc } from './banc.testkit';
import { applyOps } from '../engine/ops';
import type { Id } from '../data/schemas/grammaire/ref';
import { avecLaBenediction } from '../engine/croissances';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desEnSuite } from '../engine/dice.testkit';

/** Le séjour au Monument de la Bénédiction `spellId` sous la divinité `dieu` posé sur `c` : son op `sortOuvert` nommée
 *  par l'établissement (`avecLaBenediction`), appliquée. Lustria 86 l.82 ; #6733 */
export function ouvrirAuMonument(banc: Banc, c: Combatant, spellId: Id<'spell'>, dieu: Id<'god'>): void {
  const sejour = avecLaBenediction([{ op: 'sortOuvert', mod: 20, pourLaProchaineAventure: 'pendant' }], spellId, dieu);
  applyOps(c, sejour, { auteurId: null, idNeuf: idsDeTest, rng: desEnSuite([]), catalogue: banc.getState().catalogue, label: 'Monument' });
}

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
