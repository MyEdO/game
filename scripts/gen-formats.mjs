// scripts/gen-formats.mjs — le FORMAT de chaque donnée persistée sans schéma, dérivé de son TYPE
// sérialisé (#2404, option C du design jugé) : une cible de CODE de `GENERATORS`
// (scripts/docs/build-all.mjs), `src/noyau/persistance/formats.generated.ts`, jamais commitée.
//
//   node scripts/gen-formats.mjs            écrit la cible
//   node scripts/gen-formats.mjs --check    compare sans écrire
//
// FORME CANONIQUE, indépendante de l'identité interne des types et de l'ordre de chargement :
// 1. le graphe des types atteints depuis la racine (propriétés triées, `?` porté, unions et
//    intersections non ordonnées, littéraux, gabarits, tableaux, tuples, signatures d'index, marque
//    d'appel ; fonctions nues sautées). Une racine qui atteint `any`/`unknown`, ou un drapeau de type
//    non traité, ÉCHOUE en nommant le chemin ;
// 2. raffinement de partition (couleur = étiquette + couleurs des enfants) jusqu'au point fixe : deux
//    types de même couleur ont la même forme dépliée, cycles compris ;
// 3. sérialisation du graphe QUOTIENT depuis la racine, enfants non ordonnés triés par couleur, chaque
//    classe numérotée à sa première visite. Le format est le sha256 de cette sérialisation.
//
// Une seconde cible, `src/noyau/persistance/formes.generated.ts`, garde le graphe quotient lui-même, celui de la sauvegarde et de
// chaque contenu de projet : ce que `relecture.ts` oppose à une sauvegarde d'un autre format. MyEdO/game#7875
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { libererSessions, repoProgram } from './guards/lib/tsProgram.mjs'
import { listerEntrees } from './guards/lib/lister.mjs'
import { porteDeTousLesProjets } from './guards/lib/porteDesProjets.mjs'
import { lancerDepuisCLI } from './docs/lib/ecriture-derives.mjs'

const require = createRequire(import.meta.url)
const RACINE_DU_DEPOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))

/** LES cibles. */
import { AMORCES_DES_TYPES, SORTIE_FORMATS as SORTIE, SORTIE_FORMES } from './docs/lib/cibles-registres.mjs'
export { SORTIE_FORMATS as SORTIE } from './docs/lib/cibles-registres.mjs'

/** Les racines persistées, déclarées UNE fois : la constante générée, le module qui écrit le format
 *  et le type exporté qui en porte la forme sérialisée. */
export const RACINES = [
  { constante: 'FORMAT_SAVE', module: 'src/noyau/persistance/formeDeLaSave.ts', type: 'SaveGame' },
  { constante: 'FORMAT_ROSTER', module: 'src/noyau/persistance/roster.ts', type: 'RosterStocke' },
  { constante: 'FORMAT_EXPORT_HEROS', module: 'src/noyau/persistance/roster.ts', type: 'ExportDeHeros' },
  { constante: 'FORMAT_CALQUES', module: 'src/noyau/edition/calque.ts', type: 'CalquesStockes' },
]

/** Chaque projet déclare sa racine `ContenuDuProjet` dans son `format.ts`. MyEdO/game#5251 */
function racinesDesProjets() {
  const projets = path.join(RACINE_DU_DEPOT, 'projets')
  return listerEntrees(projets, { porte: porteDeTousLesProjets }).entrees
    .filter((d) => d.nature === 'directory').map((d) => d.nom).sort()
    .flatMap((nom) => {
      const dossier = `projets/${nom}`
      return listerEntrees(path.join(RACINE_DU_DEPOT, dossier), { porte: porteDeTousLesProjets }).entrees.some((e) => e.nom === 'format.ts' && e.nature === 'file') ? [{
        constante: nom, module: `${dossier}/format.ts`, type: 'ContenuDuProjet',
      }] : []
    })
}

/** Fichier virtuel qui nomme chaque racine (`R<i>`), ajouté au programme du dépôt. */
const SONDE = 'src/__formats_sonde.ts'

