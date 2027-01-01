/** Une commande git ou gh lue dans une ligne : sa sous-commande, ses options, ses messages. */
import { basenameExecutable } from './enrobeursDeCommande.mjs'
import { affectationsDEnvironnement, pipelinesDeJetons, segmentsProfonds } from './commandeShell.mjs'

const IDENTIFIANT_RE = /[A-Za-z_][A-Za-z0-9_]*/g

/** Sous-commande git d'un segment, `notes` suivie de la sienne (`notes add`). */
const sousCommandeGitDe = (segment) => {
  const git = gitSubcommand(segment)
  return git?.sub === 'notes' ? `notes ${git.args[0] ?? ''}` : git?.sub
}
const estGh = (segment) => basenameExecutable(segment[0] ?? '') === 'gh'
const estGhApi = (segment) => estGh(segment) && segment[1] === 'api'
const REDIRECTION_RE = /^(?:\d*|&)>/
const redirige = (segment) => segment.slice(1).some((t) => REDIRECTION_RE.test(t))

/** Porteurs dont des jetons sont du TEXTE, pas une commande : `drapeaux` (forme `-m x`, `-mx`,
 *  `--message=x`), `motif` (celui d'une recherche, `motifDe`) ou `tout` (chaque argument hors
 *  redirection), et le `canal` qui porte ce texte dans un fichier (`git help commit`/`tag`/`notes`,
 *  -F ; `gh … --help`, --body-file ; `gh api --help`, -F « @<path> » ; `grep --help`, -f). */
const MESSAGES = Object.freeze([
  { porteur: (s) => sousCommandeGitDe(s) === 'commit', drapeaux: ['-m', '--message'], canal: 'le message dans un fichier : `git commit -F <fichier>`' },
  { porteur: (s) => sousCommandeGitDe(s) === 'tag', drapeaux: ['-m', '--message'], canal: 'le message dans un fichier : `git tag -F <fichier>`' },
  { porteur: (s) => /^notes (add|append)$/.test(sousCommandeGitDe(s) ?? ''), drapeaux: ['-m', '--message'], canal: 'le message dans un fichier : `git notes add -F <fichier>`' },
  { porteur: (s) => estGh(s) && !estGhApi(s), drapeaux: ['--body', '-b'], canal: 'le corps dans un fichier : `gh … --body-file <fichier>`' },
  { porteur: (s) => estGh(s) && !estGhApi(s), drapeaux: ['--title', '-t'], canal: 'le titre dans un fichier : `gh api … -F title=@<fichier>` (`--title` n’a pas de forme fichier)' },
  { porteur: (s) => estGh(s) && !estGhApi(s), drapeaux: ['--search', '-S'], canal: 'la recherche dans un fichier : `gh api -X GET search/issues -F q=@<fichier>`' },
  { porteur: estGhApi, drapeaux: ['-f', '--raw-field', '-F', '--field'], canal: 'le champ dans un fichier : `gh api … -F <champ>=@<fichier>`' },
  { porteur: (s) => /^(?:grep|egrep|fgrep|rg)$/.test(basenameExecutable(s[0] ?? '')), motif: true, canal: 'le motif dans un fichier : `grep -f <fichier>` (`rg -f <fichier>`)' },
  { porteur: (s) => /^(?:echo|printf)$/.test(basenameExecutable(s[0] ?? '')) && redirige(s), tout: true, canal: 'le fichier écrit par l’outil d’écriture de fichier (Write)' },
])

/** Options de `grep`/`rg` qui prennent la valeur suivante (`grep --help`, `rg --help`). */
const OPTIONS_A_VALEUR_DE_RECHERCHE = new Set(['-A', '-B', '-C', '-m', '-d', '-D', '-g', '-t', '-T', '-j', '-M', '--glob', '--type', '--max-count', '--context', '--after-context', '--before-context'])

/** Le MOTIF d'un `grep`/`rg`, `{ k, valeur }` : la valeur de `-e`/`--regexp`, sinon son premier
 *  opérande ; `null` sans motif. */
