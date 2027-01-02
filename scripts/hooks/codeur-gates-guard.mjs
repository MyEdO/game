// #2436 ; verbatims utilisateur du 2026-09-17 et du 2026-10-06.
// Garde PreToolUse : les gates de ECRIT_LU sont refusées à tous les appelants des canaux shell ; à un
// sous-agent, `test:perimetre` enchaîné à un autre runner dans le même appel (#2568).
// POURQUOI — verbatims utilisateur du 2026-09-15 :
//   « C'est absurde ... on a dépêché un agent pour créer un fichier (+ son test, + le lien pour
//     l'appeler) et ça va nous prendre 25 min ? »
//   « La mémoire c'est cool mais ça n'empêche pas de réitérer la même erreur plus tard »
// Mesuré sur #1768 : ~12 min de code + test verts, puis ~13 min de gates (lint, knip, docs:check,
// test:ops) imposées au codeur par son BRIEF. La CI les joue TOUTES, UNE fois, sur le commit de file
// (`.github/workflows/ci.yml`, #1776, #3412) : les payer aussi en local, par agent, c'est
// les payer deux fois. `.claude/agents/codeur.md` le disait déjà — une consigne, pas un verrou : le
// brief l'a écrasée. D'où ce hook, qui refuse le geste au lieu de le déconseiller.
//
// Les gates sont déclarées UNE fois dans le dépôt (`ECRIT_LU` de `scripts/gates/ecrit-lu.mjs`, dont
// les clés sont des noms de scripts npm) et ce hook les LIT : ajouter une gate = une ligne dans
// `ci.yml` et une dans `ECRIT_LU`, zéro ligne ici (#1750 : « un geste du régime qu'une session doit
// encore savoir par cœur est un défaut d'outillage »).
//
// Ce que la garde ne LIT pas :
// - la commande qui suit un commentaire `#` porteur d'une apostrophe, sous PowerShell : l'apostrophe ouvre une quote (#2172) ;
// - la sous-expression `$x = ( … )` (#2172) ;
// - le contenu d'un script lancé par son chemin (`bash f.sh`), fût-il écrit par un heredoc de la même commande (#2172).
import { OUTILS_SHELL, commandeDe, sousAgent, verdictDe } from '../guards/lib/contratGarde.mjs'
import {
  APPEL_ESLINT, APPEL_VITEST, DRAPEAUX_D_INFORMATION, DRAPEAUX_NODE, appelDe, appelleTscNu, appelleUnRunner, appelleVitestNu, LECTEURS, sousNode,
} from '../guards/lib/appelsRunners.mjs'
import { EXTENSIONS_DE_SCRIPT } from '../guards/lib/dialecte.mjs'
import { lireArguments } from '../test/argumentsPerimetre.mjs'
import { CHANGEMENTS_DE_REPERTOIRE } from '../guards/lib/cibleDeCommande.mjs'
import { REFUS_SATURE, nouveauBudget, pipelinesDeJetons, sansRedirections } from '../guards/lib/commandeShell.mjs'
import { basenameExecutable, jetonNu, passeParLeLanceurLocal } from '../guards/lib/enrobeursDeCommande.mjs'
import { ECRIT_LU } from '../gates/ecrit-lu.mjs'
import { fileURLToPath } from 'node:url'
import { join, resolve, isAbsolute } from 'node:path'
import { canoniser } from '../docs/lib/chemin-mesure.mjs'
import { contexteSonde, estSondeVitest } from '../guards/lib/sondeVitest.mjs'
import { demandeDe } from '../gates/sur-demande-utilisateur.mjs'
import { depotDe, worktreesDe } from '../guards/lib/gitPorte.mjs'

/** Le lanceur du rejeu sur demande, relatif à la racine d'un arbre (#2436). */
const LANCEUR_SUR_DEMANDE = 'scripts/gates/sur-demande-utilisateur.mjs'
const JETON_SUR_DEMANDE = /(?:^|[\\/])scripts[\\/]gates[\\/]sur-demande-utilisateur\.mjs$/