const texteDeSonde = (racines) =>
  racines.map((r, i) => `export type R${i} = import('${`./${path.posix.relative('src', r.module)}`.replace(/\.tsx?$/, '')}').${r.type};`).join('\n') + '\n'

const sha = (s) => createHash('sha256').update(s).digest('hex')

/** Le nom d'une propriété sans l'id interne qu'y porte une clé `unique symbol` (`__@nom@<id>`). */
const nomStable = (nom) => nom.replace(/^(__@.*)@\d+$/, '$1')

/**
 * Le graphe de forme de `racine` : `noeuds[i] = { etiquette, enfants, libres }` (`libres` : enfants non
 * ordonnés), le nœud 0 étant la racine. `anys` : TOUS les chemins où un `any` ou un `unknown` est
 * atteint, une arête entrante par chemin. Un drapeau de type non traité LÈVE, chemin nommé.
 */
export function grapheDeForme(checker, racine, lieu) {
  const { ElementFlags, TypeFlags, SymbolFlags, SignatureKind } = require('typescript/sync')
  const indexDe = new Map()
  const noeuds = []
  const anys = []
  const PRIMITIFS = TypeFlags.String | TypeFlags.Number | TypeFlags.Boolean | TypeFlags.Null | TypeFlags.Undefined
    | TypeFlags.Void | TypeFlags.Never | TypeFlags.BooleanLiteral | TypeFlags.BigInt | TypeFlags.ESSymbol | TypeFlags.NonPrimitive
  const appelable = (t) => checker.getSignaturesOfType(t, SignatureKind.Call).length > 0
  const fonctionNue = (t) => appelable(t) && checker.getPropertiesOfType(t).length === 0 && checker.getIndexInfosOfType(t).length === 0
  const visiter = (t, chemin) => {
    if (t.flags & (TypeFlags.Any | TypeFlags.Unknown)) anys.push(`${chemin} : ${t.flags & TypeFlags.Any ? 'any' : 'unknown'}`)
    if (indexDe.has(t.id)) return indexDe.get(t.id)
    const i = noeuds.length
    indexDe.set(t.id, i)
    const n = { etiquette: '', enfants: [], libres: false }
    noeuds.push(n)
    const f = t.flags
    if (f & (TypeFlags.Any | TypeFlags.Unknown)) {
      n.etiquette = f & TypeFlags.Any ? 'any' : 'unknown'
    } else if (f & (TypeFlags.StringLiteral | TypeFlags.NumberLiteral)) {
      n.etiquette = `lit:${JSON.stringify(t.value)}`
    } else if (f & TypeFlags.BigIntLiteral) {
      n.etiquette = `bigint:${String(t.value)}`
    } else if (f & TypeFlags.UniqueESSymbol) {
      n.etiquette = `usym:${t.getSymbol().name}`
    } else if (f & PRIMITIFS) {
      n.etiquette = `prim:${checker.typeToString(t)}`
    } else if (f & TypeFlags.TemplateLiteral) {
      n.etiquette = `tpl:${JSON.stringify(t.texts)}`
      n.enfants = t.getTypes().map((m, k) => visiter(m, `${chemin}<${k}>`))
    } else if (f & TypeFlags.StringMapping) {
      n.etiquette = `map:${t.getSymbol().name}`
      n.enfants = [visiter(t.getTarget(), `${chemin}<>`)]
    } else if (f & TypeFlags.TypeParameter) {
      n.etiquette = `param:${checker.typeToString(t)}`
    } else if (t.isUnionType() || t.isIntersectionType()) {
      n.etiquette = t.isUnionType() ? 'U' : 'I'
      n.libres = true
      n.enfants = t.getTypes().map((m) => visiter(m, chemin))
    } else if (!(f & TypeFlags.Object)) {
      throw new Error(`gen-formats : drapeau de type non traité (${f}) en ${chemin} : ${checker.typeToString(t)}`)
    } else if (checker.isArrayType(t)) {
      n.etiquette = 'A'
      n.enfants = [visiter(checker.getTypeArguments(t)[0], `${chemin}[]`)]
    } else if (checker.isTupleType(t)) {
      const args = checker.getTypeArguments(t)
      // Le signe d'un élément : requis, facultatif, ou répété.
      n.etiquette = `T${t.getTarget().elementFlags.map((e) => (e & ElementFlags.Required ? '.' : e & ElementFlags.Optional ? '?' : '*')).join('')}`
      n.enfants = args.map((a, k) => visiter(a, `${chemin}[${k}]`))
    } else if (fonctionNue(t)) {
      n.etiquette = 'fn'
    } else {
      const parties = []
      for (const ii of checker.getIndexInfosOfType(t)) {
        const k = visiter(ii.keyType, `${chemin}[clé]`)
        parties.push({ cle: `[${k}]`, nom: '[]', enfants: [k, visiter(ii.valueType, `${chemin}[*]`)] })
      }
      const props = checker.getPropertiesOfType(t).map((p) => ({ p, nom: nomStable(p.name) })).sort((a, b) => (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0))
      for (const { p, nom } of props) {
        const pt = checker.getTypeOfSymbolAtLocation(p, lieu)
        if (!pt.isUnionType() && fonctionNue(pt)) continue
        parties.push({ nom: `${nom}${p.flags & SymbolFlags.Optional ? '?' : ''}`, enfants: [visiter(pt, `${chemin}.${nom}`)] })
      }
      n.etiquette = `${appelable(t) ? 'F' : 'O'}{${parties.map((p) => p.nom).join(';')}}`
      n.enfants = parties.flatMap((p) => p.enfants)
    }
    return i
  }
  visiter(racine, '$')
  return { noeuds, anys }
}

