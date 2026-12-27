// Propose un découpage sans cycle d'un fichier, à partir de thèmes donnés par leur ligne de début. Les blocs
// mutuellement récursifs restent entiers ; une déclaration change de thème quand une de ses dépendances l'exige.
// Les citations de types ne comptent pas : elles s'importent par `import type`, sans effet au chargement.
// Un nom de module donné en dernier reçoit le plus gros de ces blocs, quand il court sur plusieurs thèmes.
// node proposer-decoupage.mjs <fichier> <thèmes.txt : « ligne module » par ligne> <sortie.json> [secondes] [module du bloc]
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'

const { parseSync } = createRequire(`${process.cwd()}/package.json`)('oxc-parser')
const [fichier, themesTxt, sortie, secondes = '25', moduleDuBloc] = process.argv.slice(2)
const source = readFileSync(fichier, 'utf8')
const { program } = parseSync(fichier, source)

const ligneDe = (() => {
  const debuts = [0]
  for (let i = 0; i < source.length; i += 1) if (source[i] === '\n') debuts.push(i + 1)
  return (position) => {
    let a = 0
    let b = debuts.length - 1
    while (a < b) { const m = (a + b + 1) >> 1; if (debuts[m] <= position) a = m; else b = m - 1 }
    return a + 1
  }
})()

const reperes = readFileSync(themesTxt, 'utf8').trim().split('\n').map((l) => { const [ligne, nom] = l.trim().split(/\s+/); return { ligne: Number(ligne), nom } })
const themes = [...new Set(reperes.map((r) => r.nom))]
const themeDe = (ligne) => themes.indexOf(reperes.filter((r) => r.ligne <= ligne).at(-1)?.nom ?? themes[0])

const declarations = []
let finPrecedente = 0
for (const n of program.body) {
  if (n.type !== 'ImportDeclaration') {
    const d = n.declaration ?? n
    const noms = d.type === 'VariableDeclaration' ? d.declarations.map((x) => x.id.name) : d.id ? [d.id.name] : []
    declarations.push({ d, noms, lignes: ligneDe(n.end) - finPrecedente, theme: themeDe(ligneDe(n.start)), type: /^TS(TypeAlias|Interface)Declaration$/.test(d.type) })
  }
  finPrecedente = ligneDe(n.end)
}

// Les surcharges d'un nom, son implémentation et ses homonymes de type ne font qu'une déclaration.
const parNom = new Map()
const tete = declarations.map((_, i) => i)
const teteDe = (i) => (tete[i] === i ? i : teteDe(tete[i]))
declarations.forEach((x, i) => x.noms.forEach((nom) => { if (parNom.has(nom)) tete[i] = teteDe(parNom.get(nom)); else parNom.set(nom, i) }))

// Un import ne s'écrit pas : ce qui affecte une variable du module reste avec elle.
function ecrire(n, i) {
  if (!n || typeof n !== 'object') return
  if (Array.isArray(n)) { n.forEach((x) => ecrire(x, i)); return }
  const cible = n.type === 'AssignmentExpression' ? n.left : n.type === 'UpdateExpression' ? n.argument : null
  if (cible?.type === 'Identifier' && parNom.has(cible.name)) tete[teteDe(i)] = teteDe(parNom.get(cible.name))
  Object.values(n).forEach((x) => ecrire(x, i))
}
declarations.forEach((x, i) => ecrire(x.d, i))

const appelle = declarations.map(() => new Set())
const HORS_VALEUR = new Set(['type', 'start', 'end', 'typeAnnotation', 'returnType', 'typeParameters', 'typeArguments'])
function parcourir(n, i) {
  if (!n || typeof n !== 'object') return
  if (Array.isArray(n)) { n.forEach((x) => parcourir(x, i)); return }
  if (n.type === 'Identifier') {
    const cible = parNom.get(n.name)
    if (cible !== undefined && teteDe(cible) !== teteDe(i) && !declarations[cible].type) appelle[teteDe(i)].add(teteDe(cible))
    return
  }
  if (n.type === 'TSTypeAliasDeclaration' || n.type === 'TSInterfaceDeclaration') return
  for (const [cle, valeur] of Object.entries(n)) {
    if (HORS_VALEUR.has(cle)) continue
    if (n.type === 'MemberExpression' && cle === 'property' && !n.computed) continue
    if (n.type === 'Property' && cle === 'key' && !n.computed) continue
    parcourir(valeur, i)
  }
}
declarations.forEach((x, i) => parcourir(x.d, i))

