/** Les JSDoc sans déclaration et les renvois à un numéro de ligne. */
import { BT, excerptAt, EXT_DE_SCRIPT, extractComments, matchLine } from './commentPoison.mjs';

// ---------------------------------------------------------------------------------------------
// JSDOC ORPHELINE (#5177, #2955). Tolérance ZÉRO. Une JSDoc documente le symbole qui la SUIT : un
// bloc de documentation suivi, après des blancs seulement, d'un autre bloc de documentation ne
// documente rien, et l'outillage (survol, `docs:build`) ne le rattache à aucun symbole. Deux
// exceptions, de FORME : le bloc d'en-tête du fichier (rien avant lui que des blancs ou un shebang) ;
// le bloc de DÉCLARATION, qui déclare lui-même son symbole (`estBlocDeDeclaration`).
// ---------------------------------------------------------------------------------------------

const OUVRE_UNE_JSDOC = '/**';

const TAGS_DECLARANTS = new Set(['typedef', 'callback', 'import']);
const MEMBRES_DE_DECLARATION = new Set(['property', 'prop']);
const MEMBRES_DE_SIGNATURE = new Set(['param', 'returns', 'return', 'template']);

/** Le bloc DÉCLARE-t-il son symbole ? Son premier tag est `@typedef`, `@callback` ou `@import`, et tous
 *  ses tags déclarent ou décrivent les membres de ce qu'il déclare : `@property` d'un type, et, dans un
 *  bloc qui porte `@callback`, les tags de sa signature.
 * @param {string} brut @returns {boolean} */
function estBlocDeDeclaration(brut) {
  const tags = [...brut.matchAll(/(?<![{\w\x60])@([a-z]+)/g)].map((m) => m[1]);
  if (!TAGS_DECLARANTS.has(tags[0])) return false;
  const signature = tags.includes('callback');
  return tags.every((t) => TAGS_DECLARANTS.has(t) || MEMBRES_DE_DECLARATION.has(t) || (signature && MEMBRES_DE_SIGNATURE.has(t)));
}

/**
 * Les JSDoc orphelines d'un fichier : chaque bloc de documentation suivi, après des blancs seulement,
 * d'un autre bloc de documentation, hors bloc d'en-tête du fichier et bloc de déclaration.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanJsdocOrphelines(relPath, contenu) {
  const findings = [];
  const commentaires = extractComments(contenu, relPath);
  for (let i = 0; i + 1 < commentaires.length; i++) {
    const c = commentaires[i];
    const suivant = commentaires[i + 1];
    if (!c.text.startsWith(OUVRE_UNE_JSDOC) || !suivant.text.startsWith(OUVRE_UNE_JSDOC)) continue;
    if (contenu.slice(c.end, suivant.start).trim() !== '') continue;
    const brut = contenu.slice(c.start, c.end);
    if (estBlocDeDeclaration(brut)) continue;
    if (contenu.slice(0, c.start).replace(/^#![^\n]*/, '').trim() === '') continue;
    findings.push({ line: c.line, detail: `[JSDoc orpheline] ${excerptAt(c, 0)}` });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------
// RENVOI DE LIGNE vers du code (#2962). Tolérance ZÉRO. Un commentaire qui cite un fichier de code
// suivi d'un numéro de ligne (ou d'une plage) pointe un endroit qui dérive au premier commit voisin,
// quel que soit le fichier visé (du dépôt, disparu ou tiers) et quelle que soit la notation du numéro
// (deux-points, ancre d'URL, abréviation ou mot de ligne, en incise ou entre parenthèses) : le renvoi
// se fait au SYMBOLE. La ligne d'un LIVRE ou d'un document se cite, elle : sans suffixe de script
// devant elle, elle n'a pas cette forme.
// ---------------------------------------------------------------------------------------------

const NUMERO_DE_LIGNE = BT + '?(?:\\s?:\\d|#L\\d|(?:,\\s*|\\s*\\(\\s*|\\s+~?)(?:l\\.\\s*\\d|lignes?\\s+\\d))';
const RENVOI_DE_LIGNE_RX = new RegExp('(?<![\\w./-])[\\w./-]*[\\w-]\\.' + EXT_DE_SCRIPT + '(?!\\w)' + NUMERO_DE_LIGNE, 'g');

/**
 * Les renvois de ligne vers du code dans les commentaires d'un fichier, un par occurrence.
 * @param {string} relPath @param {string} contenu
 * @returns {{ line: number, detail: string }[]}
 */
export function scanRenvoisDeLigne(relPath, contenu) {
  const findings = [];
  for (const c of extractComments(contenu, relPath)) {
    for (const m of c.text.matchAll(RENVOI_DE_LIGNE_RX))
      findings.push({ line: matchLine(c, m.index), detail: `[renvoi de ligne] ${excerptAt(c, m.index)}` });
  }
  return findings;
}
