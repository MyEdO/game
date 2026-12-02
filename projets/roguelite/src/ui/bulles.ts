/**
 * Ce que le roguelite donne aux survols du kit (`hotes/kit/survols`) : le glossaire des abréviations du livre, en bulle
 * au survol (`gloserDans`), et le rendu du texte du livre dans un aperçu (`texteDuLivre`).
 */
import { estLigneDeTable, parseTable } from '../noyau';
import { gloserAvec } from '../../../../hotes/kit/survols';

/** Le sens des abréviations du livre que l'interface affiche, en bulle au survol. */
const GLOSSAIRE: Record<string, string> = {
  BF: 'Bonus de Force', BE: 'Bonus d’Endurance', PA: 'Points d’Armure', PB: 'Points de Blessures', DR: 'Degrés de Réussite',
  CC: 'Capacité de Combat', CT: 'Capacité de Tir', Ag: 'Agilité', Dex: 'Dextérité', Int: 'Intelligence', FM: 'Force Mentale',
  Soc: 'Sociabilité', PX: 'Points d’Expérience', CO: 'Couronnes d’or', 'Enc.': 'Encombrement',
};

/** Pose sa bulle sur chaque abréviation du glossaire dans les textes d'une racine. */
export const gloserDans = gloserAvec(GLOSSAIRE);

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

/** Une table du texte du livre (`parseTable`) : son titre, ses en-têtes et ses rangées. */
function tableDuTexte(table: NonNullable<ReturnType<typeof parseTable>>): HTMLTableElement {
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
    const table = lignes.every(estLigneDeTable) ? parseTable(bloc) : null;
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
