// LECTURES GIT DES PORTES — l'hôte UNIQUE de la forme d'union et des commandes git que les portes
// (pre-push, porte du commit, stocks de plage, closer) exécutent.
//
// L'HÔTE tient en ce module, le dépôt et son état, et en ceux de `git/` : `reperes.mjs` (images, tronc), `verdict.mjs`
// (l'union à trois issues), `histoire.mjs`, `changements.mjs`, `images.mjs` (les questions), `ecriture.mjs` (les gestes),
// `commande.mjs` (la commande brute, que nul hors de l'hôte n'importe : `gitHorsHote.mjs`).
//
// COMBIEN D'ISSUES A UNE LECTURE GIT ? TROIS :
//   1. `{ disponible: true, valeur }`      — git a répondu ;
//   2. `{ disponible: true, absent: true }` — l'OBJET demandé n'existe pas (`git show` d'une
//      pre-image de fichier AJOUTÉ rend `128` et `fatal: path 'neuf.txt' exists on disk, but not in
//      <sha>`). C'est le cas NORMAL de la porte de stock : le classer « git en panne » refuse le
//      push d'un fichier neuf ;
//   3. `{ disponible: false, raison }`     — git, le dépôt ou le binaire manquent. Une porte qui
//      juge là-dessus juge sur rien : elle le DIT au lieu de conclure.
// Une union à deux branches ne sait pas dire « absent » ; c'est pour cela qu'elle en a trois.
// Une question les rend sous UNE forme par issue : 1. sa réponse ; 2. `null` (ou `absent`, ou
// `false` pour un prédicat) À LA PLACE de l'objet demandé ; 3. `GitIndisponible` levée, ou confiée à
// `enPanne`. La BORNE d'une question — la révision, l'arbre ou le commit SUR lequel elle se pose —
// n'est pas l'objet demandé : une borne absente LÈVE `BorneAbsente` (faute de l'appelant), sauf pour
// une question dont la signature porte `null` pour elle (`shaDe`, `journalDe`, `combienDe`,
// `divergenceDe`, `baseCommune`, `estAncetre`). Une collection (`ceQuiChange`, `listerImage`,
// `lireEnLot`, `ceQueFaitLeCommit`, `fichiersDuGrep` sur une ref) n'a pas de `null` : vide, elle dirait
// « rien » d'un objet qui n'existe pas. Une borne NOMMÉE dont l'objet MANQUE n'est pas absente : le
// dépôt est corrompu, et c'est l'issue 3 (`corrompu`, #1806).
// Le DISQUE, l'hôte le lit par `natureDuChemin` (`statSync`), et par elle ses deux lectures d'ÉTAT
// GIT hors commande git — la fusion en cours (`MERGE_HEAD`, `fusionnesEnCours`, `readFileSync`) et
// le rebase entamé (`rebaseEntame`) — qui passent par `tenter` et `confier` : mêmes trois issues.
//
// `status ≠ 0` avec un stderr VIDE n'est pas un échec : c'est la réponse des PRÉDICATS de git
// (`merge-base --is-ancestor`, `rev-parse --verify --quiet`, `grep`), qui répondent par leur code de
// sortie. Ceux-là rendent un `fait` porteur du code.
//
// LE SPAWN QUI N'A PAS DÉMARRÉ (`STATUS_DLL_INIT_FAILED`) est REJOUÉ par les primitives de
// `spawnResilient.mjs` — il n'y a pas deux politiques de rejeu dans ce dépôt. `execFileResilient`
// n'est pas composable ici : il JETTE, donc il perd le `status` et le `stderr` dont l'union à trois
// issues a besoin pour distinguer 2. de 3. ; ce sont ses primitives qui sont composées.
//
// UNE QUESTION PAR LECTEUR, UN ÉCRIVAIN PAR GESTE (#1806, juge du lot #85, Q7 et H2 point 5) :
// l'appelant tient un DÉPÔT (`depotDe`) et pose une question (`shaDe`, `ceQuiChange`, `journalDe`…)
// ou joue un geste (`commitDe`, `pousser`…) ; la sous-commande, ses drapeaux et sa forme restent à l'hôte.
// Une question épingle `OPTIONS_DE_L_HOTE` ; un écrivain ne pose rien, la configuration de
// l'utilisateur (identité, signature, proxy, identifiants) fait foi.
import { natureDuChemin } from './natureDuChemin.mjs'
import { MARQUE_RACINE_MESUREE, environnementDeLecture, normaliserRequeteMesuree, verifierRequeteMesuree } from './requeteMesuree.mjs'
import { readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { normaliserRacine } from '../../port-dev.mjs'
import { DEPOT } from './ticketsGh.mjs'
import {
  confier,
  feinteDeGit,
  interroger,
  lancer,
  lanceurDe,
  lanceurs,
  lire,
  lireLeLotOuLever,
  MARQUE_DEPOT,
  revisionFautive,
  revisionsDe,
  sortieOuNull,
} from './git/commande.mjs'
import { fait, GitIndisponible, indisponible, refusDeGit, tenter } from './git/verdict.mjs'
import { estShaComplet, INDEX_DU_DEPOT } from './git/reperes.mjs'

/**
 * Le DÉPÔT git de `cwd` : une poignée OPAQUE que chaque question et chaque écrivain de l'hôte prend
 * en premier paramètre ; la commande, ses drapeaux et sa forme restent à l'hôte. `env` : l'environnement
 * du processus (`envDeDepotForge`, `depotGabarit.mjs`), objet ou fournisseur synchrone résolu une fois
 * par interrogation, celui du parent par défaut ; `spawn`/`attendre` :
 * injectables (mesure) ; `enPanne(raison, vu)` : sans lui, une INDISPONIBILITÉ JETTE (`GitIndisponible`),
 * avec lui la lecture la lui confie et rend `null`. `porte` : la passe de la porte des projets
 * (`porteDesProjets.mjs`, #5037) qu'exige une image ou un lot DANS une zone gardée de CE dépôt, et sans laquelle une
 * image qui la contient l'exclut (`listerImage`, `lireEnLot`, `fichiersDuGrep`, `ecartsDuTravail`, `nonSuivisIgnoresDe`,
 * `fichiersIgnoresDe`, `fichiersSuivisIgnoresDe`, `etatDeLArbre`, `eolsDe`, `entreesDe`, `shasDuTravail`).
 * `blobs` : `lireEnLot` retient le texte de chaque blob lu d'un arbre nommé par son id, et ne relance git que pour
 * un blob neuf ; il lit d'avance, à l'ouverture d'un arbre, les chemins que `blobs` retient — pour qui lit les mêmes
 * de commit en commit (`plageStock.mjs`).
 * @param {string} cwd
 * @param {{ env?: NodeJS.ProcessEnv | (() => NodeJS.ProcessEnv), spawn?: Function, attendre?: Function, enPanne?: (raison: string, vu: ReturnType<typeof indisponible>) => void, porte?: object, blobs?: (chemin: string) => boolean }} [opts]
 * @returns {Depot}
 */
export function depotDe(cwd, { env, spawn, attendre, enPanne, porte, blobs } = {}) {
  /** @type {Depot} */
  const depot = Object.freeze({ cwd, [MARQUE_DEPOT]: /** @type {true} */ (true) })
  lanceurs.set(depot, { cwd, env, spawn, attendre, enPanne, porte, racine: undefined, version: undefined, vide: undefined,
    ...(blobs ? { blobs, textes: new Map(), images: new Map() } : {}) })
  return depot
}

/** Le dépôt de `dir` (`depotDe`) dont les PANNES vont à `pannes` (`refusDeGit`) : une lecture rend `null`
 *  pour un objet absent, un code de sortie non nul ou une panne, et la panne reste dite pour un refus
 *  NOMMÉ au rendu — jamais « rien n'est lu ». `porte` : celle de `depotDe`.
 *  @param {string} dir @param {string[]} pannes @param {{ porte?: object }} [options] @returns {Depot} */
export const depotAuxPannes = (dir, pannes, { porte } = {}) => depotDe(dir, { enPanne: (_raison, vu) => pannes.push(refusDeGit(vu)), porte })

export function relireRequeteMesuree(depot, requete) {
  verifierRequeteMesuree(requete)
  const hote = lanceurDe(depot)
  const cwd = realpathSync.native(resolve(hote.cwd, requete.cwd))
  const rel = relative(realpathSync.native(resolve(hote.cwd)), cwd)
  if (rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel)) throw new TypeError('requête Git mesurée : cwd hors racine')
  const args = requete.args.map((a) => a.replaceAll(MARQUE_RACINE_MESUREE, resolve(hote.cwd).replace(/\\/g, '/')))
  const env = typeof hote.env === 'function' ? hote.env() : hote.env
  const vu = feinteDeGit(env ?? process.env, args, 'relireRequeteMesuree') ?? lancer('git', args, { ...hote, cwd, env: environnementDeLecture(env ?? process.env), timeout: 60_000 })
  if (vu.error || vu.signal || vu.status === null) throw new GitIndisponible(indisponible('requête Git mesurée sans résultat', { diagnostic: vu }))
  return normaliserRequeteMesuree(hote.cwd, { ...requete, status: vu.status, stdout: vu.stdout, stderr: requete.canal === 'stdout' ? '' : vu.stderr })
}

