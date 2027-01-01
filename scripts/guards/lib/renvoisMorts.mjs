// RENVOI MORT vers un fichier de script (#6262) : un commentaire nomme un fichier que l'arbre n'a pas.
//
// Un fichier cité vit si l'arbre le porte (chemin entier, fin de chemin, ou chemin relatif au citant),
// si un paquet installé le porte, ou si le CODE du dépôt le nomme dans une chaîne (fixture, produit,
// sortie). `.js` est la graphie des paquets et des pages bâties, que l'arbre ne porte pas : hors du jugement.

import { posix } from 'node:path';
import { codeSeul, excerptAt, extractComments, matchLine } from './commentPoison.mjs';
import { EXTENSIONS_DE_SCRIPT } from './dialecte.mjs';

const EXTENSIONS_JUGEES = EXTENSIONS_DE_SCRIPT.filter((ext) => ext !== '.js').map((ext) => ext.slice(1)).join('|');
const CITE_RX = new RegExp(`(?<![\\w./*<>{}$@-])(?:@?[\\w.-]+/)*\\w[\\w.-]*\\.(?:${EXTENSIONS_JUGEES})(?![\\w*])`, 'g');
const NOMME_RX = new RegExp(`[\\w@./-]*[\\w-]\\.(?:${EXTENSIONS_JUGEES})(?!\\w)`, 'g');

/** Le chemin sans sa remontée ni le dossier des paquets. */
const sansRemontee = (chemin) => chemin.replace(/^(?:\.\.?\/)+/, '').replace(/^node_modules\//, '');

/** Ajoute à `fins` chaque fin de `chemin` : `a/b.ts` ajoute `a/b.ts` et `b.ts`. */
function ajouterLesFins(fins, chemin) {
  for (let reste = chemin; ; reste = reste.slice(reste.indexOf('/') + 1)) {
    fins.add(reste);
    if (!reste.includes('/')) return;
  }
}

/** Le jugement des renvois sur un arbre : `chemins`, ses fichiers ; `corpus`, ceux dont le code nomme des fichiers ;
 *  `estInstalle`, si un paquet de ce nom l'est. Rend les renvois morts d'un fichier, un par occurrence.
 * @param {{ chemins: Iterable<string>, corpus: Iterable<{ text: string }>, estInstalle: (paquet: string) => boolean }} arbre
 * @returns {(rel: string, contenu: string) => { line: number, detail: string }[]} */
export function jugeDesRenvois({ chemins, corpus, estInstalle }) {
  const vivants = new Set();
  for (const chemin of chemins) ajouterLesFins(vivants, chemin);
  for (const { text } of corpus) for (const [nomme] of codeSeul(text).matchAll(NOMME_RX)) ajouterLesFins(vivants, sansRemontee(nomme));
  const vit = (rel, cite) => {
    if (vivants.has(sansRemontee(cite)) || vivants.has(posix.join(posix.dirname(rel), cite))) return true;
    const [premier, second] = sansRemontee(cite).split('/');
    return second !== undefined && estInstalle(premier.startsWith('@') ? `${premier}/${second}` : premier);
  };
  return (rel, contenu) => extractComments(contenu, rel).flatMap((c) => [...c.text.matchAll(CITE_RX)]
    .filter(([cite]) => !vit(rel, cite))
    .map((m) => ({ line: matchLine(c, m.index), detail: `[renvoi mort] ${m[0]} : ${excerptAt(c, m.index)}` })));
}
