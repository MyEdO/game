// Calcul des tranches de la suite Vitest, de ses bornes de mémoire et de son diagnostic.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import os from 'node:os'
import { SUFFIXE_SUITE } from '../guards/lib/fichierVitest.mjs'
import { NAISSANCE_ABSENTE, estPidVivantDepuis } from '../guards/lib/pid.mjs'

/** Le nom de l'atelier du lanceur `pid` né à `naissance` (ms epoch) : `<pid>-<naissance>`, la naissance écrite par le lanceur lui-même (#2603). PURE. */
export const nomDAtelier = (pid, naissance) => `${pid}-${Math.floor(naissance)}`

/**
 * Les ateliers de `noms` dont le lanceur ne vit plus : `<pid>-<naissance>` (`nomDAtelier`) jugé né à sa naissance
 * (`estPidVivantDepuis`), `<pid>` sans naissance jugé sur son existence seule (`NAISSANCE_ABSENTE`) ; ni celui du lanceur `pid`, ni un nom hors forme (#2603).
 * PURE hors de `estVivant` et `identite`.
 * @param {string[]} noms
 * @param {{ pid: number, estVivant?: (pid: number) => boolean, identite: { lireCreation: (pid: number) => number | null, toleranceMs: number } }} juge
 * @returns {string[]}
 */
export function ateliersMorts(noms, { pid, estVivant, identite }) {
  return noms.filter((nom) => {
    const vu = /^([1-9]\d*)(?:-(\d+))?$/.exec(nom)
    return vu !== null && Number(vu[1]) !== pid && !estPidVivantDepuis(Number(vu[1]), vu[2] === undefined ? NAISSANCE_ABSENTE : Number(vu[2]), identite, { estVivant })
  })
}

/** Docblock d'environnement — copie VERBATIM de la regex que Vitest 5.0.3 applique lui-même dans
 *  `detectCodeBlock`. Vitest la
 *  cherche dans le fichier ENTIER (pas de borne de tête) et hors de tout parseur de commentaire :
 *  une occurrence dans une chaîne compte. La partition doit décider comme lui, sinon un fichier
 *  jsdom atterrit dans le processus node — d'où la copie plutôt qu'une variante « propre ». */
export const REGEX_ENV_DOCBLOCK = /@(?:vitest|jest)-environment\s+([\w-]+)\b/

/** Environnement d'un fichier de test, du docblock ou, à défaut, de `test.environment`. */
export function environnementDe(code, defaut = 'node') {
  return code.match(REGEX_ENV_DOCBLOCK)?.[1] || defaut
}

/** Les `elements` regroupés par `environnementDe(element)`, groupes dans l'ordre de première apparition, ordre
 *  interne conservé : Vitest ne réemploie un worker que pour un fichier suivant de même environnement
 *  (`Pool.schedule` de Vitest, #3412). PURE. */
export function grouperParEnvironnement(elements, environnementDe) {
  const groupes = new Map()
  for (const element of elements) {
    const environnement = environnementDe(element)
    groupes.set(environnement, [...(groupes.get(environnement) ?? []), element])
  }
  return [...groupes.values()].flat()
}

/** Entier > 0 posé par l'environnement, sinon la mesure système. */
function forceOuMesure(valeur, mesure) {
  const force = Number(valeur)
  return Number.isInteger(force) && force > 0 ? force : mesure()
}

/** Cœurs pris en compte pour décider du partage. La mesure système est la règle ; `WFRP_TEST_COEURS`
 *  la FORCE — seule façon de jouer le chemin PARTAGÉ (ou le chemin mono) sur une machine quelconque,
 *  et de le tenir sous test (`run-capture.test.mjs`) plutôt que à la merci du matériel du runner. */
export function coeurs(env, mesure) {
  return forceOuMesure(env.WFRP_TEST_COEURS, mesure)
}

function racineCgroupLinux() {
  return '/sys/fs/cgroup'
}

export const CONTRATS_DE_DERIVATION = [
  { fonction: racineCgroupLinux, namespace: '/sys/fs/cgroup' },
]

/** Cache de fichiers du cgroup mémoire de ce processus, en octets : `inactive_file + active_file` de
 *  son `memory.stat`. `procCgroup` est le texte de `/proc/self/cgroup`, `lire` un lecteur de
 *  fichier. Le contrôleur v1 `memory` (`/sys/fs/cgroup/memory<chemin>`, champs `total_*`) prime sur
 *  la ligne v2 `0::<chemin>` (`/sys/fs/cgroup<chemin>`) ; le champ v2 `file` n'est pas lu, il compte
 *  `shmem`. Illisible, absent ou champ manquant : 0. */
function cacheFichiersCgroup(procCgroup, lire) {
  const v1 = procCgroup
    .split('\n')
    .map((l) => l.match(/^\d+:([^:]*):(.*)$/))
    .find((m) => m?.[1].split(',').includes('memory'))
  const v2 = procCgroup.match(/^0::(.*)$/m)
  const { racine, champs } = v1
    ? { racine: `${racineCgroupLinux()}/memory${v1[2]}`, champs: ['total_inactive_file', 'total_active_file'] }
    : v2
      ? { racine: `${racineCgroupLinux()}${v2[1]}`, champs: ['inactive_file', 'active_file'] }
      : { racine: null, champs: [] }
  if (racine === null) return 0
  let stat
  try {
    stat = lire(`${racine.replace(/\/$/, '')}/memory.stat`)
  } catch {
    return 0
  }
  const valeurs = champs.map((c) => Number(stat.match(new RegExp(`^${c} (\\d+)$`, 'm'))?.[1]))
  return valeurs.every(Number.isFinite) ? valeurs[0] + valeurs[1] : 0
}

/** Mémoire DISPONIBLE pour ce processus, en octets, de `disponible` (`process.availableMemory()`),
 *  `contrainte` (`process.constrainedMemory()`), `libre` (`os.freemem()`) et `totale`
 *  (`os.totalmem()`). Sans contrainte de cgroup (nulle, ou ≥ la mémoire totale) : `disponible`. Sous
 *  contrainte : libuv `uv_get_available_memory` rend limite − usage, et l'usage d'un cgroup compte
 *  la mémoire anonyme ET le cache de fichiers, que le noyau reprend avant tout OOM. La définition
 *  retenue est celle de `MemAvailable` : le cache de fichiers est disponible, borné par `libre`.
 *  Sonde du 2026-09-27, conteneur de la suite (cgroup v1) : limite 13 681 Mo, usage 1 719 Mo dont
 *  cache 1 630 Mo (`active_file` 1 149, `inactive_file` 480) et rss 3 Mo ; `availableMemory`
 *  11 955 Mo, `freemem` 15 332 Mo. */
export function memoireDisponibleOctets(procCgroup, lire, { disponible, contrainte, libre, totale }) {
  if (!contrainte || contrainte >= totale) return disponible
  return Math.min(libre, disponible + cacheFichiersCgroup(procCgroup, lire))
}

/** Mesure système de `memoireDisponibleOctets`, en Mo. Couvre Linux (cgroup v1/v2) et Windows
 *  (libuv `ullAvailPhys`) ; macOS non mesuré (libuv s'y rabat sur les pages libres). */