/**
 * La commande en cours lit-elle un index EMPRUNTÉ : le `GIT_INDEX_FILE` de l'environnement du dépôt,
 * quand il n'est pas l'index du dépôt (`rev-parse --git-path index` sous `INDEX_DU_DEPOT`, `git help git`,
 * « GIT_INDEX_FILE ») ? Mesure du 2026-10-07 (git 2.51.0.windows.2) sous `commit-msg` : `git commit -a`
 * et `-i` posent `index.lock`, `git commit -- <chemins>` et `-o` un `next-index-*.lock`, le commit simple
 * l'index du dépôt. `null` si git ne le dit pas (confié).
 * @param {Depot} depot @returns {boolean | null}
 */
export function indexEmprunte(depot) {
  const { cwd, env } = lanceurDe(depot)
  const pose = ((typeof env === 'function' ? env() : env) ?? process.env).GIT_INDEX_FILE
  if (!pose) return false
  const propre = lire(depot, ['rev-parse', '--path-format=absolute', '--git-path', 'index'], { index: INDEX_DU_DEPOT })?.trim()
  if (!propre) return null
  const forme = (chemin) => (process.platform === 'win32' ? chemin.toLowerCase() : chemin)
  return forme(resolve(cwd, pose)) !== forme(resolve(propre))
}

