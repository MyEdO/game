// Découpe `src/i18n/messages/fr.ts` : un fichier par domaine, un préfixe dans un seul domaine, chaque ligne et chaque
// commentaire repris tels quels. Avec --verifier <révision>, prouve l'arbre au lieu de l'écrire.
// node decouper-fr.mjs <fr.domaines.json> [--verifier <révision>]
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const { parseSync } = createRequire(`${process.cwd()}/package.json`)('oxc-parser')
const FR = 'src/i18n/messages/fr.ts'
const DOSSIER = 'src/i18n/messages/fr'
const domaines = Object.fromEntries(Object.entries(JSON.parse(readFileSync(process.argv[2], 'utf8'))).map(([d, p]) => [d, p.split(/\s+/)]))
const domaineDe = new Map()
for (const [d, prefixes] of Object.entries(domaines)) for (const p of prefixes) {
  if (domaineDe.has(p)) throw new Error(`préfixe ${p} dans ${domaineDe.get(p)} et ${d}`)
  domaineDe.set(p, d)
}

/** Les entrées de l'objet `nom` : clé, valeur, et texte avec les commentaires qui la précèdent et celui de sa ligne. */
function entrees(source, nom) {
  const { program } = parseSync('x.ts', source)
  const declaration = program.body.map((n) => n.declaration ?? n).filter((d) => d.type === 'VariableDeclaration').flatMap((d) => d.declarations).find((d) => d.id.name === nom)
  let objet = declaration.init
  while (objet.type !== 'ObjectExpression') objet = objet.expression
  let fin = objet.start + 1
  const lues = []
  for (const p of objet.properties) {
    const debut = fin
    fin = p.end + /^\s*,?[ \t]*(?:\/\/[^\n]*)?/.exec(source.slice(p.end))[0].length
    if (p.type === 'SpreadElement') continue
    const texte = source.slice(debut, fin).trim()
    lues.push({ cle: String(p.key.value ?? p.key.name), texte: /^[^]*,\s*(?:\/\/[^\n]*)?$/.test(texte) && source.slice(p.end, fin).includes(',') ? texte : `${texte},` })
  }
  return { objet, lues, reste: source.slice(fin, objet.end - 1).trim() }
}

const revision = process.argv[3] === '--verifier' ? process.argv[4] : null
const depart = revision ? execFileSync('git', ['show', `${revision}:${FR}`], { encoding: 'utf8', maxBuffer: 1 << 28 }) : readFileSync(FR, 'utf8')
const { lues, reste } = entrees(depart, 'fr')
if (reste) throw new Error(`texte après la dernière clé : ${reste}`)
const orphelins = [...new Set(lues.map((e) => e.cle.split('.')[0]))].filter((p) => !domaineDe.has(p))
if (orphelins.length) throw new Error(`préfixes sans domaine : ${orphelins.join(' ')}`)
const attendues = Object.keys(domaines).map((d) => [d, lues.filter((e) => domaineDe.get(e.cle.split('.')[0]) === d)])

if (revision) {
  let ecarts = 0
  for (const [d, avant] of attendues) {
    const apres = entrees(readFileSync(`${DOSSIER}/${d}.ts`, 'utf8'), d).lues
    const n = Math.max(avant.length, apres.length)
    for (let i = 0; i < n; i += 1) if (avant[i]?.texte !== apres[i]?.texte) { ecarts += 1; console.log(`ÉCART ${d} : ${avant[i]?.cle ?? '(rien)'} → ${apres[i]?.cle ?? '(rien)'}`); break }
  }
  console.log(`${lues.length} clés au départ, ${attendues.length} fichiers, ${ecarts} en écart`)
  process.exit(ecarts ? 1 : 0)
}

mkdirSync(DOSSIER, { recursive: true })
const table = [...domaineDe].map(([p, d]) => `  ${p}: '${d}';`).join('\n')
writeFileSync(`${DOSSIER}/domaines.ts`, `/** Le fichier de chaque préfixe de clé. */
type DomaineDuPrefixe = {
${table}
};

type PrefixeDe<D> = { [P in keyof DomaineDuPrefixe]: DomaineDuPrefixe[P] extends D ? P : never }[keyof DomaineDuPrefixe];

/** Les textes d'un domaine : ses préfixes, et eux seuls. */
export type TextesDe<D extends DomaineDuPrefixe[keyof DomaineDuPrefixe]> = Readonly<Record<\`\${PrefixeDe<D>}.\${string}\`, string>>;
`)
for (const [d, siennes] of attendues)
  writeFileSync(`${DOSSIER}/${d}.ts`, `import type { TextesDe } from './domaines';\n\nexport const ${d} = {\n${siennes.map((e) => `  ${e.texte}`).join('\n')}\n} as const satisfies TextesDe<'${d}'>;\n`)
const { objet } = entrees(depart, 'fr')
const noms = Object.keys(domaines).sort()
const type = depart.indexOf('import type')
const imports = noms.map((d) => `import { ${d} } from './fr/${d}';\n`)
const composition = ['{', ...['parametres', ...noms].map((d) => `  ...${d},`), '}'].join('\n')
writeFileSync(FR, [depart.slice(0, type), ...imports, depart.slice(type, objet.start), composition, depart.slice(objet.end)].join(''))
console.log(`${lues.length} clés dans ${noms.length} fichiers : ${attendues.map(([d, e]) => `${d} ${e.length}`).join(', ')}`)