const mesureMemoireDisponibleMo = () => {
  const lire = (f) => readFileSync(f, 'utf8')
  const procCgroup = (() => {
    try {
      return lire('/proc/self/cgroup')
    } catch {
      return ''
    }
  })()
  const nombres = {
    disponible: process.availableMemory(),
    contrainte: process.constrainedMemory(),
    libre: os.freemem(),
    totale: os.totalmem(),
  }
  return memoireDisponibleOctets(procCgroup, lire, nombres) / 2 ** 20
}

/** Mémoire disponible au lancement, en Mo. Même lecture que `coeurs` : `WFRP_TEST_MEMOIRE_MO` la
 *  FORCE. */
export function memoireDisponibleMo(env, mesure = mesureMemoireDisponibleMo) {
  return forceOuMesure(env.WFRP_TEST_MEMOIRE_MO, mesure)
}

/** Borne du vieil espace V8 d'un worker de la suite, en Mo (`--max-old-space-size`, posée par
 *  `vitest.config.ts`, vérifiée par `src/tas-des-workers.test.ts`). Paramètre de BANC, mesuré le
 *  2026-09-26 sur un conteneur de 4 cœurs et 15,7 Go, 3 workers (#1801) : sans borne, V8 taille le
 *  tas de chaque processus sur la machine (8 240 Mo par worker) ; à 2 048 Mo deux workers meurent
 *  (2 043 Mo vivants après compaction) ; à 3 072 Mo, suite en 339 s, pic système 11,8 Go,
 *  `worker perdu 0`. */
export const TAS_WORKER_MO = 3072

/** Taille d'une moitié du jeune espace V8 d'un worker de la suite, en Mo (`--max-semi-space-size`, posée par
 *  `vitest.config.ts`). Paramètre de BANC, mesuré le 2026-12-26 sur huit fichiers et 3 workers (#5041) : 638 s de
 *  processeur au défaut de V8, 612 s à 64 Mo, 610 s à 128 Mo. */
export const JEUNE_ESPACE_MO = 64

/** Délai d'un test Vitest, en ms (`testTimeout` de `vitest.config.ts`) : paramètre de
 *  BANC, deux fois le test au délai commun le plus lourd mesuré en CI (15,3 s le 2026-12-23, #5041 ; #1619) ; le
 *  contrat des tests ne change pas. */
export const DELAI_DE_TEST_MS = 30_000

/** Borne de durée d’un paquet Node, commune au plan estimé et au lancement réel. */
export const PLAFOND_PAQUET_NODE_MS = 30 * 60_000

/** Empreinte d'un worker Vitest par RÉGIME de lancement, en Mo : `suite` (la suite entière), `lot` (un lot de
 *  fichiers, `test:perimetre`). Paramètres de BANC du 2026-10-08, Vitest 5.0.3, Windows 16 cœurs, mémoire de
 *  travail des processus échantillonnée (#2497) ; empreinte = somme au pic / workers. `suite` : run s4, 2 workers,
 *  389 workers recyclés, somme au pic 4 680 Mo → 2 340 (pic transitoire d'UN worker 3 974). `lot` : runs a2
 *  (71 fichiers, 2 506 / 2 = 1 253) et b3 (6 fichiers lourds, 3 301 / 2 = 1 651) ; le lot prend le pic
 *  transitoire d'UN worker de b3, 1 973, comme marge. */
export const EMPREINTES_WORKER_MO = Object.freeze({ suite: 2340, lot: 1973 })

/** Portée du régime `lot` (`EMPREINTES_WORKER_MO`), en secondes de mur estimé du lancement Vitest : la durée du plus
 *  long lot mesuré, b3, 294,4 s à 2 workers (2026-10-08, #2497, c.6060346318). Le pic d'un worker croît avec la part de
 *  travail qu'il porte ; au-delà, l'empreinte du lot n'est pas mesurée. */
export const PORTEE_LOT_S = 294.4

/** RSS d'un processus Vitest parent, en Mo, réservée par processus Vitest lancé. Paramètre de BANC : deux
 *  runs de la suite du 2026-09-26, en mono : pic du parent 1 205 Mo (`NODE_OPTIONS`) et 1 462 Mo (config),
 *  maximum retenu ; run s4 du 2026-10-08 (`EMPREINTES_WORKER_MO`) : 1 434 Mo de mémoire de travail. */
export const PARENT_MO = 1462

/** Workers en deçà desquels le lanceur REFUSE (`MEMOIRE_INSUFFISANTE`, `capacite`) plutôt que de servir au-delà
 *  de la mémoire, dès que les cœurs les permettent : sous `isolate:false`, UN worker reçoit tous les fichiers d'un
 *  environnement en une requête (`groupSpecs` de Vitest). Mesuré sur la
 *  suite le 2026-10-08 (#2497) : 5 414 Mo pour ce worker seul, 6,2 Go pour l'arbre, contre 5,65 Go à 2 workers. */
export const MINIMUM_WORKERS = 2

/** Admission d'un lancement `node --test`, en OCTETS : `disponibleOctets` mesurés, `profils` (`{ fichier, picOctets }`)
 *  dont le plus gros pic dimensionne (`fichierDimensionnant`), `parentOctets` du parent. Refus `MEMOIRE_INSUFFISANTE`
 *  seulement quand `parentOctets + pic` (`minimumOctets`) dépasse le disponible ; l'objectif `objectifOctets` (#2603)
 *  ne borne que la `concurrence`, jamais sous 1, que bornent aussi `cpus` et `nombre` (fichiers lancés). */
export function admissionNode(cpus, disponibleOctets, { profils = [], parentOctets = 0, objectifOctets = 2.5 * 2 ** 30, nombre = profils.length } = {}) {
  const dimensionnant = profils
    .filter((p) => Number.isSafeInteger(p?.picOctets) && p.picOctets > 0)
    .reduce((a, b) => !a || b.picOctets > a.picOctets ? b : a, null)
  const picOctets = dimensionnant?.picOctets ?? 0
  const budgetOctets = Math.min(disponibleOctets, objectifOctets)
  const minimumOctets = parentOctets + picOctets
  const refus = minimumOctets > disponibleOctets ? 'MEMOIRE_INSUFFISANTE' : null
  const concurrence = refus ? 0 : Math.max(1, Math.min(nombre, cpus, picOctets ? Math.floor((budgetOctets - parentOctets) / picOctets) : nombre))
  return { concurrence, budgetOctets, minimumOctets, parentOctets, picOctets, fichierDimensionnant: dimensionnant?.fichier, refus }
}

/** Capacité de Vitest : un parent et des workers bornés par les cœurs et la mémoire disponible.
 *  Sous le minimum requis par le régime et le nombre de fichiers, l’admission est refusée. */
export function capacite(cpus, memoireMo, regime, fichiers = Infinity) {
  if (!Object.hasOwn(EMPREINTES_WORKER_MO, regime))
    throw new Error(`régime de lancement inconnu : « ${regime} » — attendu ${Object.keys(EMPREINTES_WORKER_MO).join(' | ')}`)
  const empreinteMo = EMPREINTES_WORKER_MO[regime]
  const portes = Math.floor((memoireMo - PARENT_MO) / empreinteMo)
  const servis = Math.min(cpus, 1 + Math.max(0, portes))
  const minimumMo = PARENT_MO + Math.min(MINIMUM_WORKERS, maxWorkersMono(cpus), fichiers) * empreinteMo
  return {
    refus: memoireMo < minimumMo ? 'MEMOIRE_INSUFFISANTE' : null,
    minimumMo,
    cpus,
    memoireMo,
    regime,
    empreinteMo,
    servis,
    portes,
    parents: 1,
    borne: servis < cpus ? 'mémoire' : 'cœurs',
  }
}

