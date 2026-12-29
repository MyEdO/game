/** Les tables du texte d'un livre dans les aperçus de l'hôte. MyEdO/game#5236 */
import { estLigneDeTable, parseTable } from '../noyau';

export type TableDuLivre = NonNullable<ReturnType<typeof tableDuLivre>>;
/** Seul un bloc entièrement tabulaire donne une table. */
export const tableDuLivre = (bloc: string) => bloc.split('\n').every(estLigneDeTable) ? parseTable(bloc) : null;
