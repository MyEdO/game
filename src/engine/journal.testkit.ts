/** Le lecteur de test du texte d'une entrée du journal (#4574). */
import type { EntreeDuJournal } from './journal';

/** Le texte d'une entrée `ligne` ; `undefined` sans entrée. Une entrée `fait` n'a pas de texte : le lecteur échoue, et
 *  le test s'écrit sur sa donnée (`sorte`, `fait.genre`, valeurs). */
export function texteDe(e: EntreeDuJournal): string;
export function texteDe(e: EntreeDuJournal | undefined): string | undefined;
export function texteDe(e: EntreeDuJournal | undefined): string | undefined {
  if (e === undefined) return undefined;
  if (e.sorte === 'ligne') return e.texte;
  throw new Error(`texteDe : une entrée « ${e.sorte} » n'a pas de texte — asserter sur sa donnée (fait.genre, valeurs).`);
}
