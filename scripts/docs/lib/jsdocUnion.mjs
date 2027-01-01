import { ast, analyserCorpus } from '../../guards/lib/dialecte.mjs';
import { contexteImports, estAppelDeclare } from '../../guards/lib/liaisonsDuProgramme.mjs';
// Socle PARTAGÉ des générateurs de doc « vocabulaire » (#298bis) : lecture d'une union discriminée
// TypeScript par AST (jamais de regex sur les accolades, les unions imbriquent
// des littéraux d'objet et des intersections) et extraction du JSDoc de chaque membre. Consommé par
// scripts/docs/build-effects.mjs (union `effectSchema` de src/data/schemas/defs-scenes/effets.ts) et
// scripts/docs/build-vocabulaire.mjs (unions `GameOp` de src/engine/ops.ts,
// `Condition`/`Flow` de src/engine/flowCore.ts, schémas `effectTriggerSchema`/`effectTargetingSchema` de
// src/data/schemas/grammaire/mecanique/declencheurs.ts par `readSchemaUnionMembers`).
import * as ts from 'typescript/ast'
import { TypeFlags, SymbolFlags } from 'typescript/sync'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VIRTUAL_ROOT, virtualProgram, repoProgram, libererSessions } from '../../guards/lib/tsProgram.mjs'

/** Abréviations FR à ne PAS prendre pour une fin de phrase (« ex. », « l. », « p. »… — sinon un
 *  « (ex. » tronque le rôle en pleine parenthèse ouverte). */
export const ABBR = new Set(['ex', 'cf', 'l', 'p', 'ch', 'art', 'etc', 'n', 'vs', 'c'])

/** 1re phrase d'un corps de JSDoc déjà aplati, abréviations FR exclues des coupures. */
export function firstSentence(body) {
  const re = /\.(?=\s|$)/g
  let m
  while ((m = re.exec(body))) {
    const before = body.slice(0, m.index)
    const word = (before.match(/([A-Za-zÀ-ÿ]+)$/) ?? [])[1]?.toLowerCase()
    if (word && ABBR.has(word)) continue
    return body.slice(0, m.index + 1)
  }
  return body
}