/** Dossier administratif commun validé du dépôt. */
export function dossierGitCommun(depot) {
  const { cwd } = depot
  const refus = (motif, details = {}) => {
    const flux = [details.diagnostic?.stdout, details.diagnostic?.stderr].filter((texte) => texte && !motif.includes(texte)).join('\n')
    return indisponible(`arbre principal non résolu : ${motif}${motif.includes(cwd) ? '' : ` (depuis ${cwd})`}${flux ? ` — ${flux}` : ''}`, details)
  }
  const vu = interroger(depot, ['rev-parse', '--path-format=absolute', '--git-common-dir'])
  if (!vu.disponible) return refus(vu.raison, vu)
  if (vu.absent) return refus("git n'y connaît pas de dépôt", { issue: 'refus', diagnostic: vu.diagnostic })
  if (vu.valeur.status !== 0) return refus(`git rev-parse --git-common-dir rend ${vu.valeur.status}`, { issue: 'refus', diagnostic: vu.valeur })
  const brut = String(vu.valeur.stdout).trim()
  const compare = normaliserRacine(brut)
  if (!compare) return refus('git rev-parse --git-common-dir rend une réponse vide')
  if (!compare.endsWith('/.git')) {
    return refus(`répertoire git hors d'un arbre — dépôt nu (« …/x.git »), sous-module ou --separate-git-dir : ${brut}`)
  }
  const chemin = brut.replace(/\\/g, '/').replace(/\/+$/, '')
  return fait(chemin)
}

