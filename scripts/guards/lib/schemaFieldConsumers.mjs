import * as ts from 'typescript/ast'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { SymbolFlags, TypeFlags } from 'typescript/sync'
import { programmeDesChamps } from './fieldConsumers.mjs'
import { membresDe } from './tsProgram.mjs'
import { estModule } from './importGraph.mjs'
import { listerArbre } from './lister.mjs'
import { RACINES_PRESENTES } from './racinesPresentes.mjs'
import { porteDeTousLesProjets } from './porteDesProjets.mjs'
import { estFichierVitest, estKitDeTest } from './fichierVitest.mjs'
import { enfantsDe } from '../../../src/data/schemas/grammaire/descente.ts'
import { SCHEMA_DEFS } from '../../../src/data/schemas/_registry.generated.ts'
import { DATASET_DE_L_ESPACE } from '../../../src/data/schemas/_cles-de-dataset.generated.ts'
import { CIBLES_DE_GRAMMAIRE } from './fieldConsumerTargets.mjs'
import { CLES_ENVELOPPE } from '../../../src/data/schemas/grammaire/document.ts'
import { classeDeProduit } from '../../../src/data/schemas/grammaire/produits.ts'
import { estDocumentARangees } from './documentARangees.mts'
import { creerProvenanceFs } from './provenanceFs.mjs'

const norm = p => p.replaceAll('\\', '/')
/** Les PORTES d'une table : un appel lit son champ du nœud JSON qu'il reçoit (et, par id de document, d'un
 *  fichier qui en porte plusieurs). `datasetDe` (`src/data/schemas/datasets.ts`) rend le nœud lui-même et `rangeesDe`
 *  (`src/data/schemas/rangees.ts`) son `entries`, au type dérivé du schéma ; `deDeTirageDe` (même module) lit `die`,
 *  et `deDeLaTableTiree` (`src/engine/tables.ts`) le `die` du nœud : tous deux rendent un `DeDeTable`,
 *  jamais une valeur JSON. Le type que rend une porte TYPE le nœud qu'elle lit (claim), ses champs compris. */
const PORTES = {
  datasetDe: { module: 'src/data/schemas/datasets.ts', champ: null, rendJson: true },
  rangeesDe: { module: 'src/data/schemas/rangees.ts', champ: 'entries', rendJson: true },
  deDeTirageDe: { module: 'src/data/schemas/rangees.ts', champ: 'die' },
  deDeLaTableTiree: { module: 'src/engine/tables.ts', champ: 'die' },
}
const parts = type => type?.isUnionType() || type?.isIntersectionType() ? membresDe(type).flatMap(parts) : type ? [type] : []
const step = (checker, types, key, node) => types.flatMap(type => parts(type).flatMap(t => {
  if (key === '[]') return checker.isArrayType(t) || checker.isTupleType(t) ? checker.getTypeArguments(t) : checker.getIndexInfosOfType(t).filter(i => i.keyType.flags & TypeFlags.NumberLike).map(i => i.valueType)
  if (key === '{}') {
    const indices = checker.getIndexInfosOfType(t)
    return indices.length ? indices.map(i => i.valueType) : checker.getPropertiesOfType(t).map(p => checker.getTypeOfSymbolAtLocation(p, node))
  }
  const prop = checker.getPropertyOfType(t, key)
  return prop && !prop.declarations.some(d => d.resolve().getSourceFile().fileName.endsWith('.json')) ? [checker.getTypeOfSymbolAtLocation(prop, node)] : []
}))

const estFonction = fn => !!fn && (ts.isArrowFunction(fn) || ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn))
const renduDe = fn => fn?.body && (ts.isBlock(fn.body) ? fn.body.statements.find(ts.isReturnStatement)?.expression : fn.body)
const rendJsonParse = fn => { const body = renduDe(fn); return !!body && ts.isCallExpression(body) && body.expression.getText() === 'JSON.parse' }
const nomLitteral = name => name && (ts.isIdentifier(name) || ts.isPrivateIdentifier(name) || ts.isStringLiteralLikeNode(name) || ts.isNumericLiteral(name)) ? name.text : null

const expandPath = path => path.reduce((paths, key) => paths.flatMap(p => (Array.isArray(key) ? key : [key]).map(k => [...p, k])), [[]])

/** La clé de donnée d'un enfant de schéma : son champ, `[]` ou `{}` ; `undefined` pour un enfant au même chemin de donnée
 *  (membre d'union, enveloppe, option). */
const cleDEnfant = e => e.cle ?? (e.segment === '[]' || e.segment === '{}' ? e.segment : undefined)

/** Le schéma au chemin de donnée de `departs` : les nœuds de ce chemin (eux et leurs enfants sans clé, à point fixe), et,
 *  par clé de donnée dans l'ordre de `enfantsDe`, les nœuds qu'elle atteint et si elle est un champ déclaré (et non un
 *  segment `[]` ou `{}`). Les enregistrements à clé libre (`{clé}`) ne se descendent pas. */
function auChemin(departs) {
  const noeuds = new Set(), pas = new Map()
  const visiter = noeud => {
    if (!noeud || noeuds.has(noeud)) return
    noeuds.add(noeud)
    for (const e of enfantsDe(noeud)) {
      if (e.segment === '{clé}') continue
      const cle = cleDEnfant(e)
      if (cle === undefined) { visiter(e.noeud); continue }
      const suite = pas.get(cle) ?? { departs: [], declare: false }
      suite.departs.push(e.noeud)
      suite.declare ||= e.cle !== undefined
      pas.set(cle, suite)
    }
  }
  for (const noeud of departs) visiter(noeud)
  return { noeuds, pas }
}

