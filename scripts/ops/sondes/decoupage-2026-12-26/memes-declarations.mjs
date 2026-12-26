// Preuve d'un déplacement pur : les fichiers d'arrivée portent exactement les déclarations de l'origine à une
// révision, chacune avec son commentaire, dans l'ordre d'origine, toujours exportée si elle l'était, et chaque nom
// importé vient d'où il venait. Seul écart admis : un `export` ajouté. Sortie 0 : pur ; 1 : écarts listés.
// node memes-declarations.mjs <révision> <origine.ts> <arrivée.ts>…
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

const { parseSync } = createRequire(join(process.cwd(), 'package.json'))('oxc-parser')

function lire(fichier, source) {
  const { program, errors } = parseSync(fichier, source)
  if (errors.length) throw new Error(`${fichier} : ${errors[0].message}`)
  const declarations = []
  const enTetes = []
  const imports = new Map()
  let fin = 0
  for (const n of program.body) {
    const avant = source.slice(fin, n.start).trim()
    // Un commentaire sur la ligne où finit l'instruction lui appartient.
    fin = n.end + /^[ \t]*(?:\/\/[^\n]*|\/\*[^\n]*?\*\/[ \t]*(?=\n))?/.exec(source.slice(n.end))[0].trimEnd().length
    if (n.type === 'ImportDeclaration') {
      if (avant) enTetes.push(avant)
      const de = n.source.value.startsWith('.') ? posix.join(posix.dirname(fichier), n.source.value) : n.source.value
      if (!n.specifiers.length) imports.set(`effet ${de}`, { de, nom: null })
      for (const s of n.specifiers)
        imports.set(s.local.name, { de, nom: s.type === 'ImportSpecifier' ? s.imported.name : s.type, type: n.importKind === 'type' || s.importKind === 'type' })
      continue
    }
    const d = n.declaration ?? n
    const noms = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : []
    declarations.push({ avant, noms, exportee: n.type.startsWith('Export'), corps: source.slice(n.start, fin).replace(/^export\s+/, '') })
  }
  if (source.slice(fin).trim()) enTetes.push(source.slice(fin).trim())
  return { fichier, declarations, enTetes, imports }
}

const [revision, origine, ...arrivees] = process.argv.slice(2)
if (!arrivees.length) { console.error('usage : <révision> <origine> <arrivée>…'); process.exit(2) }
const depart = lire(origine, execFileSync('git', ['show', `${revision}:${origine}`], { encoding: 'utf8', maxBuffer: 1 << 28 }))
const modules = arrivees.map((f) => lire(f, readFileSync(f, 'utf8')))
const ecarts = []
const titre = (d) => d.corps.slice(0, 90).split('\n')[0]

const rangs = new Map()
depart.declarations.forEach((d, i) => rangs.set(d.corps, [...(rangs.get(d.corps) ?? []), i]))
for (const m of modules) {
  let dernier = -1
  for (const d of m.declarations) {
    const rang = rangs.get(d.corps)?.shift()
    if (rang === undefined) { ecarts.push(`EN TROP      ${m.fichier} : ${titre(d)}`); continue }
    const jadis = depart.declarations[rang]
    if (rang < dernier) ecarts.push(`ORDRE        ${m.fichier} : ${titre(d)}`)
    if (jadis.avant !== d.avant) ecarts.push(`COMMENTAIRE  ${m.fichier} : devant ${titre(d)}`)
    if (jadis.exportee && !d.exportee) ecarts.push(`EXPORT PERDU ${m.fichier} : ${titre(d)}`)
    dernier = Math.max(dernier, rang)
  }
}
for (const reste of rangs.values()) for (const i of reste) ecarts.push(`MANQUE       ${titre(depart.declarations[i])}`)

const enArrivee = modules.flatMap((m) => [...m.enTetes, ...m.declarations.map((d) => d.avant)]).join('\n')
for (const c of depart.enTetes) if (!enArrivee.includes(c)) ecarts.push(`EN-TÊTE      perdu : ${c.slice(0, 120).replace(/\n/g, ' ⏎ ')}`)

const sansExtension = (f) => f.replace(/\.ts$/, '')
const freres = new Map(modules.map((m) => [sansExtension(m.fichier), new Set(m.declarations.filter((d) => d.exportee).flatMap((d) => d.noms))]))
for (const m of modules) for (const [local, i] of m.imports) {
  const jadis = depart.imports.get(local)
  const memeSource = jadis && sansExtension(jadis.de) === sansExtension(i.de) && jadis.nom === i.nom && !(jadis.type && !i.type)
  const dUnFrere = i.nom === local && freres.get(sansExtension(i.de))?.has(local)
  if (!memeSource && !dUnFrere) ecarts.push(`IMPORT       ${m.fichier} : ${local} de ${i.de}`)
}
for (const [cle, i] of depart.imports) if (i.nom === null && !modules.some((m) => m.imports.has(cle))) ecarts.push(`IMPORT       perdu : ${i.de}`)

ecarts.forEach((e) => console.log(e))
console.log(`${depart.declarations.length} déclarations avant, ${modules.reduce((s, m) => s + m.declarations.length, 0)} après dans ${modules.length} fichiers ; ${ecarts.length} écart(s)`)
process.exit(ecarts.length ? 1 : 0)
