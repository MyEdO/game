/** LE RÉCIT D'UNE RANGÉE TIRÉE : ce que la campagne en dit (`narratif.recits`), à la place du texte de sa table. MyEdO/game#7827 */
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { catalogueDu } from '../engine/catalogueDu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** Le récit que la campagne donne à la rangée `rangee` ; `undefined` sans lui. */
export const recitDeLaRangee = (s: Pick<Jeu, 'campaignNarratif'>, rangee: string): string | undefined =>
  s.campaignNarratif?.recits?.find((r) => r.rangee === rangee)?.prose;

/** Ce que la campagne dit de la rangée qui annonce la ruine d'un lieu (op `peserSurLeLieu`) ; `undefined` sans récit. Lustria 87 l.15 */
export const recitDeLaRuine = (s: Pick<Jeu, 'campaignNarratif'> & Partial<CatalogueDeLaPartie>): string | undefined =>
  rangeesNommees(catalogueDu(s)).flatMap(({ rangee }) => (rangee.ops?.some((o) => o.op === 'peserSurLeLieu' && o.etatDuLieu === 'ruinesAnnoncees') ? [recitDeLaRangee(s, rangee.id)] : [])).find((r) => r !== undefined);
