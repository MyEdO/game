// Réécrit les citations d'un fichier découpé (commentaires, docs) vers le module qui porte le symbole cité à côté.
// Sans symbole voisin, la citation vise le dossier. Les fichiers à reprendre à la main se nomment après la répartition.
// Un nom donné avec son extension ne prend que les citations qui la portent (un nom courant de la langue).
// node citer-les-modules.mjs <nom d'origine> <dossier d'arrivée, relatif à son parent> <decoupage.json> [exclu…]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const [nomDonne, dossier, decoupage, ...exclus] = process.argv.slice(2)
const origine = nomDonne.replace(/\.ts$/, '')
const moduleDe = new Map(Object.entries(JSON.parse(readFileSync(decoupage, 'utf8'))).flatMap(([module, { decl }]) => decl.map((nom) => [nom, module])))
const HORS = [':!docs/plans', ':!docs/superpowers', ':!.claude/soldes', ':!scripts/ops/sondes', ':!scripts/migrations', ':!audits', ...exclus.map((f) => `:!${f}`)]
const fichiers = execFileSync('git', ['grep', '-lw', origine, '--', ...HORS], { encoding: 'utf8' }).trim().split('\n')
const PORTEE = 160
const citation = new RegExp(`(?<![\\w/-])((?:[\\w.-]+/)*)${origine}(\\.ts)${origine === nomDonne ? '?' : ''}(:\\d+(?:-\\d+)?)?(?:(\\.)(\\w+))?(?![\\w-])`, 'g')

for (const fichier of fichiers) {
  const source = readFileSync(fichier, 'utf8')
  const ecrit = source.replace(citation, (tout, avant, ext, lignes, point, suite, position) => {
    const cite = suite && !moduleDe.has(suite) ? undefined : suite
    if (suite && !cite) return tout
    let symbole = cite
    if (!symbole) {
      const debut = Math.max(0, position - PORTEE)
      const proches = [...source.slice(debut, position + tout.length + PORTEE).matchAll(/[A-Za-z_]\w*/g)]
        .filter((m) => moduleDe.has(m[0]) && /[a-z][A-Z]|_/.test(m[0]))
        .map((m) => ({ nom: m[0], ecart: Math.abs(debut + m.index - position) }))
        .sort((a, b) => a.ecart - b.ecart)
      symbole = proches[0]?.nom
    }
    const module = symbole && moduleDe.get(symbole)
    const nouveau = module ? `${avant}${dossier}/${module}${ext ?? ''}${point ? `.${suite}` : ''}` : `${avant}${dossier}/`
    const ligne = source.slice(0, position).split('\n').length
    console.log(`${fichier}:${ligne}  ${tout} → ${nouveau}  [${symbole ?? '—'}]`)
    return nouveau
  }).replaceAll(`${dossier}//`, `${dossier}/ et `)
  if (ecrit !== source) writeFileSync(fichier, ecrit)
}
