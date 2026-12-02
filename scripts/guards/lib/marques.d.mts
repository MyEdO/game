/** Les marques d'origine que déclare le texte `texte` du fichier `nomDeFichier`, dans leur ordre de déclaration. */
export function marquesDuTexte(texte: string, nomDeFichier: string): string[];
/** Les marques d'origine du code des zones (`RACINES_DES_ZONES`, hors tests et `.d.ts`), sans doublon, triées. */
export function marquesDOrigine(): string[];