/**
 * Les lanceurs du rejeu sur demande que la garde admet, canonisés : celui de chaque worktree non nu de `depot` (#5508),
 * ou, si git ne les liste pas, le seul lanceur de ce module.
 * @param {import('../guards/lib/gitPorte.mjs').Depot} depot
 * @returns {Set<string>}
 */
export function lanceursAdmis(depot) {
  const arbres = worktreesDe(depot)
  if (!arbres) return new Set([canoniser(fileURLToPath(new URL(`../../${LANCEUR_SUR_DEMANDE}`, import.meta.url)))])
  return new Set(arbres.filter((a) => !a.nu).map((a) => canoniser(join(a.chemin, LANCEUR_SUR_DEMANDE))))
}

/** Les lanceurs admis du dépôt de ce module (`lanceursAdmis`), jamais celui de `contexte.dir`. */
const lanceursDuModule = () => lanceursAdmis(depotDe(fileURLToPath(new URL('../..', import.meta.url)), { enPanne: () => {} }))

/**
 * `npm test` est la suite ENTIÈRE sous son nom npm canonique — une gate même si la liste ne la
 * nomme pas —, ET le seul script de gate qui porte aussi une forme de PÉRIMÈTRE :
 * `npm test -- <chemins>` est le lanceur RESTREINT que le dépôt recommande (capture en fichier +
 * bornes de charge). Sans chemin, c'est la suite entière, donc la gate.
 */
const SUITE_ENTIERE_NPM = new Set(['test'])

/** Dossiers dont l'analyse entière EST la gate (par opposition à une liste de fichiers). */
const CIBLES_DE_GATE = new Set(['.', 'src', 'scripts', 'server', 'docs'])

/** Sous-commandes de `npm` qui nomment leur script (alias de `npm help run-script` compris), et raccourcis qui lancent
 *  le script de leur nom, alias de `npm help test` compris. */
const SOUS_COMMANDES_RUN = new Set(['run', 'run-script', 'rum', 'urn'])
const RACCOURCIS_NPM = new Map([['test', 'test'], ['t', 'test'], ['tst', 'test'], ['start', 'start'], ['stop', 'stop'], ['restart', 'restart']])
const APPEL_KNIP = appelDe('knip')
/** Le lanceur d'une gate entière : `node scripts/gates/…`, `node scripts/test/node-tests.mjs <gate>`. */
const LANCEUR_DE_GATE = /^node\s+(?:\S*[\\/])?scripts[\\/]gates[\\/]/
const LANCEUR_NODE_TESTS = /^node\s+(?:\S*[\\/])?scripts[\\/]test[\\/]node-tests\.mjs(?=\s|$)/

// #2568 ; puce « Auto-contrôle » de `.claude/agents/codeur.md`.
const PERIMETRE = 'test:perimetre'
/** Le lanceur que `npm run test:perimetre` résout, ou qu'un appelant lance par son chemin. */
const LANCEUR_PERIMETRE = new RegExp(`^node\\s+${DRAPEAUX_NODE}(?:\\S*[\\\\/])?scripts[\\\\/]test[\\\\/]perimetre\\.mjs(?=\\s|$)`)
/** Le chemin de `scripts/test/perimetre.mjs`, en jeton. */
const SCRIPT_PERIMETRE = /(?:^|[\\/])scripts[\\/]test[\\/]perimetre\.mjs$/
/** Les arguments qu'un script npm reçoit d'un segment (`tokens`) : ceux qui suivent `--` (npm consomme les drapeaux
 *  qui le précèdent, `npm help run-script`). PURE. */
const argumentsDuScript = (tokens) => {
  const debut = tokens.indexOf('--')
  return debut < 0 ? [] : tokens.slice(debut + 1)
}
/** Les arguments que `scripts/test/perimetre.mjs` reçoit d'un segment (`tokens`) : sous npm, `argumentsDuScript` ; sous
 *  node, ceux qui suivent le script. PURE. */