/** La JOINTURE des chargements : chaque accès, cast, annotation ou appel de `files` relié à un dataset
 *  de `definitions`, au `TypeChecker` de `session`. `claims` : les vues TS EXPLICITES d'un chemin du
 *  dataset (`{ file, path, type, node }`) ; `reads` : les chemins lus, relevés sauf `lectures: false`
 *  (les `claims` n'en dépendent pas). Partagée par la mesure des champs de schéma et par la dérivation
 *  des cibles de catalogue (`ciblesDeCatalogue`). */
function relierChargements(root, session, { files, definitions = SCHEMA_DEFS, lectures = true }) {
  const { program, checker } = session
  const claims = [], reads = [], unresolved = new Set()
  const typedOrigins = new Map()
  const fsOrigins = new Map()
  const isReadFile = node => {
    const sf = node.getSourceFile()
    if (!fsOrigins.has(sf)) fsOrigins.set(sf, creerProvenanceFs({ sourceFile: sf, checker, ts }))
    return fsOrigins.get(sf)(node)?.operation === 'readFileSync'
  }
  const retained = new Set(files.map(f => norm(resolve(f))))
  const dataFiles = new Set(definitions.map(d => d.file))
  const calls = new Map()
  for (const file of program.getSourceFileNames()) {
    if (!retained.has(norm(resolve(file)))) continue
    const collect = node => {
      if (ts.isCallExpression(node)) {
        const name = ts.isIdentifier(node.expression) ? node.expression.text : null
        if (name) { const sites = calls.get(name) ?? []; sites.push(node); calls.set(name, sites) }
      }
      node.forEachChild(collect)
    }
    collect(program.getSourceFile(file))
  }
  // Noms sous lesquels une porte peut être appelée : le sien, et ceux que lui donnent les `import`/`export
  // { … as … }` du Program, à point fixe. Un appel sous un autre nom ne la résout pas : le symbole n'est
  // demandé qu'aux appels qui portent l'un de ces noms.
  const nomCollection = 'collectionDuCatalogue'
  const nomsDeLaPorte = new Set([...Object.keys(PORTES), nomCollection])
  const nomBibliotheque = 'BIBLIOTHEQUE'
  const nomsBibliotheque = new Set([nomBibliotheque])
  const renommages = program.getSourceFileNames()
    .filter(file => !/\.d\.[cm]?ts$/.test(file))
    .map(file => program.getSourceFile(file)).filter(sf => !sf.isDeclarationFile).flatMap(sf => sf.statements)
    .flatMap(n => (ts.isImportDeclaration(n) ? n.importClause?.namedBindings?.elements : ts.isExportDeclaration(n) ? n.exportClause?.elements : undefined) ?? [])
    .flatMap(e => e.propertyName ? [[e.propertyName.text, e.name.text]] : [])
  for (const noms of [nomsDeLaPorte, nomsBibliotheque]) {
    for (let taille = -1; taille !== noms.size;) {
      taille = noms.size
      for (const [de, vers] of renommages) if (noms.has(de)) noms.add(vers)
    }
  }
  const resolvedSymbol = node => {
    const symbol = checker.getSymbolAtLocation(node)
    return symbol?.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
  }
  const datasetAt = (file, base = root) => {
    if (!file) return undefined
    const absolute = file.startsWith('file:') ? fileURLToPath(file) : resolve(base, file)
    const name = basename(absolute)
    return dataFiles.has(name) && norm(absolute) === norm(resolve(root, 'src/data', name)) ? name : undefined
  }
  const stringOf = (node, seen = new Set(), bindings = new Map()) => {
    if (!node || seen.has(node)) return undefined
    seen = new Set(seen).add(node)
    if (ts.isStringLiteralLikeNode(node)) return node.text
    if (ts.isIdentifier(node)) {
      const symbol = checker.getSymbolAtLocation(node)
      if (bindings.has(symbol)) return bindings.get(symbol)
      const d = symbol?.declarations?.[0]?.resolve()
      if (d?.initializer) return stringOf(d.initializer, seen, bindings)
    }
    if (node.getText() === 'import.meta.url') return pathToFileURL(node.getSourceFile().fileName).href
    if (ts.isNewExpression(node) && node.expression.getText() === 'URL') {
      const value = stringOf(node.arguments?.[0], seen, bindings)
      const base = stringOf(node.arguments?.[1], seen, bindings)
      if (value !== undefined && base !== undefined) return new URL(value, base).href
    }
    if (ts.isCallExpression(node)) {
      const name = node.expression.getText().split('.').at(-1)
      const values = node.arguments.map(a => stringOf(a, seen, bindings))
      if (values.every(v => v !== undefined)) {
        if (name === 'join') return join(...values)
        if (name === 'resolve') return resolve(...values)
        if (name === 'dirname') return dirname(values[0])
        if (name === 'fileURLToPath') return fileURLToPath(values[0])
      }
    }
    return undefined
  }
  const finiteKeys = node => {
    if (!node || !ts.isIdentifier(node)) return null
    const d = checker.getSymbolAtLocation(node)?.declarations?.[0]?.resolve()
    const loop = d && ts.isVariableDeclaration(d) && ts.isVariableDeclarationList(d.parent) && ts.isForOfStatement(d.parent.parent) ? d.parent.parent : null
    if (!loop || !ts.isArrayLiteralExpression(loop.expression)) return null
    const keys = loop.expression.elements.map(e => stringOf(e))
    return keys.length && keys.every(k => k !== undefined) ? [...new Set(keys)] : null
  }
  const functionOf = expr => {
    const declaration = checker.getSymbolAtLocation(expr)?.declarations?.[0]?.resolve()
    const fn = declaration?.initializer ?? declaration
    return estFonction(fn) ? fn : null
  }
  // Les noms des déclarations qui portent une fonction du Program rendant `JSON.parse(…)` (`null` : un nom non
  // littéral) : `functionOf` d'un identifiant ou d'un accès `x.nom` rend la déclaration de son symbole, qui porte ce nom.
  const nomsDesChargeurs = new Set()
  for (const file of program.getSourceFileNames()) {
    if (/\.d\.[cm]?ts$/.test(file)) continue
    const sf = program.getSourceFile(file)
    if (!sf.text.includes('JSON.parse')) continue
    const visiter = node => {
      if (estFonction(node) && rendJsonParse(node)) {
        if (node.parent?.initializer === node) nomsDesChargeurs.add(nomLitteral(node.parent.name))
        if (ts.isFunctionDeclaration(node) || (ts.isFunctionExpression(node) && node.name)) nomsDesChargeurs.add(nomLitteral(node.name))
      }
      node.forEachChild(visiter)
    }
    visiter(sf)
  }
  const chargeurPossible = callee => nomsDesChargeurs.has(null) || !(ts.isIdentifier(callee) || ts.isPropertyAccessExpression(callee))
    || nomsDesChargeurs.has(ts.isIdentifier(callee) ? callee.text : callee.name.text)
  const porteDuDocument = call => {
    const nom = !ts.isCallExpression(call) ? null : ts.isIdentifier(call.expression) ? call.expression.text : ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : null
    const fn = nomsDeLaPorte.has(nom) && resolvedSymbol(call.expression)?.declarations?.[0]?.resolve()
    if (!fn || !ts.isFunctionDeclaration(fn) || !fn.name) return null
    const module = norm(resolve(fn.getSourceFile().fileName))
    if (fn.name.text === nomCollection) {
      if (module !== norm(resolve(root, 'src/data/schemas/catalogue/catalogue.ts'))) return null
      const argument = call.arguments[0]
      const type = argument && checker.getTypeAtLocation(argument)
      const cle = type && (type.flags & TypeFlags.StringLiteral) ? type.value : undefined
      const dataset = cle && Object.values(DATASET_DE_L_ESPACE).find(d => d.cle === cle)
      if (!dataset || !dataFiles.has(dataset.fichier)) return null
      return { file: dataset.fichier, path: dataset.chemin.map(pas => 'champ' in pas ? pas.champ : '[]'), rendJson: true }
    }
    const porte = Object.hasOwn(PORTES, fn.name.text) ? PORTES[fn.name.text] : null
    if (!porte || module !== norm(resolve(root, porte.module))) return null
    const racine = origin(call.arguments[0])
    if (!racine) return null
    const champs = porte.champ === null ? [] : call.arguments.length > 1 ? ['[]', porte.champ] : [porte.champ]
    return { file: racine.file, path: [...racine.path, ...champs], rendJson: porte.rendJson === true }
  }
  // `garanti` (`src/lib/garanti.ts`) rend la valeur qu'il reçoit, ou lève : le nœud lu est son premier argument.
  const rendSonPremierArgument = call => {
    if (!ts.isIdentifier(call.expression) || call.expression.text !== 'garanti') return false
    const fn = resolvedSymbol(call.expression)?.declarations?.[0]?.resolve()
    return !!fn && ts.isFunctionDeclaration(fn) && norm(resolve(fn.getSourceFile().fileName)) === norm(resolve(root, 'src/lib/garanti.ts'))
  }
  // Les appels de chaque fonction nommée, leurs symboles demandés en un lot par nom.
  const appels = new Map()
  const appelsDe = name => {
    if (!appels.has(name)) {
      const duNom = calls.get(name.text) ?? []
      checker.getSymbolAtLocation(duNom.map(c => c.expression))
      const symbol = resolvedSymbol(name)
      appels.set(name, duNom.filter(c => resolvedSymbol(c.expression) === symbol))
    }
    return appels.get(name)
  }
  /** L'identifiant dont part la chaîne d'accès `node`, `null` sans lui. */
  const baseDe = node => {
    let n = node
    while (n && (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isAsExpression(n) || ts.isTypeAssertion(n) || ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n))) n = n.expression
    return n && ts.isIdentifier(n) ? n : null
  }
  /** Demande au `TypeChecker`, en un lot, ce que lira `origin` aux bases des expressions `noeuds` : leur symbole, et le
   *  type de celles qui nomment un paramètre dès qu'une vue typée est relevée (`typedOrigins`). */
  const demanderLesBases = noeuds => {
    const bases = [...new Set(noeuds.map(baseDe).filter(Boolean))]
    if (!bases.length) return
    const symboles = checker.getSymbolAtLocation(bases)
    if (typedOrigins.size === 0) return
    const parametres = bases.filter((_, i) => { const d = symboles[i]?.declarations?.[0]?.resolve(); return d && ts.isParameterDeclaration(d) })
    if (parametres.length) checker.getTypeAtLocation(parametres)
  }
  const originCache = new Map()
  const origin = (node, seen = new Set()) => {
    if (originCache.has(node)) return originCache.get(node)
    const result = originUncached(node, seen)
    originCache.set(node, result)
    return result
  }
  const originUncached = (node, seen = new Set()) => {
    if (!node || seen.has(node)) return null
    seen = new Set(seen).add(node)
    if (ts.isAsExpression(node) || ts.isTypeAssertion(node) || ts.isParenthesizedExpression(node) || ts.isNonNullExpression(node)) return origin(node.expression, seen)
    if (ts.isBinaryExpression(node) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind)) {
      const left = origin(node.left, seen), right = origin(node.right, seen)
      return left && right ? JSON.stringify(left) === JSON.stringify(right) ? left : null : left ?? right
    }
    if (ts.isIdentifier(node)) {
      const d = checker.getSymbolAtLocation(node)?.declarations?.[0]?.resolve()
      if (!d) return null
      if (ts.isImportClause(d)) {
        const spec = d.parent.moduleSpecifier?.text
        const file = spec?.endsWith('.json') && datasetAt(spec, dirname(node.getSourceFile().fileName))
        return file ? { file, path: [] } : null
      }
      if (d.initializer) return origin(d.initializer, seen)
      if (ts.isVariableDeclaration(d) && ts.isVariableDeclarationList(d.parent) && ts.isForOfStatement(d.parent.parent)) {
        const o = origin(d.parent.parent.expression, seen)
        return o && { ...o, path: [...o.path, '[]'] }
      }
      if (ts.isParameterDeclaration(d) && (ts.isArrowFunction(d.parent) || ts.isFunctionExpression(d.parent))) {
        const call = d.parent.parent
        if (ts.isCallExpression(call) && ts.isPropertyAccessExpression(call.expression) && ['map', 'flatMap', 'filter', 'find', 'forEach', 'some', 'every'].includes(call.expression.name.text) && d.parent.parameters[0] === d) {
          const o = origin(call.expression.expression, seen)
          return o && { ...o, path: [...o.path, '[]'] }
        }
      }
      if (ts.isParameterDeclaration(d)) {
        if (typedOrigins.size > 0) {
          const typed = typedOrigins.get(checker.getTypeAtLocation(node).id)
          if (typed) return typed
        }
        const fn = d.parent
        const name = fn.name ?? (ts.isVariableDeclaration(fn.parent) ? fn.parent.name : null)
        if (name && ts.isIdentifier(name)) {
          const index = fn.parameters.indexOf(d)
          const recus = appelsDe(name).map(c => c.arguments[index])
          demanderLesBases(recus)
          const origins = recus.map(argument => origin(argument, seen)).filter(Boolean)
          if (origins.length && origins.every(o => JSON.stringify(o) === JSON.stringify(origins[0]))) return origins[0]
        }
      }
      if (ts.isBindingElement(d)) {
        const o = origin(d.parent.parent.initializer, seen)
        const k = d.propertyName?.text ?? d.name.text
        return o && { ...o, path: [...o.path, k] }
      }
      return null
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      if (ts.isElementAccessExpression(node) && nomsBibliotheque.has(ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.text)) {
        const declaration = resolvedSymbol(node.expression)?.declarations?.[0]?.resolve()
        if (declaration && ts.isVariableDeclaration(declaration) && declaration.name.text === nomBibliotheque
          && norm(resolve(declaration.getSourceFile().fileName)) === norm(resolve(root, 'src/data/_racines-vivantes.generated.ts'))
          && declaration.initializer && ts.isObjectLiteralExpression(declaration.initializer)) {
          const type = checker.getTypeAtLocation(node.argumentExpression)
          if (!(type.flags & TypeFlags.StringLiteral)) return null
          const propriete = declaration.initializer.properties.find(p => ts.isPropertyAssignment(p) && nomLitteral(p.name) === type.value)
          return propriete ? origin(propriete.initializer, seen) : null
        }
      }
      if (ts.isElementAccessExpression(node) && ts.isStringLiteral(node.argumentExpression) && dataFiles.has(node.argumentExpression.text)) {
        const file = node.argumentExpression.text
        const type = checker.getTypeAtLocation(node.expression)
        const constituants = type.isUnionType() ? membresDe(type) : [type]
        if (constituants.every(t => {
          const propriete = checker.getPropertyOfType(t, file)
          return propriete?.declarations.length && propriete.declarations.every(d => {
            const champ = d.resolve()
            return ts.isPropertySignatureDeclaration(champ) && ts.isInterfaceDeclaration(champ.parent) && champ.parent.name.text === 'Catalogue'
              && norm(resolve(champ.getSourceFile().fileName)) === norm(resolve(root, 'src/data/schemas/_catalogue.generated.ts'))
          })
        })) return { file, path: [] }
      }
      const o = origin(node.expression, seen)
      if (!o) return null
      const key = ts.isPropertyAccessExpression(node) ? node.name.text : stringOf(node.argumentExpression) ?? finiteKeys(node.argumentExpression) ?? (ts.isNumericLiteral(node.argumentExpression) ? '[]' : '{}')
      return { ...o, path: [...o.path, key] }
    }
    if (ts.isArrayLiteralExpression(node) && node.elements.length === 1 && ts.isSpreadElement(node.elements[0])) return origin(node.elements[0].expression, seen)
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const name = node.expression.name.text
      if (['sort', 'filter', 'slice'].includes(name)) return origin(node.expression.expression, seen)
      if (name === 'map') {
        const callback = node.arguments[0]
        if (callback && ts.isArrowFunction(callback) && ts.isIdentifier(callback.body) && callback.parameters[0]?.name.text === callback.body.text) return origin(node.expression.expression, seen)
      }
      if (name === 'parse' && node.expression.expression.getText() === 'JSON') {
        const call = node.arguments[0]
        if (call && ts.isCallExpression(call) && isReadFile(call.expression)) {
          const file = stringOf(call.arguments[0])
          const dataset = datasetAt(file)
          if (dataset) return { file: dataset, path: [] }
          unresolved.add(`${relative(root, node.getSourceFile().fileName)}:${node.getSourceFile().getLineAndCharacterOfPosition(node.pos).line + 1}`)
        }
      }
    }
    if (ts.isCallExpression(node)) {
      const porte = porteDuDocument(node)
      if (porte) return porte.rendJson ? { file: porte.file, path: porte.path } : null
      if (rendSonPremierArgument(node)) return origin(node.arguments[0], seen)
      const fn = chargeurPossible(node.expression) ? functionOf(node.expression) : null
      if (rendJsonParse(fn)) {
        const load = renduDe(fn).arguments[0]
        if (load && ts.isCallExpression(load) && isReadFile(load.expression)) {
          const bindings = new Map(fn.parameters.map((p, i) => [checker.getSymbolAtLocation(p.name), stringOf(node.arguments[i])]))
          const file = datasetAt(stringOf(load.arguments[0], new Set(), bindings))
          if (file) return { file, path: [] }
        }
      }
    }
    return null
  }
    const scan = () => {
    for (const file of program.getSourceFileNames()) {
      if (!retained.has(norm(resolve(file)))) continue
      const sf = program.getSourceFile(file)
      // Toute chaîne d'accès lue remonte à son identifiant de base.
      if (lectures) {
        const lues = []
        const collect = node => {
          if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) && ts.isIdentifier(node.expression)) lues.push(node.expression)
          node.forEachChild(collect)
        }
        collect(sf)
        demanderLesBases(lues)
      }
      const visit = node => {
        if ((ts.isAsExpression(node) || ts.isTypeAssertion(node)) && node.type) {
          const o = origin(node.expression)
          if (o) claims.push({ ...o, type: checker.getTypeFromTypeNode(node.type), node })
        }
        if (ts.isVariableDeclaration(node) && node.type && node.initializer) {
          const o = origin(node.initializer)
          if (o) claims.push({ ...o, type: checker.getTypeFromTypeNode(node.type), node })
        }
        const porte = porteDuDocument(node)
        if (porte) {
          const lu = { file: porte.file, path: porte.path }
          claims.push({ ...lu, type: checker.getTypeAtLocation(node), node })
          reads.push(lu)
        }
        if (ts.isCallExpression(node) && node.typeArguments?.length) {
          const fn = functionOf(node.expression)
          const body = renduDe(fn)
          if (body && ts.isAsExpression(body) && ts.isIdentifier(body.expression)) {
            const index = fn.parameters.findIndex(p => ts.isIdentifier(p.name) && p.name.text === body.expression.text)
            const o = index >= 0 && origin(node.arguments[index])
            if (o) claims.push({ ...o, type: checker.getTypeAtLocation(node), node })
          }
        }
        if (lectures && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node))) {
          const o = origin(node)
          const write = ts.isBinaryExpression(node.parent) && node.parent.left === node && node.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken || ts.isDeleteExpression(node.parent)
          if (o && !write) reads.push(o)
        }
        if (lectures && ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
          const o = origin(node.parent.parent.initializer)
          if (o) reads.push({ ...o, path: [...o.path, node.propertyName?.text ?? node.name.text] })
        }
        node.forEachChild(visit)
      }
      visit(sf)
    }
    }
    scan()
    const addOrigin = (type, o, seen = new Set()) => {
      if (!type || seen.has(type)) return
      if (checker.getPropertiesOfType(type).some(p => p.declarations.some(d => d.resolve().getSourceFile().fileName.endsWith('.json')))) return
      seen = new Set(seen).add(type)
      if (!typedOrigins.has(type.id)) typedOrigins.set(type.id, o)
      else if (JSON.stringify(typedOrigins.get(type.id)) !== JSON.stringify(o)) typedOrigins.set(type.id, null)
      if (checker.isArrayType(type) || checker.isTupleType(type)) for (const element of checker.getTypeArguments(type)) addOrigin(element, { ...o, path: [...o.path, '[]'] }, seen)
      if (type.isUnionType() || type.isIntersectionType()) for (const member of membresDe(type)) addOrigin(member, o, seen)
    }
    for (const c of claims) addOrigin(c.type, { file: c.file, path: c.path })
    originCache.clear()
    scan()
  return { claims, reads, unresolved }
}

