/** L'HISTOIRE d'un dépôt git : bases, parents, graphe, refs, journal, tronc. L'hôte : `gitPorte.mjs`. */
import { absentSaufCorrompu, confier, corrompu, interroger, lanceurDe, lectureDePlage, lire, lireLeLotOuLever, revisionsDe, sortieOuNull } from './commande.mjs'
import { fait, GitIndisponible, indisponible } from './verdict.mjs'

/**
 * La BASE COMMUNE de `a` et `b` (`git merge-base`, le meilleur ancêtre commun), `null` s'il n'y en a
 * pas ou si git ne la rend pas. Avec plusieurs `b`, celle de `a` et de leur fusion (celle d'un commit à venir de
 * parents `b…`, `git help merge-base`).
 * @param {Depot} depot @param {string} a @param {...string} b @returns {string | null}
 */
export const baseCommune = (depot, a, ...b) => lire(depot, ['merge-base', ...revisionsDe([a, ...b])])?.trim() || absentSaufCorrompu(depot, [a, ...b])

/**
 * Les MEILLEURS ancêtres communs de tous les `commits` (`git merge-base --all --octopus`) : un seul hors fusion croisée,
 * aucun sans ancêtre commun ou si git ne les rend pas.
 * @param {Depot} depot @param {readonly string[]} commits @returns {string[]}
 */
export const basesCommunes = (depot, commits) =>
  lire(depot, ['merge-base', '--all', '--octopus', ...revisionsDe(commits)])?.split('\n').map((l) => l.trim()).filter(Boolean)
  ?? absentSaufCorrompu(depot, commits) ?? []

/** La base commune des deux `parents` d'une fusion (`baseCommune`), l'arbre vide sans ancêtre commun. */
export const communeDesParents = (depot, [premier, second]) => baseCommune(depot, premier, second) ?? arbreVide(depot)

/**
 * Les PARENTS de `revision` (`git help revisions`, `<rev>^@`), dans leur ordre ; `null` quand git ne
 * les rend pas.
 * @param {Depot} depot @param {string} revision @returns {string[] | null}
 */
export function parentsDe(depot, revision) {
  const brut = lire(depot, ['rev-parse', `${revisionsDe([revision])[0]}^@`])
  return brut === null ? absentSaufCorrompu(depot, [revision]) : brut.split('\n').map((l) => l.trim()).filter(Boolean)
}

/** @typedef {{ sha: string, arbre: string, parents: string[] }} CommitDuGraphe */

/** La ligne d'un commit du graphe (`git help rev-list`, PRETTY FORMATS : `%H`, `%T`, `%P`). */
export const FORMAT_DU_GRAPHE = '--format=%H %T %P'

/** Les commits d'une lecture sous `FORMAT_DU_GRAPHE`. PURE. @param {string} brut @returns {CommitDuGraphe[]} */
export const commitsDuGraphe = (brut) => brut.split('\n').map((l) => l.trim()).filter(Boolean).map((ligne) => {
  const [sha, arbre, ...parents] = ligne.split(' ')
  return { sha, arbre, parents }
})

/**
 * Le GRAPHE des commits de la plage `revisions`, du plus ancien au plus récent, en UNE
 * lecture : chaque commit avec son ARBRE et ses PARENTS. L'ascendance, le compte d'une plage et la
 * base d'un commit (`ceQueFaitLeCommit`) s'en déduisent sans relancer git. `null` quand git ne rend
 * pas la plage.
 * @param {Depot} depot @param {readonly string[]} revisions @returns {CommitDuGraphe[] | null}
 */
export function grapheDe(depot, revisions) {
  const vu = lireLeGraphe(depot, ...lectureDePlage(['--reverse', '--no-commit-header', FORMAT_DU_GRAPHE], revisions))
  const brut = vu.disponible ? sortieOuNull(vu) : confier(depot, vu)
  return brut === null ? absentSaufCorrompu(depot, revisions) : commitsDuGraphe(brut)
}

/** La première version de git dont `rev-list` connaît `--no-commit-header` (notes de version de git 2.33). */
const GIT_NO_COMMIT_HEADER = Object.freeze([2, 33])

