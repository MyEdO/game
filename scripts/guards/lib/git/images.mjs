/** Les IMAGES d'un dépôt git : arbre de travail, index, arbre d'un commit, blobs, attributs, fichiers ignorés. L'hôte :
 *  `gitPorte.mjs`. */
import { porteUnControle } from '../requeteMesuree.mjs'
import { Buffer } from 'node:buffer'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import {
  bornesDe,
  confier,
  enregistrementsDe,
  environnementDe,
  exclusions,
  exigerLaPorteDuDepot,
  horsDesZones,
  interroger,
  lanceurDe,
  lire,
  lireLeLotOuLever,
  revisionsDe,
  sortieOuNull,
} from './commande.mjs'
import { INDEX, SUIVI, TRAVAIL } from './reperes.mjs'
import { GitIndisponible, indisponible, reussi } from './verdict.mjs'
import { configurationDe, racineDe } from '../gitPorte.mjs'

/** Le nombre de champs, type compris, qui précèdent le chemin dans un enregistrement `git status
 *  --porcelain=v2`, par type d'entrée (`git help status`, « Porcelain Format Version 2 »). */
const CHAMPS_V2 = Object.freeze({ 1: 8, 2: 9, u: 10 })

/**
 * L'ÉTAT DE L'ARBRE DE TRAVAIL en entrées `{ etat, chemins }` : `etat` = les deux colonnes `XY`
 * (index, arbre ; espace = inchangé, `??` = non suivi, `git help status`), `chemins` = le chemin, ou
 * le nouveau puis l'ancien pour une entrée de type 2. `git status` n'a pas de plomberie : le lecteur
 * pose les drapeaux qui priment sur la configuration (`status.showUntrackedFiles`, `status.renames`,
 * `diff.ignoreSubmodules`) et lit l'arbre contre un index RAFRAÎCHI, que `--no-optional-locks` ne
 * réécrit pas (#1806). Les zones que la passe du dépôt n'admet pas sont exclues de l'état (`exigerLaPorteDuDepot`).
 * @param {Depot} depot
 * @returns {{ etat: string, chemins: string[] }[]}
 */
export function etatDeLArbre(depot, { ignores = false, strict = false } = {}) {
  const zones = exigerLaPorteDuDepot(depot, 'etatDeLArbre', { pathspecs: [] })
  const texte = lire(depot, ['--no-optional-locks', 'status', '--porcelain=v2', '-z', '--untracked-files=all', ...(ignores ? ['--ignored=matching'] : []), '--no-renames', '--ignore-submodules=none', ...(zones.length ? ['--', ...exclusions(zones)] : [])])
  if (strict && texte === null) throw new Error('git status illisible : ' + depot.cwd)
  const champs = (texte ?? '')
    .split('\0').filter(Boolean)
  const entrees = []
  for (let i = 0; i < champs.length; i += 1) {
    const type = champs[i][0]
    if (type === '?' || type === '!') {
      entrees.push({ etat: type === '!' ? '!!' : '??', chemins: [champs[i].slice(2)] })
      continue
    }
    const n = CHAMPS_V2[type]
    if (!n) throw new Error(`git status --porcelain=v2 illisible : « ${champs[i]} »`)
    const colonnes = champs[i].split(' ')
    const chemins = [colonnes.slice(n).join(' ')]
    if (type === '2') chemins.push(champs[(i += 1)])
    entrees.push({ etat: colonnes[1].replace(/\./g, ' '), chemins })
  }
  return entrees
}

/** Les états `XY` d'un chemin NON FUSIONNÉ (`git help status`, « Short Format »). */
const ETATS_EN_CONFLIT = new Set(['DD', 'AU', 'UD', 'UA', 'DU', 'AA', 'UU'])

/** Les chemins NON FUSIONNÉS de l'arbre (`etatDeLArbre`). @param {Depot} depot @returns {string[]} */
export const cheminsEnConflit = (depot) => etatDeLArbre(depot).filter((e) => ETATS_EN_CONFLIT.has(e.etat)).map((e) => e.chemins[0])

