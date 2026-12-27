// Écrit un découpage dans l'arbre courant : chaque déclaration part avec son commentaire, `export` s'ajoute à ce
// qu'un module frère lit, les imports se déduisent du vérificateur de types, les importeurs se réécrivent et
// l'origine se supprime. Ce qu'il ne sait pas faire, il le liste sous « À LA MAIN ».
// TYPESCRIPT=<…/node_modules/typescript, version 5 ou 6> node deplacer.mjs <origine.ts> <dossier/> <decoupage.json>
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const ts = createRequire(import.meta.url)(process.env.TYPESCRIPT ?? 'typescript')

const [origine, dossier, decoupage] = process.argv.slice(2)
if (!ts.createProgram) throw new Error('TYPESCRIPT doit viser une version 5 ou 6 : la 7 n’a pas d’API JavaScript')
const racine = process.cwd()
const aLaMain = []

const moduleDe = new Map()
for (const [module, { decl }] of Object.entries(JSON.parse(fs.readFileSync(decoupage, 'utf8'))))
  for (const noms of decl) for (const nom of noms.split(',')) moduleDe.set(nom, module)

const { options } = ts.parseJsonConfigFileContent(ts.readConfigFile('tsconfig.json', ts.sys.readFile).config, ts.sys, racine)
const programme = ts.createProgram([path.join(racine, origine)], options)
const types = programme.getTypeChecker()
const source = programme.getSourceFile(path.join(racine, origine))
const texte = source.text

/** Fin d'une instruction, commentaire de la même ligne compris. */
const finDe = (n) => n.end + /^[ \t]*(?:\/\/[^\n]*|\/\*[^\n]*?\*\/[ \t]*(?=\n))?/.exec(texte.slice(n.end))[0].trimEnd().length
const estExportee = (n) => (n.modifiers ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)

const importes = new Map()
const instructions = []
let fin = 0
let corpsCommence = false
for (const n of source.statements) {
  const avant = texte.slice(fin, n.getStart(source))
  fin = finDe(n)
  if (ts.isImportDeclaration(n)) {
    if (avant.trim()) aLaMain.push(`commentaire d'en-tête à replacer : ${avant.trim().slice(0, 150)}`)
    const de = n.moduleSpecifier.text
    const c = n.importClause
    if (!c) { aLaMain.push(`import d'effet de bord : ${de}`); continue }
    if (c.name) importes.set(c.name.text, { de, forme: 'defaut', type: c.isTypeOnly })
    if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) importes.set(c.namedBindings.name.text, { de, forme: 'tout', type: c.isTypeOnly })
    else for (const e of c.namedBindings?.elements ?? [])
      importes.set(e.name.text, { de, forme: 'nom', nom: (e.propertyName ?? e.name).text, type: c.isTypeOnly || e.isTypeOnly })
    continue
  }
  const noms = ts.isVariableStatement(n) ? n.declarationList.declarations.map((d) => d.name.getText()) : n.name ? [n.name.text] : []
  const module = noms.map((x) => moduleDe.get(x)).find(Boolean)
  if (!module) throw new Error(`sans module : ${n.getText().slice(0, 100)}`)
  // Un commentaire d'en-tête séparé par une ligne vide de la première déclaration ne lui appartient pas.
  if (!corpsCommence && /\S[^]*\n[ \t]*\n/.test(avant)) aLaMain.push(`commentaire avant la première déclaration, parti dans ${module} : ${avant.trim().slice(0, 150)}`)
  corpsCommence = true
  instructions.push({ n, noms, module, avant, corps: texte.slice(n.getStart(source), fin) })
}
if (texte.slice(fin).trim()) aLaMain.push(`texte après la dernière déclaration : ${texte.slice(fin).trim().slice(0, 150)}`)

/** Vrai si l'identifiant n'est lu qu'en position de type. */
function enPositionDeType(id) {
  for (let n = id; n && n !== source; n = n.parent) {
    if (ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n)) return true
    if (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n)) return true
    if (ts.isExpression(n) && !ts.isIdentifier(n) && !ts.isPropertyAccessExpression(n) && !ts.isExpressionWithTypeArguments(n)) return false
    if (ts.isStatement(n)) return false
  }
  return false
}
const instructionDe = (d) => { let q = d; while (q.parent && q.parent !== source) q = q.parent; return q }

const parNom = new Map(instructions.flatMap((i) => i.noms.map((nom) => [nom, i])))
const aExporter = new Set()
const modules = new Map()
for (const { n, noms, module } of instructions) {
  if (!modules.has(module)) modules.set(module, { externes: new Map(), freres: new Map() })
  const m = modules.get(module)
  const noter = (table, cle, valeur, estType) => table.set(cle, { ...valeur, type: (table.get(cle)?.type ?? true) && estType })
  const visiter = (x) => {
    if (ts.isImportTypeNode(x) || (ts.isCallExpression(x) && x.expression.kind === ts.SyntaxKind.ImportKeyword))
      aLaMain.push(`import dans le corps de ${noms[0]} : ${x.getText().slice(0, 150)}`)
    if (ts.isIdentifier(x)) {
      let symbole = types.getSymbolAtLocation(x)
      if (x.parent && ts.isShorthandPropertyAssignment(x.parent)) symbole = types.getShorthandAssignmentValueSymbol(x.parent) ?? symbole
      const d = symbole?.declarations?.find((y) => y.getSourceFile() === source)
      if (d && (ts.isImportSpecifier(d) || ts.isImportClause(d) || ts.isNamespaceImport(d)))
        noter(m.externes, x.text, importes.get(x.text), importes.get(x.text).type || enPositionDeType(x))
      else if (d) {
        const q = instructionDe(d)
        const enTete = q.parent === source && (ts.isVariableDeclaration(d) ? d.parent.parent === q : d === q)
        const cible = enTete && parNom.get(x.text)
        if (cible && cible.module !== module) { aExporter.add(x.text); noter(m.freres, x.text, { module: cible.module }, enPositionDeType(x)) }
      }
    }
    ts.forEachChild(x, visiter)
  }
  visiter(n)
}

