/** Kit de TEST du Critique de Structure : son dé posé à la porte, sa rangée appliquée. */
import type { Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { ouvrirLeCritiqueDeStructure } from './combat/critiqueDeStructure';
import type { CascadeStep } from './pendings/cascade';
import type { EntreeDuJournal } from '../engine/journal';
import { critiquesDeStructureDe } from '../engine/journal.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';

/** Ouvre le Critique de `structure`, pose son dé naturel à `de` et le valide ; rend le Critique appliqué, l'étape telle que
 *  le dé l'a laissée, et ce que le journal en dit. AA 10 l.112-127 */
export function subirLeCritiqueDeStructure(
  { getState, setState }: Pick<Banc, 'getState' | 'setState'>, structure: Combatant, de: number, { overkill = 0, auteurId }: { overkill?: number; auteurId?: string } = {},
) {
  const avant = getState().battle!.log.length;
  ouvrirLeCritiqueDeStructure(getState, setState, structure, overkill, auteurId === undefined ? {} : { auteurId });
  let etape: CascadeStep | undefined;
  avanceEtapeCascade(getState, () => de, undefined, () => { const p = getState().pendingCascade; etape = p?.participants[p.cursor]; });
  const entrees: EntreeDuJournal[] = getState().battle!.log.slice(avant).map((l) => l.entree);
  return { critique: garanti(critiquesDeStructureDe(entrees)[0], structure.id, 'Critique appliqué'), etape: garanti(etape, structure.id, 'étape du Critique'), entrees };
}
