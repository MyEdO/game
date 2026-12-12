/** Le texte du livre dans un aperçu de la page. MyEdO/game#5236 */
import { tableDuLivre } from '../../src/hote/texteDuLivre';

/** Le texte d'une ligne, son gras (`**…**`) et son italique (`*…*`, `_…_`) en éléments, sans HTML injecté. */
function enLigne(texte: string): Node[] {
  return texte.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|(?<![\p{L}\d])_[^_]+_(?![\p{L}\d]))/u).filter(Boolean).map((morceau) => {
    const gras = /^\*\*(.+)\*\*$/.exec(morceau);
    const italique = /^[*_](.+)[*_]$/.exec(morceau);
    if (!gras && !italique) return document.createTextNode(morceau);
    const el = document.createElement(gras ? 'b' : 'i');
    el.textContent = (gras ?? italique)![1];
    return el;
  });
}

/** Une table du texte du livre (`tableDuLivre`) : son titre, ses en-têtes et ses rangées. */
function tableDuTexte(table: NonNullable<ReturnType<typeof tableDuLivre>>): HTMLTableElement {
  const el = document.createElement('table');
  if (table.titre) el.createCaption().append(...enLigne(table.titre));
  const rangee = (cellules: string[], balise: 'th' | 'td') => {
    const tr = document.createElement('tr');
    for (const c of cellules) { const cellule = document.createElement(balise); cellule.append(...enLigne(c)); tr.append(cellule); }
    return tr;
  };
  el.createTHead().append(rangee(table.headers, 'th'));
  el.createTBody().append(...table.rows.map((r) => rangee(r, 'td')));
  return el;
}

/** Le texte du livre, verbatim, rendu : ses paragraphes, ses listes, ses tables, son gras et son italique (Markdown). */
export function texteDuLivre(texte: string): Node[] {
  return texte.split(/\n{2,}/).map((bloc) => {
    const lignes = bloc.split('\n');
    const table = tableDuLivre(bloc);
    if (table) return tableDuTexte(table);
    if (lignes.every((l) => /^\s*[-*] /.test(l))) {
      const ul = document.createElement('ul');
      for (const l of lignes) { const li = document.createElement('li'); li.append(...enLigne(l.replace(/^\s*[-*] /, ''))); ul.append(li); }
      return ul;
    }
    const p = document.createElement('p');
    lignes.forEach((l, i) => { if (i) p.append(document.createElement('br')); p.append(...enLigne(l.replace(/^#+\s*/, ''))); });
    return p;
  });
}
