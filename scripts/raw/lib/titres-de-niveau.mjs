// TITRE DE NIVEAU DE CARRIÈRE d'un livre extrait (#5341) : `<Nom> – <Métal> <N>`, un seul style
// imprimé par livre, que l'extraction a rendu sous plusieurs formes. Feuillet PUR ; ses consommateurs
// partagent UNE définition — la réparation (`scripts/raw/reparer-titres-de-niveau.mjs`) et la famille
// `titre-de-niveau` de la garde de format (`scripts/raw/check-source-format.mjs`).
//
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »

/** Marque de titre de la forme canonique. */
export const MARQUE = '####'

const ANCRES = '((?:<span [^>]*>\\s*</span>)*)'
const TITRE = '([^*]*?\\S\\s*[–—-]\\s*(?:Bronze|Argent|Or|Brass|Silver|Gold)\\s+\\d+)'
const TETE = `^${ANCRES}(?:#{1,6}\\s+)?${ANCRES}(?:(h|<sup>h</sup>)\\s*)?${ANCRES}`
/** Titre seul : la ligne entière est le titre en gras, sous sa tête. */
const SEUL = new RegExp(`${TETE}\\*\\*${TITRE}\\*\\*\\s*$`)
/** Titre SOUDÉ : le gras ouvre sur le titre et se poursuit d'une suite (`**T Compétences :** …`). */
const SOUDE = new RegExp(`${TETE}\\*\\*${TITRE}\\s+([^*]+)\\*\\*(.*)$`)

/**
 * Lecture d'une ligne qui porte un titre de niveau de carrière, ou `null`. PURE.
 * @param {string} ligne
 * @returns {{ ancres: string, glyphe: boolean, titre: string, suite: string | null } | null}
 */
export function lireTitreDeNiveau(ligne) {
  const m = SEUL.exec(ligne) ?? SOUDE.exec(ligne)
  if (!m) return null
  const [, a1, a2, glyphe, a3, titre, suite, reste] = m
  return { ancres: a1 + a2 + a3, glyphe: glyphe != null, titre, suite: suite == null ? null : `**${suite}**${reste}` }
}

/** La forme canonique d'un titre lu : `#### <ancres>[h ]**<titre>**`, suivie, pour un titre soudé,
 *  d'une ligne vide et de sa suite. PURE. */
export function formeCanonique({ ancres, glyphe, titre, suite }) {
  const tete = `${MARQUE} ${ancres}${glyphe ? 'h ' : ''}**${titre}**`
  return suite == null ? [tete] : [tete, '', suite]
}

/**
 * Les titres de niveau d'un texte, chacun avec sa forme canonique et s'il en est un SITE (sa ligne
 * n'est pas déjà cette forme). PURE.
 * @returns {{ ligne: number, texte: string, canonique: string[], site: boolean }[]}
 */
export function titresDeNiveau(texte) {
  const out = []
  texte.split('\n').forEach((l, i) => {
    const lu = lireTitreDeNiveau(l)
    if (!lu) return
    const canonique = formeCanonique(lu)
    out.push({ ligne: i + 1, texte: l, canonique, site: canonique.length !== 1 || canonique[0] !== l })
  })
  return out
}

/** Les SITES d'un texte : ses titres de niveau hors forme canonique. PURE. */
export const sitesDeTitresDeNiveau = (texte) => titresDeNiveau(texte).filter((t) => t.site)