/** Colonnes d'un enregistrement `git ls-files --eol` : `i/<eol>`, `w/<eol>`, `attr/<attributs>`
 *  séparés par des ESPACES (la valeur d'`attr/` en contient), puis une TABULATION et le chemin. */
const COLONNES_EOL = /^i\/(\S*)\s+w\/(\S*)\s+attr\/(.*?)\s*\t(.*)$/s

/**
 * `git ls-files --eol --cached -- <chemins>` en entrées `{ index, travail, attr, chemin }` : les fins
 * de ligne du blob de l'index, du disque, et les attributs déclarés.
 * @param {Depot} depot @param {readonly string[]} chemins
 * @returns {{ index: string, travail: string, attr: string, chemin: string }[]}
 * @throws {Error} enregistrement qui ne suit pas la forme de `COLONNES_EOL`, nommé. Le refus de la serrure : des `chemins`
 *   DANS une zone gardée sans la passe du dépôt ; une zone sous eux que la passe n'admet pas entière est exclue
 *   (`exigerLaPorteDuDepot`).
 */
export function eolsDe(depot, chemins) {
  return enregistrementsDe(depot, ['ls-files', '--eol', '--cached', '--', ...chemins, ...exclusions(exigerLaPorteDuDepot(depot, 'eolsDe', { pathspecs: chemins }))]).map((e) => {
    const m = COLONNES_EOL.exec(e)
    if (!m) throw new Error(`git ls-files --eol illisible : « ${e} »`)
    return { index: m[1], travail: m[2], attr: m[3], chemin: m[4] }
  })
}

/**
 * Les chemins SUIVIS dont l'arbre de travail s'écarte de l'index (`diff --name-only`, `git help diff`,
 * « git diff [<options>] [--] [<path>...] »), suppressions comprises, sous `pathspecs` (tout l'arbre sans), hors des zones
 * que la passe du dépôt n'admet pas (`exigerLaPorteDuDepot`).
 * @param {Depot} depot @param {...string} pathspecs @returns {string[]}
 */
export const ecartsDuTravail = (depot, ...pathspecs) =>
  enregistrementsDe(depot, ['diff', '--name-only', '--no-renames', '--', ...pathspecs, ...exclusions(exigerLaPorteDuDepot(depot, 'ecartsDuTravail', { pathspecs }))])

/**
 * Les FICHIERS qu'une IMAGE git porte sous `dossiers` (tout l'arbre sans dossier), chemins POSIX complets — l'unique listeur
 * d'image des portes : `arbre` = une ref (`ls-tree -r`), `INDEX` (`ls-files --cached`, ce que le
 * commit emporte), `SUIVI` (les mêmes chemins privés de ceux que le disque a perdus, `ls-files
 * --deleted` : ce que `git commit -a` emporte) ou `TRAVAIL` (`SUIVI` plus les non-suivis non ignorés). Un listage de DISQUE commun à deux images
 * rendait un fichier SUPPRIMÉ absent de la pré-image elle-même (#1728).
 * @param {Depot} depot @param {string} arbre @param {...string} dossiers
 * @returns {string[]}
 * @throws {BorneAbsente} la ref `arbre` absente du dépôt. Le refus de la serrure : des `dossiers` DANS une zone gardée
 *   de ce dépôt sans la passe du dépôt ; une zone sous eux que la passe n'admet pas entière est exclue de l'image
 *   (`exigerLaPorteDuDepot`).
 */
export function listerImage(depot, arbre, ...dossiers) {
  const args = arbre === INDEX || arbre === SUIVI ? ['ls-files', '--cached']
    : arbre === TRAVAIL ? ['ls-files', '--cached', '--others', '--exclude-standard']
      : ['ls-tree', '-r', '--name-only', ...revisionsDe([arbre])]
  const zones = exigerLaPorteDuDepot(depot, 'listerImage', { pathspecs: dossiers })
  const ref = args[0] === 'ls-tree'
  const chemins = ref ? horsDesZones(enregistrementsDe(depot, [...args, '--', ...dossiers], ['listerImage', [arbre], 'tree']), zones)
    : enregistrementsDe(depot, [...args, '--', ...dossiers, ...exclusions(zones)])
  if (arbre !== SUIVI && arbre !== TRAVAIL) return chemins
  const perdus = new Set(enregistrementsDe(depot, ['ls-files', '--deleted', '--', ...dossiers, ...exclusions(zones)]))
  return chemins.filter((c) => !perdus.has(c))
}