/** L'union de lecture du graphe (`FORMAT_DU_GRAPHE`), dont la raison nomme une version de git
 *  insuffisante ou illisible (`versionManquante`). @returns {import('./verdict.mjs').ResultatGit} */
export function lireLeGraphe(depot, args, opts) {
  const vu = interroger(depot, args, opts)
  if (vu.disponible) return vu
  const raison = versionManquante(depot, GIT_NO_COMMIT_HEADER, 'git rev-list --no-commit-header', 'le graphe des commits n’est pas lisible')
  return raison ? { ...vu, raison } : vu
}

/** Une ligne d'objet présent de `cat-file --batch-check` : `<sha> <type> <taille>` (`git help cat-file`, BATCH OUTPUT). */
const LIGNE_D_OBJET = /^([0-9a-f]{40}|[0-9a-f]{64}) ([a-z]+) \d+$/

/**
 * L'OBJET que nomme chacune des `revisions`, dans leur ordre, et sa cible PELÉE, en UN lot
 * (`cat-file --batch-check` de `<rev>` puis `<rev>^{}`, `git help revisions`) : `objet` = son sha
 * complet, `null` quand le nom ne désigne aucun objet ou en désigne PLUSIEURS (`git help cat-file`,
 * « ambiguous » : un préfixe se résout parmi TOUS les objets du dépôt) ; `pele` = le sha et le type
 * de l'objet au bout des étiquettes, `null` quand il manque. Une indisponibilité suit `lire`, qui rend
 * alors `{ objet: null, pele: null }` pour chacune.
 * @param {Depot} depot @param {readonly string[]} revisions
 * @returns {{ objet: string | null, pele: { sha: string, type: string } | null }[]}
 */
export function objetsNommes(depot, revisions) {
  if (!revisions.length) return []
  const brut = lire(depot, ['cat-file', '--batch-check'], { entree: revisionsDe(revisions).map((r) => `${r}\n${r}^{}\n`).join('') })
  const lignes = (brut ?? '').split('\n').map((l) => l.trim())
  return revisions.map((_, i) => {
    const [objet, pele] = brut === null ? [null, null] : [lignes[2 * i], lignes[2 * i + 1]].map((l) => LIGNE_D_OBJET.exec(l ?? ''))
    return { objet: objet?.[1] ?? null, pele: pele ? { sha: pele[1], type: pele[2] } : null }
  })
}

/**
 * Le COMMIT que nomme chacune des `revisions`, dans leur ordre, en UN lot (`objetsNommes`) : son sha
 * complet, ou `null` quand le nom ne nomme aucun objet unique ou ne se pèle pas en commit.
 * @param {Depot} depot @param {readonly string[]} revisions @returns {(string | null)[]}
 */
export function commitsNommes(depot, revisions) {
  return objetsNommes(depot, revisions).map(({ objet, pele }) => (objet && pele?.type === 'commit' ? pele.sha : null))
}

/**
 * L'HISTOIRE de HEAD dans `depot`, lue au plus UNE fois (`grapheDe`, à la première question) et
 * partagée par les questions d'UNE évaluation — les commits qu'un solde dit correcteurs
 * (`histoireDesCitations`, scripts/git-hooks/porte-du-commit.mjs) ; elle ne survit pas à
 * l'évaluation, HEAD pouvant bouger. Chaque question porte sur une LISTE de révisions, résolue en UN
 * lot (`commitsNommes`) comme git la résout, parmi TOUS les objets du dépôt : un préfixe ambigu ou
 * inconnu n'est pas dans l'histoire. Une révision de plus ne lance donc aucun processus.
 *   - `commits(revisions)` : le commit du graphe (`CommitDuGraphe`) de chacune, `null` hors de HEAD
 *     (HEAD compris) — le PRÉDICAT unique « dans HEAD » des portes, qui rend le commit.
 * @param {Depot} depot
 * @throws {GitIndisponible} propagée de `grapheDe` ou `commitsNommes`, à la question.
 */
export function histoireDeHead(depot) {
  /** @type {Map<string, CommitDuGraphe> | null} */
  let parSha = null
  const graphe = () => (parSha ??= new Map((grapheDe(depot, ['HEAD']) ?? []).map((c) => [c.sha, c])))
  return {
    commits: (revisions) => {
      if (!revisions.length) return []
      return commitsNommes(depot, revisions).map((sha) => (sha === null ? null : graphe().get(sha) ?? null))
    },
  }
}

