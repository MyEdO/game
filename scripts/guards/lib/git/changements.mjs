/** CE QUE CHANGE un commit, une fusion ou l'index d'un dépôt git. L'hôte : `gitPorte.mjs`. */
import { Buffer } from 'node:buffer'
import { arbreVide, commitsDuGraphe, exigerMergeTree, FORMAT_DU_GRAPHE, imageDeHead, lireLeGraphe, shaDe } from './histoire.mjs'
import { bornesDe, enregistrementsDe, lire, lireLeLotOuLever, numstatDe, revisionsDe, sortieOuNull } from './commande.mjs'
import { GitIndisponible } from './verdict.mjs'
import { INDEX, OPTIONS_DE_L_HOTE, SUIVI } from './reperes.mjs'
import { lireEnLot } from './images.mjs'
import { fusionnesEnCours } from '../gitPorte.mjs'

/**
 * La BASE du commit `commit` (`CommitDuGraphe`) : l'arbre contre lequel il se lit. Son parent ; l'arbre vide pour une
 * racine ; pour une fusion, l'arbre que git aurait fusionné TOUT SEUL depuis ses deux parents, conflits
 * compris, qu'ils aient un ancêtre commun ou non, sans pilote ni attribut (`git --attr-source=<arbre
 * vide> merge-tree --write-tree --stdin --allow-unrelated-histories`, dont la sortie est
 * `<propre>\0<arbre>\0…` et le code 0 même en conflit : git help git, `--attr-source`). `merge-tree`
 * ÉCRIT les objets de cet arbre, jamais une ref : des objets inaccessibles, que `git gc` ramasse.
 * @param {Depot} depot @param {CommitDuGraphe} commit
 * @returns {string}
 * @throws {GitIndisponible} arbre vide non rendu (`arbreVide`) ; fusion à plus de deux parents, lue
 *   par un git plus ancien que `GIT_MERGE_TREE`, ou illisible (`fusionsAutomatiques`).
 */
function baseDe(depot, { sha, parents }) {
  if (parents.length === 0) return arbreVide(depot)
  if (parents.length === 1) return parents[0]
  return fusionAutomatique(depot, parents, `fusion ${sha.slice(0, 9)}`)
}

/** Le commit `sha` lu dans le graphe (`FORMAT_DU_GRAPHE`), `null` quand git ne le rend pas.
 *  @param {Depot} depot @param {string} sha @returns {CommitDuGraphe | null}
 *  @throws {BorneAbsente} `sha` absent. */
function commitDuGraphe(depot, sha) {
  const vu = lireLeGraphe(depot, ['rev-list', '--no-commit-header', FORMAT_DU_GRAPHE, '-n', '1', ...revisionsDe([sha]), '--'])
  if (!vu.disponible) throw new GitIndisponible(vu)
  const brut = sortieOuNull(vu)
  if (brut === null) {
    bornesDe(depot, 'ceQueFaitLeCommit', [sha], 'commit')
    return null
  }
  return commitsDuGraphe(brut)[0] ?? null
}

/**
 * La FUSION AUTOMATIQUE de deux `parents` : l'arbre que git fusionne TOUT SEUL (`baseDe`). `nom`
 * nomme la fusion dans la levée.
 * @param {Depot} depot @param {string[]} parents @param {string} nom
 * @returns {string}
 * @throws {GitIndisponible} plus de deux parents, git plus ancien que `GIT_MERGE_TREE`, ou fusion
 *   illisible (`fusionsAutomatiques`).
 */
function fusionAutomatique(depot, parents, nom) {
  return fusionsAutomatiques(depot, [{ parents, nom }])[0]
}

/**
 * Les FUSIONS AUTOMATIQUES de chacune des `fusions` (`fusionAutomatique`), dans leur ordre, en UN lot
 * (`conflitsDesFusions`) : leurs arbres.
 * @param {Depot} depot @param {readonly { parents: string[], nom: string }[]} fusions
 * @returns {string[]}
 * @throws {GitIndisponible|Error} propagées de `conflitsDesFusions`.
 */
const fusionsAutomatiques = (depot, fusions) => conflitsDesFusions(depot, fusions).map((f) => f.arbre)