/** La capacité servie par le lanceur sous l'environnement `env`, le régime `regime` et les `fichiers` lancés : `capacite`
 *  des cœurs (`coeurs`, mesure `os.availableParallelism`) et de la mémoire disponible (`memoireDisponibleMo`). Lue par
 *  `run.mjs` et par l'estimation du mur de `perimetre.mjs`. */
export const capaciteDuLanceur = (env, regime, fichiers) =>
  capacite(coeurs(env, () => os.availableParallelism()), memoireDisponibleMo(env), regime, fichiers)

/** Le nom d'un argument de l'argv, sans sa valeur `=…`. PURE. */
const nomDuDrapeau = (a) => a.split('=')[0]

/** Drapeau du lanceur qui nomme le régime (`EMPREINTES_WORKER_MO`), `--regime=<r>` ; jamais transmis à Vitest. */
export const DRAPEAU_REGIME = '--regime'

/** Le régime demandé par l'argv du lanceur et l'argv SANS lui : `suite` par défaut, `{ refus }` nommé pour une
 *  valeur inconnue ou une forme sans `=`. */
export function regimeDeArgv(argv) {
  const demandes = argv.filter((a) => nomDuDrapeau(a) === DRAPEAU_REGIME)
  const reste = argv.filter((a) => nomDuDrapeau(a) !== DRAPEAU_REGIME)
  const attendu = `attendu ${DRAPEAU_REGIME}=${Object.keys(EMPREINTES_WORKER_MO).join('|')}`
  if (demandes.length > 1) return { refus: `${DRAPEAU_REGIME} donné ${demandes.length} fois (${demandes.join(', ')}) — ${attendu}` }
  if (!demandes.length) return { regime: 'suite', argv: reste }
  const regime = demandes[0].slice(DRAPEAU_REGIME.length + 1)
  if (!demandes[0].includes('=') || !Object.hasOwn(EMPREINTES_WORKER_MO, regime))
    return { refus: `régime de lancement inconnu : « ${demandes[0]} » — ${attendu}` }
  return { regime, argv: reste }
}

/** Drapeaux dont la sémantique est globale à UN processus : rapport unique (`--coverage`,
 *  `--outputFile`), sortie machine que le préfixage `[node] `/`[jsdom] ` rendrait illisible
 *  (`--reporter`, `--mergeReports` — cac accepte aussi la graphie `--merge-reports`), racine ou
 *  configuration qui entrent en conflit avec celles des configs générées (`--config`/`-c`,
 *  `--root`/`-r`, `--workspace`), modes hors lancement unique (`--shard`, `--ui`, `--watch`/`-w`). */
export const DRAPEAUX_MONO = [
  '--config', '-c', '--workspace', '--coverage', '--shard', '--ui', '--watch', '-w',
  '--outputFile', '--reporter', '--mergeReports', '--merge-reports', '--root', '-r',
]

/** Sépare les arguments passés après `npm test --` : positionnels vs drapeaux. Un positionnel ne
 *  devient un FILTRE de routage que s'il est un chemin existant (`estChemin`) ; tout autre token
 *  (valeur de drapeau, motif de `-t`, nombre) ne route rien. Aucun argument n'est consommé ici :
 *  l'argv de l'appelant part intact dans l'enfant. */
export function separerArguments(argv, estChemin = () => true) {
  const filtres = []
  let mono = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('-')) {
      const nom = nomDuDrapeau(a)
      if (DRAPEAUX_MONO.includes(nom)) mono = true
      // Forme séparée `--reporter json` : la valeur suit et n'est pas un positionnel.
      if (!a.includes('=') && argv[i + 1] && !argv[i + 1].startsWith('-') && VALEUR_ATTENDUE.includes(nom)) i++
    } else if (estChemin(a)) filtres.push(a)
  }
  return { filtres, mono }
}

/** Fichiers lancés par les `filtres` de `separerArguments` quand chacun nomme un fichier (`estFichier`) : leur
 *  compte ; sinon (aucun filtre, un dossier) `Infinity`, la suite ou un dossier entier. PURE. */
export const fichiersNommes = (filtres, estFichier) =>
  filtres.length && filtres.every(estFichier) ? filtres.length : Infinity

const VALEUR_ATTENDUE = [
  '--config', '-c', '--workspace', '--reporter', '--outputFile', '--testNamePattern', '-t',
  '--pool', '--environment', '--mode', '--shard', '--root', '-r', '--dir', '--project',
]

/** Plafond de workers que l'appelant demande dans `argv`, sous les deux graphies que cac accepte, `--maxWorkers`
 *  et `--max-workers`, jointe (`=`) ou séparée (`camelcase` et `camelcaseOptionName` de cac) :
 *  `{ argv, maxWorkers }`, l'argv privé de ce seul drapeau, `maxWorkers` à `null` sans demande. Une demande répétée
 *  rend `{ refus: 'MAX_WORKERS_DUPLIQUE' }`, une valeur non entière ou inférieure à 1 `{ refus: 'MAX_WORKERS_INVALIDE' }`. */
export function demandeWorkers(argv) {
  const reste = []
  let maxWorkers = null
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!/^--max-?workers(?:=|$)/i.test(a)) { reste.push(a); continue }
    if (maxWorkers !== null) return { refus: 'MAX_WORKERS_DUPLIQUE' }
    const valeur = a.includes('=') ? a.slice(a.indexOf('=') + 1) : argv[++i]
    const n = Number(valeur)
    if (!Number.isInteger(n) || n < 1) return { refus: 'MAX_WORKERS_INVALIDE' }
    maxWorkers = n
  }
  return { argv: reste, maxWorkers }
}

/** Une entrée d'`include` est un GLOB : un chemin porteur de métacaractère ne peut pas être
 *  recopié tel quel dans la config générée sans risquer d'être perdu des deux côtés. */
export function cheminsGlobSuspects(chemins) {
  return chemins.filter((c) => /[*?[\]{}()!]/.test(c))
}

/** Plafond de workers du lancement mono-processus : `min(4, cœurs − 1)`, plancher 1 — le lanceur
 *  occupe un cœur. La CI publique à 4 vCPU a relevé 14,9 Go / 15,6 Go (96 %) de mémoire système
 *  avec 4 workers ([diag] du run 33458711078, #1619).  */
export const maxWorkersMono = (cpus) => Math.max(1, Math.min(4, cpus - 1))

/** Plafond à injecter devant l'argv de l'appelant : `maxWorkersMono(cpus)`, abaissé à la demande de l'appelant
 *  (`demandeWorkers`, qui replie les deux graphies que cac accepte, `--maxWorkers` et `--max-workers` :
 *  `camelcase` et `camelcaseOptionName` de cac). Une demande refusée lève. */
export function bornesWorkers(argv, cpus, demande = demandeWorkers(argv)) {
  if (demande.refus) throw new Error(demande.refus)
  return [`--maxWorkers=${Math.min(maxWorkersMono(cpus), demande.maxWorkers ?? Infinity)}`]
}

