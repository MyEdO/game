#!/usr/bin/env node
// `npm run gates` (#1776) — REJEU LOCAL des gates de `ci.yml`, en LANES PARALLÈLES, avec le verdict
// de chacune DANS L'ORDRE DE `ci.yml`. C'est un confort de diagnostic, jamais une porte : la porte
// est le run CI, sur la branche puis sur le commit de la file de fusion par laquelle seule `main`
// avance (ruleset `main`, `scripts/ops/ruleset-main.mjs`).
//
// `--serie` change le MUR, jamais le VERDICT : il joue exactement les mêmes gates en une lane
// unique, dans l'ordre de ci.yml (morsure d'équivalence, `scripts/gates/toutes.test.mjs`). Une
// machine qui ne porte pas les lanes (`lanesPortees`) joue en série sans qu'on le demande.
// `--gates a,b` n'en joue que celles-là — c'est ainsi qu'on rejoue le rouge d'un run CI sans
// repayer les vingt autres.
//
// TROIS PHASES, et l'ordre est la garantie :
//   1. `npm run gen` — `docs:build` et l’installation produisent les cibles de CODE depuis plusieurs
//      lanes : produites ici, elles ne se réécrivent plus.
//   2. les LANES, qui ne contiennent que des LECTEURS (ce qu'une gate écrit encore est FERMÉ par sa
//      porte, `ecritFerme`).
//   3. le RÉSUMÉ, puis la photo de l'arbre. Dans cet ordre : un résumé est ce qu'on vient de payer,
//      il s'imprime AVANT tout ce qui pourrait encore échouer.
//
// UN ROUGE NE COUPE RIEN (#1772) : la tête doit être verte sur TOUTES les gates, donc ce qu'un rouge
// ferait sauter serait payé au passage suivant. Une gate rouge pose son verdict, fait rendre 1 au
// run, et les lanes continuent : le résumé rend TOUS les rouges de la tête en un seul mur. Un
// prérequis absent est un rouge comme un autre : il ne concerne que la gate qui LIT ce chemin
// (chacune teste les SIENS). Seul un signal arrête le run : les arbres en cours sont tués, aucun
// verdict de plus ne serait juste.
//
// SOUS CHARGE, UN PROCESSUS PEUT NE PAS DÉMARRER : le 2026-09-04, quatre lanes en parallèle ont fait
// rendre `3221225794` (STATUS_DLL_INIT_FAILED) au loader Windows sur quatre spawns d'un même run —
// `docs:check` ROUGE à 48,6 s, `build` ROUGE sans une ligne d'erreur, 47 tests de la suite en
// `expected 3221225794`. Tout spawn passe donc par `scripts/guards/lib/spawnResilient.mjs`, qui
// REJOUE ce cas-là (et lui seul) ; le nombre de rejeux est imprimé au résumé — c'est LE compteur de
// pression, la mémoire système ne discriminant rien (100 % à 15 workers comme à 9).
//
// `--liste` n'imprime que le plan (ce qui serait joué) sans rien jouer ; `--serie` joue tout en une
// lane ; `--gates a,b` restreint la liste.
import '../node-requis.mjs'
import { photoArbre } from '../guards/lib/photoArbre.mjs'
import { spawnSync } from 'node:child_process'
import { arretIndetermine } from '../guards/lib/arretNatif.mjs'
import { spawnBorne, diagnosticArret } from '../guards/lib/processusBorne.mjs'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { join } from 'node:path'
import { enteteArbre, lectureDeLArbre } from '../guards/lib/enteteArbre.mjs'
import { porteDeTousLesProjets } from '../guards/lib/porteDesProjets.mjs'
import { LANE_LOCALE_DE_JOB, gatesDeCi } from './gatesDeCi.mjs'
import {
  compterRejeux,
  rejeux,
} from '../guards/lib/spawnResilient.mjs'
import { jetonsDuVerrou, prendreVerrouAsync, tenantEnUneLigne } from '../test/verrou.mjs'
import { lanceUnGesteLourd, verrouGestesLourds } from '../test/verrouGestesLourds.mjs'
import { PEREMPTION_MS, purgerPerimes } from '../guards/lib/purgerPerimes.mjs'
import { CODE_DIFFERE } from '../guards/lib/codesDeSortie.mjs'
import { ECRIT_LU, RACINE } from './ecrit-lu.mjs'

