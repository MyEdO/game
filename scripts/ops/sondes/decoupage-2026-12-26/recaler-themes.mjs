// Recale la ligne de début de chaque thème sur sa première déclaration, quand le fichier a changé depuis la révision
// où les thèmes ont été relevés. Une déclaration disparue cède à la suivante de l'ancien fichier.
// node recaler-themes.mjs <fichier> <révision des thèmes> <thèmes.txt> <sortie.txt>
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const { parseSync } = createRequire(`${process.cwd()}/package.json`)('oxc-parser')
const [fichier, revision, themesTxt, sortie] = process.argv.slice(2)
const nomDe = (n) => {
  const d = n.declaration ?? n
  return d.type === 'VariableDeclaration' ? d.declarations[0].id.name : d.id?.name
}
const declarations = (source) => parseSync(fichier, source).program.body
  .filter((n) => n.type !== 'ImportDeclaration' && nomDe(n))
  .map((n) => ({ nom: nomDe(n), ligne: source.slice(0, n.start).split('\n').length }))
const avant = declarations(execFileSync('git', ['show', `${revision}:${fichier}`], { encoding: 'utf8', maxBuffer: 1 << 26 }))
const apres = new Map(declarations(readFileSync(fichier, 'utf8')).reverse().map((d) => [d.nom, d.ligne]))
const recales = readFileSync(themesTxt, 'utf8').trim().split('\n').map((l) => {
  const [ligne, theme] = l.trim().split(/\s+/)
  const repere = avant.find((d) => d.ligne >= Number(ligne) && apres.has(d.nom))
  if (!repere) throw new Error(`thème « ${theme} » : plus aucune de ses déclarations`)
  return { ligne: apres.get(repere.nom), theme, nom: repere.nom }
})
recales.forEach((r, i) => { if (i && r.ligne <= recales[i - 1].ligne) throw new Error(`ordre rompu à « ${r.theme} » (${r.nom})`) })
writeFileSync(sortie, `${recales.map((r) => `${r.ligne} ${r.theme}`).join('\n')}\n`)
console.log(recales.map((r) => `${r.ligne} ${r.theme} ← ${r.nom}`).join('\n'))
