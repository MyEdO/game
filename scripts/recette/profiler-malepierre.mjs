import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { syntheseIA } from './bilan-ia.mjs'

const aide = `npm run malepierre:profiler -- [--semaines 1] [--graine 7919] [--sortie dist/profil-ia.json]
  Mesure 1 à 3 semaines avec une graine entière positive. La sortie doit être nouvelle.
npm run malepierre:profiler -- --lire chemin.json
  Affiche le bilan hors ligne, sans construire la page ni ouvrir de navigateur.`

async function executer() {
  const { values } = parseArgs({ options: {
    semaines: { type: 'string' }, graine: { type: 'string' }, sortie: { type: 'string' },
    lire: { type: 'string' }, aide: { type: 'boolean' },
  } })
  if (values.aide) return aide
  if (values.lire !== undefined) {
    if (!values.lire || Object.keys(values).length !== 1) throw new Error('--lire attend uniquement le chemin du relevé')
    return syntheseIA(JSON.parse(readFileSync(values.lire, 'utf8')))
  }
  const semaines = Number(values.semaines ?? 1)
  const graine = Number(values.graine ?? 7919)
  const sortie = values.sortie ?? 'dist/profil-ia.json'
  if (!Number.isInteger(semaines) || semaines < 1 || semaines > 3) throw new Error('--semaines attend 1, 2 ou 3')
  if (!Number.isSafeInteger(graine) || graine < 1) throw new Error('--graine attend un entier positif')
  if (!sortie) throw new Error('--sortie attend un chemin')
  if (lstatSync(sortie, { throwIfNoEntry: false })) throw new Error(`${sortie} existe déjà. Utilisez --lire ou choisissez une autre sortie.`)
  mkdirSync(dirname(sortie), { recursive: true })
  const { mesurerSemaines } = await import('./semaines-malepierre.mjs')
  const releve = await mesurerSemaines({ semaines, graine })
  writeFileSync(sortie, JSON.stringify(releve), { flag: 'wx' })
  return `Relevé enregistré dans ${sortie}\n${syntheseIA(releve)}`
}

try {
  console.log(await executer())
} catch (erreur) {
  console.error(`Profilage Malepierre — ${erreur.message}`)
  process.exitCode = 1
}
