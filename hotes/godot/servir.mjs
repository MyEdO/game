// LE SERVEUR DU POSTE (#3086, #5004) : une page construite, servie en statique sur un port libre de la boucle locale. Avec
// `--depot <racine>`, la page lit et écrit le dépôt de racine `<racine>` : l'éditeur de campagne ses projets,
// `GET /depot/<id>` et `PUT /depot/<id>` ; le Compendium les données de `src/data`, `PUT /donnees/<fichier>` ; l'Atelier
// des villes les villes de `src/scenes/villes`, `GET /villes/<id>` et `PUT /villes/<id>` ; et tous le `Source/` du dépôt,
// `GET /source/manifest.json` et `GET /source/<livre>/<NNN>.md` (`servirLaSource`,
// `scripts/source/prose-source-plugin.mjs`). Une requête défaillante reçoit son statut d'erreur, le serveur continue.
//
//   node hotes/godot/servir.mjs --web <dossier de la page> [--depot <racine>]
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { gunzipSync } from 'node:zlib'
import {
  dossierDesProjetsLivres,
  listerProjetsLivres,
  COMPOSITIONS_DES_PROJETS,
  lireLaComposition,
} from '../../scripts/guards/lib/projetsLivres.mjs'
import { lireProjetLivre } from '../../scripts/source/projetLivre.mjs'
import { materialiserLeDocument, violationDuDocument } from '../../scripts/source/porteDuSource.mjs'
import { servirLaSource } from '../../scripts/source/prose-source-plugin.mjs'
import { ecrireTexteAtomique } from '../../scripts/guards/lib/ecritureJsonAtomique.mjs'
import { lireConteneur } from './asset/glb.ts'
import { ecouter, rendre, TYPES } from './statique.mjs'
import { declarationsDeVille } from '../../scripts/web/declarationsDeVille.mjs'
import { estPostureDebout, incompatibiliteDuModele } from '../../src/lib/tenueDesHabitants.ts'
import { estFormeDeTete } from '../../src/lib/formesDeTete.ts'
import { hash32 } from '../../src/lib/hash.ts'
import { suiteDuLocal } from '../../src/lib/suiteDuLocal.ts'
import { estObjet } from '../../src/lib/objet.mjs'
import { doublonDeVille } from '../../src/lib/doublonsDeVille.ts'
import { prendreVerrouAsync } from '../../scripts/test/verrou.mjs'
import { SORTIES_DES_ESPACES } from '../../scripts/docs/lib/cibles-registres.mjs'

/** Le plus gros corps qu'un `PUT depot/<id>` reçoit, en octets. */
const CORPS_MAX = 32 * 1024 * 1024

/*
 * Le dépôt est servi par `servir.mjs` lancé avec `--depot <racine>` (`npm run editeur:ouvrir` construit la page de l'éditeur
 * puis l'y sert) : `GET depot/` rend la liste `{ id, label, jeu }[]` de ses
 * projets livrés, `jeu` le dossier de leur jeu sous `projets/`, dans l'ordre du corpus (`listerProjetsLivres`), en `no-store` ; `GET depot/<id>` rend le projet d'id `id`, prose adressée matérialisée (`lireProjetLivre`), en `no-store` ; `PUT
 * depot/<id>` écrit son corps à la place du fichier, 200, ou le refuse en 422 avec sa raison s'il n'est pas du JSON,
 * pas ce projet, ou pas en forme dépôt (`violationDuDocument` le refuse). Un projet inconnu reçoit 404.
 */

/** Les projets livrés du dépôt `depot`, dans l'ordre du corpus : chacun son chemin relatif au corpus, son id et son
 *  libellé. */
function projetsDuDepot(depot) {
  return listerProjetsLivres(depot)
    .map((rel) => {
      const { id, label } = JSON.parse(readFileSync(join(dossierDesProjetsLivres(depot), rel), 'utf8'))
      return { rel, id, label }
    })
}

/** Pourquoi `texte` ne s'écrit pas à la place du projet `id`, au chemin `cible` : ni du JSON, ni ce projet, ou une
 *  adresse de prose qui ne se résout pas, ou un texte déjà matérialisé (`violationDuDocument`, `corpus`) ; `null` s'il
 *  s'écrit. */
function refusDuTexte(texte, id, cible, corpus) {
  let doc
  try {
    doc = JSON.parse(texte)
  } catch {
    return 'JSON illisible'
  }
  if (doc?.id !== id) return `le projet ${doc?.id} au lieu de ${id}`
  return violationDuDocument(doc, cible, { corpus })
}