/**
 * L'ARBRE PRINCIPAL du dépôt — la racine des GESTES git d'un outil, depuis n'importe quel worktree
 * (`ops:chantier`, `ops:worktrees`).
 *
 * `git rev-parse --path-format=absolute --git-common-dir` rend le `.git` COMMUN — celui de l'arbre
 * principal, quel que soit le worktree d'où on demande (forme mesurée contre git réel :
 * `scripts/guards/lib/gitPorte.test.mjs`, « depuis un WORKTREE RÉEL »). Son PARENT est l'arbre principal.
 *
 * DEUX REFUS NOMMÉS, jamais un repli sur `cwd` : un repli ferait poser un worktree SOUS un worktree,
 * exactement le cas que les outils doivent rendre inexprimable.
 *   - réponse VIDE : git n'a rien rendu, aucun chemin à interpréter ;
 *   - chemin qui ne finit pas par `/.git` : dépôt NU, sous-module ou `--separate-git-dir` — le parent
 *     n'est alors pas un arbre. Sous `--path-format=absolute`, un dépôt nu rend son chemin ABSOLU
 *     (mesuré 2026-09-14 sur `git init --bare` : `C:/…/nu.git`), jamais `.`.
 *
 * VALEUR RENDUE : le chemin absolu, séparateurs POSIX, sans slash final — la CASSE est CONSERVÉE,
 * parce que cette valeur sert de `cwd` et de préfixe de cible. `normaliserRacine` (qui abaisse la
 * casse) ne sert ici qu'aux COMPARAISONS ; l'employer sur la valeur casserait tout chemin
 * case-sensible (mesure du 2026-09-14 : `mkdtempSync` rend 8/8 suffixes porteurs d'une majuscule, et
 * `test:ops` tourne sur `ubuntu-latest`, `runs-on` de son job de .github/workflows/ci.yml).
 * @param {Depot} depot
 * @returns {{disponible:true, valeur:string}|{disponible:false, raison:string}}
 */
export function arbrePrincipal(depot) {
  const commun = dossierGitCommun(depot)
  return commun.disponible ? { ...commun, valeur: dirname(commun.valeur) } : commun
}

export const CONTRATS_DE_DERIVATION = [
  { fonction: depotDe, retour: { type: 'poignee', argument: 0 } },
  { fonction: racineDe, retour: { type: 'union', variantes: [{ type: 'racineGit', argument: 0 }, { type: 'null' }] } },
  { fonction: dossierGitCommun, namespace: '.git', champ: 'valeur' },
]

/** Le dépôt de ce projet (`DEPOT`), en https comme en ssh, avec ou sans `.git`, casse ignorée comme
 *  GitHub l'ignore. Notion d'ORIGINE, donc hôte des lectures git : la porte au push et la préflight
 *  de publication refusent l'une comme l'autre un `origin` étranger. */
const URL_ORIGINE = new RegExp(`github\\.com[:/]${DEPOT.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?:\\.git)?$`, 'i')
export const urlOrigineAcceptee = (url) => URL_ORIGINE.test(String(url ?? '').trim())

/** Ce que git répond quand le `cwd` n'est dans aucun arbre de travail (`git help rev-parse`,
 *  `--show-toplevel` ; message de `setup.c`). */
const HORS_ARBRE = /not a git repository|must be run in a work tree/i

/** La RACINE de l'arbre de travail (`rev-parse --show-toplevel`), `null` hors d'un arbre ; toute
 *  autre indisponibilité va à `confier`.
 *  @param {Depot} depot @param {{ strict?: boolean, environnement?: NodeJS.ProcessEnv }} [opts] @returns {string | null} */
