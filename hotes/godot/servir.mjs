// LE SERVEUR DE L'EXPORT WEB DE L'HÔTE GODOT (#2928, #3086, `pont/CONTRAT.md`, section « Atelier 3D ») : l'export servi
// en statique sur un port libre de la boucle locale (sans export, rien d'autre que les modèles et le dépôt : le pont
// vivant, `vivant.mjs`), et, à côté de la page, le dossier des modèles : `GET /modeles/listage.json`
// rend ses manifestes validés contre leur GLB et les os qui en portent les meshes rigides (`listage`), calculés au lancement
// puis à nouveau quand un fichier du dossier change (`listageDuDossier`), et `GET /modeles/<fichier>` chacun de ses fichiers, en `Cache-Control: no-store` ;
// de même `GET /textures/<fichier>`, chaque fichier du dossier épinglé des textures (`DOSSIER_DES_TEXTURES`, `asset/dossierDeProduction.ts`) ; tout autre chemin est un fichier de
// l'export, ses planches comprises (`planches/`, `planches.mjs`, #3935). Avec `--statique`, l'export seul, tel que le site le publie : ses
// modèles déposés en scènes fabriquées et ses planches (`construire.mjs --export`, #3946). Avec `--depot <racine>`, l'éditeur de carte y
// lit et y écrit les projets manuscrits du dépôt de racine `<racine>` (`pont/CONTRAT.md`, section « Éditeur ») : `GET /depot/<id>` et
// `PUT /depot/<id>`, le Compendium y écrit les données de `src/data` (section « Compendium ») : `PUT /donnees/<fichier>`,
// l'Atelier des villes y lit et y écrit les villes de `src/scenes/villes` (section « Villes ») : `GET /villes/<id>` et
// `PUT /villes/<id>`, et y lit le `Source/` du dépôt : `GET /source/manifest.json` et `GET /source/<livre>/<NNN>.md`
// (`servirLaSource`, `scripts/source/prose-source-plugin.mjs`). Une requête défaillante reçoit son statut d'erreur, le
// serveur continue.
//
//   node hotes/godot/servir.mjs --web <dossier de l'export> [--modeles <dossier> | --statique] [--depot <racine>]
import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { dossierDesProjetsLivres, estManuscrit, listerProjetsLivres } from '../../scripts/guards/lib/projetsLivres.mjs'
import { lireProjetLivre } from '../../scripts/source/projetLivre.mjs'
import { violationDuDocument } from '../../scripts/source/porteDuSource.mjs'
import { servirLaSource } from '../../scripts/source/prose-source-plugin.mjs'
import { ecrireTexteAtomique } from '../../scripts/guards/lib/ecritureJsonAtomique.mjs'
import { DOSSIER_DES_MODELES, LISTAGE, listage } from './listage.mjs'
import { lireConteneur } from './asset/glb.ts'
import { DOSSIER_DES_TEXTURES } from './asset/dossierDeProduction.ts'
import { ecouter, rendre, TYPES } from './statique.mjs'
import { declarationsDeVille } from '../../scripts/web/declarationsDeVille.mjs'
import { estPostureDebout, incompatibiliteDuModele } from '../../src/lib/tenueDesHabitants.ts'
import { estFormeDeTete } from '../../src/lib/formesDeTete.ts'
import { hash32 } from '../../src/lib/hash.ts'
import { estObjet } from '../../src/lib/objet.mjs'
import { doublonDeVille } from '../../src/lib/doublonsDeVille.ts'
import { prendreVerrouAsync } from '../../scripts/test/verrou.mjs'
import { SORTIES_DES_ESPACES } from '../../scripts/docs/lib/cibles-registres.mjs'

/** Le WebGL 2 de l'export, en logiciel dans un Chrome sans GPU, sans l'avertissement de repli. */
export const WEBGL_LOGICIEL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
/** La borne d'une lecture de la page : l'export Web de Godot tient le fil de la page le temps de chaque image, et celle
 *  qui lit un GLB ou dessine en WebGL logiciel une vue à deviceScaleFactor 2 dure plus que le défaut du kit. */
export const FIL_DE_LA_PAGE_MS = 120000

/** Le plus gros corps qu'un `PUT depot/<id>` reçoit, en octets. */
const CORPS_MAX = 32 * 1024 * 1024