/**
 * Les entrées DIRECTES de `dossier` parmi des `chemins` complets (`listerImage`) — noms simples,
 * triés, dédupliqués : ce qu'attend `mesurerBudget` (`budget-contexte.mjs`).
 * @param {readonly string[]} chemins @param {string} dossier @returns {string[]}
 */
export function enfantsDirects(chemins, dossier) {
  const prefixe = `${dossier}/`
  const noms = new Set()
  for (const rel of chemins) {
    if (!rel.startsWith(prefixe)) continue
    const nom = rel.slice(prefixe.length).split('/')[0]
    if (nom) noms.add(nom)
  }
  return [...noms].sort()
}

/** Les portées d'une recherche : l'arbre de travail suivi, les non-suivis en plus, l'index. Une
 *  REF est la quatrième. */
const PORTEES = new Set(['', '--untracked', '--cached'])

/**
 * Les FICHIERS qui portent le motif `-E` `motif` sous `pathspecs` (`git grep -l`) — l'unique lecture
 * `git grep` des portes. `grep` n'a pas de plomberie : le lecteur pose les drapeaux qui priment sur la
 * configuration (`color.grep`, `grep.fullName`, #1806). `portee` : `[]` (arbre de travail suivi),
 * `['--untracked']`, `['--cached']` (index) ou `[<ref>]`, dont git préfixe alors chaque chemin. Aucun
 * match (sortie 1) : `[]`.
 * @param {Depot} depot @param {string[]} portee @param {string} motif
 * @param {readonly string[]} pathspecs @returns {string[]}
 * @throws {BorneAbsente} la ref de `portee` absente du dépôt. Le refus de la serrure : des `pathspecs` DANS une zone
 *   gardée sans la passe du dépôt ; une zone sous eux que la passe n'admet pas entière est exclue (`exigerLaPorteDuDepot`).
 */
export function fichiersDuGrep(depot, portee, motif, pathspecs) {
  const ref = portee.length === 1 && !PORTEES.has(portee[0]) && !portee[0].startsWith('-')
  if (portee.length > 1 || (portee.length === 1 && !ref && !PORTEES.has(portee[0]))) throw new Error(`fichiersDuGrep : portée « ${portee.join(' ')} » inconnue`)
  const prefixe = ref ? `${revisionsDe(portee)[0]}:` : ''
  const zones = exigerLaPorteDuDepot(depot, 'fichiersDuGrep', { pathspecs })
  return enregistrementsDe(depot, ['grep', '--no-color', '--full-name', '-l', '-E', '-e', motif, ...portee, '--', ...pathspecs, ...exclusions(zones)], ref ? ['fichiersDuGrep', portee, 'tree'] : undefined)
    .map((c) => c.slice(prefixe.length))
}

/** Un arbre nommé par son id : ce qu'il désigne ne change pas. */
const ID_COMPLET = /^[0-9a-f]{40}([0-9a-f]{24})?$/
/** Les images gardées par un dépôt à `blobs` : la plus ancienne sort. */
const IMAGES_GARDEES = 16

/** L'id de l'objet de chaque chemin de l'arbre `arbre` (`git ls-tree -r -t`), pour un dépôt à `blobs` (`depotDe`) et un
 *  arbre nommé par son id, les textes des chemins que `blobs` retient lus en un lot ; `null` sinon, ou si git ne le rend pas.
 *  @param {Depot} depot @param {string} arbre @returns {Map<string, string> | null} */
