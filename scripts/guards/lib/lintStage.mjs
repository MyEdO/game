// LINT Oxlint (`oxlint.config.mjs`) : `lancerLint` joue l'oxlint de CET arbre (`scripts/lancer-local.mjs`)
// sur les fichiers d'un dossier `cwd`, sous une config posée dans ce dossier qui importe celle de la
// racine ; `lintDeLIndex` est la porte du pre-commit (#2327 A5).
//
// `lintDeLIndex` :
//   · le texte jugé est le blob de l'INDEX (`lireEnLot`), matérialisé sous un dossier temporaire aux
//     mêmes chemins relatifs et jugé par `lancerLint` (`cwd`) : sur l'arbre partagé, le disque porte le
//     WIP d'une autre session que le commit n'embarque pas ;
//   · la config est celle du DISQUE, confrontée à TOUT lancement à celle de l'INDEX fichier par fichier
//     sur sa FERMETURE (`fermetureDeConfig`) : si l'un d'eux diffère (stagé ou disque modifié), SAUT
//     déclaré qui le nomme, jamais un verdict rendu sous une autre config que celle du commit ;
//   · une panne (oxlint absent de l'arbre, config ou index illisible, rapport illisible) est un défaut
//     d'outillage NOMMÉ ; le pre-commit l'AVERTIT comme tout défaut de lint (#2327 A8), la gate `lint` rejuge.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { EXTENSIONS_DE_SCRIPT } from './dialecte.mjs'
import { INDEX } from './git/reperes.mjs'
import { lireEnLot, listerImage } from './git/images.mjs'
import { SKILLS, racinesDeModsParmi } from '../../mods/racines.mjs'
import { manifestesReguliersDeLIndex } from '../../mods/manifestesIndex.mjs'
import { clotureDImports } from './importGraph.mjs'

/** La racine de CET arbre, dont `fermetureDeConfig` charge la config. */
const CET_ARBRE = resolve(fileURLToPath(new URL('../../../', import.meta.url)))