const argumentsDuPerimetre = (tokens, parNpm) => {
  if (parNpm) return argumentsDuScript(tokens)
  const debut = tokens.findIndex((t) => SCRIPT_PERIMETRE.test(t))
  return debut < 0 ? [] : tokens.slice(debut + 1)
}
/** `true` si ces arguments font LISTER `scripts/test/perimetre.mjs` sans rien lancer (`lireArguments`) ; un usage
 *  invalide n'est pas une liste. PURE. */
const listeSeule = (args) => {
  try { return lireArguments(args).liste } catch { return false }
}
/** Les exécutables dont un segment se juge sous leur nom nu, chemin et extension (`node.exe`, `C:/x/npx.cmd`) retirés. */
const EXECUTABLES_NOMMES = new Set(['node', 'npx', 'npm', 'tsx'])
/** Le segment `tokens` en texte, son exécutable de tête sous son nom nu (`basenameExecutable`) quand c'est l'un de
 *  `EXECUTABLES_NOMMES`, `tsx` écrit `node` (`sousNode`) : la forme sur laquelle se jugent les motifs ancrés (`^node\s+`,
 *  `appelDe`). PURE. */
const appelDuSegment = ([tete = '', ...reste]) =>
  sousNode([EXECUTABLES_NOMMES.has(basenameExecutable(tete)) ? basenameExecutable(tete) : tete, ...reste].join(' '))
/** Scripts npm qui lancent un runner : la suite, ses tranches, le typecheck, le lint. */
const SCRIPT_RUNNER = /^(?:test|typecheck|lint)(?::|$)/

// Le sous-projet `server/` a son propre tsconfig et ses propres scripts : le train de la racine n'y répond pas.
// Les deux façons d'y entrer n'ont PAS la même portée. `cd server` change le répertoire de SON shell (`shell` des
// segments de `pipelinesDeJetons`) : ce qui le suit dans ce shell, et dans les shells qu'il lance, est dans le
// sous-projet ; un sous-shell `( … )` ou un membre de tube est un shell enfant, son `cd` ne remonte pas. Tout autre
// changement de répertoire (`CHANGEMENTS_DE_REPERTOIRE`, ou un `cd` vers une cible non littérale) ramène la portée à
// la RACINE, et un appel dont un argument remonte d'un cran (`REMONTE_RE`) s'y juge. `--prefix server` ne vaut que pour l'appel npm qui le porte : le segment suivant est à la RACINE.
const EST_SERVER = /(?:^|[\\/])server[\\/]?$/
const PREFIX_SERVER = /--prefix\s+server\b/
/** Un composant de chemin `..` (`--root ..`, `--prefix=..`, `-p ../tsconfig.json`) : l'appel vise un lieu hors de
 *  `server/`, il se juge à la RACINE (arbitrage d'ingénierie de l'orchestrateur, 2026-10-05). */