function imageDesBlobs(depot, arbre) {
  const { blobs, textes, images } = lanceurDe(depot)
  if (!images || !ID_COMPLET.test(arbre)) return null
  const gardee = images.get(arbre)
  if (gardee) return gardee
  const vu = interroger(depot, ['ls-tree', '-r', '-t', '-z', '--full-tree', arbre])
  const sortie = vu.disponible ? sortieOuNull(vu) : null
  if (sortie === null) return null
  const image = new Map(sortie.split('\0').filter(Boolean).map((ligne) => {
    const tab = ligne.indexOf('\t')
    return [ligne.slice(tab + 1), ligne.slice(0, tab).split(' ')[2]]
  }))
  if (images.size >= IMAGES_GARDEES) images.delete(images.keys().next().value)
  images.set(arbre, image)
  const davance = new Set([...image].filter(([chemin, id]) => !textes.has(id) && blobs(chemin)).map(([, id]) => id))
  if (davance.size) lireLesObjets(depot, [...davance], textes)
  return image
}

/**
 * Lit dans `textes` le texte de chaque objet de `noms` (`git cat-file --batch`), `null` s'il manque. `false` : le lot est
 * une PANNE, confiée (`confier`).
 * @param {Depot} depot @param {readonly string[]} noms @param {Map<string, string | null>} textes @returns {boolean}
 * @throws {Error} sortie qui ne suit pas sa forme `<objet> <type> <taille>`.
 */
function lireLesObjets(depot, noms, textes) {
  const vu = interroger(depot, ['cat-file', '--batch'], { entree: noms.map((nom) => `${nom}\n`).join('') })
  if (!vu.disponible || vu.absent || vu.valeur.status !== 0) {
    confier(depot, vu.disponible ? indisponible(`\`git cat-file --batch\` sans lot (${vu.absent ? 'objet absent' : `status ${vu.valeur.status}`})`, { diagnostic: vu.diagnostic ?? vu.valeur }) : vu)
    return false
  }
  const sortie = Buffer.from(vu.valeur.stdout, 'utf8')
  let p = 0
  for (const nom of noms) {
    const fin = sortie.indexOf(10, p)
    const tete = fin < 0 ? '' : sortie.subarray(p, fin).toString('utf8')
    if (tete.endsWith(' missing')) {
      textes.set(nom, null)
      p = fin + 1
      continue
    }
    const taille = Number(tete.split(' ')[2])
    if (!Number.isInteger(taille) || sortie[fin + 1 + taille] !== 10) throw new Error(`git cat-file --batch illisible à ${nom} : « ${tete} »`)
    textes.set(nom, sortie.subarray(fin + 1, fin + 1 + taille).toString('utf8'))
    p = fin + 2 + taille
  }
  return true
}

/**
 * Le texte de chaque chemin de `rels` dans l'image `arbre` (une ref ou `INDEX`), `null` s'il y est
 * absent — l'unique lecture PAR LOT des portes : un seul `git cat-file --batch`. Un `cat-file` qui ne
 * rend pas son lot est une PANNE, confiée (`confier` : `enPanne` et tout `null`, sinon `GitIndisponible`).
 * @param {Depot} depot @param {string} arbre
 * @param {readonly string[]} rels @returns {Map<string, string | null>}
 * @throws {Error} un chemin à caractère de contrôle (`porteUnControle`), avant le spawn ; sortie de
 *   `cat-file` qui ne suit pas sa forme `<objet> <type> <taille>`. {BorneAbsente} la ref `arbre`
 *   absente du dépôt. Le refus de la serrure : un chemin DANS une zone gardée de ce dépôt sans la passe du
 *   dépôt (`exigerLaPorteDuDepot`).
 */
export function lireEnLot(depot, arbre, rels) {
  /** @type {Map<string, string | null>} */
  const textes = new Map()
  if (!rels.length) return textes
  const prefixe = arbre === INDEX ? ':' : `${revisionsDe([arbre])[0]}:`
  const fautifs = rels.filter((rel) => typeof rel !== 'string' || porteUnControle(rel))
  if (fautifs.length) throw new Error(`lireEnLot : un chemin tient sur une ligne du lot, sans caractère de contrôle — refusés : ${JSON.stringify(fautifs)}`)
  exigerLaPorteDuDepot(depot, 'lireEnLot', { rels })
  const image = imageDesBlobs(depot, arbre)
  const nomDe = image ? (rel) => image.get(rel) : (rel) => `${prefixe}${rel}`
  const { textes: lus = new Map() } = image ? lanceurDe(depot) : {}
  const noms = new Set(rels.map(nomDe).filter((nom) => nom !== undefined && !lus.has(nom)))
  if (noms.size && !lireLesObjets(depot, [...noms], lus)) return new Map(rels.map((rel) => [rel, null]))
  for (const rel of rels) textes.set(rel, lus.get(nomDe(rel)) ?? null)
  if (arbre !== INDEX && !image && [...textes.values()].every((t) => t === null)) bornesDe(depot, 'lireEnLot', [arbre], 'tree')
  return textes
}