export { photoArbre } from '../guards/lib/photoArbre.mjs'

/**
 * PLAFOND de lanes du rejeu LOCAL. TROIS, et non quatre : la première exécution réelle (2026-09-04) a
 * fait rendre au loader Windows `STATUS_DLL_INIT_FAILED` sur quatre spawns concurrents. Une lane de
 * moins, c'est −25 % de processus simultanés au pire moment, pour un mur inchangé.
 */
export const PLAFOND_LANES = 3

/**
 * Les LANES du rejeu local, DÉRIVÉES de `ci.yml` : une lane par job de gates, ses gates dans l'ordre
 * du fichier (`job` de `gatesDeCi`, qui écarte déjà `JOBS_HORS_REJEU_LOCAL`) — sauf un job de
 * `LANE_LOCALE_DE_JOB` (scripts/gates/gatesDeCi.mjs), dont les gates rejoignent la lane qu'il nomme,
 * qui doit être celle d'un job de gates. Une lane est une SÉRIE ; les lanes tournent ensemble, sur une
 * machine qui les porte (`lanesPortees`). Elles ne portent que des LECTEURS, et la morsure
 * `conflitsEntreLanes` le verrouille.
 * Au-delà de `PLAFOND_LANES` lanes, REFUS nommé : aucun regroupement silencieux.
 *
 * QUI EST LE MUR : chaque run le mesure et l'imprime au résumé (`lanes : docs … · types … · suite …`),
 * et pose la durée de chaque gate dans `node_modules/.cache/gates/durees.json`.
 * PURE. REND `[{ nom, gates }]`.
 */
export function lanesDeCi(gates, laneDeJob = LANE_LOCALE_DE_JOB) {
  const propres = new Set(gates.map((g) => g.job).filter((job) => !(job in laneDeJob)))
  const parLane = new Map()
  for (const { nom, job } of gates) {
    const lane = laneDeJob[job]?.lane ?? job
    if (!propres.has(lane))
      throw new Error(
        `ci.yml : le job ${job} rejoint la lane ${lane} (LANE_LOCALE_DE_JOB, scripts/gates/gatesDeCi.mjs), ` +
          'qu’aucun job de gates de ci.yml ne porte',
      )
    if (!parLane.has(lane)) parLane.set(lane, [])
    parLane.get(lane).push(nom)
  }
  if (parLane.size > PLAFOND_LANES)
    throw new Error(
      `ci.yml porte ${parLane.size} jobs de gates (${[...parLane.keys()].join(', ')}) : le rejeu local en tient ` +
        `${PLAFOND_LANES} au plus (PLAFOND_LANES, scripts/gates/toutes.mjs) — rattache-le à une lane ` +
        '(LANE_LOCALE_DE_JOB, scripts/gates/gatesDeCi.mjs) avant d’ajouter un job',
    )
  return [...parLane].map(([nom, noms]) => ({ nom, gates: noms }))
}

/**
 * Plafond de durée par gate, en SECONDES : ×3 de la pire durée observée, jamais moins. Sans plafond,
 * une gate bloquée tient sa lane pour toujours — vécu : `server:typecheck` a rendu 0xC0000142 après
 * 33 434 s (9 h 17). Une gate EXPIRÉE est un ROUGE nommé, pas un silence.
 * Mesures de référence : pire gate hors `test` = `typecheck` 77,8 s (série du 2026-09-07 ; ×3 = 233,
 * largement sous les 600) ; `docs:build` 252,7 s sur un clone froid le 2026-09-30 (poste Windows de
 * 16 cœurs chargé, #2203) ; ×3 = 759 ;
 * `test` 339,2 s le 2026-09-26 (conteneur Linux de 4 cœurs, 3 workers, borne de tas 3 072 Mo, run
 * `mconf`) ; ×3 = 1 018.
 */
export const TIMEOUTS = { defaut: 600, test: 1020, 'docs:build': 760 }

/** Seuil de cœurs pour lancer les autres portes en parallèle de la suite Vitest. */
export const COEURS_SUITE_EN_LANES = 10

