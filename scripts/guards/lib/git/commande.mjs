/** La COMMANDE git elle-même : son lancement, sa réponse et ses bornes. Réservée à l'hôte (`gitHorsHote.mjs`) : un
 *  appelant pose une question ou joue un geste, il ne tient jamais la commande. */
import { environnementDeLecture, porteUnControle } from '../requeteMesuree.mjs'
import { spawnSync } from 'node:child_process'
import { join, relative, resolve, sep } from 'node:path'
import { BACKOFFS_MS, MARQUE_REJEU, attendreSync, estEchecDeChargement, rejeux } from '../spawnResilient.mjs'
import { exigerLaPorte } from '../serrureDesProjets.mjs'
import { ENV_GIT_FEINT, estShaComplet, INDEX_DU_DEPOT, MARQUE_FEINTE, OPTIONS_DE_L_HOTE, racineSurDisque } from './reperes.mjs'
import { BorneAbsente, classer, GitIndisponible, indisponible } from './verdict.mjs'

/** Les codes d'une ÉCRITURE de l'entrée qui perd la course contre un processus sorti sans la lire :
 *  `EPIPE` (POSIX), `EOF` (win32, mesuré : `spawnSync` d'un processus sorti en 128 sous 8 Mo d'entrée). */
const ENTREE_NON_LUE = new Set(['EPIPE', 'EOF'])

/**
 * Le résultat de `spawnSync` dont l'entrée n'a pas été lue en entier (`ENTREE_NON_LUE`), dit par le
 * processus lui-même : sorti en échec, sa cause est son statut et son `stderr` — l'erreur d'écriture
 * de l'entrée, conséquence de sa sortie, est retirée ; sorti en 0, il a répondu sans lire toute sa
 * question, et l'erreur se NOMME. Tout autre résultat est rendu tel quel. PUR.
 * @param {any} vu @param {string} commande
 */
function sansEntreeNonLue(vu, commande) {
  if (!ENTREE_NON_LUE.has(vu?.error?.code) || typeof vu.status !== 'number') return vu
  if (vu.status !== 0) return { ...vu, error: undefined }
  return { ...vu, error: new Error(`${commande} est sorti en 0 sans lire son entrée en entier (${vu.error.code})`) }
}

/** Lancement avec rejeu du processus qui n'a pas démarré. `spawn`/`attendre` injectables (mesure).
 *  `env` : l'environnement du processus (`envDeDepotForge`, `depotGabarit.mjs`), celui du parent par défaut.
 *  Une entrée que le processus n'a pas lue ne masque jamais son statut (`sansEntreeNonLue`). */