/** `GET depot/` : l'id, le libellé et le jeu des projets du dépôt `depot` (`projetsDuDepot`), en `no-store`, 405 une autre méthode ;
 *  `GET depot/<id>` : le projet `id` du dépôt `depot`, prose matérialisée (`lireProjetLivre`), en `no-store` ;
 *  `PUT depot/<id>` : le corps écrit à sa place (`ecrireTexteAtomique`), 200, ou 422 et sa raison (`refusDuTexte`). 404
 *  hors d'eux, 405 une autre méthode, 413 un corps de plus de `CORPS_MAX` octets ; une lecture ou une écriture
 *  qui échoue rejette (`ecouter` répond 500) : le corps se calcule avant l'en-tête, qu'un échec ne trouve pas déjà envoyé.
 *  `corpus` (`servir`) lit le Source des projets d'un dépôt de test hors domaine. */
async function servirLeDepot(req, res, depot, id, corpus) {
  const tous = projetsDuDepot(depot)
  if (id === '') {
    if (req.method !== 'GET') return void res.writeHead(405, { Allow: 'GET' }).end()
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(tous.map(({ rel, id, label }) => ({ id, label, jeu: rel.split('/')[0] }))))
  }
  const rel = tous.find((m) => m.id === id)?.rel
  if (!rel) return void res.writeHead(404).end()
  if (req.method === 'GET') {
    const corps = JSON.stringify(lireProjetLivre(rel, depot, corpus))
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(corps)
  }
  if (req.method !== 'PUT') return void res.writeHead(405, { Allow: 'GET, PUT' }).end()
  const cible = join(dossierDesProjetsLivres(depot), rel)
  const texte = await lireLeCorps(req)
  if (texte === null) return void res.writeHead(413).end()
  const refus = refusDuTexte(texte, id, cible, corpus)
  if (refus) return void res.writeHead(422, { 'Content-Type': 'text/plain; charset=utf-8' }).end(refus)
  ecrireTexteAtomique(cible, texte)
  res.writeHead(200).end()
}

/** Le corps de la requête `req`, en texte ; `null` s'il dépasse `CORPS_MAX` octets. Rejette à une lecture coupée. */
async function lireLeCorps(req) {
  const blocs = []
  let taille = 0
  for await (const bloc of req) {
    taille += bloc.length
    if (taille <= CORPS_MAX) blocs.push(bloc)
  }
  return taille > CORPS_MAX ? null : Buffer.concat(blocs).toString('utf8')
}

/** Les fichiers de l'atelier du Compendium, par nom leur chemin relatif au dépôt (phase 2 de `npm run gen`). */
const FICHIERS_DE_L_ATELIER = SORTIES_DES_ESPACES.atelier

/*
 * Le dépôt servi (`--depot <racine>`) reçoit aussi les données du Compendium : `PUT donnees/<fichier>` écrit
 * son corps à la place du fichier `<fichier>` de l'atelier (`FICHIERS_DE_L_ATELIER`), 200 ; 404 hors de ces fichiers,
 * 405 une autre méthode, 422 et sa raison un corps qui n'est pas du JSON ou pas en forme dépôt (`violationDuDocument`), 409 si
 * l'en-tête `If-Match` n'est pas l'empreinte (`hash32`) du fichier sur le disque : le disque a changé depuis l'export du
 * jeu, relancer la page (`npm run compendium:ouvrir`). `GET donnees/` rend ses projets livrés, `{ fichier, projet, composition }[]`, où
 * une suppression cherche qui désigne l'entrée. `donnees/projets/<dossier>/composition.json`, la composition d'un projet livré
 * (`compositionServie`), s'écrit de même, et son `GET` la rend, prose matérialisée, en `no-store`. MyEdO/game#5218
 */

/** Le chemin de la composition `fichier` (`projets/<dossier>/composition.json`) du dépôt `depot`, voisine d'un projet
 *  livré ; `null` pour tout autre nom. */
function compositionServie(depot, fichier) {
  const { dossier, suffixe } = COMPOSITIONS_DES_PROJETS
  if (!fichier.startsWith(`${dossier}/`)) return null
  const voisine = listerProjetsLivres(depot).some((rel) => `${dossier}/${dirname(rel)}${suffixe}` === fichier)
  return voisine && existsSync(join(depot, fichier)) ? join(depot, fichier) : null
}

/** Pourquoi `texte` ne s'écrit pas à la place du fichier de données `cible` : ni du JSON, ou une adresse de prose qui ne
 *  se résout pas, ou un texte déjà matérialisé (`violationDuDocument`, `corpus`) ; `null` s'il s'écrit. */
function refusDesDonnees(texte, cible, corpus) {
  let doc
  try {
    doc = JSON.parse(texte)
  } catch {
    return 'JSON illisible'
  }
  return violationDuDocument(doc, cible, { corpus })
}