export function mesurerChampsDeSchema(root, { definitions = SCHEMA_DEFS, programme = null, fichiers = null } = {}) {
  const files = fichiers ?? [...RACINES_PRESENTES, 'scripts'].flatMap(dir => listerArbre(join(root, dir), {
    filtre: rel => estModule(rel) && (!estFichierVitest(rel) || /-guard\./.test(rel)) &&
      !estKitDeTest(rel) && !/(?:\/migrations\/|\/schemas\/(?!catalogue\/)|\/ops\/sondes\/|schemaFieldConsumers\.)/.test('/' + rel),
    porte: porteDeTousLesProjets,
  }).map(rel => join(root, dir, rel)))
  const session = programme ?? programmeDesChamps(root, files, { porte: porteDeTousLesProjets })
  const { program, checker } = session
  try {
    const { claims, reads, unresolved } = relierChargements(root, session, { files, definitions })
    const typeNomme = (home, name) => {
      const sf = program.getSourceFile(norm(resolve(root, home)))
      const decl = sf?.statements.find(n => (ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n)) && n.name.text === name)
      return decl && { type: checker.getTypeAtLocation(decl.name), node: decl }
    }
    const shared = new Map(CIBLES_DE_GRAMMAIRE.filter(t => t.schema).map(t => [t.schema, typeNomme(t.home, t.type)]).filter(([,t]) => t))
    // Le registre relie le fichier à son schéma. Seule une annotation explicite de sa sortie fournit
    // un contrat TypeScript ici, sans compter comme lecteur du document.
    const contrats = new Map()
    const registre = program.getSourceFile(norm(resolve(root, 'src/data/schemas/_registry.generated.ts')))
    for (const item of registre?.statements ?? []) {
      if (!ts.isImportDeclaration(item)) continue
      const liens = item.importClause?.namedBindings
      if (!liens || !ts.isNamedImports(liens)) continue
      const declarationImportee = nom => {
        const lien = liens.elements.find(lien => (lien.propertyName ?? lien.name).text === nom)
        const symbole = lien && checker.getSymbolAtLocation(lien.name)
        const decl = symbole && checker.getAliasedSymbol(symbole).declarations?.[0]?.resolve()
        return decl && ts.isVariableDeclaration(decl) ? decl : undefined
      }
      const fichier = declarationImportee('file')?.initializer
      const schema = declarationImportee('schema')
      if (!fichier || !ts.isStringLiteral(fichier) || !schema) continue
      const init = schema.initializer
      const annotation = schema.type ?? (init && ts.isSatisfiesExpression(init) ? init.type : undefined)
      if (!annotation) continue
      const sortie = checker.getPropertyOfType(checker.getTypeAtLocation(annotation), '_output')
      if (sortie) contrats.set(fichier.text, { path: [], type: checker.getTypeOfSymbolAtLocation(sortie, annotation), node: annotation })
    }
    const envelope = typeNomme('src/data/schemas/grammaire/document.ts', 'EnveloppeDocument')
    const variant = typeNomme('src/data/schemas/grammaire/valeurs.ts', 'Variant')
    const absent = [], counts = []
    // Le pas d'un type par une clé (`step`) : `getTypeOfSymbolAtLocation` sur un site qui n'est pas un identifiant rend le
    // type de la propriété quel que soit ce site ; il se demande une fois par type et par clé, au premier site du type.
    const sites = new Map()
    const vus = (types, site) => {
      for (const type of types) if (!sites.has(type.id)) sites.set(type.id, site)
      return types
    }
    const uniques = types => [...new Map(types.map(type => [type.id, type])).values()]
    const pasParType = new Map()
    const pasDe = (types, cle) => uniques(types.flatMap(type => {
      const question = `${type.id}|${cle}`
      if (!pasParType.has(question)) pasParType.set(question, vus(step(checker, [type], cle, sites.get(type.id)), sites.get(type.id)))
      return pasParType.get(question)
    }))
    const clesDEnveloppe = new Set(CLES_ENVELOPPE)
    const enveloppes = new Map()
    const enveloppeA = cle => {
      if (!envelope || !clesDEnveloppe.has(cle)) return []
      if (!enveloppes.has(cle)) enveloppes.set(cle, vus(step(checker, [envelope.type], cle, envelope.node).slice(0, 1), envelope.node))
      return enveloppes.get(cle)
    }
    let idSuivant = 0
    const ids = new WeakMap()
    const idDe = objet => {
      if (!ids.has(objet)) ids.set(objet, idSuivant++)
      return ids.get(objet)
    }
    const cleDesTypes = types => types.map(type => type.id).sort((x, y) => x - y).join(',')
    const branche = () => ({ enfants: new Map(), preuves: [], lu: false })
    // Le schéma au chemin de `departs`, lu une fois par suite de nœuds, et la clé de ses nœuds.
    const chemins = new Map()
    const cheminDe = departs => {
      const question = departs.map(noeud => noeud ? idDe(noeud) : '').join()
      if (!chemins.has(question)) {
        const ici = auChemin(departs)
        chemins.set(question, { ...ici, cle: [...ici.noeuds].map(idDe).sort((x, y) => x - y).join() })
      }
      return chemins.get(question)
    }
    // Les états sans vue ni lecture à leur chemin qu'un dataset sans champ absent a visités : leur descente, qui ne dépend
    // plus du dataset, n'en trouve aucun.
    const acquittes = new Set()
    for (const d of definitions) {
      // Les vues TS et les lectures du dataset, rattachées à leur chemin.
      const racine = branche()
      const brancheDe = chemin => chemin.reduce((b, cle) => b.enfants.get(cle) ?? b.enfants.set(cle, branche()).get(cle), racine)
      for (const preuve of claims) if (preuve.file === d.file && preuve.path.every(cle => typeof cle === 'string')) brancheDe(preuve.path).preuves.push(preuve)
      if (contrats.has(d.file)) racine.preuves.push(contrats.get(d.file))
      for (const lu of reads) if (lu.file === d.file) for (const chemin of expandPath(lu.path)) brancheDe(chemin).lu = true
      // La descente visite chaque ÉTAT une fois : la clé et les nœuds de schéma au chemin, la branche des vues et des
      // lectures, les types hérités des preuves (initiales, ou projetées par une variante), ceux de l'enveloppe au chemin, et
      // les types initiaux des deux chemins parents (base d'une projection de variante). Deux chemins au même état ont le
      // même verdict : un champ absent se nomme au premier chemin qui atteint son état.
      const etats = new Set(), sansBranche = []
      let declares = 0, manquants = 0
      const visiter = ({ departs, chemin, b, heritees, ancetres, declare, exactes }) => {
        const { noeuds, pas: suites, cle: noeudsVus } = cheminDe(departs)
        const etat = [noeudsVus, b ? idDe(b) : '', cleDesTypes(heritees.initiaux), cleDesTypes(heritees.projetes), cleDesTypes(exactes), ...ancetres.map(cleDesTypes), declare, chemin.at(-1)].join('|')
        if (etats.has(etat)) return
        etats.add(etat)
        if (declare) declares++
        if (!b) {
          if (acquittes.has(etat)) return
          sansBranche.push(etat)
        }
        // Typent le champ : une preuve au-delà de son rattachement, ou rattachée au chemin par existence (grammaire partagée,
        // enveloppe de document).
        let typant = heritees.initiaux.length > 0 || heritees.projetes.length > 0 || exactes.length > 0
        const initiaux = [...heritees.initiaux, ...exactes]
        for (const preuve of b?.preuves ?? []) initiaux.push(...vus([preuve.type], preuve.node))
        let variante = false, document = false
        for (const noeud of noeuds) {
          const commun = shared.get(noeud)
          if (commun) {
            initiaux.push(...vus([commun.type], commun.node))
            typant = true
          }
          const fabrique = classeDeProduit(noeud)?.fabrique
          if (variant && fabrique === 'variantOf') {
            initiaux.push(...vus([variant.type], variant.node))
            variante = true
          }
          if (fabrique === 'document') document = true
        }
        // Les projections d'une variante se lisent dans les types initiaux de sa base, deux pas plus haut.
        const projetes = variante ? [...heritees.projetes, ...(ancetres[0] ?? initiaux)] : heritees.projetes
        if (declare && !b?.lu && !typant) {
          absent.push(`${d.file}:${chemin.join('.').replaceAll('.[]', '[]').replaceAll('.{}', '{}')}`)
          manquants++
        }
        const suivants = [...ancetres, uniques(initiaux)].slice(-2)
        for (const [cle, suite] of suites) {
          visiter({
            departs: suite.departs, chemin: [...chemin, cle], b: b?.enfants.get(cle) ?? null,
            heritees: { initiaux: pasDe(initiaux, cle), projetes: pasDe(projetes, cle) },
            ancetres: suivants, declare: suite.declare, exactes: document ? enveloppeA(cle) : [],
          })
        }
      }
      visiter({ departs: [d.schema], chemin: [], b: racine, heritees: { initiaux: [], projetes: [] }, ancetres: [], declare: false, exactes: [] })
      if (!manquants) for (const etat of sansBranche) acquittes.add(etat)
      counts.push({ file: d.file, declares, absents: manquants })
    }
    return { absents: absent.sort(), datasets: counts, chargementsNonResolus: [...unresolved].sort() }
  } finally { if (!programme) session.dispose() }
}

