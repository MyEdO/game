/** Les dépôts jetables des bancs de la porte git. */
import { Buffer } from 'node:buffer'
import assert from 'node:assert/strict'
import { rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { OPTIONS_DE_L_HOTE } from './git/reperes.mjs'
import { depotDe } from './gitPorte.mjs'
import { envDeDepotForge, instanceDeDepot } from './depotGabarit.mjs'
import { gitDe } from '../../test/gitDeBanc.mjs'
import { createHash } from 'node:crypto'

export const ZERO = '0'.repeat(40)

/** Dépôt jetable de DEUX commits : le second AJOUTE `neuf.txt` — la pre-image de ce fichier est le
 *  cas normal de la porte de stock, et c'est un ABSENT, pas une panne. */
export function depot() {
  const { racine, sha: premier } = instanceDeDepot({ fichiers: { 'a.txt': 'a\n' }, message: 'un' })
  const g = gitDe(racine)
  writeFileSync(join(racine, 'neuf.txt'), 'n\n')
  g('add', '-A'); g('commit', '-q', '-m', 'deux')
  return { racine, premier, second: g('rev-parse', 'HEAD').trim(), g }
}

export const jeter = (racine) => rmSync(racine, { recursive: true, force: true })

/** Le dépôt forgé de `racine` (`envDeDepotForge`). */
export const forge = (racine) => depotDe(racine, { env: envDeDepotForge() })

/** Un dépôt dont le lanceur est `repondre(args)` : les arguments de git SANS `OPTIONS_DE_L_HOTE`,
 *  la réponse en résultat de `spawnSync`. Aucun git n'est lancé. */
export const depotFeint = (cwd, repondre, enPanne) => depotDe(cwd, { enPanne, spawn: (_git, args) => repondre(args.slice(OPTIONS_DE_L_HOTE.length)) })

/** Un git MUET : code 1, rien sur aucun flux. */
export const muet = (cwd = tmpdir()) => depotFeint(cwd, () => ({ status: 1, stdout: '', stderr: '' }))

// ── CE QUE FAIT LE COMMIT (`ceQueFaitLeCommit`, contre sa base) : des fusions FORGÉES ──────

/** Dépôt jetable de trois fusions sur `main` : une PROPRE (la branche `cote` ajoute `h.txt`), une qui
 *  RÉSOUT un conflit sur `f.txt`, une « maléfique » qui ajoute à `g.txt` une ligne qu'aucun parent ne
 *  porte. `shas` nomme chaque fusion et le commit de branche qui a écrit `h.txt`. */
export function depotDeFusions() {
  const { racine } = instanceDeDepot({ fichiers: { 'f.txt': 'a\nb\nc\n', 'g.txt': 'x\n' }, message: 'socle' })
  const g = gitDe(racine)
  const ecrire = (rel, texte) => writeFileSync(join(racine, rel), texte)
  const tete = () => g('rev-parse', 'HEAD').trim()
  g('checkout', '-q', '-b', 'cote')
  ecrire('h.txt', 'h1\nh2\n'); g('add', 'h.txt'); g('commit', '-q', '-m', 'cote : h')
  const auteurDeH = tete()
  g('checkout', '-q', 'main')
  ecrire('x.txt', 'x\n'); g('add', 'x.txt'); g('commit', '-q', '-m', 'main : x')
  g('merge', '-q', '--no-ff', '-m', 'fusion propre', 'cote')
  const propre = tete()
  g('checkout', '-q', 'cote')
  ecrire('f.txt', 'a\nB-cote\nc\n'); g('commit', '-q', '-am', 'cote : f')
  g('checkout', '-q', 'main')
  ecrire('f.txt', 'a\nB-main\nc\n'); g('commit', '-q', '-am', 'main : f')
  try { g('merge', '-q', 'cote') } catch { /* conflit attendu, résolu ci-dessous */ }
  ecrire('f.txt', 'a\nB-resolu\nc\n'); g('commit', '-q', '-am', 'fusion résolue')
  const resolue = tete()
  g('checkout', '-q', 'cote')
  ecrire('g.txt', 'x\ny\n'); g('commit', '-q', '-am', 'cote : g')
  g('checkout', '-q', 'main')
  g('merge', '-q', '--no-commit', 'cote')
  ecrire('g.txt', 'x\ny\nMAL\n'); g('add', 'g.txt'); g('commit', '-q', '-m', 'fusion maléfique')
  return { racine, auteurDeH, propre, resolue, malefique: tete() }
}

// ── L'HISTOIRE DE HEAD (`histoireDeHead`) : une liste de révisions résolue en UN lot, comme git la
// résout (#2294). ─────────────────────────────────────

/** Un dépôt forgé à racine `scripts/racine.txt`, et ses gestes. */
export function depotDHistoire() {
  const { racine: dossier, sha: racine } = instanceDeDepot({ fichiers: { 'scripts/racine.txt': 'racine\n' }, message: 'racine' })
  const git = gitDe(dossier, { net: true })
  const commit = (marque) => {
    writeFileSync(join(dossier, 'scripts', `${marque}.txt`), `${marque}\n`)
    git('add', '-A')
    git('commit', '-q', '-m', marque)
    return git('rev-parse', 'HEAD')
  }
  return { dossier, racine, git, commit, depot: () => depotDe(dossier, { env: envDeDepotForge() }), jeter: () => jeter(dossier) }
}

/**
 * Deux commits de même parent `racine` dont les shas partagent leurs 7 premiers caractères au moins :
 * l'un dans HEAD, l'autre hors de HEAD. Parmi les seuls commits du graphe de HEAD, un préfixe de 7
 * est unique ; git le résout parmi TOUS les objets du dépôt (`commitsNommes`) et le dit ambigu.
 * Rend le commit de HEAD et la longueur du préfixe COMMUN de la paire.
 */
export function poserUnePaireAmbigue(d, racine) {
  const arbre = d.git('rev-parse', 'HEAD^{tree}')
  const signature = 'mesure <mesure@example.invalid> 1700000000 +0000'
  const shaDuCommit = (message) => {
    const corps = `tree ${arbre}\nparent ${racine}\nauthor ${signature}\ncommitter ${signature}\n\n${message}\n`
    return createHash('sha1').update(`commit ${Buffer.byteLength(corps)}\0${corps}`).digest('hex')
  }
  const vus = new Map()
  let paire = null
  for (let i = 0; !paire; i += 1) {
    const sha = shaDuCommit(`m${i}`)
    const autre = vus.get(sha.slice(0, 7))
    if (autre !== undefined) paire = [autre, i]
    else vus.set(sha.slice(0, 7), i)
  }
  const env = { ...envDeDepotForge(), GIT_AUTHOR_DATE: '1700000000 +0000', GIT_COMMITTER_DATE: '1700000000 +0000' }
  const poser = (i) => gitDe(d.dossier, { env, net: true })('commit-tree', arbre, '-p', racine, '-m', `m${i}`)
  const [dansHead, horsHead] = paire.map(poser)
  assert.equal(dansHead, shaDuCommit(`m${paire[0]}`), 'témoin : le sha forgé est celui que git écrit')
  let commun = 0
  while (dansHead[commun] === horsHead[commun]) commun += 1
  assert.ok(commun >= 7, `témoin : les deux commits partagent ${commun} caractères`)
  d.git('update-ref', 'refs/heads/cote', horsHead)
  d.git('reset', '-q', '--hard', dansHead)
  return { dansHead, commun }
}