/**
 * La machine porte-t-elle les LANES ? La suite en prend `COEURS_SUITE_EN_LANES` : les autres lanes
 * n'ont de place qu'AU-DELÀ. Jusqu'à la borne, la suite prend la machine entière, et tout ce qui
 * tourne à côté d'elle ne rend plus un verdict mais une expiration. Mesuré le 2026-09-24 (#1801) sur
 * un conteneur Linux de 4 cœurs et 15,6 Go : la suite SEULE y monte à 14,9 Go (95 %, bloc `[diag]`
 * du run CI 35986843571, même gabarit) ; deux runs en lanes y ont fait EXPIRER `test`, `test:hooks`
 * et `build` (1 817 s pour `build`, 18 s seul) sous une pression mémoire pleine (PSI `full` à 90 %
 * sur 5 min). En deçà, le run est une SÉRIE, dite au journal.
 */
export const lanesPortees = (machine) => machine > COEURS_SUITE_EN_LANES

/** Dossier des sorties de gate : un fichier par gate et par PID (patron `scripts/test/run.mjs`). */
export const dossierSorties = (racine) => join(racine, 'node_modules', '.cache', 'gates')

/** Durées du dernier run, par gate — la mesure qui compose les LANES et pose les TIMEOUTS. */
const fichierDurees = (racine) => join(dossierSorties(racine), 'durees.json')

/** Nom de FICHIER de la sortie d'une gate : le nom de gate porte des `:`, que Windows refuse. */
export const fichierDeSortie = (gate, pid) => `${encodeURIComponent(gate)}-${pid}.txt`

/** Motif de nom d'une sortie de gate : `<segment>-<pid>.txt` (`fichierDeSortie`). */
const MOTIF_SORTIE = /-\d+\.txt$/


/**
 * PRÉREQUIS ABSENTS d'une gate : les entrées de son `prerequis` (ECRIT_LU) dont le `chemin`, relatif
 * à `racine`, n'existe pas. Une gate dont le prérequis manque ne mesure RIEN — elle rend l'erreur
 * brute de son outil, à la place de la commande qui pose ce qui manque.
 * REND `[{ chemin, pose }]`, vide quand tout est là (le cas courant : aucune lecture de plus).
 */
export const prerequisAbsents = (entree, racine) =>
  (entree?.prerequis ?? []).filter(({ chemin }) => !existsSync(join(racine, chemin)))

/** Ce qu'un refus de prérequis écrit dans la sortie de la gate — c'est cette queue que le résumé
 *  imprime, et le MÊME texte que la préflight de `scripts/ops/etapesDuTrain.mjs` rend AVANT la série. PURE. */
export const refusDePrerequis = (nom, absents) =>
  `${absents
    .map(({ chemin, pose }) => `[gates] ${nom} — prérequis absent : \`${chemin}\` (le pose : \`${pose}\`)`)
    .join('\n')}\n`

/** Deux chemins déclarés se RECOUVRENT quand l'un préfixe l'autre : une fiche de `docs/raw/` est
 *  sous `docs/`, donc l'écrire c'est écrire dans ce que lit quiconque lit `docs/`. */
const chevauche = (a, b) => a.startsWith(b) || b.startsWith(a)

/** Couples « une lane ÉCRIT ce qu'une AUTRE lit » — la liste doit être VIDE. Seul `ecrit` compte :
 *  un chemin passé en `ecritFerme` porte, AU CHEMIN, la porte qui ferme son cas. */
export function conflitsEntreLanes(lanes, ecritLu = ECRIT_LU) {
  const conflits = []
  for (const a of lanes)
    for (const b of lanes) {
      if (a.nom === b.nom) continue
      for (const ecrivain of a.gates)
        for (const lecteur of b.gates)
          for (const ecrit of ecritLu[ecrivain]?.ecrit ?? [])
            for (const lu of ecritLu[lecteur]?.lit ?? [])
              if (chevauche(ecrit, lu))
                conflits.push(`lane ${a.nom} : ${ecrivain} ÉCRIT ${ecrit} · lane ${b.nom} : ${lecteur} LIT ${lu}`)
    }
  return conflits
}

/**
 * Refus de COUVERTURE : gate de ci.yml sans entrée ÉCRIT/LU, ou dont `lit` est vide. La liste doit
 * être VIDE — une gate ajoutée à la CI ARRÊTE `npm run gates` tant qu'on n'a pas dit ce qu'elle écrit
 * et ce qu'elle lit. Où elle court, c'est son job de `ci.yml` qui le dit (`lanesDeCi`).
 */
export function refusDeCouverture(noms, ecritLu = ECRIT_LU) {
  const refus = []
  for (const nom of noms) {
    if (!ecritLu[nom]) refus.push(`${nom} : aucune entrée ÉCRIT/LU — la mesurer avant de la placer`)
    // `lit` NON VIDE, pas seulement l'entrée : c'est `lit` qui décide si la gate est sautable sur un
    // push documentaire (`gatesSautables`, scripts/gates/classerPush.mjs) — une gate sans lecture
    // mesurée jouerait toujours, en silence.
    else if (!ecritLu[nom].lit?.length)
      refus.push(`${nom} : entrée ÉCRIT/LU sans « lit » — mesure ce qu'elle lit, ou elle jouera sur tout push`)
  }
  return refus
}