/** La date d'un commit par `strftime` (`git help rev-list`, `--date=format:` ; `git help
 *  for-each-ref`, `:format:`), dans le fuseau du commit : `%z` en `±hhmm` sous toute version, là où
 *  `%cI` et `:iso-strict` écrivent `Z` pour UTC depuis git 2.45 (notes de version de git 2.45.0). */
const FORMAT_DE_DATE = 'format:%Y-%m-%dT%H:%M:%S%z'

/** La date ISO 8601 stricte (`±hh:mm`) d'une date lue sous `FORMAT_DE_DATE`. PURE. */
const isoStricte = (date) => date.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')

/**
 * Les commits de la plage `revisions`, du plus ancien au plus récent, en `{ sha, date,
 * message }` : `date` = la date de commit ISO 8601 stricte (`isoStricte`), `depuis` = `--since` (`git help
 * rev-list`). `rev-list` est la plomberie de `log`, et `--no-commit-header` retire la ligne
 * `commit <sha>` que `--format` lui fait écrire. `null` quand git ne rend pas la plage.
 * @param {Depot} depot @param {readonly string[]} revisions
 * @param {{ depuis?: string }} [opts]
 * @returns {{ sha: string, date: string, message: string }[] | null}
 */
export function journalDe(depot, revisions, { depuis } = {}) {
  const borne = depuis === undefined ? [] : [`--since=${depuis}`]
  const brut = lire(depot, ...lectureDePlage(['--reverse', '--no-commit-header', ...borne, `--date=${FORMAT_DE_DATE}`, '--format=%H%x1f%cd%x1f%B%x00'], revisions))
  if (brut === null) return absentSaufCorrompu(depot, revisions)
  return brut
    .split('\0').map((e) => e.replace(/^\n/, '')).filter(Boolean).map((e) => {
      const [sha, date = '', ...message] = e.split('\x1f')
      return { sha, date: isoStricte(date), message: message.join('\x1f') }
    })
}

/**
 * Les BRANCHES locales (`for-each-ref refs/heads`) en `{ nom, dernierCommitISO, sha }` : `nom` sans
 * `refs/heads/`, `dernierCommitISO` = la date de commit ISO 8601 stricte de leur tête (`isoStricte`). `null` si git
 * ne les rend pas.
 * @param {Depot} depot @returns {{ nom: string, dernierCommitISO: string, sha: string }[] | null}
 */
export function branchesDe(depot) {
  const brut = lire(depot, ['for-each-ref', `--format=%(refname:short)%00%(committerdate:${FORMAT_DE_DATE})%00%(objectname)`, 'refs/heads'])
  if (brut === null) return null
  return brut.split(/\r?\n/).filter(Boolean).map((ligne) => {
    const [nom, dernierCommitISO, sha] = ligne.split('\0')
    return { nom, dernierCommitISO: isoStricte(dernierCommitISO ?? ''), sha }
  })
}

/**
 * Le NOMBRE de commits de la plage `revisions` (`rev-list --count`), `null` si git ne la rend pas.
 * @param {Depot} depot @param {readonly string[]} revisions @returns {number | null}
 */
export function combienDe(depot, revisions) {
  const brut = lire(depot, ...lectureDePlage(['--count'], revisions))
  return brut === null ? absentSaufCorrompu(depot, revisions) : Number.parseInt(brut.trim(), 10)
}

/**
 * La DIVERGENCE de `b` contre `a` (`rev-list --left-right --count a...b`) : `retard` = les commits
 * de `a` absents de `b`, `avance` = ceux de `b` absents de `a` ; `null` si git ne la rend pas.
 * @param {Depot} depot @param {string} a @param {string} b
 * @returns {{ avance: number, retard: number } | null}
 */
export function divergenceDe(depot, a, b) {
  const brut = lire(depot, ['rev-list', '--left-right', '--count', `${revisionsDe([a, b]).join('...')}`, '--'])
  if (brut === null) return absentSaufCorrompu(depot, [a, b])
  const [retard, avance] = brut.trim().split(/\s+/).map(Number)
  return Number.isInteger(retard) && Number.isInteger(avance) ? { avance, retard } : null
}

