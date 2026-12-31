import { garanti } from '../lib/garanti';
import type { Banc } from './banc.testkit';
import type { Jeu } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { IncantationEnCours } from './pendings/incantation';
import { incantationPosee } from './incantation.testkit';

/** L'étape au curseur où les cibles d'un Sort s'y opposent ; `undefined` : aucune. */
export function oppositionEnCours({ pendingCascade: p }: Pick<Jeu, 'pendingCascade'>): CascadeStep | undefined {
  const etape = p?.participants[p.cursor];
  return etape?.kind === 'oppositionAuSort' ? etape : undefined;
}

/** La rangée de la cible `id` dans l'opposition en cours. */
export const rangeeOpposee = (s: Pick<Jeu, 'pendingCascade'>, id: string): BatchParticipant =>
  garanti(oppositionEnCours(s)?.participants?.find((r) => r.id === id), id, 'rangée d’opposition au Sort');

/** Un Sort que sa cible oppose de sa Force Mentale. LDB 48 l.339 */
export const SORT_OPPOSE = 'fauche-demon';

/** `lanceur` valide le `sort` opposé jeté sur `cible` au jet `result`, son Contre-sort passé : l'opposition s'ouvre. LDB 46 l.159 */
export function validerLeSortOppose({ getState, setState }: Banc, lanceur: string, cible: string, result: IncantationEnCours['result'], sort = SORT_OPPOSE): void {
  setState({ ...incantationPosee({ casterId: lanceur, targetId: cible, spellId: sort, missile: false, result, counterspellRouted: true }) });
  getState().jetValider('cascade');
}
