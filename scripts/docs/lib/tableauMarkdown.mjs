// La table Markdown des docs générés et des catalogues des projets : son en-tête, sa ligne de séparation, puis une
// ligne par rangée de cellules ; et le libellé `nom (id)` d'une entrée de catalogue.

/** La table Markdown d'en-tête `entete` et de rangées `lignes`, chacune ses cellules dans l'ordre de l'en-tête.
 *  @param {readonly string[]} entete @param {readonly (readonly string[])[]} lignes */
export const tableauMarkdown = (entete, lignes) =>
  [`| ${entete.join(' | ')} |`, `|${entete.map(() => '---').join('|')}|`, ...lignes.map((l) => `| ${l.join(' | ')} |`)].join('\n')

/** Le libellé d'une entrée de catalogue : son nom, puis son id entre parenthèses. @param {string} nom @param {string} id */
export const nomEtId = (nom, id) => `${nom} (${id})`