function motifDe(segment) {
  for (let k = 1; k < segment.length; k++) {
    const t = segment[k]
    if ((t === '-e' || t === '--regexp') && k + 1 < segment.length) return { k: k + 1, valeur: segment[k + 1] }
    const accole = /^(?:-e|--regexp=)(.+)$/.exec(t)
    if (accole) return { k, valeur: accole[1] }
    if (OPTIONS_A_VALEUR_DE_RECHERCHE.has(t)) { k += 1; continue }
    if (!t.startsWith('-')) return { k, valeur: t }
  }
  return null
}

/** Le segment partagé en jetons de COMMANDE (`hors`) et valeurs de TEXTE (`messages`, chacune avec le
 *  canal de son porteur, `MESSAGES`), drapeau accolé retiré (`-mx` → `x`). Un texte qui porte une
 *  substitution (`$(…)`, `` `…` ``) l'exécute : il reste dans `hors`. */
function partageDuSegment(jetons) {
  const segment = jetons.map((j) => j.text)
  const porteurs = MESSAGES.filter((m) => m.porteur(segment))
  const tout = porteurs.find((m) => m.tout)
  const recherche = porteurs.find((m) => m.motif)
  const motif = recherche ? motifDe(segment) : null
  const hors = []
  const messages = []
  const substitue = (k, t) => (jetons[k].substitutions ? jetons[k].substitutions.length > 0 : jetons[k].quote !== 'simple' && /\$\(|`/.test(t))
  const range = (t, canal, k) => (substitue(k, t) ? hors.push(t) : messages.push({ jeton: t, canal }))
  for (let k = 0; k < segment.length; k++) {
    const t = segment[k]
    if (tout && k > 0 && !REDIRECTION_RE.test(t) && !REDIRECTION_RE.test(segment[k - 1])) { range(t, tout.canal, k); continue }
    if (k === motif?.k) { range(motif.valeur, recherche.canal, k); continue }
    const separe = porteurs.find((m) => m.drapeaux?.includes(t))
    if (separe && k + 1 < segment.length) { hors.push(t); range(segment[k + 1], separe.canal, k + 1); k += 1; continue }
    const accole = porteurs.flatMap((m) => (m.drapeaux ?? []).map((d) => ({ m, prefixe: d.startsWith('--') ? `${d}=` : d })))
      .find(({ prefixe }) => t !== prefixe && t.startsWith(prefixe))
    if (accole) { range(t.slice(accole.prefixe.length), accole.m.canal, k); continue }
    hors.push(t)
  }
  return { hors, messages }
}

/** Les identifiants que portent les jetons de la commande, quelle que soit la syntaxe qui les écrit :
 *  ceux des segments réellement exécutés et de leurs porteurs de chaîne (`segmentsProfonds`), et les
 *  noms affectés en tête (`affectationsDEnvironnement`), que l'épluchage retire des segments.
 *  `horsMessages` : sans les valeurs de texte (`partageDuSegment`). */
export function nomsDeLaCommande(command, { horsMessages = false } = {}) {
  const noms = new Set(affectationsDEnvironnement(command))
  for (const { jetons } of pipelinesDeJetons(command).flat()) {
    const { hors, messages } = partageDuSegment(jetons)
    for (const jeton of horsMessages ? hors : [...hors, ...messages.map((m) => m.jeton)]) for (const nom of jeton.match(IDENTIFIANT_RE) ?? []) noms.add(nom)
  }
  return [...noms]
}

/** Pour chaque identifiant écrit dans une valeur de TEXTE de la commande (`partageDuSegment`), les
 *  canaux qui portent ce texte dans un fichier. */
export function canauxDesMessages(command) {
  const canaux = new Map()
  for (const { jetons } of pipelinesDeJetons(command).flat()) {
    for (const { jeton, canal } of partageDuSegment(jetons).messages) {
      for (const nom of jeton.match(IDENTIFIANT_RE) ?? []) canaux.set(nom, new Set([...(canaux.get(nom) ?? []), canal]))
    }
  }
  return canaux
}

export const GLOBAL_VALUE_FLAGS = new Set(['-C', '-c', '--config-env', '--git-dir', '--work-tree', '--namespace', '--attr-source'])

/** Index de la SOUS-COMMANDE git dans un segment (`[&] git [flags globales] <sub>`), `-1` si le
 *  segment n'exécute pas `git`. Un token `&` de tête (call-operator PowerShell :
 *  `& "C:\Program Files\Git\git.exe" commit …`) est sauté — le contrôle d'exécutable porte alors
 *  sur le BASENAME (sans extension `.exe`/`.cmd`, insensible à la casse ; `estGit`). `depart` = index
 *  où le segment commence, sans tranche à recopier. Invariant PARTAGÉ avec `commande-piege-guard` :
 *  « quel git, quelle sous-commande » ne se réécrit pas par garde. */
export function gitSubcommandIndex(segment, depart = 0) {
  const start = segment[depart] === '&' ? depart + 1 : depart
  if (segment.length <= start) return -1
  if (!estGit(segment[start])) return -1
  let idx = start + 1
  while (idx < segment.length) {
    const t = segment[idx]
    if (t.startsWith('-')) {
      if (GLOBAL_VALUE_FLAGS.has(t)) { idx += 2; continue }
      idx += 1
      continue
    }
    break
  }
  return idx < segment.length ? idx : -1
}

/** Les options globales que portent, avant leur sous-commande, les segments git réellement exécutés
 *  (`segmentsProfonds`), telles qu'écrites (`--git-dir=x` comme `--git-dir`, sa valeur à part). */
export function optionsGitGlobales(command) {
  return segmentsProfonds(command).flatMap((segment) => {
    const start = segment[0] === '&' ? 1 : 0
    if (segment.length <= start || !estGit(segment[start])) return []
    const fin = gitSubcommandIndex(segment)
    return segment.slice(start + 1, fin === -1 ? segment.length : fin).filter((t) => t.startsWith('-'))
  })
}

/** Les `{ cle, valeur }` (clé en minuscules) que posent les flags globaux `-c <clé>=<val>` et `--config-env <clé>=<var>`
 *  (ou `--config-env=<clé>=<var>`) des segments git réellement exécutés (`git help git`, `-c`,
 *  `--config-env`) ; les formes collées `-c<clé>` et `--config-env<clé>` sont refusées par git
 *  (« unknown option », mesuré git 2.51, #2224). */
export function configsGitDeLaCommande(command) {
  return pipelinesDeJetons(command).flat().flatMap(({ jetons }) => {
    const segment = jetons.map((j) => j.text)
    const appel = { segment, jetons }
    const start = segment[0] === '&' ? 1 : 0
    if (segment.length <= start || !estGit(segment[start])) return []
    const fin = gitSubcommandIndex(segment)
    const globaux = segment.slice(start + 1, fin === -1 ? segment.length : fin)
    const cles = []
    for (let k = 0; k < globaux.length; k++) {
      const t = globaux[k]
      const debut = start + 1 + k
      const valeur = t === '-c' || t === '--config-env' ? globaux[++k] : t.startsWith('--config-env=') ? t.slice('--config-env='.length) : undefined
      if (valeur) {
        const [cle, ...reste] = valeur.split('=')
        cles.push({ cle: cle.toLowerCase(), valeur: reste.join('='), variable: t !== '-c', appel, debut, fin: start + 2 + k })
      }
    }
    return cles
  })
}

/** `true` si le jeton nomme l'exécutable `git` (`basenameExecutable`), lu tel quel (`C:\Git\git.exe`)
 *  ou après le retrait des antislashs d'échappement d'un mot nu POSIX (`g\it`). */
export function estGit(jeton) {
  return basenameExecutable(jeton) === 'git' || basenameExecutable(jeton.replace(/\\(.)/g, '$1')) === 'git'
}

/** Sous-commande git d'un segment et ses arguments : `{ sub, args }`, ou `null` si le segment
 *  n'exécute pas `git`. */
export function gitSubcommand(segment) {
  const idx = gitSubcommandIndex(segment)
  if (idx === -1) return null
  return { sub: segment[idx], args: segment.slice(idx + 1) }
}
