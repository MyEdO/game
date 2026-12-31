// VOLETS DE LA PORTE DES COMPTES (#2705, #3021) : ce que juge `refusDesComptes` (`scripts/guards/lib/corpusDesComptes.mts`),
// déclaré UNE fois ici — le nom d'un volet, l'identité d'un site, son compte, la CIBLE qui solde une naissance ou une
// hausse, et le juge propre d'un PLANCHER (`refus`). Chaque volet se mesure sur le CODE seul (defs, grammaire, `OP_DEFS`,
// `Source/`) : ajouter ou retirer une donnée n'en fait bouger aucun (#2995). La dette que seule la donnée révèle n'est pas
// ici : elle s'inventorie dans `scripts/guards/lib/inventaireDeDette.mts`.
import { analyserTexte, typescript } from './dialecte.mjs'
import { SEPARATEUR_DE_REMEDE, cleDeSite } from './stock.mjs'
import { SOURCE_FORMAT } from '../../raw/check-source-format.mjs'
import { PORTEURS } from './porteursDesComptes.mjs'

const siteDeRedeclaration = (r) => `${r.def} | ${r.champ} | ${r.concept} | ${r.signature} | ${r.statut} | ${r.commun}`

/** Les redéclarations de l'AST des defs (`scannerRedeclarations`), comptées par identité. */
function redeclarationsComptees(redeclarations) {
  const parSite = new Map()
  for (const { def, fichier, champ, concept, signature, statut, commun } of redeclarations) {
    const e = { def, fichier, champ, concept, signature, statut, commun }
    const k = siteDeRedeclaration(e)
    parSite.set(k, { ...e, occurrences: (parSite.get(k)?.occurrences ?? 0) + 1 })
  }
  return [...parSite.values()]
}

/** Redéclarations de formes partagées, mesurées par site sur l'AST des defs. */
export const STRUCTURES_REDECLARATIONS = Object.freeze({
  porteur: PORTEURS.STRUCTURES,
  nom: 'STRUCTURES_REDECLARATIONS',
  site: siteDeRedeclaration,
  nombre: (e) => e.occurrences,
  cible: (_cle, r) => `Migrer : composer ${r.commun ? `\`${r.commun}\`` : 'le nœud commun'} de la grammaire (src/data/schemas/grammaire/) au lieu de le re-taper.`,
  mesure: redeclarationsComptees,
})

/** Le motif d'un site de `DETTE_OPS` dont le payload n'est pas typé (`OPS_NON_TYPEES`). */
export const MOTIF_NON_TYPEE = 'non typée'
/** Le motif d'un site de `DETTE_OPS` dont la clé `cle` du payload est une feuille `idDe` À PLAT (`refsAPlat`). */
export const motifAPlat = (cle) => `à plat:${cle}`

/** Le volet DETTE_OPS : un site par op de `OPS_NON_TYPEES` et un par couple (op, clé) de `refsAPlat(OP_DEFS)`,
 *  mesurés par `sitesDeDetteDOps` (`corpusDesComptes.mts`). */
export const DETTE_OPS = Object.freeze({
  nom: 'DETTE_OPS',
  site: (o) => `${o.op} | ${o.motif}`,
  nombre: () => 1,
  cible: (_cle, o) => (o.motif === MOTIF_NON_TYPEE
    ? 'Typer le payload de l’op dans `OP_DEFS` et la retirer d’`OPS_NON_TYPEES` (src/data/schemas/grammaire/mecanique/regimes.ts).'
    : 'Emboîter la référence du payload (`skill: {id, spec}`, `OP_DEFS`, src/data/schemas/grammaire/mecanique/opsRecursives.ts).'),
})

const cibleDeFeuille = () =>
  'Rendre au chemin sa feuille `idDe` : une référence se pose par la fabrique (`ref`/`refs`/`specRef`/`pick`, src/data/schemas/grammaire/ref.ts), jamais en chaîne nue.'

/**
 * Le PLANCHER FEUILLES_D_ID : chaque chemin de schéma de document et son état (`cheminsDeDocument`,
 * `cheminsDeSchema.mts`). Il TIENT ses chemins `idDe` ; il CÈDE quand un chemin `idDe` à la base est encore un chemin du
 * schéma de la tête et n'y est plus `idDe` (`libre` ou `ferme`) : une alternative d'union qui admet une valeur libre rend
 * son chemin `libre` (`admisDe`). Un chemin né, disparu ou gagné ne cède rien. Règle CONSERVATRICE : ajouter sous un
 * chemin `idDe` une alternative, même légitime, qui admet une valeur libre refuse ; aucune ligne de message ne l'admet,
 * seul un renommage du chemin passe. Une baisse de son DÉTECTEUR se justifie par `FAUX-POSITIF:`
 * (`baissesDuDetecteur`, `corpusDesComptes.mts`).
 */
export const FEUILLES_D_ID = Object.freeze({
  nom: 'FEUILLES_D_ID',
  site: cleDeSite,
  nombre: () => 1,
  cible: cibleDeFeuille,
  plancher: Object.freeze({
    tient: (e) => e.etat === 'idDe',
    cede: (avant, apres) => {
      const tete = new Map(apres.map((e) => [cleDeSite(e), e]))
      return avant.filter((e) => e.etat === 'idDe' && tete.has(cleDeSite(e)) && tete.get(cleDeSite(e)).etat !== 'idDe')
        .map((e) => `${cleDeSite(e)}${SEPARATEUR_DE_REMEDE}feuille \`idDe\` RELÂCHÉE : le chemin n’est plus \`idDe\` à la tête (\`${tete.get(cleDeSite(e)).etat}\`). ${cibleDeFeuille()} Aucune ligne de message ne l’admet.`)
    },
  }),
})

