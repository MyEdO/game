/** Le texte d'un livre tel que l'hôte le montre : ses tables, sans ses renvois à une page. MyEdO/game#5236 */
import { estLigneDeTable, parseTable } from '../noyau';

export type TableDuLivre = NonNullable<ReturnType<typeof tableDuLivre>>;
/** Seul un bloc entièrement tabulaire donne une table. */
export const tableDuLivre = (bloc: string) => bloc.split('\n').every(estLigneDeTable) ? parseTable(bloc) : null;

/** `texte` sans ses parenthèses de renvoi à une page du livre, que l'écran n'a pas. */
export const sansRenvoiDePage = (texte: string): string => texte.replace(/\s*\(voir page \d+[^)]*\)/g, '');
