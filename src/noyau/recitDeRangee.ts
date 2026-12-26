/** LE RÉCIT D'UNE RANGÉE TIRÉE : ce que la campagne en dit (`narratif.recits`), à la place du texte de sa table. MyEdO/game#7827 */
import type { Jeu } from './etat';

/** Le récit que la campagne donne à la rangée `rangee` ; `undefined` sans lui. */
export const recitDeLaRangee = (s: Pick<Jeu, 'campaignNarratif'>, rangee: string): string | undefined =>
  s.campaignNarratif?.recits?.find((r) => r.rangee === rangee)?.prose;
