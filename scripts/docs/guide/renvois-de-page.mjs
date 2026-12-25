// Les renvois d'un livre à ses pages, ou à celles d'un autre : le guide a ses liens, et les pages changent d'une édition à l'autre.
const BLANC = String.raw`[\s\u00a0]`
const PAGE = String.raw`(?<![\p{L}\d])(?:pages?|pp?\.?)${BLANC}?\d+(?:${BLANC}?(?:[-–,]|et|and|à|to|ou)${BLANC}?\d+)*(?!\d)`
const LIVRE_NOMME = String.raw`(?:(?:Compagnon de )?(?:WFJDR|WFRP)|Livre d(?:e |['’])(?:Règles|Base|aventure)|Compagnon(?: de \p{Lu}[^.,;()|\n]*)?|sourcebook)`
const LIVRE = String.raw`(?:[*_]+\p{Lu}[^*_|\n]*[*_]+|${LIVRE_NOMME})`
/** « , comme décrit à la page 181 de **WFJDR** », « **WFJDR**, page 341 », « voir page 90 du Compagnon ». */
const RENVOI = String.raw`(?:${BLANC}qui se trouve(?:nt)?(?= ))?(?:,?${BLANC}(?:comme|as|ainsi que)(?: (?:décrit|indiqué|expliqué|détaillé|described|detailed|explained)e?s?)?(?: dans)?)?[,;]?${BLANC}*(?:(?:[Vv]oir|[Ss]ee|cf\.?)${BLANC}+)?(?:(?:en|à|de|du|des|aux?|dans|sur|on|at|in|from)${BLANC}+)?(?:(?:la|les|le|the)${BLANC}+)?(?:${LIVRE},?${BLANC}*)?${PAGE}(?:${BLANC}+(?:de|du|des|of|in|d['’])${BLANC}*(?:(?:la|le|the)${BLANC}+|l['’])?${LIVRE})?`
const DIT = '(?:décrite?s?|fournie?s?|expliquée?s?|détaillée?s?|listée?s?|présentée?s?)'
const ORDRE = String.raw`(?:[Cc]onsulte[zr]|[Rr](?:eporte|éfère|efére|éfére)[zr]?[- ]vous|[Rr]efer to)`
/** Une phrase qui n'est là que pour renvoyer : son verbe renvoie, ou la page est son sujet. */
const PHRASE_VIDE = new RegExp([
  String.raw`^(?:Pour|Dans|En|Si|For|If)[^.]*${ORDRE}(?![\p{L}])[^.]*${PAGE}`,
  String.raw`^[*_]*(?:${ORDRE}|Voir|See)(?![\p{L}]).*${PAGE}`,
  String.raw`^(?:La|Les|The) ${PAGE}`,
  String.raw`(?:sont|est|are|is) (?:${DIT}|described|found|given)(?: (?:à|en|dans|aux?|on|in))? ?(?:la |les |the )?${PAGE}[^.]{0,40}$`,
  String.raw`(?<!qui )se trouve(?:nt)?(?: au ${LIVRE})? (?:à la|aux?|en) ${PAGE}[^.]{0,40}$`,
  String.raw`(?:trouvere?z|can be found)(?![\p{L}])[^.]*${PAGE}[^.]{0,40}$`,
].join('|'), 'u')
const PARENTHESE = new RegExp(String.raw`${BLANC}*\(([^()]*(?:\([^()]*\)[^()]*)*)\)`, 'gu')
const PARENTHESE_VIDE = new RegExp(String.raw`^(?:[,;:\s]|(?:voir|see|cf\.?|et|and|page|for more details|${LIVRE_NOMME})(?![\p{L}]))*$`, 'iu')
const ANNONCE = new RegExp(String.raw`(?:^|[;,] ?)(?:voir|see|${ORDRE})(?![\p{L}])[^()]*(?:pour (?:plus|en savoir|y|connaître|les|des)|for )`, 'iu')
const UNE_PAGE = new RegExp(PAGE, 'u')
const DIT_AILLEURS = new RegExp(String.raw`(?<!(?:comme|que) )(${DIT}) (?:(?:à|dans) la|aux?|en|à) ${PAGE}(?: (?:de|du) ${LIVRE})?`, 'gu')
const LE_RENVOI = new RegExp(RENVOI, 'gu')

const dePhrase = (phrase) => {
  const nue = phrase.replace(/[.!?…]+\s*$/, '')
  if (!UNE_PAGE.test(nue)) return phrase
  if (PHRASE_VIDE.test(nue.trim())) return /, mais /.test(nue) ? `${nue.slice(0, nue.lastIndexOf(', mais '))}.` : ''
  return phrase.replace(DIT_AILLEURS, '$1 dans le livre').replace(LE_RENVOI, '')
}

/** @param {string} md un texte en Markdown @returns {string} le même, sans ses renvois à des pages. PURE. */
export function sansPages(md) {
  if (!UNE_PAGE.test(md)) return md
  const horsParentheses = md.replace(PARENTHESE, (lue, dedans) => {
    if (!UNE_PAGE.test(dedans)) return lue
    const reste = dedans.replace(LE_RENVOI, '').replace(/^[\s,;]+|[\s,;]+$/g, '')
    return ANNONCE.test(dedans) || PARENTHESE_VIDE.test(reste.replace(/[*_]/g, '')) ? '' : ` (${reste})`
  })
  return horsParentheses.split(/(\n+|(?<=[^\s.]{3}[.!?…:]\**)[ \u00a0]+(?=[*_«"]*\p{Lu})|(?<=\|)|(?=\|))/u)
    .map((part) => dePhrase(part)).join('')
    .replace(/[ \u00a0]+(?=[.,)])/g, '').replace(/ {2,}/g, ' ').trim()
}
