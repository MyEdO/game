// LECTEUR de commande shell : les gardes de commande de `scripts/hooks/` le partagent.
//
// LECTURE DE LA COMMANDE (`segmentsProfonds`) — ce qu'elle reconnaît, et rien d'autre :
//   - découpage : quotes, here-strings, heredocs (leur corps n'est pas une commande), enchaînements
//     `;` `&&` `||` `|`, sous-shells `( … )` ;
//   - tête d'un segment, épluchée jusqu'à stabilité : jetons nus et mots réservés (`TOKENS_TETE_NUS`),
//     affectations `VAR=val` (relevées par nom, `affectationsDEnvironnement`), enrobeurs de tête (`ENROBEURS_TETE`) ;
//   - porteurs de chaîne (`ENROBEURS_ARGUMENT`), relus comme une commande : l'argument de `sh`/`bash`/
//     `dash`/`zsh -c`/`-lc`, `npx -c`/`--call`, `Invoke-Expression` ; tout le reste de la ligne, joint
//     par des espaces, après `cmd /c`/`/k` (ou `//c`/`//k`, graphie Git Bash) et `eval` ; le texte
//     qu'exécute l'hôte `powershell`/`pwsh`, lu selon SA grammaire (`GRAMMAIRES_HOTE_POWERSHELL`, #2292) ;
//     la chaîne de `env -S`/`--split-string` suivie des arguments restants ; et le script `<x>` d'un lanceur de `package.json#scripts`
//     (`LANCEURS_DE_SCRIPTS` : `npm run <x>`, `node --run <x>`, `pnpm`/`yarn`/`bun [run] <x>`, sous `corepack`), dont le script est
//     lu dans le `package.json` du dépôt de la portée (`racineNpmCourante`) ;
//   - blocs PowerShell (`TETES_DE_BLOC` : `%`, `ForEach-Object`, `foreach`, `for`, `try`, `catch`,
//     `finally`…) : le corps de chaque `{ … }` relu comme une commande (`lectureDesBlocs`) ;
//   - fonctions (`nom()`, `nom ()`, `function nom`, `function nom()`, `function`/`filter` de PowerShell) : la
//     définition LIE son corps (`{ … }`, `( … )`, composé POSIX) au shell, sans rien exécuter ; un segment dont la
//     tête est une fonction liée, sans enrobeur de tête hors `time`, exécute ce corps dans le shell de l'appel
//     (`definitionDeFonction`) ;
//   - substitutions `$(…)`, `` `…` ``, `@(…)`, et de processus `<(…)`, `>(…)`, nues ou sous quote double
//     (`$(…)` seule dans une here-string `@"…"@`) : leur contenu relu comme une commande exécutée, où
//     qu'elles se trouvent dans le segment ;
//   - profondeur : `PROFONDEUR_MAX_ENROBEURS` niveaux de porteurs ; au-delà, les gardes consommatrices
//     refusent la commande (`REFUS_SATURE`).
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { racineNpmCourante } from './racineNpm.mjs'
import { AVANT_SOUS_SHELL, segmentsAvecOperateur, tokenizeCommand, TOKENS_TETE_NUS } from './jetonsDeCommande.mjs'
import { apresLanceurLocal, argumentChaine, basenameExecutable, ENROBEURS_ARGUMENT, ENROBEURS_TETE, jetonNu, lecturePorteur } from './enrobeursDeCommande.mjs'
import { entreeDuCorpsPowerShell, lierArgumentsPowerShell, soldeParentheses } from './fonctionsPowerShell.mjs'

const AFFECTATION_RE = /^[A-Za-z_][A-Za-z0-9_]*[+]?=/

// ── Blocs PowerShell : le contenu d'un `{ … }` s'exécute (#2173) ───────────────────────────────
/** Têtes dont les blocs `{ … }` EXÉCUTENT leur contenu (about_ForEach-Object, about_Foreach, about_For,
 *  about_Try_Catch_Finally, about_If, about_While, about_Switch, about_Trap, Where-Object). Sans parenthèse
 *  collée, `if`, `else` et `while` sont des `TOKENS_TETE_NUS` : leur `{` s'épluche déjà en tête, comme celui de
 *  `& { }`. */
const TETES_DE_BLOC = new Set([
  '%', 'foreach-object', 'foreach', 'for', 'try', 'catch', 'finally', 'if', 'else', 'while', 'do', 'switch', 'trap',
  'where-object', 'where', '?',
])
/** Mots qui, juste après le `}` d'un bloc, en ouvrent un autre dans le même segment (`} else {`,
 *  `} elseif (…) {`, `} catch [type] {`, `} finally {`). */
