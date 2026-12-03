/**
 * Les saisies du kit (#5220) : le choix parmi quelques valeurs nommées et le champ de texte. Chaînes HTML que dessine
 * `kit.css`.
 */
import { esc } from './kit';

/** Un choix parmi quelques valeurs nommées (`[clé, nom, refus]`) : chacune un bouton qui porte `attrs` et sa clé
 *  (`data-k`), la valeur tenue (`la`) dorée, une valeur refusée fermée, son refus en bulle ; `egaux` : cases de même
 *  largeur. */
export const segments = (options: (readonly [string, string, (string | null)?])[], la: string, attrs: string, { egaux = false } = {}) =>
  `<span class="segments${egaux ? ' egaux' : ''}" role="group" data-primitive="segments">${options.map(([k, n, refus]) => `<button type="button"${k === la ? ' class="la"' : ''} ${attrs} data-k="${k}" aria-pressed="${k === la}"${refus ? ` disabled data-bulle="${esc(refus)}"` : ''}>${n}</button>`).join('')}</span>`;

/** Saisir un texte : le libellé de rubrique s'il y en a un, le champ, sa `valeur` ou l'`attente` d'un champ vide ;
 *  `nature` : un texte d'une ligne, un nombre, ou un texte sur plusieurs `lignes`. */
export const champ = (libelle: string, attrs: string, { valeur = '', attente = '', nature = 'texte' as 'texte' | 'nombre' | 'lignes' } = {}) =>
  `<label class="champ" data-primitive="champ">${libelle ? `<span class="rubrique">${libelle}</span>` : ''}${nature === 'lignes'
    ? `<textarea ${attrs} placeholder="${esc(attente)}">${esc(valeur)}</textarea>`
    : `<input type="${nature === 'nombre' ? 'number' : 'text'}" ${attrs} value="${esc(valeur)}" placeholder="${esc(attente)}">`}</label>`;
