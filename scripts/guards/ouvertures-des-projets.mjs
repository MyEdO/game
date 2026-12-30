import '../node-requis.mjs'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { types } from 'node:util'
import { estObjet } from '../../src/lib/objet.mjs'
import * as tableCourante from './lib/couches.mjs'
import { TRONC, estShaComplet } from './lib/git/reperes.mjs'
import { contenuDuBlob } from './lib/git/images.mjs'
import { depotDe } from './lib/gitPorte.mjs'
import { estAncetre, shaDe } from './lib/git/histoire.mjs'
import { DEPOT, appelGhRunner, cheminTicket } from './lib/ticketsGh.mjs'

export const GARDE_OUVERTURES_DES_PROJETS = {
  question: 'A — lignes de projet de COUCHES → B — comparaison des droits et triplets au blob Git de base → C — ouverture ajoutée, droit élargi ou ticket fermé ?',
  primitive: 'ligneDeProjet, estLigneDeProjet, dossierDe, shaDe, contenuDuBlob, appelGhRunner',
  perimetre: 'Droits communs et lignes effectives des projets de COUCHES. En CI, jobs branche et types.',
  angleMort: ['Un ticket peut changer d’état entre deux exécutions.'],
  baseline: {
    decroissant: true,
    raison: 'Les triplets viennent du blob Git de base. La tête peut les conserver ou les retirer.',
  },
  ticket: '#5198',
}

const FICHIER_COUCHES = 'scripts/guards/lib/couches.mjs'
const DELAI_REST_MS = 10_000

function entreesDeDonnees(objet, contexte, { prototypeNul = false, fige = false } = {}) {
  if (types.isProxy(objet) || !estObjet(objet)) throw new Error(`${contexte} : dictionnaire de données attendu`)
  const prototype = Object.getPrototypeOf(objet)
  if ((prototype !== null && (prototypeNul || prototype !== Object.prototype)) || (fige && !Object.isFrozen(objet))) {
    throw new Error(`${contexte} : forme du dictionnaire invalide`)
  }
  return Reflect.ownKeys(objet).map((cle) => {
    const champ = Object.getOwnPropertyDescriptor(objet, cle)
    if (typeof cle !== 'string' || !champ.enumerable || !Object.hasOwn(champ, 'value')) {
      throw new Error(`${contexte}.${String(cle)} : propriété propre énumérable de données attendue`)
    }
    return [cle, champ.value]
  })
}

function listeDeDroits(liste, contexte) {
  const refuse = () => new Error(`${contexte} : tableau ordinaire, dense et figé de chaînes attendu`)
  if (types.isProxy(liste) || !Array.isArray(liste) || Object.getPrototypeOf(liste) !== Array.prototype
    || !Object.isFrozen(liste) || Reflect.ownKeys(liste).length !== liste.length + 1) throw refuse()
  for (let i = 0; i < liste.length; i += 1) {
    const indice = Object.getOwnPropertyDescriptor(liste, String(i))
    if (!indice?.enumerable || !Object.hasOwn(indice, 'value') || typeof indice.value !== 'string') throw refuse()
  }
  return liste
}

function lireDroits(ligne, contexte, historique) {
  entreesDeDonnees(ligne, contexte, { prototypeNul: !historique, fige: true })
  const importe = listeDeDroits(ligne.importe, `${contexte}.importe`)
  const enType = Object.hasOwn(ligne, 'types') ? listeDeDroits(ligne.types, `${contexte}.types`) : []
  const portes = new Map()
  if (Object.hasOwn(ligne, 'portes')) {
    for (const [zone, modules] of entreesDeDonnees(ligne.portes, `${contexte}.portes`, { prototypeNul: !historique, fige: true })) {
      portes.set(zone, listeDeDroits(modules, `${contexte}.portes.${zone}`))
    }
  }
  return { importe, enType, portes }
}

function lireProjets(table, { historique = false } = {}) {
  const projets = []
  const zonesParDossier = new Map()
  for (const [zone, ligne] of entreesDeDonnees(table.COUCHES, 'COUCHES', { fige: true })) {
    entreesDeDonnees(ligne, `COUCHES.${zone}`)
    const dossier = table.dossierDe(zone)
    if (typeof dossier !== 'string') throw new Error(`COUCHES.${zone} : dossier invalide`)
    if (!dossier.startsWith('projets/')) continue
    const premiereZone = zonesParDossier.get(dossier)
    if (premiereZone !== undefined) {
      throw new Error(`${dossier} : dossier de projet déclaré par COUCHES.${premiereZone} et COUCHES.${zone}`)
    }
    zonesParDossier.set(dossier, zone)
    const nom = `${dossier} [${zone}]`
    if (!historique && !table.estLigneDeProjet(ligne)) throw new Error(`${nom} : ligne étrangère à ligneDeProjet`)
    const ouvertures = entreesDeDonnees(ligne.ouvertures, `${nom}.ouvertures`, { fige: true })
    for (const [couche, numero] of ouvertures) {
      if (!table.estZone(couche) || !Number.isSafeInteger(numero) || numero <= 0) {
        throw new Error(`${nom} → ${couche} (#${numero}) : ouverture invalide`)
      }
    }
    projets.push({ ligne, nom, dossier, ouvertures })
  }
  return projets
}

const identite = (dossier, couche, numero) => JSON.stringify([dossier, couche, numero])

