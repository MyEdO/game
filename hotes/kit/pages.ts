/**
 * Les pièces de page du kit (#5220) : ce qui défile, la prose d'un livre, la colonne d'un panneau et la bannière d'issue.
 * Chaînes HTML que dessine `pages.css`, mises en page par `page.css`.
 */
import type { tableDuLivre } from '../../src/hote/texteDuLivre';
import { esc, picto, type Apercu, type DessinDIcone } from './kit';
import { ligne, releve } from './textes';

/** Ce qui défile dans sa place, qui garde sa taille (`data-defile`) : `classe` le nomme à sa feuille, `liste` en fait une
 *  liste longue par nature (`data-defile="liste"`), `cle` porte l'id stable de ce qu'il montre. */
export const defile = (contenu: string, { classe = '', liste = false, cle = '' } = {}) =>
  `<div class="defile${classe ? ` ${classe}` : ''}" data-primitive="defile" data-emplacement="contenu" data-defile${liste ? '="liste"' : ''}${cle ? ` data-cle="${cle}"` : ''}>${contenu}</div>`;
/** La table d'un aperçu, à hauteur fixe, qui défile si elle déborde : ses `lignes` (`ligne`, tabulaire). */
export const tableDApercu = (lignes: string) => defile(`<table>${lignes}</table>`, { classe: 'table' });
/** Ce que valent les `lignes` d'un aperçu (`Apercu.lignes`), nom et valeur, en table. */
export const lignesDApercu = (lignes: NonNullable<Apercu['lignes']>) => tableDApercu(lignes.map((l) => ligne({ libelle: esc(l.nom), valeur: esc(l.valeur), variante: 'tabulaire', etat: l.ton === 'perte' ? 'tombee' : l.ton })).join(''));

/** Les signes que la prose échappe (`\*`, `\_`, `\-`), et ce qui en tient lieu le temps d'y lire le gras et l'italique. */
const ECHAPPES = ['*', '_', '-'], RESERVE = 0xF8F0;
/** Le texte d'une ligne de prose, échappé, son gras (`**…**`) et son italique (`*…*`, `_…_`) rendus. */
export const enLigne = (texte: string) => esc(texte)
  .replace(/\\([*_-])/g, (_, signe: string) => String.fromCharCode(RESERVE + ECHAPPES.indexOf(signe)))
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*|(?<![\p{L}\d])_([^_]+)_(?![\p{L}\d])/gu, (_, a, b) => `<i>${a ?? b}</i>`)
  .replace(/[\uF8F0-\uF8F2]/g, (c) => ECHAPPES[c.charCodeAt(0) - RESERVE]);

/** Ce qui lit un bloc de prose en table du livre, que l'hôte fournit (`tableDuLivre`). */
export type LecteurDeTable = typeof tableDuLivre;

/** La prose d'un livre, verbatim (`textes`, du Markdown) : chaque paragraphe, chaque liste et chaque table que lit
 *  `table` (son titre, ses en-têtes, ses rangées), le gras et l'italique rendus ; `cle` : le rôle de ses blocs au relevé,
 *  chacun à son rang ; `classe` la nomme à sa feuille. */
export const prose = (textes: readonly string[], cle: string, { classe = '', table }: { classe?: string; table?: LecteurDeTable } = {}): string => textes.flatMap((t) => t.split(/\n{2,}/)).filter((bloc) => bloc.trim()).map((bloc, k) => {
  const attrs = `class="prose${classe ? ` ${classe}` : ''}" data-primitive="prose"${releve(`${cle} ${k + 1}`)}`;
  const lignes = bloc.split('\n');
  const lue = table?.(bloc);
  const rangee = (cellules: readonly string[], balise: 'th' | 'td') => `<tr>${cellules.map((c) => `<${balise}>${enLigne(c)}</${balise}>`).join('')}</tr>`;
  if (lue) return `<table ${attrs}>${lue.titre ? `<caption>${enLigne(lue.titre)}</caption>` : ''}<thead>${rangee(lue.headers, 'th')}</thead><tbody>${lue.rows.map((r) => rangee(r, 'td')).join('')}</tbody></table>`;
  if (lignes.every((l) => /^\s*[-*] /.test(l))) return `<ul ${attrs}>${lignes.map((l) => `<li>${enLigne(l.replace(/^\s*[-*] /, ''))}</li>`).join('')}</ul>`;
  return `<p ${attrs}>${lignes.map((l) => enLigne(l.replace(/^#+\s*/, ''))).join('<br>')}</p>`;
}).join('');

/** Les attributs de la place d'une part, de son nom : l'hôte qui pose chaque part à son rect la nomme à sa table. */
export type Place = (nom: string) => string;
/** La place d'une part nommée par son seul nom. */
const placeNommee: Place = (nom) => `data-place="${nom}"`;

/** Les parts d'une colonne (`colonne`), en HTML. */
export interface PartsDeLaColonne { tete?: string; corps?: string; pied?: string; geste?: string; note?: string; liste?: boolean }
/** La colonne d'un panneau : sa tête, son corps qui défile et prend la hauteur laissée (`liste` : une liste longue par
 *  nature), ce qui décide au pied du corps (`pied`), son geste au pied et la note sous lui ; `place` nomme la place de
 *  chaque part. */