/**
 * Les CONFLITS de chacune des `fusions`, telles que git les fusionne TOUT SEUL (`baseDe`), sans pilote ni attribut :
 * son arbre, conflits compris, si elle est propre, et ses chemins en conflit. C'est la fusion que rejoue
 * GitHub, qui ne connaît pas les pilotes locaux (`.gitattributes`, `merge=imports`). En UN lot (`merge-tree
 * --stdin`, une ligne par fusion ; sous `-z --no-messages --name-only`, chaque fusion rend `<propre>\0<arbre>\0`, ses
 * chemins en conflit, une fois chacun, puis un champ vide : git help merge-tree, « INPUT FORMAT », « OUTPUT »). Une
 * fusion que git ne sait pas rejouer (un objet d'un côté manque) fait échouer TOUT le lot (code 128) : le lot LÈVE en
 * nommant ses fusions (`lireLeLotOuLever`), jamais une fusion « sans apport ».
 * @param {Depot} depot @param {readonly { parents: string[], nom: string }[]} fusions
 * @returns {{ arbre: string, propre: boolean, conflits: string[] }[]}
 * @throws {GitIndisponible} une fusion à plus de deux parents, git plus ancien que `GIT_MERGE_TREE`,
 *   arbre vide non rendu, ou lot illisible. {Error} une sortie de `merge-tree` hors de sa forme.
 */
export function conflitsDesFusions(depot, fusions) {
  const octopus = fusions.find((f) => f.parents.length > 2)
  if (octopus) throw new GitIndisponible(`${octopus.nom} à ${octopus.parents.length} parents : aucune fusion automatique ne rejoue sa base`)
  if (!fusions.length) return []
  exigerMergeTree(depot)
  const noms = fusions.map((f) => f.nom).join(', ')
  const vide = arbreVide(depot)
  const brut = lireLeLotOuLever(depot, ['merge-tree', '--write-tree', '--no-messages', '--name-only', '--allow-unrelated-histories', '-z', '--stdin'],
    { entree: fusions.map((f) => `${revisionsDe(f.parents).join(' ')}\n`).join(''), options: [...OPTIONS_DE_L_HOTE, `--attr-source=${vide}`] },
    `fusion automatique de ${noms}`)
  const champs = brut.split('\0')
  let i = 0
  return fusions.map((f) => {
    const [propre, arbre] = [champs[i], champs[i + 1]]
    if (!/^[01]$/.test(propre ?? '') || !/^[0-9a-f]+$/.test(arbre ?? '')) throw new Error(`git merge-tree --stdin illisible à ${f.nom} : « ${propre} », « ${arbre} »`)
    const conflits = []
    for (i += 2; champs[i] !== ''; i += 1) {
      if (champs[i] === undefined) throw new Error(`git merge-tree --stdin illisible : ${f.nom} sans fin de conflits`)
      conflits.push(champs[i])
    }
    i += 1
    return { arbre, propre: propre === '1', conflits }
  })
}

/** Les lettres de `--diff-filter` (`git help diff-tree`) : le filtre d'une lecture de chemins. */
const FILTRE = /^[ACDMRTUXB]*$/

/**
 * CE QUI CHANGE de l'arbre `avant` (une ref ou un arbre) à l'image `apres` : une ref (`diff-tree -r`),
 * `INDEX` (`diff-index --cached --ita-invisible-in-index`, ce que le commit emporte) ou `SUIVI` (`diff-index`, l'arbre de
 * travail des chemins suivis). La plomberie seule : aucune configuration de diff de l'utilisateur ne
 * change ce qu'elle rend (#1806). Les chemins se lisent par `--name-only` entre deux arbres, dont les objets disent à eux
 * seuls ce qui diffère (#5041) ; contre l'index ou l'arbre suivi, et les renommages partout, par `--numstat`, qui juge le
 * CONTENU : un fichier de l'arbre dont seules les stats ont bougé n'y est pas.
 *   - `chemins(filtre, pathspecs)` : les chemins touchés, `--no-renames`, `filtre` = lettres de
 *     `--diff-filter` ;
 *   - `numstat(pathspecs)` : `{ plus, moins, chemins }`, un renommage (`-M`) en ses deux bouts ;
 *   - `diff(pathspecs, { renommages })` : le patch `-U0`, `--no-renames` sauf `renommages` ;
 *   - `lirePreImage(chemin)` : le texte de `chemin` dans `avant`, `null` s'il y est absent ;
 *   - `renommages(pathspecs)` : chemin d'`avant` ↦ chemin d'`apres` (`-M`).
 * @param {Depot} depot @param {string} avant
 * @param {string} apres
 * @throws {BorneAbsente} `avant` ou la ref `apres` absents du dépôt, à la construction.
 */