/** `GET donnees/` : les projets livrés du dépôt `depot` ; `PUT donnees/<fichier>` : le corps écrit à la place du fichier de l'atelier `fichier`
 *  ou de la composition de projet `fichier`, dont `GET` rend le document (`ecrireTexteAtomique`), 200 ; 404, 405, 409 ou 422 et
 *  sa raison comme le dit le contrat ; une liste de l'atelier illisible rejette (`ecouter` répond 500). `corpus` (`servir`) lit le Source des données d'un dépôt de test hors domaine. */
async function servirLesDonnees(req, res, depot, fichier, corpus) {
  if (fichier === '') {
    if (req.method !== 'GET') return void res.writeHead(405, { Allow: 'GET' }).end()
    const paquets = listerProjetsLivres(depot).map((rel) => {
      const chemin = join(dossierDesProjetsLivres(depot), rel)
      return { fichier: rel, projet: JSON.parse(readFileSync(chemin, 'utf8')), composition: lireLaComposition(chemin) }
    })
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(paquets))
  }
  const composition = compositionServie(depot, fichier)
  const chemins = composition ? {} : JSON.parse(readFileSync(join(depot, FICHIERS_DE_L_ATELIER), 'utf8'))
  if (!composition && !Object.hasOwn(chemins, fichier)) return void res.writeHead(404).end()
  if (composition && req.method === 'GET') {
    const corps = JSON.stringify(materialiserLeDocument(composition, { corpus }).racine)
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(corps)
  }
  if (req.method !== 'PUT') return void res.writeHead(405, { Allow: composition ? 'GET, PUT' : 'PUT' }).end()
  const texte = await lireLeCorps(req)
  if (texte === null) return void res.writeHead(413).end()
  const cible = composition ?? join(depot, chemins[fichier])
  const texteDit = (statut, raison) => void res.writeHead(statut, { 'Content-Type': 'text/plain; charset=utf-8' }).end(raison)
  if (req.headers['if-match'] !== String(hash32(readFileSync(cible, 'utf8')))) return texteDit(409, `${fichier} a changé sur le disque depuis l’ouverture de la page : la relancer (npm run compendium:ouvrir)`)
  const refus = refusDesDonnees(texte, cible, corpus)
  if (refus) return texteDit(422, refus)
  ecrireTexteAtomique(cible, texte)
  res.writeHead(200).end()
}

/*
 * Le dépôt servi (`--depot <racine>`) sert aussi les villes de `src/scenes/villes` à l'Atelier des villes. `GET villes/`
 * rend les ids de ses fichiers `*.json`, en `no-store`. `GET villes/<id>` rend `{ ville, empreintes }`, en `no-store` :
 * `empreintes` donne pour chaque secteur son empreinte, `hash32(JSON.stringify(secteur))`. `PUT villes/<id>` reçoit
 * `{ id, secteurs: [{ apres, secteur }], retires, attendues }` : chaque secteur écrit remplace le secteur de même id à sa
 * place, ou s'insère après le secteur `apres` (`null` en tête), chaque id de `retires` sort de la ville, et `attendues`
 * porte, pour chaque secteur écrit ou retiré, l'empreinte que la page a reçue (`null` pour un secteur absent de sa base).
 * Succès : 200 `{ empreintes }`, celles des secteurs écrits. Refus, dans l'ordre : 404 hors des villes, 405 une autre
 * méthode, 413 un corps de plus de `CORPS_MAX` octets, 422 `{ raison }` un corps illisible ou mal formé ; puis, sous le
 * verrou de la ville : 409 `{ raison, secteurs }` si l'empreinte d'un de ces secteurs sur le disque n'est pas l'attendue,
 * 422 `{ raison }` un `apres` qui ne désigne aucun secteur placé avant, 422 `{ raison, secteur }` un id en double entre
 * secteurs après la fusion (`doublonDeVille`), `secteur` étant le secteur du corps qui le porte, et 503 `{ raison }` si
 * le verrou ne se prend pas. `GET villes/<id>/habitants` rend `{ habitants, places, empreinte }` du relevé du projet qui déclare
 * ce document, `peuplement`, les vies et les quartiers où choisir, si la ville en a un (`lireLePeuplement`), et `publies`, les locaux et
 * les gens de sa dernière publication à côté de la page (`lireLaPublication`). `PUT villes/<id>/habitants` reçoit `{ habitant, empreinte }`, remplace la fiche de même id et rend
 * `{ empreinte }` (hash32 du texte écrit). 409 si le relevé a changé, 422 pour une fiche invalide, 404 sans relevé.
 * Tout autre chemin plus profond sous `villes/` reste un fichier de l'export : les ressources d'une
 * ville servie y vivent (`villes/<base>/`).
 */