/** Raffinement de partition jusqu'au point fixe : la couleur de chaque nœud, indépendante des ids. */
export function couleurs(noeuds) {
  let c = noeuds.map((n) => sha(n.etiquette))
  let classes = new Set(c).size
  for (;;) {
    const suivante = noeuds.map((n, i) => {
      const k = n.enfants.map((e) => c[e])
      return sha(`${c[i]}(${(n.libres ? k.sort() : k).join(',')})`)
    })
    const nombre = new Set(suivante).size
    c = suivante
    if (nombre === classes) return c
    classes = nombre
  }
}

/** La sérialisation canonique du graphe quotient depuis le nœud 0. */
export function serialisation(noeuds, c) {
  const numero = new Map()
  const out = []
  const ecrire = (i) => {
    if (numero.has(c[i])) { out.push(`@${numero.get(c[i])}`); return }
    numero.set(c[i], numero.size)
    const n = noeuds[i]
    const enfants = n.libres
      ? [...new Map(n.enfants.map((e) => [c[e], e])).entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, e]) => e)
      : n.enfants
    out.push(`${n.etiquette}(`)
    enfants.forEach((e, k) => { if (k) out.push(','); ecrire(e) })
    out.push(')')
  }
  ecrire(0)
  return out.join('')
}

/** Le nœud de toute chaîne. */
const CHAINE = { etiquette: 'prim:string', enfants: [], libres: false }

/** Le graphe `noeuds` où le type qui tient tous les ids d'un espace de `espaces` tient toute chaîne : le livre d'un projet ajoute des
 *  ids que le type ne dit pas, et l'élagage d'une sauvegarde juge ceux du catalogue (`src/noyau/persistance/elagage.ts`). */
export function aIdsOuverts(noeuds, espaces) {
  const toute = noeuds.length
  const litteral = ({ etiquette }) => (etiquette.startsWith('lit:"') ? [JSON.parse(etiquette.slice(4))] : [])
  const tousLesIds = (textes) => espaces.some((ids) => ids.every((id) => textes.includes(id)))
  const ouverts = noeuds.map((n) => {
    if (n.etiquette !== 'U') return tousLesIds(litteral(n)) ? CHAINE : n
    return tousLesIds(n.enfants.flatMap((e) => litteral(noeuds[e])))
      ? { ...n, enfants: [...n.enfants.filter((e) => !litteral(noeuds[e]).length), toute] } : n
  })
  return [...ouverts, CHAINE]
}

