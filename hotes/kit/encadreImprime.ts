/** La charte papier et Word de l'Atelier (7ce0a72a6, outils/atelier-pnj/template.html, SBI).
 *  Le presse-papiers emporte les styles avec le texte. MyEdO/game#5817, #5236 */
import type { EncadreImprime } from '../../src/hote/ficheDePnj';
import type { TableDuLivre } from '../../src/hote/texteDuLivre';
import { esc } from './kit';
import { enLigne } from './pages';

/** Les teintes du papier d'une fiche de PNJ, à l'écran, dans un dialogue, imprimée ou copiée. */
export const PAPIER = { fond: '#f5f6f1', encre: '#181b16', bord: '#bec3b8', filet: '#55594f', bandeau: '#daddd5' };

const STYLE = {
  box: `font-family:Georgia,serif;background:${PAPIER.fond};color:${PAPIER.encre};border:2px solid ${PAPIER.bord};padding:0;font-size:10.5pt;line-height:1.3`,
  h: 'font-size:15pt;font-weight:bold;text-align:center;text-transform:uppercase;letter-spacing:.02em;padding:6px 8px 0;margin:0',
  sub: 'font-style:italic;padding:0 8px',
  desc: 'font-style:italic;padding:2px 8px;margin:0',
  tab: 'border-collapse:collapse;width:100%;margin:6px 0 0',
  th: `border:1px solid ${PAPIER.filet};padding:2px 3px;font-weight:bold;text-align:center`,
  td: `border:1px solid ${PAPIER.filet};padding:2px 3px;text-align:center`,
  sh: `margin:0;padding:2px 8px;text-align:center;font-weight:bold;background:${PAPIER.bandeau};border-top:1px solid ${PAPIER.filet};border-bottom:1px solid ${PAPIER.filet}`,
  sec: 'padding:4px 8px',
  r: 'margin:2px 0',
  tt: 'border-collapse:collapse;margin:4px 0 4px 1.2em',
  sl: 'margin:1px 0 1px 1.2em',
  src: 'font-style:italic;font-size:8.5pt;padding:2px 8px 6px',
};

/** Une table du livre sur le papier : son titre, ses en-têtes, ses rangées. */
function tableImprimee({ titre, headers, rows }: TableDuLivre): string {
  const rangee = (cellules: readonly string[], balise: 'th' | 'td') => `<tr>${cellules.map((c) => `<${balise} style="${STYLE[balise]}">${enLigne(c)}</${balise}>`).join('')}</tr>`;
  return `<table style="${STYLE.tt}">${titre ? `<caption>${enLigne(titre)}</caption>` : ''}<thead>${rangee(headers, 'th')}</thead><tbody>${rows.map((r) => rangee(r, 'td')).join('')}</tbody></table>`;
}

/** Un encadré autonome, sans gestes ni aperçus. Les retours à la ligne du texte libre sont conservés. */
export function encadreImprime(f: EncadreImprime): string {
  const texte = (s: string) => esc(s).replace(/\r?\n/g, '<br>');
  const entete = `<h3 style="${STYLE.h}">${esc(f.nom)}</h3>` + f.sousTitres.map((s) => `<div style="${STYLE.sub}">${texte(s)}</div>`).join('')
    + (f.accroche ? `<p style="${STYLE.desc}">${texte(f.accroche)}</p>` : '');
  const titres = f.colonnes.map(([nom]) => `<th scope="col" style="${STYLE.th}">${esc(nom)}</th>`).join('');
  const valeurs = f.colonnes.map(([, v]) => `<td style="${STYLE.td}">${esc(v)}</td>`).join('');
  const tableau = `<table style="${STYLE.tab}"><thead><tr>${titres}</tr></thead><tbody><tr>${valeurs}</tr></tbody></table>`;
  const corps = f.rubriques.map(({ titre, lignes }) => {
    const contenu = lignes.map((l) => 'table' in l ? tableImprimee(l.table) : `<p style="${l.retrait ? STYLE.sl : STYLE.r}">${l.libelle ? `<b>${esc(l.libelle)} :</b> ` : ''}${texte(l.texte)}</p>`).join('');
    return `<p style="${STYLE.sh}">${esc(titre)}</p><div style="${STYLE.sec}">${contenu}</div>`;
  }).join('');
  const source = f.source ? `<div style="${STYLE.src}">${esc(f.source)}</div>` : '';
  return `<div data-primitive="encadreImprime" style="${STYLE.box}">${entete}${tableau}${corps}${source}</div>`;
}