/**
 * @contrat Éditeur
 * Le dépôt est servi par `servir.mjs` lancé avec `--depot <racine>` (`npm run editeur:ouvrir` construit la page de l'éditeur
 * puis l'y sert), ou par le pont vivant (`vivant.mjs`) : `GET depot/` rend la liste `{ id, label }[]` de ses
 * projets manuscrits, dans l'ordre du corpus (`listerProjetsLivres`), en `no-store` ; `GET depot/<id>` rend le projet manuscrit d'id `id` (`estManuscrit`,
 * `scripts/guards/lib/projetsLivres.mjs`), prose adressée matérialisée (`lireProjetLivre`), en `no-store` ; `PUT
 * depot/<id>` écrit son corps à la place du fichier, 200, ou le refuse en 422 avec sa raison s'il n'est pas du JSON,
 * pas ce projet, ou pas en forme dépôt (`violationDuDocument` le refuse). Un projet généré (un `generate.mjs` voisin)
 * ou inconnu reçoit 404 : il s'ouvre tel que le jeu l'embarque.
 */

/** Les projets manuscrits (`estManuscrit`) du dépôt `depot`, dans l'ordre du corpus : chacun son chemin relatif
 *  au corpus, son id et son libellé. */
function manuscrits(depot) {
  return listerProjetsLivres(depot).filter((rel) => estManuscrit(rel, depot))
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

/** `GET depot/` : l'id et le libellé des projets manuscrits du dépôt `depot` (`manuscrits`), en `no-store`, 405 une autre méthode ;
 *  `GET depot/<id>` : le projet manuscrit `id` du dépôt `depot`, prose matérialisée (`lireProjetLivre`), en `no-store` ;
 *  `PUT depot/<id>` : le corps écrit à sa place (`ecrireTexteAtomique`), 200, ou 422 et sa raison (`refusDuTexte`). 404
 *  hors des manuscrits, 405 une autre méthode, 413 un corps de plus de `CORPS_MAX` octets ; une lecture ou une écriture
 *  qui échoue rejette (`ecouter` répond 500) : le corps se calcule avant l'en-tête, qu'un échec ne trouve pas déjà envoyé.
 *  `corpus` (`servir`) lit le Source des projets d'un dépôt de test hors domaine. */
async function servirLeDepot(req, res, depot, id, corpus) {
  const tous = manuscrits(depot)
  if (id === '') {
    if (req.method !== 'GET') return void res.writeHead(405, { Allow: 'GET' }).end()
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(tous.map(({ id, label }) => ({ id, label }))))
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

/**
 * @contrat Compendium
 * Le dépôt servi (`--depot <racine>`, ou le pont vivant) reçoit aussi les données du Compendium : `PUT donnees/<fichier>` écrit
 * son corps à la place du fichier `<fichier>` de l'atelier (`FICHIERS_DE_L_ATELIER`), 200 ; 404 hors de ces fichiers,
 * 405 une autre méthode, 422 et sa raison un corps qui n'est pas du JSON ou pas en forme dépôt (`violationDuDocument`), 409 si
 * l'en-tête `If-Match` n'est pas l'empreinte (`hash32`) du fichier sur le disque : le disque a changé depuis l'export du
 * jeu, relancer la page (`npm run compendium:ouvrir`). `GET donnees/` rend ses projets livrés, `{ fichier, projet }[]`, où
 * une suppression cherche qui désigne l'entrée.
 */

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
 *  (`ecrireTexteAtomique`), 200 ; 404, 405, 409 ou 422 et sa raison comme le dit le contrat ; une liste de l'atelier
 *  illisible rejette (`ecouter` répond 500). `corpus` (`servir`) lit le Source des données d'un dépôt de test hors domaine. */
async function servirLesDonnees(req, res, depot, fichier, corpus) {
  if (fichier === '') {
    if (req.method !== 'GET') return void res.writeHead(405, { Allow: 'GET' }).end()
    const paquets = listerProjetsLivres(depot).map((rel) => ({ fichier: rel, projet: JSON.parse(readFileSync(join(dossierDesProjetsLivres(depot), rel), 'utf8')) }))
    return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(JSON.stringify(paquets))
  }
  const chemins = JSON.parse(readFileSync(join(depot, FICHIERS_DE_L_ATELIER), 'utf8'))
  if (!Object.hasOwn(chemins, fichier)) return void res.writeHead(404).end()
  if (req.method !== 'PUT') return void res.writeHead(405, { Allow: 'PUT' }).end()
  const texte = await lireLeCorps(req)
  if (texte === null) return void res.writeHead(413).end()
  const cible = join(depot, chemins[fichier])
  const texteDit = (statut, raison) => void res.writeHead(statut, { 'Content-Type': 'text/plain; charset=utf-8' }).end(raison)
  if (req.headers['if-match'] !== String(hash32(readFileSync(cible, 'utf8')))) return texteDit(409, `${fichier} a changé sur le disque depuis l’ouverture de la page : la relancer (npm run compendium:ouvrir)`)
  const refus = refusDesDonnees(texte, cible, corpus)
  if (refus) return texteDit(422, refus)
  ecrireTexteAtomique(cible, texte)
  res.writeHead(200).end()
}

/**
 * @contrat Villes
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
 * le verrou ne se prend pas. `GET villes/<id>/habitants` rend `{ habitants, empreinte }` du relevé du projet qui déclare
 * ce document. `PUT villes/<id>/habitants` reçoit `{ habitant, empreinte }`, remplace la fiche de même id et rend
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
  const dossiers = [releve]
  if (web && typeof ville === 'string' && ville.split('/').every((partie) => /^[a-zA-Z0-9_-]+$/.test(partie))) {
    dossiers.unshift(join(web, ville, 'releve'))
  }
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

function modifierHabitant(fiche, saisie) {
  const { nom, posture, pieces, variantesPieces, coiffure, formesDeTete, horaires, repliques } = saisie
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
  if (!Array.isArray(repliques) || !repliques.length || !repliques.every(texte)) return 'répliques invalides'
  if (!Array.isArray(horaires) || horaires.length !== fiche.horaires.length) return 'horaires invalides'
  for (const [i, horaire] of fiche.horaires.entries()) {
    for (const [j, etape] of horaire.tournee.entries()) {
      if (etape.poste !== true) continue
      const poste = horaires[i]?.tournee?.[j]
      if (![poste?.x, poste?.z, poste?.lacet].every(Number.isFinite)) return `poste invalide (horaires ${i + 1}, étape ${j + 1})`
      Object.assign(etape, { x: poste.x, z: poste.z, lacet: poste.lacet })
    }
  }
  if (!isDeepStrictEqual(horaires, fiche.horaires)) return 'horaires ou étapes modifiés hors poste'
  Object.assign(fiche, { nom, posture, pieces, variantesPieces, coiffure, formesDeTete, repliques })
  for (const cle of Object.keys(saisie)) {
    if (!isDeepStrictEqual(fiche[cle], saisie[cle])) return `champ immuable : ${cle}`
  }
}

async function servirLesHabitants(req, res, depot, id, json, web) {
  const projets = join(depot, 'projets')
  if (!/^[a-zA-Z0-9_-]+$/.test(id) || !lstatSync(projets, { throwIfNoEntry: false })?.isDirectory()) return void res.writeHead(404).end()
  const sources = declarationsDeVille(projets).filter(({ document }) => document === id)
  if (sources.length !== 1) return void res.writeHead(404).end()
  const releve = join(sources[0].source, 'releve')
  const cible = join(releve, 'habitants.json')
  if (!lstatSync(releve, { throwIfNoEntry: false })?.isDirectory() || !lstatSync(cible, { throwIfNoEntry: false })?.isFile()) return void res.writeHead(404).end()
  if (req.method === 'GET') {
    const texte = readFileSync(cible, 'utf8')
    return json(200, { habitants: JSON.parse(texte), empreinte: hash32(texte) })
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
    const disque = readFileSync(cible, 'utf8')
    if (hash32(disque) !== corps.empreinte) return json(409, { raison: 'Habitants modifiés ailleurs : rechargez' })
    const habitants = JSON.parse(disque)
    const fiche = habitants.find((h) => h.id === habitant.id)
    if (!fiche) return json(422, { raison: `Habitant inconnu : ${habitant.id}` })
    const tenueModifiee = ['pieces', 'coiffure', 'variantesPieces'].some((cle) => !isDeepStrictEqual(fiche[cle], habitant[cle]))
    const raison = modifierHabitant(fiche, habitant) ?? refusDeLaTenue(depot, releve, fiche, web, sources[0].ville, tenueModifiee)
    if (raison) return json(422, { raison: `${habitant.id} : ${raison}` })
    const resultat = `[\n  ${habitants.map((h) => JSON.stringify(h)).join(',\n  ')}\n]\n`
    ecrireTexteAtomique(cible, resultat)
    return json(200, { empreinte: hash32(resultat) })
  })
}

/** L'empreinte du dossier `dossier` : le nom, la taille et la date de chacun de ses fichiers ; le code de l'erreur s'il ne
 *  se lit pas. */
function empreinteDu(dossier) {
  try {
    return readdirSync(dossier).map((f) => { const s = statSync(join(dossier, f)); return `${f}:${s.size}:${s.mtimeMs}` }).join('\n')
  } catch (e) {
    return String(e.code ?? e.message)
  }
}

/** Le texte du listage du dossier vivant `dossier` (`listage`), calculé tout de suite, puis à la lecture qui trouve
 *  changée l'empreinte du dossier (`empreinteDu`) : sa validation lit chaque GLB, plusieurs secondes pendant lesquelles
 *  le serveur, sur un seul fil, ne répond à rien, et une page qui attend plus que le silence du pont (`SILENCE_S`,
 *  `projet/scripts/pont.gd`) n'a plus de modèles. Les demandes sur la même empreinte partagent le calcul en cours. */
function listageDuDossier(dossier) {
  let empreinte, texte
  return () => {
    const lue = empreinteDu(dossier)
    if (lue !== empreinte) [empreinte, texte] = [lue, listage(dossier).then((liste) => JSON.stringify(liste))]
    return texte
  }
}

/** Sert le dossier `modeles` sous `/modeles/`, et le dossier `textures` sous `/textures/` s'il est donné, sur un port
 *  libre de 127.0.0.1 ; avec `web`, l'export en statique,
 *  ses `planches/` comprises, sans lui 404 hors de `/modeles/`, `/textures/`, `/depot/` et `/source/` ; avec `statique`, `web`
 *  seul, ses `modeles/` déposés compris ; avec `depot`, la racine
 *  d'un dépôt, ses projets manuscrits sous `/depot/` (`servirLeDepot`), ses villes sous `/villes/` (`servirLesVilles`), et le `Source/` de ce dépôt-ci sous `/source/`,
 *  son index des chapitres et chacun de ses chapitres (`servirLaSource`), jamais sans lui ; `corpus`, que seuls les tests
 *  injectent (corpus forgé hors dépôt), en remplace le `Source/`, et lit le Source des projets et des données de ce dépôt-là. Une
 *  route qui lève ou rejette reçoit 500 et sa raison (`ecouter`). Le pont vivant annonce son
 *  adresse dès l'écoute avec `attendreLeListage: false`, puis le serveur prépare le listage. La sonde fournit
 *  son propre JSON déjà validé, identique pour toutes les recettes de sa copie jetable (`listageFige`). */
export async function servir({ web, modeles = DOSSIER_DES_MODELES, textures, depot, statique = false, attendreLeListage = true, listageFige, corpus }) {
  const racine = web && resolve(web)
  const dossier = resolve(modeles)
  const lireLeListage = !statique && (listageFige === undefined ? listageDuDossier(dossier) : () => listageFige)
  if (lireLeListage && attendreLeListage) await lireLeListage()
  const traiter = async (req, res, rel) => {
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
    if (lireLeListage && rel === `modeles/${LISTAGE}`) {
      const texte = await lireLeListage()
      return void res.writeHead(200, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }).end(texte)
    }
    const sansCache = { 'Cache-Control': 'no-store' }
    const [base, chemin, entetes] = statique ? [racine, rel || 'index.html', {}]
      : rel.startsWith('modeles/') ? [dossier, rel.slice('modeles/'.length), sansCache]
      : textures && rel.startsWith('textures/') ? [resolve(textures), rel.slice('textures/'.length), sansCache]
      : [racine, rel || 'index.html', {}]
    return rendre(res, base, chemin, entetes)
  }
  const serveur = await ecouter(traiter)
  if (!lireLeListage || attendreLeListage) return serveur
  const amorce = setImmediate(lireLeListage)
  return {
    url: serveur.url,
    fermer() {
      clearImmediate(amorce)
      serveur.fermer()
    },
  }
}

if (import.meta.main) {
  const { values: o } = parseArgs({ options: { web: { type: 'string' }, modeles: { type: 'string' }, statique: { type: 'boolean' }, depot: { type: 'string' } } })
  if (!o.web || (o.modeles && o.statique)) throw new Error('usage : node hotes/godot/servir.mjs --web <dossier de l’export> [--modeles <dossier> | --statique] [--depot <racine>]')
  const { url } = await servir({ web: o.web, ...(o.modeles && { modeles: o.modeles }), ...(!o.statique && { textures: DOSSIER_DES_TEXTURES }), ...(o.statique && { statique: true }), ...(o.depot && { depot: o.depot }) })
  console.log(url)
}
