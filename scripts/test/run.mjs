#!/usr/bin/env node
// Lanceur de Vitest pour le dépôt. WFRP_TEST_PARTIE=i/K joue une partie de la suite (CI), prise dans la sélection de la zone
// WFRP_TEST_ZONE quand elle est posée (#5037 L2), sans les essais de WFRP_TEST_ECARTES (#5041) : les paquets qu'elle prend à
// la file commune (fileCommune.mjs), ou, sans file, une tranche disjointe.
// Le régime demandé borne les workers par la mémoire disponible. La sortie et le verdict sont
// enregistrés au fil de l’eau sous node_modules/.cache/vitest-run-<pid>.txt.
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import {
  bilanDiagnostic,
  bornesWorkers,
  demandeWorkers,
  maxWorkersMono,
  capaciteDuLanceur,
  compterSentinelles,
  fichiersNommes,
  enteteCapture,
  envEnfant,
  environnementDe,
  grouperParEnvironnement,
  lourdsDAbord,
  partieDe,
  regimeDeArgv,
  porteBilan,
  refusDePartie,
  trancher,
  VARIABLE_PARTIE,
  VARIABLE_ECARTES,
  VARIABLE_ZONE,
  resumeLancement,
  SENTINELLES,
  separerArguments,
  cheminsGlobSuspects,
  FICHIER_RENDU,
  fichierVertDe,
  ERREURS_HORS_D_UN_TEST,
  jugerLeTravail,
  SILENCE_MAX_MS,
  TAS_UTILISE,
  ateliersMorts,
  nomDAtelier,
} from './partition.mjs'
import { VARIABLE_PARTAGE } from './partage.mjs'
import { SORT_D_UN_PAQUET, VARIABLE_JETON, ouvrirLaFile, paquetsDe } from './fileCommune.mjs'
import { vertsDesEssaisPrecedents } from './relance.mjs'
import { refusOutillageLocal } from '../outillage-local.mjs'
import { IDENTITE_MESUREE } from './identiteMesuree.mjs'
import { prendreVerrouAsync, tenantEnUneLigne } from './verrou.mjs'
import { verrouGestesLourds } from './verrouGestesLourds.mjs'
import { CODE_DIFFERE, codeEnfant } from '../guards/lib/codesDeSortie.mjs'
import { PEREMPTION_MS, purgerPerimes } from '../guards/lib/purgerPerimes.mjs'
import { suiteVitestDuDepot } from '../guards/lib/suiteVitest.mjs'
import { selectionDeLaZone } from './selectionDeZone.mjs'