export function racineDe(depot, { strict = false, environnement } = {}) {
  if (strict) return lireLeLotOuLever(depot, ['rev-parse', '--show-toplevel'], { environnement }, 'racine Git', (s) => s.endsWith('\n') && !s.includes('\0') && isAbsolute(s.replace(/\r?\n$/, ''))).replace(/\r?\n$/, '')
  const vu = interroger(depot, ['rev-parse', '--show-toplevel'])
  if (vu.disponible) return sortieOuNull(vu)?.trim() || null
  return HORS_ARBRE.test(vu.raison) ? null : confier(depot, vu)
}

/** La BRANCHE de HEAD (`symbolic-ref --quiet --short HEAD`), `null` sous HEAD détaché.
 *  @param {Depot} depot @returns {string | null} */
export const brancheDe = (depot) => lire(depot, ['symbolic-ref', '--quiet', '--short', 'HEAD'])?.trim() || null

/** Le chemin de `nom` sous le répertoire git (`rev-parse --git-path`, `git help rev-parse`), relatif
 *  au `cwd` du lecteur. Une réponse qui porte un octet NUL ne nomme aucun chemin du disque : elle va
 *  à `confier` (`null` sous `enPanne`). @param {Depot} depot @param {string} nom @returns {string | null} */
export function cheminGit(depot, nom) {
  const chemin = lire(depot, ['rev-parse', '--git-path', nom])?.trim() || null
  return chemin?.includes('\0') ? confier(depot, `${nom} illisible : octet nul dans le chemin que git rend (« ${chemin.replace(/\0/g, '\\0')} »)`) : chemin
}

/**
 * Les commits que la FUSION EN COURS fusionne dans HEAD (`MERGE_HEAD`, une ligne par commit : écrite
 * `builtin/merge.c:1044-1046`, lue `builtin/commit.c:1773-1778` par `get_merge_parent`, `commit.c:1700`,
 * git v2.43.0), vide hors fusion. Avec HEAD, ce sont les PARENTS du commit à venir. Les lignes sont
 * résolues en UN `cat-file --batch-check` (`<ligne>^{commit}`, patron de `bornesDe`), une ligne de
 * lot par ligne du fichier : une ligne fautive (`revisionFautive`, dont tout caractère de contrôle)
 * n'est jamais posée. Un fichier illisible, ou une ligne qui ne nomme aucun commit
 * (`builtin/commit.c:1778`), va à `confier` : `[]` sous `enPanne`.
 * @param {Depot} depot @returns {string[]}
 */
export function fusionnesEnCours(depot) {
  const chemin = cheminGit(depot, 'MERGE_HEAD')
  if (!chemin) return []
  const complet = resolve(depot.cwd, chemin)
  const lu = tenter(() => (natureDuChemin(complet) === 'absent' ? '' : readFileSync(complet, 'utf8')))
  if (!lu.disponible) return confier(depot, { ...lu, raison: `MERGE_HEAD illisible : ${lu.raison}` }) ?? []
  const lignes = lu.valeur.split('\n')
  if (lignes.at(-1) === '') lignes.pop()
  const corrompue = (ligne) => confier(depot, `dépôt corrompu : MERGE_HEAD, « ${ligne} » ne nomme aucun commit`) ?? []
  const fautive = lignes.find(revisionFautive)
  if (fautive !== undefined) return corrompue(fautive)
  if (!lignes.length) return []
  const brut = lire(depot, ['cat-file', '--batch-check'], { entree: lignes.map((l) => `${l}^{commit}\n`).join('') })
  if (brut === null) return []
  const reponses = brut.split('\n')
  const shas = []
  for (const [i, ligne] of lignes.entries()) {
    const sha = /^([0-9a-f]+) commit /.exec(reponses[i] ?? '')?.[1]
    if (!sha) return corrompue(ligne)
    shas.push(sha)
  }
  return shas
}

/** Les chemins d'état d'un REBASE ENTAMÉ sous le répertoire git (`wt-status.c`, `wt_status_check_rebase`). */
const ETATS_DE_REBASE = Object.freeze(['rebase-merge', 'rebase-apply'])