const REMONTE_RE = /(?:^|[\\/=])\.\.(?:[\\/]|$)/
/** Cible de `cd` écrite en toutes lettres : ni variable, ni substitution, ni `~`, ni joker. */
const CIBLE_LITTERALE_RE = /^[^$%`~*?[\]]+$/

/** `true` si ce `cd` (ses jetons, redirections retirées) entre dans `server/` par une cible littérale. */
const entreDansServer = ([exe, cible, ...reste]) =>
  basenameExecutable(exe.text) === 'cd' && reste.length === 0 && cible !== undefined && jetonNu(cible) &&
  !cible.substitutions?.length && cible.text !== '-' && CIBLE_LITTERALE_RE.test(cible.text) && EST_SERVER.test(cible.text)

/** Drapeaux qui CONSOMMENT le mot suivant : sa valeur n'est pas un chemin. */
const DRAPEAUX_A_VALEUR = new Set(['-t', '--testNamePattern', '--reporter', '--project', '--config', '-c', '--root', '--dir', '--workspace'])

/**
 * Arguments POSITIONNELS d'un segment, l'exécutable et les drapeaux (avec leur valeur) retirés.
 * @param {string} segment
 * @param {RegExp} appel motif de l'exécutable, à retirer en tête
 * @returns {string[]}
 */
function argumentsPositionnels(segment, appel) {
  const mots = segment.replace(appel, '').trim().split(/\s+/).filter(Boolean)
  const positionnels = []
  for (let i = 0; i < mots.length; i += 1) {
    const mot = mots[i]
    if (mot.startsWith('-')) {
      if (DRAPEAUX_A_VALEUR.has(mot)) i += 1
      continue
    }
    positionnels.push(mot)
  }
  return positionnels
}

/** `true` si ce mot est un dossier dont l'analyse ENTIÈRE est la gate (slash final indifférent). */
const estCibleDeGate = (mot) => CIBLES_DE_GATE.has(mot.replace(/[\\/]+$/, ''))

const EXTENSIONS_DE_CIBLE = [...EXTENSIONS_DE_SCRIPT, '.json']

/** `true` si ce mot DÉSIGNE un chemin de fichier ou de sous-dossier (≠ un dossier-gate, ≠ un motif). */
const designeUnChemin = (mot) =>
  !estCibleDeGate(mot) && (/[\\/]/.test(mot) || EXTENSIONS_DE_CIBLE.some((ext) => mot.endsWith(ext)))

/**
 * Nom du script npm qu'un segment lance (`npm run <x>`, `npm <raccourci>`, `node --run <x>`), ou `null`. Le segment
 * arrive TOKENISÉ par le socle : l'exécutable se juge sur son basename (`npm.cmd`, `& npm`) et les
 * drapeaux propres à npm (`--silent`, `-s`) se sautent aux deux crans, comme npm lui-même le fait.
 * @param {string[]} tokens
 * @returns {string|null}
 */
function nomScriptNpm(tokens) {
  const debut = tokens[0] === '&' ? 1 : 0
  if (basenameExecutable(tokens[debut] ?? '') === 'node') {
    const run = tokens[debut + 1] ?? ''
    return run === '--run' ? tokens[debut + 2] ?? null : run.startsWith('--run=') ? run.slice('--run='.length) : null
  }
  if (basenameExecutable(tokens[debut] ?? '') !== 'npm') return null
  const apresFlags = (i) => {
    while (tokens[i] !== undefined && tokens[i].startsWith('-') && tokens[i] !== '--') i += tokens[i] === '--prefix' ? 2 : 1
    return i
  }
  const iSub = apresFlags(debut + 1)
  const sub = tokens[iSub]
  if (SOUS_COMMANDES_RUN.has(sub)) return tokens[apresFlags(iSub + 1)] ?? null
  return RACCOURCIS_NPM.get(sub) ?? null
}

/** Noms de scripts npm que la CI joue, tirés de la table `ECRIT_LU` du dépôt. */
export const gatesDeLaCi = (ecritLu = ECRIT_LU) =>
  Object.keys(ecritLu)

/**
 * Le GESTE à nommer dans le refus : le segment fautif quand il figure tel quel dans la commande,
 * sinon la commande entière — un segment issu d'une RÉSOLUTION (`npm run gates` → le corps lu dans
 * `package.json`) ou d'un déballage d'enrobeur ne se retrouve pas dans ce que le codeur a tapé.
 * @param {string} segment
 * @param {string} commande
 * @returns {string}
 */
const gesteNomme = (segment, commande) => (commande.includes(segment) ? segment : commande.trim())

/** Le renvoi au geste d'auto-contrôle, que chaque refus nomme : sa règle vit à sa puce, jamais recopiée ici. */
const CONSIGNE = `Le geste d'auto-contrôle : puce « Auto-contrôle » de \`.claude/agents/codeur.md\`.`

/**
 * La raison du refus, en une phrase : ce qui est refusé, qui le porte, et ce que l'appelant joue
 * à la place — y compris le geste à faire quand c'est un BRIEF qui impose la gate.
 * @param {string} geste la commande refusée, telle qu'écrite
 * @returns {string}
 */
const raisonDuRefus = (geste) =>
  `[gates-ci] « ${geste} » est une gate de la CI : pousser la branche, puis \`npm run ops:ci -- --attendre\` ` +
  `ou \`npm run ops:ci -- --echecs <run>\`. ${CONSIGNE} Un brief qui impose une gate de la CI se refuse : ` +
  `« BRIEF REFUSÉ : gates hors périmètre ». Une sonde dont la configuration ne peut être vérifiée exige un filtre de fichier explicite.`

/**
 * La raison du refus d'un appel de sous-agent qui enchaîne `test:perimetre` à un autre runner (#2568).
 * @param {string} geste la commande refusée, telle qu'écrite
 * @returns {string}
 */
const raisonDuChainage = (geste) =>
  `[gates-ci] « ${geste} » enchaîne \`npm run test:perimetre\` à un autre runner dans un même appel de sous-agent. ${CONSIGNE}`

/**
 * La raison du refus d'un Vitest lancé directement sur des chemins (#2586).
 * @param {string} geste la commande refusée, telle qu'écrite
 * @returns {string}
 */
const raisonDuVitestDirect = (geste) =>
  `[gates-ci] « ${geste} » lance Vitest directement : utiliser \`npm test -- <chemins>\` (\`scripts/test/run.mjs\`). ${CONSIGNE}`

/**
 * Décision PURE du hook.
 * @param {{ sousAgent?: boolean, commande?: string, gates?: string[], options?: object, contexte?: object, sites?: Set<string> }} entree
 *   `gates` = les noms de scripts npm que la CI joue (défaut : lus dans `ECRIT_LU`) ; `sousAgent` = l'appel vient
 *   d'un sous-agent (`sousAgent` de `contratGarde.mjs`) ; `sites` = les lanceurs admis (`lanceursAdmis`, défaut : ceux
 *   du dépôt de ce module, lus au seul appel qui en nomme un).
 * @returns {{ decision: 'deny', reason: string }|null} `null` = rien à dire.
 */
export function evaluate({ sousAgent: deSousAgent = false, commande = '', gates = gatesDeLaCi(), options, contexte, sites } = {}) {
  const deLaCi = new Set(gates)
  const brute = String(commande)

  // Segmentation PROFONDE (socle partagé) : sous-shells, enrobeurs de tête, et RÉSOLUTION d'un
  // `npm run <x>` vers le corps lu dans `package.json` — c'est elle qui fait tomber `npm run gates`
  // (résolu en `node scripts/gates/toutes.mjs`, le rejeu local) et les sept enrobages mesurés. Un script
  // résolu sous `cd server` l'est dans un shell du sous-projet : il est écarté avec lui.
  const budget = nouveauBudget()
  const pipelines = pipelinesDeJetons(brute, 0, { ...options, budget })
  if (budget.sature) return REFUS_SATURE
  const repertoireChange = pipelines.flat().some(({ jetons }) => CHANGEMENTS_DE_REPERTOIRE.has(basenameExecutable(sansRedirections(jetons)[0]?.text ?? '')))
  const repertoires = new Map() // shell → `true` dans `server/`, `false` à la racine, après son dernier `cd`
  const dansServer = (shell) => (shell ? repertoires.get(shell) ?? dansServer(shell.parent) : false)
  let perimetres = 0
  let autreRunner = false
  for (const { jetons, shell, enTete, deploye } of pipelines.flat()) {
    // Une redirection n'est pas un argument : `npx tsc >x.txt --noEmit` reste la gate.
    const lus = sansRedirections(jetons)
    const tokens = lus.map((j) => j.text)
    if (tokens.length === 0) continue
    if (CHANGEMENTS_DE_REPERTOIRE.has(basenameExecutable(tokens[0]))) {
      repertoires.set(shell, entreDansServer(lus))
      continue
    }
    const ecrit = tokens.join(' ')
    const segment = appelDuSegment(tokens)
    const script = nomScriptNpm(tokens)
    const remonte = [...enTete, ...lus].some((j) => REMONTE_RE.test(j.text))
    if (LECTEURS.test(segment)) continue
    // Un `npm run` `deploye` est rendu à part par son corps résolu, qui compte le lancement ; ce corps reçoit aussi
    // les drapeaux que npm consomme (`commandeDeScript`) : quand ils le font lister seul, le lancement compte ici.
    if (script === PERIMETRE || LANCEUR_PERIMETRE.test(segment)) {
      const corpsCompte = deploye && script === PERIMETRE && !listeSeule(tokens.slice(tokens.indexOf(PERIMETRE) + 1).filter((t) => t !== '--'))
      if (!corpsCompte && !listeSeule(argumentsDuPerimetre(tokens, script === PERIMETRE))) perimetres += 1
    } else if (script ? SCRIPT_RUNNER.test(script) && !argumentsDuScript(tokens).some((t) => DRAPEAUX_D_INFORMATION.includes(t))
      : appelleUnRunner(segment)) autreRunner = true

    if (basenameExecutable(tokens[0]) === 'node' && tokens[1] && JETON_SUR_DEMANDE.test(tokens[1]) &&
      (!repertoireChange || isAbsolute(tokens[1])) &&
      (sites ?? lanceursDuModule()).has(canoniser(resolve(contexte?.dir ?? process.cwd(), tokens[1])))) {
      if (lus.some(j => j.substitutions?.length) || !demandeDe(tokens.slice(2))) {
        return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }
      }
      continue
    }

    if (LANCEUR_DE_GATE.test(segment) || LANCEUR_NODE_TESTS.test(segment)) {
      return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }
    }
    const expliciteRacine = deLaCi.has(script) && !['typecheck', 'lint', 'test'].includes(script)
    if (!expliciteRacine && ((dansServer(shell) && !remonte) || PREFIX_SERVER.test(segment))) continue

    // 1. Un script npm que la CI joue, sous son nom.
    if (script) {
      const estUneGate = SUITE_ENTIERE_NPM.has(script) || deLaCi.has(script)
      const restreintAUnPerimetre =
        SUITE_ENTIERE_NPM.has(script) && argumentsPositionnels(segment, /^\S+/).some(designeUnChemin)
      if (estUneGate && !restreintAUnPerimetre) {
        return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }
      }
    }

    // 3. `knip` : il n'y a pas de knip « de périmètre », il balaie le graphe entier.
    if (APPEL_KNIP.test(segment)) return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }

    // 4. `eslint` sur un DOSSIER (ou sans cible) = la gate `lint` ; sur des FICHIERS = le périmètre.
    if (APPEL_ESLINT.test(segment)) {
      const cibles = argumentsPositionnels(segment, APPEL_ESLINT)
      if (cibles.length === 0 || cibles.every(estCibleDeGate)) {
        return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }
      }
    }

    // 5. `vitest` lancé directement : SANS chemin = la suite entière ; avec des chemins = `npm test -- <chemins>`, ou le
    // lanceur local (corps de `test:map`, `package.json`).
    if (appelleVitestNu(segment)) {
      const cibles = argumentsPositionnels(segment, APPEL_VITEST)
        .filter((cible) => cible !== 'run')
      const contexteDuShell = contexte && { ...contexte, repertoireChange }
      if (estSondeVitest(lus, contexteDuShell)) continue
      if (cibles.some(designeUnChemin) && passeParLeLanceurLocal(enTete, lus)) continue
      return { decision: 'deny', reason: (cibles.some(designeUnChemin) ? raisonDuVitestDirect : raisonDuRefus)(gesteNomme(ecrit, brute)) }
    }

    // 6. `tsc --noEmit` nu : la porte de vérité full, ~42 s, portée par le train.
    if (appelleTscNu(segment)) return { decision: 'deny', reason: raisonDuRefus(gesteNomme(ecrit, brute)) }
  }

  if (deSousAgent && (perimetres > 1 || (perimetres === 1 && autreRunner))) return { decision: 'deny', reason: raisonDuChainage(brute.trim()) }
  return null
}

export const garde = {
  nom: 'codeur-gates', categorie: 'métier',
  outils: OUTILS_SHELL,
  evaluer: (entree, contexte) => verdictDe(evaluate({
    sousAgent: sousAgent(entree),
    commande: commandeDe(entree),
    contexte: contexteSonde(contexte),
  })),
}