export function ceQuiChange(depot, avant, apres) {
  bornesDe(depot, 'ceQuiChange', apres === INDEX || apres === SUIVI ? [avant] : [avant, apres], 'tree')
  return changeEntre(depot, avant, apres)
}

/** `ceQuiChange` sur des bornes que git vient de rendre (`ceQueFaitLeCommit`, `ceQuEmporteLIndex`) :
 *  les exiger relancerait git pour rien. `inchange` : `avant` et `apres` sont le MÊME arbre, donc rien
 *  ne change et aucune lecture de différence ne se lance.
 *  @param {Depot} depot @param {string} avant @param {string} apres @param {{ inchange?: boolean }} [opts] */
function changeEntre(depot, avant, apres, { inchange = false } = {}) {
  const [commande, ...bornes] = apres === INDEX ? ['diff-index', '--cached', '--ita-invisible-in-index', avant]
    : apres === SUIVI ? ['diff-index', avant]
      : ['diff-tree', '-r', avant, apres]
  const lecture = (forme, pathspecs) => [commande, ...forme, ...bornes, '--', ...pathspecs]
  const change = {
    base: avant,
    chemins: (filtre = '', pathspecs = []) => {
      if (!FILTRE.test(filtre)) throw new Error(`ceQuiChange : filtre « ${filtre} » hors des lettres de --diff-filter`)
      const args = (forme) => lecture([forme, '--no-renames', ...(filtre ? [`--diff-filter=${filtre}`] : [])], pathspecs)
      return commande === 'diff-tree' ? enregistrementsDe(depot, args('--name-only')) : numstatDe(depot, args('--numstat')).map((e) => e.chemins[0])
    },
    numstat: (pathspecs = []) => numstatDe(depot, lecture(['--numstat', '-M'], pathspecs)),
    diff: (pathspecs = [], { renommages = false } = {}) => lire(depot, lecture(['-p', '-U0', renommages ? '-M' : '--no-renames'], pathspecs)) ?? '',
    lirePreImage: (chemin) => lireEnLot(depot, avant, [chemin]).get(chemin) ?? null,
    renommages: (pathspecs = []) => new Map(numstatDe(depot, lecture(['--numstat', '-M', '--diff-filter=R'], pathspecs)).map((e) => e.chemins)),
  }
  return inchange ? { ...change, chemins: RIEN.chemins, numstat: RIEN.numstat, diff: RIEN.diff, renommages: RIEN.renommages } : change
}

/** Les échappements d'un chemin CITÉ (`"…"`) d'un en-tête de patch (`git help config`, core.quotePath). */
const ECHAPPEMENTS = Object.freeze({ a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 })

/** Le chemin cité (`"<prefixe><chemin>"`) en tête de `texte`, sans son `prefixe`, et ce qui le suit ;
 *  `null` hors de cette forme. PURE. @param {string} texte @param {string} prefixe */
function cheminCite(texte, prefixe) {
  if (!texte.startsWith('"')) return null
  const octets = []
  for (let i = 1; i < texte.length; i += 1) {
    const c = texte[i]
    if (c === '"') {
      const cite = Buffer.from(octets).toString('utf8')
      return cite.startsWith(prefixe) ? { chemin: cite.slice(prefixe.length), suite: texte.slice(i + 1) } : null
    }
    if (c !== '\\') {
      octets.push(...Buffer.from(c, 'utf8'))
      continue
    }
    const octal = /^[0-7]{3}/.exec(texte.slice(i + 1))
    const code = octal ? parseInt(octal[0], 8) : ECHAPPEMENTS[texte[i + 1]]
    if (code === undefined) return null
    octets.push(code)
    i += octal ? 3 : 1
  }
  return null
}