/** Le dossier des villes du dépôt `depot`. */
const dossierDesVilles = (depot) => join(depot, 'src', 'scenes', 'villes')

/** L'empreinte du secteur `secteur`, telle que la route la rend et l'attend. */
const empreinteDuSecteur = (secteur) => hash32(JSON.stringify(secteur))

/** Les empreintes des secteurs de la ville `ville`, par id de secteur. */
const empreintesDe = (ville) => Object.fromEntries(ville.secteurs.map((s) => [s.id, empreinteDuSecteur(s)]))

/** Le verrou du fichier de ville `cible`, hors de l'arbre, nommé par l'empreinte de son chemin absolu. */
const verrouDeLaVille = (cible) =>
  join(homedir(), '.cache', 'wfrp-villes', `${createHash('sha256').update(resolve(cible)).digest('hex').slice(0, 16)}.verrou`)

/** Le corps `texte` d'un `PUT villes/<id>` lu (`corps`), ou pourquoi il ne se lit pas (`raison`) : ni du JSON, ni la
 *  ville `id`, ou mal formé. */
function corpsDeVille(texte, id) {
  let corps
  try {
    corps = JSON.parse(texte)
  } catch {
    return { raison: 'JSON illisible' }
  }
  if (corps?.id !== id) return { raison: `la ville ${corps?.id} au lieu de ${id}` }
  const { secteurs, retires, attendues } = corps
  if (!Array.isArray(secteurs) || !Array.isArray(retires) || typeof attendues !== 'object' || attendues === null) return { raison: 'corps mal formé : secteurs, retires et attendues attendus' }
  for (const { secteur, apres } of secteurs) {
    if (typeof secteur?.id !== 'string' || !secteur.id) return { raison: 'secteur sans id' }
    if (apres !== null && typeof apres !== 'string') return { raison: `apres du secteur ${secteur.id} ni null ni un id` }
  }
  for (const sid of [...secteurs.map((s) => s.secteur.id), ...retires]) {
    if (!Object.hasOwn(attendues, sid)) return { raison: `secteur ${sid} sans empreinte attendue` }
  }
  return { corps }
}

/** La ville `ville` où les secteurs du corps `corps` sont fusionnés : les retirés sortis, chaque secteur écrit à sa place
 *  ou inséré après son `apres` ; ou la raison d'un `apres` qui ne désigne aucun secteur placé avant. */
function fusion(ville, { secteurs, retires }) {
  const liste = ville.secteurs.filter((s) => !retires.includes(s.id))
  for (const { apres, secteur } of secteurs) {
    const ici = liste.findIndex((s) => s.id === secteur.id)
    if (ici >= 0) {
      liste[ici] = secteur
      continue
    }
    const rang = apres === null ? 0 : liste.findIndex((s) => s.id === apres) + 1
    if (rang === 0 && apres !== null) return { raison: `apres ${apres} du secteur ${secteur.id} ne désigne aucun secteur placé avant` }
    liste.splice(rang, 0, secteur)
  }
  return { ville: { ...ville, secteurs: liste } }
}

/** `GET villes/`, `GET villes/<id>` et `PUT villes/<id>` du dépôt `depot`, comme le dit le contrat ; une ville
 *  illisible sur le disque ou une écriture en erreur rejette (`ecouter` répond 500), et libère le verrou. */