const typesDuChemin = (checker, claim, path) => path.reduce((types, key) => [...new Set(step(checker, types, key, claim.node))], [claim.type])
const DECLARATIONS_NOMMEES = [ts.isInterfaceDeclaration, ts.isTypeAliasDeclaration, ts.isClassDeclaration]
const siteDe = (root, node) => `${norm(relative(root, node.getSourceFile().fileName))}:${node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1}`
const parUnites = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** La déclaration NOMMÉE du dépôt qui porte `type`, ou la raison structurelle de son absence. */
function natureDuType(root, type) {
  if (type.flags & TypeFlags.AnyOrUnknown) return { raison: `type \`${type.flags & TypeFlags.Any ? 'any' : 'unknown'}\`` }
  const decl = (type.getAliasSymbol() ?? type.getSymbol())?.declarations?.[0]?.resolve()
  if (!decl) return type.isUnionType() || type.isIntersectionType() ? { raison: `${type.isUnionType() ? 'union' : 'intersection'} anonyme`, composee: true } : { raison: 'type calculé sans déclaration' }
  if (!DECLARATIONS_NOMMEES.some(est => est(decl)) || !decl.name) return { raison: 'littéral anonyme `{…}`', anonyme: true }
  const home = norm(relative(root, decl.getSourceFile().fileName))
  if (home.startsWith('../') || home.includes('node_modules/')) return { raison: `type \`${decl.name.text}\` d'une bibliothèque` }
  return { decl, type: decl.name.text, home }
}

