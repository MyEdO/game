/** Une valeur de profil telle que le livre l'imprime : « – » pour celle qui n'existe pas (`null`). LDB 77 l.109 */
export const valeurOuTiret = (n: number | null): string => (n === null ? '–' : String(n));
