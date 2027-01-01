// GLYPHES DE NIVEAU de Carrière au `Source/` (LDB 07 l.41, #5362) : SEULE définition, sous `src/` parce
// que la découpe (`decoupe/chapitre.ts`) les lit et que la couche `schemas` n'importe pas `scripts/` ; l'outillage
// (`scripts/raw/lib/schema-de-progression.mjs`, `scripts/raw/lib/titres-de-niveau.mjs`,
// `scripts/raw/sonde-titres.mjs`) les tient d'ici. Module PUR, chargé tel quel par Node nu.

/** Glyphe imprimé du Niveau 1 (police `crossbatstfb`), tel que le livre le compose. */
export const MARQUES_DE_NIVEAU_1 = ['h', 'H'] as const;

/** Glyphe des Niveaux 2 à 5 : l'icône vectorielle imprimée n'a aucun caractère, ce chiffre cerclé la dit. */
export const GLYPHES_DE_NIVEAU = { 2: '②', 3: '③', 4: '④', 5: '⑤' } as const;

/** Glyphe en tête d'un titre de niveau de Carrière (`② **Animal Familiar**`, forme canonique
 *  `scripts/raw/lib/titres-de-niveau.mjs`) : ISOLÉ et suivi du titre en gras. `H Haffenstadt…194` ou
 *  `**H. Secret Library**` n'en portent aucun. */
const GLYPHE_DE_TETE = new RegExp(`^(?:${[...MARQUES_DE_NIVEAU_1, ...Object.values(GLYPHES_DE_NIVEAU)].join('|')})\\s+(?=\\*\\*)`, 'u');

/** Corps d'une ligne de titre (après `#… `, ancres retirées) sans son glyphe de niveau : l'icône imprimée
 *  n'est pas un mot du titre. PURE. */
export const sansGlypheDeNiveau = (corps: string): string => corps.replace(GLYPHE_DE_TETE, '');