/** Les alias qui ADOPTENT une entrée dérivée (`type X = EntreeDe<typeof def>`, `DatasetDe` ou `RangeeDe`), par fichier
 *  de donnée du def (`export const file`) et par GENRE d'entrée (`RangeeDe` : la rangée ; sinon : le document) : le nom
 *  sous lequel le dépôt lit cette entrée. Deux alias du même genre : le premier en (module, position), quel que soit
 *  l'ordre du corpus. */
function aliasAdoptants(root, program, files) {
  const adoptants = new Map()
  for (const f of files) {
    const sf = program.getSourceFile(f)
    if (!sf) continue
    const defs = new Map(sf.statements.filter(ts.isImportDeclaration).flatMap(i => {
      const ns = i.importClause?.namedBindings
      return ns && ts.isNamespaceImport(ns) ? [[ns.name.text, resolve(dirname(sf.fileName), `${i.moduleSpecifier.text}.ts`)]] : []
    }))
    for (const n of sf.statements) {
      if (!ts.isTypeAliasDeclaration(n)) continue
      // Une entrée VIVANTE (`EntreeVivante<EntreeDe<…>>`, `src/data/schemas/datasets.ts`) adopte l'entrée qu'elle rouvre.
      const vivante = ts.isTypeReferenceNode(n.type) && n.type.typeName.getText() === 'EntreeVivante' ? n.type.typeArguments?.[0] : n.type
      if (!vivante || !ts.isTypeReferenceNode(vivante) || !['EntreeDe', 'DatasetDe', 'RangeeDe'].includes(vivante.typeName.getText())) continue
      const arg = vivante.typeArguments?.[0]
      const module = arg && ts.isTypeQueryNode(arg) ? defs.get(arg.exprName.getText()) : undefined
      const file = module && /^export const file = '([^']+)';$/m.exec(program.getSourceFile(module)?.text ?? '')?.[1]
      if (!file) continue
      const cle = `${file}#${vivante.typeName.getText() === 'RangeeDe' ? 'rangee' : 'entree'}`
      const candidat = { decl: n, type: n.name.text, home: norm(relative(root, sf.fileName)) }
      const tenant = adoptants.get(cle)
      if (!tenant || parUnites(candidat.home, tenant.home) < 0 || (candidat.home === tenant.home && n.getStart() < tenant.decl.getStart())) adoptants.set(cle, candidat)
    }
  }
  return adoptants
}