/** Les graphes quotients de `graphes` (nom → nœuds) en un seul, qu'ils partagent : `racines`, le rang de la racine de chacun, et
 *  `noeuds[i] = [étiquette, ...rangs des enfants]`. */
export function formesPartagees(graphes) {
  const noeuds = [], departs = {}
  for (const [nom, g] of Object.entries(graphes)) {
    const decalage = noeuds.length
    departs[nom] = decalage
    noeuds.push(...g.map((n) => ({ ...n, enfants: n.enfants.map((e) => e + decalage) })))
  }
  const c = couleurs(noeuds), rangs = new Map(), aEcrire = []
  const rang = (i) => {
    if (!rangs.has(c[i])) { rangs.set(c[i], rangs.size); aEcrire.push(i) }
    return rangs.get(c[i])
  }
  const racines = Object.fromEntries(Object.entries(departs).map(([nom, i]) => [nom, rang(i)]))
  const sortie = []
  for (let k = 0; k < aEcrire.length; k++) {
    const { etiquette, enfants } = noeuds[aEcrire[k]]
    sortie.push([etiquette, ...enfants.map(rang)])
  }
  return { racines, noeuds: sortie }
}

/** Une racine dont la forme atteint `any`/`unknown` : son format ne se dérive pas. */
export class FormatNonDerivable extends Error {
  constructor(constante, chemins) {
    super(`gen-formats : ${constante} atteint any/unknown, son format ne se dérive pas :\n${chemins.map((c) => `  ${c}`).join('\n')}`)
    this.name = 'FormatNonDerivable'
    this.chemins = chemins
  }
}

/**
 * Le programme de `racineDuDepot` qui calcule les formats, `recouvrement` (chemin relatif → texte)
 * par-dessus le disque. `avant` : fichiers du dépôt chargés AVANT la sonde (ordre de racines) ; `extra` :
 * alias de sonde ajoutés à ceux des `racines`. REND `lire({ checker, alias })`, `alias` = nom → déclaration.
 */
function dansLeProgramme({ racineDuDepot = RACINE_DU_DEPOT, racines = RACINES, recouvrement = {}, avant = [], extra = '' }, lire) {
  const prog = repoProgram(racineDuDepot, (_, cle) => [...avant.map((f) => `${cle}/${f}`), `${cle}/${SONDE}`], { [SORTIE]: AMORCES_DES_TYPES[SORTIE], [SORTIE_FORMES]: AMORCES_DES_TYPES[SORTIE_FORMES], [SONDE]: texteDeSonde(racines) + extra, ...recouvrement }, {}, { porte: porteDeTousLesProjets })
  const erreurs = []
  try {
    const { checker, program } = prog
    const sf = program.getSourceFile(`${path.resolve(racineDuDepot).replaceAll('\\', '/')}/${SONDE}`)
    const alias = new Map()
    sf.forEachChild((n) => { if (n.name?.text) alias.set(n.name.text, n) })
    return lire({ checker, alias })
  } catch (e) {
    erreurs.push(e)
  } finally {
    libererSessions([prog], erreurs)
  }
}

/**
 * Les formats de `racines` (options de `dansLeProgramme`). REND `[{ constante, format, noeuds }]`, `noeuds` le graphe de forme ;
 * LÈVE `FormatNonDerivable` si une racine atteint `any`/`unknown`.
 */
export function calculerFormats(options = {}) {
  const racines = options.racines ?? RACINES
  return dansLeProgramme(options, ({ checker, alias }) => racines.map((r, i) => {
    const decl = alias.get(`R${i}`)
    const type = checker.getTypeAtLocation(decl.name)
    if (type.flags & require('typescript/sync').TypeFlags.Any) throw new Error(`gen-formats : ${r.module} n'exporte pas le type ${r.type}`)
    const { noeuds, anys } = grapheDeForme(checker, type, decl)
    if (anys.length) throw new FormatNonDerivable(r.constante, anys)
    return { constante: r.constante, format: sha(serialisation(noeuds, couleurs(noeuds))).slice(0, 16), noeuds }
  }))
}

