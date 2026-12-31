/** `texte` sans ses parenthèses de renvoi à une page du livre, que l'écran n'a pas. */
export const sansRenvoiDePage = (texte: string): string => texte.replace(/\s*\(voir page \d+[^)]*\)/g, '');