/** Environnement des processus Vitest : sortie SANS séquence ANSI. `FORCE_COLOR` est SUPPRIMÉ, pas
 *  mis à `'0'` — tinyrainbow teste la PRÉSENCE de la variable (44 séquences ANSI subsistaient avec
 *  `FORCE_COLOR=0`, mesuré 2026-08-30), et Node avertit deux fois par processus quand `NO_COLOR` et
 *  `FORCE_COLOR` cohabitent. */
export function envEnfant(env) {
  const sortie = { ...env }
  for (const cle of Object.keys(sortie)) if (/^force_color$/i.test(cle)) delete sortie[cle]
  sortie.NO_COLOR = '1'
  return sortie
}

/** Ligne de bilan du reporter Vitest (`Test Files  1 passed (1)`, `Tests  7 passed (7)`). */
export function porteBilan(ligne) {
  return /^\s*(?:Test Files|Tests)\s+\S/.test(ligne)
}

/** En-tête de la capture, écrit AVANT le lancement : le fichier n'est jamais vide, même si le run
 *  est tué (timeout, coupure). */
export function enteteCapture({ commande, pid, cwd, date }) {
  return [
    `# commande : ${commande}`,
    `# date : ${date.toISOString()}`,
    `# pid : ${pid}`,
    `# cwd : ${cwd}`,
    '',
    '',
  ].join('\n')
}

/** Résumé final. Un échec SANS bilan Vitest (aucune ligne `Test Files`/`Tests`) rend la cause
 *  BRUTE plutôt qu'un résumé vide ; le chemin de la capture est la dernière ligne. */
export function resumeLancement({ statut, bilan, queue, capture }) {
  const lignes = []
  if (statut !== 0 && !bilan) {
    lignes.push(`[test] ÉCHEC (code ${statut}) sans bilan Vitest — cause brute :`)
    for (const ligne of queue) lignes.push(ligne)
  }
  lignes.push(`capture : ${capture}`)
  return lignes.join('\n') + '\n'
}

// Messages de détresse de Vitest, comptés au fil de la sortie.
export const SENTINELLES = [
  ['test expiré', /Test timed out in \d+ms/],
  ['worker perdu', /worker exited unexpectedly|JS heap out of memory/i],
]

/** Tas utilisé d'un worker en fin de fichier, en Mo — fragment VERBATIM du reporter sous
 *  `logHeapUsage` (`BaseReporter.getModuleLog` de Vitest). */
export const TAS_UTILISE = /(\d+) MB heap used/

/** Le fichier dont Vitest rend le verdict et sa durée en ms, sur la ligne de module du même reporter. */
export const FICHIER_RENDU = new RegExp(String.raw`[✓❯×↓] (\S+${SUFFIXE_SUITE}) \([^)]*\) (\d+)ms(?: |$)`)

/** Silence de Vitest, en ms, au-delà duquel une partie de la suite s'arrête en nommant ses fichiers sans verdict : le
 *  double du fichier le plus long de `TETE_DE_LA_SUITE`. Paramètre maison (#5041). */
export const SILENCE_MAX_MS = 600_000

/** Part de `TAS_WORKER_MO` dont le bloc `[diag]` alerte. Paramètre maison. */
const SEUIL_ALERTE_TAS = 0.85

/** Compte, par libellé, les lignes portant chaque sentinelle. Une ligne peut en porter plusieurs. */
export function compterSentinelles(lignes) {
  const compte = Object.fromEntries(SENTINELLES.map(([libelle]) => [libelle, 0]))
  for (const ligne of lignes) {
    for (const [libelle, motif] of SENTINELLES) if (motif.test(ligne)) compte[libelle]++
  }
  return compte
}

/** Diagnostic de la capacité, de la pression mémoire et des sentinelles observées dans la sortie. */
export function bilanDiagnostic(
  compte,
  { capacite, memGo, memMaxGo, rssMaxMo, secondes, maxWorkers, tasMaxMo },
) {
  const { cpus, memoireMo, regime, empreinteMo, servis, portes, parents } = capacite
  const pourcent = memGo > 0 ? Math.round((memMaxGo / memGo) * 100) : 0
  const comptes = SENTINELLES.map(([libelle]) => `${libelle} ${compte[libelle] ?? 0}`).join(' · ')
  const borne = capacite.borne === 'cœurs' ? 'cœurs' : `${capacite.borne} (${servis} cœurs servis)`
  const porte = capacite.refus ? 'refus ' + capacite.refus + ' (minimum ' + capacite.minimumMo + ' Mo)'
    : `${portes} worker${portes > 1 ? 's' : ''} porté${portes > 1 ? 's' : ''}`
  const tasPourcent = tasMaxMo === null ? 0 : Math.round((tasMaxMo / TAS_WORKER_MO) * 100)
  const tas =
    tasMaxMo === null
      ? `non relevé / ${TAS_WORKER_MO} Mo`
      : `${tasMaxMo} Mo / ${TAS_WORKER_MO} Mo (${tasPourcent} %)` +
        (tasMaxMo >= SEUIL_ALERTE_TAS * TAS_WORKER_MO ? ` · ALERTE ≥ ${Math.round(SEUIL_ALERTE_TAS * 100)} %` : '')
  return [
    `[diag] machine : ${cpus} cœurs · ${memGo.toFixed(1)} Go · disponible ${(memoireMo / 2 ** 10).toFixed(1)} Go` +
      ` → régime ${regime} (${empreinteMo} Mo par worker) · ${porte} · réserve de ${parents} parent${parents > 1 ? 's' : ''} · borné par ${borne}` +
      ` · maxWorkers=${maxWorkers}`,
    `[diag] mémoire système max : ${memMaxGo.toFixed(1)} Go / ${memGo.toFixed(1)} Go (${pourcent} %)` +
      ` · rss lanceur max ${Math.round(rssMaxMo)} Mo · fenêtre ${secondes.toFixed(1)} s`,
    `[diag] sentinelles : ${comptes}`,
    `[diag] tas max d'un worker : ${tas}`,
    '',
  ].join('\n')
}

/** Drapeaux de Vitest qui RESTREIGNENT ce qui est joué : sous l'un d'eux, un vert ne dit rien de la
 *  suite entière. `--bail` n'en est pas : il ARRÊTE au premier rouge, donc un run VERT sous `--bail`
 *  a tout joué. */
export const DRAPEAUX_RESTRICTIFS = [
  '--changed',
  '-t',
  '--testNamePattern',
  '--shard',
  '--project',
  '--dir',
  '--related',
  '--exclude',
]

/** Variable d'environnement qui demande UNE partie de la suite, `i/K` — posée par le job matrice
 *  `suite` de `.github/workflows/ci.yml`. */
export const VARIABLE_PARTIE = 'WFRP_TEST_PARTIE'

/** La variable de la ZONE du push (#5037 L2, `zoneDuDiff`) : sous une partie, la tranche se prend dans la sélection de
 *  la zone (`selectionDeLaZone`, scripts/test/selectionDeZone.mjs) ; absente ou vide, dans la suite entière. */
export const VARIABLE_ZONE = 'WFRP_TEST_ZONE'

/** Partie demandée : `null` quand la variable est ABSENTE, `{ i, k }` pour `i/K` avec 1 ≤ i ≤ K, sinon
 *  `{ refus }` nommé. Une valeur vide est MAL FORMÉE, jamais absente. */