/** La première version de git dont `merge-tree --write-tree` lit `--stdin` (notes de version de git 2.40). */
const GIT_MERGE_TREE = Object.freeze([2, 40])

/**
 * Refuse, par `GitIndisponible` NOMMÉE, un git qui ne sait pas `merge-tree --write-tree --stdin` : il
 * rendrait `error: unknown option`, qu'un lecteur à `null` confond avec un objet absent. Sonde de
 * VERSION, pas de capacité : `git version` répond hors de tout dépôt et sans objet, donc sa réponse
 * ne peut dire que la version.
 * @param {Depot} depot
 * @throws {GitIndisponible}
 */
export function exigerMergeTree(depot) {
  const raison = versionManquante(depot, GIT_MERGE_TREE, 'git merge-tree --write-tree --stdin', "ce que fait un commit n'est pas lisible")
  if (raison) throw new GitIndisponible(raison)
}

/**
 * La raison NOMMÉE d'un git plus ancien que `exige` (`[majeure, mineure]`) pour la `capacite` qu'il ne
 * sait pas, et ce qu'elle `empeche` ; `null` pour un git assez récent. La version se lit une fois par
 * dépôt hors fournisseur d'environnement (`depotDe`).
 * @param {Depot} depot @param {readonly number[]} exige @param {string} capacite @param {string} empeche
 * @returns {string | null}
 */
function versionManquante(depot, exige, capacite, empeche) {
  const etat = lanceurDe(depot)
  const fournisseur = typeof etat.env === 'function'
  if (!fournisseur && etat.version === undefined) etat.version = lire(depot, ['version'])
  const brut = fournisseur ? lire(depot, ['version']) : etat.version
  const m = /(\d+)\.(\d+)/.exec(String(brut ?? ''))
  const requise = exige.join('.')
  if (!m) return `version de git illisible (« ${String(brut ?? '').trim()} ») : ${capacite} exige git ${requise}`
  const [majeure, mineure] = [Number(m[1]), Number(m[2])]
  if (majeure < exige[0] || (majeure === exige[0] && mineure < exige[1])) {
    return `git ${majeure}.${mineure} ne sait pas ${capacite} (git ${requise} ou plus) : ${empeche}`
  }
  return null
}

/** L'ARBRE VIDE du dépôt (`hash-object -t tree`, son format d'objets) : la base d'une racine, et
 *  l'image de départ d'un dépôt sans premier commit. Lu une fois par dépôt hors fournisseur
 *  d'environnement, comme la version de `exigerMergeTree`. Il ne se lit jamais `null` : une révision
 *  vide passée à git ne se lirait plus comme une panne (`revisionsDe` la refuse en erreur de programme).
 *  @param {Depot} depot @returns {string}
 *  @throws {GitIndisponible} git ne le rend pas, même sous `enPanne` (qui en garde la cause). */
export function arbreVide(depot) {
  const etat = lanceurDe(depot)
  const lu = () => {
    const vide = (lire(depot, ['hash-object', '-t', 'tree', '--stdin'], { entree: '' }) ?? '').trim()
    if (!vide) throw new GitIndisponible("arbre vide illisible : git hash-object ne le rend pas")
    return vide
  }
  if (typeof etat.env === 'function') return lu()
  etat.vide ??= lu()
  return etat.vide
}

/** L'IMAGE de HEAD : son commit, ou l'arbre vide dans un dépôt sans premier commit (`arbreVide`). La
 *  pré-image d'un commit à venir se lit contre elle.
 *  @param {Depot} depot @returns {string}
 *  @throws {GitIndisponible} propagée d'`arbreVide` : git ne rend ni HEAD ni l'arbre vide. */
export const imageDeHead = (depot) => shaDe(depot, 'HEAD') ?? arbreVide(depot)

/**
 * `<ancetre>` est-il un ancêtre de `<descendant>` ? Le prédicat de git répond par son code de sortie ;
 * un sha INCONNU rend `absent` (l'appelant décide : « pas dans cette histoire » pour une porte).
 * @param {Depot} depot @param {string} ancetre @param {string} descendant
 * @returns {{disponible:true, valeur:boolean}|{disponible:true,absent:true}|{disponible:false,raison:string}}
 */