async function servirLesVilles(req, res, depot, id, json) {
  const dossier = dossierDesVilles(depot)
  const ids = readdirSync(dossier).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -'.json'.length)).sort()
  if (id === '') {
    if (req.method !== 'GET') return void res.writeHead(405, { Allow: 'GET' }).end()
    return json(200, ids)
  }
  if (!ids.includes(id)) return void res.writeHead(404).end()
  const cible = join(dossier, `${id}.json`)
  if (req.method === 'GET') {
    const ville = JSON.parse(readFileSync(cible, 'utf8'))
    return json(200, { ville, empreintes: empreintesDe(ville) })
  }
  if (req.method !== 'PUT') return void res.writeHead(405, { Allow: 'GET, PUT' }).end()
  const texte = await lireLeCorps(req)
  if (texte === null) return void res.writeHead(413).end()
  const lu = corpsDeVille(texte, id)
  if (!lu.corps) return json(422, { raison: lu.raison })
  return sousVerrouDeVille(cible, id, json, () => {
    const ville = JSON.parse(readFileSync(cible, 'utf8'))
    const disque = empreintesDe(ville)
    const { secteurs, retires, attendues } = lu.corps
    const ecrits = secteurs.map((s) => s.secteur.id)
    const changes = [...ecrits, ...retires].filter((sid) => (disque[sid] ?? null) !== attendues[sid])
    if (changes.length) return json(409, { raison: `Ville modifiée ailleurs, secteurs ${changes.join(', ')} : rechargez`, secteurs: changes })
    const fusionnee = fusion(ville, lu.corps)
    if (!fusionnee.ville) return json(422, { raison: fusionnee.raison })
    const doublon = doublonDeVille(fusionnee.ville.secteurs)
    if (doublon) {
      const [secteur, autre] = ecrits.includes(doublon.second) ? [doublon.second, doublon.premier] : [doublon.premier, doublon.second]
      return json(422, { raison: `id ${doublon.id} déjà dans le secteur ${autre}`, secteur })
    }
    ecrireTexteAtomique(cible, JSON.stringify(fusionnee.ville, null, 1) + '\n')
    return json(200, { empreintes: Object.fromEntries(secteurs.map(({ secteur }) => [secteur.id, empreinteDuSecteur(secteur)])) })
  })
}

async function sousVerrouDeVille(cible, id, json, ecrire) {
  const verrou = await prendreVerrouAsync({ chemin: verrouDeLaVille(cible), libelle: `ville ${id}`, attente: { echeanceMs: 10000, pasMs: 500 } })
  if (verrou.etat !== 'pris') return json(503, { raison: verrou.message })
  try {
    return ecrire()
  } finally {
    verrou.liberer()
  }
}

/** Le relevé de la ville `ville` servi à côté de la page `web` ; rien sous un chemin qui en sortirait. */
const releveServi = (web, ville) => (web && typeof ville === 'string' && ville.split('/').every((partie) => /^[a-zA-Z0-9_-]+$/.test(partie)) ? join(web, ville, 'releve') : undefined)

function refusDeLaTenue(depot, releve, fiche, web, ville, tenueModifiee) {
  const { modeles } = JSON.parse(readFileSync(join(releve, 'habitants/index.json'), 'utf8'))
  const modele = modeles.find((m) => m.id === fiche.modele)
  if (!modele) return `modèle inconnu : ${fiche.modele}`
  const lignes = JSON.parse(readFileSync(join(depot, 'src/data/garde-robe.json'), 'utf8'))
  const catalogue = new Map(lignes.map((ligne) => [ligne.id, ligne]))
  if (fiche.coiffure && catalogue.get(fiche.coiffure.id)?.kind !== 'coiffure') return `coiffure inconnue : ${fiche.coiffure.id}`
  const portees = []
  for (const racine of fiche.pieces) {
    if (catalogue.get(racine)?.kind !== 'piece') return `pièce inconnue : ${racine}`
    const variante = fiche.variantesPieces?.[racine]?.id
    if (variante) {
      const ligne = catalogue.get(variante)
      if (ligne?.kind !== 'variante' || ligne.piece.id !== racine) return `variante invalide pour ${racine} : ${variante}`
    }
    portees.push({ cle: { champ: 'piece', id: variante ?? racine, racine } })
  }
  const refus = incompatibiliteDuModele(fiche.id, modele, portees, fiche.formesDeTete)
  if (refus) return refus
  const { fichier } = modele
  if (typeof fichier !== 'string' || !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.glb$/.test(fichier)) return 'fichier de modèle invalide'
  const servi = releveServi(web, ville), dossiers = [...(servi ? [servi] : []), releve]
  const glb = dossiers.map((d) => join(d, 'habitants', fichier)).find((f) => lstatSync(f, { throwIfNoEntry: false })?.isFile())
  if (!glb) return tenueModifiee ? `modèle indisponible : ${fichier}` : undefined
  const { materials } = lireConteneur(readFileSync(glb)).json
  const disponibles = (materials ?? []).map((m) => m.extras?.portee).filter(Boolean)
  if (fiche.coiffure) portees.push({ cle: { champ: 'coiffure', id: fiche.coiffure.id } })
  for (const { cle } of portees) {
    if (!disponibles.some((p) => p.champ === cle.champ && (p.id === cle.id || (cle.racine && p.id === cle.racine)))) {
      return `élément absent du modèle ${modele.id} : ${cle.id}`
    }
  }
}