/**
 * Le REBASE ENTAMÉ du dépôt : le nom de son chemin d'état (`ETATS_DE_REBASE`) présent sous le
 * répertoire git (`cheminGit`, `natureDuChemin`), `null` hors rebase. Un chemin illisible va à
 * `confier` : `null` sous `enPanne`.
 * @param {Depot} depot @returns {'rebase-merge' | 'rebase-apply' | null}
 */
export function rebaseEntame(depot) {
  for (const nom of ETATS_DE_REBASE) {
    const chemin = cheminGit(depot, nom)
    if (!chemin) return null
    const nature = tenter(() => natureDuChemin(resolve(depot.cwd, chemin)))
    if (!nature.disponible) return confier(depot, `${nom} illisible : ${nature.raison}`)
    if (nature.valeur !== 'absent') return nom
  }
  return null
}

/** Le dépôt est-il SUPERFICIEL (`rev-parse --is-shallow-repository`) ? `null` si git ne le dit pas.
 *  @param {Depot} depot @returns {boolean | null} */
export function estSuperficiel(depot) {
  const brut = lire(depot, ['rev-parse', '--is-shallow-repository'])?.trim()
  return brut === 'true' ? true : brut === 'false' ? false : null
}

/** Le dossier des hooks que le dépôt déclare (`config --get core.hooksPath`), `null` sans réglage.
 *  @param {Depot} depot @returns {string | null} */
export const dossierDesHooks = (depot) => lire(depot, ['config', '--get', 'core.hooksPath'])?.trim() || null

/** Le caractère de commentaire des messages de commit, `#` sans réglage ; `auto` rendu tel quel.
 *  `core.commentChar` et `core.commentString` sont des alias, la dernière valeur lue l'emporte (`git
 *  help config`, « these two variables are aliases of each other » ; « which will override commentChar
 *  because it comes later in the file ») : la dernière entrée de `config -z --get-regexp`, dans
 *  l'ordre de lecture de git.
 *  @param {Depot} depot @returns {string} */
export const caractereDeCommentaire = (depot) => (lire(depot, ['config', '-z', '--get-regexp', '^core\\.comment(char|string)$']) ?? '')
  .split('\0').filter(Boolean).map((entree) => entree.slice(entree.indexOf('\n') + 1)).at(-1) || '#'

/** L'URL de l'origine (`remote get-url origin`), `null` sans origine.
 *  @param {Depot} depot @returns {string | null} */
export const origineDe = (depot) => lire(depot, ['remote', 'get-url', 'origin'])?.trim() || null

/** Borne d'un `ls-remote` (`shasDistants`, `tetesDistantes`), en millisecondes : celle de `fetchOrigin`. */
export const TIMEOUT_DU_DISTANT_MS = 60000

/** Les refs annoncées par l'origine, restreintes si `motifs` est donné (`git help ls-remote`, « <patterns> »),
 *  en UN `ls-remote origin` : une `Map` ref → sha, `null` quand git ne répond pas 0 ou qu'une ligne de
 *  l'annonce n'est pas `<sha complet> <ref>`. */
export function refsDistantes(depot, motifs = []) {
  const brut = lire(depot, ['ls-remote', 'origin', ...(motifs.length ? revisionsDe(motifs) : [])], { timeout: TIMEOUT_DU_DISTANT_MS })
  if (brut === null) return null
  const lignes = brut.split('\n').filter((ligne) => ligne.trim()).map((ligne) => ligne.trim().split(/\s+/))
  if (lignes.some(([sha, ref, surplus]) => !estShaComplet(sha) || !ref || surplus !== undefined)) return null
  return new Map(lignes.map(([sha, ref]) => [ref, sha]))
}

/**
 * TOUTES les têtes de l'origine (`refs/heads/*`), en UN `ls-remote origin` (`refsDistantes`), une
 * LECTURE : une `Map` ref complète → sha, `null` quand git ne répond pas 0 ; une indisponibilité va à
 * `confier`.
 * @param {Depot} depot @returns {Map<string, string> | null}
 */
export const tetesDistantes = (depot) => refsDistantes(depot, ['refs/heads/*'])