export const colonne = ({ tete = '', corps = '', pied = '', geste = '', note = '', liste = false, place = placeNommee }: PartsDeLaColonne & { place?: Place }) =>
  `<div class="colonne-de-panneau" data-primitive="colonne">${Object.entries({ tete, corps: corps && defile(corps, { liste }), pied, geste, note }).filter(([, html]) => html).map(([nom, html]) => `<div class="place" ${place(nom)}>${html}</div>`).join('')}</div>`;

/** La bannière d'issue d'un combat (`texte`, que `cle` nomme au relevé), et sous elle ce que l'issue laisse (`suite`) et
 *  sa sortie (`geste`, une plaque d'appel) ; `attrs` la nomme à sa place. */
export const issue = (texte: string, { suite = '', geste = '', cle = '', attrs = '' } = {}) =>
  `<div class="issue-du-combat"${attrs ? ` ${attrs}` : ''} data-primitive="issue"><div class="banniere"><span class="gothique"${releve(cle)}>${texte}</span></div>${suite ? `<p class="ombre">${suite}</p>` : ''}${geste}</div>`;

/** Les pas d'une page à l'autre de ce qui se pagine (`data-pagine`), de part et d'autre de la page lue (`lue`, que
 *  `paginer` écrit pour un texte) ; `classe` les nomme à leur feuille, `dessins` leurs flèches. */
export const pasDePage = (dessins: { precedent: DessinDIcone; suivant: DessinDIcone }, { lue = '', classe = '' } = {}): string => {
  const pas = (sens: '-1' | '1', dessin: DessinDIcone, libelle: string) =>
    `<button type="button" class="pas" data-tourner="${sens}" aria-label="${libelle}">${picto(dessin, 13, 'var(--encre-2)', 2)}</button>`;
  return `<span class="pas-a-pas${classe ? ` ${classe}` : ''}" data-primitive="pasDePage">${pas('-1', dessins.precedent, 'Page précédente')}<b class="rubrique">${lue}</b>${pas('1', dessins.suivant, 'Page suivante')}</span>`;
};

/** Les cartes `cartes` (HTML) d'un choix, en liste ; au-delà de `parPage`, paginées à la page de la carte `choisie`. */
export const cartesPaginees = (cartes: readonly string[], choisie: number, parPage: number, dessins: Parameters<typeof pasDePage>[0]): string => {
  const debut = parPage * Math.floor(Math.max(0, choisie) / parPage), fin = Math.min(debut + parPage, cartes.length);
  return `<div class="cartes liste paginee" data-pagine="${parPage}" data-primitive="cartesPaginees">${cartes.map((c, k) => (k >= debut && k < fin ? c : c.replace('<button ', '<button hidden ')))
    .join('')}${pasDePage(dessins, { lue: `${debut + 1}-${fin} sur ${cartes.length}`, classe: 'page-de-liste' })}</div>`;
};

/** La page lue d'un texte paginé `d` et leur nombre, à son folio (`pasDePage`), caché sur une seule page. */
const direLaPage = (d: HTMLElement): void => {
  const folio = d.closest('[data-pagine]')?.querySelector<HTMLElement>('.folio');
  if (!folio) return;
  const n = Math.ceil(d.scrollHeight / d.clientHeight);
  folio.querySelector('b')!.textContent = `Page ${Math.round(d.scrollTop / d.clientHeight) + 1} sur ${n}`;
  folio.hidden = n < 2;
};

/** Pagine chaque texte de `racine` (`defile` de classe `pages`) : sa page tient un nombre entier de ses lignes, la suite est
 *  aux pages suivantes, que son folio compte (`direLaPage`). */
export function paginer(racine: ParentNode): void {
  racine.querySelectorAll<HTMLElement>('.defile.pages').forEach((d) => {
    d.style.height = '';
    d.style.flex = '';
    const interligne = parseFloat(getComputedStyle(d).lineHeight);
    const hauteur = Math.floor(d.clientHeight / interligne) * interligne;
    if (!(hauteur > 0)) return;
    Object.assign(d.style, { flex: 'none', height: `${hauteur}px` });
    direLaPage(d);
  });
}

/** Tourne la page que le pas `cible` désigne (`pasDePage`) : le texte paginé avance d'une page, la liste de cartes montre
 *  les suivantes ; vrai si `cible` est un pas. */
export function tournerLaPage(cible: EventTarget | null): boolean {
  const pas = cible instanceof Element ? cible.closest<HTMLElement>('[data-tourner]') : null;
  const pagine = pas?.closest<HTMLElement>('[data-pagine]');
  if (!pas || !pagine) return false;
  const sens = Number(pas.dataset.tourner);
  const texte = pagine.querySelector<HTMLElement>('.defile.pages');
  if (texte) {
    texte.scrollTop += sens * texte.clientHeight;
    direLaPage(texte);
    return true;
  }
  const parPage = Number(pagine.dataset.pagine);
  const cartes = [...pagine.querySelectorAll<HTMLElement>(':scope > .carte')];
  const page = Math.min(Math.ceil(cartes.length / parPage) - 1, Math.max(0, Math.floor(cartes.findIndex((c) => !c.hidden) / parPage) + sens));
  const debut = page * parPage, fin = Math.min(debut + parPage, cartes.length);
  cartes.forEach((c, k) => { c.hidden = k < debut || k >= fin; });
  pagine.querySelector('.page-de-liste b')!.textContent = `${debut + 1}-${fin} sur ${cartes.length}`;
  return true;
}
