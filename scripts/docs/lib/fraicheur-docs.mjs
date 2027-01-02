import { createHash } from 'node:crypto'
import { accessSync, constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { shaDe } from '../../guards/lib/git/histoire.mjs'
import { listerImage } from '../../guards/lib/git/images.mjs'
import { INDEX, TRAVAIL } from '../../guards/lib/git/reperes.mjs'
import { cheminGit, depotDe, racineDe, relireRequeteMesuree } from '../../guards/lib/gitPorte.mjs'
import { cheminAbsent, correspondGlob, listerArbre, listerEntrees } from '../../guards/lib/lister.mjs'
import { porteDeTousLesProjets } from '../../guards/lib/porteDesProjets.mjs'
import { canoniser, canoniserParDossier, dansLaMesure, memoireDeCanonisation, projeterListingMesure, relatifEntreCheminsCanoniques } from './chemin-mesure.mjs'
import { perimetreDeMesure, verifierCiblesPures } from './perimetre-mesure.mjs'
import { estUnDocMarkdown } from './ecriture-derives.mjs'
import { ecrireJsonAtomique } from '../../guards/lib/ecritureJsonAtomique.mjs'
import { sousLEpoque } from './ecrivain-derives.mjs'
import { clotureDImports, estModule } from '../../guards/lib/importGraph.mjs'
import { estSuiteVitest } from '../../guards/lib/fichierVitest.mjs'
import { gitDirDe } from '../../hooks/barriere-outil.mjs'

import { CACHE_FRAICHEUR } from './cache-fraicheur.mjs'
import { GENERATORS, validerDeclaration } from './cibles-generees.mjs'
import { estObjet } from '../../../src/lib/objet.mjs'
const empreinte = (bytes) => createHash('sha256').update(bytes).digest('hex')
const egaux = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const RACINE_OUTILLAGE = fileURLToPath(new URL('../../../', import.meta.url))

const OUTILS = ['package.json', 'package-lock.json']
const PRECHARGES = ['scripts/docs/lib/enregistreur-lectures.mjs', 'scripts/docs/lib/enregistreur-hooks.mjs']
const LANCEUR = 'scripts/docs/build-all.mjs'
const LIB_DES_DOCS = 'scripts/docs/lib'
const fichiersDeLaLib = (racine = RACINE_OUTILLAGE, absent = 'lever') => listerArbre(path.join(racine, LIB_DES_DOCS), {
  absent, filtre: (rel) => estModule(rel) && !estSuiteVitest(rel),
})
  .map((rel) => `${LIB_DES_DOCS}/${rel}`)

/** #2603 */
export function fichiersDOutillage() {
  return new Set([...clotureDImports(PRECHARGES, { racine: RACINE_OUTILLAGE }), LANCEUR, ...fichiersDeLaLib()])
}

function mesurerOutillage(ancien, memoire) {
  const connus = new Set(ancien?.map(([rel]) => rel))
  if (ancien?.length && fichiersDeLaLib().every((rel) => connus.has(rel)) && ancien.every(([rel, hash]) => hashFichier(RACINE_OUTILLAGE, rel, undefined, memoire) === hash)) return ancien
  return [...fichiersDOutillage()].sort().map((rel) => [rel, hashFichier(RACINE_OUTILLAGE, rel, undefined, memoire)])
}

/** #2603 — la mémoire d'UNE vue : `canoniserParDossier` et chemins sous la racine. */
function memoireDeVue() {
  return { canon: memoireDeCanonisation(), chemins: new Map() }
}

export function nouvelleVue(racine, options, preuve = chargerPreuve(racine), mesures = lireMesure(racine, options, true), outillagePrecedent, perimetre = perimetreDeMesure(racine)) {
  return photographier(racine, options, preuve, mesures, outillagePrecedent, perimetre)
}

/** #2603 */
export function vueApresGenerateur(vue, options, preuve, g, perimetre, ecrits) {
  const motifs = g.targets
  const sorties = new Set([...vue.cibles.get(JSON.stringify(motifs)), ...options.ciblesSurDisque(motifs, vue.racine), ...ecrits])
  const ancetres = new Set([...sorties].flatMap((rel) => {
    const liste = ['']
    for (let parent = path.posix.dirname(rel); parent !== '.'; parent = path.posix.dirname(parent)) liste.push(parent)
    return liste
  }))
  const touche = (rel) => {
    if (sorties.has(rel) || ancetres.has(rel)) return true
    for (let parent = path.posix.dirname(rel); parent !== '.'; parent = path.posix.dirname(parent)) if (sorties.has(parent)) return true
    return false
  }
  const selectionTouchee = (selection) => selection.some((motif) => [...sorties].some((rel) => correspondGlob(rel, motif)))
  return photographier(vue.racine, options, preuve, lireMesure(vue.racine, options, true), undefined, perimetre, { reprise: { vue, touche, selectionTouchee } })
}

/** #2603 */
function vueDeContexte(racine, outillagePrecedent, perimetre = perimetreDeMesure(racine)) {
  const memoire = memoireDeVue()
  return { hashes: new Map(OUTILS.map((rel) => [rel, hashFichier(racine, rel, undefined, memoire)])), outillage: mesurerOutillage(outillagePrecedent, memoire), perimetre, ignores: perimetre.ignores }
}

const mesuresDe = (preuve) => Object.fromEntries(Object.entries(preuve?.generateurs ?? {}).map(([s, r]) => [s, r.mesure]))

function photographier(racine, options, preuve, mesures, outillagePrecedent, perimetre, { reprise, portee, preuveLocale } = {}) {
  const memoire = memoireDeVue()
  const reprendre = (carte, cle, rel, mesurer) => reprise?.vue[carte].has(cle) && !reprise.touche(rel) ? reprise.vue[carte].get(cle) : mesurer()
  const selection = portee ? [portee] : (options.selection ?? options.generateurs)
  const scripts = new Set(selection.map((g) => g.script))
  const entrees = [...Object.entries({ ...mesures, ...mesuresDe(preuve) }), ...Object.entries(mesuresDe(preuveLocale))]
    .filter(([s]) => scripts.has(s)).map(([, e]) => e)
  const motifsDeclares = options.generateurs.flatMap((g) => g.targets)
  const motifs = [motifsDeclares, ...selection.map((g) => g.targets)]
  const selections = new Map(motifs.map((m) => [JSON.stringify(m), m]))
  const cibles = new Map([...selections].map(([cle, m]) => [cle, reprise?.vue.cibles.has(cle) && !reprise.selectionTouchee(m) ? reprise.vue.cibles.get(cle) : options.ciblesSurDisque(m, racine)]))
  // #2586
  const perimetreVu = perimetre ?? perimetreDeMesure(racine)
  const ignores = perimetreVu.ignores
  const haches = selection.flatMap((g) => [g.script, ...cibles.get(JSON.stringify(g.targets))])
  const fichiers = new Set([...OUTILS, ...haches, ...entrees.flatMap((e) => e.fichiers ?? [])])
  const hashes = new Map([...fichiers].map((rel) => [rel, reprendre('hashes', rel, rel, () => hashFichier(racine, rel, undefined, memoire))]))
  const listings = new Map([...new Set(entrees.flatMap((e) => e.dossiers ?? []))].map((rel) => [rel, reprendre('listings', rel, rel, () => listing(racine, rel, memoire))]))
  const requetes = new Map(entrees.flatMap((e) => (e.git ?? []).map((q) => [JSON.stringify(q), q])))
  const git = new Map([...requetes].map(([cle, q]) => [cle, relireRequeteMesuree(depotDe(racine), q)]))
  const demandes = new Map(entrees.flatMap((e) => (e.sondes ?? []).map((q) => [JSON.stringify(q), q])))
  const sondes = new Map([...demandes].map(([cle, q]) => [cle, reprendre('sondes', cle, q.chemin, () => sonde(racine, q, undefined, memoire))]))
  const outillage = mesurerOutillage(outillagePrecedent ?? Object.values(preuve?.generateurs ?? {})[0]?.sources?.contexte?.outillage, memoire)
  const derivees = new Set(cibles.get(JSON.stringify(motifsDeclares)))
  const admissions = new Map()
  const admis = (rel) => {
    let admission = admissions.get(rel)
    if (admission === undefined) admissions.set(rel, (admission = dansLaMesure(rel, ignores, derivees, motifsDeclares)))
    return admission
  }
  return { racine, hashes, listings, git, sondes, ignores, cibles, outillage, perimetre: perimetreVu, memoire, admis }
}

function cheminLexical(racine, relatif) {
  if (typeof relatif !== 'string' || relatif.includes('\\') || path.posix.isAbsolute(relatif)
    || relatif.split('/').some((p) => p === '..' || p === '.') || /^[a-z]:/i.test(relatif)) throw new Error('chemin de preuve invalide')
  return path.resolve(racine, relatif)
}

function cheminSous(racine, relatif, memoire, lien) {
  const cle = `${racine}\0${relatif}`
  const connu = memoire?.chemins.get(cle)
  if (connu !== undefined) return connu
  const absolu = cheminLexical(racine, relatif)
  const canonRacine = memoire ? canoniserParDossier(racine, memoire.canon) : canoniser(racine)
  const canonAbsolu = memoire ? canoniserParDossier(absolu, memoire.canon, lien) : canoniser(absolu)
  if (relatifEntreCheminsCanoniques(canonRacine, canonAbsolu) !== relatif) throw new Error('chemin de preuve hors racine')
  memoire?.chemins.set(cle, absolu)
  return absolu
}

function hashFichier(racine, rel, vue, memoire) {
  if (vue) return vue.hashes.get(rel)
  const absolu = cheminLexical(racine, rel)
  let stat
  let echec
  try { stat = lstatSync(absolu) } catch (e) { echec = e }
  cheminSous(racine, rel, memoire, !stat || stat.isSymbolicLink())
  if (echec) {
    if (cheminAbsent(echec)) return null
    throw echec
  }
  if (!stat.isFile()) throw new Error(`fichier attendu : ${rel}`)
  return empreinte(readFileSync(absolu))
}

function lireMesure(racine, options, facultative = false) {
  let mesure
  try { mesure = JSON.parse(readFileSync(cheminSous(racine, options.sourcesLues), 'utf8')) } catch (e) {
    if (facultative && cheminAbsent(e)) return {}
    throw e
  }
  if (!estObjet(mesure)) throw new Error('mesure invalide')
  return mesure
}

const mesureComplete = (entree) => entree && [entree.fichiers, entree.dossiers, entree.cibles].every(Array.isArray)

function entreeValide(racine, entree, memoire) {
  if (!mesureComplete(entree)) throw new Error('mesure incomplète')
  for (const rel of [...entree.fichiers, ...entree.dossiers, ...entree.cibles]) cheminSous(racine, rel, memoire)
  if (entree.incomplet?.length) throw new Error(`mesure non certifiable : ${entree.incomplet.join(', ')}`)
}

function listing(racine, rel, memoire) {
  return listerEntrees(cheminSous(racine, rel, memoire), { absent: 'vide', porte: porteDeTousLesProjets })
}

function sonde(racine, requete, vue, memoire) {
  if (vue) return vue.sondes.get(JSON.stringify(requete))
  const absolu = cheminSous(racine, requete.chemin, memoire)
  if (requete.type === 'exists') return { ...requete, existe: existsSync(absolu), nature: null }
  if (requete.type === 'access') {
    try { accessSync(absolu, requete.mode); return { ...requete, existe: true, nature: null } }
    catch (e) { return { ...requete, existe: false, nature: null, ...(requete.code !== undefined ? { code: e.code } : {}) } }
  }
  if (requete.type !== 'stat' && requete.type !== 'lstat') throw new Error('type de sonde invalide')
  try {
    const stat = (requete.type === 'lstat' ? lstatSync : statSync)(absolu)
    return { ...requete, existe: true, nature: stat.isFile() ? 'file' : stat.isDirectory() ? 'directory' : 'other' }
  } catch (e) {
    return { ...requete, existe: false, nature: null, ...(requete.code !== undefined ? { code: e.code } : {}) }
  }
}

function contexte(racine, g, vue) {
  return {
    generateur: g,
    runtime: [process.version, process.platform, process.arch],
    outils: OUTILS.map((rel) => [rel, hashFichier(racine, rel, vue)]),
    outillage: vue?.outillage ?? mesurerOutillage(),
    perimetre: (vue?.perimetre ?? perimetreDeMesure(racine)).signature,
  }
}

function mesurerSources(racine, g, entree, options, vue) {
  entreeValide(racine, entree, vue?.memoire)
  const ignores = vue?.ignores ?? perimetreDeMesure(racine).ignores
  const motifsDeclares = options.generateurs.flatMap((g) => g.targets)
  const derivees = new Set(vue ? vue.cibles.get(JSON.stringify(motifsDeclares)) : options.ciblesSurDisque(motifsDeclares, racine))
  const admis = vue ? vue.admis : (rel) => dansLaMesure(rel, ignores, derivees, motifsDeclares)
  const fichiers = [...new Set([g.script, ...entree.fichiers.filter(admis)])].sort()
  const dossiers = [...new Set(entree.dossiers.filter(admis))].sort()
  return {
    contexte: contexte(racine, g, vue),
    fichiers: fichiers.map((rel) => [rel, hashFichier(racine, rel, vue)]),
    dossiers: dossiers.map((rel) => [rel, projeterListingMesure(rel, vue ? vue.listings.get(rel) : listing(racine, rel), ignores, derivees, g.targets, motifsDeclares)]),
    git: (entree.git ?? []).map((q) => vue ? vue.git.get(JSON.stringify(q)) : relireRequeteMesuree(depotDe(racine), q)),
    sondes: (entree.sondes ?? []).filter((q) => admis(q.chemin)).map((q) => sonde(racine, q, vue)),
  }
}

function sortiesDe(racine, g, options, vue) {
  const motifs = g.targets
  return [...new Set(vue ? vue.cibles.get(JSON.stringify(motifs)) : options.ciblesSurDisque(motifs, racine))].sort()
}

function estDocPur(rel, options) {
  return estUnDocMarkdown(rel) && options.estCiblePure(rel, options.generateurs)
}

function mesurerSorties(racine, g, options, vue) {
  return sortiesDe(racine, g, options, vue).map((rel) => {
    const hash = hashFichier(racine, rel, vue)
    if (hash === null) throw new Error(`cible absente : ${rel}`)
    return [rel, hash]
  })
}

export function chargerPreuve(racine) {
  try {
    const cache = JSON.parse(readFileSync(cheminSous(racine, CACHE_FRAICHEUR), 'utf8'))
    return cache?.version === 2 && cache.generateurs && typeof cache.generateurs === 'object' ? cache : null
  } catch { return null }
}

function ecrirePreuve(racine, preuve) {
  const cible = cheminSous(racine, CACHE_FRAICHEUR)
  sousLEpoque(cible, () => ecrireJsonAtomique(cible, preuve))
}

export function invaliderPreuve(racine, scripts) {
  const cache = chargerPreuve(racine)
  if (!cache) return
  for (const script of scripts) delete cache.generateurs[script]
  ecrirePreuve(racine, cache)
}

export function preparerPreuves(racine, options) {
  const cache = chargerPreuve(racine) ?? { version: 2, generateurs: {} }
  const mesure = lireMesure(racine, options, true)
  const depot = depotDe(racine, { porte: porteDeTousLesProjets })
  const perimetre = perimetreDeMesure(racine)
  const ignores = perimetre.ignores
  const motifsDeclares = options.generateurs.flatMap((g) => g.targets)
  const chemins = new Set(perimetre.nature === 'git'
    ? [...listerImage(depot, INDEX), ...listerImage(depot, TRAVAIL)].filter((rel) => dansLaMesure(rel, ignores, new Set(), motifsDeclares))
    : listerArbre(racine, { filtre: (rel) => dansLaMesure(rel, ignores, new Set(), motifsDeclares), descendre: (rel) => dansLaMesure(rel, ignores, new Set(), motifsDeclares), porte: porteDeTousLesProjets }))
  const selection = options.selection ?? options.generateurs
  for (const g of selection) {
    for (const rel of sortiesDe(racine, g, options)) chemins.add(rel)
    for (const rel of mesure[g.script]?.fichiers ?? []) chemins.add(rel)
  }
  const dossiers = new Set([''])
  const fichiers = new Set()
  const natures = new Map()
  for (const rel of chemins) {
    let stat
    let prefixe = ''
    let sousLien = false
    const segments = rel.split('/')
    for (const [rang, segment] of segments.entries()) {
      prefixe = prefixe ? `${prefixe}/${segment}` : segment
      if (!natures.has(prefixe)) {
        let nature = null
        try { nature = lstatSync(path.join(racine, prefixe)) } catch (e) {
          if (!cheminAbsent(e)) throw e
        }
        natures.set(prefixe, nature)
      }
      stat = natures.get(prefixe)
      if (stat?.isSymbolicLink()) { sousLien = true; break }
      if (rang < segments.length - 1) dossiers.add(prefixe)
    }
    if (sousLien) continue
    if (!stat || stat.isFile()) fichiers.add(rel)
    if (stat?.isDirectory()) dossiers.add(rel)
  }
  for (const g of selection) for (const rel of mesure[g.script]?.dossiers ?? []) dossiers.add(rel)
  const vue = nouvelleVue(racine, options, cache, mesure, undefined, perimetre)
  return {
    cache,
    mesure,
    vue,
    fichiers: new Map([...fichiers].map((rel) => [rel, vue.hashes.has(rel) ? vue.hashes.get(rel) : hashFichier(racine, rel, undefined, vue.memoire)])),
    dossiers: new Map([...dossiers].map((rel) => [rel, vue.listings.has(rel) ? structuredClone(vue.listings.get(rel)) : listing(racine, rel, vue.memoire)])),
  }
}

/** Une source, un listing ou le contexte d'un générateur a changé pendant sa passe (#2603). */
export class SourceModifiee extends Error {}

export function avantGenerateur(racine, g, options, preparation) {
  const vue = vueDeContexte(racine, preparation.vue.outillage)
  const initial = contexte(racine, g, preparation.vue)
  const actuel = contexte(racine, g, vue)
  for (const champ of Object.keys(initial)) if (!egaux(initial[champ], actuel[champ])) throw new SourceModifiee(`contexte modifié depuis préparation : ${champ}`)
  return { contexte: actuel, preparation, baseline: { fichiers: new Map(preparation.fichiers), dossiers: new Map([...preparation.dossiers].map(([rel, snapshot]) => [rel, { nature: snapshot.nature, entrees: snapshot.entrees.map(({ nom, nature }) => ({ nom, nature })) }])), ignores: new Set(vue.ignores), derivees: new Set(options.ciblesSurDisque(options.generateurs.flatMap((g) => g.targets), racine)) } }
}

export function certifierGenerateur(racine, g, entree, options, avant) {
  try {
    const preuve = { version: 2, generateurs: { [g.script]: { mesure: entree, sources: { contexte: avant.contexte } } } }
    const capturer = () => photographier(racine, options, preuve, {}, undefined, undefined, { portee: g })
    const vue = capturer()
    const sources = mesurerSources(racine, g, entree, options, vue)
    if (!egaux(sources.contexte, avant.contexte)) throw new SourceModifiee('outillage modifié pendant génération')
    const anciensFichiers = avant.baseline.fichiers
    const anciensDossiers = avant.baseline.dossiers
    const motifsDeclares = options.generateurs.flatMap((g) => g.targets)
    for (const [rel, hash] of sources.fichiers) {
      if (!anciensFichiers.has(rel)) throw new Error(`source non capturée : ${rel}`)
      if (anciensFichiers.get(rel) !== hash) throw new SourceModifiee(`source modifiée : ${rel}`)
    }
    for (const [rel, noms] of sources.dossiers) {
      const propres = g.targets
      if (!anciensDossiers.has(rel)) throw new Error(`listing non capturé : ${rel}`)
      if (!egaux(projeterListingMesure(rel, anciensDossiers.get(rel), avant.baseline.ignores, avant.baseline.derivees, propres, motifsDeclares), noms)) throw new SourceModifiee(`listing modifié : ${rel}`)
    }
    const sondesMesurees = (entree.sondes ?? []).filter((q) => vue.admis(q.chemin))
    if (!egaux(sources.git, entree.git ?? []) || !egaux(sources.sondes, sondesMesurees)) throw new SourceModifiee('requête ou sonde modifiée pendant génération')
    const record = { mesure: entree, sources, sorties: mesurerSorties(racine, g, options, vue) }
    const finale = capturer()
    const ignores = finale.ignores
    const derivees = new Set(finale.cibles.get(JSON.stringify(motifsDeclares)))
    const parents = new Set()
    for (const [rel] of record.sorties) {
      let parent = path.posix.dirname(rel)
      while (parent !== '.') { parents.add(parent); parent = path.posix.dirname(parent) }
      parents.add('')
    }
    const listings = new Map([...parents].map((rel) => [rel, listing(racine, rel, finale.memoire)]))
    const propres = g.targets
    const observes = new Set(sources.dossiers.map(([rel]) => rel))
    const sortiesCertifiees = new Set(record.sorties.map(([rel]) => rel))
    const absentAvant = (rel) => {
      const capture = avant.baseline.dossiers.get(rel)
      if (capture) return capture.nature === 'absent'
      let enfant = path.posix.basename(rel)
      let parent = path.posix.dirname(rel)
      while (true) {
        if (parent === '.') parent = ''
        const snapshot = avant.baseline.dossiers.get(parent)
        if (snapshot) return snapshot.nature === 'absent' || (snapshot.nature === 'directory' && !snapshot.entrees.some((e) => e.nom === enfant))
        if (!parent) return false
        enfant = path.posix.basename(parent)
        parent = path.posix.dirname(parent)
      }
    }
    const validerStructure = (rel) => {
      if (observes.has(rel) || !absentAvant(rel)) throw new Error(`parent nouveau non structurel : ${rel}`)
      const snapshot = listings.get(rel) ?? listing(racine, rel, finale.memoire)
      if (snapshot.nature !== 'directory' || !snapshot.entrees.length) throw new Error(`structure de sortie vide ou non répertoire : ${rel}`)
      for (const e of snapshot.entrees) {
        const chemin = rel ? `${rel}/${e.nom}` : e.nom
        if (e.nature === 'file' && sortiesCertifiees.has(chemin)) continue
        if (e.nature === 'directory' && [...sortiesCertifiees].some((p) => p.startsWith(`${chemin}/`))) { validerStructure(chemin); continue }
        throw new Error(`entrée non certifiée dans structure de sortie : ${chemin}`)
      }
      listings.set(rel, snapshot)
    }
    for (const [rel, actuel] of listings) {
      const precedent = avant.baseline.dossiers.get(rel)
      if (absentAvant(rel) && actuel.nature === 'directory' && !observes.has(rel)) { validerStructure(rel); continue }
      if (!precedent) throw new Error(`parent de sortie non capturé : ${rel}`)
      for (const e of precedent.entrees) {
        const chemin = rel ? `${rel}/${e.nom}` : e.nom
        if (e.nature === 'file' && !sortiesCertifiees.has(chemin) && avant.baseline.fichiers.has(chemin) && avant.baseline.fichiers.get(chemin) !== hashFichier(racine, chemin, undefined, finale.memoire)) throw new SourceModifiee(`source de parent modifiée : ${chemin}`)
      }
      const ancien = projeterListingMesure(rel, precedent, avant.baseline.ignores, avant.baseline.derivees, propres, motifsDeclares)
      const apres = projeterListingMesure(rel, actuel, ignores, derivees, propres, motifsDeclares)
      const noms = new Set(ancien.entrees.map((e) => e.nom))
      const nouveauxParents = new Set()
      if (!observes.has(rel)) for (const e of apres.entrees) {
        const chemin = rel ? `${rel}/${e.nom}` : e.nom
        if (!noms.has(e.nom) && e.nature === 'directory' && [...sortiesCertifiees].some((p) => p.startsWith(`${chemin}/`))) { validerStructure(chemin); nouveauxParents.add(e.nom) }
      }
      if (!egaux(ancien, { ...apres, entrees: apres.entrees.filter((e) => !nouveauxParents.has(e.nom)) })) throw new Error(`parent de sortie modifié ou non capturé : ${rel}`)
    }
    if (!egaux(sources, mesurerSources(racine, g, entree, options, finale))) throw new SourceModifiee('source modifiée pendant certification')
    for (const [rel, hash] of record.sorties) avant.preparation.fichiers.set(rel, hash)
    for (const [rel, actuel] of listings) avant.preparation.dossiers.set(rel, actuel)
    return { ok: true, record, perimetre: finale.perimetre }
  } catch (e) { return { ok: false, raison: e.message, sourceModifiee: e instanceof SourceModifiee } }
}

export function enregistrerPreuve(racine, options, preparation, records, vue) {
  const cache = { version: 2, generateurs: { ...preparation.cache.generateurs } }
  vue ??= nouvelleVue(racine, options, { version: 2, generateurs: { ...cache.generateurs, ...Object.fromEntries([...records].filter(([, r]) => r)) } })
  for (const [script, record] of records) {
    const g = options.generateurs.find((g) => g.script === script)
    if (g && recordValide(racine, g, options, record, { vue }).ok) cache.generateurs[script] = record
    else delete cache.generateurs[script]
  }
  for (const script of Object.keys(cache.generateurs)) if (!options.generateurs.some((g) => g.script === script)) delete cache.generateurs[script]
  ecrirePreuve(racine, cache)
  return { ok: true, preuve: cache }
}

export function recordValide(racine, g, options, record, { sorties = true, vue } = {}) {
  try {
    if (!record) return { ok: false, raison: 'certificat absent' }
    vue ??= nouvelleVue(racine, options, { version: 2, generateurs: { [g.script]: record } })
    const sources = mesurerSources(racine, g, record.mesure, options, vue)
    for (const champ of ['contexte', 'fichiers', 'dossiers', 'git', 'sondes']) {
      if (egaux(record.sources[champ], sources[champ])) continue
      const precedent = record.sources[champ]
      const courant = sources[champ]
      const anciens = ['fichiers', 'dossiers'].includes(champ) ? new Map(precedent) : null
      const actuels = anciens && new Map(courant)
      const chemins = anciens ? [...new Set([...anciens.keys(), ...actuels.keys()])].filter((rel) => !egaux(anciens.get(rel), actuels.get(rel))) : []
      return { ok: false, raison: `sources différentes : ${champ}${chemins.length ? ` : ${chemins.join(', ')}` : ''}` }
    }
    if (sorties) {
      const actuelles = mesurerSorties(racine, g, options, vue)
      if (!egaux(record.sorties, actuelles)) {
        const anciennes = new Map(record.sorties)
        const presentes = new Map(actuelles)
        const chemins = [...new Set([...anciennes.keys(), ...presentes.keys()])].filter((rel) => anciennes.get(rel) !== presentes.get(rel))
        return { ok: false, raison: `sorties différentes : ${chemins.join(', ')}` }
      }
    }
    return { ok: true }
  } catch (e) { return { ok: false, raison: e.message } }
}

export function preuveValide(racine, options, preuve = chargerPreuve(racine)) {
  const selection = options.selection ?? options.generateurs
  if (!preuve || selection.some((g) => !preuve.generateurs[g.script])) return { ok: false, raison: 'cache absent ou incomplet' }
  let vue
  try { vue = nouvelleVue(racine, options, preuve) } catch (e) { return { ok: false, raison: e.message } }
  for (const g of selection) {
    const vu = recordValide(racine, g, options, preuve.generateurs[g.script], { vue })
    if (!vu.ok) return { ...vu, script: g.script }
  }
  return { ok: true, preuve }
}

function teteDeLArbre(racine) {
  const depot = depotDe(racine)
  const administration = gitDirDe(racine)
  const racineGit = racineDe(depot)
  const fichier = cheminGit(depot, 'HEAD')
  const chemin = fichier && canoniser(path.resolve(racine, fichier))
  const sha = shaDe(depot, 'HEAD')
  if (!administration || !racineGit || canoniser(racineGit) !== canoniser(racine)
    || chemin !== canoniser(path.join(administration, 'HEAD')) || !sha) throw new Error(`HEAD indisponible pour ${racine}`)
  return { chemin, sha }
}

function outillageDeCopie(racine) {
  const cles = new Set([LANCEUR, 'tsconfig.json', ...clotureDImports([LANCEUR, ...PRECHARGES], { racine }), ...fichiersDeLaLib(racine, 'vide')])
  const memoire = memoireDeVue()
  return [...cles].sort().map((rel) => [rel, hashFichier(racine, rel, undefined, memoire)])
}

function preuvesDeCopie(cache) {
  return { version: 2, generateurs: Object.fromEntries(Object.entries(cache?.generateurs ?? {}).filter(([, r]) =>
    mesureComplete(r?.mesure) && !r.mesure.incomplet?.length)) }
}

export function copierDocsFrais({ principal, cible, apresPreparation, apresCopie, ...options }) {
  try {
    const tetePrincipale = teteDeLArbre(principal)
    const teteCible = teteDeLArbre(cible)
    options.generateurs.forEach(validerDeclaration)
    verifierCiblesPures(principal, options.generateurs)
    verifierCiblesPures(cible, options.generateurs)
    const preuve = chargerPreuve(principal)
    if (!preuve) return { ok: false, complete: true, raison: 'cache absent' }
    const hashCache = hashFichier(principal, CACHE_FRAICHEUR)
    const hashMesure = hashFichier(principal, options.sourcesLues)
    lireMesure(principal, options)
    const mesure = lireMesure(cible, options, true)
    const cache = preuvesDeCopie(preuve)
    const cacheLocal = preuvesDeCopie(chargerPreuve(cible))
    const racinePrincipale = canoniser(principal)
    const racineCible = canoniser(cible)
    const racineOutillage = canoniser(RACINE_OUTILLAGE)
    const racines = new Set([racinePrincipale, racineCible])
    if (options.generateurs === GENERATORS || existsSync(path.join(principal, LANCEUR)) || existsSync(path.join(cible, LANCEUR))) {
      racines.add(racineOutillage)
    }
    const outillages = () => [...racines].map(outillageDeCopie)
    const outillagesAvant = outillages()
    if (!outillagesAvant.every((outillage) => egaux(outillage, outillagesAvant[0]))) {
      return { ok: false, complete: true, raison: 'outillage différent entre les arbres' }
    }

    const vuePrincipalAvant = nouvelleVue(principal, options, cache, {})
    const sourcesAvant = new Map()
    const validitesPrincipales = new Map()
    const docsPurs = new Map()
    for (const g of options.generateurs) {
      const record = cache.generateurs[g.script]
      if (!record) continue
      entreeValide(principal, record.mesure)
      sourcesAvant.set(g.script, mesurerSources(principal, g, record.mesure, options, vuePrincipalAvant))
      const validite = recordValide(principal, g, options, record, { vue: vuePrincipalAvant }).ok
      validitesPrincipales.set(g.script, validite)
      if (!validite) continue
      for (const [rel, hash] of record.sorties.filter(([r]) => estDocPur(r, options))) {
        if (!existsSync(cheminSous(principal, rel))) return { ok: false, complete: true, raison: `doc absent : ${rel}` }
        const producteur = options.generateurDe(rel, options.generateurs)
        if (producteur.script === g.script) docsPurs.set(rel, { hash, producteur })
      }
    }
    const provisoires = new Map()
    for (const [rel, { hash, producteur }] of docsPurs) {
      if (existsSync(cheminSous(cible, rel))) continue
      if (!validitesPrincipales.get(producteur.script)) continue
      if (hashFichier(principal, rel) !== hash) continue
      const destination = cheminSous(cible, rel)
      invaliderPreuve(cible, [producteur.script])
      mkdirSync(path.dirname(destination), { recursive: true })
      copyFileSync(cheminSous(principal, rel), destination, constants.COPYFILE_EXCL)
      if (hashFichier(cible, rel) !== hash) return { ok: false, complete: true, raison: 'doc modifié pendant préparation' }
      provisoires.set(rel, hash)
    }
    apresPreparation?.()
    for (const [rel, hash] of provisoires) if (hashFichier(cible, rel) !== hash) return { ok: false, complete: true, raison: 'doc provisoire modifié avant retrait' }
    const vueCiblePreparee = photographier(cible, options, cache, {}, vuePrincipalAvant.outillage, undefined, { preuveLocale: cacheLocal })
    const selection = new Set()
    const records = new Map()
    for (const g of options.generateurs) {
      const record = cache.generateurs[g.script]
      const local = cacheLocal.generateurs[g.script]
      if (recordValide(cible, g, options, local, { vue: vueCiblePreparee }).ok) {
        records.set(g.script, local)
        continue
      }
      if (!validitesPrincipales.get(g.script) || !recordValide(cible, g, options, record, { sorties: false, vue: vueCiblePreparee }).ok
        || record.sorties.some(([rel, hash]) => hashFichier(cible, rel, vueCiblePreparee) !== hash)) selection.add(g.script)
      else records.set(g.script, record)
    }
    let copies = provisoires.size
    for (const [rel, hash] of provisoires) {
      if (!selection.has(options.generateurDe(rel, options.generateurs).script)) continue
      if (hashFichier(cible, rel) !== hash) return { ok: false, complete: true, raison: 'doc provisoire modifié avant retrait' }
      rmSync(cheminSous(cible, rel))
      copies--
    }
    for (const [script, record] of records) mesure[script] = record.mesure
    mkdirSync(path.dirname(cheminSous(cible, options.sourcesLues)), { recursive: true })
    writeFileSync(cheminSous(cible, options.sourcesLues), JSON.stringify(mesure))
    apresCopie?.()
    const vuePrincipalFinale = nouvelleVue(principal, options, cache, {}, vuePrincipalAvant.outillage)
    const vueCibleFinale = nouvelleVue(cible, options, { version: 2, generateurs: Object.fromEntries(records) }, {}, vueCiblePreparee.outillage)
    if (!egaux(outillagesAvant, outillages())) {
      return { ok: false, complete: true, raison: 'outillage modifié pendant copie' }
    }
    if (hashFichier(principal, CACHE_FRAICHEUR) !== hashCache || hashFichier(principal, options.sourcesLues) !== hashMesure
      || !egaux(teteDeLArbre(principal), tetePrincipale) || !egaux(teteDeLArbre(cible), teteCible)) {
      return { ok: false, complete: true, raison: 'preuve, mesure ou HEAD modifié pendant copie' }
    }
    for (const g of options.generateurs) {
      if (!cache.generateurs[g.script]) continue
      if (!egaux(sourcesAvant.get(g.script), mesurerSources(principal, g, cache.generateurs[g.script].mesure, options, vuePrincipalFinale))) {
        return { ok: false, complete: true, raison: 'source principale modifiée pendant copie' }
      }
    }
    for (const g of options.generateurs.filter((g) => !selection.has(g.script))) {
      const record = records.get(g.script)
      if ((record === cache.generateurs[g.script] && !recordValide(principal, g, options, record, { vue: vuePrincipalFinale }).ok) || !recordValide(cible, g, options, record, { vue: vueCibleFinale }).ok) {
        return { ok: false, complete: true, raison: 'sources ou copies modifiées pendant copie' }
      }
    }
    verifierCiblesPures(principal, options.generateurs)
    verifierCiblesPures(cible, options.generateurs)
    const preparation = { cache: cacheLocal }
    enregistrerPreuve(cible, options, preparation, records, vueCibleFinale)
    return { ok: true, copies, scriptsARegenerer: options.generateurs.filter((g) => selection.has(g.script)).map((g) => g.script), complete: false, raison: 'attestations par générateur' }
  } catch (e) { return { ok: false, complete: true, raison: e.message } }
}
