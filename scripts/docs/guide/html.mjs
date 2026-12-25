// Le Markdown d'une règle en HTML, pour toutes les pages du guide.
import { sansPages } from './renvois-de-page.mjs'
export const echappe = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
/** Un nombre de pistoles en toutes lettres. */
export const enPistoles = (n) => `${n} pistole${Number(n) > 1 ? 's' : ''}`
/** Le Markdown d'une phrase en HTML ; « 18/– » s'écrit en pistoles. */
export const phrase = (t) => echappe(sansPages(t))
  .replace(/^(?:\\\*)+\s*/, '') // l'étoile d'une note, seule en tête
  .replaceAll('\\*', '&#42;')
  .replace(/(?<![\d/])(\d+)\/–/g, (_, n) => enPistoles(n))
  .replace(/(?<!\*)\*([^*\n]+)\*\*([^*\n]+)\*(?!\*)/g, '*$1$2*')
  .replace(/\*\*\*([^*]+)\*\*\*/g, '<b>$1</b>')
  .replace(/\*\*(.+?)\*\*(?!\*)/gs, '<b>$1</b>')
  .replace(/(?<![\p{L}\d])([*_])(\S(?:.*?\S)?)\1(?![\p{L}\d])/gsu, '<i>$2</i>')

export function tableHtml(md) {
  const lignes = md.split('\n').map((l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim()))
    .filter((cellules) => !cellules.every((c) => /^:?-+:?$/.test(c)))
  const rangee = (cellules, i) => `<tr>${cellules.map((c) => (i ? `<td>${phrase(c.replace(/^(\d+)–(\d+)$/, '$1\u2060–\u2060$2'))}</td>` : `<th>${phrase(c)}</th>`)).join('')}</tr>`
  return `<div class="tw"><table>${lignes.map(rangee).join('')}</table></div>`
}

/** Le jet d'une rangée : « 1d100 11–20 », « 05 ou moins », « ≤−65 », « 96 et plus », « 146+ », « 00 » pour 100. PURE. */
export function jetDe(cellule) {
  const [, de, plage] = /^(?:(\d*d\d+) )?(.*)$/s.exec(cellule.trim())
  const m = /^(≤)?([−-]?\d+)(?:(?: à |\s*[-–]\s*)([−-]?\d+)|( ou moins)|(\+| et plus| ou plus))?$/.exec(plage)
  if (!m) return null
  const nombre = (t) => (/^0+$/.test(t) ? 100 : Number(t.replace('−', '-')))
  return { de, plage, min: m[1] || m[4] ? -9999 : nombre(m[2]), max: m[5] ? 9999 : m[1] ? Number(m[2].replace('−', '-')) : nombre(m[3] ?? m[2]) }
}

/** Une table dont chaque rangée commence par son jet, sous un champ qui n'en garde que la rangée du jet. Une cellule est déjà en HTML. */
export function tableATirer(rangees, titres = []) {
  const jets = rangees.map(([cellule]) => jetDe(cellule))
  if (!rangees.length || jets.some((j) => !j)) return null
  const de = jets.find((j) => j.de)?.de
  return `<input class="tirage" type="text" inputmode="numeric" placeholder="Ton jet${de ? ` (${de})` : ''}" aria-label="Ton jet"><div class="tw"><table>${titres.some(Boolean) ? `<tr>${titres.map((t) => `<th>${t}</th>`).join('')}</tr>` : ''}${rangees.map(([, ...cellules], i) =>
    `<tr data-de="${jets[i].min}" data-a="${jets[i].max}"><td><b>${echappe(jets[i].plage)}</b></td>${cellules.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`
}