export function estAncetre(depot, ancetre, descendant) {
  const vu = interroger(depot, ['merge-base', '--is-ancestor', ...revisionsDe([ancetre, descendant])])
  if (!vu.disponible) return vu
  if (vu.absent) {
    try {
      return corrompu(depot, [ancetre, descendant]) ? indisponible('dépôt corrompu') : vu
    } catch (e) {
      if (!(e instanceof GitIndisponible)) throw e
      return indisponible(e.raison, { issue: e.issue, diagnostic: e.diagnostic })
    }
  }
  return fait(vu.valeur.status === 0)
}

/**
 * Le rang du TRONC parmi `candidats` (les parents d'une fusion, ou les états du tronc qu'un commit connaît) : le SEUL qui est
 * `mesure` ou l'un de ses ancêtres (`estAncetre`) ET qui contient tout le tronc que chacun des autres contient (chaque
 * `basesCommunes` de l'autre et de `mesure` est son ancêtre). `null` quand aucun ne l'est, ou que `mesure` n'est pas dans
 * le dépôt (#1463, #3023).
 * @param {Depot} depot @param {readonly string[]} candidats @param {string} mesure
 * @returns {number | null}
 * @throws {GitIndisponible} quand git ne répond pas.
 */
export function rangDuTronc(depot, candidats, mesure) {
  const ancetre = (a, d) => {
    const vu = estAncetre(depot, a, d)
    if (!vu.disponible) throw new GitIndisponible(vu)
    return 'valeur' in vu && vu.valeur
  }
  const rangs = candidats.flatMap((candidat, rang) => ancetre(candidat, mesure)
    && candidats.every((autre, r) => r === rang || basesCommunes(depot, [autre, mesure]).every((b) => ancetre(b, candidat)))
    ? [rang] : [])
  return rangs.length === 1 ? rangs[0] : null
}

// #2329
export function shaPrecedentDeHead(depot) {
  const existe = interroger(depot, ['reflog', 'exists', 'HEAD'])
  if (!existe.disponible) return confier(depot, existe)
  if (sortieOuNull(existe) === null) return null
  const brut = lire(depot, ['rev-parse', '--verify', '--quiet', 'HEAD@{1}^{commit}'])
  return brut?.trim() || null
}

/**
 * Le SHA du commit que `ref` nomme (`rev-parse --verify --quiet <ref>^{commit}`), abrégé sous
 * `court` ; `null` si `ref` ne nomme aucun commit. Une réponse INDISPONIBLE (git 2.55 écrit sur
 * stderr pour un parent illisible, `v1~1`) passe par `corrompu` avant d'être confiée.
 * @param {Depot} depot @param {string} ref @param {{ court?: boolean }} [opts]
 * @returns {string | null}
 */
export function shaDe(depot, ref, { court = false } = {}) {
  const vu = interroger(depot, ['rev-parse', '--verify', '--quiet', ...(court ? ['--short'] : []), `${revisionsDe([ref])[0]}^{commit}`])
  if (!vu.disponible) return corrompu(depot, [ref]) ? null : confier(depot, vu)
  return sortieOuNull(vu)?.trim() || absentSaufCorrompu(depot, [ref])
}

/**
 * Les commits de `tete` absents de `amont` (`cherry <amont> <tete>`, `git help cherry`), du plus
 * ancien au plus récent : `signe` `+` = sans équivalent dans `amont`, `-` = un commit d'`amont` porte
 * le même patch (`git patch-id`).
 * @param {Depot} depot @param {string} amont @param {string} tete
 * @returns {{ signe: '+' | '-', sha: string }[]}
 * @throws {GitIndisponible} réponse illisible.
 */
export function ceriseDe(depot, amont, tete) {
  const brut = lireLeLotOuLever(depot, ['cherry', ...revisionsDe([amont, tete])], {}, `cherry ${amont} ${tete}`)
  return brut.split('\n').filter(Boolean).map((ligne) => {
    const m = /^([+-]) ([0-9a-f]+)$/.exec(ligne.trim())
    if (!m) throw new Error(`git cherry illisible : « ${ligne} »`)
    return { signe: /** @type {'+' | '-'} */ (m[1]), sha: m[2] }
  })
}
