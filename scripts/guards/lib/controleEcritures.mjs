import {
  closeSync, constants, copyFileSync, existsSync, fstatSync, lstatSync,
  mkdirSync, mkdtempSync, openSync, readFileSync, rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { coupeAuMot } from '../../../src/lib/coupeAuMot.mjs'
import { depotDe, dossierGitCommun } from './gitPorte.mjs'
import { listerDossier } from './lister.mjs'
import { photoArbre } from './photoArbre.mjs'
import { ARMEMENT_DU_SOURCE } from './serrureDesProjets.mjs'

const INTERCEPTEUR = new URL('./intercepterEcritures.mjs', import.meta.url).href
const SERRURE_DES_LECTURES = new URL('./intercepterLecturesDesProjets.mjs', import.meta.url).href
const PRECHARGE = Symbol.for('wfrp.tests.perimetreSansEcriture')

export const activerPrecharge = () => !globalThis[PRECHARGE] && (globalThis[PRECHARGE] = true)

export const environnementDuControle = (env = process.env) => ({ ...env, PYTHONDONTWRITEBYTECODE: '1', [ARMEMENT_DU_SOURCE]: '1',
  NODE_OPTIONS: `${env.NODE_OPTIONS ?? ''} --import=${INTERCEPTEUR} --import=${SERRURE_DES_LECTURES}`.trim() })

export const lancementControle = (commande, args) => commande === process.execPath && Array.isArray(args) && args.includes('--test')

export function relayerReporters(args, racine, temporaire) {
  const rapports = []
  const destination = (valeur) => {
    if (valeur === 'stdout' || valeur === 'stderr' || !valeur) return valeur
    const fichier = join(temporaire, `${rapports.length}.rapport`)
    rapports.push({ temporaire: fichier, destination: resolve(racine, valeur) })
    return fichier
  }
  const relaye = args.map((arg, index) => {
    if (arg.startsWith('--test-reporter-destination='))
      return `--test-reporter-destination=${destination(arg.slice('--test-reporter-destination='.length))}`
    return args[index - 1] === '--test-reporter-destination' ? destination(arg) : arg
  })
  return { args: relaye, rapports }
}

export function restituerRapports(rapports) {
  const echecs = []
  for (const rapport of rapports) {
    if (!existsSync(rapport.temporaire)) continue
    try {
      mkdirSync(dirname(rapport.destination), { recursive: true })
      copyFileSync(rapport.temporaire, rapport.destination)
    } catch (erreur) {
      echecs.push(`[tests] restitution du reporter impossible : ${rapport.destination} : ${erreur.message}`)
    }
  }
  return echecs
}

export function relancerApresNettoyage(erreur, nettoyer) {
  try { nettoyer() }
  catch (nettoyage) { throw new AggregateError([erreur, nettoyage], erreur.message, { cause: nettoyage }) }
  throw erreur
}

export function lancementsControles(selection) {
  const projeter = (commande, args, options = {}) => ({ args, options: selection(commande, args)
    ? { ...options, env: environnementDuControle(options.env ?? process.env) } : options })
  const preparer = (commande, args, options = {}, dependances = {}) => preparerDepuis(projeter(commande, args, options), args, options, dependances)
  return { projeter, preparer }
}

export const LANCEMENTS_SUPERVISES = lancementsControles((commande, args) => globalThis[PRECHARGE] === true && lancementControle(commande, args))

function preparerDepuis(projection, args, options, { ouvrir = ouvrirControleEcritures, journal = console.error, supprimer = rmSync }) {
  let finalise = false
  let verdict
  let controle
  let temporaire
  let nettoye = false
  let fermetureTentee = false
  const fermer = () => {
    if (fermetureTentee) return []
    fermetureTentee = true
    return controle?.fermer() ?? []
  }
  const nettoyer = () => {
    if (nettoye) return
    nettoye = true
    try { fermer() }
    finally {
      if (temporaire) supprimer(temporaire, { recursive: true, force: true, maxRetries: 3, retryDelay: 25 })
    }
  }
  if (projection.options === options) return { args, options,
    finaliser(status) { if (!finalise) { finalise = true; verdict = status } return verdict }, nettoyer }
  const racine = resolve(options.cwd instanceof URL ? fileURLToPath(options.cwd) : options.cwd ?? process.cwd())
  let relais
  try {
    temporaire = mkdtempSync(join(tmpdir(), 'perimetre-reporters-'))
    relais = relayerReporters(args, racine, temporaire)
    controle = ouvrir(racine, options.env ?? process.env)
  } catch (erreur) {
    relancerApresNettoyage(erreur, nettoyer)
  }
  return {
    args: relais.args,
    options: { ...projection.options, env: controle.env },
    finaliser(status) {
      if (finalise) return verdict
      finalise = true
      verdict = status
      const refuser = () => { if (verdict === 0) verdict = 1 }
      try {
        const refus = [...fermer(), ...restituerRapports(relais.rapports)]
        if (refus.length) refuser()
        for (const message of refus) journal(message)
      } catch (erreur) {
        refuser()
        journal('[tests] clôture du contrôle impossible : ' + erreur.message)
      } finally {
        try { nettoyer() }
        catch (erreur) {
          refuser()
          journal('[tests] nettoyage du contrôle impossible : ' + temporaire + ' : ' + erreur.message)
        }
      }
      return verdict
    },
    nettoyer,
  }
}

export function ouvrirControleEcritures(racine, env = process.env) {
  const avant = photoArbre(racine)
  if (avant.erreur) throw new Error(`photo impossible : ${avant.erreur}`)
  const commun = dossierGitCommun(depotDe(racine))
  if (!commun.disponible) throw new Error(`répertoire git commun impossible : ${commun.raison}`)
  const dossier = mkdtempSync(join(tmpdir(), 'tests-sans-ecriture-'))
  const identite = lstatSync(dossier, { bigint: true })
  let ferme = false
  return {
    env: { ...environnementDuControle(env),
      WFRP_TESTS_RACINE: racine, WFRP_TESTS_GIT_COMMUN: commun.valeur, WFRP_TESTS_REFUS: join(dossier, 'refus') },
    fermer() {
      if (ferme) return []
      ferme = true
      try {
        const apres = photoArbre(racine)
        const refus = lireFichiersPropres(dossier, identite).flatMap((texte) => texte.split('\n').filter(Boolean).map((l) => JSON.parse(l)))
        if (apres.erreur) refus.push(`[tests] REFUS photo impossible : ${decrireCause(apres.erreur.trim())}`)
        else if (apres.texte !== avant.texte) refus.push(`[tests] REFUS arbre modifié : ${decrireEcarts(avant.texte, apres.texte)}`)
        return refus
      } finally {
        if (identiteDuDossier(dossier, identite)) rmSync(dossier, { recursive: true, force: true })
      }
    },
  }
}

const memeEntree = (a, b) => a.dev === b.dev && a.ino === b.ino

function identiteDuDossier(dossier, identite) {
  const entree = lstatSync(dossier, { bigint: true, throwIfNoEntry: false })
  return entree?.isDirectory() && memeEntree(entree, identite)
}

function lireFichiersPropres(dossier, identite) {
  const verifierDossier = () => {
    if (!identiteDuDossier(dossier, identite)) throw new Error('dossier de refus remplacé : ' + dossier)
  }
  const refuserEntree = (chemin) => { throw new Error('fichier de refus étranger : ' + chemin) }
  verifierDossier()
  const textes = []
  for (const nom of listerDossier(dossier)) {
    const chemin = join(dossier, nom)
    const entree = lstatSync(chemin, { bigint: true })
    if (!entree.isFile() || entree.nlink !== 1n) refuserEntree(chemin)
    const fd = openSync(chemin, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
    try {
      const ouvert = fstatSync(fd, { bigint: true })
      if (!ouvert.isFile() || ouvert.nlink !== 1n || !memeEntree(entree, ouvert)) refuserEntree(chemin)
      verifierDossier()
      textes.push(readFileSync(fd, 'utf8'))
    } finally { closeSync(fd) }
  }
  verifierDossier()
  return textes
}

export const CONTRATS_DE_DERIVATION = [{ fonction: lireFichiersPropres, lectures: { dossierPropre: 0 } }]

const MAX_CHEMINS = 8
const extremites = (texte) => `début ${JSON.stringify(texte.slice(0, 12))}, fin ${JSON.stringify(texte.slice(-12))}`

function decrireCause(texte) {
  const rendu = coupeAuMot(texte, 240)
  return rendu.length <= 240 ? rendu : `${texte.length} caractères, ${extremites(texte)}`
}

function decrireChemin(chemin) {
  const nom = JSON.stringify(chemin)
  return nom.length <= 160 ? nom : extremites(chemin)
}

function vueParChemin(texte) {
  const { etat, empreintes } = JSON.parse(texte)
  const vue = new Map(Object.entries(empreintes).map(([chemin, empreinte]) => [chemin, { empreinte, etats: [] }]))
  for (const entree of etat) for (const chemin of entree.chemins) {
    if (!vue.has(chemin)) vue.set(chemin, { etats: [] })
    vue.get(chemin).etats.push(entree.etat)
  }
  return vue
}

function present(entree, autre) {
  if (entree?.empreinte !== undefined) return true
  if (entree) return entree.etats.some((etat) => etat[1] !== 'D' && etat !== 'D ')
  // Une photo omet les fichiers suivis propres, même si l'autre les voit modifiés ou supprimés.
  return autre.etats.some((etat) => etat !== '??' && etat !== '!!' && !etat.includes('A'))
}

function decrireEcarts(avant, apres) {
  const anciens = vueParChemin(avant)
  const nouveaux = vueParChemin(apres)
  const groupes = { ajoutés: [], modifiés: [], retirés: [] }
  for (const chemin of [...new Set([...anciens.keys(), ...nouveaux.keys()])].sort()) {
    const ancien = anciens.get(chemin)
    const nouveau = nouveaux.get(chemin)
    if (ancien?.empreinte === nouveau?.empreinte && ancien?.etats.join() === nouveau?.etats.join()) continue
    const existait = present(ancien, nouveau)
    const existe = present(nouveau, ancien)
    if (!existait && existe) groupes.ajoutés.push(chemin)
    else if (existait && !existe) groupes.retirés.push(chemin)
    else groupes.modifiés.push(chemin)
  }
  const descriptions = Object.entries(groupes).filter(([, chemins]) => chemins.length).map(([libelle, chemins]) => {
    const exemples = chemins.slice(0, MAX_CHEMINS).map(decrireChemin).join(', ')
    return `${libelle} (${chemins.length}) : ${exemples}${chemins.length > MAX_CHEMINS ? ', …' : ''}`
  })
  return descriptions.join(' ; ') || 'ordre des entrées différent'
}
