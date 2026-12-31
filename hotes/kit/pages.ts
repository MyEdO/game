/**
 * Les pièces de page du kit (#5220) : ce qui défile, la table d'un aperçu et la prose d'un livre. Chaînes HTML que dessine
 * `pages.css`.
 */
import type { tableDuLivre } from '../../src/hote/texteDuLivre';
import { esc, type Apercu } from './kit';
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

/** La page lue d'un texte paginé `d` et leur nombre, à son folio (`pasDePage`), caché sur une seule page. */
const direLaPage = (d: HTMLElement): void => {
  const folio = d.closest('[data-pagine]')?.querySelector<HTMLElement>('.folio');
  if (!folio) return;
  const n = Math.ceil(d.scrollHeight / d.clientHeight);
  folio.querySelector('b')!.textContent = `Page ${Math.round(d.scrollTop / d.clientHeight) + 1} sur ${n}`;
  folio.hidden = n < 2;
};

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