/** Le chemin de l'en-tête `diff --git a/<p> b/<p>` d'un patch `--no-renames`, où `<p>` est deux fois
 *  le MÊME : cité (`cheminCite`) s'il porte un caractère que core.quotePath échappe, nu sinon — espaces
 *  compris, d'où les deux moitiés égales. `null` hors de cette forme. PURE. @param {string} entete */
function cheminDeLEntete(entete) {
  if (entete.startsWith('"')) {
    const a = cheminCite(entete, 'a/')
    const b = a?.suite.startsWith(' ') ? cheminCite(a.suite.slice(1), 'b/') : null
    return b && b.suite === '' && b.chemin === a.chemin ? a.chemin : null
  }
  const moitie = (entete.length - 1) / 2
  const [a, b] = [entete.slice(0, moitie), entete.slice(moitie + 1)]
  return Number.isInteger(moitie) && entete[moitie] === ' ' && a.startsWith('a/') && b === `b/${a.slice(2)}` ? a.slice(2) : null
}

/**
 * Le patch `-p --no-renames` d'un commit (`ceQueFontLesCommits`, `patchs`) découpé par CHEMIN : chemin ↦ ses sections
 * `diff --git`, jointes (un changement de TYPE en porte deux). PURE.
 * @param {string} patch @returns {Map<string, string>}
 * @throws {Error} un en-tête hors de la forme `cheminDeLEntete`.
 */
export function patchsParChemin(patch) {
  const parChemin = new Map()
  let courant = null
  for (const ligne of patch.split('\n')) {
    if (ligne.startsWith('diff --git ')) {
      courant = cheminDeLEntete(ligne.slice('diff --git '.length))
      if (courant === null) throw new Error(`patch illisible : en-tête « ${ligne} » hors de la forme \`diff --git a/<chemin> b/<chemin>\``)
      parChemin.set(courant, parChemin.has(courant) ? `${parChemin.get(courant)}\n${ligne}` : ligne)
    } else if (courant !== null) {
      parChemin.set(courant, `${parChemin.get(courant)}\n${ligne}`)
    }
  }
  return parChemin
}

/** Les lectures de deux arbres IDENTIQUES (`changeEntre` sous `inchange`) : rien ne change. */
const RIEN = Object.freeze({
  chemins: () => [],
  numstat: () => [],
  diff: () => '',
  renommages: () => new Map(),
})

/**
 * CE QUE FAIT LE COMMIT `commit` : son APPORT PROPRE, ce qui change de sa BASE (`baseDe`) à lui
 * (`ceQuiChange`). Une fusion propre n'apporte rien ; une résolution ou une retouche apporte ses
 * lignes. L'unique lecture d'un commit POSÉ des portes : fichiers, diff, textes et renommages
 * viennent tous de la même base. `commit` : une révision, lue dans le graphe, ou un commit que
 * l'appelant tient déjà de `grapheDe` (aucune relecture). Une fusion dont l'ARBRE est celui de sa
 * fusion automatique ne change rien, sans lecture de différence. Un commit que git ne rend pas n'a pas
 * de base : il LÈVE, jamais « rien » (#2328).
 * @param {Depot} depot @param {string | CommitDuGraphe} commit
 * @throws {GitIndisponible} commit que git ne rend pas, ou propagée de `baseDe`. {BorneAbsente}
 *   révision absente.
 */
export function ceQueFaitLeCommit(depot, commit) {
  const lu = typeof commit === 'string' ? commitDuGraphe(depot, commit) : commit
  if (!lu) throw new GitIndisponible(`ce que fait ${String(commit).slice(0, 9)} : git ne rend pas le commit, sa base est inconnue`)
  const base = baseDe(depot, lu)
  return changeEntre(depot, base, lu.sha, { inchange: base === lu.arbre })
}

/** Un en-tête de deux arbres d'une lecture `diff-tree --stdin` (`<avant> <apres>`, suivi d'un saut de ligne). */
const ENTETE_DE_DEUX_ARBRES = /^([0-9a-f]+) ([0-9a-f]+)\n/

