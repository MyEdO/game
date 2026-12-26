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
 *  jobs `suite` de la PR #7926 (2026-12-26), chacune divisée par la lenteur de sa machine (`jugerLeTravail`).
 *  Paramètre de BANC (#5037).
 *  Committée, jamais rapatriée au moment de trancher : les K jobs tranchent la même partition.
 *  Une durée périmée ne coûte que de l'équilibre ; elle se relève au mémo `durees-ci.json` (`rapatrierDureesCi`). */
export const TETE_DE_LA_SUITE = Object.freeze({
  'src/compendium-field-editability-guard.test.ts': 503_105,
  'projets/malepierre/suites/bataille-en-ligne.test.ts': 253_224,
  'projets/malepierre/suites/page.test.ts': 243_213,
  'projets/ubersreik/suites/visite.test.ts': 236_190,
  'projets/lustrie/suites/premiere-heure.test.ts': 228_918,
  'src/data/field-consumers.test.ts': 208_976,
  'src/scene-field-editability-guard.test.ts': 205_278,
  'src/scenes/villes/interieurs-1.test.ts': 197_776,
  'projets/malepierre/suites/recette.test.ts': 197_100,
  'src/carte-field-editability-guard.test.ts': 193_398,
  'projets/malepierre/suites/captifs-en-ligne.test.ts': 172_895,
  'src/scenes/villes/interieurs-2.test.ts': 172_710,
  'src/scenes/villes/interieurs-3.test.ts': 171_567,
  'projets/lustrie/suites/cycle.test.ts': 164_664,
  'src/scenes/villes/interieurs-4.test.ts': 152_916,
  'projets/malepierre/suites/bataille-entre-joueurs.test.ts': 149_112,
  'src/narratif-field-editability-guard.test.ts': 146_221,
  'projets/malepierre/suites/partie-de-la-bande.test.ts': 143_707,
  'hotes/godot/pont/compendium.hors-store.test.ts': 143_607,
  'projets/ubersreik/suites/joueur.test.ts': 124_375,
  'projets/lustrie/suites/joueur.test.ts': 119_422,
  'projets/malepierre/suites/factions.test.ts': 110_783,
  'projets/malepierre/suites/fins-en-ligne.test.ts': 108_974,
  'projets/lustrie/suites/carrieres.test.ts': 92_545,
  'projets/malepierre/suites/en-ligne.test.ts': 92_277,
  'projets/ubersreik/suites/duche.test.ts': 91_708,
  'projets/roguelite/src/jeu/recrues.test.ts': 89_937,
  'projets/chroniques/suites/bandits.test.ts': 88_926,
  'hotes/godot/asset/tenue.hors-store.test.ts': 87_798,
  'src/analyse-retention-guard.test.ts': 87_647,
  'src/data/atelierDuCodex.test.ts': 84_444,
  'projets/malepierre/suites/affaires-en-ligne.test.ts': 83_931,
  'projets/ubersreik/suites/primes.test.ts': 83_177,
  'projets/roguelite/src/jeu/butin.test.ts': 83_059,
  'projets/malepierre/suites/campagne.test.ts': 81_242,
  'projets/roguelite/src/jeu/progression.test.ts': 75_000,
  'src/data/structures-contrat.test.ts': 72_397,
  'src/noyau/creation/variante.hors-store.test.ts': 70_926,
  'hotes/godot/construire.hors-store.test.ts': 68_610,
  'projets/ubersreik/suites/chef-de-gang.test.ts': 67_736,
  'projets/chroniques/suites/recette.test.ts': 66_531,
  'projets/malepierre/suites/bande-a-l-ecran.test.ts': 65_202,
  'projets/lustrie/suites/skeggi.test.ts': 63_929,
  'projets/chroniques/suites/joueur.test.ts': 63_196,
  'src/eslint-ordre-total-et-purete.test.ts': 60_555,
  'projets/jeu-de-role/suites/bundled-projects.test.ts': 58_674,
  'projets/chroniques/suites/runes.test.ts': 57_533,
  'projets/chroniques/suites/places-fortes.test.ts': 56_903,
  'projets/ubersreik/suites/recette.test.ts': 56_349,
  'projets/atelier-pnj/suites/pose.test.ts': 55_772,
  'src/noyau/creation/ficheDesChoixSeuls.test.ts': 55_029,
  'projets/atelier-pnj/suites/parite.test.ts': 54_550,
  'src/hote/bandes-en-ligne.hors-store.test.ts': 51_427,
  'projets/ubersreik/suites/don.test.ts': 51_174,
  'src/noyau/roll-seam-exclusivity-guard.test.ts': 50_272,
  'src/coupe-au-caractere-guard.test.ts': 47_402,
  'src/noyau/monde/planDuNiveau.hors-store.test.ts': 47_259,
  'projets/atelier-pnj/suites/rencontres.test.ts': 45_965,
  'src/hote/tour.hors-store.test.ts': 45_148,
  'projets/malepierre/suites/services.test.ts': 44_202,
  'hotes/godot/vivant.hors-store.test.ts': 44_159,
  'projets/malepierre/suites/fondation.test.ts': 44_159,
  'src/point-d-entree-guard.test.ts': 43_974,
  'hotes/texte/serveur.hors-store.test.ts': 42_495,
  'projets/chroniques/suites/gangs.test.ts': 42_396,
  'projets/roguelite/src/jeu/forge.test.ts': 42_130,
  'src/noyau/table-de-sites-du-projet.hors-store.test.ts': 41_977,
  'src/oversize-search-blindspot.test.ts': 41_209,
  'projets/roguelite/src/jeu/rencontres.test.ts': 40_688,
  'projets/atelier-pnj/suites/gabarits.test.ts': 40_340,
  'projets/lustrie/suites/accueil.test.ts': 39_755,
  'projets/chroniques/suites/primes.test.ts': 39_119,
  'hotes/godot/pont/invite.hors-store.test.ts': 38_444,
  'projets/lustrie/suites/ouverture.test.ts': 38_438,
  'src/data/seam-ecriture-guard.test.ts': 37_859,
  'projets/lustrie/suites/skeggi-page.test.ts': 37_791,
  'projets/lustrie/suites/asservissement.test.ts': 37_012,
  'src/noyau/sea-voyage-flow.hors-store.test.ts': 36_898,
  'projets/atelier-pnj/suites/gestes-des-rencontres.test.ts': 36_784,
  'projets/ubersreik/suites/gangs.test.ts': 36_304,
  'hotes/pions/solDuCombatEnVille.test.ts': 34_361,
  'projets/atelier-pnj/suites/divinite.test.ts': 33_569,
  'projets/atelier-pnj/suites/page.test.ts': 31_978,
  'projets/lustrie/suites/gardes.test.ts': 31_704,
  'hotes/texte/exploration.hors-store.test.ts': 31_123,
  'src/label-logic-guard.test.ts': 30_784,
  'src/noyau/possessions-du-joueur.hors-store.test.ts': 30_627,
  'src/hero-debout-guard.test.ts': 30_338,
  'hotes/pions/ecranDeCombatEnVille.test.ts': 30_211,
  'src/noyau/ameliorer-un-familier.hors-store.test.ts': 29_083,
  'src/noyau/commande-d-artefact.hors-store.test.ts': 28_579,
  'projets/malepierre/suites/apercus.test.ts': 28_563,
  'src/data/bibliotheque-sous-catalogue.test.ts': 28_168,
  'projets/ubersreik/suites/familier.test.ts': 27_841,
  'src/noyau/entrainement.hors-store.test.ts': 27_384,
  'projets/atelier-pnj/suites/creation.test.ts': 27_251,
  'projets/atelier-pnj/suites/quel-pnj.test.ts': 26_524,
  'hotes/pions/ecranDeCombatVivant.test.ts': 26_348,
  'projets/malepierre/suites/bataille-pions.test.ts': 25_876,
  'projets/roguelite/src/jeu/relais.test.ts': 25_666,
  'src/noyau/interlude-prejet.hors-store.test.ts': 25_625,
  'src/noyau/creation/ficheDuBrouillon.test.ts': 25_291,
  'src/noyau/interlude-catalogue.hors-store.test.ts': 25_059,
  'src/noyau/tour-de-campagne.hors-store.test.ts': 24_972,
  'projets/atelier-pnj/suites/rencontre.test.ts': 24_895,
  'src/noyau/ambitions.hors-store.test.ts': 24_703,
  'src/noyau/chefsEtSolde.hors-store.test.ts': 23_984,
  'hotes/godot/pont/editeur.hors-store.test.ts': 23_962,
  'src/noyau/monde/volume/matieres-en-donnee.test.ts': 23_927,
  'projets/malepierre/suites/francs-tireurs.test.ts': 23_748,
  'src/noyau/monde/bati/bati.test.ts': 23_657,
  'projets/lustrie/suites/tranche.test.ts': 23_404,
  'src/noyau/codex/session.test.ts': 23_285,
  'projets/chroniques/suites/page.test.ts': 23_186,
  'src/noyau/tour-a-la-semaine.hors-store.test.ts': 23_064,
  'projets/atelier-pnj/suites/brouillon.test.ts': 22_804,
  'src/data/generic-domain-import-guard.test.ts': 22_693,
  'projets/ubersreik/suites/page.test.ts': 22_622,
  'src/graphies-d-hote-guard.test.ts': 22_530,
  'projets/roguelite/src/jeu/creation5e.test.ts': 22_507,
  'hotes/godot/asset/element.hors-store.test.ts': 22_458,
  'hotes/godot/asset/asset.hors-store.test.ts': 21_697,
  'src/noyau/combat-entier-du-deplacement-libre.hors-store.test.ts': 21_577,
  'src/hote/coop/suite-de-tour-coop.hors-store.test.ts': 21_431,
  'src/noyau/interlude-abordabilite.hors-store.test.ts': 21_425,
  'src/noyau/creation-d-artefact.hors-store.test.ts': 21_088,
  'projets/roguelite/src/jeu/salle-a-choix.test.ts': 20_956,
  'projets/lustrie/suites/carte.test.ts': 20_839,
  'src/noyau/combat/vdm-marque-arcanique.hors-store.test.ts': 20_804,
  'projets/chroniques/suites/prisonniers.test.ts': 20_742,
  'src/noyau/benefices-de-l-interlude.hors-store.test.ts': 20_634,
  'src/hote/ecran.hors-store.test.ts': 20_579,
  'scripts/personnage-3d/base/sources.test.ts': 20_536,
  'src/hote/signalement.hors-store.test.ts': 20_265,
  'projets/roguelite/src/jeu/soins-en-route.test.ts': 20_151,
  'projets/lustrie/suites/primes.test.ts': 19_811,
  'src/data/schemas/grammaire/prose-nommee.test.ts': 19_731,
  'projets/chroniques/suites/mine.test.ts': 19_718,
  'hotes/godot/pont/editeur-sous-catalogue.hors-store.test.ts': 19_670,
  'hotes/pions/portesDuCombatEnVille.test.ts': 19_640,
  'projets/chroniques/suites/tenir.test.ts': 19_448,
  'src/noyau/tuteur-a-la-porte.hors-store.test.ts': 19_415,
  'projets/lustrie/suites/skeggi-carte.test.ts': 19_409,
  'hotes/godot/pont/composition-du-contenu.hors-store.test.ts': 18_967,
  'src/data/atelierDuCodex-references-qualifiees.test.ts': 18_812,
  'projets/lustrie/suites/hote-texte.test.ts': 18_517,
  'projets/chroniques/suites/gouverner.test.ts': 18_396,
  'src/noyau/poursuite-du-combat.hors-store.test.ts': 18_136,
  'src/noyau/pilote-cascade.test.ts': 17_753,
  'src/livres-recopies-guard.test.ts': 17_709,
  'projets/atelier-pnj/suites/lignes-de-carriere.test.ts': 17_610,
  'projets/roguelite/src/ui/combat-de-salle.test.ts': 17_246,
  'hotes/godot/pont/vision.hors-store.test.ts': 17_219,
  'hotes/godot/pont/vues-figees.hors-store.test.ts': 17_002,
  'src/noyau/creation/creationEnCours.hors-store.test.ts': 16_876,
  'projets/lustrie/suites/huatl.test.ts': 16_533,
  'src/noyau/ids-du-monde.hors-store.test.ts': 16_434,
  'scripts/map/check.test.ts': 15_768,
  'src/noyau/tablesDuJeu.hors-store.test.ts': 15_594,
  'projets/roguelite/src/noyau/partie.test.ts': 15_588,
  'src/noyau/melee-enchainements-sans-gel.hors-store.test.ts': 15_503,
  'src/data/schemas/source/texte-d-adresse.test.ts': 15_429,
  'src/hote/camp-adverse.hors-store.test.ts': 15_101,
  'src/data/regles-adresses-prouvees.test.ts': 14_862,
  'src/hote/brouillonEcrit.hors-store.test.ts': 14_817,
  'src/noyau/tir-rapide-combats-complets.hors-store.test.ts': 14_648,
  'src/noyau/entreprises.hors-store.test.ts': 14_646,
  'src/noyau/incantation-du-familier.hors-store.test.ts': 14_531,
  'src/data/index-vivant-guard.test.ts': 14_345,
  'src/noyau/chefs.hors-store.test.ts': 14_202,
  'src/noyau/des-du-plan.hors-store.test.ts': 14_109,
  'src/noyau/appareil-au-combat.hors-store.test.ts': 14_025,
  'hotes/godot/pont/cascade.hors-store.test.ts': 13_639,
  'src/data/atelierDuCodex-bibliotheque-candidate.test.ts': 13_607,
  'projets/roguelite/src/jeu/chances-du-de.test.ts': 13_439,
  'src/data/schemas/refus-en-francais.test.ts': 13_401,
  'projets/chroniques/suites/partie.test.ts': 13_379,
  'src/noyau/travauxDuLieu.hors-store.test.ts': 13_202,
  'src/hote/creation.hors-store.test.ts': 13_125,
  'src/noyau/armement-aa.hors-store.test.ts': 13_117,
  'src/noyau/decisions-du-monde.hors-store.test.ts': 13_098,
  'src/hote/sol-du-tour.hors-store.test.ts': 12_974,
  'projets/atelier-pnj/suites/statbloc.test.ts': 12_912,
  'src/hote/expert-consulte.hors-store.test.ts': 12_819,
  'hotes/godot/pont/route.hors-store.test.ts': 12_787,
  'src/noyau/griefs.hors-store.test.ts': 12_750,
  'src/hote/progression.hors-store.test.ts': 12_617,
  'src/noyau/codex/factions-au-compendium.test.ts': 12_462,
  'src/decision-du-test-guard.test.ts': 12_298,
  'hotes/pions/plateaux.test.ts': 12_206,
  'src/noyau/rituel-du-familier.hors-store.test.ts': 12_145,
  'projets/roguelite/src/jeu/camp-et-rencontre.test.ts': 12_135,
  'src/noyau/colere-des-dieux-rangees.hors-store.test.ts': 12_113,
  'hotes/godot/pont/rapides.hors-store.test.ts': 12_106,
  'hotes/godot/pont/echoppe.hors-store.test.ts': 12_006,
  'projets/chroniques/suites/chronique.test.ts': 11_902,
  'src/data/atelierDuCodex-sous-catalogue.test.ts': 11_778,
  'projets/roguelite/src/jeu/corruption-maladies.test.ts': 11_699,
  'src/noyau/partage-coutures.hors-store.test.ts': 11_696,
  'hotes/pions/elements.test.ts': 11_695,
  'src/noyau/travel-flow.hors-store.test.ts': 11_654,
  'src/noyau/obsessions-et-reves.hors-store.test.ts': 11_508,
  'src/data/schemas/grammaire/grammaire.test.ts': 11_462,
  'src/noyau/composant-d-ouvrage.hors-store.test.ts': 11_436,
  'src/noyau/trace-hors-de-vue.hors-store.test.ts': 11_368,
  'projets/lustrie/suites/sauvegarde.test.ts': 11_227,
  'projets/jeu-de-role/suites/dialogue-jamais-ouvert.test.ts': 11_219,
  'projets/roguelite/src/ui/progression.test.ts': 11_179,
  'src/noyau/edition/session-sous-catalogue.test.ts': 11_165,
  'projets/roguelite/src/noyau/epreuve.test.ts': 11_024,
  'projets/jeu-de-role/suites/noms-des-plans.hors-store.test.ts': 10_916,
  'src/data/schemas/unions-canon.test.ts': 10_909,
  'src/registry-id-branch-guard.test.ts': 10_821,
  'projets/roguelite/src/main.test.ts': 10_758,
  'src/noyau/infraction-des-fenetres.hors-store.test.ts': 10_687,
  'src/noyau/interlude-activities.hors-store.test.ts': 10_628,
  'src/noyau/planDeNavire.test.ts': 10_609,
  'src/noyau/creation/entree-au-niveau.hors-store.test.ts': 10_594,
  'projets/roguelite/src/ui/services.test.ts': 10_569,
  'hotes/godot/pont/voyage.hors-store.test.ts': 10_531,
  'projets/roguelite/src/jeu/quete.test.ts': 10_529,
  'src/hote/roster.hors-store.test.ts': 10_511,
  'src/noyau/codex/codex-talents-variantes.test.ts': 10_406,
  'projets/roguelite/src/jeu/tenues.test.ts': 10_392,
  'projets/atelier-pnj/suites/trois-lieux.test.ts': 10_368,
  'projets/lustrie/suites/cote.test.ts': 10_334,
  'projets/atelier-pnj/suites/bases.test.ts': 10_262,
  'hotes/godot/pont/roster.hors-store.test.ts': 10_247,
  'projets/roguelite/src/noyau/combat.test.ts': 10_190,
  'src/data/trappings-vue-guard.test.ts': 10_054,
  'src/noyau/accords.hors-store.test.ts': 10_021,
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