export function partieDe(valeur) {
  if (valeur === undefined) return null
  const m = /^([1-9]\d*)\/([1-9]\d*)$/.exec(valeur)
  if (m && Number(m[1]) <= Number(m[2])) return { i: Number(m[1]), k: Number(m[2]) }
  return { refus: `${VARIABLE_PARTIE} mal formée : « ${valeur} » — attendu i/K, deux entiers avec 1 ≤ i ≤ K` }
}

/** Refus de jouer une partie sous ces arguments, ou `null`. Une partie est COMPLÈTE sur sa tranche :
 *  aucun filtre de fichier ni drapeau restrictif (`DRAPEAUX_RESTRICTIFS`), aucun régime (`DRAPEAU_REGIME`) —
 *  elle joue la suite —, et aucun drapeau global à un seul processus (`DRAPEAUX_MONO`), dont la config ou la
 *  racine contrediraient celle de la tranche. */
export function refusDePartie({ filtres, argv }) {
  if (filtres.length)
    return `${VARIABLE_PARTIE} combinée à un filtre de fichier (${filtres.join(', ')}) : une partie se joue sur sa tranche ENTIÈRE`
  const restrictif = argv.find((a) => DRAPEAUX_RESTRICTIFS.includes(nomDuDrapeau(a)))
  if (restrictif) return `${VARIABLE_PARTIE} combinée au drapeau restrictif ${restrictif} : une partie se joue sur sa tranche ENTIÈRE`
  const regime = argv.find((a) => nomDuDrapeau(a) === DRAPEAU_REGIME)
  if (regime) return `${VARIABLE_PARTIE} combinée à ${regime} : une partie joue la suite, sous le régime \`suite\``
  const global = argv.find((a) => a.startsWith('-') && DRAPEAUX_MONO.includes(nomDuDrapeau(a)))
  if (global) return `${VARIABLE_PARTIE} combinée au drapeau ${global}, global à un seul processus Vitest : la tranche porte sa propre config`
  return null
}

/** Partie (1..K) d'un fichier de test : empreinte SHA-1 de son chemin relatif POSIX, modulo K. Elle ne
 *  dépend que de CE chemin : un fichier ajouté n'en déplace aucun autre, quand une tranche contiguë de
 *  la liste triée déplacerait ses frontières. */
export function partieDuFichier(chemin, k) {
  return (createHash('sha1').update(chemin).digest().readUInt32BE(0) % k) + 1
}

const parUniteDeCode = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** Empreinte d'une liste de chemins TRIÉE : 12 hex de son SHA-1. */
const empreinteDe = (chemins) => createHash('sha1').update(chemins.join('\n')).digest('hex').slice(0, 12)

/** Tête de la suite : chemin → durée en ms des fichiers mesurés à 10 s ou plus, lignes de module du reporter Vitest des
 *  jobs `suite` de la PR #7935 (2026-12-26), chacune divisée par la lenteur de sa machine (`jugerLeTravail`).
 *  Paramètre de BANC (#5037).
 *  Committée, jamais rapatriée au moment de trancher : les K jobs tranchent la même partition.
 *  Une durée périmée ne coûte que de l'équilibre ; elle se relève au mémo `durees-ci.json` (`rapatrierDureesCi`). */