const relatif = (depuis, vers) => { const r = path.posix.relative(path.posix.dirname(depuis), vers); return r.startsWith('.') ? r : `./${r}` }
const arrivee = (module) => path.posix.join(dossier, `${module}.ts`)
const ecrits = new Map()
for (const [module, { externes, freres }] of modules) {
  const fichier = arrivee(module)
  if (fs.existsSync(fichier)) throw new Error(`existe déjà : ${fichier}`)
  const lignes = []
  const groupes = new Map()
  const ranger = (de, type, nom) => { const cle = `import ${type ? 'type ' : ''}|${de}`; groupes.set(cle, [...(groupes.get(cle) ?? []), nom]) }
  for (const [local, i] of importes) {
    const lu = externes.get(local)
    if (!lu) continue
    const de = i.de.startsWith('.') ? relatif(fichier, path.posix.join(path.posix.dirname(origine), i.de)) : i.de
    if (i.forme === 'nom') ranger(de, lu.type, i.nom === local ? local : `${i.nom} as ${local}`)
    else lignes.push(`import ${lu.type ? 'type ' : ''}${i.forme === 'tout' ? '* as ' : ''}${local} from '${de}';`)
  }
  for (const [nom, lu] of freres) ranger(`./${lu.module}`, lu.type, nom)
  for (const [cle, noms] of groupes) { const [tete, de] = cle.split('|'); lignes.push(`${tete}{ ${noms.join(', ')} } from '${de}';`) }
  const corps = instructions.filter((i) => i.module === module)
    .map((i) => i.avant + (!estExportee(i.n) && i.noms.some((x) => aExporter.has(x)) ? 'export ' : '') + i.corps).join('')
  ecrits.set(fichier, `${lignes.length ? `${lignes.join('\n')}\n\n` : ''}${corps.replace(/^\s*\n/, '')}\n`)
}

const visee = origine.replace(/\.ts$/, '')
const suivis = execFileSync('git', ['grep', '-l', path.basename(visee), '--', '*.ts', '*.mts', '*.tsx', '*.mjs'], { encoding: 'utf8', maxBuffer: 1 << 28 })
let reecrits = 0
for (const f of suivis.trim().split('\n')) {
  if (f === origine) continue
  const t = fs.readFileSync(f, 'utf8')
  const s = ts.createSourceFile(f, t, ts.ScriptTarget.Latest, true)
  const vise = (de) => (de.startsWith('.') ? path.posix.join(path.posix.dirname(f), de) : de.replace(/^@\//, 'src/')).replace(/\.ts$/, '') === visee
  const versModule = (nom, de) => { const m = moduleDe.get(nom); if (!m) throw new Error(`${f} : ${nom} inconnu`); return relatif(f, arrivee(m)).replace(/\.ts$/, '') + (de.endsWith('.ts') ? '.ts' : '') }
  const remplacements = []
  const visiter = (n) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier && vise(n.moduleSpecifier.text)) {
      const liste = ts.isImportDeclaration(n) ? n.importClause?.namedBindings : n.exportClause
      if (liste && (ts.isNamedImports(liste) || ts.isNamedExports(liste)) && !n.importClause?.name) {
        const groupes = new Map()
        for (const e of liste.elements) { const de = versModule((e.propertyName ?? e.name).text, n.moduleSpecifier.text); groupes.set(de, [...(groupes.get(de) ?? []), e.getText()]) }
        const tete = `${ts.isImportDeclaration(n) ? 'import' : 'export'} ${(n.importClause ?? n).isTypeOnly ? 'type ' : ''}`
        const point = t[n.end - 1] === ';' ? ';' : ''
        remplacements.push([n.getStart(s), n.end, [...groupes].map(([de, noms]) => `${tete}{ ${noms.join(', ')} } from '${de}'${point}`).join('\n')])
      } else aLaMain.push(`${f} : ${n.getText().slice(0, 150)}`)
    } else if (ts.isImportTypeNode(n) && n.argument.literal && vise(n.argument.literal.text)) {
      const nom = n.qualifier && (ts.isIdentifier(n.qualifier) ? n.qualifier.text : null)
      if (nom) remplacements.push([n.argument.getStart(s), n.argument.end, `'${versModule(nom, n.argument.literal.text)}'`])
      else aLaMain.push(`${f} : ${n.getText().slice(0, 150)}`)
    } else if (ts.isStringLiteralLike(n) && !ts.isImportTypeNode(n.parent.parent) && !ts.isImportDeclaration(n.parent) && !ts.isExportDeclaration(n.parent) && vise(n.text))
      aLaMain.push(`${f} : chaîne « ${n.text} » dans ${n.parent.getText().slice(0, 120)}`)
    ts.forEachChild(n, visiter)
  }
  visiter(s)
  if (!remplacements.length) continue
  reecrits += 1
  ecrits.set(f, remplacements.reverse().reduce((r, [a, b, neuf]) => r.slice(0, a) + neuf + r.slice(b), t))
}

for (const [f, contenu] of ecrits) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, contenu) }
fs.rmSync(origine)
console.log(`${instructions.length} déclarations dans ${modules.size} modules, ${reecrits} importeurs réécrits, ${aExporter.size} noms lus d'un module à l'autre`)
if (aLaMain.length) console.log(`À LA MAIN (${aLaMain.length})\n${aLaMain.map((l) => `- ${l.replace(/\n/g, ' ⏎ ')}`).join('\n')}`)
