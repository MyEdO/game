// #5526 #5536 — exemptions AU SITE des familles `compose-soude` et `espace-ponctuation`
// (`scripts/raw/check-source-format.mjs`), une liste par famille. Une entrée
// `{ fichier, ancre: RegExp, jetons, raison, date }` couvre, sur la ligne que son ancre désigne, ses
// `jetons` sites exactement (`scripts/guards/lib/exemptionsAuSite.mjs`) : la forme que le PDF imprime
// telle quelle. `raison` commence par `PDF p.<N> : `, N le numéro de page 1-based du
// lecteur PDF (index pypdf + 1), celui que rend `node scripts/raw/reparer-typographie.mjs`.

export const EXEMPTIONS_COMPOSE = []

export const EXEMPTIONS_ESPACE = []
