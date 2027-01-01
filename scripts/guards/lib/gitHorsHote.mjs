// GIT HORS DE L'HÔTE (`gitPorte.mjs` et `git/`) — la garde de l'invariant d'en-tête de `gitPorte.mjs` : « l'hôte UNIQUE de la
// forme d'union et des commandes git que les portes […] exécutent » (#1806).
//
// LE PÉRIMÈTRE est un fait du dépôt, pas une liste, et il a deux faces :
//   · les sources SUIVIES sous les trois dossiers d'où une porte s'exécute — `scripts/hooks` (hooks
//     Claude Code, `.claude/settings.json`), `scripts/git-hooks` (hooks git, `core.hooksPath`) et
//     `scripts/guards` (leur bibliothèque) : une porte qui n'importe pas l'hôte y est prise ;
//   · toute source suivie qui IMPORTE l'hôte : elle compose ses lectures, elle lit donc git par lui
//     seul (`scripts/ops/publier.mjs`).
// Hors instruments Vitest (`estFichierVitest` : une suite FORGE des dépôts, un banc n'est pas une porte), hors kits de test (`estKitDeTest`)
// et hors l'hôte lui-même. Un module neuf y entre en naissant, ou en important l'hôte.
//
// LES TESTS DE `scripts/` (`estFichierVitest`, sources suivies) : le `lanceur` seul y est un site. Leur
// git passe par le module de banc (`BANC`), qui capture le stderr d'un échec et pose
// `envDeDepotForge()` (#2155) ; leurs `forme` et `decoupe` sont des arguments de banc, pas des lectures.
// Hors de cette face : les tests Vitest de `src/`, et tout module non-test hors du périmètre ci-dessus.
//
// CE QUE `lanceur` NE VOIT PAS : un exécutable passé par VARIABLE (`spawnSync(GIT, …)`,
// `spawnSync(commande, …)`) ou tiré d'un argv en tableau (`spawnSync(cmd[0], …)`) — le motif lit le
// littéral `git`, pas une valeur. Sites vivants de cette forme : les espions injectés à la couture
// `spawn` de l'hôte (`depotDe(…, { spawn })`), dans `gitPorte.test.mjs` et `gitPorte-ecriture.test.mjs` (`lireEnLot`, `commitDe`, refus d'une
// borne ou d'un chemin avant git) et `publier-contexte.test.mjs` (git en panne à la lecture des compteurs). Ils relaient le binaire que l'HÔTE leur passe pour observer ses argv : c'est
// la couture `spawn` qu'ils testent, et la fermer interdirait ce test. La garde ne les ferme donc pas ;
// une résolution de valeur (variable → `'git'`) lui demanderait une analyse de flux qu'elle n'a pas.
//
// QUATRE FORMES, chacune un site :
//   · `commande` — un import de `git/commande.mjs`, la commande brute que l'hôte se réserve ;
//   · `lanceur`  — un appel dont le premier argument est l'exécutable `git` (`execFileSync('git', …)`,
//     `run('git', …)`), ou un `exec`/`execSync` dont la ligne de commande commence par `git ` : git
//     lancé sans l'hôte ;
//   · `decoupe`  — un `split` sur NUL hors lecture de donnée FS prouvée ;
//     une origine inconnue est refusée ;
//   · `forme`    — une option qui produit des CHEMINS (`--name-only`, `--name-status`, `--numstat`,
//     `ls-files`, `ls-tree`, `-z`) : une QUESTION de l'hôte la fixe elle-même, aucun appelant ne l'écrit.
//     Un élément d'une TABLE n'est pas un site : `const <nom> = new Set([…])` non exportée, `Set` global, chaque
//     référence à `<nom>` — un `export { <nom> }` et une propriété raccourcie `{ <nom> }` compris — étant un appel
//     `<nom>.has(…)` ; une CLÉ chaîne d'un `{…}` lu par indexation seule, `{…}[x]` ou `const <nom>` aux mêmes conditions (`elementsDeTables`).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INDEX } from './git/reperes.mjs'
import { depotDe } from './gitPorte.mjs'
import { fichiersDuGrep, listerImage } from './git/images.mjs'
import { estFichierVitest, estKitDeTest } from './fichierVitest.mjs'
import { analyserCorpus, typescript } from './dialecte.mjs'
import { estModule } from './importGraph.mjs'
import { porteDeTousLesProjets } from './porteDesProjets.mjs'
import { creerProvenanceFs } from './provenanceFs.mjs'

/** L'arbre lu par défaut : celui où VIT ce module. */
export const RACINE = fileURLToPath(new URL('../../..', import.meta.url))

/** Les dossiers d'où une porte s'exécute. */
export const DOSSIERS_DES_PORTES = Object.freeze(['scripts/guards', 'scripts/hooks', 'scripts/git-hooks'])