/**
 * Le verdict de la TABLE des gates `gates` (ci.yml ENTIER) : couverture d'`ecritLu` (`refusDeCouverture`), lanes
 * lisibles (`lanesDeCi`), aucune lane n'écrit ce qu'une autre lit (`conflitsEntreLanes`) : TOUS les refus.
 * `lanes` : les lanes déclarées, vides si leur lecture refuse.
 * Juge de `principal` et de l'essai à blanc des portes (`scripts/git-hooks/essai.mjs`).
 * @param {{ nom: string }[]} gates @returns {{ refus: string[], lanes: { nom: string, gates: string[] }[] }}
 */
export function verdictDeLaTable(gates, ecritLu = ECRIT_LU) {
  const refus = []
  const manques = refusDeCouverture(gates.map((g) => g.nom), ecritLu)
  if (manques.length) refus.push(`ECRIT_LU ne couvre pas ci.yml :\n${manques.map((m) => `  ${m}`).join('\n')}\n[gates] scripts/gates/ecrit-lu.mjs : ECRIT_LU.`)
  let lanes = []
  try {
    lanes = lanesDeCi(gates)
  } catch (e) {
    refus.push(e.message)
  }
  const conflits = conflitsEntreLanes(lanes, ecritLu)
  if (conflits.length) refus.push(`une lane écrit ce qu'une autre lit :\n${conflits.map((c) => `  ${c}`).join('\n')}`)
  return { refus, lanes }
}

/** Plafond d'une gate, en millisecondes. */
export const limiteDe = (gate) => (TIMEOUTS[gate] ?? TIMEOUTS.defaut) * 1000

/**
 * Lanes RÉELLEMENT jouées. `--serie` en rend UNE, portant les mêmes gates dans l'ordre de ci.yml :
 * c'est ici, et nulle part ailleurs, que les deux modes se séparent — le reste du lanceur (commande,
 * commande, plafond, verdict) est commun, donc le verdict l'est aussi.
 */
export function lanesAJouer(aJouer, { serie = false, lanes }) {
  const noms = new Set(aJouer.map((g) => g.nom))
  if (serie) return [{ nom: 'serie', gates: aJouer.map((g) => g.nom) }]
  return lanes.map((l) => ({ ...l, gates: l.gates.filter((n) => noms.has(n)) })).filter((l) => l.gates.length)
}

/** Les `n` dernières lignes non vides d'un texte — la queue qu'on imprime sous un rouge. */
export const queue = (texte, n) =>
  texte
    .split('\n')
    .filter((l) => l.trim() !== '')
    .slice(-n)

/** Lignes de queue imprimées sous chaque rouge du résumé. */
const LIGNES_DE_QUEUE = 40

/** Le script de `package.json` que joue une gate (`npm test` → `test`, `npm run x` → `x`). */
const scriptDeGate = (gate) => (gate.nom === 'test' ? 'test' : gate.nom)

const arretNonConfirme = (arret) => arret?.etat !== 'mort'

/** `nom`, suivi de `PID pid` quand il est connu, de chaque verdict de `verdicts` dont l'arrêt n'est pas prouvé `mort`. */
const indetermineesDe = (verdicts) =>
  [...verdicts].filter(([, verdict]) => arretNonConfirme(verdict.arret)).map(([nom, verdict]) => verdict.arret?.pid == null ? nom : `${nom} PID ${verdict.arret.pid}`)