export const BUDGET_DE_LIGNE = 16000
export function lotsDeLigne(fichiers, budget = BUDGET_DE_LIGNE) {
  const lots = []
  let lot = [], taille = 0
  for (const f of fichiers) {
    if (lot.length && taille + f.length + 1 > budget) { lots.push(lot); lot = []; taille = 0 }
    lot.push(f); taille += f.length + 1
  }
  if (lot.length) lots.push(lot)
  return lots
}
const defautOutillage = message => ({ site: '(lint)', gravite: 'erreur', regle: '(outillage)', message })
export function nomDeRegle(code) {
  if (!code) return '(parse)'
  const m = /^([^()]+)\(([^()]+)\)$/.exec(code)
  return m ? (m[1] === 'eslint' ? m[2] : `${m[1]}/${m[2]}`) : code
}
export function positionDeRapport(diagnostic, cwd, lire = fichier => readFileSync(fichier, 'utf8')) {
  const span = diagnostic.labels?.[0]?.span
  if (!Number.isInteger(span?.line) || !Number.isInteger(span?.column) || span.line < 1 || span.column < 1) throw new Error('position Oxlint invalide')
  const ligne = lire(resolve(cwd, diagnostic.filename)).split('\n')[span.line - 1]
  if (ligne === undefined) throw new Error('ligne Oxlint hors fichier')
  const octets = Buffer.from(ligne)
  const prefixe = octets.subarray(0, span.column - 1).toString('utf8')
  if (span.column - 1 > octets.length || Buffer.byteLength(prefixe) !== span.column - 1) throw new Error('colonne Oxlint hors caractère')
  return { line: span.line, column: prefixe.length + 1 }
}
export function defautsDeRapport(sortieJson, cwd, lire) {
  if (!String(sortieJson).trim()) return []
  let rapport
  try { rapport = JSON.parse(sortieJson) }
  catch (e) { return [defautOutillage(`rapport illisible : ${e.message}`)] }
  if (!Array.isArray(rapport?.diagnostics)) return [defautOutillage('rapport illisible : diagnostics Oxlint absents')]
  const base = resolve(cwd).replaceAll('\\', '/') + '/'
  const defauts = []
  for (const m of rapport.diagnostics) {
    if (typeof m.filename !== 'string' || typeof m.message !== 'string' || !['error', 'warning'].includes(m.severity)) return [defautOutillage('rapport illisible : diagnostic Oxlint invalide')]
    const file = m.filename.replaceAll('\\', '/')
    const rel = file.startsWith(base) ? file.slice(base.length) : file
    let pos
    try { pos = positionDeRapport(m, cwd, lire) }
    catch (e) { return [defautOutillage(`rapport illisible : ${e.message}`)] }
    defauts.push({ site: `${rel}:${pos.line}:${pos.column}`, gravite: m.severity === 'error' ? 'erreur' : 'avertissement', regle: nomDeRegle(m.code), message: m.message })
  }
  return defauts
}
/** @param {string} racine @param {string[]} fichiers @param {{cwd: string, budget?:number, configuration?:object}} options */
export function lancerLint(racine, fichiers, { cwd, budget = BUDGET_DE_LIGNE, configuration }) {
  if (!fichiers.length) return { defauts: [], brut: '', stdout: '', codeSortie: 0 }
  let appel
  try { appel = appelDuLint(racine) }
  catch (e) { return { defauts: [defautOutillage(`script lint illisible — ${String(e?.message ?? e).trim().split('\n')[0]}`)], brut: '', stdout: '', codeSortie: 1 } }
  const config = join(cwd, `.lint-${process.pid}-${Math.random().toString(36).slice(2)}.config.mjs`)
  writeFileSync(config, `import { configurationPourRacine } from ${JSON.stringify(pathToFileURL(join(racine, CONFIG_LINT)).href)};\nexport default {...configurationPourRacine(${JSON.stringify(cwd)}),...${JSON.stringify(configuration ?? {})}};\n`)
  try {
    const lancements = lotsDeLigne(fichiers, budget).map(lot => lancerUnLot(racine, appel, lot, cwd, config))
    const rapports = lancements.map(l => { try { return JSON.parse(l.stdout) } catch { return {} } })
    return { defauts: lancements.flatMap(l => l.defauts), brut: lancements.map(l => l.brut).join('\n'), codeSortie:Math.max(...lancements.map(l=>l.codeSortie)), stdout: JSON.stringify({diagnostics:rapports.flatMap(r=>r.diagnostics??[]),number_of_files:rapports.reduce((n,r)=>n+(r.number_of_files??0),0)}) }
  } finally { unlinkSync(config) }
}
/**
 * L'appel oxlint du dépôt, en mots : le script `lint` du `package.json` de `racine` sans sa cible `.`, sa SEULE
 * déclaration (`lancerUnLot`, ligne de relance de `scripts/test/perimetre.mjs`).
 * @param {string} racine @returns {string[]}
 */