export function lancer(commande, args, { cwd, spawn = spawnSync, attendre = attendreSync, site = 'gitPorte', journal = process.stderr, timeout, entree, env, encodage = 'utf8' } = {}) {
  for (let essai = 0; ; essai += 1) {
    const stdio = [entree === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe']
    const vu = sansEntreeNonLue(spawn(commande, args, { cwd, env, encoding: encodage, maxBuffer: 1 << 28, stdio, timeout, input: entree }), commande)
    if (!estEchecDeChargement(vu?.status) || essai >= BACKOFFS_MS.length) return vu
    rejeux.total += 1
    journal.write(`${MARQUE_REJEU} : ${site} — ${commande} (essai ${essai + 2}/${BACKOFFS_MS.length + 1})\n`)
    attendre(BACKOFFS_MS[essai])
  }
}

/** @typedef {Readonly<{ cwd: string, [MARQUE_DEPOT]: true }>} Depot */

/** La marque d'une poignée `depotDe` : un `{ cwd }` écrit à la main n'est pas un `Depot`. */
export const MARQUE_DEPOT = Symbol('Depot')

/** L'état de chaque DÉPÔT (`depotDe`), privé : son lanceur, et ce qui se lit une fois hors fournisseur
 *  d'environnement — la version de git (`exigerMergeTree`) et l'arbre vide (`arbreVide`). L'appelant
 *  d'une question ne tient jamais git. */
export const lanceurs = new WeakMap()

/** Le dossier que couvre le pathspec `spec` de `cwd` : son préfixe LITTÉRAL, coupé au dossier de son premier joker
 *  (un joker traverse `/`, `git help glossary`, « pathspec ») ; la racine pour un pathspec magique. */
function couvertPar(cwd, racine, spec) {
  if (spec.startsWith(':')) return racine
  const joker = spec.search(/[*?[\\]/)
  return resolve(cwd, joker < 0 ? spec : spec.slice(0, spec.lastIndexOf('/', joker) + 1))
}

/** Refuse que `passerelle` lise DANS une zone gardée (`exigerLaPorte`) sans la passe de `depot`
 *  (`depotDe(cwd, { porte })`) : `pathspecs` relatifs à `cwd` (tout l'arbre sans), `rels` depuis la racine. Rend les
 *  chemins, depuis la racine, des zones que couvre un pathspec ANCÊTRE et que la passe n'admet pas entières : la lecture
 *  les exclut (`exclusions`, `horsDesZones`). Hors de tout dépôt, rien à garder. */
export function exigerLaPorteDuDepot(depot, passerelle, { pathspecs, rels }) {
  const hote = lanceurDe(depot)
  if (hote.racine === undefined) hote.racine = racineSurDisque(hote.cwd)
  if (hote.racine === null) return []
  if (rels) {
    for (const rel of rels) exigerLaPorte(resolve(hote.racine, rel), hote.porte, passerelle)
    return []
  }
  const cwd = resolve(hote.cwd)
  const couverts = pathspecs.length ? pathspecs.map((spec) => couvertPar(cwd, hote.racine, spec)) : [cwd]
  return [...new Set(couverts.flatMap((abs) => exigerLaPorte(abs, hote.porte, passerelle, { ancetres: true })
    .map(({ sous }) => relative(hote.racine, join(abs, sous)).split(sep).join('/'))))]
}

/** Les pathspecs qui excluent les zones `zones` (`exigerLaPorteDuDepot`), depuis la racine (`git help glossary`,
 *  « exclude ») ; une lecture sans autre pathspec lit alors tout l'arbre hors d'elles. */
export const exclusions = (zones) => zones.map((zone) => `:(top,exclude)${zone}`)

/** Les `chemins` (depuis la racine) hors des zones `zones` : le filtre d'une sous-commande sans magie d'exclusion
 *  (`ls-tree`). */
export const horsDesZones = (chemins, zones) => chemins.filter((c) => !zones.some((zone) => c === zone || c.startsWith(`${zone}/`)))

export function lanceurDe(depot) {
  const lanceur = lanceurs.get(depot)
  if (!lanceur) throw new TypeError('gitPorte : un dépôt se construit par `depotDe(cwd)`')
  return lanceur
}

/** Une règle de `ENV_GIT_FEINT` bien formée. PUR. */
const estRegleFeinte = (r) =>
  Array.isArray(r?.si) && r.si.every((mot) => typeof mot === 'string') && (r.absent === true
    ? ['status', 'stdout', 'stderr'].every((champ) => r[champ] === undefined)
    : r.absent === undefined && Number.isInteger(r.status) && ['stdout', 'stderr'].every((flux) => r[flux] === undefined || typeof r[flux] === 'string'))

/** Le résultat de `spawnSync` d'un exécutable introuvable (`ENOENT`, nodejs.org/api/child_process.html). */
const spawnIntrouvable = (commande) => ({
  status: null,
  error: Object.assign(new Error(`spawnSync ${commande} ENOENT`), { code: 'ENOENT', syscall: `spawnSync ${commande}`, path: commande }),
})

/**
 * La réponse FEINTE (`ENV_GIT_FEINT` de `env`) à `git <argv>`, sous la forme d'un résultat de
 * `spawnSync`, marquée sur `journal` (`MARQUE_FEINTE`) ; `null` sans règle qui s'y applique. Une valeur
 * mal formée est une panne de spawn NOMMÉE.
 * @param {NodeJS.ProcessEnv} env @param {string[]} argv @param {string} site
 */
export function feinteDeGit(env, argv, site, journal = process.stderr) {
  const brut = env[ENV_GIT_FEINT]
  if (!brut) return null
  let regles
  try { regles = JSON.parse(brut) } catch (e) {
    if (!(e instanceof SyntaxError)) throw e
    return { status: null, error: new Error(`${ENV_GIT_FEINT} illisible : ${e.message}`) }
  }
  if (!Array.isArray(regles) || !regles.every(estRegleFeinte)) {
    return { status: null, error: new Error(`${ENV_GIT_FEINT} : une liste de règles { si, status, stdout?, stderr? } ou { si, absent: true } est attendue — ${brut}`) }
  }
  const regle = regles.find((r) => r.si.every((mot) => argv.includes(mot)))
  if (!regle) return null
  journal.write(`${MARQUE_FEINTE} : ${site} (${regle.absent ? 'absent' : regle.status})\n`)
  return regle.absent ? spawnIntrouvable('git') : { status: regle.status, stdout: regle.stdout ?? '', stderr: regle.stderr ?? '' }
}

// #2475 / #2477
export function environnementDe(depot) {
  const { env } = lanceurDe(depot)
  const fournisseur = typeof env === 'function'
  const environnement = fournisseur ? env() : env
  if (fournisseur && (typeof environnement?.then === 'function'
    || Object.prototype.toString.call(environnement) !== '[object Object]'
    || Object.values(environnement).some((valeur) => valeur !== undefined && typeof valeur !== 'string'))) {
    throw new TypeError('gitPorte : fournisseur env — un objet environnement synchrone est attendu, sans promesse ni valeur absente ou invalide')
  }
  return environnement
}

/** `git <args>` dans le dépôt, en union à trois issues. `options` : `OPTIONS_DE_L_HOTE` pour une
 *  lecture, `[]` pour un écrivain, qui garde la configuration de l'utilisateur. `index` : le
 *  `GIT_INDEX_FILE` de CETTE commande seule (`git help git`, « ENVIRONMENT VARIABLES »), `INDEX_DU_DEPOT`
 *  le retire de son environnement ; `encodage` : `'buffer'` rend `stdout` en octets. `LC_ALL=C` : les
 *  motifs qui classent le stderr de git (`MOTIFS_ABSENT`, `HORS_ARBRE`) sont ses messages non traduits. */
export function interroger(depot, args, { entree, timeout, options = OPTIONS_DE_L_HOTE, index, encodage, environnement = environnementDe(depot) } = {}) {
  const { cwd, spawn, attendre } = lanceurDe(depot)
  const argv = [...options, ...args]
  const site = `git ${args[0]}`
  const envDeBase = environnementDeLecture(environnement ?? process.env)
  const envDeLaCommande = index === undefined ? envDeBase
    : index === INDEX_DU_DEPOT ? sansIndexEmprunte(envDeBase)
    : { ...envDeBase, GIT_INDEX_FILE: index }
  const vu = feinteDeGit(environnement ?? process.env, argv, site) ?? lancer('git', argv, { cwd, env: envDeLaCommande, spawn, attendre, entree, timeout, site, encodage })
  return classer(vu, { cwd })
}

/** La sortie d'une lecture réussie, `null` si l'objet est absent ou si le code de sortie n'est pas 0.
 *  C'est le contrat qu'attendent les lecteurs d'image (`lirePostImage?: (chemin) => string | null`).
 *  `indisponible` n'a PAS de repli : `lire` le confie à `enPanne`, ou le JETTE. */
export const sortieOuNull = (union) =>
  union.disponible && !union.absent && union.valeur.status === 0 ? union.valeur.stdout : null

/** `env` sans `GIT_INDEX_FILE`. PURE. @param {NodeJS.ProcessEnv} env */
const sansIndexEmprunte = (env) => Object.fromEntries(Object.entries(env).filter(([cle]) => cle !== 'GIT_INDEX_FILE'))

/** Une INDISPONIBILITÉ de lecture : confiée à `enPanne`, qui fait rendre `null`, sinon JETÉE. */
export function confier(depot, cause) {
  const vu = typeof cause === 'string' ? indisponible(cause) : cause
  const { enPanne } = lanceurDe(depot)
  if (!enPanne) throw new GitIndisponible(vu)
  enPanne(vu.raison, vu)
  return null
}

/** La sortie d'une LECTURE (`sortieOuNull`) ; une indisponibilité va à `confier`. */
export function lire(depot, args, opts) {
  const vu = interroger(depot, args, opts)
  return vu.disponible ? sortieOuNull(vu) : confier(depot, vu)
}

/**
 * La sortie d'une LECTURE EN LOT, dont tout échec LÈVE — indisponibilité (même sous `enPanne`), objet
 * absent ou code non nul : un lot que git ne rend pas n'est le vide d'AUCUN de ses éléments, et le
 * rendre vide ferait passer chacun pour « ne change rien ». `quoi` nomme le lot dans la levée.
 * @param {Depot} depot @param {string[]} args @param {Parameters<typeof interroger>[2]} opts @param {string} quoi
 * @param {(texte: string) => boolean} [valider]
 * @returns {string}
 * @throws {GitIndisponible}
 */
export function lireLeLotOuLever(depot, args, opts, quoi, valider) {
  const vu = interroger(depot, args, opts)
  if (!vu.disponible || vu.absent || vu.valeur.status !== 0) {
    const motif = !vu.disponible ? vu.raison : vu.absent ? 'un objet manque' : `git ${args[0]} sort en ${vu.valeur.status}`
    const diagnostic = vu.disponible && !vu.absent ? vu.valeur : vu.diagnostic
    const flux = [diagnostic?.stdout, diagnostic?.stderr].filter((texte) => texte && !motif.includes(texte)).join('\n')
    throw new GitIndisponible(indisponible(`${quoi} illisible : ${motif}${flux ? ` — ${flux}` : ''}`, {
      issue: !vu.disponible ? vu.issue : vu.absent ? 'mesure' : 'refus', diagnostic,
    }))
  }
  if (valider && !valider(vu.valeur.stdout)) throw new GitIndisponible(indisponible(`${quoi} illisible : format de réponse inattendu`, { diagnostic: vu.valeur }))
  return vu.valeur.stdout
}

/** Une ÉCRITURE de l'hôte, en union : sans `OPTIONS_DE_L_HOTE`, la configuration de l'utilisateur
 *  (identité, signature, proxy, identifiants) fait foi. */
export const ecrire = (depot, args, { timeout, entree, index } = {}) => interroger(depot, args, { entree, timeout, index, options: [] })

/** Les enregistrements que rend `git <args>` sous `-z`, séparés par NUL : l'UNIQUE découpe d'une
 *  sortie de git des portes. `-z` suit la sous-commande. `borne` (`[question, revisions, type]`,
 *  `bornesDe`) : une réponse nulle est jugée contre elle, et une borne absente LÈVE au lieu de rendre
 *  « aucun enregistrement ». */
export function enregistrementsDe(depot, [sousCommande, ...reste], borne) {
  const brut = lire(depot, [sousCommande, '-z', ...reste])
  if (brut === null && borne) bornesDe(depot, ...borne)
  return (brut ?? '').split('\0').filter(Boolean)
}

/**
 * `git <args> --numstat` en entrées `{ plus, moins, chemins }` : `chemins` porte le chemin, ou les
 * deux bouts d'un renommage (`<plus>\t<moins>\t` puis ancien, nouveau), tabulations comprises.
 * `plus`/`moins` valent `null` pour un binaire (`-`).
 * @param {Depot} depot @param {string[]} args @param {Parameters<typeof bornesDe>[1]} [borne] `enregistrementsDe`
 * @returns {{ plus: number | null, moins: number | null, chemins: string[] }[]}
 */
export function numstatDe(depot, args, borne) {
  const champs = enregistrementsDe(depot, args, borne)
  const entrees = []
  for (let i = 0; i < champs.length; i += 1) {
    const [plus, moins, ...reste] = champs[i].split('\t')
    const chemin = reste.join('\t')
    const chemins = chemin ? [chemin] : [champs[i + 1], champs[i + 2]]
    if (!chemin) i += 2
    const nombre = (n) => (n === '-' ? null : Number(n))
    entrees.push({ plus: nombre(plus), moins: nombre(moins), chemins })
  }
  return entrees
}

/** Une révision que l'hôte ne pose pas à git (`revisionsDe`). */
export const revisionFautive = (r) => typeof r !== 'string' || !r || r.startsWith('-') || porteUnControle(r) || r.includes('@{')

/** Les RÉVISIONS d'une question ou d'un geste (`git help revisions`), et les noms qu'un geste pose en
 *  argument positionnel : ni vides, ni des drapeaux, sans caractère de contrôle (`porteUnControle`,
 *  une ligne de `cat-file --batch-check` par borne, `bornesDe`) ni `@{` (reflog, amont :
 *  `cat-file --batch-check` meurt sur un amont absent et perd les bornes suivantes du lot). */
export function revisionsDe(revisions) {
  const faute = revisions.find(revisionFautive)
  if (faute !== undefined || !revisions.length) throw new Error(`plage « ${revisions.join(' ')} » : une révision n'est ni vide ni un drapeau, ni ne porte un caractère de contrôle ou \`@{\``)
  return revisions
}

/**
 * Les BORNES `revisions` d'une `question`, exigées dans le dépôt comme objets de `type` (`<rev>^{type}`,
 * `git help revisions`) par un seul `cat-file --batch-check` : une borne absente LÈVE `BorneAbsente`,
 * sauf un NOM qui se résout vers un objet manquant (`corrompu`). Une indisponibilité suit `lire`
 * (`enPanne`, ou `GitIndisponible`).
 * @param {Depot} depot @param {string} question @param {readonly string[]} revisions
 * @param {'tree' | 'commit'} type @returns {readonly string[]}
 * @throws {BorneAbsente}
 */
export function bornesDe(depot, question, revisions, type) {
  revisionsDe(revisions)
  const brut = lire(depot, ['cat-file', '--batch-check'], { entree: revisions.map((r) => `${r}^{${type}}\n`).join('') })
  if (brut === null) return revisions
  const lignes = brut.split('\n')
  const absentes = revisions.filter((_, i) => !new RegExp(`^[0-9a-f]+ ${type} `).test(lignes[i] ?? ''))
  if (absentes.length && !corrompu(depot, absentes)) throw new BorneAbsente(question, absentes)
  return revisions
}

/** Les NOMS aux extrémités d'une révision (`git help revisions` : `^<r>`, `<a>..<b>`, `<a>...<b>`,
 *  `<r>^!`, `<r>^@`, `<r>^-<n>`, `<r>^{<type>}`, `<r>~<n>`, `<r>^<n>`) ; un sha complet ne nomme que
 *  lui-même, il n'en est pas. */
const nomsDe = (revision) => revision.replace(/^\^/, '').split(/\.{2,3}/)
  .map((r) => r.replace(/(?:\^\{[^}]*\}|~\d*|\^(?:\d*|[!@]|-\d*))+$/, ''))
  .filter((r) => r && !estShaComplet(r))

/**
 * Une révision lue ABSENTE dont un NOM se résout (`rev-parse --verify --quiet`, sans pelage) vers un
 * objet MANQUANT, vers une étiquette dont la cible pelée MANQUE, ou vers un commit (pelé) dont l'arbre
 * MANQUE (`cat-file --batch-check` de `<sha>`, `<sha>^{}` et `<sha>^{}^{tree}`, `git help revisions`) :
 * le dépôt est CORROMPU, ce n'est pas une absence. La panne suit `confier` ; `false` sinon.
 * @param {Depot} depot @param {readonly string[]} revisions @returns {boolean}
 */
export function corrompu(depot, revisions) {
  for (const nom of revisions.flatMap(nomsDe)) {
    const sha = lire(depot, ['rev-parse', '--verify', '--quiet', nom])?.trim()
    if (!sha) continue
    const lot = (lire(depot, ['cat-file', '--batch-check'], { entree: `${sha}\n${sha}^{}\n${sha}^{}^{tree}\n` }) ?? '').split('\n')
    const [objet = '', pele = '', arbre = ''] = lot
    const manque = objet.endsWith(' missing') ? sha
      : pele.endsWith(' missing') ? `${sha}^{}`
        : / commit /.test(pele) && arbre.endsWith(' missing') ? `${sha}^{}^{tree}` : null
    if (!manque) continue
    confier(depot, `dépôt corrompu : ${nom} → ${manque} manquant`)
    return true
  }
  return false
}

/** `null` pour la réponse ABSENTE d'une question sur `revisions`, après `corrompu`. @param {Depot} depot @param {readonly string[]} revisions */
export const absentSaufCorrompu = (depot, revisions) => {
  corrompu(depot, revisions)
  return null
}

/**
 * La lecture `rev-list <options>` de la plage `revisions`, passées par l'entrée (`--stdin`, `git help
 * rev-list`) : leur nombre ne borne pas la ligne de commande. `[args, opts]` de `lire`.
 * @param {readonly string[]} options @param {readonly string[]} revisions @returns {[string[], { entree: string }]}
 */
export const lectureDePlage = (options, revisions) =>
  [['rev-list', ...options, '--stdin', '--'], { entree: revisionsDe(revisions).map((r) => `${r}\n`).join('') }]

export const CONTRATS_DE_DERIVATION = [{ fonction: confier, retour: { type: 'null' } }]