/** Les vies et les quartiers du peuplement de la ville `id`, nommés, les quartiers par la carte de son projet `source` ; rien sans peuplement. */
function lireLePeuplement(depot, source, id) {
  const fichier = join(depot, 'src/scenes/peuplements', `${id}.json`), lire = (chemin) => JSON.parse(readFileSync(chemin, 'utf8'))
  if (!existsSync(fichier)) return
  const { quartiers, metiers, situations } = lire(fichier)
  const places = readdirSync(source).filter((nom) => nom.endsWith('-projet.json')).flatMap((nom) => lire(join(source, nom)).worldMap?.places ?? [])
  const nommer = ({ id, label, famille }) => ({ id, label, famille })
  return { vies: [...metiers, ...situations].map(nommer), quartiers: quartiers.map((q) => ({ id: q.id, label: places.find((p) => p.id === q.id)?.label ?? q.id })) }
}

/** Le nom des maisons de la ville `id` du dépôt `depot`, par emprise. */
const maisonsDe = (depot, id) => new Map(JSON.parse(readFileSync(join(dossierDesVilles(depot), `${id}.json`), 'utf8')).secteurs.flatMap(({ emprises = [] }) => emprises.map((e) => [e.id, e.label || e.id])))

/** Ce que la dernière publication de la ville (`gens.bin`, `scripts/web/releves-du-bati.mjs`) dit de ses locaux, hors des maisons que `maisons` n'a plus, et de ses gens ; rien sans elle. */
function lireLaPublication(web, ville, maisons) {
  const servi = releveServi(web, ville), fichier = servi && join(servi, 'gens.bin')
  if (!fichier || !existsSync(fichier)) return
  const { locaux, gens } = JSON.parse(gunzipSync(readFileSync(fichier)).toString('utf8'))
  return {
    locaux: locaux.filter(({ maison }) => maisons.has(maison)).map(({ id, maison, quartier, niveau, personnes, postes }) => ({ id, maison, label: maisons.get(maison), quartier, niveau, personnes, postes })),
    gens: gens.map(({ id, logis, emploi }) => ({ id, logis, emploi })),
  }
}

/** Vrai du local `local` d'une maison de la ville : publié, ou d'une maison que la dernière publication ne connaît pas sous ce nom. */
const estUnLocal = (local, maisons, publies) => publies?.locaux.some(({ id }) => id === local)
  || [...maisons.keys()].some((maison) => suiteDuLocal(local, maison) !== undefined && !publies?.locaux.some((l) => l.maison === maison))

/** Les lieux que disent les liens de `fiche`. */
const lieuxDesLiens = ({ logis, emploi, habitudes, evenements }) =>
  [logis, emploi?.ou, emploi?.tournee, ...Object.values(habitudes ?? {}), ...(evenements ?? []).map(({ tournee }) => tournee)].flatMap((lieux) => lieux ?? [])

/** Pourquoi les liens de `fiche` ne tiennent pas dans sa ville ; `avant`, la fiche du disque, dont un local se garde. */
function refusDesLiens(fiche, avant, { depot, source, places, peuplement, maisons, publies }) {
  const lire = (chemin) => JSON.parse(readFileSync(chemin, 'utf8')), { vie, quartier, logis, emploi, journees, habitudes } = fiche
  const types = new Map(lire(join(depot, 'src/data/journees-types.json')).map((j) => [j.id, j])), adresses = lire(join(source, 'adresses.json'))
  const estUnLieu = (lieu) => estObjet(lieu) && Object.keys(lieu).length === 1 && ['local', 'adresse', 'place'].some((sorte) => typeof lieu[sorte] === 'string')
  const sontDesLieux = (lieux) => Array.isArray(lieux) && lieux.length > 0 && lieux.every(estUnLieu)
  if (peuplement && !peuplement.vies.some(({ id }) => id === vie)) return `vie inconnue : ${vie}`
  if (peuplement && !peuplement.quartiers.some(({ id }) => id === quartier)) return `quartier inconnu : ${quartier}`
  if (logis !== undefined && !estUnLieu(logis)) return 'logis invalide'
  if (emploi !== undefined) {
    const { armes, ...ouvrage } = estObjet(emploi) ? emploi : {}, [genre, ...reste] = Object.keys(ouvrage)
    if (reste.length || !(genre === 'hors' ? ouvrage.hors === true && !armes : ['ou', 'tournee'].includes(genre) && sontDesLieux(ouvrage[genre]))) return 'emploi invalide'
    if (armes !== undefined && !isDeepStrictEqual(armes, avant.emploi?.armes)) return 'poste en armes immuable'
  }
  if (journees !== undefined && (!Array.isArray(journees) || !journees.length)) return 'journées invalides'
  const journee = journees?.find((id) => !types.has(id))
  if (journee !== undefined) return `journée inconnue : ${journee}`
  if (habitudes !== undefined && (!estObjet(habitudes) || !Object.values(habitudes).every(sontDesLieux))) return 'sorties invalides'
  const sortie = Object.keys(habitudes ?? {}).find((s) => ![...types.values()].some(({ moments }) => moments.some(({ role }) => role === s)))
  if (sortie !== undefined) return `sortie inconnue : ${sortie}`
  const absent = lieuxDesLiens(fiche).find((lieu) => 'local' in lieu ? !estUnLocal(lieu.local, maisons, publies) && !lieuxDesLiens(avant).some((l) => isDeepStrictEqual(l, lieu))
    : !('adresse' in lieu ? adresses : places).some(({ id }) => id === (lieu.adresse ?? lieu.place)))
  if (absent) return `lieu inconnu : ${Object.values(absent)[0]}`
}

