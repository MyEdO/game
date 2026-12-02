/**
 * Les saisies du kit (#5220) : le choix parmi quelques valeurs nommées et le champ de texte. Chaînes HTML que dessine
 * `kit.css`.
 */
import { esc } from './kit';

/** Un choix parmi quelques valeurs nommées (`[clé, nom]`) : chacune un bouton qui porte `attrs` et sa clé (`data-k`), la
 *  valeur tenue (`la`) dorée ; `egaux` : cases de même largeur. */
export const segments = (options: [string, string][], la: string, attrs: string, { egaux = false } = {}) =>
  `<span class="segments${egaux ? ' egaux' : ''}" role="group" data-primitive="segments">${options.map(([k, n]) => `<button type="button"${k === la ? ' class="la"' : ''} ${attrs} data-k="${k}" aria-pressed="${k === la}">${n}</button>`).join('')}</span>`;

/** Saisir un texte : le libellé de rubrique s'il y en a un, le champ, sa `valeur` ou l'`attente` d'un champ vide. */
export const champ = (libelle: string, attrs: string, { valeur = '', attente = '' } = {}) =>
  `<label class="champ" data-primitive="champ">${libelle ? `<span class="rubrique">${libelle}</span>` : ''}<input type="text" ${attrs} value="${esc(valeur)}" placeholder="${esc(attente)}"></label>`;