/** Les `definition` de `EtatDeSequence` (`src/noyau/sequenceContract.ts`) que voit le programme des formats,
 *  triés : les familles de séquence dont `FORMAT_SAVE` porte la forme. */
export function defsDeSequence(options = {}) {
  const extra = "export type DEFS = import('./noyau/sequenceContract').EtatDeSequence['definition'];\n"
  return dansLeProgramme({ ...options, extra }, ({ checker, alias }) => {
    const t = checker.getTypeAtLocation(alias.get('DEFS').name)
    return (t.isUnionType() ? t.getTypes() : [t]).map((m) => m.value).sort()
  })
}

/** La racine que relit `relecture.ts`, à côté des contenus de projet. */
const RACINE_RELUE = 'FORMAT_SAVE'

/** Les ids de chaque espace de noms de la donnée (`IdsParEspace`), tels que les types les disent. */
function idsParEspace() {
  const extra = "export type IDS = import('./data/schemas/_ids.generated').IdsParEspace;\n"
  return dansLeProgramme({ extra }, ({ checker, alias }) => {
    const lieu = alias.get('IDS')
    return checker.getPropertiesOfType(checker.getTypeAtLocation(lieu.name)).map((p) => {
      const t = checker.getTypeOfSymbolAtLocation(p, lieu)
      return (t.isUnionType() ? t.getTypes() : [t]).flatMap((m) => (typeof m.value === 'string' ? [m.value] : []))
    }).filter((ids) => ids.length)
  })
}

const texteDesFormes = (formats) => {
  const espaces = idsParEspace()
  const graphes = Object.fromEntries(formats.filter((e, i) => e.constante === RACINE_RELUE || i >= RACINES.length).map((e) => [e.constante, aIdsOuverts(e.noeuds, espaces)]))
  return '// GÉNÉRÉ par scripts/gen-formats.mjs (MyEdO/game#7875) — jamais édité, jamais commité.\n'
    + `export const FORMES_PERSISTEES: string = '${JSON.stringify(formesPartagees(graphes)).replace(/[\\']/g, '\\$&')}';\n`
}

const formatsDuDepot = () => calculerFormats({ racines: [...RACINES, ...racinesDesProjets()] })

const constanteDesProjets = 'FORMAT_DES_CONTENUS_DE_PROJET'

const texteDeSortie = (formats) =>
  `// GÉNÉRÉ par scripts/gen-formats.mjs (#2404) — jamais édité, jamais commité.\n`
  + formats.slice(0, RACINES.length).map((e) => `export const ${e.constante} = '${e.format}';\n`).join('')
  + `\nexport const ${constanteDesProjets} = {\n`
  + formats.slice(RACINES.length).map((e) => `  [${JSON.stringify(e.constante)}]: '${e.format}',\n`).join('')
  + '} as const;\n'

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const formats = formatsDuDepot()
  return new Map([[SORTIE, texteDeSortie(formats)], [SORTIE_FORMES, texteDesFormes(formats)]])
}

export function* produire() {
  const formats = formatsDuDepot()
  for (const [i, e] of formats.entries()) {
    const nom = i < RACINES.length ? e.constante : `${constanteDesProjets}[${JSON.stringify(e.constante)}]`
    console.log(`gen-formats — ${nom} = ${e.format} (${e.noeuds.length} nœuds)`)
  }
  for (const [path, out] of [[SORTIE, texteDeSortie(formats)], [SORTIE_FORMES, texteDesFormes(formats)]]) yield {
    out,
    path,
    staleMsg: `gen-formats — ${path} est PÉRIMÉ (diverge des types persistés).`,
    rerunMsg: '  → relancer `npm run gen`.',
  }
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
