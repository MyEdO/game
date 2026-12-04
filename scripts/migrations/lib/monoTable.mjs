/**
 * DOCUMENT MONO-TABLE (#1667, train (c)) — la forme que pose
 * `2026-11-06-1667-tableaux-racines-mono-tables.mjs` : un tableau RACINE de lignes devient
 * `{ …enveloppe, entries }`, ses lignes (les rangées) sans `type`. Une migration ANTÉRIEURE dans
 * l'ordre lexical reconnaît au rejeu la forme que cette POSTÉRIEURE produit.
 */

import { estObjet } from '../../../src/lib/objet.mjs'

/** `racine` est-elle un document mono-table ? @param {unknown} racine @returns {boolean} */
export const estMonoTable = (racine) =>
  estObjet(racine) && Array.isArray(/** @type {{ entries?: unknown }} */ (racine).entries);

/** Les LIGNES d'un tableau racine, à sa forme d'avant (la racine) ou d'après (ses `entries`).
 *  @param {any} racine @returns {any[]} */
export const lignesDe = (racine) => (estMonoTable(racine) ? racine.entries : racine);

/** Un tableau réduit à son DÉ, la forme que pose `2026-12-04-5892-details-par-race.mjs` (`eyes.json`, `hairs.json`) :
 *  l'enveloppe et son sous-tirage `tirage`, ses rangées passées au document de chaque race. Une migration antérieure
 *  qui lit ces rangées n'y a plus d'objet. @param {unknown} racine @returns {boolean} */
export const estReduitASonDe = (racine) =>
  estObjet(racine) && !Object.hasOwn(racine, 'entries') && estObjet(/** @type {{ tirage?: unknown }} */ (racine).tirage);