export async function lancerTests({ racine = fileURLToPath(new URL('../..', import.meta.url)), verrou: instance, env = process.env, argv = process.argv.slice(2), signal, enumerer = suiteVitestDuDepot, selectionner = selectionDeLaZone, enfant = spawn, silenceMaxMs = SILENCE_MAX_MS, dejaVerts = vertsDesEssaisPrecedents } = {}) {
  const RACINE = racine
  const VITEST = path.join(RACINE, 'node_modules/vitest/vitest.mjs')
  // Outillage LOCAL exigé AVANT tout lancement (#1679 L1c) : sans `node_modules/vitest` dans CET
  // arbre, la remontée de Node servirait le vitest d'un AUTRE arbre au lieu d'échouer.
  const refusVitest = refusOutillageLocal(RACINE, 'vitest', VITEST)
  if (refusVitest) {
    console.error(refusVitest)
    return 2
  }
  // Atelier isolé de la configuration de tranche, ignoré par Git.
  const ATELIERS = path.join(RACINE, 'node_modules/.vitest-split')
  // Le partage des workers vit hors de l'arbre, que la garde d'écriture des essais leur ferme.
  const PARTAGES = path.join(os.tmpdir(), 'wfrp-vitest-partage')
  const [ATELIER, PARTAGE] = [ATELIERS, PARTAGES].map((d) => path.join(d, nomDAtelier(process.pid, performance.timeOrigin)))
  const CACHE = path.join(RACINE, 'node_modules/.cache')
  // Un fichier PAR PID : deux sessions concurrentes ne s'écrasent pas.
  const CAPTURE = path.join(CACHE, `vitest-run-${process.pid}.txt`)

  // Windows refuse d'effacer un fichier encore tenu par un enfant fraîchement tué : l'échec de
  // suppression se signale sur stderr, il ne change pas le verdict de la suite.
  const supprimer = (cible) => {
    try {
      fs.rmSync(cible, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    } catch (e) {
      process.stderr.write(`[test] suppression de ${cible} impossible : ${e.message}\n`)
    }
  }

  /** Ateliers des lanceurs morts (suppression refusée sur le coup, machine éteinte en plein run) :
   *  le lanceur suivant les balaie, ceux des lanceurs vivants restent intacts. */
  const balayerAteliersMorts = () => {
    for (const dossier of [ATELIERS, PARTAGES]) {
      const noms = fs.existsSync(dossier) ? fs.readdirSync(dossier) : []
      for (const nom of ateliersMorts(noms, { pid: process.pid, identite: IDENTITE_MESUREE })) supprimer(path.join(dossier, nom))
    }
  }

  const posix = (p) => p.split(path.sep).join('/')

  const DEBUT = Date.now()
  const ARGV_DU_LANCEUR = argv
  const REGIME = regimeDeArgv(ARGV_DU_LANCEUR)
  if (REGIME.refus) {
    console.error(`[test] REFUS — ${REGIME.refus}`)
    return 2
  }
  const DEMANDE = demandeWorkers(REGIME.argv)
  if (DEMANDE.refus) {
    console.error(`[test] REFUS — ${DEMANDE.refus}`)
    return 2
  }
  const ARGV = DEMANDE.argv
  const { filtres } = separerArguments(ARGV, (t) => fs.existsSync(path.resolve(RACINE, t)))
  const PARTIE = partieDe(env[VARIABLE_PARTIE])
  const refusPartie = PARTIE?.refus ?? (PARTIE ? refusDePartie({ filtres, argv: ARGV_DU_LANCEUR }) : null)
  if (refusPartie) {
    console.error(`[test] REFUS — ${refusPartie}`)
    return 2
  }
  const configuration = instance ?? verrouGestesLourds(RACINE)
  const verrou = await prendreVerrouAsync({
    ...configuration, env, signal, cwd: RACINE,
    commande: [process.execPath, 'scripts/test/run.mjs', ...argv].join(' '),
    attente: { ...configuration.attente, annoncer: (tenant) => console.error('[verrou] ' + tenantEnUneLigne(tenant)) },
  })
  if (verrou.etat !== 'pris') { console.error(verrou.message); return CODE_DIFFERE }
  const ENV = envEnfant({ ...env, ...verrou.env, [VARIABLE_PARTAGE]: PARTAGE })
  // Mémoire DISPONIBLE, pas totale : ce que ce processus peut encore obtenir au lancement, limite de
  // cgroup et autres processus déjà servis — c'est elle que les workers se partagent (#1801).
  const CAPACITE = capaciteDuLanceur(env, REGIME.regime, fichiersNommes(filtres, (f) => fs.statSync(path.resolve(RACINE, f)).isFile()))
  if (CAPACITE.refus) {
    console.error('[memoire] ' + CAPACITE.refus + ' : minimum ' + CAPACITE.minimumMo + ' Mo, disponible ' + CAPACITE.memoireMo + ' Mo')
    verrou.liberer()
    return CODE_DIFFERE
  }
  console.log('[memoire] admission Vitest : ' + JSON.stringify(CAPACITE))
  const CPUS = CAPACITE.servis
  const refuserDemande = (plafond) => {
    if (DEMANDE.maxWorkers === null || DEMANDE.maxWorkers <= plafond) return false
    console.error('[memoire] CONCURRENCE_SUPERIEURE_CAPACITE : maxWorkers admis ' + plafond)
    return true
  }
  // Enfants Vitest vivants, chacun avec la promesse de son `close` : l'atelier et le verrou ne se rendent
  // qu'après le `close` de tous. Un arrêt (signal du lanceur, annulation) est relayé à chacun et interdit
  // tout lancement ultérieur.
  const enfants = new Map()
  let arret = null
  const arreter = (s) => {
    arret ??= s
    for (const p of enfants.keys()) p.kill(s)
  }
  const annuler = () => arreter('SIGTERM')
  signal?.addEventListener('abort', annuler, { once: true })
  process.on('SIGINT', arreter)
  process.on('SIGTERM', arreter)

  let fdCapture = null
  const ecrireCapture = (texte) => {
    if (fdCapture === null) return
    try {
      fs.writeSync(fdCapture, texte)
    } catch (e) {
      fdCapture = null
      process.stderr.write(`[test] capture interrompue : ${e.message}\n`)
    }
  }
  /** Motif de nom d'une capture : `vitest-run-<pid>.txt` — une par run, un run en cours garde la sienne. */
  const MOTIF_CAPTURE = /^vitest-run-\d+\.txt$/

  try {
    fs.mkdirSync(CACHE, { recursive: true })
    purgerPerimes({ dossier: CACHE, motif: MOTIF_CAPTURE, ageMs: PEREMPTION_MS })
    fdCapture = fs.openSync(CAPTURE, 'w')
    ecrireCapture(
      enteteCapture({
        commande: [process.execPath, 'scripts/test/run.mjs', ...argv].join(' '),
        pid: process.pid,
        cwd: RACINE,
        date: new Date(),
      }),
    )
  } catch (e) {
    fdCapture = null
    process.stderr.write(`[test] capture impossible (${CAPTURE}) : ${e.message}\n`)
  }

  // Ce que le lanceur sait du run au moment du résumé : bilan vu, et dernières lignes utiles.
  const vu = { bilan: false, erreur: [], tout: [] }
  const empiler = (file, ligne) => {
    if (ligne.trim() === '') return
    file.push(ligne)
    if (file.length > 20) file.shift()
  }
  const compteSentinelles = compterSentinelles([])
  let tasMaxMo = null
  // Les fichiers de la partie sans verdict, ceux sans échec, et l'heure de la dernière ligne de Vitest.
  const sansVerdict = new Set()
  const verts = new Set()
  let erreurHorsDUnTest = false
  let paquets = []
  const paquetsVus = new Set()
  const durees = {}
  let derniereLigne = null
  const observer = (ligne, erreur) => {
    if (porteBilan(ligne)) vu.bilan = true
    derniereLigne = Date.now()
    const rendu = ligne.match(FICHIER_RENDU)
    if (rendu) {
      sansVerdict.delete(rendu[2])
      durees[rendu[2]] = Number(rendu[3] ?? 0)
    }
    const vert = fichierVertDe(ligne)
    if (vert) verts.add(vert)
    if (ERREURS_HORS_D_UN_TEST.test(ligne)) erreurHorsDUnTest = true
    const sort = ligne.match(SORT_D_UN_PAQUET)
    if (sort) paquetsVus.add(sort[1])
    if (sort?.[2] === 'pris') for (const f of paquets[sort[1]]) sansVerdict.add(f)
    const tas = ligne.match(TAS_UTILISE)
    if (tas) tasMaxMo = Math.max(tasMaxMo ?? 0, Number(tas[1]))
    const ajout = compterSentinelles([ligne])
    for (const [libelle] of SENTINELLES) compteSentinelles[libelle] += ajout[libelle]
    empiler(erreur ? vu.erreur : vu.tout, ligne)
  }

  // La charge ne se lit qu'AU FIL du run : un pic passé est introuvable après coup. Deux maxima,
  // relevés toutes les 2 s — mémoire SYSTÈME (les processus Vitest sont des enfants) et rss du
  // lanceur. La minuterie est `unref`ée : elle ne retient jamais la sortie du processus.
  const memoire = { systemeMax: 0, rssMax: 0 }
  const echantillonnerMemoire = () => {
    memoire.systemeMax = Math.max(memoire.systemeMax, os.totalmem() - os.freemem())
    memoire.rssMax = Math.max(memoire.rssMax, process.memoryUsage.rss())
  }
  echantillonnerMemoire()
  const minuterieMemoire = setInterval(echantillonnerMemoire, 2000)
  minuterieMemoire.unref()

  /** Un test qui tourne sans fin tient son worker et tait Vitest : la partie s'arrête sur les noms, sans attendre le plafond du job. */
  const veillerAuSilence = () => {
    if (arret || !(sansVerdict.size || paquetsVus.size < paquets.length) || Date.now() - derniereLigne < silenceMaxMs) return
    const ligne = `[partie] Vitest muet depuis ${Math.round(silenceMaxMs / 60_000)} min, fichier(s) sans verdict : ${[...sansVerdict].slice(0, 20).join(', ')}`
    process.stderr.write(`${ligne}\n`)
    ecrireCapture(`${ligne}\n`)
    observer(ligne, true)
    arreter('SIGTERM')
  }
  const minuterieSilence = setInterval(veillerAuSilence, Math.min(silenceMaxMs, 10_000))
  minuterieSilence.unref()

  /** Relais d'un flux d'enfant : vers la sortie du lanceur ET vers la capture, ligne à ligne. */
  const relayer = (flux, sortie, { prefixe = '', erreur = false } = {}) => {
    let reste = ''
    flux.setEncoding('utf8')
    const poser = (l) => {
      ecrireCapture(`${prefixe}${l}\n`)
      sortie.write(`${prefixe}${l}\n`)
      observer(l, erreur)
    }
    flux.on('data', (d) => {
      const lignes = (reste + d).split('\n')
      reste = lignes.pop()
      for (const l of lignes) poser(l)
    })
    flux.on('end', () => {
      if (reste) poser(reste)
    })
  }

  /** Un processus Vitest lancé directement, sorties relayées : rend son code (`codeEnfant`), 1 si son
   *  lancement ou son arrêt échoue, ou si un arrêt est déjà demandé. */
  function lancerVitest(args, prefixe = '') {
    if (arret || signal?.aborted) return Promise.resolve(1)
    const echouer = (quoi, e) => {
      const ligne = prefixe + '[test] ' + quoi + ' : ' + e.message
      process.stderr.write(ligne + '\n'); ecrireCapture(ligne + '\n'); observer(ligne, true)
      arreter('SIGTERM')
    }
    let p
    try {
      p = enfant(process.execPath, args, { cwd: RACINE, env: ENV, stdio: ['inherit', 'pipe', 'pipe'] })
    } catch (e) {
      echouer('lancement de Vitest impossible', e)
      return Promise.resolve(1)
    }
    relayer(p.stdout, process.stdout, { prefixe })
    relayer(p.stderr, process.stderr, { prefixe, erreur: true })
    let echec = false
    const fin = new Promise((res) => {
      p.on('error', (e) => {
        echec = true
        echouer(p.pid === undefined ? 'lancement de Vitest impossible' : `arrêt du processus Vitest ${p.pid} impossible`, e)
      })
      p.on('close', (code, s) => {
        enfants.delete(p)
        res(echec ? 1 : codeEnfant(code, s))
      })
    })
    enfants.set(p, fin)
    return fin
  }

  function lancer(args) {
    if (refuserDemande(Math.min(CAPACITE.portes, maxWorkersMono(CPUS)))) return Promise.resolve(2)
    return lancerVitest([VITEST, 'run', ...bornesWorkers(args, CPUS, DEMANDE), ...args])
  }

  /** Config Vitest générée dans l'atelier : celle de `vitest.config.ts`, `include` REMPLACÉ par `inclus`, et les réglages de la
   *  file commune quand la partie y joue ses `paquets`. */
  function ecrireConfig(nom, inclus) {
    const reglages = paquets.length ? `, ...reglagesDeLaFile(${JSON.stringify(paquets)}, ${JSON.stringify(RACINE)})` : ''
    const config = path.join(ATELIER, `vitest.${nom}.config.ts`)
    fs.writeFileSync(
      config,
      `// Généré par scripts/test/run.mjs à chaque lancement — jamais édité, jamais committé.\n` +
        `import base from ${JSON.stringify(posix(path.join(RACINE, 'vitest.config.ts')))};\n` +
        (paquets.length ? `import { reglagesDeLaFile } from ${JSON.stringify(posix(fileURLToPath(new URL('./fileCommune.mjs', import.meta.url))))};\n` : '') +
        // `mergeConfig` CONCATÈNE les `include` (mesuré 2026-08-23) : l'étalement explicite est
        // le seul moyen de REMPLACER la liste du fichier de base.
        `export default { ...base, root: ${JSON.stringify(posix(RACINE))}, ` +
        `test: { ...base.test, include: ${JSON.stringify(inclus)}${reglages} } };\n`,
    )
    return config
  }

  async function principal() {
    if (signal?.aborted) return 1
    if (!PARTIE) return lancer(ARGV)

    let suite
    try {
      suite = enumerer(RACINE, { env: ENV })
    } catch (e) {
      const refus = `[test] REFUS — énumération de la suite impossible : ${e.message}\n`
      process.stderr.write(refus)
      ecrireCapture(refus)
      observer(refus, true)
      return 1
    }
    const zone = env[VARIABLE_ZONE]
    if (zone) {
      let selection
      try {
        selection = selectionner({ racine: RACINE, suite, zone, env: ENV })
      } catch (e) {
        selection = { fichiers: suite, entiere: `dérivation en échec : ${e.message}`, motifs: {} }
      }
      const ligneZone = selection.entiere === null
        ? `[zone] ${zone} : ${selection.fichiers.length} fichier(s) sur ${suite.length} · ${Object.entries(selection.motifs).map(([m, n]) => `${m} ${n}`).join(', ')}\n`
        : `[zone] ${zone} : suite entière — ${selection.entiere}\n`
      process.stdout.write(ligneZone)
      ecrireCapture(ligneZone)
      suite = selection.fichiers
    }
    const ecartes = new Set((env[VARIABLE_ECARTES] ?? '').split(' ').filter((f) => suite.includes(f)))
    if (ecartes.size) {
      const ligneEcartes = `[écartés] ${ecartes.size} fichier(s) dont le push ne touche pas le sujet, joués sur \`main\` après la fusion :\n${[...ecartes].map((f) => `  ${f}\n`).join('')}`
      process.stdout.write(ligneEcartes)
      ecrireCapture(ligneEcartes)
      suite = suite.filter((f) => !ecartes.has(f))
    }
    const prouves = dejaVerts(env, RACINE)
    if (prouves.size) {
      const ligneProuves = `[relance] ${prouves.size} fichier(s) déjà vert(s) à ce commit aux essais précédents, non rejoué(s)\n`
      process.stdout.write(ligneProuves)
      ecrireCapture(ligneProuves)
      suite = suite.filter((f) => !prouves.has(f))
    }
    let ouverture
    if (env[VARIABLE_JETON] && suite.length) {
      const lireEnvironnement = (f) => environnementDe(fs.readFileSync(path.join(RACINE, f), 'utf8'))
      const enPaquets = paquetsDe(grouperParEnvironnement(lourdsDAbord(suite, (f) => f), lireEnvironnement))
      ouverture = await ouvrirLaFile(env, PARTIE, enPaquets)
      if (ouverture === 'prise') paquets = enPaquets
    }
    // Relancée sans file, ou reprise dans le même essai, une partie joue tout ce qui reste : aucune autre ne le lui doit.
    const seule = Number(env.GITHUB_RUN_ATTEMPT) > 1 || ouverture === 'refusee'
    const tranche = trancher(suite, paquets.length || seule ? { i: 1, k: 1 } : PARTIE)
    const ligne = paquets.length
      ? `[file] ${suite.length} fichier(s) en ${paquets.length} paquet(s), à partager entre ${PARTIE.k} parties · empreinte ${tranche.empreinte}\n`
      : `[partie] ${PARTIE.i}/${PARTIE.k} : ${tranche.fichiers.length} fichier(s) sur ${suite.length}` +
        ` · empreinte ${tranche.empreinte} · liste ${tranche.empreinteListe}\n`
    process.stdout.write(ligne)
    ecrireCapture(ligne)
    if (!tranche.fichiers.length && (zone || prouves.size)) return 0
    const suspects = cheminsGlobSuspects(tranche.fichiers)
    if (suspects.length) {
      const refus = `[partie] chemin à métacaractère de glob, tranche inexprimable en \`include\` : ${suspects[0]}`
      process.stderr.write(`${refus}\n`)
      ecrireCapture(`${refus}\n`)
      observer(refus, true)
      return 1
    }

    balayerAteliersMorts()
    fs.mkdirSync(ATELIER, { recursive: true })
    if (!paquets.length) for (const f of tranche.fichiers) sansVerdict.add(f)
    derniereLigne = Date.now()
    const joue = await lancer(['--config', ecrireConfig('partie', tranche.fichiers), ...ARGV])
    const rendus = Object.keys(durees).length
    const { bilan, refus } = jugerLeTravail(durees, suite)
    if (paquetsVus.size < paquets.length) refus.push(`${paquets.length - paquetsVus.size} paquet(s) ni pris ni laissé(s)`)
    if (sansVerdict.size) refus.push(`fichier(s) sans verdict : ${[...sansVerdict].slice(0, 20).join(', ')}`)
    // Une relance s'appuie sur ces verts (`vertsDuJournal`) : aucun quand le rouge ne tient pas aux seuls fichiers.
    const prouvable = !refus.length && !erreurHorsDUnTest && (joue === 0 || verts.size < rendus)
    for (const l of [
      ...(paquets.length ? [`[partie] ${PARTIE.i}/${PARTIE.k} : ${rendus} fichier(s) sur ${suite.length}`] : []),
      `[travail] partie ${PARTIE.i}/${PARTIE.k} : ${bilan}`,
      ...refus.map((r) => `[travail] REFUS — ${r}`),
      ...(prouvable ? [`[verts] ${verts.size}`] : []),
    ]) {
      process.stdout.write(`${l}\n`)
      ecrireCapture(`${l}\n`)
      observer(l, false)
    }
    return joue || (refus.length ? 1 : 0)
  }

  let code
  try {
    code = await principal()
  } finally {
    arreter('SIGTERM')
    await Promise.all(enfants.values())
    process.removeListener('SIGINT', arreter)
    process.removeListener('SIGTERM', arreter)
    signal?.removeEventListener('abort', annuler)
    clearInterval(minuterieMemoire)
    clearInterval(minuterieSilence)
    supprimer(ATELIER)
    supprimer(PARTAGE)
    verrou.liberer()
  }
  echantillonnerMemoire()
  // Le bloc `[diag]` précède le résumé (dont la ligne `capture :` clôt la sortie) et, dans le
  // fichier, la ligne `status:` — un run lu à travers un pont d'outillage garde ainsi sa mesure.
  const diagnostic = bilanDiagnostic(compteSentinelles, {
    capacite: CAPACITE,
    memGo: os.totalmem() / 2 ** 30,
    memMaxGo: memoire.systemeMax / 2 ** 30,
    rssMaxMo: memoire.rssMax / 2 ** 20,
    secondes: (Date.now() - DEBUT) / 1000,
    maxWorkers: bornesWorkers(ARGV, CPUS, DEMANDE)[0].split('=')[1],
    tasMaxMo,
  })
  process.stdout.write(diagnostic)
  ecrireCapture(diagnostic)
  process.stdout.write(
    resumeLancement({
      statut: code,
      bilan: vu.bilan,
      queue: vu.erreur.length ? vu.erreur : vu.tout,
      capture: CAPTURE,
    }),
  )
  ecrireCapture(`status: ${code}\n`)
  if (fdCapture !== null) {
    try {
      fs.closeSync(fdCapture)
    } catch {
      fdCapture = null
    }
  }
  return code
}

if (import.meta.main) process.exitCode = await lancerTests()
