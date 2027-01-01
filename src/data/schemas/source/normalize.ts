// Normalisation pour le MATCH EXACT des citations : replie tout le cosmétique (espaces, guillemets,
// apostrophes, tirets, emphase markdown, casse) MAIS conserve les accents (le match français doit être
// exact : « blessure » ≠ « blessuré »). \s couvre les espaces insécables (U+00A0 / U+202F).
// Les ellipses (…, ..., [...], […]) → sentinelle U+2026, point de coupe pour le split des citations.
//
// Module FEUILLE (zéro import) chargé tel quel par Node nu (`scripts/raw/_lib.mjs`, les scripts de
// `scripts/source/`) et par vitest ; sa syntaxe effaçable et son absence de dépendance le laissent
// chargeable par tsx et par le navigateur.
const SENT = '…';

export function normalize(s: string): string {
  return s
    .replace(/[*_`]/g, '')                          // emphase / code markdown
    .replace(/[«»“”„]/g, '')         // guillemets (la frontière est gérée par le parser)
    .replace(/[’＇´]/g, "'")          // variantes d'apostrophe → '
    .replace(/\[\s*(?:…|\.\.\.)\s*\]/g, ` ${SENT} `) // [...] / […] (élision)
    .replace(/\.\.\./g, SENT)                       // ... → sentinelle
    .replace(/[–—−-]/g, '-')         // tirets (en/em/moins/trait) → -
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const ELLIPSIS_SENTINEL = SENT;

/**
 * La balise `<br>` telle que l'extraction Marker l'écrit dans une cellule de table (`<br>`, `<br/>`,
 * `<BR />`) : forme UNIQUE dont dérivent `sansBr` et `brEnSaut` ci-dessous, ses SEULS lecteurs (elle
 * n'est pas exportée — un consommateur qui voudrait la tester se sert d'une des deux fonctions).
 * Elle encode un saut de ligne IMPRIMÉ à l'intérieur d'une cellule (GFM n'a pas d'autre forme) —
 * ce n'est PAS du sens, c'est de la forme, et la lib l'absorbe au lieu de réécrire `Source/`.
 * Balayante (`/g`) : `String.replace` remet `lastIndex` à zéro de part et d'autre, l'état ne fuit pas.
 */
const BR_ALL = /<br\s*\/?>/gi;

/**
 * ADRESSAGE : le `<br>` d'une cellule compte pour une ESPACE, les blancs qui l'entourent sont
 * recollés. C'est la forme qui sert à COMPARER (clé de ligne, en-tête de colonne, empreinte) : une
 * clé imprimée sur deux lignes (`Nombre de sorts<br>connus`) devient adressable telle qu'elle se
 * lit, et le jour où `Source/` la recolle à la main, l'adresse ne bouge pas.
 */
export function sansBr(texte: string): string {
  return texte.replace(BR_ALL, ' ').replace(/[^\S\n]{2,}/g, ' ');
}

/**
 * RENDU d'une cellule : le `<br>` redevient le saut de ligne qu'il imprime (`\n`), les blancs de
 * bord sont tombés. La coupure imprimée est ainsi conservée dans la DONNÉE (la chaîne rendue), sans
 * porter de HTML (règle 5) — pas À L'ÉCRAN : `<Prose>` ne monte que `remarkGfm`,
 * où le `\n` d'une cellule se rend en espace.
 */
export function brEnSaut(texte: string): string {
  return texte.replace(BR_ALL, '\n').split('\n').map((l) => l.trim()).join('\n').trim();
}