const SUITES_DE_BLOC = new Set(['else', 'elseif', 'catch', 'finally', 'while', 'until'])
const MOT_A_ENTETE_RE = /^(foreach|for|if|while|switch|elseif)(\(.*)$/i

/** Morceaux `{ text, substitutions }` d'un texte nu à partir de `depart` : chaque `{` et `}` détaché,
 *  `${nom}` et les `substitutions` du jeton (`tokenizeCommand`) gardés entiers. */
function eclateAccolades(texte, substitutions, depart = 0) {
  const morceaux = []
  let buf = ''
  let portees = []
  const coupe = () => {
    if (buf) morceaux.push({ text: buf, substitutions: portees })
    buf = ''
    portees = []
  }
  for (let i = depart; i < texte.length; i++) {
    const c = texte[i]
    const substitution = substitutions.find((s) => s.debut === i)
    if (substitution) {
      portees.push({ ...substitution, debut: buf.length, fin: buf.length + substitution.fin - substitution.debut })
      buf += texte.slice(i, substitution.fin)
      i = substitution.fin - 1
    } else if (c === '$' && texte[i + 1] === '{') {
      const fin = texte.indexOf('}', i)
      const j = fin === -1 ? texte.length : fin + 1
      buf += texte.slice(i, j)
      i = j - 1
    } else if (c === '{' || c === '}') {
      coupe()
      morceaux.push({ text: c, substitutions: [] })
    } else {
      buf += c
    }
  }
  coupe()
  return morceaux
}

/** Relecture des jetons d'un bloc : les accolades et la parenthèse d'en-tête collées à un jeton NU
 *  (`%{kill`, `$_.Id}`, `foreach($p`, `bash){Stop-Process`) en sont détachées, `${nom}` et les substitutions
 *  restent entiers. Un jeton quoté, ou qui porte une quote, reste tel quel. Rendue en `relus` par
 *  `pipelinesDeJetons`. */
function jetonsDeBloc(jetons) {
  return jetons.flatMap((j) => {
    if (!jetonNu(j) || !/[{}(]/.test(j.text) || /['"]/.test(j.raw ?? '')) return [j]
    const substitutions = j.substitutions ?? []
    const entete = MOT_A_ENTETE_RE.exec(j.text)
    const morceaux = entete
      ? [{ text: entete[1], substitutions: [] }, ...eclateAccolades(j.text, substitutions, entete[1].length)]
      : eclateAccolades(j.text, substitutions)
    return morceaux.length === 1 && morceaux[0].text === j.text ? [j] : morceaux.map((m) => ({ ...m, raw: m.text, op: null }))
  })
}

/** `true` si `jetons[k]` est en position de commande (XCU 2.4) : premier jeton, ou après un séparateur absorbé
 *  (`separateur`) ou un jeton de `TOKENS_TETE_NUS`. */
const enPositionDeCommande = (jetons, k) =>
  k === 0 || (jetonNu(jetons[k - 1]) && (jetons[k - 1].separateur !== undefined || TOKENS_TETE_NUS.has(jetons[k - 1].text)))

/** `1` pour l'accolade ouvrante NUE `jetons[k]`, `-1` pour une fermante, `0` sinon : seule lecture d'une accolade.
 *  Hors PowerShell, `{` et `}` ne sont des mots réservés qu'en position de commande (XCU 2.4) ; en PowerShell, ce
 *  sont des délimiteurs partout (about_Parsing, mode argument). */
const accolade = (jetons, k, powershell) => {
  const j = jetons[k]
  if (!jetonNu(j) || (!powershell && !enPositionDeCommande(jetons, k))) return 0
  return j.text === '{' ? 1 : j.text === '}' ? -1 : 0
}

/** Index du `}` qui ferme le `{` de `jetons[k]` (jetons relus, `jetonsDeBloc`) dans la grammaire du dialecte, PowerShell
 *  par défaut (un bloc de `TETES_DE_BLOC`), ou `jetons.length` si le bloc reste ouvert. Seule recherche de la fin d'un bloc. */
export function finDuBloc(jetons, k, powershell = true) {
  let profondeur = 0
  for (let i = k + 1; i < jetons.length; i++) {
    profondeur += accolade(jetons, i, powershell)
    if (profondeur < 0) return i
  }
  return jetons.length
}

/** Les blocs qu'exécute ce segment (jetons relus) : `corps` = les jetons de chacun, `dehors` = ceux du
 *  segment hors de ses blocs (accolades comprises) ; `suspens` = un bloc,
 *  ou l'en-tête d'une tête de bloc, reste ouvert à la fin du segment (le tokeniseur le coupe au `;`, au `|`).
 *  Une tête de `TETES_DE_BLOC` ouvre chaque `{` hors des parenthèses de son en-tête ; ailleurs, un `{`
 *  s'ouvre après un `}` suivi d'un mot de `SUITES_DE_BLOC`. Les clauses d'un `switch` sont ses blocs. */
function lectureDesBlocs(jetons, { toutes = false } = {}) {
  const tete = basenameExecutable(jetons[0]?.text)
  const ouvreTout = toutes || TETES_DE_BLOC.has(tete)
  const corps = []
  const dehors = toutes ? [] : jetons.slice(0, 1)
  let porte = ouvreTout
  let parens = 0
  let suspens = false
  for (let k = toutes ? 0 : 1; k < jetons.length; k++) {
    const j = jetons[k]
    dehors.push(j)
    if (!jetonNu(j)) continue
    if (jetons[k - 1]?.text === '}' && SUITES_DE_BLOC.has(j.text.toLowerCase())) { porte = true; continue }
    if (/[()]/.test(j.text)) parens += soldeParentheses(j.text)
    if (accolade(jetons, k, true) !== 1 || !porte || parens > 0) continue
    const fin = finDuBloc(jetons, k)
    suspens ||= fin === jetons.length
    corps.push(jetons.slice(k + 1, fin))
    porte = ouvreTout
    k = fin
  }
  const executes = tete === 'switch' ? corps.flatMap((c) => lectureDesBlocs(c, { toutes: true }).corps) : corps
  return { corps: executes, dehors, suspens: suspens || (ouvreTout && !toutes && parens > 0) }
}

/** L'affectation `NOM=valeur` (`NOM+=valeur`) d'un jeton : `{ nom, valeur, jeton, ajout }`, la valeur DÉCITÉE
 *  (le texte du jeton, ses quotes retirées), `jeton` celui qui porte ses substitutions, `ajout` pour `+=` (`man bash`,
 *  PARAMETERS). */
function valeurDAffectation(jeton) {
  const egal = jeton.text.indexOf('=')
  const ajout = jeton.text[egal - 1] === '+'
  return { nom: jeton.text.slice(0, ajout ? egal - 1 : egal), valeur: jeton.text.slice(egal + 1), jeton, ajout }
}

/** Enrobeurs de TÊTE d'un segment (ses jetons), épluchés jusqu'à stabilité (`nohup env FOO=1 git …`) :
 *  `debut` = index du premier jeton exécuté (`jetons.length` si le segment n'est fait que d'enrobeurs),
 *  `affectations` = les noms des `VAR=val` épluchés, ceux d'un `env` compris, et `valeurs` = leurs `valeurDAffectation`. Un jeton QUOTÉ
 *  n'est pas une affectation (`"PATH=x"`). */
function epluchageTete(jetons) {
  const segment = jetons.map((j) => j.text)
  const affectations = []
  const valeurs = []
  const estAffectation = (i) => jetonNu(jetons[i]) && AFFECTATION_RE.test(segment[i])
  /** Épluche l'affectation en `i` et rend l'index qui la suit. */
  const affecte = (i) => {
    const valeur = valeurDAffectation(jetons[i])
    affectations.push(valeur.nom)
    valeurs.push(valeur)
    return i + 1
  }
  let i = 0
  for (;;) {
    const t = segment[i]
    if (t === undefined) return { debut: segment.length, affectations, valeurs }
    if (estAffectation(i)) { i = affecte(i); continue }
    if (jetons[i].motifDeCase || (TOKENS_TETE_NUS.has(t) && !jetons[i].teteDeBloc) || (i === 0 && jetonNu(jetons[0]) && FERMANTS_COMPOSES.has(t))) { i += 1; continue }
    // Un enrobeur qui porte ICI un argument-chaîne rend la main : la récursion le déploiera.
    if (argumentChaine(segment.slice(i)) !== null) return { debut: i, affectations, valeurs }
    const lance = apresLanceurLocal(segment, i)
    if (lance !== null) { i = lance; continue }
    const enrobeur = ENROBEURS_TETE.get(basenameExecutable(t))
    if (!enrobeur || enrobeur.citeSous?.includes(segment[i + 1])) return { debut: i, affectations, valeurs }
    i += 1
    if (enrobeur.flags) {
      while (i < segment.length && (segment[i].startsWith('-') || (enrobeur.affectations && estAffectation(i)))) {
        if (enrobeur.affectations && estAffectation(i)) i = affecte(i)
        else i += enrobeur.flags.includes(segment[i]) ? 2 : 1
      }
    }
    i += enrobeur.positionnels ?? 0
  }
}

// Une commande réelle dépasse rarement deux niveaux ; au-delà de quatre, l'analyse s'arrête (borne
// dite, préférée à une récursion non bornée dans un hook) : les gardes consommatrices ne voient pas
// la suite (`REFUS_SATURE`).
const PROFONDEUR_MAX_ENROBEURS = 4

// ── `npm run <x>` : le corps du script est LU dans package.json ─────────────────────────────────
/** Les lanceurs de `package.json#scripts` : `run` = les jetons qui nomment le script qui les suit (`node --run` est un
 *  drapeau) ; `raccourcis` = les sous-commandes qui lancent le script de leur nom (`npm test` lance `scripts.test`) ;
 *  `nomNu` = tout nom de script lance ce script (`yarn relay:deploy`). */
const RACCOURCIS = ['test', 'start', 'stop', 'restart']
const LANCEURS_DE_SCRIPTS = new Map([
  ['npm', { run: ['run', 'run-script'], raccourcis: RACCOURCIS, nomNu: false }],
  ['pnpm', { run: ['run', 'run-script'], raccourcis: RACCOURCIS, nomNu: true }],
  ['yarn', { run: ['run'], raccourcis: RACCOURCIS, nomNu: true }],
  ['bun', { run: ['run'], raccourcis: [], nomNu: true }],
  ['node', { run: ['--run'], raccourcis: [], nomNu: false }],
])

// Dépôt où `npm run <x>` se résout quand l'appelant ne le dit pas : celui de la portée de la garde
// (`racineNpmCourante`, la racine npm du contexte du répartiteur, `racineNpmDe`) — sans lui, un
// `cd <autre dépôt> && npm run x` serait lu dans le dépôt du HOOK. À défaut, le dépôt du hook.

const DEPOT_DU_LECTEUR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const CACHE_SCRIPTS = new Map() // mémo-pur : répertoire résolu → sa table `scripts`

function lireManifesteNpm(chemin) {
  return JSON.parse(readFileSync(chemin, 'utf8'))
}

/** Table `scripts` du `package.json` de `dir` (`{}` s'il est absent ou illisible — un hook ne lève
 *  jamais). Lue une fois par répertoire : un hook décide en quelques millisecondes. */
export function scriptsNpm(dir = racineNpmCourante(DEPOT_DU_LECTEUR)) {
  const clef = resolve(dir)
  if (!CACHE_SCRIPTS.has(clef)) {
    let table = {}
    try {
      const pkg = lireManifesteNpm(join(clef, 'package.json'))
      table = Object.fromEntries(Object.entries(pkg?.scripts ?? {}).filter(([, v]) => typeof v === 'string'))
    } catch {}
    CACHE_SCRIPTS.set(clef, table)
  }
  return CACHE_SCRIPTS.get(clef)
}

function scriptsDuFlux(scripts = scriptsNpm()) {
  return scripts
}

/** Un mot nu que `tokenizeCommand` relit tel quel : ni blanc, ni quote, ni opérateur, ni substitution. */
const MOT_NU_RE = /^[\w./:=@%+,\\-]+$/

/** `texte` sous la forme que `tokenizeCommand` relit en UN jeton de ce texte exact : nu s'il le permet,
 *  sinon sous quote double, `"`, `\`, `` ` `` et `$` échappés (les seuls échappements qu'elle lit sous
 *  quote double ; sans `$` nu, aucune substitution ne s'ouvre). PUR. */
export function citeArgument(texte) {
  return MOT_NU_RE.test(texte) ? texte : `"${texte.replace(/["\\`$]/g, (c) => `\\${c}`)}"`
}

/** Commande RÉELLE d'un segment qui lance un script (`LANCEURS_DE_SCRIPTS` : script résolu dans `scripts`, arguments de
 *  la ligne recollés derrière lui comme npm le fait), ou `null` si le segment ne lance aucun script connu.
 *  `jetons` : ceux du segment (`tokenizeCommand`). Chaque argument recollé est CITÉ (`citeArgument`) :
 *  la re-tokenisation du corps rend le même argv, `"tour 10 publié"` reste UN argument ; un jeton
 *  NU d'opérateur (redirection, heredoc : `OPERATEUR_SHELL_RE`) reste nu, donc opérateur. La même tokenisation
 *  lit un segment POSIX comme PowerShell : la citation vaut pour les deux. */
export function commandeDeScript(jetons, scripts) {
  const segment = jetons.map((j) => j.text)
  const start = segment[0] === '&' ? 1 : 0
  const lanceur = LANCEURS_DE_SCRIPTS.get(basenameExecutable(segment[start] ?? ''))
  if (lanceur === undefined) return null
  // Les flags PROPRES au lanceur (`--silent`, `-s`…) précèdent aussi bien la sous-commande que le nom du
  // script : ils se sautent aux deux crans. `--` n'en est pas un — il OUVRE les arguments du script.
  const apresFlags = (i) => {
    while (segment[i] !== undefined && segment[i].startsWith('-') && segment[i] !== '--' && !lanceur.run.includes(segment[i])) i += 1
    return i
  }
  const iSub = apresFlags(start + 1)
  const sub = segment[iSub]
  const parRun = lanceur.run.includes(sub)
  const iNom = parRun ? apresFlags(iSub + 1) : iSub
  const nom = parRun ? segment[iNom] : (lanceur.raccourcis.includes(sub) || (lanceur.nomNu && Object.hasOwn(scripts ?? {}, sub ?? '')) ? sub : undefined)
  const corps = nom === undefined ? undefined : scripts?.[nom]
  if (typeof corps !== 'string') return null
  // npm colle les arguments de la ligne derrière le script, `--` retiré (il n'est qu'un séparateur).
  const suite = jetons.slice(iNom + 1).filter((j) => j.text !== '--')
    .map((j) => (j.quote === undefined && OPERATEUR_SHELL_RE.test(j.text) ? j.text : citeArgument(j.text)))
  return suite.length > 0 ? `${corps} ${suite.join(' ')}` : corps
}

/** Liste ordonnée des PIPELINES réellement exécutés : un pipeline = les segments qu'un `|` relie,
 *  donc ceux dont les sorties/entrées se CHAÎNENT (les enchaînements `&&`/`;`/`||` en ouvrent un
 *  nouveau). Les enrobeurs de tête sont épluchés, et l'ARGUMENT-CHAÎNE d'un interpréteur est
 *  re-tokenisé : les pipelines qu'il porte sont rendus À PART (ceux d'un `sh -c "a | b"` ne se
 *  mêlent pas au pipeline hôte), avant le pipeline enrobant ; le corps d'un bloc PowerShell
 *  (`lectureDesBlocs`) l'est de même, avant le pipeline qui l'ouvre. Un segment que l'épluchage vide
 *  (`VAR=val`, `}`) n'y figure pas. `segmentsProfonds` en est l'APLATI : une garde qui n'a pas besoin
 *  du tube ignore ce groupement. */
export function pipelinesProfonds(command, profondeur = 0, options) {
  return pipelinesDeJetons(command, profondeur, options)
    .map((p) => p.filter((s) => s.jetons.length > 0).map((s) => s.jetons.map((j) => j.text)))
    .filter((p) => p.length > 0)
}

/** Les pipelines de `pipelinesProfonds`, segment par segment en `{ jetons, relus, deploye, ouvreDesBlocs,
 *  valeurs, valeursDeTete, deplies, bloc, deploiePar, enFond, tube, shell, enTete }` : les JETONS exécutés (`tokenizeCommand`, provenance quotée comprise),
 *  `enTete` = les jetons que l'épluchage a retirés devant eux (enrobeurs, leurs flags, affectations), `valeursDeTete` les
 *  `valeurDAffectation` de ses affectations, celles d'un `env` comprises, leur
 *  relecture de bloc (`jetonsDeBloc`), `ouvreDesBlocs` quand une tête de bloc n'exécute que ses corps, les `valeurs` (`valeurDAffectation`) que le segment pose pour la suite (ses
 *  affectations de tête quand l'épluchage le VIDE, ses arguments `NOM=val` sous une tête d'`AFFECTEURS`),
 *  `deploye` quand la commande qu'il porte (argument-chaîne, script npm, corps de bloc) est rendue à part,
 *  `deplies` = pour chaque jeton à substitution, les pipelines qu'elle exécute (rendus à part eux aussi),
 *  `bloc` = le segment dont un bloc le contient, `deploiePar` = le segment dont l'argument-chaîne, le script npm ou l'appel de
 *  fonction l'a rendu (une substitution n'en pose aucun), `enFond` quand il se lance en FOND (`&` nu après sa
 *  tête, lu avant qu'un appel de fonction ne réduise ses jetons à ses redirections), `tube` = son pipeline, `shell` = le shell qui l'exécute : un
 *  `{ parent }` par commande relue dans un processus neuf (argument-chaîne hors `eval`/`Invoke-Expression`, qui gardent
 *  celui de l'hôte, script npm, substitution), par sous-shell
 *  `( … )` et par membre d'un tube, `parent` étant celui de son hôte, partagé par les corps de bloc de cette commande ;
 *  ses `fonctions` = les corps liés par nom (`definitionDeFonction`), copiés dans un sous-shell, un membre de tube et une
 *  substitution, vides dans un processus neuf (option `fonctions` : celles qu'il hérite) ; `boucle` = la boucle POSIX
 *  (`OUVRANTS_DE_BOUCLE`) qui le contient, `{ parent, fin }`, `fin` étant le segment qui suit son `done` (ses redirections), ou `null`.
 *  Un segment que l'épluchage VIDE y
 *  figure, `jetons` vide. Un bloc ouvert absorbe les segments qui le suivent, séparateurs compris, jusqu'à
 *  sa fermeture : un bloc est UNE commande. Dans un bloc, ou une sous-expression `@(…)`, un énoncé dont le
 *  premier jeton est quoté est une chaîne, pas une commande : il n'est pas rendu. Qui lit
 *  un jeton comme un chemin a besoin de sa quote : elle dit si le shell le change. Au-delà de
 *  `PROFONDEUR_MAX_ENROBEURS` porteurs,
 *  l'analyse s'arrête et `budget.sature` (`nouveauBudget`, partagé par toute la récursion) le dit ; tous
 *  les segments en deçà sont rendus. `suite` = jetons ajoutés au DERNIER segment de `command` : les
 *  arguments qui suivent la chaîne d'`env -S` (`lecturePorteur`), avec leur provenance d'origine.
 *  `affectations` reçoit les noms de variables d'environnement que chaque segment lu pose
 *  (`affectationsDuSegment`). Lecture PARTAGÉE avec `commande-piege-guard`. */
export function pipelinesDeJetons(command, profondeur = 0, options = {}) {
  if (!command) return []
  const { flux, options: preparees } = preparerPipelines(command, options)
  if (satureLeFlux(profondeur, preparees.budget)) return []
  return pipelinesDuFlux(flux, profondeur, scriptsDuFlux(preparees.scripts), preparees)
}

function preparerPipelines(command, options) {
  const shell = options.shell ?? { parent: options.hote ?? null, fonctions: new Map(options.fonctions) }
  const jetons = tokenizeCommand(command, options)
  const flux = options.powershell ? jetons : lierPositionnels(jetons, options.positionnels ?? null)
  return { flux, options: { ...options, budget: options.budget ?? nouveauBudget(), shell } }
}

function pipelinesDeJetonsAvecScripts(command, profondeur, scripts, options) {
  if (!command) return []
  const { flux, options: preparees } = preparerPipelines(command, options)
  return pipelinesDuFluxBorne(flux, profondeur, scripts, preparees)
}

/** `pipelinesDuFlux` au-delà de `PROFONDEUR_MAX_ENROBEURS` : rien, et `budget.sature`. */
function satureLeFlux(profondeur, budget) {
  if (profondeur > PROFONDEUR_MAX_ENROBEURS) {
    budget.sature = true
    return true
  }
  return false
}

function pipelinesDuFluxBorne(flux, profondeur, scripts, options) {
  if (satureLeFlux(profondeur, options.budget)) return []
  return pipelinesDuFlux(flux, profondeur, scripts, options)
}

/** Un shell FOURCHÉ de `shell` (sous-shell, membre de tube, substitution) : il hérite d'une COPIE de ses fonctions. */
const fourche = (shell) => ({ parent: shell, fonctions: new Map(shell.fonctions) })

/** Nom de fonction tel que le shell le cherche : PowerShell l'ignore la casse (about_Functions). */
const cleDeFonction = (nom, powershell) => (powershell ? nom.toLowerCase() : nom)
const NOM_DE_FONCTION_RE = /^[A-Za-z_][\w.:-]*$/
const PORTEE_POWERSHELL_RE = /^(?:global|script|local|private):/i
/** Mots réservés qui ouvrent et ferment une commande composée POSIX (XCU 2.9.4). */
const OUVRANTS_COMPOSES = new Set(['if', 'for', 'while', 'until', 'case', 'select'])
const FERMANTS_COMPOSES = new Set(['fi', 'done', 'esac'])
/** Mots réservés qui ouvrent une boucle POSIX, fermée par `done` (XCU 2.9.4 ; `select`, `man bash`). */
const OUVRANTS_DE_BOUCLE = new Set(['while', 'until', 'for', 'select'])

/** La définition de fonction que portent ces jetons relus (`jetonsDeBloc`) : `{ nom, debut, parametres }`, `debut` = l'index
 *  du premier jeton de son corps, `parametres` le texte de ses paramètres d'en-tête, ou `null`. Formes : `nom()`, `nom ()`, `function nom`, `function nom()` (XCU 2.9.5,
 *  `man bash` Shell Function Definitions) ; en PowerShell, `function`/`filter` seuls, nom à portée et paramètres
 *  compris (about_Functions). Le corps s'ouvre par `{`, une `(` de sous-shell ou, hors PowerShell, un composé POSIX. PUR. */
function definitionDeFonction(jetons, powershell) {
  const nu = (k) => jetons[k] !== undefined && jetonNu(jetons[k])
  if (!nu(0)) return null
  const motCle = jetons[0].text === 'function' || (powershell && /^(?:function|filter)$/i.test(jetons[0].text))
  let k = motCle ? 1 : 0
  if (!nu(k)) return null
  const brut = jetons[k].text
  const nomBrut = brut.replace(/\(.*$/s, '')
  const nom = powershell ? nomBrut.replace(PORTEE_POWERSHELL_RE, '') : nomBrut
  if (!NOM_DE_FONCTION_RE.test(nom)) return null
  let parametres = brut.slice(nomBrut.length)
  let parens = soldeParentheses(parametres)
  k += 1
  if (parametres === '' && nu(k) && !jetons[k].sousShell && jetons[k].text.startsWith('(')) {
    parametres = jetons[k].text
    parens = soldeParentheses(parametres)
    k += 1
  }
  while (parens > 0 && k < jetons.length) {
    parametres += ' ' + jetons[k].text
    parens += soldeParentheses(jetons[k++].text)
  }
  if (!motCle && (powershell || parametres !== '()')) return null
  const ouvre = nu(k) && (jetons[k].text === '{' || jetons[k].sousShell || (!powershell && OUVRANTS_COMPOSES.has(jetons[k].text)))
  return ouvre ? { nom, debut: k, parametres } : null
}

/** Solde d'ouverture du corps de fonction que ces jetons relus prolongent : `{`/`}`, `(` de sous-shell, et hors
 *  PowerShell les mots de `OUVRANTS_COMPOSES`/`FERMANTS_COMPOSES` en position de commande. Le `)` qui ferme un
 *  sous-shell est un opérateur, compté par l'appelant. PUR. */
function soldeDuCorps(jetons, powershell) {
  let solde = 0
  for (let k = 0; k < jetons.length; k++) {
    const j = jetons[k]
    if (!jetonNu(j)) continue
    solde += accolade(jetons, k, powershell) + (j.sousShell ? 1 : 0)
    if (!powershell && enPositionDeCommande(jetons, k)) solde += OUVRANTS_COMPOSES.has(j.text) ? 1 : FERMANTS_COMPOSES.has(j.text) ? -1 : 0
  }
  return solde
}

/** Une référence de paramètre positionnel (XCU 2.5.1, 2.5.2, 2.6.2) : `$n`, `$@`, `$*`, `$#`, et leurs formes accolées
 *  `${n}`, `${#n}`, `${#}`, `${n<op>mot}` (`-`, `:-`, `+`, `:+`, `=`, `:=`, `?`, `:?`, `#`, `##`, `%`, `%%`). */
const POSITIONNEL_RE = /\$(?:([1-9#@*])|\{(#?)([1-9]\d*|[#@*])(?:(:?[-+=?]|##?|%%?)([^}]*))?\})/g
/** Un argument d'appel CONSTANT : ni substitution, ni `$` à développer hors quote simple. */
const constant = (j) => !j.substitutions?.length && (j.quote === 'simple' || !j.text.includes('$'))
/** L'argument d'appel qui remplace un positionnel : le jeton de l'appel, déjà développé à son site (ses substitutions
 *  s'y sont dépliées). */
const argumentLie = (j) => ({ ...j, substitutions: [] })
/** Ce qui change un développement non quoté (XCU 2.6.5 IFS par défaut, 2.6.6). */
const DECOUPE_OU_MOTIF_RE = /[ \t\n*?[]/
const MOTIF_RE = /[*?[\\]/
/** Les têtes après lesquelles la liaison des positionnels n'est plus certaine (XCU 2.14 `eval`, `.`, `exec`). */
const TETES_OPAQUES = new Set(['eval', '.', 'source', 'exec', 'builtin', 'command'])

/** La valeur d'une référence `m` (`POSITIONNEL_RE`) sous la liaison `args`, ou `null` : non liée de façon certaine. PUR. */
function valeurPositionnelle(m, args) {
  const [, court, longueur, long, op, mot] = m
  const nom = court ?? long
  if (nom === '#') return op !== undefined ? null : longueur ? String(String(args.length).length) : String(args.length)
  if (nom === '@' || nom === '*') {
    if (longueur && op === undefined) return String(args.length)
    if (op !== undefined || !args.every(constant)) return null
    return args.map((a) => a.text).join(' ')
  }
  const arg = args[Number(nom) - 1]
  if (arg !== undefined && !constant(arg)) return null
  const valeur = arg?.text ?? ''
  if (longueur) return op === undefined ? String(valeur.length) : null
  if (op === undefined) return valeur
  if (mot.includes('$') || mot.includes('`')) return null
  const pose = op.startsWith(':') ? valeur !== '' : arg !== undefined
  switch (op.replace(':', '')) {
    case '-': return pose ? valeur : mot
    case '+': return pose ? mot : ''
    case '=': case '?': return pose ? valeur : null
    default: {
      if (MOTIF_RE.test(mot)) return null
      if (op.startsWith('#')) return valeur.startsWith(mot) ? valeur.slice(mot.length) : valeur
      return valeur.endsWith(mot) ? valeur.slice(0, valeur.length - mot.length) : valeur
    }
  }
}

/** Le mot `j` sous la liaison `args` : les mots qu'il devient, ou `[j]` tel quel (un `$` non résolu) dès qu'une de ses
 *  références n'est pas liée de façon CERTAINE. `$n` seul dans son mot devient le n-ième mot, ou rien nu (zéro champ),
 *  un mot vide sous quote double ; `"$@"` autant de mots que d'arguments ; `"$*"` un seul, joints par une espace. Hors
 *  quote, un développement découpé en champs ou porteur de motif (XCU 2.6.5, 2.6.6) n'est pas lié. Les substitutions
 *  du mot reçoivent la liaison (`positionnels`) : elles s'exécutent dans ce shell. PUR. */
function lierMot(j, args) {
  if (j.op || j.quote === 'simple' || !j.text.includes('$')) return [j]
  if (j.substitutions?.length) return [{ ...j, substitutions: j.substitutions.map((s) => ({ ...s, positionnels: args })) }]
  const references = [...j.text.matchAll(POSITIONNEL_RE)]
  if (references.length === 0) return [j]
  const nu = j.quote !== 'double'
  const [seule] = references
  if (references.length === 1 && seule[0] === j.text && seule[4] === undefined && !seule[2]) {
    const nom = seule[1] ?? seule[3]
    if (nom === '@' || (nom === '*' && nu)) {
      if (!args.every(constant) || (nu && args.some((a) => a.text === '' || DECOUPE_OU_MOTIF_RE.test(a.text)))) return [j]
      return args.map(argumentLie)
    }
    const arg = /^\d+$/.test(nom) ? args[Number(nom) - 1] : undefined
    if (arg !== undefined && constant(arg) && !(nu && (arg.text === '' || DECOUPE_OU_MOTIF_RE.test(arg.text)))) return [argumentLie(arg)]
  }
  if (references.some((m) => (m[1] ?? m[3]) === '@' && !m[2] && m[4] === undefined) && args.length > 1) return [j]
  const valeurs = references.map((m) => valeurPositionnelle(m, args))
  if (valeurs.some((v) => v === null || (nu && DECOUPE_OU_MOTIF_RE.test(v)))) return [j]
  let k = 0
  const texte = j.text.replace(POSITIONNEL_RE, () => valeurs[k++])
  if (nu && texte === '') return []
  return [{ ...j, text: texte, raw: citeArgument(texte), quote: nu ? undefined : 'double' }]
}

/** La liaison après `shift [n]` (XCU 2.14 shift) ou `set [options] [--] [mot…]` (XCU 2.14 set), `mots` = ses arguments
 *  liés : la nouvelle liaison, ou `null` quand elle n'est pas certaine. PUR. */
function liaisonApres(commande, mots, args) {
  if (commande === 'shift') {
    const n = mots.length === 0 ? 1 : mots.length === 1 && /^\d+$/.test(mots[0].text) && constant(mots[0]) ? Number(mots[0].text) : null
    return n === null || n > args.length ? null : args.slice(n)
  }
  for (let k = 0; k < mots.length; k++) {
    const t = mots[k].text
    if (!constant(mots[k])) return null
    if (t === '--' || t === '-') return mots.slice(k + 1).every(constant) ? mots.slice(k + 1) : null
    if (/^[-+][A-Za-z]*o$/.test(t)) k += 1
    else if (!/^[-+][A-Za-z]+$/.test(t)) return mots.slice(k).every(constant) ? mots.slice(k) : null
  }
  return args
}

/** Le flux `flux`, ses paramètres positionnels liés à `args` (les mots de l'appel d'une fonction, XCU 2.9.5 ; `null` :
 *  inconnus), mot par mot (`lierMot`) dans l'ordre d'exécution : un `shift` ou un `set` exécuté à coup sûr (niveau 0 du
 *  flux, ni membre d'une liste `&&`/`||`, ni d'un tube, ni en fond) change la liaison des mots qui le suivent ; ailleurs
 *  (branche, boucle, sous-shell, groupe, tête de `TETES_OPAQUES`) la liaison devient inconnue dès l'ouverture du composé
 *  qui le porte. Le corps d'une fonction définie dans le flux garde ses positionnels, liés à son propre appel ; un `case`
 *  rend la liaison inconnue jusqu'au bout du flux. PUR. */
function lierPositionnels(flux, args) {
  if (args === null && !flux.some((j) => !j.op && jetonNu(j) && j.text === 'set')) return flux
  const morceaux = flux.flatMap((j, i) => (j.op ? [{ j, i }] : jetonsDeBloc([j]).map((p) => ({ j: p, i }))))
  const nu = (k) => !morceaux[k].j.op && jetonNu(morceaux[k].j)
  const enCommande = (k) => k === 0 || Boolean(morceaux[k - 1].j.op) || (jetonNu(morceaux[k - 1].j) && TOKENS_TETE_NUS.has(morceaux[k - 1].j.text))
  const variation = (k, ouvreDefinition) => {
    const { j } = morceaux[k]
    if (j.op) return j.op === ')' ? -1 : 0
    if (!jetonNu(j)) return 0
    if (j.sousShell || ((enCommande(k) || ouvreDefinition) && (j.text === '{' || OUVRANTS_COMPOSES.has(j.text)))) return 1
    return enCommande(k) && (j.text === '}' || FERMANTS_COMPOSES.has(j.text)) ? -1 : 0
  }
  const changeLaLiaison = (k) => nu(k) && (morceaux[k].j.text === 'shift' || morceaux[k].j.text === 'set' || TETES_OPAQUES.has(morceaux[k].j.text))
  const liaisons = new Array(flux.length)
  let liaison = args
  let profondeur = 0
  let fige = false
  let saut = null
  let commande = null
  let opPrecedent = null
  const appliquer = (opSuivant) => {
    if (commande !== null) {
      const certaine = commande.profondeur === 0 && !['&&', '||', '|'].includes(commande.opPrecedent) && !['|', '&'].includes(opSuivant)
      if (certaine && (commande.nom === 'set' || (commande.nom === 'shift' && liaison !== null))) {
        const mots = flux.slice(commande.i + 1, commande.fin).flatMap((j) => (liaison === null ? [j] : lierMot(j, liaison)))
        liaison = liaisonApres(commande.nom, lireRedirections([morceaux[commande.k].j, ...mots], 1).arguments, liaison)
      } else liaison = null
    }
    commande = null
  }
  for (let k = 0; k < morceaux.length; k++) {
    const { j, i } = morceaux[k]
    if (liaisons[i] === undefined) liaisons[i] = saut === null && !fige ? liaison : null
    if (j.op) {
      if (commande !== null) commande.fin = i
      appliquer(j.op)
      opPrecedent = j.op
    } else if (nu(k) && j.text === 'case') {
      fige = true
      liaison = null
    } else if (saut === null && enCommande(k) && nu(k) && (j.text === 'function' || j.text.endsWith('()') || morceaux[k + 1]?.j.text === '()')) {
      saut = { profondeur, ouvert: false }
    } else if (saut === null && commande === null && enCommande(k) && changeLaLiaison(k)) {
      commande = { nom: j.text, k, i, fin: flux.length, profondeur, opPrecedent }
    }
    const delta = variation(k, saut !== null && !saut.ouvert)
    if (saut !== null && delta > 0) saut.ouvert = true
    if (profondeur === 0 && delta > 0 && saut === null) {
      let p = 0
      for (let r = k; r < morceaux.length && (r === k || p > 0); r++) {
        p += variation(r, false)
        if (changeLaLiaison(r)) liaison = null
      }
    }
    profondeur += delta
    if (profondeur < 0) { fige = true; liaison = null }
    if (saut !== null && saut.ouvert && profondeur <= saut.profondeur) saut = null
  }
  appliquer(null)
  return flux.flatMap((j, i) => (liaisons[i] ? lierMot(j, liaisons[i]) : [j]))
}

/** `true` si l'appel que ces jetons épluchés précèdent atteint une fonction : affectations, mots réservés et `time`
 *  seulement. Un enrobeur de tête (`command`, `builtin`, `env`, `xargs`…) lance la commande, jamais la fonction. */
const appelleUneFonction = (enTete) =>
  enTete.every((j) => jetonNu(j) && (AFFECTATION_RE.test(j.text) || TOKENS_TETE_NUS.has(j.text) || j.text === 'time'))

/** Les jetons de redirection d'un segment (opérateurs et cibles, `lireRedirections`) : ce qu'il garde quand sa tête
 *  est une fonction, dont le corps exécute le reste. */
function redirectionsDuSegment(jetons) {
  const argumentsLus = new Set(lireRedirections(jetons, 0).arguments)
  return jetons.filter((j) => !argumentsLus.has(j))
}

export function texteDuSegment(segment) {
  const jetons = segment.jetons.length ? segment.jetons
    : segment.enTete.filter((j) => segment.valeurs.some((v) => v.jeton === j))
  return jetons.map((j) => j.raw ?? j.text).join(' ')
}

const DUREE_RE = /^(\d+(?:\.\d+)?)([smhd]?)$/
const SECONDES_PAR_UNITE = { '': 1, s: 1, m: 60, h: 3600, d: 86400 }

/** Une durée coreutils (`sleep`, `timeout`) en secondes : un nombre, suffixe `s`, `m`, `h` ou `d` ; `null` si
 *  illisible. Réf : #2603. PURE. */
export function secondesDeDuree(texte) {
  const vu = DUREE_RE.exec(texte)
  return vu ? Number(vu[1]) * SECONDES_PAR_UNITE[vu[2]] : null
}

/** La durée, en secondes, du `timeout` qu'épluche `enTete` : `undefined` sans `timeout`, `null` pour une durée
 *  nulle ou illisible (`timeout 0` ne borne rien). Ses drapeaux à valeur (`ENROBEURS_TETE`) sont sautés. PURE. */
function dureeDeTimeout(enTete) {
  const i = enTete.findIndex((j) => jetonNu(j) && basenameExecutable(j.text) === 'timeout')
  if (i === -1) return undefined
  const { flags } = ENROBEURS_TETE.get('timeout')
  let k = i + 1
  while (enTete[k]?.text.startsWith('-')) k += flags.includes(enTete[k].text) ? 2 : 1
  const secondes = secondesDeDuree(enTete[k]?.text ?? '')
  return secondes > 0 ? secondes : null
}

/** `true` si le segment se lance en FOND (`&` nu après sa tête) : il survit au processus qui l'a lancé. */
const lanceEnFond = (jetons) => jetons.some((j, k) => k > 0 && jetonNu(j) && j.text === '&')

/**
 * La BORNE DE VIE d'un segment de `pipelinesDeJetons`, en secondes : la durée du premier `timeout` épluché en tête
 * de lui ou des segments qui le contiennent (`deploiePar`, puis `bloc`), `null` sans borne. Un segment lancé en fond
 * (`enFond`) n'hérite pas de la borne de son porteur, sauf si ce porteur est lui-même lancé en fond : npm recolle
 * le `&` de sa ligne derrière son script (`commandeDeScript`). Réf : #2603, constat 22 (E4). PURE.
 * @returns {number|null}
 */
export function borneDeVie(segment) {
  for (let s = segment; s; ) {
    const duree = dureeDeTimeout(s.enTete)
    if (duree !== undefined) return duree
    const porteur = s.deploiePar ?? s.bloc
    if (porteur && s.enFond && !porteur.enFond) return null
    s = porteur
  }
  return null
}

/** Le séparateur qu'un bloc absorbe (`;`, `|`, `&&`, `||`, `)`), jeton de son segment. */
const separateur = (op) => ({ text: op, raw: op, op: null, separateur: op })
/** Le corps d'un bloc rendu au flux : ses séparateurs redeviennent des opérateurs. */
const versFlux = (j) => (j.separateur ? { text: j.separateur, op: j.separateur } : j)
/** Les `{ nom, valeur, jeton }` qu'un segment épluché déclare sous une tête d'`AFFECTEURS`
 *  (`export p=…`, `local p=…`). */
function declarationsDuSegment(jetons) {
  const affecte = AFFECTEURS.get(basenameExecutable(jetons[0]?.text))
  const args = jetons.slice(1)
  if (!affecte || !affecte(args.map((j) => j.text))) return []
  return args.filter((j) => jetonNu(j) && AFFECTATION_RE.test(j.text)).map(valeurDAffectation)
}

/** `pipelinesDeJetons` sur un FLUX de jetons : la commande tokenisée, ou le corps d'un bloc, lu sans être
 *  re-tokenisé ni relu (`relu` : ses jetons sortent déjà de `jetonsDeBloc`). `expression` : le flux d'une
 *  sous-expression `@(…)`, où un énoncé quoté est une chaîne, comme dans un bloc. */
function pipelinesDuFlux(flux, profondeur, scripts, { budget, suite = [], affectations = [], bloc, deploiePar, shell, relu = false, expression = false, powershell = false, boucle = null }) {
  const pipelines = []
  const boucles = [boucle]
  const lus = segmentsAvecOperateur(flux)
  const avecSuite = (k) => (lus[k].op === null ? [...lus[k].jetons, ...suite] : lus[k].jetons)
  let courant = []
  const shells = [shell]
  let precedent = null
  /** Ferme le segment que suit `op` : sortie de sous-shell, fin de pipeline. */
  const cloture = (op) => {
    if (op === ')' && shells.length > 1) shells.pop()
    precedent = op
    if (op !== '|' && op !== ')' && courant.length > 0) {
      pipelines.push(courant)
      courant = []
    }
  }
  for (let s = 0; s < lus.length; s++) {
    const jetons = avecSuite(s)
    let { op } = lus[s]
    const { debut, affectations: deTete, valeurs } = epluchageTete(jetons)
    for (let k = 0; k < debut; k++) if (jetonNu(jetons[k]) && jetons[k].text === '(') shells.push(fourche(shells.at(-1)))
    const segment = jetons.slice(debut)
    const relus = relu ? [...segment] : jetonsDeBloc(segment)
    // Une définition de fonction absorbe son corps jusqu'à sa fermeture, le lie au shell, et n'exécute rien.
    const definition = definitionDeFonction(relus, powershell)
    if (definition !== null) {
      const corps = relus.slice(definition.debut)
      let solde = soldeDuCorps(corps, powershell)
      while (op !== null && solde > 0) {
        corps.push(separateur(op))
        if (op === ')') solde -= 1
        s += 1
        const ajout = relu ? avecSuite(s) : jetonsDeBloc(avecSuite(s))
        corps.push(...ajout)
        solde += soldeDuCorps(ajout, powershell)
        op = lus[s].op
      }
      // Un corps `{ … }` est son contenu, comme celui d'un bloc, et les redirections qui suivent son `}` s'appliquent à
      // chaque appel (XCU 2.9.5) ; `( … )` et un composé POSIX s'exécutent entiers, redirections comprises.
      const fin = corps[0].text === '{' ? finDuBloc(corps, 0, powershell) : corps.length
      const execute = corps[0].text === '{' ? corps.slice(1, fin) : corps
      const entree = powershell ? entreeDuCorpsPowerShell(execute, definition.parametres) : { flux: execute, parametres: null }
      const cle = cleDeFonction(definition.nom, powershell)
      const fonction = { flux: entree.flux.map(versFlux), redirections: corps.slice(fin + 1), parametres: entree.parametres, exportee: shells.at(-1).fonctions.get(cle)?.exportee === true }
      if (op !== '|' && precedent !== '|') shells.at(-1).fonctions.set(cle, fonction)
      cloture(op)
      continue
    }
    let lecture = lectureDesBlocs(relus)
    while (op !== null && lecture.suspens) {
      let solde = relus.reduce((d, _, k) => d + accolade(relus, k, true), 0)
      do {
        const ajout = relu ? avecSuite(s + 1) : jetonsDeBloc(avecSuite(s + 1))
        segment.push(separateur(op), ...avecSuite(s + 1))
        relus.push(separateur(op), ...ajout)
        solde = ajout.reduce((d, _, k) => d + accolade(ajout, k, true), solde)
        s += 1
        op = lus[s].op
      } while (op !== null && solde > 0)
      lecture = lectureDesBlocs(relus)
    }
    const ouvreDesBlocs = lecture.corps.length > 0 && TETES_DE_BLOC.has(basenameExecutable(relus[0]?.text))
    const ici = op === '|' || precedent === '|' ? fourche(shells.at(-1)) : shells.at(-1)
    // Les substitutions s'exécutent avant le segment, la chaîne citée comprise ; celles d'un corps de bloc se
    // déplient dans ce corps.
    const deplies = new Map()
    const deplie = (j) => {
      if (!j.substitutions?.length) return
      const rendus = j.substitutions.flatMap(({ interne, expression: sousExpression, positionnels }) =>
        pipelinesDeJetonsAvecScripts(interne, profondeur + 1, scripts, { budget, affectations, bloc, hote: ici, fonctions: ici.fonctions, expression: sousExpression, powershell, positionnels }))
      for (const p of rendus) pipelines.push(p)
      deplies.set(j, rendus)
    }
    for (let k = 0; k < debut; k++) deplie(jetons[k])
    for (const j of lecture.dehors) deplie(j)
    const chaine = (relu || expression) && courant.length === 0 && jetons.length > 0 && (!jetonNu(jetons[0]) || /^['"]/.test(jetons[0].raw ?? ''))
    if (!chaine) {
      // Une tête de bloc n'affecte rien et ne porte aucune chaîne : elle n'exécute que ses corps.
      const textes = ouvreDesBlocs ? [] : segment.map((j) => j.text)
      affectations.push(...deTete, ...affectationsDuSegment(textes))
      const posees = segment.length === 0 ? valeurs : declarationsDuSegment(segment)
      const enTete = jetons.slice(0, debut)
      const lu = { jetons: segment, relus, deploye: false, ouvreDesBlocs, valeurs: posees, valeursDeTete: valeurs, deplies, bloc, deploiePar, enFond: lanceEnFond(segment), tube: courant, shell: ici, enTete, boucle: null }
      if (!powershell && boucles.length > 1 && jetonNu(enTete[0] ?? {}) && enTete[0]?.text === 'done') boucles.pop().fin = lu
      const ouvre = (j) => j !== undefined && jetonNu(j) && OUVRANTS_DE_BOUCLE.has(j.text)
      if (!powershell && [...enTete, segment[0]].some(ouvre)) boucles.push({ parent: boucles.at(-1), fin: null })
      lu.boucle = boucles.at(-1)
      const fonction = segment.length === 0 || ouvreDesBlocs || !appelleUneFonction(lu.enTete) ? undefined : ici.fonctions.get(cleDeFonction(segment[0].text, powershell))
      if (fonction !== undefined) {
        // Appel : le corps s'exécute dans le shell de l'appel, comme la chaîne d'`eval`, ses positionnels liés aux arguments
        // de l'appel ; le segment ne garde que ses redirections et celles de la définition, sa tête et ses arguments
        // n'étant pas une commande.
        const argumentsDeLAppel = lireRedirections(segment, 1).arguments
        const corps = powershell ? lierArgumentsPowerShell(fonction, argumentsDeLAppel) : lierPositionnels(fonction.flux, argumentsDeLAppel)
        for (const p of pipelinesDuFluxBorne(corps, profondeur + 1, scripts, { budget, affectations, bloc, deploiePar: lu, shell: ici, relu: powershell, powershell, boucle: lu.boucle })) pipelines.push(p)
        lu.jetons = [...redirectionsDuSegment(segment), ...fonction.redirections]
        lu.relus = lu.jetons
        lu.deploye = true
      } else if (segment.length > 0) {
        const attribut = powershell ? null : exportDeFonctions(textes)
        for (const nom of attribut?.noms ?? []) {
          const marquee = ici.fonctions.get(nom)
          if (marquee) ici.fonctions.set(nom, { ...marquee, exportee: attribut.exportee })
        }
        const porteur = ouvreDesBlocs ? null : lecturePorteur(textes, segment)
        const inner = ouvreDesBlocs ? null : (porteur?.commande ?? commandeDeScript(segment, scripts))
        if (inner !== null) {
          const debutSuite = porteur?.suite ?? null
          const suiteInterne = debutSuite === null ? [] : segment.slice(debutSuite)
          const heritees = SHELLS_IMPORTEURS.has(basenameExecutable(textes[0])) ? [...ici.fonctions].filter(([, f]) => f.exportee) : []
          const rattache = porteur?.memeShell ? { shell: ici } : { hote: ici, fonctions: heritees }
          const dialecte = porteur === null ? false : porteur.memeShell ? powershell : Boolean(ENROBEURS_ARGUMENT.get(basenameExecutable(textes[0]))?.hote)
          for (const p of pipelinesDeJetonsAvecScripts(inner, profondeur + 1, scripts, { budget, suite: suiteInterne, affectations, bloc, deploiePar: lu, ...rattache, powershell: dialecte })) pipelines.push(p)
        }
        const { corps } = lecture
        for (const c of corps) {
          for (const p of pipelinesDuFlux(c.map(versFlux), profondeur, scripts, { budget, affectations, bloc: lu, shell: ici, relu: true, powershell, boucle: lu.boucle })) pipelines.push(p)
        }
        lu.deploye = inner !== null || corps.length > 0
      }
      // Un segment vide dont la tête n'a que des mots réservés n'est aucune commande : ce qui suit la `)` d'un sous-shell,
      // le `}` d'un bloc, un fermant `fi`, `done`, `esac` (XCU 2.4, 2.9.4). Un enrobeur seul (`env`, `xargs`) en reste une, et tient sa place dans le tube.
      if (segment.length > 0 || !lu.enTete.every((j) => j.motifDeCase || (jetonNu(j) && (AVANT_SOUS_SHELL.has(j.text) || FERMANTS_COMPOSES.has(j.text))))) courant.push(lu)
    }
    cloture(op)
  }
  if (courant.length > 0) pipelines.push(courant)
  return pipelines
}

/** Les shells enfants qui importent les fonctions exportées de leur environnement (`man bash`, `export -f`, cité de
 *  mémoire). */
const SHELLS_IMPORTEURS = new Set(['bash', 'sh'])
/** L'attribut d'export que ce segment épluché (ses textes) pose sur des fonctions : `{ noms, exportee }`, `exportee` vrai
 *  pour `export -f` et `declare`/`typeset -f -x`, faux pour `export -f -n` et `declare -f +x` ; `null` sinon (`man bash`,
 *  SHELL BUILTIN COMMANDS, cité de mémoire). */
function exportDeFonctions(textes) {
  const tete = textes[0]
  if (tete !== 'export' && tete !== 'declare' && tete !== 'typeset') return null
  const args = textes.slice(1)
  const options = args.filter((t) => /^-[A-Za-z]+$/.test(t)).join('')
  const retraits = args.filter((t) => /^\+[A-Za-z]+$/.test(t)).join('')
  if (!options.includes('f')) return null
  const noms = args.filter((t) => !/^[-+]/.test(t))
  if (tete === 'export') return { noms, exportee: !options.includes('n') }
  return retraits.includes('x') ? { noms, exportee: false } : options.includes('x') ? { noms, exportee: true } : null
}

/** Têtes POSIX qui affectent leurs arguments `NOM[=val]` : `export` (sauf `-n`), `readonly` (sauf `-f`), et
 *  `declare`/`typeset`/`local` avec ou sans `-x` — une variable déjà exportée le reste (`man bash`, ENVIRONMENT). */
const AFFECTEURS = new Map([
  ['export', (args) => !args.includes('-n')], ['readonly', (args) => !args.includes('-f')],
  ...['declare', 'typeset', 'local'].map((t) => [t, () => true]),
])
const NOM_EXPORTE_RE = /^([A-Za-z_][A-Za-z0-9_]*)(?:[+]?=|$)/
/** PowerShell : `$env:NOM = …`, `$env:NOM += …`, `${env:NOM} = …` ; `Set-Item`/`New-Item` (alias `si`,
 *  `ni`), `Set-Content`/`Add-Content` sur le lecteur `env:` ; `[Environment]::SetEnvironmentVariable`
 *  (`about_Environment_Variables`). */
const ENV_POWERSHELL_RE = /^\$\{?env:([A-Za-z_][A-Za-z0-9_]*)\}?([+]?=.*)?$/i
const ECRIVAINS_ENV_POWERSHELL = new Set(['set-item', 'si', 'new-item', 'ni', 'set-content', 'add-content'])
const SET_ENVIRONMENT_VARIABLE_RE = /SetEnvironmentVariable[(]([^,)]*)/i
const NOM_LITTERAL_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

/** Ce qu'`affectationsDuSegment` rend pour une écriture d'environnement dont le NOM n'est pas littéral
 *  (`export "$X=…"`, `SetEnvironmentVariable($n, …)`, `Set-Item ('env:'+$n)`) : nul ne sait ce qu'elle pose. */
export const NOM_NON_LITTERAL = '<nom non littéral>'
const LECTEUR_ENV_RE = /^env:[\\/]?([A-Za-z_][A-Za-z0-9_]*)$/i

/** Les noms de variables d'environnement qu'un segment épluché POSE pour les segments suivants :
 *  `export`, `declare`/`typeset`/`local` (`AFFECTEURS`), `$env:NOM = …`, `Set-Item env:NOM`,
 *  `SetEnvironmentVariable(NOM, …)` ; `NOM_NON_LITTERAL` quand la syntaxe écrit un nom calculé. */
function affectationsDuSegment(textes) {
  if (textes.length === 0) return []
  const tete = basenameExecutable(textes[0])
  const args = textes.slice(1)
  const affecte = AFFECTEURS.get(tete)
  if (affecte) {
    if (!affecte(args)) return []
    return args.filter((a) => !a.startsWith('-')).map((a) => NOM_EXPORTE_RE.exec(a)?.[1] ?? NOM_NON_LITTERAL)
  }
  const ps = ENV_POWERSHELL_RE.exec(textes[0])
  if (ps && (ps[2] !== undefined || args[0] === '=' || args[0] === '+=')) return [ps[1]]
  if (ECRIVAINS_ENV_POWERSHELL.has(tete)) {
    return args.filter((a) => /env:/i.test(a)).map((a) => LECTEUR_ENV_RE.exec(a)?.[1] ?? NOM_NON_LITTERAL)
  }
  const appel = SET_ENVIRONMENT_VARIABLE_RE.exec(textes.join(' '))
  if (appel) return [NOM_LITTERAL_RE.test(appel[1].trim()) ? appel[1].trim() : NOM_NON_LITTERAL]
  return []
}

/** Les noms de variables d'environnement que la commande pose, dans l'ordre, porteurs de chaîne et
 *  scripts npm dépliés (`pipelinesDeJetons`) : affectation de TÊTE (`VAR=val cmd`, `env VAR=val`),
 *  affectation seule (`VAR=val;`, qu'un `set -a` ou un export antérieur rend visible aux suivants), et
 *  export (`affectationsDuSegment`). */
export function affectationsDEnvironnement(command, options) {
  const affectations = []
  pipelinesDeJetons(command, 0, { ...options, affectations })
  return affectations
}

/** Liste PLATE des segments RÉELLEMENT exécutés par la commande — l'aplati de `pipelinesProfonds`,
 *  dans le même ordre (un segment enrobé précède son enrobeur : `cmd /c mklink …` rend `mklink …`
 *  puis `cmd /c …`).
 *  `profondeur` = niveau d'imbrication de départ, borné par `PROFONDEUR_MAX_ENROBEURS`. */
export function segmentsProfonds(command, profondeur = 0, options) {
  return pipelinesProfonds(command, profondeur, options).flat()
}

/** Variable PowerShell `$nom`, ou d'environnement `$env:NOM`, `${env:NOM}` (about_Environment_Variables) : son nom, `env:NOM`
 *  pour la seconde, NOM en capitales. */
const VARIABLE_POWERSHELL_RE = /^\$(?:(\w+)|\{env:(\w+)\}|env:(\w+))/i
const nomDeVariablePowerShell = (m) => (m[1] !== undefined ? m[1] : `env:${(m[2] ?? m[3]).toUpperCase()}`)

/** Affectation PowerShell `$nom = …`, `$nom += …` (`$env:NOM` compris, `VARIABLE_POWERSHELL_RE`) en tête d'un segment (ses
 *  jetons) : `{ nom, valeur, ajout }`, `valeur` = les jetons qui suivent l'opérateur, `ajout` pour `+=`
 *  (about_Assignment_Operators), ou `null`. Collée (`$nom='…'`, un seul jeton), la valeur est le reste du jeton brut, relu
 *  comme un jeton. */
export function affectationPowerShell(jetons) {
  const seul = new RegExp(`${VARIABLE_POWERSHELL_RE.source}$`, 'i').exec(jetons[0]?.text ?? '')
  if (seul && jetonNu(jetons[0]) && ['=', '+='].includes(jetons[1]?.text)) return { nom: nomDeVariablePowerShell(seul), valeur: jetons.slice(2), ajout: jetons[1].text === '+=' }
  const colle = new RegExp(`${VARIABLE_POWERSHELL_RE.source}([+]?)=(.+)$`, 'is').exec(jetons[0]?.raw ?? '')
  if (!colle) return null
  const relus = tokenizeCommand(colle[5]).filter((j) => j.op === null)
  return { nom: nomDeVariablePowerShell(colle), valeur: [...relus, ...jetons.slice(1)], ajout: colle[4] === '+' }
}

/** Borne PARTAGÉE par toute la récursion d'une analyse : `sature` dit que la profondeur de
 *  `pipelinesDeJetons` a coupé l'analyse. */
export const nouveauBudget = () => ({ sature: false })

/** Le refus d'une garde de commande dont la lecture a levé `budget.sature` : elle ne voit pas ce qui s'exécute
 *  au-delà de ses bornes. */
export const REFUS_SATURE = Object.freeze({
  decision: 'deny',
  categorie: 'validation',
  reason:
    `⛔ commande trop imbriquée pour être jugée : au-delà de ${PROFONDEUR_MAX_ENROBEURS} niveaux de porteurs, de ` +
    `scripts npm ou de substitutions, la lecture s'arrête et ne voit pas ce que la commande exécute. Aplatir la ` +
    `commande (variable intermédiaire, ou script dans un fichier).`,
})

/** Lecture MÉMOÏSÉE par commande : la garde interroge la même commande pour chaque évaluation. Clé =
 *  racine de résolution npm (`racineNpmCourante`) + chaîne ; chaque lecture garde ses `MEMO_MAX` dernières
 *  clés (la plus ancienne sort). La valeur rendue est PARTAGÉE : l'appelant ne la modifie pas. */
function memoParCommande(calcul) {
  const memo = new Map()
  return (command) => {
    const clef = `${racineNpmCourante() ?? ''}\0${command}`
    if (memo.has(clef)) return memo.get(clef)
    const valeur = calcul(command)
    if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value)
    memo.set(clef, valeur)
    return valeur
  }
}
const MEMO_MAX = 16

/** `segmentsProfonds` au premier niveau, mémoïsé (`memoParCommande`). */
export const segmentsLus = memoParCommande((command) => segmentsProfonds(command))

/** Token de REDIRECTION ou d'OPÉRATEUR de shell (`2>&1`, `>`, `>>`, `2>/dev/null`, `<`, `|`, `&&`,
 *  `;`) : à partir de lui, le segment ne parle plus à `git`, et rien de ce qui suit n'est un
 *  argument. */
const OPERATEUR_SHELL_RE = /^(?:\d*(?:>>?|>&)|&(?![&>])|&>>?|<<?|\|\|?|&&|;)/

/** Index du premier jeton de `segment` (textes), à partir de `depart`, qui est une redirection ou un
 *  opérateur de shell (`OPERATEUR_SHELL_RE`) ; `segment.length` sinon. `segment.slice(0, fin)` est ce
 *  que la commande du segment reçoit en arguments. */
export function finAvantOperateur(segment, depart = 0) {
  const k = segment.findIndex((t, i) => i >= depart && OPERATEUR_SHELL_RE.test(t))
  return k === -1 ? segment.length : k
}

/** Opérateur de redirection en tête d'un jeton (`>`, `>>`, `>|`, `2>`, `&>`, `<`, `2>&1`, `>&-`), hors substitution de
 *  processus `<(…)`. */
const REDIRECTION_EN_TETE_RE = /^(?:\d*(?:>[>|]?|<(?!\())|&>>?)(&(?:\d+|-))?/

/** Le segment à partir de `depart` LU en une passe : les `arguments` (jetons hors redirection) et les `redirections`,
 *  chacune avec son opérateur, sa duplication (`2>&1` n'a pas de cible) et sa cible, collée (`>f`, `<in`, `<<MOT`) ou
 *  séparée (`> f`). PURE. */
export function lireRedirections(jetons, depart) {
  const lu = { arguments: [], redirections: [] }
  for (let i = depart; i < jetons.length; i++) {
    const m = jetonNu(jetons[i]) ? REDIRECTION_EN_TETE_RE.exec(jetons[i].text) : null
    if (!m) { lu.arguments.push(jetons[i]); continue }
    const separee = m[0] === jetons[i].text && !m[1]
    const cible = m[1] ? null : separee ? (jetons[i + 1]?.text ?? null) : jetons[i].text.slice(m[0].length)
    const cibleJeton = cible === null ? null : separee ? jetons[i + 1] : { ...jetons[i], text: cible, raw: (jetons[i].raw ?? jetons[i].text).slice(m[0].length) }
    lu.redirections.push({ operateur: m[0], cible, cibleJeton })
    if (separee) i += 1
  }
  return lu
}

/** Les jetons d'un segment à partir de `depart`, sans ses redirections : chaque opérateur nu de redirection est retiré
 *  avec sa cible ; les arguments qui suivent restent : la commande les reçoit (XCU 2.7). */
export function sansRedirections(jetons, depart = 1) {
  return [...jetons.slice(0, depart), ...lireRedirections(jetons, depart).arguments]
}

export const CONTRATS_DE_DERIVATION = [{ fonction: lireManifesteNpm, lectures: { chemin: 0 } }]