export const TETE_DE_LA_SUITE = Object.freeze({
  'src/compendium-field-editability-guard.test.ts': 470_924,
  'projets/malepierre/suites/bataille-en-ligne.test.ts': 269_220,
  'projets/malepierre/suites/captifs-en-ligne.test.ts': 264_301,
  'projets/ubersreik/suites/visite.test.ts': 248_168,
  'projets/malepierre/suites/page.test.ts': 240_917,
  'src/scene-field-editability-guard.test.ts': 220_651,
  'src/carte-field-editability-guard.test.ts': 193_772,
  'projets/malepierre/suites/partie-de-la-bande.test.ts': 182_700,
  'projets/malepierre/suites/recette.test.ts': 175_334,
  'src/scenes/villes/interieurs-1.test.ts': 169_222,
  'src/data/field-consumers.test.ts': 165_000,
  'src/scenes/villes/interieurs-3.test.ts': 164_135,
  'projets/malepierre/suites/bataille-entre-joueurs.test.ts': 155_662,
  'src/narratif-field-editability-guard.test.ts': 145_807,
  'src/scenes/villes/interieurs-4.test.ts': 144_674,
  'src/scenes/villes/interieurs-2.test.ts': 137_854,
  'projets/lustrie/suites/carrieres.test.ts': 135_000,
  'projets/ubersreik/suites/joueur.test.ts': 117_281,
  'projets/malepierre/suites/fins-en-ligne.test.ts': 116_813,
  'projets/lustrie/suites/cycle.test.ts': 109_450,
  'projets/malepierre/suites/factions.test.ts': 106_231,
  'hotes/godot/asset/tenue.hors-store.test.ts': 100_754,
  'projets/malepierre/suites/campagne.test.ts': 99_994,
  'projets/atelier-pnj/suites/rencontres.test.ts': 94_734,
  'projets/malepierre/suites/en-ligne.test.ts': 90_259,
  'src/noyau/creation/variante.hors-store.test.ts': 89_770,
  'src/analyse-retention-guard.test.ts': 88_855,
  'projets/lustrie/suites/premiere-heure.test.ts': 84_905,
  'projets/malepierre/suites/affaires-en-ligne.test.ts': 84_626,
  'src/data/structures-contrat.test.ts': 83_629,
  'projets/roguelite/src/jeu/recrues.test.ts': 82_270,
  'projets/chroniques/suites/bandits.test.ts': 79_713,
  'projets/roguelite/src/jeu/progression.test.ts': 75_565,
  'projets/malepierre/suites/bande-a-l-ecran.test.ts': 71_579,
  'projets/jeu-de-role/suites/bundled-projects.test.ts': 71_401,
  'hotes/godot/pont/compendium.hors-store.test.ts': 68_498,
  'src/eslint-ordre-total-et-purete.test.ts': 68_326,
  'hotes/godot/construire.hors-store.test.ts': 67_639,
  'projets/chroniques/suites/places-fortes.test.ts': 66_103,
  'projets/ubersreik/suites/recette.test.ts': 65_692,
  'projets/atelier-pnj/suites/pose.test.ts': 64_324,
  'projets/chroniques/suites/recette.test.ts': 64_150,
  'projets/ubersreik/suites/primes.test.ts': 64_003,
  'projets/ubersreik/suites/duche.test.ts': 60_380,
  'src/noyau/creation/ficheDesChoixSeuls.test.ts': 59_505,
  'projets/ubersreik/suites/chef-de-gang.test.ts': 59_224,
  'projets/lustrie/suites/skeggi.test.ts': 56_275,
  'hotes/godot/vivant.hors-store.test.ts': 56_043,
  'src/hote/tour.hors-store.test.ts': 54_928,
  'projets/chroniques/suites/joueur.test.ts': 54_750,
  'projets/atelier-pnj/suites/parite.test.ts': 54_070,
  'src/noyau/roll-seam-exclusivity-guard.test.ts': 53_614,
  'projets/chroniques/suites/runes.test.ts': 52_627,
  'hotes/texte/serveur.hors-store.test.ts': 52_557,
  'src/point-d-entree-guard.test.ts': 50_056,
  'projets/malepierre/suites/services.test.ts': 48_704,
  'src/hote/bandes-en-ligne.hors-store.test.ts': 47_715,
  'src/noyau/monde/planDuNiveau.hors-store.test.ts': 47_469,
  'src/noyau/table-de-sites-du-projet.hors-store.test.ts': 46_470,
  'src/oversize-search-blindspot.test.ts': 45_062,
  'projets/atelier-pnj/suites/gabarits.test.ts': 43_447,
  'projets/malepierre/suites/fondation.test.ts': 43_085,
  'src/noyau/ia-se-sert-des-sorts-4e-3.hors-store.test.ts': 43_067,
  'projets/ubersreik/suites/don.test.ts': 43_000,
  'src/data/atelierDuCodex.test.ts': 40_581,
  'src/noyau/sea-voyage-flow.hors-store.test.ts': 40_580,
  'projets/atelier-pnj/suites/gestes-des-rencontres.test.ts': 40_471,
  'projets/roguelite/src/jeu/rencontres.test.ts': 39_886,
  'projets/chroniques/suites/primes.test.ts': 39_058,
  'hotes/godot/pont/invite.hors-store.test.ts': 38_158,
  'projets/lustrie/suites/joueur.test.ts': 37_990,
  'projets/chroniques/suites/gangs.test.ts': 37_156,
  'hotes/texte/exploration.hors-store.test.ts': 34_903,
  'src/coupe-au-caractere-guard.test.ts': 34_276,
  'hotes/pions/solDuCombatEnVille.test.ts': 33_243,
  'src/data/seam-ecriture-guard.test.ts': 33_038,
  'projets/roguelite/src/jeu/relais.test.ts': 32_524,
  'projets/atelier-pnj/suites/divinite.test.ts': 32_034,
  'projets/lustrie/suites/accueil.test.ts': 31_784,
  'src/noyau/ia-se-sert-des-sorts-4e-1.hors-store.test.ts': 31_598,
  'projets/atelier-pnj/suites/page.test.ts': 31_533,
  'src/noyau/ia-se-sert-des-sorts-5e-toutes-regles-1.hors-store.test.ts': 31_457,
  'projets/roguelite/src/jeu/forge.test.ts': 30_768,
  'projets/lustrie/suites/asservissement.test.ts': 30_694,
  'src/noyau/commande-d-artefact.hors-store.test.ts': 30_568,
  'projets/malepierre/suites/bataille-pions.test.ts': 30_539,
  'projets/ubersreik/suites/gangs.test.ts': 30_411,
  'src/label-logic-guard.test.ts': 30_124,
  'src/noyau/combat/vdm-marque-arcanique.hors-store.test.ts': 29_831,
  'src/noyau/ia-se-sert-des-sorts-4e-2.hors-store.test.ts': 29_744,
  'hotes/pions/ecranDeCombatEnVille.test.ts': 29_487,
  'src/noyau/monde/volume/matieres-en-donnee.test.ts': 29_471,
  'projets/atelier-pnj/suites/creation.test.ts': 29_286,
  'src/noyau/ia-se-sert-des-sorts-5e-2.hors-store.test.ts': 29_199,
  'projets/atelier-pnj/suites/rencontre.test.ts': 29_002,
  'projets/ubersreik/suites/postes.test.ts': 28_987,
  'src/noyau/interlude-catalogue.hors-store.test.ts': 28_843,
  'src/noyau/ameliorer-un-familier.hors-store.test.ts': 28_521,
  'projets/lustrie/suites/ouverture.test.ts': 28_441,
  'src/data/bibliotheque-sous-catalogue.test.ts': 28_401,
  'src/noyau/vehicule-attele.hors-store.test.ts': 28_320,
  'src/noyau/combat-entier-du-deplacement-libre.hors-store.test.ts': 27_983,
  'src/noyau/ia-se-sert-des-sorts-5e-toutes-regles-2.hors-store.test.ts': 27_724,
  'src/hote/camp-adverse.hors-store.test.ts': 27_317,
  'hotes/godot/pont/editeur.hors-store.test.ts': 27_200,
  'src/noyau/ia-se-sert-des-manoeuvres-4e-2.hors-store.test.ts': 26_759,
  'src/noyau/ia-se-sert-des-sorts-4e-toutes-regles-2.hors-store.test.ts': 26_402,
  'src/hote/coop/suite-de-tour-coop.hors-store.test.ts': 26_391,
  'src/noyau/interlude-prejet.hors-store.test.ts': 26_240,
  'projets/malepierre/suites/francs-tireurs.test.ts': 25_974,
  'src/noyau/entrainement.hors-store.test.ts': 25_931,
  'src/noyau/ia-se-sert-des-sorts-4e-toutes-regles-1.hors-store.test.ts': 25_871,
  'src/noyau/possessions-du-joueur.hors-store.test.ts': 25_751,
  'projets/lustrie/suites/gardes.test.ts': 25_643,
  'src/noyau/ia-se-sert-des-sorts-5e-3.hors-store.test.ts': 25_563,
  'projets/roguelite/src/jeu/butin.test.ts': 25_533,
  'projets/ubersreik/suites/page.test.ts': 25_510,
  'projets/ubersreik/suites/familier.test.ts': 25_043,
  'hotes/pions/ecranDeCombatVivant.test.ts': 24_663,
  'projets/lustrie/suites/skeggi-page.test.ts': 24_374,
  'src/noyau/ia-se-sert-des-sorts-5e-1.hors-store.test.ts': 24_070,
  'src/noyau/ia-se-sert-des-manoeuvres-4e-1.hors-store.test.ts': 23_986,
  'projets/atelier-pnj/suites/brouillon.test.ts': 23_480,
  'src/noyau/monde/bati/bati.test.ts': 23_451,
  'projets/roguelite/src/jeu/soins-en-route.test.ts': 23_138,
  'projets/atelier-pnj/suites/lignes-de-carriere.test.ts': 22_887,
  'hotes/godot/asset/element.hors-store.test.ts': 22_750,
  'projets/roguelite/src/jeu/camp-et-rencontre.test.ts': 22_442,
  'src/noyau/pilote-cascade.test.ts': 22_244,
  'projets/roguelite/src/jeu/salle-a-choix.test.ts': 22_163,
  'src/hote/ecran.hors-store.test.ts': 22_057,
  'src/noyau/creation/ficheDuBrouillon.test.ts': 22_012,
  'src/data/schemas/grammaire/prose-nommee.test.ts': 21_902,
  'projets/malepierre/suites/apercus.test.ts': 21_821,
  'src/noyau/ambitions.hors-store.test.ts': 21_812,
  'projets/chroniques/suites/page.test.ts': 21_783,
  'src/noyau/tour-a-la-semaine.hors-store.test.ts': 21_671,
  'hotes/godot/pont/vues-figees.hors-store.test.ts': 21_571,
  'src/noyau/tuteur-a-la-porte.hors-store.test.ts': 21_533,
  'src/noyau/tir-rapide-combats-complets.hors-store.test.ts': 21_450,
  'src/data/generic-domain-import-guard.test.ts': 21_427,
  'projets/roguelite/src/jeu/creation5e.test.ts': 21_155,
  'src/noyau/interlude-abordabilite.hors-store.test.ts': 21_114,
  'scripts/personnage-3d/base/sources.test.ts': 21_050,
  'projets/chroniques/suites/mine.test.ts': 20_799,
  'hotes/godot/pont/vision.hors-store.test.ts': 20_526,
  'src/noyau/benefices-de-l-interlude.hors-store.test.ts': 20_323,
  'src/hote/signalement.hors-store.test.ts': 20_292,
  'src/noyau/tour-de-campagne.hors-store.test.ts': 20_125,
  'src/hote/elfes-noirs-au-combat.hors-store.test.ts': 19_933,
  'projets/lustrie/suites/skeggi-carte.test.ts': 19_916,
  'src/noyau/ids-du-monde.hors-store.test.ts': 19_750,
  'hotes/pions/portesDuCombatEnVille.test.ts': 19_500,
  'scripts/map/check.test.ts': 19_377,
  'projets/chroniques/suites/prisonniers.test.ts': 19_146,
  'projets/chroniques/suites/gouverner.test.ts': 18_834,
  'projets/roguelite/src/ui/combat-de-salle.test.ts': 18_670,
  'src/noyau/ia-se-sert-des-gestes-offerts-4e-1.hors-store.test.ts': 18_510,
  'src/noyau/creation/creationEnCours.hors-store.test.ts': 18_499,
  'src/data/index-vivant-guard.test.ts': 18_476,
  'projets/jeu-de-role/suites/bornes-texte.hors-store.test.ts': 18_292,
  'src/livres-recopies-guard.test.ts': 18_184,
  'src/graphies-d-hote-guard.test.ts': 18_070,
  'src/noyau/melee-enchainements-sans-gel.hors-store.test.ts': 17_929,
  'projets/chroniques/suites/tenir.test.ts': 17_822,
  'src/noyau/incantation-du-familier.hors-store.test.ts': 17_661,
  'src/noyau/des-du-plan.hors-store.test.ts': 17_125,
  'src/noyau/ia-se-sert-des-gestes-5e-toutes-regles-1.hors-store.test.ts': 17_067,
  'hotes/godot/asset/asset.hors-store.test.ts': 16_997,
  'projets/lustrie/suites/tranche.test.ts': 16_997,
  'src/hote/creation.hors-store.test.ts': 16_931,
  'src/noyau/poursuite-du-combat.hors-store.test.ts': 16_872,
  'src/data/atelierDuCodex-references-qualifiees.test.ts': 16_664,
  'src/noyau/tanks-du-catalogue.hors-store.test.ts': 16_470,
  'src/data/regles-adresses-prouvees.test.ts': 16_166,
  'src/noyau/tablesDuJeu.hors-store.test.ts': 15_987,
  'projets/lustrie/suites/carte.test.ts': 15_885,
  'projets/lustrie/suites/primes.test.ts': 15_826,
  'src/hote/rencontre.hors-store.test.ts': 15_785,
  'src/data/schemas/refus-en-francais.test.ts': 15_731,
  'projets/jeu-de-role/suites/dialogue-jamais-ouvert.test.ts': 15_169,
  'hotes/godot/pont/rapides.hors-store.test.ts': 15_161,
  'src/noyau/entreprises.hors-store.test.ts': 15_023,
  'src/noyau/appareil-au-combat.hors-store.test.ts': 14_969,
  'projets/roguelite/src/noyau/combat.test.ts': 14_941,
  'src/noyau/creation-d-artefact.hors-store.test.ts': 14_873,
  'projets/roguelite/src/jeu/corruption-maladies.test.ts': 14_870,
  'projets/lustrie/suites/hote-texte.test.ts': 14_768,
  'projets/atelier-pnj/suites/quel-pnj.test.ts': 14_667,
  'hotes/godot/servir.hors-store.test.ts': 14_516,
  'src/hote/brouillonEcrit.hors-store.test.ts': 14_356,
  'hotes/pions/galerieDesDecors.test.ts': 14_301,
  'hotes/godot/pont/route.hors-store.test.ts': 14_260,
  'projets/roguelite/src/jeu/chances-du-de.test.ts': 14_196,
  'src/decision-du-test-guard.test.ts': 14_118,
  'src/noyau/expedition-accompagnee.hors-store.test.ts': 14_084,
  'src/noyau/chefs.hors-store.test.ts': 14_022,
  'src/data/schemas/source/texte-d-adresse.test.ts': 14_008,
  'src/noyau/ia-se-sert-des-manoeuvres-5e-toutes-regles-1.hors-store.test.ts': 14_006,
  'projets/lustrie/suites/huatl.test.ts': 13_908,
  'src/noyau/colere-des-dieux-rangees.hors-store.test.ts': 13_884,
  'src/noyau/travel-flow.hors-store.test.ts': 13_766,
  'src/noyau/composant-d-ouvrage.hors-store.test.ts': 13_561,
  'src/hote/expert-consulte.hors-store.test.ts': 13_508,
  'src/data/schemas/grammaire/grammaire.test.ts': 13_452,
  'projets/roguelite/src/noyau/partie.test.ts': 13_405,
  'projets/chroniques/suites/partie.test.ts': 13_326,
  'projets/roguelite/src/ui/progression.test.ts': 13_307,
  'src/noyau/edition/session-sous-catalogue.test.ts': 13_072,
  'src/hote/roster.hors-store.test.ts': 13_028,
  'src/noyau/travauxDuLieu.hors-store.test.ts': 12_985,
  'src/hote/progression.hors-store.test.ts': 12_937,
  'src/data/structures-locales.test.ts': 12_900,
  'src/noyau/ia-se-sert-des-gestes-4e-toutes-regles-1.hors-store.test.ts': 12_899,
  'projets/roguelite/src/main.test.ts': 12_898,
  'src/comment-poison-guard.test.ts': 12_702,
  'src/noyau/armement-aa.hors-store.test.ts': 12_640,
  'hotes/texte/affaires-du-tour.hors-store.test.ts': 12_610,
  'projets/atelier-pnj/suites/statbloc.test.ts': 12_556,
  'projets/roguelite/src/jeu/rencontre-sans-impasse.hors-store.test.ts': 12_516,
  'src/data/atelierDuCodex-bibliotheque-candidate.test.ts': 12_506,
  'hotes/godot/pont/composition-du-contenu.hors-store.test.ts': 12_460,
  'hotes/godot/pont/echoppe.hors-store.test.ts': 12_346,
  'src/data/schemas/defs-scenes/effets.test.ts': 12_269,
  'projets/chroniques/suites/chronique.test.ts': 12_139,
  'projets/atelier-pnj/suites/rien-ne-se-perd.test.ts': 11_990,
  'projets/jeu-de-role/suites/noms-des-plans.hors-store.test.ts': 11_893,
  'src/noyau/partage-coutures.hors-store.test.ts': 11_874,
  'src/hote/combat.hors-store.test.ts': 11_826,
  'projets/roguelite/src/ui/etats.test.ts': 11_776,
  'src/noyau/decisions-du-monde.hors-store.test.ts': 11_685,
  'src/noyau/ia-se-sert-des-gestes-5e-1.hors-store.test.ts': 11_595,
  'hotes/texte/projection.hors-store.test.ts': 11_528,
  'src/hote/sol-du-tour.hors-store.test.ts': 11_490,
  'projets/ubersreik/suites/intrigue.test.ts': 11_483,
  'src/hote/butin-des-vaincus.hors-store.test.ts': 11_427,
  'projets/roguelite/src/ui/refus.test.ts': 11_421,
  'hotes/pions/elements.test.ts': 11_411,
  'src/noyau/obsessions-et-reves.hors-store.test.ts': 11_375,
  'src/noyau/chefsEtSolde.hors-store.test.ts': 11_336,
  'projets/roguelite/src/jeu/chances-du-socle.test.ts': 11_251,
  'projets/roguelite/src/ui/combat.test.ts': 11_234,
  'projets/jeu-de-role/suites/routes-et-rivage.test.ts': 11_143,
  'projets/lustrie/suites/cote.test.ts': 11_096,
  'hotes/pions/plateaux.test.ts': 10_965,
  'projets/lustrie/suites/sauvegarde.test.ts': 10_964,
  'src/data/refs-migrated.test.ts': 10_864,
  'src/noyau/ia-se-sert-des-gestes-4e-1.hors-store.test.ts': 10_850,
  'projets/atelier-pnj/suites/trois-lieux.test.ts': 10_844,
  'src/noyau/ia-se-sert-des-manoeuvres-4e-toutes-regles-1.hors-store.test.ts': 10_806,
  'src/noyau/planDeNavire.test.ts': 10_799,
  'src/noyau/creation/entree-au-niveau.hors-store.test.ts': 10_661,
  'projets/roguelite/src/jeu/rang-et-consigne.test.ts': 10_636,
  'src/noyau/codex/codex-talents-variantes.test.ts': 10_634,
  'src/noyau/bombes-aeriennes.hors-store.test.ts': 10_613,
  'hotes/godot/pont/voyage.hors-store.test.ts': 10_606,
  'projets/roguelite/src/ui/services.test.ts': 10_550,
  'src/noyau/interlude-catalog.hors-store.test.ts': 10_394,
  'projets/atelier-pnj/suites/bases.test.ts': 10_379,
  'hotes/godot/pont/cascade.hors-store.test.ts': 10_370,
  'src/noyau/trace-hors-de-vue.hors-store.test.ts': 10_053,
})