// eslint-disable-next-line no-irregular-whitespace
/** Corps APLATI du DERNIER bloc `/** … *​/` d'un fragment de source (`null` si aucun). */
export function jsdocBody(between) {
  const matches = [...between.matchAll(/\/\*\*[\s\S]*?\*\//g)]
  if (!matches.length) return null
  return matches[matches.length - 1][0]
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 1re phrase du dernier JSDoc d'un fragment (rôle affiché en table). */
export function jsdocRole(between) {
  const body = jsdocBody(between)
  return body == null ? null : firstSentence(body)
}

/** Charge un fichier source et rend `{ text, sf }`. */
export function loadSource(path, sourceFile) {
  const text = readFileSync(path, 'utf8')
  return { text, sf: sourceFile ?? ast({ rel: path, text: text }) }
}

/** Alias de type NOMMÉ d'un fichier (fail-fast : un vocabulaire renommé doit casser bruyamment). */
export function findAlias(sf, name, tool, path) {
  let found
  sf.forEachChild((node) => {
    if (ts.isTypeAliasDeclaration(node) && node.name.text === name) found = node
  })
  if (!found) {
    console.error(`${tool} — type alias « ${name} » introuvable dans ${path}`)
    process.exit(1)
  }
  return found
}

/** JSDoc porté par la DÉCLARATION d'alias elle-même (préambule du vocabulaire), corps aplati —
 *  lu dans la trivia de tête de la déclaration (`getFullStart` → `getStart`). */
export function aliasDoc(text, alias, sf) {
  return jsdocBody(text.slice(alias.getFullStart(), alias.getStart(sf)))
}

/** Le champ est-il une EXCLUSION (`champ?: never`) — l'interdit d'un membre d'union exclusive, jamais
 *  un champ qu'il porte ? */
function estExclusion(prop) {
  return prop.type?.kind === ts.SyntaxKind.NeverKeyword
}

/**
 * Membres d'une union discriminée, avec leur JSDoc.
 * `discriminant` : nom de la propriété littérale qui NOMME le membre (`type`, `op`, `kind`).
 * Options :
 *  - `allowLiterals` : un membre `'foo'` (littéral de chaîne) est accepté et nommé `foo` ;
 *  - `fallbackRole`  : rôle attribué à un membre qui est une simple RÉFÉRENCE de type sans JSDoc.
 * Rend `[{ name, fieldGroups, role }]` — les formes en double (même `name`) sont FUSIONNÉES,
 * `fieldGroups` accumulant chaque forme.
 */
export function readUnionMembers(sf, text, alias, discriminant, tool, opts = {}) {
  const union = alias.type
  if (!ts.isUnionTypeNode(union)) {
    console.error(`${tool} — « ${alias.name.text} » n'est pas une union`)
    process.exit(1)
  }

  const readTypeLiteral = (member, prevEnd) => {
    let name = null
    const fields = []
    for (const prop of member.members) {
      if (!ts.isPropertySignatureDeclaration(prop)) continue
      const pname = prop.name.getText(sf)
      if (pname === discriminant && prop.type && ts.isLiteralTypeNode(prop.type) && ts.isStringLiteral(prop.type.literal)) {
        name = prop.type.literal.text
        continue
      }
      if (estExclusion(prop)) continue
      fields.push(pname + (prop.postfixToken?.kind === ts.SyntaxKind.QuestionToken ? '?' : ''))
    }
    if (!name) {
      if (opts.allowLiterals && fields.length) return { name: `{ ${fields[0]} … }`, fields: fields.slice(1) }
      console.error(`${tool} — membre de l'union sans propriété « ${discriminant} » littérale (autour de ${text.slice(prevEnd, prevEnd + 40)}…)`)
      process.exit(1)
    }
    return { name, fields }
  }

  const rows = []
  let prevEnd = union.types.pos
  for (const member of union.types) {
    const between = text.slice(prevEnd, member.getStart(sf))
    const role = jsdocRole(between)
    const inner = ts.isParenthesizedTypeNode(member) ? member.type : member
    if (ts.isIntersectionTypeNode(inner)) {
      // `({ type: '…'; … } & Spec)` : le littéral porte le discriminant, les autres membres (référence
      // de type) sont notés en champ « spread » `...Nom`.
      const literal = inner.types.find((t) => ts.isTypeLiteralNode(t))
      if (!literal) {
        console.error(`${tool} — intersection sans littéral discriminant (autour de ${text.slice(prevEnd, prevEnd + 40)}…)`)
        process.exit(1)
      }
      const { name, fields } = readTypeLiteral(literal, prevEnd)
      for (const t of inner.types) {
        if (t === literal) continue
        if (ts.isTypeReferenceNode(t)) fields.push(`...${t.typeName.getText(sf)}`)
      }
      rows.push({ name, fieldGroups: [fields], role })
    } else if (ts.isTypeLiteralNode(inner)) {
      const { name, fields } = readTypeLiteral(inner, prevEnd)
      rows.push({ name, fieldGroups: [fields], role })
    } else if (opts.allowLiterals && ts.isLiteralTypeNode(inner) && ts.isStringLiteral(inner.literal)) {
      rows.push({ name: inner.literal.text, fieldGroups: [], role })
    } else if (ts.isTypeReferenceNode(inner)) {
      rows.push({ name: inner.typeName.getText(sf), fieldGroups: [], role: role ?? opts.fallbackRole ?? null })
    } else {
      console.error(`${tool} — membre d'union non supporté (kind ${ts.SyntaxKind[member.kind]})`)
      process.exit(1)
    }
    prevEnd = member.getEnd()
  }

  // Fusion des formes en double (ex. `setTime` : `phase` OU `hour`+`minute?` ; `rollTable` : `entries`
  // INLINE OU `tableId`) en UNE ligne.
  const merged = []
  const byName = new Map()
  for (const r of rows) {
    if (byName.has(r.name)) {
      const existing = byName.get(r.name)
      existing.fieldGroups.push(...r.fieldGroups)
      if (!existing.role && r.role) existing.role = r.role
    } else {
      const copy = { name: r.name, fieldGroups: [...r.fieldGroups], role: r.role }
      byName.set(r.name, copy)
      merged.push(copy)
    }
  }
  return { rows: merged, rawCount: union.types.length }
}

/** Rendu des champs d'une ligne : formes séparées par ` \| ` (échappé pour la table Markdown). */
export function renderFields(fieldGroups) {
  const nonEmpty = fieldGroups.filter((g) => g.length)
  if (!nonEmpty.length) return '—'
  return nonEmpty.map((g) => g.map((f) => `\`${f}\``).join(', ')).join(' \\| ')
}

// ── Lecture d'une union discriminée exprimée en SCHÉMAS zod ──────────────────────────────────────
// Même contrat que `readUnionMembers` (rendre `[{ name, fieldGroups, role }]` dans l'ordre de
// l'union), mais la source est un `z.discriminatedUnion('type', [ …identifiants… ])` dont chaque
// membre est un `export const xSchema = z.strictObject({ … })` porteur de son JSDoc.

/** Les appels qui rendent leur premier argument, métadonnée posée : la forme zod est celle de cet argument. */
const DECORATEURS_ZOD = {
  'src/data/schemas/grammaire/meta.ts': ['nommerChamps', 'nommerNoeud'],
  'src/data/schemas/grammaire/raffinement.ts': ['affinerAvecCatalogues'],
  'src/data/schemas/grammaire/interne/produits.ts': ['marquerProduit'],
  'src/data/schemas/grammaire/valeurs/objets.ts': ['avecApparenceDObjetDonne'],
}

/** Déballe `z.lazy(() => X)`, `X.superRefine(…)`, `X.optional()`… jusqu'à l'appel `z.strictObject`. */
function decorateursZod(sf, checker, chemin) {
  const contexte = contexteImports(sf, checker)
  const appels = new Set()
  const visiter = (node) => {
    if (ts.isCallExpression(node) && estAppelDeclare(node, sf, DECORATEURS_ZOD, contexte)) appels.add(`${node.pos}:${node.end}`)
    node.forEachChild(visiter)
  }
  visiter(sf)
  const normaliser = nom => {
    const absolu = path.resolve(nom).replaceAll('\\', '/')
    return process.platform === 'win32' ? absolu.toLowerCase() : absolu
  }
  const fichiers = new Set([normaliser(sf.fileName), normaliser(path.resolve(VIRTUAL_ROOT, chemin))])
  return { has: node => {
    const source = node.getSourceFile()
    return source.text === sf.text && fichiers.has(normaliser(source.fileName)) && appels.has(`${node.pos}:${node.end}`)
  } }
}

/** Les décorateurs du fichier `chemin`, au texte `text`. */
function decorateursDuFichier(chemin, text) {
  const [decorateurs] = Array.from(analyserCorpus([{ rel: chemin, text }]), ({ sourceFile, checker }) => decorateursZod(sourceFile, checker, chemin))
  return decorateurs
}

export function noyauZod(node, entree) {
  if (ts.isArrowFunction(node)) return noyauZod(node.body, entree)
  if (ts.isParenthesizedExpression(node)) return noyauZod(node.expression, entree)
  if (ts.isCallExpression(node)) {
    if (entree?.decorateursZod.has(node)) return noyauZod(node.arguments[0], entree)
    const cible = node.expression
    if (ts.isPropertyAccessExpression(cible)) {
      const membre = cible.name.text
      if (membre === 'lazy') return noyauZod(node.arguments[0], entree)
      if (membre === 'strictObject' || membre === 'object' || membre === 'looseObject' || membre === 'discriminatedUnion') return node
      return noyauZod(cible.expression, entree) // .superRefine(…), .optional(), .refine(…)
    }
  }
  return node
}

// eslint-disable-next-line no-irregular-whitespace
/** Le membre est-il OPTIONNEL ? (`…​.optional()` quelque part dans la chaîne d'appels). */
export function estOptionnel(node, entree) {
  let n = node
  if (ts.isParenthesizedExpression(n)) return estOptionnel(n.expression, entree)
  while (ts.isCallExpression(n)) {
    if (entree?.decorateursZod.has(n)) return estOptionnel(n.arguments[0], entree)
    const cible = n.expression
    if (!ts.isPropertyAccessExpression(cible)) break
    if (cible.name.text === 'optional') return true
    n = cible.expression
  }
  return false
}

/** Index `nom → { statement, sf, text }` des `export const NOM = …` de plusieurs fichiers. */
export function indexerConstantes(fichiers) {
  const index = new Map()
  for (const { fichier: { rel: chemin, text }, sourceFile: sf, checker } of analyserCorpus(fichiers.map((chemin) => ({ rel: chemin, text: readFileSync(chemin, 'utf8') })))) {
    const decorateurs = decorateursZod(sf, checker, chemin)
    sf.forEachChild((node) => {
      if (!ts.isVariableStatement(node)) return
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) index.set(d.name.text, { statement: node, decl: d, sf, text, chemin, decorateursZod: decorateurs })
      }
    })
  }
  const root = fileURLToPath(new URL('../../../', import.meta.url))
  const candidat = entree => {
    const liaisons = new Map()
    entree.sf.forEachChild(node => {
      if (!ts.isImportDeclaration(node) || !node.importClause || node.importClause.isTypeOnly || !ts.isStringLiteral(node.moduleSpecifier) || node.moduleSpecifier.text === 'zod') return
      const spec = node.moduleSpecifier.text
      const cible = path.resolve(path.dirname(path.resolve(entree.chemin)), spec).replace(/\.(?:m?js|m?ts)$/, '').toLowerCase()
      const decorateurs = spec.startsWith('.') ? Object.entries(DECORATEURS_ZOD).find(([rel]) => cible === path.join(root, rel.replace(/\.ts$/, '')).toLowerCase())?.[1] : undefined
      const bindings = node.importClause.namedBindings
      if (bindings && ts.isNamedImports(bindings)) for (const e of bindings.elements) {
        if (!e.isTypeOnly && !decorateurs?.includes(e.propertyName?.text ?? e.name.text)) liaisons.set(e.name.text, [])
      }
      else if (bindings && ts.isNamespaceImport(bindings)) liaisons.set(bindings.name.text, decorateurs ?? [])
      if (node.importClause.name) liaisons.set(node.importClause.name.text, [])
    })
    let trouve = false
    const visiter = node => {
      if (ts.isCallExpression(node)) {
        let cible = node.expression
        const membre = ts.isPropertyAccessExpression(cible) ? cible.name.text : undefined
        while (ts.isPropertyAccessExpression(cible)) cible = cible.expression
        if (ts.isIdentifier(cible) && liaisons.has(cible.text) && !liaisons.get(cible.text).includes(membre)) trouve = true
      }
      if (!trouve) node.forEachChild(visiter)
    }
    visiter(entree.sf)
    return trouve
  }
  if (![...index.values()].some(candidat)) return index
  const textes = Object.fromEntries([...index.values()].map(e => [e.chemin, e.text]))
  let session
  const erreurs = []
  try {
    session = repoProgram(root, () => fichiers.map(f => path.resolve(f)), textes)
    const parFichier = new Map()
    for (const entree of index.values()) {
      if (!parFichier.has(entree.chemin)) {
        const source = session.program.getSourceFile(path.resolve(entree.chemin))
        if (!source) throw new Error(`indexerConstantes — source sémantique absente : ${entree.chemin}`)
        const contexte = contexteImports(source, session.checker)
        const formes = new Map()
        const composition = node => {
          if (ts.isParenthesizedExpression(node)) return composition(node.expression)
          if (!ts.isCallExpression(node)) return null
          let symbole = session.checker.getSymbolAtLocation(ts.isPropertyAccessExpression(node.expression) ? node.expression.name : node.expression)
          while (symbole?.flags & SymbolFlags.Alias) symbole = session.checker.getAliasedSymbol(symbole)
          const declaration = symbole?.valueDeclaration?.resolve()
          if (declaration && ts.isFunctionDeclaration(declaration) && declaration.name?.text === 'proseNommee' && path.relative(root, declaration.getSourceFile().fileName).replaceAll('\\', '/') === 'src/data/schemas/grammaire/prose.ts') return node
          if (ts.isPropertyAccessExpression(node.expression)) return composition(node.expression.expression)
          if (estAppelDeclare(node, source, DECORATEURS_ZOD, contexte)) return composition(node.arguments[0])
          return null
        }
        const visiter = node => {
          const canon = composition(node)
          if (canon) {
            const type = session.checker.getTypeAtLocation(node)
            const zod = session.checker.getPropertyOfType(type, '_zod')
            const origine = zod?.declarations?.some(d => d.resolve().getSourceFile().fileName.replaceAll('\\', '/').includes('/node_modules/zod/'))
            const output = session.checker.getPropertyOfType(type, '_output')
            if (!origine || !output) throw new Error(`proprietesZod — composition canonique sans sortie Zod : ${node.getText(source)}`)
            const sortie = session.checker.getTypeOfSymbolAtLocation(output, node)
            if (sortie.flags & TypeFlags.Union) throw new Error(`proprietesZod — sortie composée en union non représentable : ${node.getText(source)}`)
            if (!(sortie.flags & TypeFlags.Object) || session.checker.isArrayType(sortie) || session.checker.isTupleType(sortie)) throw new Error(`proprietesZod — sortie composée non objet : ${node.getText(source)}`)
            const champs = session.checker.getPropertiesOfType(sortie).map(p => {
              const valeur = session.checker.getTypeOfSymbolAtLocation(p, node)
              return { nom: p.name, optionnel: !!(p.flags & SymbolFlags.Optional), typeSortie: session.checker.typeToString(valeur), literal: valeur.flags & TypeFlags.StringLiteral ? valeur.value : undefined }
            })
            if (!champs.length) throw new Error(`proprietesZod — sortie composée sans champs résolus : ${node.getText(source)}`)
            formes.set(`${node.pos}:${node.end}`, { champs, base: { pos: canon.arguments[0].pos, end: canon.arguments[0].end } })
          }
          node.forEachChild(visiter)
        }
        visiter(source)
        parFichier.set(entree.chemin, formes)
      }
      entree.formesFinales = parFichier.get(entree.chemin)
    }
  } catch (erreur) { erreurs.push(erreur) }
  finally { libererSessions(session ? [session] : [], erreurs) }
  return index
}

export function proprietesZod(node, entree) {
  const memeSource = entree && node.getSourceFile().text === entree.text && path.resolve(node.getSourceFile().fileName).toLowerCase() === path.resolve(entree.sf.fileName).toLowerCase()
  const final = memeSource ? entree.formesFinales?.get(`${node.pos}:${node.end}`) : undefined
  const retrouver = n => n.pos === final?.base.pos && n.end === final?.base.end ? n : n.forEachChild(retrouver)
  let base = noyauZod(final ? retrouver(node.getSourceFile()) : node, entree)
  // Un membre de famille peut être construit par une fabrique à retour unique, de son fichier ou d'un voisin importé.
  if (entree?.checker && ts.isCallExpression(base) && ts.isIdentifier(base.expression)) {
    let symbole = entree.checker.getSymbolAtLocation(base.expression)
    while (symbole?.flags & SymbolFlags.Alias) symbole = entree.checker.getAliasedSymbol(symbole)
    const fabrique = symbole?.valueDeclaration?.resolve()
    if (fabrique && ts.isFunctionDeclaration(fabrique) && fabrique.body?.statements.length === 1) {
      const source = fabrique.getSourceFile()
      const [retour] = fabrique.body.statements
      if (source.fileName !== base.getSourceFile().fileName) entree = { ...entree, decorateursZod: decorateursDuFichier(path.relative(VIRTUAL_ROOT, source.fileName).replaceAll('\\', '/'), source.text) }
      if (ts.isReturnStatement(retour) && retour.expression) base = noyauZod(retour.expression, entree)
    }
  }
  if (!ts.isCallExpression(base) || !ts.isObjectLiteralExpression(base.arguments[0])) {
    throw new Error(`proprietesZod — forme d'objet zod illisible : ${node.getText(node.getSourceFile())}`)
  }
  const propres = []
  let precedent = base.arguments[0].properties.pos
  for (const p of base.arguments[0].properties) {
    if (ts.isSpreadAssignment(p)) propres.push({ spread: p.expression.getText(p.getSourceFile()) })
    else if (p.name) propres.push({ nom: p.name.getText(p.getSourceFile()).replace(/^['"]|['"]$/g, ''), init: p.initializer, optionnel: p.initializer ? estOptionnel(p.initializer, entree) : false, role: jsdocRole(p.getSourceFile().text.slice(precedent, p.getStart(p.getSourceFile()))) })
    precedent = p.end
  }
  if (!final) return propres
  const ordre = [...propres.filter(p => p.nom && final.champs.some(c => c.nom === p.nom)).map(p => p.nom), ...final.champs.filter(c => !propres.some(p => p.nom === c.nom)).map(c => c.nom)]
  return ordre.map(nom => ({ ...propres.find(p => p.nom === nom), ...final.champs.find(c => c.nom === nom) }))
}

/** Le fichier et les modules de son dossier qu'il atteint par imports (`./x`) : chemin ↦ texte. */
function avecSesVoisins(chemin, texte, lus = {}) {
  lus[chemin] = texte
  for (const [, nom] of texte.matchAll(/from '\.\/([\w-]+)'/g)) {
    const voisin = path.join(path.dirname(chemin), `${nom}.ts`)
    if (!(voisin in lus) && existsSync(voisin)) avecSesVoisins(voisin, readFileSync(voisin, 'utf8'), lus)
  }
  return lus
}

/**
 * Déclaration RÉELLE d'une constante d'index dont l'initialiseur est un ACCÈS DE PROPRIÉTÉ
 * (`export const x = FAMILLE.x`, `mecaniqueDe`, `src/data/schemas/grammaire/mecanique/declarationsRecursives.ts`) : le
 * vérificateur de types suit le membre jusqu'à la `const` qui le porte, à toute profondeur. Programme
 * sur le texte déjà lu de l'entrée et sur ses voisins (`avecSesVoisins`), bibliothèque standard comprise.
 * Rend `{ decl, statement, sf, text }` ; l'entrée elle-même si son initialiseur n'est pas un accès.
 */
function declarationReelle(entree, programmes) {
  const init = entree.decl.initializer
  if (!init || !ts.isPropertyAccessExpression(init)) return entree
  let programme = programmes.get(entree.chemin)
  if (!programme) {
    programme = virtualProgram(avecSesVoisins(entree.chemin, entree.text))
    programmes.set(entree.chemin, programme)
  }
  const checker = programme.checker
  const sf = programme.program.getSourceFile(path.resolve(VIRTUAL_ROOT, entree.chemin))
  const trouver = (n) => (n.pos === init.pos && n.end === init.end && ts.isPropertyAccessExpression(n) ? n : n.forEachChild(trouver))
  let acces = trouver(sf)
  if (!acces) throw new Error(`declarationReelle — l'accès « ${init.getText()} » de « ${entree.decl.name.getText()} » est introuvable dans le programme de ${entree.chemin}`)
  for (;;) {
    let symbole = checker.getSymbolAtLocation(acces.name)
    const porteur = symbole?.declarations?.[0]?.resolve()
    if (porteur && ts.isShorthandPropertyAssignment(porteur)) symbole = checker.getShorthandAssignmentValueSymbol(porteur)
    else if (porteur && ts.isPropertyAssignment(porteur) && ts.isIdentifier(porteur.initializer)) symbole = checker.getSymbolAtLocation(porteur.initializer)
    const decl = symbole?.valueDeclaration?.resolve()
    if (!decl || !ts.isVariableDeclaration(decl) || !ts.isVariableStatement(decl.parent.parent)) return null
    if (decl.initializer && ts.isPropertyAccessExpression(decl.initializer)) { acces = decl.initializer; continue }
    const source = decl.getSourceFile()
    const commun = { decl, statement: decl.parent.parent, sf: source, text: source.text, checker }
    if (source === sf) return { ...entree, ...commun }
    const chemin = path.relative(VIRTUAL_ROOT, source.fileName).replaceAll('\\', '/')
    return { ...commun, chemin, decorateursZod: decorateursDuFichier(chemin, source.text) }
  }
}

/**
 * La constante `nom` que le fichier de `entree` IMPORTE par nom depuis un module relatif : son entrée dans
 * l'index de ce module (`indexerConstantes`, mémorisé dans `index` s'il est donné), à travers les modules qui la
 * réexportent ; `undefined` au-delà.
 */
export function constanteImportee(nom, entree, index = new Map()) {
  const sources = []
  entree.sf.forEachChild((n) => {
    if (!(ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) || !n.moduleSpecifier?.text.startsWith('.')) return
    if (ts.isExportDeclaration(n) && !n.exportClause) return void sources.push({ module: n.moduleSpecifier.text, nom })
    const liens = ts.isImportDeclaration(n) ? n.importClause?.namedBindings : n.exportClause
    const lien = liens && (ts.isNamedImports(liens) || ts.isNamedExports(liens)) && liens.elements.find((e) => e.name.text === nom)
    if (lien) sources.unshift({ module: n.moduleSpecifier.text, nom: lien.propertyName?.text ?? lien.name.text })
  })
  for (const source of sources) {
    const base = path.resolve(path.dirname(entree.chemin), source.module).replace(/\.(?:m?js)$/, '')
    const fichier = ['.ts', '.mts', '.tsx'].map((x) => base + x).find((f) => existsSync(f))
    if (!fichier) continue
    const rel = path.relative(process.cwd(), fichier)
    if (!index.has(rel)) index.set(rel, indexerConstantes([rel]))
    const trouvee = index.get(rel).get(source.nom) ?? constanteImportee(source.nom, { chemin: fichier, sf: loadSource(rel).sf }, index)
    if (trouvee) return trouvee
  }
  return undefined
}

/**
 * Membres d'un `z.discriminatedUnion(discriminant, [ … ])` déclaré sous le nom `alias`.
 * `index` vient d'`indexerConstantes` (le socle des fichiers où vivent les schémas de membre) ; un membre
 * qu'il ne porte pas se suit à son import dans le fichier de l'union (`constanteImportee`), et une liste étalée
 * (`...MEMBRES`) rend ses propres membres, lus dans le fichier qui la déclare.
 * Rend `{ rows, rawCount }` — même forme que `readUnionMembers`.
 */
export function readZodUnionMembers(index, alias, discriminant, tool, opts = {}) {
  const entree = index.get(alias)
  if (!entree) {
    console.error(`${tool} — schéma « ${alias} » introuvable`)
    process.exit(1)
  }
  const appel = noyauZod(entree.decl.initializer, entree)
  if (!ts.isCallExpression(appel) || !ts.isArrayLiteralExpression(appel.arguments[1])) {
    console.error(`${tool} — « ${alias} » n'est pas un z.discriminatedUnion(…, [ … ])`)
    process.exit(1)
  }
  const programmes = new Map()
  const importes = new Map()
  const constante = (nom, chez) => (chez.chemin === entree.chemin ? index : importes.get(path.relative(process.cwd(), path.resolve(chez.chemin))))?.get(nom) ?? constanteImportee(nom, chez, importes)
  const membresDe = (elements, chez) => elements.flatMap((m) => {
    if (!ts.isSpreadElement(m)) return [{ m, chez }]
    const liste = ts.isIdentifier(m.expression) ? constante(m.expression.text, chez) : undefined
    const init = liste?.decl.initializer
    const tableau = init && ts.isAsExpression(init) ? init.expression : init
    if (!tableau || !ts.isArrayLiteralExpression(tableau)) throw new Error(`${tool} — « ${m.getText(chez.sf)} » de « ${alias} » n'étale pas une liste de schémas nommée`)
    return membresDe(tableau.elements, liste)
  })
  let rawCount = 0
  const erreurs = []
  try {

    const rows = []
    for (const { m, chez } of membresDe(appel.arguments[1].elements, entree)) {
      rawCount++
      if (!ts.isIdentifier(m)) {
        throw new Error(`${tool} — membre de « ${alias} » qui n'est pas un identifiant de schéma (kind ${ts.SyntaxKind[m.kind]})`)
      }
      const membre = constante(m.text, chez)
      const cible = membre && declarationReelle(membre, programmes)
      if (!cible) {
        throw new Error(`${tool} — membre « ${m.text} » de « ${alias} » : schéma introuvable dans les fichiers indexés`)
      }
      const proprietes = proprietesZod(cible.decl.initializer, cible)
      let name = null
      const fields = []
      for (const prop of proprietes) {
        if (prop.spread) {
          fields.push(`...${opts.nomsDeSpread?.[prop.spread] ?? prop.spread}`)
          continue
        }
        const pname = prop.nom
        if (!pname) continue
        const litt = prop.init
        if (pname === discriminant && prop.literal !== undefined) { name = prop.literal; continue }
        if (pname === discriminant && litt && ts.isCallExpression(litt) && ts.isStringLiteral(litt.arguments[0])) {
          name = litt.arguments[0].text
          continue
        }
        fields.push(pname + (prop.optionnel ? '?' : ''))
      }
      if (!name) {
        throw new Error(`${tool} — membre « ${m.text} » sans « ${discriminant}: z.literal('…') »`)
      }
      const role = jsdocRole(cible.text.slice(cible.statement.getFullStart(), cible.statement.getStart(cible.sf)))
      rows.push({ name, fieldGroups: [fields], role })
    }

    const merged = []
    const byName = new Map()
    for (const r of rows) {
      const existing = byName.get(r.name)
      if (existing) {
        existing.fieldGroups.push(...r.fieldGroups)
        if (!existing.role && r.role) existing.role = r.role
      } else {
        const copy = { name: r.name, fieldGroups: [...r.fieldGroups], role: r.role }
        byName.set(r.name, copy)
        merged.push(copy)
      }
    }
    return { rows: merged, rawCount }
  } catch (erreur) { erreurs.push(erreur) }
  finally {
    try { libererSessions(programmes.values(), erreurs) }
    finally { programmes.clear() }
  }
}

/** Le type que rend un schéma nommé de la grammaire, ou la fonction qui le bâtit, quand un champ le compose. */
const TYPES_DES_SCHEMAS = { formulaSchema: 'Formula', conditionSurLaVue: 'Condition', ref: '{ id: string }' }

/**
 * Membres de la SORTIE d'un schéma zod déclaré `const nom = …` au premier niveau de `sf` — le vocabulaire lu à sa
 * source quand le type du moteur en dérive (`z.output`). Un `enumNomme({ cle: 'Libellé', … })` rend ses clés (JSDoc de
 * la clé en rôle), une `variante(libellé, schéma)` les membres de son schéma, un `z.union([ … ])` ceux de chaque
 * option, une forme `z.strictObject({ … })` sous ses décorateurs son type objet, nommé par sa première clé.
 * Rend `{ decl, doc, rows: [{ name, texte, fieldGroups, role }] }` : `rows` a la forme de `readUnionMembers`, `texte`
 * est le membre écrit en TypeScript, `doc` le JSDoc de la déclaration.
 */
export function readSchemaUnionMembers(sf, text, nom, tool) {
  const abandon = (m) => { console.error(`${tool} — ${m}`); process.exit(1) }
  const constantes = new Map()
  sf.forEachChild((n) => {
    if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations) if (ts.isIdentifier(d.name)) constantes.set(d.name.text, d)
  })
  const decl = constantes.get(nom)
  if (!decl?.initializer) abandon(`schéma « ${nom} » introuvable`)
  const statement = decl.parent.parent
  const appel = (n, f) => ts.isCallExpression(n) && (ts.isIdentifier(n.expression) ? n.expression.text === f : ts.isPropertyAccessExpression(n.expression) && n.expression.getText(sf) === f)
  const sansOptionnel = (n) => {
    let optionnel = false
    while (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'optional') { optionnel = true; n = n.expression.expression }
    return { n, optionnel }
  }
  const typeDe = (init) => {
    if (appel(init, 'z.enum') && ts.isArrayLiteralExpression(init.arguments[0])) return init.arguments[0].elements.map((e) => `'${e.text}'`).join(' | ')
    if (appel(init, 'z.literal') && ts.isStringLiteral(init.arguments[0])) return `'${init.arguments[0].text}'`
    if (appel(init, 'z.literal') && [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword].includes(init.arguments[0].kind)) return init.arguments[0].getText(sf)
    for (const t of ['number', 'string', 'boolean']) if (appel(init, `z.${t}`)) return t
    const schema = ts.isCallExpression(init) ? init.expression : init
    if (ts.isIdentifier(schema) && Object.hasOwn(TYPES_DES_SCHEMAS, schema.text)) return TYPES_DES_SCHEMAS[schema.text]
    return abandon(`champ zod non traduit en type : ${init.getText(sf)}`)
  }
  const lire = (n) => {
    if (ts.isIdentifier(n)) {
      const d = constantes.get(n.text)
      if (!d?.initializer) abandon(`« ${n.text} » n'est pas un schéma du fichier`)
      return lire(d.initializer)
    }
    if (appel(n, 'enumNomme') && ts.isObjectLiteralExpression(n.arguments[0])) {
      let prec = n.arguments[0].properties.pos
      return n.arguments[0].properties.map((p) => {
        const cle = p.name.getText(sf).replace(/^['"]|['"]$/g, '')
        const role = jsdocRole(text.slice(prec, p.getStart(sf)))
        prec = p.getEnd()
        return { name: cle, texte: `'${cle}'`, fieldGroups: [], role }
      })
    }
    if (appel(n, 'variante')) return lire(n.arguments[1])
    if (appel(n, 'z.union') && ts.isArrayLiteralExpression(n.arguments[0])) return n.arguments[0].elements.flatMap(lire)
    if (appel(n, 'z.strictObject') && ts.isObjectLiteralExpression(n.arguments[0])) {
      const champs = n.arguments[0].properties.map((p) => {
        const { n: init, optionnel } = sansOptionnel(p.initializer)
        return { nom: p.name.getText(sf) + (optionnel ? '?' : ''), type: typeDe(init) }
      })
      return [{ name: `{ ${champs[0].nom} … }`, texte: `{ ${champs.map((c) => `${c.nom}: ${c.type}`).join('; ')} }`, fieldGroups: [champs.slice(1).map((c) => c.nom)], role: null }]
    }
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.arguments[0]) return lire(n.arguments[0])
    return abandon(`forme de schéma non lue dans « ${nom} » : ${n.getText(sf).slice(0, 60)}`)
  }
  return { decl, doc: jsdocBody(text.slice(statement.getFullStart(), statement.getStart(sf))), rows: lire(decl.initializer) }
}