/**
 * Les SHAS que l'origine porte pour `refs` (noms COMPLETS, `refs/heads/<branche>`), en UN
 * `ls-remote origin` (`git help ls-remote`), une LECTURE : aucune ref locale n'est posée, à l'inverse
 * de l'écrivain `fetchOrigin`. Une `Map` dont chaque ref de `refs` est une clé, dans leur ordre ; `null`
 * pour une ref que l'origine ne porte pas. `null` en entier quand git ne répond pas 0 ; une indisponibilité
 * (réseau, origine illisible) va à `confier`. Une `Map`, jamais `tableTotale` (`src/lib/tableTotale.ts`) :
 * l'hôte est dans la clôture sans TypeScript de `scripts/node-requis.mjs` (#1801).
 * @param {Depot} depot @param {readonly string[]} refs @returns {Map<string, string | null> | null}
 */
export function shasDistants(depot, refs) {
  const lus = refsDistantes(depot, refs)
  if (lus === null) return null
  return new Map(refs.map((ref) => [ref, lus.get(ref) ?? null]))
}

/** La configuration BRUTE (`config --null --list`, git-scm.com/docs/git-config) : une entrée
 *  `clé\nvaleur` par champ terminé par NUL, includes résolus. Toute indisponibilité LÈVE.
 *  @param {Depot} depot @param {{ environnement?: NodeJS.ProcessEnv }} [opts] @returns {string} */
export function configurationDe(depot, { environnement } = {}) {
  return lireLeLotOuLever(depot, ['config', '--null', '--list'], environnement ? { environnement } : {}, 'configuration', (s) => !s || s.endsWith('\0'))
}

/**
 * Les WORKTREES du dépôt (`worktree list --porcelain -z`, `git help worktree`), le principal en tête
 * (`principal`) : `{ chemin, head, branche, principal, nu, verrouille, verrouillePour, prunable }`,
 * `branche` sans `refs/heads/` (`null` sous HEAD détaché), `verrouillePour`/`prunable` = la raison
 * que git en donne (`prunable` vaut `'prunable'` sans raison). `null` si git ne les rend pas.
 * @param {Depot} depot
 * @returns {{ chemin: string, head: string | null, branche: string | null, principal: boolean, nu: boolean,
 *   verrouille: boolean, verrouillePour: string | null, prunable: string | null }[] | null}
 */
export function worktreesDe(depot) {
  const brut = lire(depot, ['worktree', 'list', '--porcelain', '-z'])
  if (brut === null) return null
  const blocs = []
  let bloc = null
  for (const champ of brut.split('\0')) {
    if (!champ) {
      bloc = null
      continue
    }
    const [cle, ...reste] = champ.split(' ')
    const valeur = reste.join(' ')
    if (cle === 'worktree') {
      bloc = { chemin: valeur, head: null, branche: null, principal: blocs.length === 0, nu: false, verrouille: false, verrouillePour: null, prunable: null }
      blocs.push(bloc)
    } else if (!bloc) continue
    else if (cle === 'HEAD') bloc.head = valeur
    else if (cle === 'branch') bloc.branche = valeur.replace(/^refs\/heads\//, '')
    else if (cle === 'bare') bloc.nu = true
    else if (cle === 'locked') [bloc.verrouille, bloc.verrouillePour] = [true, valeur || null]
    else if (cle === 'prunable') bloc.prunable = valeur || 'prunable'
  }
  return blocs
}

/**
 * Le dossier des suivis, `<arbre principal>/.git/suivi`, depuis n'importe quel arbre du dépôt (un
 * worktree lié compris) : l'union de `arbrePrincipal`, sa valeur prolongée du dossier. Ici, et non dans
 * `scripts/ops/suivi.mjs`, pour que les gardes qui le lisent ne chargent ni le suivi ni sa mesure (#2460).
 * @param {string} cwd
 * @returns {{disponible: true, valeur: string} | {disponible: false, raison: string}}
 */
export function dossierDesSuivis(cwd) {
  const vu = dossierGitCommun(depotDe(cwd))
  return vu.disponible ? { ...vu, valeur: join(vu.valeur, 'suivi') } : vu
}
