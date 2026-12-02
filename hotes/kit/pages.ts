/**
 * Les pièces de page du kit (#5220) : ce qui défile, la colonne d'un panneau et la bannière d'issue. Chaînes HTML que
 * dessine `kit.css`, mises en page par `page.css`.
 */

/** Ce qui défile dans sa place, qui garde sa taille. */
export const defile = (contenu: string) => `<div class="defile" data-primitive="defile">${contenu}</div>`;

/** La colonne d'un panneau : sa tête, son corps qui défile et prend la hauteur laissée, ce qui décide au pied du corps
 *  (`pied`), son geste au pied et la note sous lui. */
export const colonne = ({ tete = '', corps = '', pied = '', geste = '', note = '' }: { tete?: string; corps?: string; pied?: string; geste?: string; note?: string }) =>
  `<div class="colonne-de-panneau" data-primitive="colonne">${Object.entries({ tete, corps: corps && defile(corps), pied, geste, note }).filter(([, html]) => html).map(([place, html]) => `<div class="place" data-place="${place}">${html}</div>`).join('')}</div>`;

/** La bannière d'issue d'un combat (`texte`), et sous elle ce que l'issue laisse (`suite`) et sa sortie (`geste`, une
 *  plaque d'appel). */
export const issue = (texte: string, { suite = '', geste = '' } = {}) =>
  `<div class="issue-du-combat" data-primitive="issue"><div class="banniere"><span class="gothique">${texte}</span></div>${suite ? `<p class="ombre">${suite}</p>` : ''}${geste}</div>`;
