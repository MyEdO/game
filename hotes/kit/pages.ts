/**
 * Les pièces de page du kit (#5220) : ce qui défile, la colonne d'un panneau et la bannière d'issue. Chaînes HTML que
 * dessine `pages.css`, mises en page par `page.css`.
 */
import { releve } from './textes';

/** Ce qui défile dans sa place, qui garde sa taille (`data-defile`) : `classe` le nomme à sa feuille, `liste` en fait une
 *  liste longue par nature (`data-defile="liste"`), `cle` porte l'id stable de ce qu'il montre. */
export const defile = (contenu: string, { classe = '', liste = false, cle = '' } = {}) =>
  `<div class="defile${classe ? ` ${classe}` : ''}" data-primitive="defile" data-emplacement="contenu" data-defile${liste ? '="liste"' : ''}${cle ? ` data-cle="${cle}"` : ''}>${contenu}</div>`;

/** Les attributs de la place d'une part, de son nom : l'hôte qui pose chaque part à son rect la nomme à sa table. */
export type Place = (nom: string) => string;
/** La place d'une part nommée par son seul nom. */
const placeNommee: Place = (nom) => `data-place="${nom}"`;

/** La colonne d'un panneau : sa tête, son corps qui défile et prend la hauteur laissée (`liste` : une liste longue par
 *  nature), ce qui décide au pied du corps (`pied`), son geste au pied et la note sous lui ; `place` nomme la place de
 *  chaque part. */
export const colonne = ({ tete = '', corps = '', pied = '', geste = '', note = '', liste = false, place = placeNommee }: { tete?: string; corps?: string; pied?: string; geste?: string; note?: string; liste?: boolean; place?: Place }) =>
  `<div class="colonne-de-panneau" data-primitive="colonne">${Object.entries({ tete, corps: corps && defile(corps, { liste }), pied, geste, note }).filter(([, html]) => html).map(([nom, html]) => `<div class="place" ${place(nom)}>${html}</div>`).join('')}</div>`;

/** La bannière d'issue d'un combat (`texte`, que `cle` nomme au relevé), et sous elle ce que l'issue laisse (`suite`) et
 *  sa sortie (`geste`, une plaque d'appel) ; `attrs` la nomme à sa place. */
export const issue = (texte: string, { suite = '', geste = '', cle = '', attrs = '' } = {}) =>
  `<div class="issue-du-combat"${attrs ? ` ${attrs}` : ''} data-primitive="issue"><div class="banniere"><span class="gothique"${releve(cle)}>${texte}</span></div>${suite ? `<p class="ombre">${suite}</p>` : ''}${geste}</div>`;