function modifierHabitant(fiche, saisie) {
  const { nom, posture, pieces, variantesPieces, coiffure, formesDeTete, repliques, metier, vie, quartier, logis, emploi, journees, habitudes } = saisie
  const texte = (s) => typeof s === 'string' && s.trim().length > 0
  const identifiant = (s) => typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s)
  if (saisie.modele !== fiche.modele) return 'modèle immuable'
  if (!texte(nom)) return 'nom vide'
  if (posture !== undefined && !estPostureDebout(posture)) return 'posture debout invalide'
  if (!Array.isArray(pieces) || !pieces.length || !pieces.every(identifiant) || new Set(pieces).size !== pieces.length) return 'pièces invalides'
  const reference = (r) => identifiant(r?.id) && Object.keys(r).length === 1
  if (coiffure !== undefined && !reference(coiffure)) return 'coiffure invalide'
  if (variantesPieces !== undefined && (!estObjet(variantesPieces)
    || Object.entries(variantesPieces).some(([piece, variante]) => !pieces.includes(piece) || !reference(variante)))) return 'variantes de pièces invalides'
  if (formesDeTete !== undefined && (!estObjet(formesDeTete)
    || Object.entries(formesDeTete).some(([cle, poids]) => !estFormeDeTete(cle) || !Number.isFinite(poids) || poids < 0 || poids > 1))) return 'formes de tête invalides'
  if (!texte(metier)) return 'métier invalide'
  if (!Array.isArray(repliques) || !repliques.length || !repliques.every(texte)) return 'répliques invalides'
  Object.assign(fiche, { nom, posture, pieces, variantesPieces, coiffure, formesDeTete, repliques, metier, vie, quartier, logis, emploi, journees, habitudes })
  for (const cle of Object.keys(saisie)) {
    if (!isDeepStrictEqual(fiche[cle], saisie[cle])) return `champ immuable : ${cle}`
  }
}

/** Les places `saisies`, déplacées parmi `places` : celles où `fiche` se tient. */
function deplacerLesPlaces(places, fiche, saisies) {
  if (!Array.isArray(saisies)) return 'places invalides'
  const siennes = new Set(lieuxDesLiens(fiche).flatMap(({ place }) => place ?? []))
  for (const saisie of saisies) {
    const place = siennes.has(saisie?.id) && places.find(({ id }) => id === saisie.id)
    if (!place) return `place étrangère : ${saisie?.id}`
    const { x, z, lacet } = saisie
    if (![x, z, lacet].every(Number.isFinite)) return `place invalide : ${place.id}`
    Object.assign(place, { x, z, lacet })
    if (!isDeepStrictEqual(place, saisie)) return `place modifiée hors de sa position : ${place.id}`
  }
}