// Blocs mutuellement récursifs (Tarjan), rendus dépendances d'abord.
const blocs = []
const blocDe = new Map()
{
  const rang = new Map()
  const bas = new Map()
  const pile = []
  const visiter = (v) => {
    rang.set(v, rang.size); bas.set(v, rang.get(v)); pile.push(v)
    for (const w of appelle[v]) {
      if (!rang.has(w)) { visiter(w); bas.set(v, Math.min(bas.get(v), bas.get(w))) }
      else if (!blocDe.has(w)) bas.set(v, Math.min(bas.get(v), rang.get(w)))
    }
    if (bas.get(v) !== rang.get(v)) return
    const membres = pile.splice(pile.indexOf(v))
    membres.forEach((m) => blocDe.set(m, blocs.length))
    blocs.push({ membres, lignes: 0, parTheme: new Map(), dependances: new Set() })
  }
  declarations.forEach((_, i) => { if (teteDe(i) === i && !rang.has(i)) visiter(i) })
}
declarations.forEach((x, i) => {
  const b = blocs[blocDe.get(teteDe(i))]
  b.lignes += x.lignes
  b.nombre = (b.nombre ?? 0) + 1
  b.parTheme.set(x.theme, (b.parTheme.get(x.theme) ?? 0) + x.lignes)
})
appelle.forEach((cibles, i) => cibles.forEach((j) => { if (blocDe.get(i) !== blocDe.get(j)) blocs[blocDe.get(i)].dependances.add(blocDe.get(j)) }))
blocs.forEach((b) => { b.theme = [...b.parTheme].sort((x, y) => y[1] - x[1])[0][0]; b.dependances = [...b.dependances] })
if (moduleDuBloc) blocs.filter((b) => b.membres.length > 1).sort((x, y) => y.lignes - x.lignes)[0].theme = themes.push(moduleDuBloc) - 1

// Un ordre des thèmes donne à chaque bloc le premier module permis par ses dépendances ; on cherche, par recuit
// simulé à graine fixe, l'ordre qui déplace le moins de lignes hors de leur thème.
const place = new Int32Array(blocs.length)
function cout(ordre) {
  const rang = new Int32Array(themes.length)
  ordre.forEach((t, i) => { rang[t] = i })
  let deplacees = 0
  blocs.forEach((b, i) => {
    const voulu = rang[b.theme]
    place[i] = b.dependances.reduce((r, d) => Math.max(r, place[d]), voulu)
    if (place[i] !== voulu) deplacees += b.lignes
  })
  return deplacees
}
let graine = 1
const hasard = () => { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff }
let ordre = [...themes.keys()]
let courant = cout(ordre)
let meilleur = { cout: courant, ordre }
const depart = Date.now()
const duree = Number(secondes) * 1000
for (let ecoule = 0; ecoule < duree; ecoule = Date.now() - depart) {
  const temperature = 400 * (1 - ecoule / duree) + 1
  for (let k = 0; k < 50; k += 1) {
    const essai = [...ordre]
    const [pris] = essai.splice(Math.floor(hasard() * themes.length), 1)
    essai.splice(Math.floor(hasard() * themes.length), 0, pris)
    const c = cout(essai)
    if (c > courant && hasard() >= Math.exp((courant - c) / temperature)) continue
    ordre = essai
    courant = c
    if (c < meilleur.cout) meilleur = { cout: c, ordre: essai }
  }
}

cout(meilleur.ordre)
const modules = Object.fromEntries(meilleur.ordre.map((t) => [themes[t], { lignes: 0, decl: [] }]))
declarations.forEach((x, i) => {
  const m = modules[themes[meilleur.ordre[place[blocDe.get(teteDe(i))]]]]
  m.lignes += x.lignes
  m.decl.push(x.noms.join(','))
})
writeFileSync(sortie, JSON.stringify(modules, null, 1))
console.log(`${declarations.length} déclarations, ${meilleur.cout} lignes hors de leur thème`)
for (const b of blocs.filter((x) => x.nombre > 1 && x.membres.length > 1)) console.log(`bloc indivisible : ${b.nombre} déclarations, ${b.lignes} lignes`)
for (const [nom, m] of Object.entries(modules)) console.log(`${nom} : ${m.lignes} lignes, ${m.decl.length} déclarations`)