function verifierDroits(droits, permis, contexte) {
  for (const [acces, zones, admises] of [
    ['importe', droits.importe, permis.importe],
    ['types', droits.enType, new Set([...permis.importe, ...permis.enType])],
  ]) {
    for (const zone of zones) {
      const arc = `${contexte} → ${zone} (${acces})`
      if (!admises.has(zone)) throw new Error(`${arc} : droit absent de la base`)
      const anciennesPortes = permis.portes.get(zone)
      if (!anciennesPortes) continue
      const portes = droits.portes.get(zone)
      if (!portes || portes.some((porte) => !anciennesPortes.includes(porte))) {
        throw new Error(`${arc} : porte de la base élargie ou retirée`)
      }
    }
  }
}

function verifierTicket(numero, arcs, appel) {
  const vue = appel(['api', cheminTicket(DEPOT, numero)])
  if (vue.ok !== true) throw new Error(`${arcs.join(', ')} : lecture REST refusée (${vue.raison})`)
  let ticket
  try {
    ticket = JSON.parse(vue.stdout)
  } catch {
    throw new Error(`${arcs.join(', ')} : JSON REST illisible`)
  }
  if (!estObjet(ticket) || !Object.hasOwn(ticket, 'number') || ticket.number !== numero
    || !Object.hasOwn(ticket, 'state') || ticket.state !== 'open' || Object.hasOwn(ticket, 'pull_request')) {
    throw new Error(`${arcs.join(', ')} : la réponse REST doit désigner le ticket ouvert #${numero}`)
  }
}

/** Vérifie la table effective, puis l'état des seuls tickets de ses ouvertures. */
export function verifierOuvertures(table, base, appel) {
  const projets = lireProjets(table)
  const avant = lireProjets(base, { historique: true })
  const historiques = new Set(avant.flatMap(({ dossier, ouvertures }) =>
    ouvertures.map(([couche, numero]) => identite(dossier, couche, numero))))

  const communsDeBase = lireDroits(base.DROITS_D_UN_PROJET, 'DROITS_D_UN_PROJET (base)', true)
  const permis = { ...communsDeBase, importe: new Set(communsDeBase.importe) }
  verifierDroits(lireDroits(table.DROITS_D_UN_PROJET, 'DROITS_D_UN_PROJET', false), permis, 'DROITS_D_UN_PROJET')

  const tickets = new Map()
  let total = 0
  for (const { ligne, nom, dossier, ouvertures } of projets) {
    const droits = lireDroits(ligne, nom, false)
    const affichages = listeDeDroits(ligne.affichages, `${nom}.affichages`)
    const importe = new Set(permis.importe)
    const portes = new Map(permis.portes)
    for (const affichage of affichages) {
      const chemin = table.estZone(affichage) ? table.dossierDe(affichage) : ''
      if (!chemin.startsWith('hotes/') || chemin.endsWith('/') || chemin.includes('\\') || posix.normalize(chemin) !== chemin) {
        throw new Error(`${nom} → ${affichage} : affichage hors des zones de hotes/`)
      }
      importe.add(affichage)
    }
    for (const [couche, numero] of ouvertures) {
      const arc = `${nom} → ${couche} (#${numero})`
      if (!historiques.has(identite(dossier, couche, numero))) throw new Error(`${arc} : ouverture absente de la base`)
      importe.add(couche)
      portes.delete(couche)
      if (!tickets.has(numero)) tickets.set(numero, [])
      tickets.get(numero).push(arc)
      total += 1
    }
    verifierDroits(droits, { ...permis, importe, portes }, nom)
  }

  for (const [numero, arcs] of tickets) verifierTicket(numero, arcs, appel)
  return { ouvertures: total, tickets: tickets.size }
}

/** La branche se compare au tronc courant, la file à la base exacte de son événement. */
export function baseDeLaVerification(depot, env) {
  if (env.GITHUB_EVENT_NAME !== 'merge_group') {
    const ref = `refs/remotes/${TRONC.suivi}`
    const base = shaDe(depot, ref)
    if (!base) throw new Error(`base ${ref} introuvable`)
    return base
  }

  let evenement
  try {
    evenement = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
  } catch (erreur) {
    throw new Error(`GITHUB_EVENT_PATH : événement de file illisible (${erreur.message})`, { cause: erreur })
  }
  const base = evenement?.merge_group?.base_sha
  const tete = shaDe(depot, 'HEAD')
  if (typeof base !== 'string' || !estShaComplet(base) || /^0+$/.test(base) || base === tete || !tete) {
    throw new Error('merge_group.base_sha : SHA complet, non nul et distinct de HEAD attendu')
  }
  const ancetre = estAncetre(depot, base, tete)
  if (!ancetre.disponible || ancetre.valeur !== true) {
    throw new Error(`merge_group.base_sha : ${base} doit être un ancêtre lisible de HEAD`)
  }
  return base
}

export async function lireCouchesDeBase(depot, base) {
  const blob = contenuDuBlob(depot, `${base}:${FICHIER_COUCHES}`)
  return import(`data:text/javascript;base64,${blob.toString('base64')}`)
}

if (import.meta.main) {
  try {
    const cwd = process.cwd()
    const depot = depotDe(cwd)
    const base = baseDeLaVerification(depot, process.env)
    const precedent = await lireCouchesDeBase(depot, base)
    const appel = appelGhRunner({
      cwd,
      executer: (commande, args, options) => execFileSync(commande, args, {
        ...options, timeout: DELAI_REST_MS, killSignal: 'SIGKILL',
      }),
    })
    const resultat = verifierOuvertures(tableCourante, precedent, appel)
    console.log(`[ouvertures-des-projets] ${resultat.ouvertures} ouverture(s), ${resultat.tickets} ticket(s) ouvert(s), base ${base}`)
  } catch (erreur) {
    console.error(`[ouvertures-des-projets] ${erreur.message}`)
    process.exitCode = 1
  }
}