async function servirLesHabitants(req, res, depot, id, json, web) {
  const projets = join(depot, 'projets')
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !lstatSync(projets, { throwIfNoEntry: false })?.isDirectory()) return void res.writeHead(404).end()
  const sources = declarationsDeVille(projets).filter(({ document }) => document === id)
  if (sources.length !== 1) return void res.writeHead(404).end()
  const [{ source, ville }] = sources, releve = join(source, 'releve')
  const cible = join(releve, 'habitants.json')
  const desPlaces = join(releve, 'places.json')
  const lireLesPlaces = () => existsSync(desPlaces) ? readFileSync(desPlaces, 'utf8') : '[]\n'
  if (!lstatSync(releve, { throwIfNoEntry: false })?.isDirectory() || !lstatSync(cible, { throwIfNoEntry: false })?.isFile()) return void res.writeHead(404).end()
  if (req.method === 'GET') {
    const texte = readFileSync(cible, 'utf8'), places = lireLesPlaces()
    return json(200, { habitants: JSON.parse(texte), places: JSON.parse(places), empreinte: hash32(texte + places), peuplement: lireLePeuplement(depot, source, id), publies: lireLaPublication(web, ville, maisonsDe(depot, id)) })
  }
  if (req.method !== 'PUT') return void res.writeHead(405, { Allow: 'GET, PUT' }).end()
  const texte = await lireLeCorps(req)
  if (texte === null) return void res.writeHead(413).end()
  let corps
  try {
    corps = JSON.parse(texte)
  } catch {
    return json(422, { raison: 'JSON illisible' })
  }
  if (!Number.isInteger(corps?.empreinte) || corps.empreinte < 0 || corps.empreinte > 0xffffffff) return json(422, { raison: 'empreinte invalide' })
  const { habitant } = corps
  if (typeof habitant?.id !== 'string' || !habitant.id) return json(422, { raison: 'habitant sans id' })
  return sousVerrouDeVille(cible, id, json, () => {
    const disque = readFileSync(cible, 'utf8'), placesDuDisque = lireLesPlaces()
    if (hash32(disque + placesDuDisque) !== corps.empreinte) return json(409, { raison: 'Habitants modifiés ailleurs : rechargez' })
    const habitants = JSON.parse(disque), places = JSON.parse(placesDuDisque)
    const fiche = habitants.find((h) => h.id === habitant.id)
    if (!fiche) return json(422, { raison: `Habitant inconnu : ${habitant.id}` })
    const tenueModifiee = ['pieces', 'coiffure', 'variantesPieces'].some((cle) => !isDeepStrictEqual(fiche[cle], habitant[cle]))
    const avant = structuredClone(fiche), maisons = maisonsDe(depot, id)
    const raison = modifierHabitant(fiche, habitant) ?? refusDesLiens(fiche, avant, { depot, source, places, peuplement: lireLePeuplement(depot, source, id), maisons, publies: lireLaPublication(web, ville, maisons) }) ?? deplacerLesPlaces(places, avant, corps.places) ?? refusDeLaTenue(depot, releve, fiche, web, ville, tenueModifiee)
    if (raison) return json(422, { raison: `${habitant.id} : ${raison}` })
    const enTexte = (entrees) => `[\n  ${entrees.map((e) => JSON.stringify(e)).join(',\n  ')}\n]\n`
    const resultat = enTexte(habitants), resultatDesPlaces = corps.places.length ? enTexte(places) : placesDuDisque
    if (corps.places.length) ecrireTexteAtomique(desPlaces, resultatDesPlaces)
    ecrireTexteAtomique(cible, resultat)
    return json(200, { empreinte: hash32(resultat + resultatDesPlaces) })
  })
}

/** Sert la page construite `web` sur un port libre de 127.0.0.1 ; avec `depot`, la racine
 *  d'un dépôt, ses projets sous `/depot/` (`servirLeDepot`), ses données sous `/donnees/` (`servirLesDonnees`),
 *  ses villes sous `/villes/` (`servirLesVilles`), et le `Source/` de ce dépôt-ci sous `/source/`,
 *  son index des chapitres et chacun de ses chapitres (`servirLaSource`), jamais sans lui ; `corpus`, que seuls les tests
 *  injectent (corpus forgé hors dépôt), en remplace le `Source/`, et lit le Source des projets et des données de ce dépôt-là. Une
 *  route qui lève ou rejette reçoit 500 et sa raison (`ecouter`). */
export async function servir({ web, depot, corpus }) {
  const racine = resolve(web)
  return ecouter(async (req, res, rel) => {
    if (depot && rel.startsWith('depot/')) return servirLeDepot(req, res, resolve(depot), rel.slice('depot/'.length), corpus)
    if (depot && rel.startsWith('donnees/')) return servirLesDonnees(req, res, resolve(depot), rel.slice('donnees/'.length), corpus)
    const ville = /^villes\/([^/]*)(\/habitants)?$/.exec(rel)
    if (ville && (depot || ville[2])) {
      if (!depot) return void res.writeHead(404).end()
      const json = (statut, corps) => void res.writeHead(statut, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(corps))
      if (ville[2]) return servirLesHabitants(req, res, resolve(depot), ville[1], json, racine)
      return servirLesVilles(req, res, resolve(depot), ville[1], json)
    }
    if (depot && rel.startsWith('source/')) return void (servirLaSource(`/${rel}`, res, corpus) || res.writeHead(404).end())
    return rendre(res, racine, rel || 'index.html')
  })
}

if (import.meta.main) {
  const { values: o } = parseArgs({ options: { web: { type: 'string' }, depot: { type: 'string' } } })
  if (!o.web) throw new Error('usage : node hotes/godot/servir.mjs --web <dossier de la page> [--depot <racine>]')
  const { url } = await servir({ web: o.web, ...(o.depot && { depot: o.depot }) })
  console.log(url)
}