export function appelDuLint(racine) {
  const mots = String(JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8')).scripts?.lint ?? '').trim().split(/\s+/)
  const cible = mots.indexOf('.')
  if (cible < 0 || mots[3] !== '--' || !mots.includes('--config')) throw new Error('script `lint` hors de la forme `node <lanceur> <paquet> -- <outil> --config <config> … .`')
  return mots.toSpliced(cible, 1)
}

/** La config du dépôt, relative à sa racine. */
export const CONFIG_LINT = 'oxlint.config.mjs'

/**
 * La FERMETURE de `oxlint.config.mjs` sous `racine`, en chemins POSIX relatifs : la config, ses
 * `jsPlugins` locaux lus sur l'objet CHARGÉ (la config de CET arbre, que `lancerLint` joue), leurs imports relatifs
 * transitifs (`clotureDImports`), et les fichiers que la config lit au chargement (`LECTURES_DE_CONFIG`).
 * Config absente du disque de `racine` : elle seule.
 * @param {string} racine @returns {Promise<string[]>}
 */
export async function fermetureDeConfig(racine) {
  const abs = join(racine, CONFIG_LINT)
  if (texteDuDisque(abs) === null) return [CONFIG_LINT]
  if (resolve(racine) !== CET_ARBRE) throw new Error(`fermetureDeConfig : ${racine} n'est pas cet arbre (${CET_ARBRE}), dont la config est chargée`)
  const { default: config, LECTURES_DE_CONFIG = [] } = await import('../../../oxlint.config.mjs')
  const plugins = (config.jsPlugins ?? [])
    .map((p) => (typeof p === 'string' ? p : p.specifier))
    .filter((spec) => spec.startsWith('.') || isAbsolute(spec))
    .map((spec) => resolve(racine, spec))
  return [...new Set([CONFIG_LINT, ...clotureDImports([CONFIG_LINT, ...plugins], { racine }), ...LECTURES_DE_CONFIG])]
}

/**
 * Lint des `chemins` stagés de `racine`, lus dans l'index de `depot`. REND `{ defauts, saut }` :
 * `saut` NOMME pourquoi rien n'a été jugé (un fichier de `fermetureDeConfig` dont l'index diffère du disque), sinon
 * `null`. Une panne est un défaut d'outillage NOMMÉ.
 * @param {string} racine @param {import('./gitPorte.mjs').Depot} depot @param {readonly string[]} chemins
 * @returns {Promise<{ defauts: ReturnType<typeof defautsDeRapport>, saut: string | null }>}
 */
export async function lintDeLIndex(racine, depot, chemins) {
  const relatifs = chemins.map((c) => String(c).replace(/\\/g, '/'))
  const estScript = (rel) => EXTENSIONS_DE_SCRIPT.some((ext) => rel.endsWith(ext))
  const aJuger = new Set(relatifs.filter(estScript))
  const modsTouches = racinesDeModsParmi(relatifs)
  if (!aJuger.size && !modsTouches.length) return { defauts: [], saut: null }
  let fermeture
  try {
    fermeture = await fermetureDeConfig(racine)
  } catch (e) {
    return { defauts: [defautOutillage(`config illisible — ${String(e?.message ?? e).trim().split('\n')[0]}`)], saut: null }
  }
  let textes
  let manifestes = []
  try {
    if (modsTouches.length || [...aJuger].some((rel) => rel.startsWith(SKILLS))) {
      const skills = listerImage(depot, INDEX, SKILLS)
      for (const rel of skills) {
        if (modsTouches.some((racineMod) => rel.startsWith(racineMod)) && estScript(rel)) aJuger.add(rel)
      }
      manifestes = manifestesReguliersDeLIndex(depot, skills)
    }
    textes = lireEnLot(depot, INDEX, [...new Set([...aJuger, ...fermeture, ...manifestes])])
  } catch (e) {
    return { defauts: [defautOutillage(`index illisible — ${String(e?.message ?? e).trim().split('\n')[0]}`)], saut: null }
  }
  const ecart = fermeture.find((rel) => textes.get(rel) !== texteDuDisque(join(racine, rel)))
  if (ecart !== undefined)
    return { defauts: [], saut: `${ecart} de l'index diffère du disque : aucun verdict sous une autre config que celle du commit` }
  const presents = [...aJuger].filter((rel) => textes.get(rel) != null)
  if (!presents.length) return { defauts: [], saut: null }
  const dossier = mkdtempSync(join(tmpdir(), 'lint-index-'))
  try {
    for (const rel of [...presents, ...manifestes]) {
      mkdirSync(dirname(join(dossier, rel)), { recursive: true })
      writeFileSync(join(dossier, rel), textes.get(rel))
    }
    return { defauts: lancerLint(racine, presents, { cwd: dossier }).defauts, saut: null }
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

/** Le texte d'un fichier du disque, `null` s'il est absent. @param {string} chemin */
function texteDuDisque(chemin) {
  try {
    return readFileSync(chemin, 'utf8')
  } catch {
    return null
  }
}

function lancerUnLot(racine, [, lanceur, paquet, separateur, ...outil], lot, cwd, config) {
  const options = outil.map((mot, i) => (outil[i - 1] === '--config' ? config : mot))
  const args = [join(racine, lanceur), paquet, '--cwd', cwd, separateur, ...options, '--format', 'json', '--no-error-on-unmatched-pattern', ...lot]
  let stdout, stderr = '', lancement = '', echec = false, codeSortie = 0
  try { stdout = execFileSync(process.execPath, args, { cwd: racine, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }) }
  catch (e) { echec = true; codeSortie = Number.isInteger(e.status) ? e.status : 1; stdout = String(e.stdout ?? ''); stderr = String(e.stderr ?? ''); lancement = String(e.message ?? '') }
  const defauts = defautsDeRapport(stdout, cwd)
  if (echec && !defauts.length) defauts.push(defautOutillage(`oxlint a échoué sans rapport : ${(stderr || stdout || lancement).trim().split('\n')[0] || '(aucune sortie)'}`))
  if (!echec && !stdout.trim()) defauts.push(defautOutillage('oxlint a réussi sans rapport'))
  return { defauts, brut: stdout + stderr, stdout, codeSortie }
}