/**
 * Les `chemins` IGNORÉS, en UN lot (`check-ignore --stdin -z`, qui rend chacun tel qu'il lui est
 * donné) : un chemin SUIVI qu'un motif couvre ne l'est pas, sauf sous `suivisCompris` (`--no-index`).
 * Code de sortie 1 (aucun ignoré), ou git muet : aucun.
 * @param {Depot} depot @param {readonly string[]} chemins
 * @param {{ suivisCompris?: boolean }} [opts] @returns {Set<string>}
 */
export function cheminsIgnores(depot, chemins, { suivisCompris = false } = {}) {
  if (!chemins.length) return new Set()
  const brut = lire(depot, ['check-ignore', '--stdin', '-z', ...(suivisCompris ? ['--no-index'] : [])], { entree: chemins.map((c) => `${c}\0`).join('') })
  return new Set((brut ?? '').split('\0').filter(Boolean))
}

// git-scm.com/docs/gitignore ; git-scm.com/docs/git-config
export function nonSuivisIgnoresDe(depot) {
  const zones = exigerLaPorteDuDepot(depot, 'nonSuivisIgnoresDe', { pathspecs: [] })
  const brut = lireLeLotOuLever(depot, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z', '--', ...exclusions(zones)], {}, 'non suivis ignorés', (s) => !s || s.endsWith('\0'))
  return new Set(brut.split('\0').filter(Boolean).map((p) => p.replace(/\/$/, '')))
}

/** Les fichiers ignorés de l'arbre de travail que couvrent les pathspecs, sans réduire les dossiers ignorés à leur nom, hors
 * des zones que la passe du dépôt n'admet pas (`exigerLaPorteDuDepot`).
 * @param {Depot} depot @param {...string} pathspecs @returns {string[]} */
export function fichiersIgnoresDe(depot, ...pathspecs) {
  return fichiersSousIgnoreDe(depot, '--others', 'fichiers ignorés', [...pathspecs, ...exclusions(exigerLaPorteDuDepot(depot, 'fichiersIgnoresDe', { pathspecs }))])
}

/** @param {Depot} depot @returns {string[]} */
export function fichiersSuivisIgnoresDe(depot) {
  return fichiersSousIgnoreDe(depot, '--cached', 'fichiers suivis ignorés', exclusions(exigerLaPorteDuDepot(depot, 'fichiersSuivisIgnoresDe', { pathspecs: [] })))
}

function fichiersSousIgnoreDe(depot, mode, lecture, pathspecs) {
  const brut = lireLeLotOuLever(depot, ['ls-files', mode, '--ignored', '--exclude-standard', '-z', '--', ...pathspecs],
    {}, lecture, (s) => !s || s.endsWith('\0'))
  return brut.split('\0').filter(Boolean)
}

// git-scm.com/docs/gitignore ; git-scm.com/docs/git-config
export function politiqueExclusionsDe(depot) {
  const environnement = { ...(environnementDe(depot) ?? process.env) }
  const opts = { environnement }
  const { cwd } = lanceurDe(depot)
  const brut = configurationDe(depot, opts)
  const configuration = brut.split('\0').filter((s) => s.toLowerCase().startsWith('core.excludesfile\n') || s.toLowerCase() === 'core.excludesfile')
    .map((s) => s.includes('\n') ? s.slice(s.indexOf('\n') + 1) : '')
  const excludeBrut = lireLeLotOuLever(depot, ['rev-parse', '--path-format=absolute', '--git-path', 'info/exclude'], opts, 'info/exclude', (s) => s.length > 1 && !s.includes('\0') && s.endsWith('\n'))
  const exclude = { chemin: resolve(cwd, excludeBrut.replace(/\r?\n$/, '')) }
  if (configuration.length && configuration.at(-1) === '') return { exclude, global: { configuration, origine: 'desactivee', chemin: null } }
  const racineGit = racineDe(depot, { strict: true, environnement })
  if (configuration.length) {
    const chemin = lireLeLotOuLever(depot, ['config', '--null', '--path', '--get', 'core.excludesFile'], opts, 'chemin global des exclusions', (s) => s.length > 1 && s.endsWith('\0') && !s.slice(0, -1).includes('\0'))
    return { exclude, global: { configuration, origine: 'configuree', chemin: resolve(racineGit, chemin.slice(0, -1)) } }
  }
  const base = environnement.XDG_CONFIG_HOME || join(environnement.HOME || environnement.USERPROFILE || homedir(), '.config')
  return { exclude, global: { configuration, origine: 'standard', chemin: resolve(racineGit, base, 'git', 'ignore') } }
}

/** `chemin` est-il IGNORÉ ? `cheminsIgnores` d'un seul chemin.
 *  @param {Depot} depot @param {string} chemin @param {{ suivisCompris?: boolean }} [opts] @returns {boolean} */
export const estIgnore = (depot, chemin, opts) => cheminsIgnores(depot, [chemin], opts).has(chemin)

/**
 * La valeur de l'attribut `nom` sur `chemin` (`check-attr -z`, `git help check-attr`) : la valeur
 * posée, ou `unspecified`, `set`, `unset` ; `null` si git ne répond pas.
 * @param {Depot} depot @param {string} chemin @param {string} nom @returns {string | null}
 */
export const attributDe = (depot, chemin, nom) => enregistrementsDe(depot, ['check-attr', nom, '--', chemin])[2] ?? null

/**
 * Les VALEURS de l'attribut `nom` sur `chemins`, en UN lot (`check-attr -z --stdin`, `git help
 * check-attr`) : chemin ↦ valeur posée, `unspecified`, `set` ou `unset`. Une indisponibilité suit
 * `lire` (`enPanne`, ou `GitIndisponible`) ; sous `enPanne`, la `Map` est vide.
 * @param {Depot} depot @param {readonly string[]} chemins @param {string} nom @returns {Map<string, string>}
 */
export function attributsDe(depot, chemins, nom) {
  if (!chemins.length) return new Map()
  const champs = (lire(depot, ['check-attr', '-z', '--stdin', nom], { entree: chemins.map((c) => `${c}\0`).join('') }) ?? '').split('\0')
  const valeurs = new Map()
  for (let i = 0; i + 2 < champs.length; i += 3) valeurs.set(champs[i], champs[i + 2])
  return valeurs
}

/** @typedef {{ mode: string, sha: string }} EntreeDImage */

/**
 * Les ENTRÉES `{ mode, sha }` de `chemins` dans l'image `arbre` : une ref (`ls-tree -r -z`) ou
 * `INDEX` (`ls-files --stage -z`, l'étape 0 seule ; `index` = le `GIT_INDEX_FILE` lu, `INDEX_DU_DEPOT`
 * celui du dépôt). Un chemin
 * absent de l'image est absent de la `Map`. L'image entière est lue, puis filtrée : aucune liste de
 * chemins ne passe en argument.
 * @param {Depot} depot @param {string} arbre @param {readonly string[]} chemins @param {{ index?: string | null }} [opts]
 * @returns {Map<string, EntreeDImage>}
 * @throws {GitIndisponible} image illisible ; {BorneAbsente} la ref `arbre` absente du dépôt. Le refus de la serrure : un
 *   chemin (depuis la racine) DANS une zone gardée de ce dépôt sans la passe du dépôt (`exigerLaPorteDuDepot`).
 */
export function entreesDe(depot, arbre, chemins, { index } = {}) {
  exigerLaPorteDuDepot(depot, 'entreesDe', { rels: chemins })
  const voulus = new Set(chemins)
  const entrees = new Map()
  if (arbre === INDEX) {
    const brut = lireLeLotOuLever(depot, ['ls-files', '--stage', '-z'], { index }, 'index')
    for (const e of brut.split('\0').filter(Boolean)) {
      const [tete, chemin] = [e.slice(0, e.indexOf('\t')), e.slice(e.indexOf('\t') + 1)]
      const [mode, sha, etape] = tete.split(' ')
      if (etape === '0' && voulus.has(chemin)) entrees.set(chemin, { mode, sha })
    }
    return entrees
  }
  bornesDe(depot, 'entreesDe', [arbre], 'tree')
  const brut = lireLeLotOuLever(depot, ['ls-tree', '-r', '-z', ...revisionsDe([arbre])], {}, `arbre ${arbre}`)
  for (const e of brut.split('\0').filter(Boolean)) {
    const [tete, chemin] = [e.slice(0, e.indexOf('\t')), e.slice(e.indexOf('\t') + 1)]
    const [mode, , sha] = tete.split(' ')
    if (voulus.has(chemin)) entrees.set(chemin, { mode, sha })
  }
  return entrees
}

/**
 * Le DERNIER commit de la plage `de..vers` qui AJOUTE `chemin` (`log --diff-filter=A -1`, `git help
 * log`), `null` s'il n'y en a aucun.
 * @param {Depot} depot @param {string} de @param {string} vers @param {string} chemin @returns {string | null}
 */
export function ajoutDe(depot, de, vers, chemin) {
  const brut = lire(depot, ['--literal-pathspecs', 'log', '--no-renames', '--diff-filter=A', '--format=%H', '-1', revisionsDe([de, vers]).join('..'), '--', chemin])
  return brut?.trim() || null
}

/**
 * Le CONTENU du blob `sha`, en octets (`cat-file blob`) ; sous `chemin`, tel que l'arbre de travail
 * l'écrirait à ce chemin (`cat-file --filters --path`, `git help cat-file` : fins de ligne et filtres).
 * @param {Depot} depot @param {string} sha @param {{ chemin?: string }} [opts] @returns {Buffer}
 * @throws {GitIndisponible} blob illisible.
 */
export function contenuDuBlob(depot, sha, { chemin } = {}) {
  const args = chemin === undefined ? ['cat-file', 'blob', ...revisionsDe([sha])] : ['cat-file', '--filters', `--path=${chemin}`, ...revisionsDe([sha])]
  const vu = interroger(depot, args, { encodage: 'buffer' })
  if (!reussi(vu)) throw new GitIndisponible(vu.disponible ? indisponible(`blob ${sha} illisible`, { diagnostic: vu.absent ? vu.diagnostic : vu.valeur }) : vu)
  return /** @type {Buffer} */ (/** @type {unknown} */ (vu.valeur.stdout))
}

/**
 * Le SHA de blob de chacun des fichiers `chemins` de l'arbre de travail, tels que git les
 * stockerait (`hash-object --stdin-paths`, filtres du chemin) ; aucun objet n'est écrit.
 * @param {Depot} depot @param {readonly string[]} chemins @returns {Map<string, string>}
 * @throws {GitIndisponible} un fichier illisible, ou git muet. Le refus de la serrure : un chemin (depuis la racine) DANS
 *   une zone gardée de ce dépôt sans la passe du dépôt (`exigerLaPorteDuDepot`).
 */
export function shasDuTravail(depot, chemins) {
  if (!chemins.length) return new Map()
  exigerLaPorteDuDepot(depot, 'shasDuTravail', { rels: chemins })
  const brut = lireLeLotOuLever(depot, ['hash-object', '--stdin-paths'], { entree: chemins.map((c) => `${c}\n`).join('') }, 'hash-object')
  const shas = brut.split('\n').filter(Boolean)
  return new Map(chemins.map((c, i) => [c, shas[i]]))
}

/**
 * La FUSION À TROIS de trois fichiers (`merge-file -p`, `git help merge-file`, dont le code de sortie
 * est le nombre de conflits) : le texte fusionné, marqueurs étiquetés par `labels`, au style `merge`
 * (`OPTIONS_DE_L_HOTE`), et `conflit`.
 * @param {Depot} depot @param {{ ours: string, base: string, theirs: string }} fichiers
 * @param {{ ours: string, base: string, theirs: string }} labels
 * @returns {{ texte: string, conflit: boolean }}
 * @throws {GitIndisponible} git indisponible ; {Error} code de sortie d'erreur (255 et plus).
 */
export function fusionDeTextes(depot, fichiers, labels) {
  const vu = mergeFile(depot, fichiers, labels, [])
  return { texte: vu.valeur.stdout, conflit: vu.valeur.status > 0 }
}

/** Ce que `merge-file` écrit sur un fichier BINAIRE (`xdiff-interface.c`, `buffer_is_binary` ;
 *  mesuré sous git 2.51 : « error: Cannot merge binary files: <fichier> », code 255). */
const FUSION_BINAIRE = /Cannot merge binary files/

/**
 * La FUSION À TROIS au style `diff3` (`merge-file -p --diff3`, `git help merge-file`) : le texte
 * fusionné, chaque bloc en conflit portant sa base entre ses marqueurs de `taille` caractères
 * (`--marker-size`), et `conflit` ; un fichier BINAIRE (`FUSION_BINAIRE`) rend `{ binaire: true }` au
 * lieu de lever.
 * @param {Depot} depot @param {{ ours: string, base: string, theirs: string }} fichiers
 * @param {{ ours: string, base: string, theirs: string }} labels @param {number} taille
 * @returns {{ texte: string, conflit: boolean } | { binaire: true }}
 * @throws {GitIndisponible} git indisponible ; code de sortie d'erreur hors binaire.
 */
export function fusionDiff3(depot, fichiers, labels, taille) {
  const binaire = (union) => {
    const diagnostic = union.disponible ? (union.absent ? union.diagnostic : union.valeur) : union.diagnostic
    return (diagnostic?.status ?? 0) >= 255 && FUSION_BINAIRE.test(diagnostic?.stderr ?? '')
  }
  const vu = mergeFile(depot, fichiers, labels, ['--diff3', `--marker-size=${taille}`], binaire)
  if (binaire(vu)) return { binaire: true }
  return { texte: vu.valeur.stdout, conflit: vu.valeur.status > 0 }
}

/** `merge-file -p` sous `drapeaux` ; tout échec LÈVE `GitIndisponible`, sauf celui qu'`admis` reconnaît. */
function mergeFile(depot, fichiers, labels, drapeaux, admis = () => false) {
  const vu = interroger(depot, ['merge-file', '-p', ...drapeaux, '-L', labels.ours, '-L', labels.base, '-L', labels.theirs, '--', fichiers.ours, fichiers.base, fichiers.theirs])
  if (admis(vu)) return vu
  if (!vu.disponible || vu.absent || vu.valeur.status >= 255) {
    const raison = !vu.disponible ? vu.raison : `git merge-file en échec (${vu.absent ? 'objet absent' : vu.valeur.status})`
    const diagnostic = vu.disponible && !vu.absent ? vu.valeur : vu.diagnostic
    const flux = [diagnostic?.stdout, diagnostic?.stderr].filter((texte) => texte && !raison.includes(texte)).join('\n')
    throw new GitIndisponible(indisponible(`${raison}${flux ? ` — ${flux}` : ''}`, { issue: vu.disponible ? 'refus' : vu.issue, diagnostic }))
  }
  return vu
}

export const CONTRATS_DE_DERIVATION = [
  { fonction: listerImage, retour: { type: 'collection', element: { type: 'imageGit', porte: 'listerImage' } } },
  { fonction: politiqueExclusionsDe, lectures: 'corpus', retour: { exclude: { chemin: 'corpus' }, global: { chemin: 'corpus' } } },
  { fonction: nonSuivisIgnoresDe, lectures: 'corpus', retour: 'corpus' },
  { fonction: fichiersIgnoresDe, lectures: 'corpus', retour: 'corpus' },
  { fonction: fichiersSuivisIgnoresDe, lectures: 'corpus', retour: 'corpus' },
]