/** Les clés de donnée de `ici` (`auChemin`) par lesquelles passe au moins un champ déclaré. */
function clesVersUnChamp(ici) {
  const porteUnChamp = departs => {
    const vus = new Set()
    const chercher = noeud => {
      if (!noeud || vus.has(noeud)) return false
      vus.add(noeud)
      return enfantsDe(noeud).some(e => e.segment !== '{clé}' && (e.cle !== undefined || chercher(e.noeud)))
    }
    return departs.some(chercher)
  }
  return [...ici.pas].filter(([, suite]) => suite.declare || porteUnChamp(suite.departs)).map(([cle]) => cle)
}

/**
 * Les CIBLES de catalogue du rapport des consommateurs par champ, DÉRIVÉES de la jointure : pour chaque
 * def, le type que ses chargements donnent EXPLICITEMENT à son ENTRÉE (élément du tableau racine, valeur
 * d'un enregistrement racine, rangée d'un document à rangées, sinon la racine), domicilié au module qui le déclare, avec les clés de
 * l'entrée au schéma (`auChemin`, sceau `document()` descendu). Un type atteint par plusieurs defs
 * est UNE cible, à l'union de leurs clés. Un def dont aucun chargement ne nomme l'entrée SORT avec la
 * raison mesurée. Ordre total : cibles par `(home, position)`, sorties par `file`.
 */