/** Les `elements` de la tête `tete`, du plus long au plus court, puis les autres dans leur ordre : le plus long fichier
 *  d'une tranche, parti le dernier, laisserait les autres workers sans travail (#5041). PURE. */
export function lourdsDAbord(elements, cheminDe, tete = TETE_DE_LA_SUITE) {
  const dureeDe = (element) => tete[cheminDe(element)] ?? 0
  return [...elements].sort((a, b) => dureeDe(b) - dureeDe(a))
}

/** Partie (1..K) de chaque fichier de `tete` (chemin → durée en ms) PRÉSENT dans `chemins` : du plus lourd au plus
 *  léger (égalité : ordre par unité de code), chacun vers la partie la moins chargée (égalité : le plus petit
 *  indice). Ne dépend que de `tete` et de la présence de ses clés. PURE. */
function partiesDeLaTete(chemins, k, tete) {
  const presents = new Set(chemins)
  const lourds = Object.entries(tete).filter(([c]) => presents.has(c)).sort(([a, x], [b, y]) => y - x || parUniteDeCode(a, b))
  const charges = Array(k).fill(0)
  const parties = new Map()
  for (const [chemin, ms] of lourds) {
    const j = charges.indexOf(Math.min(...charges))
    parties.set(chemin, j + 1)
    charges[j] += ms
  }
  return parties
}