/** Volets jugés par `jugerLesComptes` dans `scripts/guards/lib/corpusDesComptes.mts`. */
export const SOUS_LA_PORTE = Object.freeze([
  STRUCTURES_REDECLARATIONS, DETTE_OPS, FEUILLES_D_ID, SOURCE_FORMAT,
])

/** Une HISTOIRE de compte écrite en commentaire d'un stock, transition (`a → b`) ou delta signé (`+N :`,
 *  `+N (#M) :`) : le compte vit dans l'entrée, son histoire dans git. */
export const HISTOIRE_DE_COMPTE = /\d+\s*(?:→|->)\s*\d+|(?<![\w.])[+−-]\d+\s*(?:\(#\d+\)\s*)?:/

/**
 * Les commentaires du tableau exporté `nom` de `texte` qui racontent un compte (`HISTOIRE_DE_COMPTE`), avec
 * leur ligne (1-based) : tout commentaire entre les crochets du tableau littéral. PURE.
 * @param {string} texte @param {string} nom @param {string} rel @returns {{ ligne: number, commentaire: string }[]}
 */
export function histoiresDeCompte(texte, nom, rel) {
  const ts = typescript()
  const { sourceFile: sf } = analyserTexte({ rel, text: texte })
  const tableau = sf.statements.filter((s) => ts.isVariableStatement(s)).flatMap((s) => [...s.declarationList.declarations])
    .find((d) => ts.isIdentifier(d.name) && d.name.text === nom)?.initializer
  if (!tableau || !ts.isArrayLiteralExpression(tableau)) return []
  const vus = new Map()
  for (const debut of [...tableau.elements.map((e) => e.pos), tableau.elements.end])
    for (const r of [...(ts.getTrailingCommentRanges(texte, debut) ?? []), ...(ts.getLeadingCommentRanges(texte, debut) ?? [])]) vus.set(r.pos, texte.slice(r.pos, r.end))
  const out = []
  for (const [pos, commentaire] of [...vus].sort(([a], [b]) => a - b))
    if (HISTOIRE_DE_COMPTE.test(commentaire)) out.push({ ligne: sf.getLineAndCharacterOfPosition(pos).line + 1, commentaire })
  return out
}
