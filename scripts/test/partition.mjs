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
 *  BANC, le test au délai commun le plus lourd (21,7 s le 2026-12-27) sur la machine la plus lente admise
 *  (`LENTEUR_MAX`), et la moitié de marge (#5041 ; #1619) ; le contrat des tests ne change pas. */
export const DELAI_DE_TEST_MS = 60_000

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

/** La variable des essais que le push écarte (`essaisEcartes`, scripts/test/essaisEcartes.mjs), séparés d'une espace :
 *  la tranche se prend dans la suite sans eux ; absente ou vide, dans la suite entière. */
export const VARIABLE_ECARTES = 'WFRP_TEST_ECARTES'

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

/** Tête de la suite : chemin → durée en ms des fichiers mesurés à 3 s ou plus, lignes de module du reporter Vitest des
 *  jobs `suite` de la PR #7950, chacune divisée par la lenteur de sa machine (`jugerLeTravail`).
 *  Paramètre de BANC (#5037).
 *  Committée, jamais rapatriée au moment de trancher : les K jobs tranchent la même partition.
 *  Une durée périmée ne coûte que de l'équilibre ; elle se relève au mémo `durees-ci.json` (`rapatrierDureesCi`). */
export const TETE_DE_LA_SUITE = Object.freeze({
  'src/compendium-field-editability-guard.test.ts': 421_156,
  'projets/ubersreik/suites/visite.test.ts': 244_967,
  'projets/malepierre/suites/bataille-en-ligne.test.ts': 203_126,
  'projets/malepierre/suites/page.test.ts': 190_531,
  'src/carte-field-editability-guard.test.ts': 187_917,
  'projets/malepierre/suites/bataille-entre-joueurs.test.ts': 166_607,
  'src/scene-field-editability-guard.test.ts': 162_576,
  'projets/malepierre/suites/partie-de-la-bande.test.ts': 160_891,
  'projets/malepierre/suites/factions.test.ts': 151_038,
  'projets/lustrie/suites/carrieres.test.ts': 143_669,
  'projets/malepierre/suites/bande-a-l-ecran.test.ts': 134_423,
  'projets/malepierre/suites/fins-en-ligne.test.ts': 134_423,
  'src/narratif-field-editability-guard.test.ts': 132_131,
  'src/scenes/villes/interieurs-7.test.ts': 126_910,
  'projets/malepierre/suites/semaine.test.ts': 126_540,
  'projets/malepierre/suites/recette.test.ts': 125_529,
  'projets/lustrie/suites/cycle.test.ts': 121_181,
  'src/scenes/villes/interieurs-1.test.ts': 117_079,
  'projets/ubersreik/suites/joueur.test.ts': 113_254,
  'src/scenes/villes/interieurs-5.test.ts': 112_573,
  'src/scenes/villes/interieurs-6.test.ts': 110_510,
  'projets/lustrie/suites/premiere-heure.test.ts': 103_626,
  'src/scenes/villes/interieurs-4.test.ts': 103_118,
  'projets/malepierre/suites/en-ligne.test.ts': 100_751,
  'projets/atelier-pnj/suites/rencontres.test.ts': 97_625,
  'projets/malepierre/suites/affaires-en-ligne.test.ts': 97_430,
  'projets/malepierre/suites/captifs-en-ligne.test.ts': 97_149,
  'src/scenes/villes/interieurs-2.test.ts': 95_427,
  'src/scenes/villes/interieurs-3.test.ts': 93_459,
  'src/scenes/villes/interieurs-8.test.ts': 92_267,
  'projets/malepierre/suites/campagne.test.ts': 92_020,
  'projets/roguelite/src/jeu/recrues.test.ts': 83_072,
  'hotes/godot/asset/tenue.hors-store.test.ts': 82_944,
  'projets/ubersreik/suites/primes.test.ts': 81_141,
  'projets/chroniques/suites/bandits.test.ts': 80_971,
  'projets/roguelite/src/jeu/progression.test.ts': 78_020,
  'projets/chroniques/suites/places-fortes.test.ts': 76_786,
  'projets/jeu-de-role/suites/bundled-projects.test.ts': 73_863,
  'projets/malepierre/suites/services.test.ts': 72_951,
  'projets/chroniques/suites/recette.test.ts': 72_932,
  'projets/ubersreik/suites/duche.test.ts': 68_538,
  'projets/ubersreik/suites/recette.test.ts': 67_306,
  'projets/lustrie/suites/skeggi.test.ts': 65_447,
  'projets/atelier-pnj/suites/pose.test.ts': 62_666,
  'src/eslint-ordre-total-et-purete.test.ts': 61_917,
  'projets/malepierre/suites/fondation.test.ts': 59_658,
  'projets/malepierre/suites/magie.test.ts': 59_454,
  'projets/ubersreik/suites/chef-de-gang.test.ts': 57_141,
  'src/hote/tour.hors-store.test.ts': 55_902,
  'projets/atelier-pnj/suites/parite.test.ts': 55_447,
  'projets/chroniques/suites/joueur.test.ts': 55_372,
  'src/hote/compendium-au-poste.test.ts': 52_650,
  'src/noyau/monde/planDuNiveau.hors-store.test.ts': 51_603,
  'src/hote/bandes-en-ligne.hors-store.test.ts': 50_676,
  'hotes/texte/serveur.hors-store.test.ts': 49_184,
  'src/noyau/table-de-sites-du-projet.hors-store.test.ts': 47_653,
  'projets/ubersreik/suites/don.test.ts': 45_282,
  'projets/chroniques/suites/primes.test.ts': 44_395,
  'projets/lustrie/suites/joueur.test.ts': 44_030,
  'projets/chroniques/suites/runes.test.ts': 43_669,
  'src/data/atelierDuCodex.test.ts': 42_956,
  'projets/lustrie/suites/asservissement.test.ts': 42_506,
  'projets/atelier-pnj/suites/gestes-des-rencontres.test.ts': 40_574,
  'src/noyau/creation/ficheDesChoixSeuls.test.ts': 39_691,
  'projets/roguelite/src/jeu/forge.test.ts': 38_964,
  'src/data/bibliotheque-sous-catalogue.test.ts': 38_395,
  'hotes/pions/solDuCombatEnVille.test.ts': 38_289,
  'projets/roguelite/src/jeu/relais.test.ts': 38_041,
  'projets/roguelite/src/jeu/rencontres.test.ts': 37_087,
  'projets/roguelite/src/jeu/butin.test.ts': 36_749,
  'projets/lustrie/suites/accueil.test.ts': 36_635,
  'projets/chroniques/suites/gangs.test.ts': 36_097,
  'src/noyau/possessions-du-joueur.hors-store.test.ts': 35_288,
  'hotes/texte/exploration.hors-store.test.ts': 34_207,
  'projets/lustrie/suites/gardes.test.ts': 33_851,
  'src/label-logic-guard.test.ts': 32_964,
  'src/noyau/commande-d-artefact.hors-store.test.ts': 32_741,
  'projets/atelier-pnj/suites/creation.test.ts': 32_382,
  'projets/ubersreik/suites/postes.test.ts': 32_136,
  'projets/atelier-pnj/suites/page.test.ts': 32_016,
  'projets/lustrie/suites/ouverture.test.ts': 30_624,
  'src/noyau/ameliorer-un-familier.hors-store.test.ts': 30_518,
  'projets/atelier-pnj/suites/divinite.test.ts': 30_402,
  'src/noyau/vehicule-attele.hors-store.test.ts': 30_398,
  'projets/lustrie/suites/skeggi-page.test.ts': 30_091,
  'src/noyau/monde/volume/matieres-en-donnee.test.ts': 29_648,
  'hotes/godot/asset/element.hors-store.test.ts': 29_564,
  'projets/atelier-pnj/suites/rencontre.test.ts': 29_526,
  'projets/ubersreik/suites/gangs.test.ts': 29_473,
  'projets/malepierre/suites/francs-tireurs.test.ts': 29_469,
  'hotes/pions/ecranDeCombatVivant.test.ts': 29_402,
  'src/data/seam-ecriture-guard.test.ts': 29_225,
  'src/hote/camp-adverse.hors-store.test.ts': 29_169,
  'projets/ubersreik/suites/familier.test.ts': 28_311,
  'src/noyau/combat-entier-du-deplacement-libre.hors-store.test.ts': 28_116,
  'projets/malepierre/suites/bataille-pions.test.ts': 27_614,
  'src/noyau/ia-se-sert-des-sorts-4e-2.hors-store.test.ts': 27_482,
  'src/noyau/ia-se-sert-des-manoeuvres-4e-1.hors-store.test.ts': 27_368,
  'src/noyau/monde/bati/bati.test.ts': 27_219,
  'hotes/pions/ecranDeCombatEnVille.test.ts': 27_209,
  'src/noyau/creation/ficheDuBrouillon.test.ts': 26_732,
  'src/noyau/combat/vdm-marque-arcanique.hors-store.test.ts': 26_549,
  'projets/ubersreik/suites/page.test.ts': 26_050,
  'projets/lustrie/suites/primes.test.ts': 25_684,
  'src/noyau/entrainement.hors-store.test.ts': 25_639,
  'projets/chroniques/suites/mine.test.ts': 25_389,
  'projets/chroniques/suites/page.test.ts': 24_823,
  'src/noyau/ia-se-sert-des-manoeuvres-4e-2.hors-store.test.ts': 24_560,
  'projets/malepierre/suites/apercus.test.ts': 24_414,
  'src/hote/coop/suite-de-tour-coop.hors-store.test.ts': 24_074,
  'src/hote/signalement.hors-store.test.ts': 23_883,
  'src/noyau/ia-se-sert-des-sorts-4e-3.hors-store.test.ts': 23_838,
  'projets/lustrie/suites/tranche.test.ts': 23_487,
  'projets/atelier-pnj/suites/lignes-de-carriere.test.ts': 23_363,
  'projets/malepierre/suites/cite.test.ts': 23_264,
  'src/hote/editeur-au-poste.test.ts': 23_071,
  'src/noyau/ia-se-sert-des-sorts-4e-4.hors-store.test.ts': 23_009,
  'scripts/personnage-3d/base/sources.test.ts': 22_780,
  'src/noyau/ambitions.hors-store.test.ts': 22_752,
  'projets/atelier-pnj/suites/brouillon.test.ts': 22_632,
  'src/noyau/tir-rapide-combats-complets.hors-store.test.ts': 22_481,
  'projets/roguelite/src/jeu/creation5e.test.ts': 22_440,
  'projets/roguelite/src/jeu/soins-en-route.test.ts': 22_301,
  'src/noyau/ia-se-sert-des-sorts-4e-1.hors-store.test.ts': 22_180,
  'src/noyau/tour-a-la-semaine.hors-store.test.ts': 21_888,
  'src/hote/ecran.hors-store.test.ts': 21_444,
  'src/data/schemas/grammaire/prose-nommee.test.ts': 21_379,
  'hotes/pions/portesDuCombatEnVille.test.ts': 21_191,
  'scripts/map/check.test.ts': 20_934,
  'src/noyau/ia-se-sert-des-sorts-5e-2.hors-store.test.ts': 20_633,
  'projets/lustrie/suites/huatl.test.ts': 20_594,
  'src/noyau/interlude-catalogue.hors-store.test.ts': 20_564,
  'src/data/schemas/grammaire/produits-de-fabrique.test.ts': 20_564,
  'src/noyau/interlude-prejet.hors-store.test.ts': 20_523,
  'projets/chroniques/suites/gouverner.test.ts': 20_484,
  'src/noyau/ia-se-sert-des-sorts-5e-3.hors-store.test.ts': 20_466,
  'projets/lustrie/suites/skeggi-carte.test.ts': 20_363,
  'projets/lustrie/suites/hote-texte.test.ts': 20_060,
  'projets/jeu-de-role/suites/bornes-texte.hors-store.test.ts': 20_036,
  'src/noyau/ia-se-sert-des-gestes-offerts-4e-1.hors-store.test.ts': 19_912,
  'src/data/schemas/refus-en-francais.test.ts': 19_796,
  'src/livres-recopies-guard.test.ts': 19_795,
  'src/noyau/tuteur-a-la-porte.hors-store.test.ts': 19_754,
  'src/hote/elfes-noirs-au-combat.hors-store.test.ts': 19_696,
  'src/noyau/ids-du-monde.hors-store.test.ts': 19_588,
  'src/data/structures-contrat.test.ts': 19_281,
  'hotes/godot/asset/asset.hors-store.test.ts': 19_275,
  'src/noyau/benefices-de-l-interlude.hors-store.test.ts': 19_141,
  'src/hote/creation.hors-store.test.ts': 18_873,
  'projets/lustrie/suites/carte.test.ts': 18_760,
  'src/data/index-vivant-guard.test.ts': 18_702,
  'src/noyau/tanks-du-catalogue.hors-store.test.ts': 18_612,
  'projets/chroniques/suites/prisonniers.test.ts': 18_549,
  'src/noyau/ia-se-sert-des-sorts-5e-1.hors-store.test.ts': 18_524,
  'src/noyau/melee-enchainements-sans-gel.hors-store.test.ts': 18_352,
  'projets/jeu-de-role/suites/dialogue-jamais-ouvert.test.ts': 18_326,
  'projets/roguelite/src/ui/combat-de-salle.test.ts': 18_307,
  'projets/roguelite/src/jeu/camp-et-rencontre.test.ts': 18_186,
  'src/data/atelierDuCodex-references-qualifiees.test.ts': 18_168,
  'projets/roguelite/src/jeu/salle-a-choix.test.ts': 18_011,
  'src/noyau/travauxDuLieu.hors-store.test.ts': 17_973,
  'src/noyau/poursuite-du-combat.hors-store.test.ts': 17_678,
  'src/noyau/interlude-abordabilite.hors-store.test.ts': 17_518,
  'projets/atelier-pnj/suites/equipement-et-magie.test.ts': 17_493,
  'src/noyau/appareil-au-combat.hors-store.test.ts': 17_408,
  'projets/chroniques/suites/tenir.test.ts': 17_276,
  'src/noyau/pilote-cascade.test.ts': 17_214,
  'src/noyau/chefs.hors-store.test.ts': 17_130,
  'projets/roguelite/src/noyau/partie.test.ts': 16_920,
  'src/noyau/incantation-du-familier.hors-store.test.ts': 16_746,
  'projets/atelier-pnj/suites/quel-pnj.test.ts': 16_592,
  'src/noyau/creation/creationEnCours.hors-store.test.ts': 16_580,
  'src/noyau/tablesDuJeu.hors-store.test.ts': 16_432,
  'src/data/schemas/source/texte-d-adresse.test.ts': 16_203,
  'projets/roguelite/src/ui/progression.test.ts': 15_976,
  'projets/roguelite/src/noyau/combat.test.ts': 15_889,
  'src/hote/progression.hors-store.test.ts': 15_868,
  'src/noyau/des-du-plan.hors-store.test.ts': 15_559,
  'projets/atelier-pnj/suites/encadre-et-gestes.test.ts': 15_537,
  'projets/atelier-pnj/suites/bases.test.ts': 15_263,
  'src/hote/rencontre.hors-store.test.ts': 15_249,
  'src/coupe-au-caractere-guard.test.ts': 15_081,
  'hotes/godot/listage.hors-store.test.ts': 15_042,
  'src/noyau/armement-aa.hors-store.test.ts': 14_922,
  'src/noyau/travel-flow.hors-store.test.ts': 14_602,
  'src/noyau/expedition-accompagnee.hors-store.test.ts': 14_335,
  'src/noyau/creation-d-artefact.hors-store.test.ts': 14_321,
  'src/data/schemas/defs-scenes/effets.test.ts': 14_041,
  'src/graphies-d-hote-guard.test.ts': 13_986,
  'projets/jeu-de-role/suites/drapeau-lu-produit.test.ts': 13_889,
  'src/noyau/dr-des-effets.hors-store.test.ts': 13_883,
  'src/noyau/entreprises.hors-store.test.ts': 13_797,
  'projets/roguelite/src/jeu/corruption-maladies.test.ts': 13_740,
  'projets/chroniques/suites/chronique.test.ts': 13_729,
  'src/noyau/griefs.hors-store.test.ts': 13_714,
  'src/data/atelierDuCodex-bibliotheque-candidate.test.ts': 13_634,
  'src/noyau/ia-se-sert-des-gestes-4e-1.hors-store.test.ts': 13_203,
  'src/decision-du-test-guard.test.ts': 13_119,
  'src/noyau/planDeNavire.test.ts': 13_071,
  'projets/roguelite/src/main.test.ts': 13_050,
  'projets/malepierre/suites/convalescence.test.ts': 13_036,
  'projets/lustrie/suites/sauvegarde.test.ts': 13_033,
  'projets/atelier-pnj/suites/statbloc.test.ts': 13_028,
  'hotes/godot/servir.hors-store.test.ts': 12_935,
  'projets/roguelite/src/jeu/chances-du-de.test.ts': 12_928,
  'src/noyau/partage-coutures.hors-store.test.ts': 12_784,
  'src/noyau/chefsEtSolde.hors-store.test.ts': 12_769,
  'projets/roguelite/src/jeu/tenues.test.ts': 12_557,
  'src/noyau/incident-d-un-engin.hors-store.test.ts': 12_520,
  'projets/roguelite/src/ui/services.test.ts': 12_507,
  'src/noyau/edition/session-sous-catalogue.test.ts': 12_474,
  'projets/chroniques/suites/partie.test.ts': 12_458,
  'projets/roguelite/src/jeu/quete.test.ts': 12_378,
  'src/data/structures-locales.test.ts': 12_348,
  'src/noyau/creation/entree-au-niveau.hors-store.test.ts': 12_347,
  'src/noyau/colere-des-dieux-rangees.hors-store.test.ts': 12_180,
  'src/noyau/ia-se-sert-des-gestes-5e-1.hors-store.test.ts': 12_168,
  'src/hote/butin-des-vaincus.hors-store.test.ts': 11_821,
  'projets/atelier-pnj/suites/trois-lieux.test.ts': 11_816,
  'hotes/texte/affaires-du-tour.hors-store.test.ts': 11_768,
  'src/noyau/obsessions-et-reves.hors-store.test.ts': 11_760,
  'hotes/pions/elements.test.ts': 11_649,
  'projets/roguelite/src/noyau/epreuve.test.ts': 11_649,
  'src/noyau/infraction-des-fenetres.hors-store.test.ts': 11_606,
  'src/hote/sol-du-tour.hors-store.test.ts': 11_582,
  'hotes/texte/projection.hors-store.test.ts': 11_495,
  'src/noyau/scenarios/14-voyage-maritime.hors-store.test.ts': 11_293,
  'hotes/pions/plateaux.test.ts': 11_285,
  'src/registry-id-branch-guard.test.ts': 11_219,
  'projets/roguelite/src/ui/refus.test.ts': 11_179,
  'src/hote/combat.hors-store.test.ts': 11_104,
  'src/noyau/pilote-des-compagnies.hors-store.test.ts': 10_969,
  'projets/atelier-pnj/suites/gabarits.test.ts': 10_845,
  'src/noyau/bombes-aeriennes.hors-store.test.ts': 10_841,
  'projets/lustrie/suites/cote.test.ts': 10_821,
  'src/noyau/air-voyage-flow.hors-store.test.ts': 10_799,
  'hotes/pions/fenetreDeCombat.maquette.test.ts': 10_757,
  'src/noyau/trace-hors-de-vue.hors-store.test.ts': 10_743,
  'src/noyau/navire-flow.hors-store.test.ts': 10_655,
  'projets/jeu-de-role/suites/parseProject-porte.test.ts': 10_591,
  'src/hote/expert-consulte.hors-store.test.ts': 10_556,
  'src/noyau/etapes-au-tour.hors-store.test.ts': 10_474,
  'src/noyau/decisions-du-monde.hors-store.test.ts': 10_452,
  'src/noyau/codex/codex-talents-variantes.test.ts': 10_448,
  'projets/lustrie/suites/colons.test.ts': 10_421,
  'src/data/schemas/grammaire/grammaire.test.ts': 10_409,
  'src/hote/brouillonEcrit.hors-store.test.ts': 10_408,
  'src/noyau/composant-d-ouvrage.hors-store.test.ts': 10_198,
  'projets/roguelite/src/jeu/a-terre.test.ts': 10_164,
  'projets/roguelite/src/jeu/chances-du-socle.test.ts': 10_098,
  'src/noyau/monde/volume/volume-depuis.hors-store.test.ts': 10_075,
  'src/noyau/accords.hors-store.test.ts': 10_030,
  'projets/ubersreik/suites/intrigue.test.ts': 9_909,
  'src/data/refs-migrated.test.ts': 9_885,
  'src/comment-poison-guard.test.ts': 9_747,
  'src/noyau/rituel-du-familier.hors-store.test.ts': 9_499,
  'src/noyau/creation/variante.hors-store.test.ts': 9_477,
  'src/data/schemas/grammaire/parse-de-mesure.test.ts': 9_436,
  'src/noyau/mesure-des-effets.hors-store.test.ts': 9_401,
  'src/noyau/visees-d-un-engin.hors-store.test.ts': 9_397,
  'src/noyau/air-d-un-vehicule.hors-store.test.ts': 9_308,
  'src/noyau/vortex-aleatoires.hors-store.test.ts': 9_209,
  'src/lecteurs-de-porte-guard.test.ts': 9_173,
  'src/noyau/edition/session.test.ts': 9_157,
  'src/noyau/creation/levee.hors-store.test.ts': 9_014,
  'src/noyau/mer-journee-en-vol.hors-store.test.ts': 8_994,
  'src/noyau/mer-evenements-de-bord.hors-store.test.ts': 8_886,
  'src/noyau/gestes-de-l-ia.hors-store.test.ts': 8_834,
  'src/noyau/incendie-de-coque.hors-store.test.ts': 8_815,
  'projets/roguelite/src/ui/kit-commun.test.ts': 8_749,
  'projets/jeu-de-role/suites/noms-des-plans.hors-store.test.ts': 8_673,
  'projets/roguelite/src/jeu/sauvegarde.test.ts': 8_487,
  'src/hote/possessions.hors-store.test.ts': 8_466,
  'src/noyau/outillage-de-l-artisan.hors-store.test.ts': 8_396,
  'hotes/godot/asset/evaluer.cli.hors-store.test.ts': 8_385,
  'src/noyau/creation/caracteristique-inexistante.test.ts': 8_342,
  'src/noyau/magie-du-lieu.hors-store.test.ts': 8_309,
  'src/data/schemas/espaces-contrat.test.ts': 8_245,
  'projets/atelier-des-villes/suites/interieur.test.ts': 8_233,
  'src/data/book-source-integrity.test.ts': 8_120,
  'src/noyau/ia-se-sert-des-manoeuvres-5e-1.hors-store.test.ts': 8_084,
  'src/hote/reglesMaison.hors-store.test.ts': 8_047,
  'src/personnage-sans-fiche-guard.test.ts': 7_950,
  'hotes/texte/coeur.hors-store.test.ts': 7_780,
  'src/noyau/visionDuGroupe.hors-store.test.ts': 7_732,
  'src/noyau/altitude.hors-store.test.ts': 7_717,
  'src/noyau/interlude-5e.hors-store.test.ts': 7_701,
  'hotes/pions/plateau-a-bord.test.ts': 7_639,
  'src/hote/compendium-recompose.hors-store.test.ts': 7_624,
  'projets/atelier-pnj/suites/mise-en-page.test.ts': 7_574,
  'src/hote/partie.hors-store.test.ts': 7_544,
  'src/noyau/built-brand-lint.test.ts': 7_524,
  'src/hote/roster.hors-store.test.ts': 7_444,
  'src/noyau/plate-forme-de-combat.hors-store.test.ts': 7_426,
  'projets/atelier-pnj/suites/rien-ne-se-perd.test.ts': 7_384,
  'projets/atelier-pnj/suites/valeur.test.ts': 7_357,
  'src/noyau/refus-du-geste.hors-store.test.ts': 7_312,
  'src/noyau/psych-passes-de-round.hors-store.test.ts': 7_285,
  'src/noyau/scenarios/siege-enceinte.hors-store.test.ts': 7_271,
  'hotes/pions/compendium/page.test.ts': 7_247,
  'src/noyau/monde/bati/maisonDelabree.test.ts': 7_242,
  'src/noyau/vehicule-en-marche.hors-store.test.ts': 7_206,
  'src/data/schemas/unions-canon.test.ts': 7_173,
  'src/hote/infraction-a-l-ecran.hors-store.test.ts': 7_171,
  'src/noyau/critiques-du-coup-store.hors-store.test.ts': 7_114,
  'src/scenes/test-scenarios/scenarios.test.ts': 7_104,
  'src/noyau/tenue-des-compagnies.hors-store.test.ts': 7_077,
  'src/data/schemas/source/prose-source.test.ts': 7_050,
  'src/noyau/ia-se-sert-des-manoeuvres-5e-2.hors-store.test.ts': 7_029,
  'projets/roguelite/src/ui/bulles.test.ts': 7_007,
  'src/noyau/corps-et-portes-du-deplacement-libre.hors-store.test.ts': 6_998,
  'src/noyau/river-voyage-flow.hors-store.test.ts': 6_987,
  'src/noyau/comment-ca-a-pu-rater.hors-store.test.ts': 6_883,
  'src/noyau/interlude-activities.hors-store.test.ts': 6_869,
  'src/noyau/navire-a-betes.hors-store.test.ts': 6_839,
  'hotes/texte/bornes.hors-store.test.ts': 6_806,
  'src/noyau/mer-voyage-rapide.hors-store.test.ts': 6_784,
  'projets/lustrie/suites/mercenaires.test.ts': 6_757,
  'src/noyau/poussee-dans-le-vide.hors-store.test.ts': 6_718,
  'src/objet-recopie-guard.test.ts': 6_664,
  'src/noyau/ia-se-sert-des-gestes-offerts-5e-1.hors-store.test.ts': 6_655,
  'src/noyau/armement-des-appareils.hors-store.test.ts': 6_625,
  'projets/roguelite/src/noyau/hameau.test.ts': 6_606,
  'src/noyau/marche-d-un-engin.hors-store.test.ts': 6_599,
  'src/noyau/rituel.hors-store.test.ts': 6_597,
  'src/engine/rule-refs.test.ts': 6_574,
  'hotes/kit/comptoirDeScene.hors-store.test.ts': 6_562,
  'src/hote/fiche-en-scene.hors-store.test.ts': 6_549,
  'src/noyau/creation/brouillon.test.ts': 6_465,
  'src/data/field-consumers.test.ts': 6_444,
  'src/noyau/localisation-absente.hors-store.test.ts': 6_303,
  'projets/chroniques/suites/villes.test.ts': 6_286,
  'src/noyau/plongee.hors-store.test.ts': 6_286,
  'src/noyau/manoeuvres-du-coup.hors-store.test.ts': 6_263,
  'src/noyau/coup-evite.hors-store.test.ts': 6_260,
  'src/hote/catalogue.hors-store.test.ts': 6_201,
  'src/data/dataset-save-parse.test.ts': 6_188,
  'src/noyau/sorts-a-options-des-vents-de-magie.hors-store.test.ts': 6_188,
  'src/noyau/ficheDuPorteur.hors-store.test.ts': 6_187,
  'src/noyau/geste-de-tour-guard.test.ts': 6_175,
  'src/data/schemas/gen-registry-lecteur.test.ts': 6_150,
  'src/tests-sans-horloge-guard.test.ts': 6_099,
  'src/noyau/contexte-du-jet-de-magie.hors-store.test.ts': 6_097,
  'src/noyau/creation/vueDeLaCreation.test.ts': 6_088,
  'src/noyau/tour-de-campagne.hors-store.test.ts': 6_088,
  'src/cle-de-site-guard.test.ts': 6_079,
  'src/noyau/stations-a-bord.hors-store.test.ts': 6_047,
  'src/data/plage-bornes-contrat.test.ts': 6_042,
  'projets/lustrie/suites/escale.test.ts': 6_005,
  'src/noyau/membres-de-guildes.hors-store.test.ts': 5_964,
  'src/noyau/interlude-cloture.hors-store.test.ts': 5_933,
  'src/noyau/interludeEnVue.hors-store.test.ts': 5_905,
  'src/noyau/signal-differe-consomme-guard.test.ts': 5_881,
  'src/noyau/gages.hors-store.test.ts': 5_862,
  'src/data/schemas/source/reparer-adresses.test.ts': 5_849,
  'src/noyau/interlude-dressage.hors-store.test.ts': 5_824,
  'projets/roguelite/src/jeu/catalogue.test.ts': 5_796,
  'src/noyau/avantage-achete-par-la-chance.hors-store.test.ts': 5_795,
  'src/noyau/nautilus.hors-store.test.ts': 5_785,
  'src/noyau/cascade-consequence-guard.test.ts': 5_783,
  'hotes/pions/fouilleDuVainqueur.test.ts': 5_767,
  'src/noyau/immunite-type.hors-store.test.ts': 5_744,
  'projets/lustrie/suites/intrigue.test.ts': 5_740,
  'src/data/activity-resolver-dispatch.test.ts': 5_718,
  'src/hote/marchandage.hors-store.test.ts': 5_691,
  'src/noyau/reparer-un-critique.hors-store.test.ts': 5_681,
  'src/hote/coque-a-l-ecran.hors-store.test.ts': 5_676,
  'src/scene-mutation-guard.test.ts': 5_676,
  'src/noyau/entrees-de-niveau.hors-store.test.ts': 5_672,
  'src/noyau/creation/hors-du-groupe.hors-store.test.ts': 5_660,
  'src/noyau/mer-rencontres.hors-store.test.ts': 5_615,
  'src/noyau/parite-ordre-de.hors-store.test.ts': 5_582,
  'src/data/trappings-vue-guard.test.ts': 5_574,
  'src/book-ref-guard.test.ts': 5_527,
  'src/noyau/expedition-hors-scene.hors-store.test.ts': 5_522,
  'src/noyau/consumable-flow.hors-store.test.ts': 5_490,
  'src/data/schemas/defs/refs-scalaires-l18.test.ts': 5_445,
  'src/name-field-guard.test.ts': 5_408,
  'src/noyau/interlude-catalog.hors-store.test.ts': 5_400,
  'src/noyau/sequence-contrat-socle.hors-store.test.ts': 5_400,
  'src/noyau/codex/factions-au-compendium.test.ts': 5_386,
  'src/noyau/cadence-d-horloge.hors-store.test.ts': 5_361,
  'src/noyau/progression5e.hors-store.test.ts': 5_333,
  'src/noyau/recrutement.hors-store.test.ts': 5_307,
  'src/noyau/tavernFlow.hors-store.test.ts': 5_270,
  'src/noyau/compagniesFranches.hors-store.test.ts': 5_266,
  'src/hote/boutons-du-siege.hors-store.test.ts': 5_261,
  'src/noyau/voile-au-corps-a-corps.hors-store.test.ts': 5_239,
  'src/noyau/approches-et-lieux-du-deplacement-libre.hors-store.test.ts': 5_231,
  'src/noyau/garde.hors-store.test.ts': 5_217,
  'src/noyau/sorts-du-corps.hors-store.test.ts': 5_191,
  'src/noyau/progression-du-familier.hors-store.test.ts': 5_181,
  'src/noyau/combat/dons-de-khaine.hors-store.test.ts': 5_177,
  'src/noyau/out-of-combat-upkeep.test.ts': 5_161,
  'src/noyau/tour-de-campagne-sieges.hors-store.test.ts': 5_107,
  'src/noyau/foule-du-domaine.hors-store.test.ts': 5_106,
  'src/noyau/solde-des-hommes.hors-store.test.ts': 5_097,
  'src/noyau/talents-a-l-interlude.hors-store.test.ts': 5_093,
  'projets/lustrie/suites/recette.test.ts': 5_092,
  'src/noyau/sorts-12.hors-store.test.ts': 5_091,
  'src/noyau/rate-de-salve.hors-store.test.ts': 5_090,
  'src/hote/meteo-codex-vivant.hors-store.test.ts': 5_048,
  'src/noyau/activites-criminelles.hors-store.test.ts': 5_014,
  'src/data/schemas/grammaire/jet-partage.test.ts': 5_005,
  'src/noyau/voyage-par-etapes.hors-store.test.ts': 4_993,
  'src/data/spec-libelle-guard.test.ts': 4_985,
  'hotes/kit/commerce.hors-store.test.ts': 4_947,
  'projets/roguelite/src/ui/combat.test.ts': 4_945,
  'src/data/schemas/defs/personnages/careerLevels.test.ts': 4_916,
  'src/data/secondary-ref-integrity.test.ts': 4_900,
  'src/noyau/sorts-aux-clauses-jouees.hors-store.test.ts': 4_900,
  'src/marcheurs-de-flow-guard.test.ts': 4_827,
  'src/data/schemas/defs/magie/domaine-magique-et-trait-annule.test.ts': 4_805,
  'src/noyau/scenarios/graveur-de-runes.hors-store.test.ts': 4_803,
  'src/noyau/profils-de-compagnie.hors-store.test.ts': 4_726,
  'src/data/schemas/source/decoupe.test.ts': 4_724,
  'hotes/pions/editeurDuPlateau.test.ts': 4_720,
  'src/noyau/jauge-tenue.hors-store.test.ts': 4_720,
  'src/noyau/portee-des-clauses-de-sorts.hors-store.test.ts': 4_716,
  'src/noyau/affairesDeVille.hors-store.test.ts': 4_688,
  'src/noyau/abordage-d-un-engin.hors-store.test.ts': 4_671,
  'src/noyau/codex/registry.test.ts': 4_671,
  'src/noyau/tour-de-campagne-compagnies.hors-store.test.ts': 4_658,
  'src/noyau/reserve-du-vehicule.hors-store.test.ts': 4_615,
  'src/noyau/endeavours-5e.hors-store.test.ts': 4_613,
  'src/noyau/siegesDuTour.hors-store.test.ts': 4_601,
  'src/noyau/lancementDeScenario.hors-store.test.ts': 4_599,
  'hotes/pions/ecranDeCombat.test.ts': 4_597,
  'src/noyau/stupide.hors-store.test.ts': 4_591,
  'src/data/grammaire-guard.test.ts': 4_587,
  'src/hote/editeur-tirage.test.ts': 4_580,
  'src/noyau/apprentissage-du-familier.hors-store.test.ts': 4_577,
  'src/noyau/mort-du-familier.hors-store.test.ts': 4_571,
  'src/noyau/scenarios/contact-a-travers-un-sol.hors-store.test.ts': 4_562,
  'src/noyau/localisation-relancee-figee.hors-store.test.ts': 4_517,
  'src/noyau/deroute.hors-store.test.ts': 4_514,
  'src/noyau/codex/session.test.ts': 4_468,
  'src/noyau/croisement.hors-store.test.ts': 4_442,
  'src/noyau/graver-une-rune.hors-store.test.ts': 4_433,
  'src/noyau/blessures-transition.hors-store.test.ts': 4_408,
  'src/noyau/voyage-milieu-ferme.hors-store.test.ts': 4_344,
  'src/noyau/defense-d-un-engin.hors-store.test.ts': 4_340,
  'src/in-battle-find-guard.test.ts': 4_337,
  'src/noyau/codex/fiche-de-manoeuvre.hors-store.test.ts': 4_329,
  'src/noyau/matieres-d-ouvrage.hors-store.test.ts': 4_328,
  'src/noyau/tour-de-campagne-factions.hors-store.test.ts': 4_306,
  'src/noyau/objets-changes-par-un-sort.hors-store.test.ts': 4_301,
  'src/hote/memoireDesGestes.hors-store.test.ts': 4_296,
  'projets/jeu-de-role/suites/arene-flow.hors-store.test.ts': 4_293,
  'projets/atelier-pnj/suites/conversion-v2.test.ts': 4_290,
  'src/hote/coop/jet-fige-coop.hors-store.test.ts': 4_288,
  'src/noyau/postes-d-un-engin.hors-store.test.ts': 4_250,
  'src/data/slots-contrat.test.ts': 4_245,
  'src/noyau/assistant-animal.hors-store.test.ts': 4_222,
  'src/data/schema-contract.test.ts': 4_215,
  'src/data/validateEntry.test.ts': 4_184,
  'src/scenes/dialogue-jamais-ouvert.test.ts': 4_162,
  'src/noyau/tour-de-campagne-logis.hors-store.test.ts': 4_121,
  'src/noyau/reprises-des-sorts-en-jeu.hors-store.test.ts': 4_074,
  'src/noyau/chasse.hors-store.test.ts': 4_057,
  'src/noyau/perte-hors-coup.hors-store.test.ts': 4_056,
  'src/noyau/scenarioEnBataille.hors-store.test.ts': 4_042,
  'src/noyau/partie.hors-store.test.ts': 4_035,
  'src/noyau/charge-suite-de-tour.hors-store.test.ts': 4_032,
  'src/noyau/touches-de-projectile.hors-store.test.ts': 4_017,
  'src/noyau/combat/charge-de-choc.hors-store.test.ts': 3_997,
  'projets/jeu-de-role/suites/routes-et-rivage.test.ts': 3_982,
  'src/cles-de-stockage-guard.test.ts': 3_969,
  'src/noyau/sort-commun-au-domaine.hors-store.test.ts': 3_928,
  'src/noyau/edition/piecesDuTrace.test.ts': 3_918,
  'projets/atelier-pnj/suites/foundry.test.ts': 3_913,
  'src/noyau/charge-d-un-vehicule.hors-store.test.ts': 3_911,
  'src/noyau/test-subi-hors-combat.hors-store.test.ts': 3_894,
  'src/scenes/dialogue-label-sans-test.test.ts': 3_885,
  'src/data/wallIndex-corpus.test.ts': 3_876,
  'src/noyau/sorts-de-la-mer.hors-store.test.ts': 3_847,
  'src/noyau/fouille-du-vainqueur.hors-store.test.ts': 3_838,
  'src/noyau/sorts-2.hors-store.test.ts': 3_828,
  'src/noyau/ouvrages.hors-store.test.ts': 3_806,
  'src/noyau/monde/espaceDeLaScene.test.ts': 3_769,
  'src/noyau/eperonnage-d-un-engin.hors-store.test.ts': 3_712,
  'src/noyau/sorts-6.hors-store.test.ts': 3_712,
  'src/noyau/intrigueFlow.hors-store.test.ts': 3_683,
  'src/noyau/mission-du-contremaitre.hors-store.test.ts': 3_673,
  'src/noyau/sorts-de-dhar-composes.hors-store.test.ts': 3_643,
  'projets/jeu-de-role/suites/flow-de-scene-des-paquets.test.ts': 3_636,
  'src/noyau/interlude-offres.hors-store.test.ts': 3_633,
  'hotes/texte/tour.hors-store.test.ts': 3_616,
  'src/noyau/mer-coque.hors-store.test.ts': 3_615,
  'src/noyau/lien-spirituel.hors-store.test.ts': 3_604,
  'src/noyau/dr-du-porteur-par-site.hors-store.test.ts': 3_598,
  'src/noyau/offrir-des-recrues.hors-store.test.ts': 3_598,
  'src/data/schemas/defs/objets/trappings.test.ts': 3_595,
  'src/noyau/hommes-de-main.hors-store.test.ts': 3_590,
  'src/noyau/combat/manoeuvre-a-test.hors-store.test.ts': 3_587,
  'src/data/rubriques-imprimees.test.ts': 3_575,
  'src/noyau/statbloc-et-niveaux-a-la-porte.test.ts': 3_570,
  'src/noyau/focalisation-auto.hors-store.test.ts': 3_562,
  'projets/atelier-des-villes/suites/terrain.test.ts': 3_545,
  'projets/roguelite/src/ui/etats.test.ts': 3_524,
  'projets/malepierre/suites/especes-du-livre.test.ts': 3_509,
  'src/noyau/sorts-9.hors-store.test.ts': 3_509,
  'src/data/variants-integrity.test.ts': 3_466,
  'src/hote/candidats.hors-store.test.ts': 3_463,
  'src/construction-de-fragment-guard.test.ts': 3_443,
  'src/noyau/sorts-5.hors-store.test.ts': 3_427,
  'hotes/texte/compagnies.hors-store.test.ts': 3_411,
  'src/noyau/mer-orientation.hors-store.test.ts': 3_403,
  'src/noyau/structure-combat.hors-store.test.ts': 3_400,
  'src/hote/coop/table.hors-store.test.ts': 3_393,
  'projets/jeu-de-role/suites/butin-des-vaincus.hors-store.test.ts': 3_392,
  'projets/roguelite/src/jeu/rencontre-sans-impasse.hors-store.test.ts': 3_387,
  'src/noyau/sorts-du-savoir.hors-store.test.ts': 3_385,
  'src/noyau/monde/volume/worldTris.test.ts': 3_362,
  'src/noyau/oubli.hors-store.test.ts': 3_345,
  'projets/jeu-de-role/suites/edo-ch1-sosie.hors-store.test.ts': 3_323,
  'src/noyau/mer-equipage.hors-store.test.ts': 3_310,
  'src/noyau/activite-confiee.hors-store.test.ts': 3_300,
  'src/ts-program-fabrique-guard.test.ts': 3_298,
  'src/noyau/attaques-subies.hors-store.test.ts': 3_292,
  'src/noyau/chasser-et-pieger-en-voyage.hors-store.test.ts': 3_290,
  'src/noyau/creation/defauts.test.ts': 3_286,
  'src/noyau/objets-des-sorts.hors-store.test.ts': 3_285,
  'src/noyau/critiques-crb.hors-store.test.ts': 3_283,
  'src/noyau/monde/spawn.test.ts': 3_278,
  'src/noyau/jet-de-vapeur.hors-store.test.ts': 3_272,
  'src/noyau/revenus-du-contrebandier.hors-store.test.ts': 3_268,
  'src/noyau/zones-des-sorts.hors-store.test.ts': 3_265,
  'src/noyau/touche-sans-degats-au-coeur-5e.hors-store.test.ts': 3_250,
  'projets/jeu-de-role/suites/specs-et-ops-des-paquets.test.ts': 3_240,
  'projets/jeu-de-role/suites/edo-ch1-billet.hors-store.test.ts': 3_220,
  'projets/lustrie/suites/catalogue.test.ts': 3_218,
  'src/noyau/sorts-8.hors-store.test.ts': 3_207,
  'src/hote/domaines.hors-store.test.ts': 3_200,
  'src/noyau/preparer-le-depart.hors-store.test.ts': 3_195,
  'src/hote/editeur-sous-catalogue.test.ts': 3_143,
  'src/difficulte-par-defaut-guard.test.ts': 3_135,
  'src/noyau/relance-de-l-attaque.hors-store.test.ts': 3_123,
  'projets/jeu-de-role/suites/vue-des-ponts-et-d-enceinte.test.ts': 3_121,
  'src/noyau/recolteDeLaCreature.test.ts': 3_075,
  'src/noyau/accueil.hors-store.test.ts': 3_068,
  'src/noyau/combat/desarconnement.hors-store.test.ts': 3_061,
  'src/noyau/monde/volume/toits.test.ts': 3_059,
  'src/noyau/option-du-sort.hors-store.test.ts': 3_056,
  'src/noyau/raison-du-refus.hors-store.test.ts': 3_053,
  'src/noyau/approches.hors-store.test.ts': 3_049,
  'src/noyau/sorts-a-options-du-livre-de-base.hors-store.test.ts': 3_045,
  'src/noyau/sorts-11.hors-store.test.ts': 3_030,
  'projets/roguelite/src/jeu/rang-et-consigne.test.ts': 3_024,
  'src/noyau/defauts-de-rune.hors-store.test.ts': 3_024,
  'src/hote/fins-de-campagne.hors-store.test.ts': 3_021,
  'src/noyau/critique-selon-le-navire.hors-store.test.ts': 3_015,
  'src/noyau/camps.hors-store.test.ts': 3_006,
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
 *  admet le K-ième. Mesuré à 219 min le 2026-12-29. Ne se relève que sur l'accord de l'utilisateur : une suite qui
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