/** Un en-tête de commit (son sha) ou de deux arbres d'une lecture `diff-tree --stdin -p`. */
const ENTETE_DE_PATCH = /^[0-9a-f]+(?: [0-9a-f]+)?$/

/**
 * CE QUE FONT LES COMMITS `commits` (`grapheDe`) : ce que `ceQueFaitLeCommit` rend de chacun, en un
 * nombre de lectures qui ne croît pas avec la liste — le lecteur canonique d'une LISTE de commits. Un
 * commit à un parent au plus se lit contre son parent, ou contre l'arbre vide pour une racine
 * (`--root`) ; une fusion contre sa fusion automatique, toutes en UN `merge-tree`
 * (`fusionsAutomatiques`), et seule une fusion dont l'arbre en DIFFÈRE a quelque chose à lire. Les uns
 * et les autres passent dans la MÊME lecture `diff-tree --stdin` : une ligne `<commit>` pour les
 * premiers, `<base> <arbre>` pour les secondes (git help diff-tree, `--stdin`).
 *   - `chemins()` : sha ↦ ses chemins (`--raw -z --no-renames` : un renommage en ses deux bouts), `[]`
 *     pour un commit qui ne change rien ;
 *   - `patchs()` : sha ↦ chemin ↦ son patch `-U0 --no-renames` (`patchsParChemin`).
 * Chaque lecture se fait au plus une fois.
 * @param {Depot} depot @param {readonly CommitDuGraphe[]} commits
 * @throws {GitIndisponible} propagée de `fusionsAutomatiques`, dès qu'une lecture porte sur une fusion ;
 *   un lot `diff-tree` que git ne rend pas (`lireLeLotOuLever`). {Error} une sortie de `diff-tree`
 *   hors de sa forme.
 */
export function ceQueFontLesCommits(depot, commits) {
  const fusions = commits.filter((c) => c.parents.length > 1)
  let lignes = null
  /** Sha ↦ la ligne `diff-tree --stdin` de chaque commit qui a quelque chose à lire, clé de sa sortie ;
   *  deux commits de même ligne (deux fusions de même base et de même arbre) la lisent une fois. */
  const lignesALire = () => {
    if (lignes) return lignes
    const bases = fusionsAutomatiques(depot, fusions.map((c) => ({ parents: c.parents, nom: `fusion ${c.sha.slice(0, 9)}` })))
    const baseDe = new Map(fusions.map((c, i) => [c.sha, bases[i]]))
    lignes = new Map(commits.flatMap((c) => {
      if (c.parents.length <= 1) return [[c.sha, c.sha]]
      const base = baseDe.get(c.sha)
      return base !== c.arbre ? [[c.sha, `${base} ${c.arbre}`]] : []
    }))
    return lignes
  }
  /** `diff-tree --stdin <forme>` sur les lignes uniques de `lignesALire`, chacune ↦ sa sortie vide. */
  const lireLeLot = (forme) => {
    const uniques = [...new Set(lignesALire().values())]
    const brut = uniques.length
      ? lireLeLotOuLever(depot, ['diff-tree', '--stdin', '-r', '--root', '--no-renames', ...forme], { entree: uniques.map((l) => `${l}\n`).join('') }, `ce que font ${uniques.length} commit(s)`)
      : ''
    return { brut, parCle: new Map(uniques.map((l) => [l, []])) }
  }
  /** Sha ↦ `deCle(sortie de sa ligne)`, `vide` pour un commit sans ligne. */
  const parSha = (parCle, deCle, vide) => {
    const lues = new Map([...parCle].map(([cle, sortie]) => [cle, deCle(sortie)]))
    return new Map(commits.map((c) => [c.sha, lignesALire().has(c.sha) ? lues.get(lignesALire().get(c.sha)) : vide()]))
  }
  let chemins = null
  let patchs = null
  return {
    chemins: () => {
      if (chemins) return chemins
      const { brut, parCle } = lireLeLot(['--raw', '-z'])
      const champs = brut.split('\0')
      let courant = null
      for (let i = 0; i < champs.length; i += 1) {
        let champ = champs[i]
        for (let m = ENTETE_DE_DEUX_ARBRES.exec(champ); m; m = ENTETE_DE_DEUX_ARBRES.exec(champ)) {
          courant = parCle.get(`${m[1]} ${m[2]}`)
          if (!courant) throw new Error(`git diff-tree --stdin illisible : « ${m[1]} ${m[2]} » n'est aucune des paires demandées`)
          champ = champ.slice(m[0].length)
        }
        if (!champ) continue
        if (champ.startsWith(':')) {
          if (!courant) throw new Error(`git diff-tree --stdin illisible : enregistrement « ${champ} » sans commit`)
          courant.push(champs[(i += 1)])
          continue
        }
        courant = parCle.get(champ)
        if (!courant) throw new Error(`git diff-tree --stdin illisible : « ${champ} » n'est aucun des commits demandés`)
      }
      chemins = parSha(parCle, (sortie) => sortie, () => [])
      return chemins
    },
    patchs: () => {
      if (patchs) return patchs
      const { brut, parCle } = lireLeLot(['-p', '-U0'])
      let courant = null
      const lignes = brut.split('\n')
      if (lignes.at(-1) === '') lignes.pop()
      for (const ligne of lignes) {
        if (ENTETE_DE_PATCH.test(ligne) && parCle.has(ligne)) {
          courant = parCle.get(ligne)
          continue
        }
        if (courant === null) {
          if (ligne) throw new Error(`git diff-tree --stdin -p illisible : « ${ligne} » avant tout en-tête`)
          continue
        }
        courant.push(ligne)
      }
      patchs = parSha(parCle, (sortie) => patchsParChemin(sortie.map((l) => `${l}\n`).join('')), () => new Map())
      return patchs
    },
  }
}