/** Tranche de la partie `{ i, k }` : les fichiers de la tête `tete` que `partiesDeLaTete` donne à `i`, puis les
 *  autres chemins relatifs POSIX dont `partieDuFichier` vaut `i`, triés par unité de code, l'empreinte de cette
 *  tranche, et celle de la liste ENTIÈRE (`empreinteListe`), commune aux K parties d'une même énumération. */
export function trancher(chemins, { i, k }, tete = TETE_DE_LA_SUITE) {
  const parties = partiesDeLaTete(chemins, k, tete)
  const fichiers = chemins.filter((c) => (parties.get(c) ?? partieDuFichier(c, k)) === i).sort(parUniteDeCode)
  return { fichiers, empreinte: empreinteDe(fichiers), empreinteListe: empreinteDe([...chemins].sort(parUniteDeCode)) }
}

/** Travail admis pour la suite entière, en ms d'une machine de référence (celle de `TETE_DE_LA_SUITE`) : une partie en
 *  admet le K-ième. Mesuré à 208 min le 2026-12-26. Ne se relève que sur l'accord de l'utilisateur : une suite qui
 *  l'atteint s'allège (#5041). */
export const TRAVAIL_MAX_DE_LA_SUITE_MS = 225 * 60_000

/** Durée toujours admise d'un fichier, en ms de la même machine. Paramètre maison (#5041). */
const FICHIER_MAX_MS = 90_000

/** Multiple admis de sa durée de tête, passé `FICHIER_MAX_MS`. Au plus 1,57 sur 21 parties mesurées. Paramètre maison (#5041). */
const DERIVE_MAX = 2

/** Lenteur la plus forte qu'on prête à une machine de CI : au-delà, c'est la suite entière qui a ralenti. Au plus 1,62
 *  sur 21 parties mesurées. Paramètre maison (#5041). */
const LENTEUR_MAX = 1.75

const enMinutes = (ms) => `${(ms / 60_000).toFixed(1).replace('.', ',')} min`

/** Travail d'une partie de `k` : `durees` (chemin → ms) ramenées à la machine de référence par la médiane de leurs
 *  rapports à la tête. `refus` nomme ce qui dépasse et ce qui s'allège. PURE. */
export function jugerLeTravail(durees, k, tete = TETE_DE_LA_SUITE) {
  const rapports = Object.entries(durees).filter(([c]) => tete[c]).map(([c, ms]) => ms / tete[c]).sort((a, b) => a - b)
  const lenteur = Math.min(rapports[rapports.length >> 1] ?? LENTEUR_MAX, LENTEUR_MAX)
  const normales = Object.entries(durees).map(([c, ms]) => [c, ms / lenteur]).sort(([a, x], [b, y]) => y - x || parUniteDeCode(a, b))
  const travail = normales.reduce((total, [, ms]) => total + ms, 0)
  const admis = TRAVAIL_MAX_DE_LA_SUITE_MS / k
  const refus = normales
    .map(([c, ms]) => [c, ms, Math.max((tete[c] ?? 0) * DERIVE_MAX, FICHIER_MAX_MS)])
    .filter(([, ms, max]) => ms > max)
    .map(([c, ms, max]) => `${c} : ${enMinutes(ms)}, ${enMinutes(max)} admises. L’alléger ou le découper`)
  if (travail > admis)
    refus.push(`la partie : ${enMinutes(travail)} de travail, ${enMinutes(admis)} admises. Alléger ses fichiers les plus longs : ` +
      normales.slice(0, 5).map(([c, ms]) => `${c} (${enMinutes(ms)})`).join(', '))
  return { bilan: `${enMinutes(travail)} de travail sur ${enMinutes(admis)} admises, lenteur ${lenteur.toFixed(2)}`, refus }
}