/** L'hôte : `gitPorte.mjs` et les modules de `git/`, seuls à lancer git et à découper ses sorties. PUR.
 *  @param {string} rel chemin POSIX relatif */
export const estDeLHote = (rel) => rel === 'scripts/guards/lib/gitPorte.mjs' || rel.startsWith('scripts/guards/lib/git/')

const COMMANDE = /(['"`])[^'"`\n]*\bgit\/commande\.mjs\1/g
const LANCEUR = /[\w$]\s*\(\s*(['"`])git\1|\bexec(?:Sync)?\(\s*(['"`])git\s/g
const CANDIDAT_DECOUPE = /\bsplit\s*\(\s*(['"`])(?:\\0|\\x00|\\u0000)\1/
const FORME = /(['"`])(--name-only|--name-status|--numstat|ls-files|ls-tree|-z)\1/g

/** Un import statique de l'hôte (`-E` de `git grep`). */
export const IMPORT_DE_L_HOTE = "from[[:space:]]+['\"][^'\"]*(gitPorte|/git/[a-z]+)\\.mjs['\"]"

/** Les sources du périmètre, chemins POSIX relatifs, triés. */
export function sourcesDesPortes(racine = RACINE) {
  const depot = depotDe(racine, { porte: porteDeTousLesProjets })
  const sources = [...listerImage(depot, INDEX, ...DOSSIERS_DES_PORTES), ...fichiersDuGrep(depot, [], IMPORT_DE_L_HOTE, [])]
  return [...new Set(sources)].filter((f) => estModule(f) && !estFichierVitest(f) && !estKitDeTest(f) && !estDeLHote(f)).sort()
}

/** Le texte sans ses commentaires, longueurs conservées (les index restent ceux de la source). */
const sansCommentaires = (texte) =>
  texte.replace(/\/\*[\s\S]*?\*\/|(^|[^:\\])\/\/[^\n]*/g, (m) => m.replace(/[^\n]/g, ' '))

/**
 * Les sites d'une source où git se lit hors de l'hôte. PURE.
 * @param {string} chemin @param {string} texte
 * @returns {{ chemin: string, ligne: number, forme: 'commande'|'lanceur'|'decoupe'|'forme', extrait: string }[]}
 */
export function sitesHorsHote(chemin, texte) {
  const code = sansCommentaires(texte)
  const ligneDe = (i) => code.slice(0, i).split('\n').length
  const lignes = texte.split('\n')
  const sites = []
  const noter = (forme, i) => sites.push({ chemin, ligne: ligneDe(i), forme, extrait: lignes[ligneDe(i) - 1].trim().slice(0, 120) })
  for (const m of code.matchAll(COMMANDE)) noter('commande', m.index)
  for (const m of code.matchAll(LANCEUR)) noter('lanceur', m.index)
  if (CANDIDAT_DECOUPE.test(code)) for (const { sourceFile, diagnostics, checker } of analyserCorpus([{ rel: chemin, text: texte }])) {
    const ts = typescript()
    if (!sourceFile || diagnostics.length) throw new Error(`sitesHorsHote : syntaxe indéterminée pour ${chemin} : ${diagnostics.map(d => d.text).join('; ')}`)
    const provenance = creerProvenanceFs({ sourceFile, checker, ts })
    const parcourir = (n, visiter) => { visiter(n); n.forEachChild(c => parcourir(c, visiter)) }
    const donneeFichier = n => {
      if (!n) return false
      if (ts.isParenthesizedExpression(n) || ts.isAwaitExpression(n)) return donneeFichier(n.expression)
      if (ts.isCallExpression(n)) {
        const operation = provenance(n.expression)?.operation
        if (operation === 'readFileSync' || operation === 'readFile') return true
        return ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'toString' && donneeFichier(n.expression.expression)
      }
      return false
    }
    parcourir(sourceFile, n => {
      if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'split') return
      const separateur = n.arguments[0]
      if (!separateur || !ts.isStringLiteralLikeNode(separateur) || separateur.text !== '\0') return
      if (!donneeFichier(n.expression.expression)) noter('decoupe', n.expression.name.getStart(sourceFile))
    })
  }
  const formes = [...code.matchAll(FORME)]
  const tables = formes.length ? elementsDeTables(chemin, texte) : new Set()
  for (const m of formes) if (!tables.has(m.index)) noter('forme', m.index)
  return sites.sort((a, b) => a.ligne - b.ligne)
}

/** Les positions des littéraux chaîne éléments d'une TABLE, consultée seulement, sous deux formes :
 *  · `const <nom> = new Set([…])` non exportée, `Set` n'ayant aucune déclaration hors d'un `.d.ts`, dont chaque référence
 *    est un appel `<nom>.has(…)` : ses éléments chaînes ;
 *  · un littéral `{…}` indexé sur-le-champ en lecture (`{…}[x]`), ou `const <nom> = {…}` non exportée dont chaque référence
 *    est une lecture `<nom>[x]` : les CLÉS chaînes de ses `PropertyAssignment`, ses valeurs restant des sites.
 *  La valeur d'une propriété raccourcie (`getShorthandAssignmentValueSymbol`) et la cible locale d'un `export { <nom> }`
 *  (`getExportSpecifierLocalTargetSymbol`) sont des références. */
function elementsDeTables(chemin, texte) {
  const ts = typescript()
  const positions = new Set()
  for (const { sourceFile, diagnostics, checker } of analyserCorpus([{ rel: chemin, text: texte }])) {
    if (!sourceFile || diagnostics.length) throw new Error(`sitesHorsHote : syntaxe indéterminée pour ${chemin} : ${diagnostics.map(d => d.text).join('; ')}`)
    const global = (id) => (checker.getSymbolAtLocation(id)?.declarations ?? []).every((d) => /\.d\.[cm]?ts$/.test(d.path))
    const references = new Map()
    const parcourir = (n, visiter) => { visiter(n); n.forEachChild((c) => parcourir(c, visiter)) }
    parcourir(sourceFile, (n) => {
      if (!ts.isIdentifier(n)) return
      const symbole = ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n ? checker.getShorthandAssignmentValueSymbol(n.parent)
        : ts.isExportSpecifier(n.parent) ? checker.getExportSpecifierLocalTargetSymbol(n.parent)
          : checker.getSymbolAtLocation(n)
      if (symbole) references.set(symbole, [...(references.get(symbole) ?? []), n])
    })
    const consulteeSeulement = (nom, consultation) => (references.get(checker.getSymbolAtLocation(nom)) ?? []).every((r) => r === nom || consultation(r))
    const parSet = (r) => ts.isPropertyAccessExpression(r.parent) && r.parent.expression === r && r.parent.name.text === 'has' && ts.isCallExpression(r.parent.parent) && r.parent.parent.expression === r.parent
    const exterieur = (n) => ts.isParenthesizedExpression(n.parent) ? exterieur(n.parent) : n
    const ecrit = (n) => {
      const e = exterieur(n), p = e.parent
      return (ts.isBinaryExpression(p) && p.left === e && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment)
        || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken))
        || ts.isDeleteExpression(p)
    }
    const parIndex = (r) => { const e = exterieur(r), p = e.parent; return ts.isElementAccessExpression(p) && p.expression === e && !ecrit(p) }
    const cles = (objet) => { for (const p of objet.properties) if (ts.isPropertyAssignment(p) && ts.isStringLiteral(p.name)) positions.add(p.name.getStart(sourceFile)) }
    parcourir(sourceFile, (n) => {
      if (ts.isObjectLiteralExpression(n) && parIndex(n)) return cles(n)
      if (!ts.isVariableDeclaration(n) || !ts.isIdentifier(n.name) || !/^const\b/.test(n.parent.getText(sourceFile))) return
      if ((n.parent.parent.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return
      const table = n.initializer
      if (table && ts.isObjectLiteralExpression(table) && consulteeSeulement(n.name, parIndex)) return cles(table)
      if (!table || !ts.isNewExpression(table) || !ts.isIdentifier(table.expression) || table.expression.text !== 'Set' || !global(table.expression)) return
      if (!table.arguments?.[0] || !ts.isArrayLiteralExpression(table.arguments[0]) || !consulteeSeulement(n.name, parSet)) return
      for (const e of table.arguments[0].elements) if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) positions.add(e.getStart(sourceFile))
    })
  }
  return positions
}

/** Le module de banc : le lanceur git des tests de `scripts/`, hors du périmètre des portes. */
export const BANC = 'scripts/test/gitDeBanc.mjs'

/** Les tests suivis de `scripts/`, chemins POSIX relatifs, triés. */
export function testsDeScripts(racine = RACINE) {
  return listerImage(depotDe(racine), INDEX, 'scripts').filter((f) => estModule(f) && estFichierVitest(f)).sort()
}

/** Les sites du périmètre, lus sur le disque de `racine` (ou par `lire`) : toutes les formes dans les
 *  portes, le `lanceur` dans les tests de `scripts/`. */
export function sitesDuDepot(racine = RACINE, { lister = sourcesDesPortes, listerTests = testsDeScripts, lire = (rel) => readFileSync(join(racine, rel), 'utf8') } = {}) {
  const portes = lister(racine).flatMap((rel) => sitesHorsHote(rel, lire(rel) ?? ''))
  const tests = listerTests(racine).flatMap((rel) => sitesHorsHote(rel, lire(rel) ?? '').filter((s) => s.forme === 'lanceur'))
  return [...portes, ...tests]
}