/**
 * CE QUE FAIT LA FUSION EN COURS : ce qui change de la fusion automatique de ses `parents` (HEAD puis
 * `fusionnesEnCours`, `fusionAutomatique`) à l'image `apres` qui la conclut (`INDEX` ou `SUIVI`) — la
 * lecture de `ceQueFaitLeCommit` d'une fusion, avant que son commit existe.
 * @param {Depot} depot @param {string[]} parents @param {string} apres
 * @throws {GitIndisponible} propagée de `fusionAutomatique` : une fusion que git ne rejoue pas
 *   n'apporte pas « rien » (#2328 D2).
 */
export function ceQueFaitLaFusionEnCours(depot, parents, apres) {
  return changeEntre(depot, fusionAutomatique(depot, parents, 'fusion en cours'), apres)
}

/**
 * L'APPORT PROPRE de la fusion EN COURS (#2328) : `parents` (HEAD puis `fusionnes`) et `change`, ce
 * que `ceQueFaitLaFusionEnCours` lit de sa fusion automatique à l'image `apres` ; `null` hors fusion
 * (`fusionnes` vide) ou sans HEAD.
 * @param {Depot} depot @param {string} apres @param {string[]} [fusionnes]
 * @throws {GitIndisponible} propagée de `ceQueFaitLaFusionEnCours`.
 */
export function apportDeLaFusionEnCours(depot, apres, fusionnes = fusionnesEnCours(depot)) {
  const head = fusionnes.length ? shaDe(depot, 'HEAD') : null
  if (!head) return null
  const parents = [head, ...fusionnes]
  return { parents, change: ceQueFaitLaFusionEnCours(depot, parents, apres) }
}

/**
 * CE QU'EMPORTE L'INDEX : ce qui change de HEAD, ou de l'arbre vide sans premier commit, à l'index
 * (`ceQuiChange`).
 * @param {Depot} depot
 */
export const ceQuEmporteLIndex = (depot) => changeEntre(depot, imageDeHead(depot), INDEX)

/**
 * CE QU'APPORTE LE COMMIT EN PRÉPARATION : sous une fusion en cours, son APPORT PROPRE
 * (`apportDeLaFusionEnCours`, #2328 A7) ; sinon l'index contre HEAD (`ceQuEmporteLIndex`).
 * @param {Depot} depot
 * @throws {GitIndisponible} propagée de `apportDeLaFusionEnCours`.
 */
export const ceQuApporteLeCommit = (depot) => apportDeLaFusionEnCours(depot, INDEX)?.change ?? ceQuEmporteLIndex(depot)