/**
 * Gestionnaire de SIGINT/SIGTERM : aborte `arret`, le signal que reçoit le lanceur de chaque gate, attend que chaque
 * gate de `gatesEnCours` ait posé son verdict, et nomme celles dont l'arrêt reste indéterminé — leur verrou reste
 * retenu (#1772 #2776). REND 130.
 */
export async function arreterGatesSurSignal({ signal, arret, gatesEnCours, verdicts, journal }) {
  journal(`\n[gates] ${signal} — demande d'arrêt de chaque gate en cours.\n`)
  arret.abort()
  await Promise.allSettled(gatesEnCours)
  const indeterminees = indetermineesDe(verdicts)
  if (indeterminees.length) journal(`[gates] arrêt indéterminé : ${indeterminees.join(', ')} — verrou retenu.\n`)
  return 130
}

/**
 * Joue toutes les gates exigées. `racine`, `argv` et `journal` sont INJECTÉS : sans cela, ni la
 * politique d'arrêt ni le résumé ne se mesurent autrement qu'en jouant les vraies gates.
 * `horloge` porte les chronomètres et l'attente du verrou, jamais l'horloge murale des enfants supervisés.
 * `prendre` prend le verrou des gestes lourds, `lancer` joue chaque gate (`spawnBorne`), `sortir` reçoit le
 * code du gestionnaire de SIGINT/SIGTERM (`process.exit`).
 * REND le code de sortie.
 */