export function ciblesDeCatalogue(root, session, files, definitions = SCHEMA_DEFS) {
  const { checker } = session
  const { claims } = relierChargements(root, session, { files, definitions, lectures: false })
  const adoptants = aliasAdoptants(root, session.program, files)
  const cibles = new Map(), sorties = []
  for (const d of [...definitions].sort((a, b) => parUnites(a.file, b.file))) {
    // L'ENTRÉE d'un document à rangées est sa rangée (`documentARangees.mts`, #3012).
    const aRangees = estDocumentARangees(d.schema, d.famille)
    const entree = []
    let ici = auChemin([d.schema])
    const avancer = cle => {
      ici = auChemin(ici.pas.get(cle)?.departs ?? [])
      entree.push(cle)
    }
    if (aRangees) for (const cle of ['entries', '[]']) avancer(cle)
    // L'entrée descend tant que tout champ déclaré au-delà passe par un même segment `[]` ou `{}`.
    for (let vers = clesVersUnChamp(ici); vers.length === 1 && ['[]', '{}'].includes(vers[0]); vers = clesVersUnChamp(ici)) avancer(vers[0])
    const cles = [...ici.pas].filter(([, suite]) => suite.declare).map(([cle]) => cle)
    const duDataset = claims.filter(c => c.file === d.file)
    const vues = duDataset.filter(c => c.path.length <= entree.length && c.path.every((k, i) => entree[i] === k))
    // Une entrée DÉRIVÉE n'a pas de déclaration propre — instanciation d'alias générique (`DatasetDuDocument`), ou
    // union des cas d'une charge par discriminant : elle se nomme par l'alias du dépôt qui l'adopte.
    // La RANGÉE d'un document à rangées est le nœud nommé `rangee` de son def : son littéral anonyme se nomme
    // de même par l'alias `RangeeDe` qui l'adopte.
    const derivee = n => n.decl ? n.decl.typeParameters?.length > 0 : n.composee || (aRangees && n.anonyme)
    const adoptee = n => !derivee(n) ? n : adoptants.get(`${d.file}#${aRangees ? 'rangee' : 'entree'}`) ?? (n.decl ? { raison: 'type dérivé sans alias qui l’adopte (`EntreeDe`/`DatasetDe`/`RangeeDe`)' } : n)
    const natures = vues.flatMap(c => typesDuChemin(checker, c, entree.slice(c.path.length)).map(t => ({ ...adoptee(natureDuType(root, t)), site: siteDe(root, c.node) })))
    for (const n of natures.filter(n => n.decl)) {
      const cle = `${n.home}#${n.type}`
      const cible = cibles.get(cle) ?? { type: n.type, home: n.home, position: n.decl.getStart(), cles: [], files: [] }
      cible.cles = [...new Set([...cible.cles, ...cles])]
      if (!cible.files.includes(d.file)) cible.files.push(d.file)
      cibles.set(cle, cible)
    }
    if (natures.some(n => n.decl)) continue
    const raisons = natures.length
      ? natures.map(n => `${n.raison} au chargement ${n.site}`)
      : duDataset.length
        ? [`aucune vue typée de l'entrée — vues de sous-chemins seulement : ${[...new Set(duDataset.map(c => `\`${c.path.join('.').replaceAll('.[]', '[]')}\` (${siteDe(root, c.node)})`))].sort(parUnites).join(', ')}`]
        : ['aucun chargement typé (cast, annotation ou porte `datasetDe`/`rangeesDe`)']
    sorties.push({ file: d.file, raison: [...new Set(raisons)].sort(parUnites).join(' ; ') })
  }
  return {
    cibles: [...cibles.values()].sort((a, b) => parUnites(a.home, b.home) || a.position - b.position).map(({ type, home, cles, files }) => ({ type, home, cles, files })),
    sorties,
  }
}