export async function principal({
  racine = RACINE,
  argv = process.argv,
  journal = (t) => process.stderr.write(t),
  ecritLu = ECRIT_LU,
  machine = availableParallelism(),
  env = process.env, signal, verrou: instance, prendre = prendreVerrouAsync, lancer = spawnBorne, horloge = Date.now,
  sortir = process.exit,
} = {}) {
  const rejeuxAvantLeRun = rejeux.total
  const configuration = instance ?? verrouGestesLourds(racine)
  const secondesDepuis = (debut) => (horloge() - debut) / 1000
  const LISTE = argv.includes('--liste')
  const SERIE = argv.includes('--serie') || !lanesPortees(machine) || jetonsDuVerrou(env, configuration.chemin).length > 0
  // `--gates a,b` : la liste NOMMÉE, dans l'ordre de ci.yml. Un nom inconnu du fichier fait REFUSER
  // — une faute de frappe qui jouerait zéro gate en s'annonçant verte serait le pire des verdicts.
  const iGates = argv.indexOf('--gates')
  const demandees = iGates === -1 ? null : String(argv[iGates + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean)

  journal(`[gates] ${enteteArbre(racine, lectureDeLArbre(racine, porteDeTousLesProjets))}\n`)

  const scripts = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf8')).scripts ?? {}
  const toutesLesGates = gatesDeCi({ cwd: racine })
  if (demandees) {
    const inconnues = demandees.filter((n) => !toutesLesGates.some((g) => g.nom === n))
    if (inconnues.length) {
      journal(
        `[gates] REFUS — ci.yml ne porte aucune gate nommée ${inconnues.join(', ')}.\n` +
          `[gates] gates lisibles : ${toutesLesGates.map((g) => g.nom).join(', ')}\n`,
      )
      return 1
    }
  }
  const gates = demandees ? toutesLesGates.filter((g) => demandees.includes(g.nom)) : toutesLesGates
  journal(`[gates] ${gates.length} gate(s) lues dans ci.yml${demandees ? ` (sur ${toutesLesGates.length})` : ''}\n`)

  // La couverture et les lanes se jugent sur ci.yml ENTIER, jamais sur le sous-ensemble de `--gates` :
  // une gate écartée d'un run ne rend pas la table fautive.
  const { refus: refusDeLaTable, lanes: lanesDeclarees } = verdictDeLaTable(toutesLesGates, ecritLu)
  for (const lane of lanesDeclarees) journal(`[gates] lane ${lane.nom} (job de ci.yml) : ${lane.gates.join(', ')}\n`)
  if (refusDeLaTable.length) {
    for (const refus of refusDeLaTable) journal(`[gates] REFUS — ${refus}\n`)
    return 1
  }

  const aJouer = gates
  if (!argv.includes('--serie') && SERIE)
    journal(
      `[gates] machine de ${machine} cœur(s), pas au-delà des ${COEURS_SUITE_EN_LANES} de la suite : ` +
        'une seule lane, dans l’ordre de ci.yml (`lanesPortees`)\n',
    )
  for (const gate of aJouer) journal(`[gates] ${gate.nom} — à jouer : ${gate.commande}\n`)
  if (LISTE) return 0
  if (!aJouer.length) {
    journal('[gates] rien à jouer.\n')
    return 0
  }

  // `npm run gen` AVANT tout (`genererCode`, scripts/docs/build-all.mjs ; #2203 A2) : `build`, la
  // suite et `docs:build` produisent les cibles de CODE depuis plusieurs lanes ; produites ici, elles
  // ne sont plus réécrites (`ecrireOuVerifier` n'écrit qu'un rendu qui diffère).
  const avantGen = horloge()
  const gen = spawnSync('npm', ['run', 'gen'], {
    cwd: racine,
    stdio: ['ignore', 'ignore', 'pipe'],
    shell: process.platform === 'win32',
    encoding: 'utf8',
    env,
  })
  if (gen.status !== 0) {
    journal(`[gates] REFUS — « npm run gen » rouge (exit ${gen.status}) :\n${gen.stderr ?? ''}\n`)
    return 1
  }
  journal(`[gates] gen — cibles de code produites en ${secondesDepuis(avantGen).toFixed(1)} s\n`)

  mkdirSync(dossierSorties(racine), { recursive: true })
  purgerPerimes({ dossier: dossierSorties(racine), motif: MOTIF_SORTIE, ageMs: PEREMPTION_MS })

  const aJouerParNom = new Map(aJouer.map((g) => [g.nom, g]))
  const verdicts = new Map()
  // #1772 #2586 #2776
  const gatesEnCours = new Set()
  const arretDesGates = new AbortController()
  const signalDesGates = signal ? AbortSignal.any([signal, arretDesGates.signal]) : arretDesGates.signal
  const arretDesAttentes = new AbortController()
  const signalDePrise = AbortSignal.any([signalDesGates, arretDesAttentes.signal])
  let arretSurSignal
  const arreterSurSignal = (signal) => {
    arretSurSignal ??= arreterGatesSurSignal({ signal, arret: arretDesGates, gatesEnCours, verdicts, journal }).then((code) => sortir(code))
  }
  const surSigint = () => arreterSurSignal('SIGINT')
  const surSigterm = () => arreterSurSignal('SIGTERM')
  process.on('SIGINT', surSigint)
  process.on('SIGTERM', surSigterm)
  try {

    /** Un ROUGE de gate rendu SANS spawn : `sortie` écrite dans le fichier de la gate. */
    const rougeSansSpawn = (gate, sortie, code = 1) => {
      const fichier = join(dossierSorties(racine), fichierDeSortie(gate.nom, process.pid))
      writeFileSync(fichier, sortie)
      return { code, expiree: false, fichier, sortie, limiteMs: limiteDe(gate.nom), arret: { etat: 'mort', erreurs: [] } }
    }

    /** Joue UNE gate, sortie dans son fichier, bornée par son plafond, rejouée si elle n'a pas démarré. */
    const jouerGate = async (gate, coeurs, envEnPlus) => {
      const fichier = join(dossierSorties(racine), fichierDeSortie(gate.nom, process.pid))
      // PRÉREQUIS D'ABORD : jouer une gate dont le prérequis manque rend l'erreur brute de son outil
      // (un TS2688 pour `server:typecheck`), qui ne nomme ni le dossier absent ni la commande qui le
      // pose. Le verdict est le même ROUGE, mais il DIT quoi faire — et rien n'est spawné. Ce refus ne
      // pèse que sur CE rejeu local : la gate reste jouée, elle, par la course de file de `ci.yml`.
      const absents = prerequisAbsents(ecritLu[gate.nom], racine)
      if (absents.length) return rougeSansSpawn(gate, refusDePrerequis(gate.nom, absents))
      // La commande est celle de `ci.yml`, TELLE QUELLE : ce qui se rejoue ici est ce que la CI joue.
      // Un script absent de `package.json` est un rouge NOMMÉ, pas un `npm` qui se plaint tout seul.
      const script = scriptDeGate(gate)
      if (!scripts[script]) {
        return rougeSansSpawn(gate, `[gates] ${gate.nom} — aucun script « ${script} » dans package.json (step de ci.yml : ${gate.commande})\n`)
      }
      const envGate = { ...env, ...envEnPlus }
      if (coeurs && !envGate.WFRP_TEST_COEURS) envGate.WFRP_TEST_COEURS = String(coeurs)
      const [commande, ...args] = gate.commande.split(' ')
      const limiteMs = limiteDe(gate.nom)
      try {
        return await lancer({ commande, argv: args, fichier, limiteMs, cwd: racine, env: envGate, signal: signalDesGates, site: `gate ${gate.nom}` })
      } catch (error) {
        // #2776
        return { code: 1, expiree: false, fichier, sortie: '', limiteMs, error,
          arret: arretIndetermine({ operation: 'lancement', cause: error, message: 'lanceur levé : arrêt non prouvé' }) }
      }
    }

    // #1772 #2586
    const poser = (nom, r) => {
      const secondes = secondesDepuis(r.debut)
      const statut = r.expiree ? 'EXPIRÉE' : r.code === 0 ? 'vert' : 'ROUGE'
      verdicts.set(nom, { statut, code: r.code, secondes, fichier: r.fichier, sortie: r.sortie, limiteMs: r.limiteMs, error: r.error, arret: r.arret })
      diagnosticArret(r, (ligne) => journal(ligne + '\n'))
      if (arretNonConfirme(r.arret)) arretDesAttentes.abort()
      journal(`[gates] ${nom} — ${statut} (exit ${r.code}) en ${secondes.toFixed(1)} s · ${r.fichier}\n`)
      return statut
    }

    /** Le refus qui interdit de lancer `nom` : capacité retenue par un arrêt indéterminé, ou arrêt sur signal demandé. */
    const refusDeLancement = (nom) => {
      const indeterminees = indetermineesDe(verdicts)
      if (indeterminees.length) return `[gates] ${nom} — REFUS CAPACITE_ARRET_INDETERMINE : ${indeterminees.join(', ')} ; capacité retenue, arrêt non confirmé.\n`
      return arretSurSignal ? `[gates] ${nom} — REFUS ARRET_SUR_SIGNAL : arrêt demandé, gate non lancée.\n` : null
    }

    /** Joue la gate `nom` de la prise de son verrou à son verdict ; un arrêt indéterminé retient le verrou. */
    const jouerUneGate = async (nom) => {
      const gate = aJouerParNom.get(nom)
      const refusAvantPrise = refusDeLancement(nom)
      if (refusAvantPrise) {
        poser(nom, { ...rougeSansSpawn(gate, refusAvantPrise, 2), debut: horloge() })
        return
      }
      // #2187 #2586
      const lourde = lanceUnGesteLourd(scripts[scriptDeGate(gate)])
      const debutAttente = horloge()
      let verrou = null
      if (lourde) try {
        verrou = await prendre({
          ...configuration, env, horloge, signal: signalDePrise, commande: 'gates ' + nom, cwd: racine,
          attente: { ...configuration.attente, annoncer: (tenant) => {
            journal('[gates] ' + nom + ' — attente du geste lourd : ' + tenantEnUneLigne(tenant) + '\n')
          } },
        })
      } catch (error) {
        // #2776
        poser(nom, { ...rougeSansSpawn(gate, `[gates] ${nom} — prise du verrou levée, gate non lancée.\n`), error, debut: debutAttente })
        return
      }
      if (lourde) journal(`[gates] ${nom} — ${((horloge() - debutAttente) / 1000).toFixed(1)} s d'attente du geste lourd (hors chronomètre)\n`)
      const debutGate = horloge()
      try {
        const refusApresPrise = refusDeLancement(nom)
        const r = refusApresPrise
          ? rougeSansSpawn(gate, refusApresPrise, 2)
          : verrou?.etat === 'refus' ? rougeSansSpawn(gate, verrou.message + '\n', CODE_DIFFERE)
          : await jouerGate(gate, !SERIE && nom === 'test' ? COEURS_SUITE_EN_LANES : null, verrou?.env)
        poser(nom, { ...r, debut: debutGate })
      } finally {
        if (!arretNonConfirme(verdicts.get(nom)?.arret)) verrou?.liberer?.()
      }
    }

    // #1772 #2776
    const jouerLane = async (lane) => {
      const debut = horloge()
      for (const nom of lane.gates) {
        let terminer
        const enCours = new Promise((ok) => { terminer = ok })
        gatesEnCours.add(enCours)
        try {
          await jouerUneGate(nom)
        } finally {
          gatesEnCours.delete(enCours)
          terminer()
        }
      }
      return { nom: lane.nom, secondes: secondesDepuis(debut) }
    }

    const photoDepart = photoArbre(racine)
    const debutTotal = horloge()

    // PHASE 2 — les lanes, qui ne portent que des lecteurs.
    const lanes = lanesAJouer(aJouer, { serie: SERIE, lanes: lanesDeclarees })
    const dureesLanes = await Promise.all(lanes.map(jouerLane))
    const mur = secondesDepuis(debutTotal)

    // PHASE 3 — le RÉSUMÉ D'ABORD, dans l'ordre de ci.yml. L'ordonnancement en lanes ne doit pas
    // devenir l'ordre de LECTURE d'un verdict, et rien de ce qui suit ne peut plus l'empêcher.
    journal('\n[gates] ——— résumé ———\n')
    let code = 0
    for (const gate of gates) {
      const v = verdicts.get(gate.nom)
      if (!v) continue
      const exit = typeof v.code === 'number' ? ` (exit ${v.code})` : ''
      journal(`[gates] ${gate.nom} — ${v.statut}${exit} — ${v.secondes.toFixed(1)} s — ${v.fichier}\n`)
      if (v.statut === 'vert') continue
      code = 1
      if (v.statut === 'EXPIRÉE') journal(`[gates]   expirée au plafond de ${(v.limiteMs / 1000).toFixed(0)} s (TIMEOUTS)\n`)
      if (v.sortie) for (const l of queue(v.sortie, LIGNES_DE_QUEUE)) journal(`[gates]   | ${l}\n`)
    }
    const serieEquivalente = [...verdicts.values()].reduce((n, v) => n + v.secondes, 0)
    journal(
      `[gates] total ${mur.toFixed(1)} s · série équivalente ${serieEquivalente.toFixed(1)} s · lanes : ` +
        `${dureesLanes.map((d) => `${d.nom} ${d.secondes.toFixed(1)} s`).join(' · ') || '(aucune)'}\n`,
    )
    const rejeuxDesGates = [...verdicts.values()].reduce((n, v) => n + compterRejeux(v.sortie), 0)
    const totalRejeux = rejeux.total - rejeuxAvantLeRun + rejeuxDesGates
    journal(
      totalRejeux
        ? `[gates] ${totalRejeux} spawn(s) rejoué(s) — pression système (le processus n'avait pas démarré)\n`
        : '[gates] 0 spawn rejoué — aucune pression de chargement\n',
    )

    // Les durées de CE run sont la mesure des LANES et des TIMEOUTS — écriture au mieux, jamais un verdict.
    try {
      writeFileSync(
        fichierDurees(racine),
        `${JSON.stringify(Object.fromEntries([...verdicts].map(([n, v]) => [n, v.secondes])), null, 2)}\n`,
      )
    } catch {
      /* cache indisponible : la mesure de ce run est perdue, rien d'autre */
    }

    const photoFin = photoArbre(racine)
    if (photoDepart.erreur || photoFin.erreur) {
      journal(`[gates] photo de l'arbre IMPOSSIBLE (${photoDepart.erreur ?? photoFin.erreur}) — vérifie \`git status\` à la main.\n`)
    } else if (photoFin.texte !== photoDepart.texte) {
      journal(
        "[gates] REFUS — l'arbre a CHANGÉ pendant le run : une gate y a écrit ce qu'une autre lisait, et " +
          'aucun verdict de ce run ne vaut. `git status` avant et après diffèrent.\n',
      )
      code = 1
    }
    return code
  } finally {
    process.removeListener('SIGINT', surSigint)
    process.removeListener('SIGTERM', surSigterm)
  }
}

if (import.meta.main) {
  process.exit(
    await principal().catch((e) => {
      process.stderr.write(`[gates] ARRÊT INATTENDU : ${e?.stack ?? e}\n`)
      return 1
    }),
  )
}
