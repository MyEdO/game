// LA PORTE DU SOURCE (#5573) : la seule façon de lire sous `Source/` quand la zone est armée (`ARMEMENT_DU_SOURCE`,
// `serrureDesProjets.mjs`). Elle tient la passe que frappe le sceau que la serrure ne remet qu'à ce module, et ne
// l'exporte pas : elle rend sept lecteurs dont le domaine dérive du registre ou de la donnée, qui transmettent la passe
// à la passerelle (`lecteur-fs.mjs`, `listerDossier`). Un invariant reçoit toute donnée utile ; un lecteur de corpus
// ne rend que ses violations, identité attachée par la porte, jamais un listage, un texte ni un cardinal. Le lecteur du
// Source qu'un invariant reçoit est BORNÉ à son jugement (`jugerAuLecteur`) : lu après son retour, il lève.
// LIMITE DE PORTÉE : la porte refuse toute lecture du Source hors d'elle, mais rend tel quel ce qu'un invariant rend ;
// une fermeture qui renvoie du texte du Source n'est donc pas refusée par la structure. Canal non fermable :
// `materialiserLeDocument` (le `transform` de `proseSource`, `scripts/source/prose-source-plugin.mjs` ;
// `loadProjectMaps`, `scripts/map/registry.ts` ; `lireProjetLivre`, `scripts/source/projetLivre.mjs`).
/**
 * @typedef {{ texte: string, parse: import('../../src/data/schemas/source/decoupe/bloc.ts').ChapitreParse }} ChapitreJuge
 * Un chapitre tel que le reçoit un invariant du corpus : son texte (fins de ligne au LF) et son parse.
 * @typedef {ChapitreJuge & { fichier: string }} ChapitreDuLivre
 * Un chapitre d'un livre tel que le reçoit un invariant de livre : le même, et le nom de base de son fichier.
 * @typedef {{ lire: (book: string, ch: string) => unknown, chemin: (book: string, ch: string) => string | null }} CorpusForge
 * Un corpus forgé (`lire`, `chemin`), que seuls les tests injectent.
 */
import { readFileSync } from 'node:fs'
import { basename, isAbsolute, relative, resolve, sep } from 'node:path'
import { fichierDuChapitre, parseChapitre, prefixesDeChapitres } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { RACINES_PROSE } from '../guards/lib/proseInline.mjs'
import { listerDossier, parUnitesDeCode } from '../guards/lib/lister.mjs'
import { porteDeTousLesProjets } from '../guards/lib/porteDesProjets.mjs'
import { exigerLaPorte, sceauDuSource } from '../guards/lib/serrureDesProjets.mjs'
import { BOOKS, REGISTRE_LIVRES, estLivreExtrait } from '../raw/_lib.mjs'
import { RACINE_SOURCE, dossiersFR } from '../raw/check-source-format.mjs'
import { RACINE_DEPOT, adressesDuDepot, cheminDuDepot } from './adresses.mjs'
import { chapitresDe, cheminChapitre, fichierChapitre, lireChapitre, readText, textesDuLivre } from './lecteur-fs.mjs'
import { ErreurDeResolution, materialiser, resoudreProse } from './resoudre.mjs'

const PASSE = sceauDuSource()({ lit: 'source' })
const lire = (bookId, ch) => lireChapitre(bookId, ch, PASSE)
const cheminDe = (bookId, ch) => cheminChapitre(bookId, ch, PASSE)

/** Un lecteur dont le domaine est vide lève : un invariant qui ne juge rien ne rend jamais `[]`.
 *  @param {number} juges @param {string} lecteur @param {string} quoi @param {string} filtre */
function exigerUnDomaine(juges, lecteur, quoi, filtre) {
  if (juges === 0) throw new Error(`${lecteur} : domaine vide — aucun ${quoi} jugé (${filtre})`)
}

/**
 * Le domaine d'un lecteur de livres `porteur` : chaque livre que cite `cites` par `book`, avec les éléments qui le
 * citent, ou chaque livre extrait de `books.json` sans elle ; un livre cité qui n'est pas extrait lève, et un domaine
 * vide aussi (`exigerUnDomaine`).
 * @template D
 * @param {string} porteur @param {Iterable<D & { book: string }> | undefined} cites @returns {Map<string, D[]>}
 */
function domaineDesCites(porteur, cites) {
  const extraits = REGISTRE_LIVRES.filter(estLivreExtrait).map(({ id }) => id)
  /** @type {Map<string, D[]>} */
  const parLivre = new Map(cites === undefined ? extraits.map((id) => [id, []]) : [])
  for (const cite of cites ?? []) {
    if (!extraits.includes(cite.book)) throw new Error(`${porteur} : livre « ${cite.book} » cité, mais pas extrait (books.json)`)
    parLivre.set(cite.book, [...(parLivre.get(cite.book) ?? []), cite])
  }
  exigerUnDomaine(parLivre.size, porteur, 'livre', cites === undefined ? 'livres extraits de books.json' : 'livres cités par `cites`')
  return parLivre
}

/**
 * Les violations que rend `juger` au lecteur `lecteur` BORNÉ à ce jugement : son itérable consommé, ou sa levée, le
 * lecteur se clôt, et chacune de ses fonctions lève dès lors — un lecteur de la porte ne s'échappe pas de son invariant.
 * @template V, L
 * @param {L} lecteur @param {string} porteur @param {(lecteur: L) => Iterable<V>} juger @returns {V[]}
 */
function jugerAuLecteur(lecteur, porteur, juger) {
  let clos = false
  const borne = /** @type {L} */ (Object.freeze(Object.fromEntries(Object.entries(/** @type {object} */ (lecteur)).map(([nom, lire]) =>
    [nom, (/** @type {unknown[]} */ ...args) => {
      if (clos) throw new Error(`${porteur} : lecteur lu après le retour de son invariant (${nom})`)
      return lire(...args)
    }]))))
  try {
    return [...juger(borne)]
  } finally {
    clos = true
  }
}

/** Les documents du livre extrait `livre`, lus sous la passe : ses chapitres dans l'ordre des chapitres (texte, parse,
 *  nom de base du fichier) et le texte de chaque `.md` de son dossier, dans l'ordre du listage.
 *  @param {string} livre @returns {{ chapitres: ChapitreDuLivre[], textes: { fichier: string, texte: string }[] }} */
function documentsDuLivre(livre) {
  const textes = textesDuLivre(livre, PASSE)
  const chapitres = chapitresDe(livre, PASSE).map((ch) => {
    const fichier = basename(/** @type {string} */ (cheminDe(livre, ch)))
    return { texte: /** @type {{ texte: string }} */ (textes.find((t) => t.fichier === fichier)).texte, parse: lire(livre, ch), fichier }
  })
  return { chapitres, textes }
}

/**
 * Chaque dossier FR du corpus (`dossiersFR` : livres de `books.json` et balayage de `PREFIXES_FR`) que `retenir`
 * garde, par son chemin relatif au dépôt en séparateurs `/` (`Source/...`), dédoublonné, dans l'ordre POSIX, avec le
 * texte de chacun de ses `.md` lu sous la passe, dans l'ordre du listage. Lu à la demande, dossier par dossier.
 * @param {(dossier: string) => boolean} retenir
 * @returns {Generator<{ dossier: string, fichiers: { fichier: string, texte: string }[] }>}
 */
function* dossiersDuCorpus(retenir) {
  const relatifs = dossiersFR(cheminDuDepot(RACINE_SOURCE), BOOKS, { porte: PASSE })
    .map((d) => relative(RACINE_DEPOT, cheminDuDepot(d)).split(sep).join('/'))
  for (const dossier of [...new Set(relatifs)].sort(parUnitesDeCode)) {
    if (!retenir(dossier)) continue
    const fichiers = listerDossier(cheminDuDepot(dossier), { porte: PASSE }).filter((nom) => nom.endsWith('.md'))
      .map((fichier) => ({ fichier, texte: readText(cheminDuDepot(`${dossier}/${fichier}`), PASSE) }))
    yield { dossier, fichiers }
  }
}

/**
 * Les violations de l'invariant `invariant` sur chaque chapitre du corpus : chaque livre extrait de `books.json`
 * × chacun de ses chapitres, puis chaque `.md` des dossiers FR hors registre (`dossiersDuCorpus`). L'invariant reçoit
 * le chapitre sans son identité et rend ses violations ; la porte attache l'identité à chacune, le dossier relatif au
 * dépôt (`Source/...`).
 * @template V
 * @param {(chapitre: ChapitreJuge) => Iterable<V>} invariant
 * @returns {(({ livre: string, chapitre: string } | { dossier: string, fichier: string }) & { violation: V })[]}
 */
export function violationsDuCorpus(invariant) {
  const violations = []
  let juges = 0
  const juger = (identite, texte, parse) => {
    juges += 1
    for (const violation of invariant({ texte, parse })) violations.push({ ...identite, violation })
  }
  for (const { id } of REGISTRE_LIVRES.filter(estLivreExtrait)) {
    for (const ch of chapitresDe(id, PASSE)) {
      juger({ livre: id, chapitre: ch }, readText(cheminDuDepot(cheminDe(id, ch)), PASSE), lire(id, ch))
    }
  }
  const enregistres = new Set(BOOKS.map(([, dir]) => dir.split('\\').join('/').replace(/\/$/, '')))
  for (const { dossier, fichiers } of dossiersDuCorpus((d) => !enregistres.has(d))) {
    for (const { fichier, texte } of fichiers) juger({ dossier, fichier }, texte, parseChapitre(texte))
  }
  exigerUnDomaine(juges, 'violationsDuCorpus', 'chapitre', 'livres extraits de books.json et dossiers FR hors registre')
  return violations
}

/**
 * Les violations de l'invariant `invariant` sur chaque DOSSIER FR du corpus (`dossiersDuCorpus`, registre et hors
 * registre) : il reçoit le chemin du dossier relatif au dépôt (`Source/...`) et les `{ fichier, texte }` de chacun de
 * ses `.md`, dans l'ordre du listage, et rend ses violations ; la porte attache le dossier à chacune, et lève sur un
 * domaine vide (`exigerUnDomaine`).
 * @template V
 * @param {(dossier: string, fichiers: { fichier: string, texte: string }[]) => Iterable<V>} invariant
 * @returns {{ dossier: string, violation: V }[]}
 */
export function violationsDesDossiers(invariant) {
  const violations = []
  let juges = 0
  for (const { dossier, fichiers } of dossiersDuCorpus(() => true)) {
    juges += 1
    for (const violation of invariant(dossier, fichiers)) violations.push({ dossier, violation })
  }
  exigerUnDomaine(juges, 'violationsDesDossiers', 'dossier', 'dossiers FR de `dossiersFR`')
  return violations
}

/**
 * Les violations de l'invariant `invariant` sur chaque LIVRE extrait de `books.json` : il reçoit les chapitres du livre,
 * dans l'ordre des chapitres, sans l'id du livre, et rend ses violations ; la porte attache le livre à chacune. Avec
 * `cites`, une donnée dont chaque élément cite un livre par `book`, le domaine est celui des livres cités, et
 * l'invariant reçoit aussi les éléments qui citent le sien ; un livre cité qui n'est pas extrait lève. Il reçoit enfin
 * le LECTEUR de ce livre (`lecteurDuLivre`), qu'il passe à un module de production qui lit le Source, borné à son
 * jugement (`jugerAuLecteur`).
 * @template V, D
 * @param {(chapitres: ChapitreDuLivre[], cites: D[], lecteur: import('./lieux.mjs').LecteurDesFolios) => Iterable<V>} invariant
 * @param {{ cites?: Iterable<D & { book: string }> }} [options]
 * @returns {{ livre: string, violation: V }[]}
 */
export function violationsDesLivres(invariant, { cites } = {}) {
  const violations = []
  for (const [livre, deLivre] of domaineDesCites('violationsDesLivres', cites)) {
    const { chapitres, textes } = documentsDuLivre(livre)
    const juges = jugerAuLecteur(lecteurDuLivre(livre, chapitres, textes), 'violationsDesLivres', (lecteur) => invariant(chapitres, deLivre, lecteur))
    for (const violation of juges) violations.push({ livre, violation })
  }
  return violations
}

/**
 * Les violations de l'invariant `invariant`, jugé UNE fois au lecteur de PLUSIEURS livres : chaque livre que cite
 * `cites`, une donnée dont chaque élément cite un livre par `book`, ou chaque livre extrait sans elle ; un livre cité
 * qui n'est pas extrait lève (`domaineDesCites`, comme `violationsDesLivres`). Chaque livre du domaine s'y lit comme
 * au lecteur d'un livre de `violationsDesLivres` (`lecteurDuLivre`), sous la passe à sa première lecture ; tout autre
 * livre est absent. L'invariant le passe à un module de production qui lit le Source sur
 * plusieurs livres à la fois ; aucun livre ne porte seul ses violations, que la porte rend telles quelles.
 * @template V
 * @param {(lecteur: import('./lieux.mjs').LecteurDesFolios) => Iterable<V>} invariant
 * @param {{ cites?: Iterable<{ book: string }> }} [options]
 * @returns {V[]}
 */
export function violationsDuLecteur(invariant, { cites } = {}) {
  const domaine = domaineDesCites('violationsDuLecteur', cites)
  /** @type {Map<string, import('./lieux.mjs').LecteurDesFolios>} */
  const lus = new Map()
  /** @param {string} livre */
  const de = (livre) => {
    if (!domaine.has(livre)) return null
    if (!lus.has(livre)) {
      const { chapitres, textes } = documentsDuLivre(livre)
      lus.set(livre, lecteurDuLivre(livre, chapitres, textes))
    }
    return /** @type {import('./lieux.mjs').LecteurDesFolios} */ (lus.get(livre))
  }
  return jugerAuLecteur(/** @type {import('./lieux.mjs').LecteurDesFolios} */ ({
    lire: (bookId, ch) => de(bookId)?.lire(bookId, ch) ?? null,
    chapitres: (bookId) => de(bookId)?.chapitres(bookId) ?? [],
    textes: (bookId) => de(bookId)?.textes(bookId) ?? [],
  }), 'violationsDuLecteur', invariant)
}

/**
 * Le lecteur EN MÉMOIRE du livre `livre`, bâti des documents que la porte a lus : un `ch` s'y résout au fichier comme
 * sur le disque (`fichierDuChapitre`), les chapitres s'y listent dans leur graphie de fichier (`prefixesDeChapitres`),
 * `textes` rend le texte de chaque `.md` du dossier du livre dans l'ordre du listage, sommaire `00 - Index.md` compris
 * (`LecteurDesFolios`, `lieux.mjs`), et tout autre livre est absent.
 * @param {string} livre @param {ChapitreDuLivre[]} chapitres @param {{ fichier: string, texte: string }[]} textes
 * @returns {import('./lieux.mjs').LecteurDesFolios}
 */
function lecteurDuLivre(livre, chapitres, textes) {
  const fichiers = chapitres.map((c) => c.fichier)
  return Object.freeze({
    lire: (bookId, ch) => {
      const fichier = bookId === livre ? fichierDuChapitre(fichiers, ch) : null
      return chapitres.find((c) => c.fichier === fichier)?.parse ?? null
    },
    chapitres: (bookId) => (bookId === livre ? prefixesDeChapitres(fichiers) : []),
    textes: (bookId) => (bookId === livre ? textes : []),
  })
}

/**
 * Les violations de l'invariant `invariant` sur chaque adresse de prose du dépôt (`adressesDuDepot`, racines par
 * défaut) : il reçoit l'adresse, sa prose résolue (`resoudreProse`) ou l'`erreur` de sa résolution, et `resolu` : la
 * graphie du `ch` de l'adresse et le nom de base du fichier de chapitre qu'elle résout (`null` s'il n'en résout aucun) ;
 * il rend ses violations, et la porte attache l'identité de l'adresse à chacune.
 * @template V
 * @param {(lue: { adresse: import('./adresses.mjs').Adresse, resolu: { ch: string, fichier: string | null }, prose?: ReturnType<typeof resoudreProse>, erreur?: string }) => Iterable<V>} invariant
 * @returns {{ fichier: string, chemin: string, id: string, violation: V }[]}
 */
export function violationsDesAdresses(invariant) {
  const violations = []
  const adresses = adressesDuDepot()
  exigerUnDomaine(adresses.length, 'violationsDesAdresses', 'adresse', '`adressesDuDepot`, racines par défaut')
  for (const adresse of adresses) {
    const { book, ch } = /** @type {{ book?: unknown, ch?: unknown }} */ (Object(adresse.ref))
    const resolu = { ch: String(ch), fichier: typeof book === 'string' ? fichierChapitre(book, String(ch), PASSE) : null }
    let lue
    try {
      lue = { adresse, resolu, prose: resoudreProse(adresse.noeud, lire, `${adresse.fichier} ${adresse.chemin}`) }
    } catch (e) {
      lue = { adresse, resolu, erreur: e instanceof Error ? e.message : String(e) }
    }
    for (const violation of invariant(lue)) violations.push({ fichier: adresse.fichier, chemin: adresse.chemin, id: adresse.id, violation })
  }
  return violations
}

/** Le document `abs` (absolu, résolu) est-il LIVRÉ par ce dépôt : un document d'une des `RACINES_PROSE` ancrée à la
 *  racine du dépôt (`RACINE_DEPOT`), jamais un homonyme sous une autre racine ? @param {string} abs @returns {boolean} */
function estDocumentLivre(abs) {
  const rel = relative(RACINE_DEPOT, abs)
  if (rel.startsWith('..') || isAbsolute(rel)) return false
  const posix = rel.split(sep).join('/')
  return RACINES_PROSE.some(({ dossier, suffixe, recursif }) => {
    if (!posix.startsWith(`${dossier}/`)) return false
    const reste = posix.slice(dossier.length + 1)
    return reste.endsWith(suffixe) && (recursif || !reste.includes('/'))
  })
}

/**
 * Le lecteur du Source du document `chemin` (`materialiser`) : sous la passe s'il est LIVRÉ (`estDocumentLivre`), et un
 * `corpus` reçu pour lui lève ; sinon le `corpus` s'il est fourni, ou le lecteur par défaut, sans passe.
 * @param {string} chemin @param {CorpusForge | undefined} corpus @param {string} appelant
 * @returns {{ lecteur?: CorpusForge['lire'], chemin?: CorpusForge['chemin'] }}
 */
function lecteurDu(chemin, corpus, appelant) {
  const livre = estDocumentLivre(resolve(chemin))
  if (livre && corpus) throw new Error(`${appelant} : ${chemin} — un document livré ne se lit que par la passe, jamais par un corpus forgé`)
  if (livre) return { lecteur: lire, chemin: cheminDe }
  return corpus ? { lecteur: corpus.lire, chemin: corpus.chemin } : {}
}

/**
 * MATÉRIALISE le document JSON `chemin` (`materialiser`), lu par la porte elle-même, au lecteur de `lecteurDu` : sous la
 * passe s'il est LIVRÉ ; tout autre (fixture, export d'éditeur) au `corpus` forgé s'il est fourni, sinon au lecteur par
 * défaut, sans passe : hors armement rien ne change, sous armement il est refusé dès qu'il lit le Source. `attendu`, le
 * texte que l'appelant tient pour celui du document (le `code` du greffon Vite), doit être celui du disque : un écart
 * lève. `surDependance` reçoit le chemin et l'adresse de chaque chapitre lu.
 * @param {string} chemin
 * @param {{ attendu?: string, surDependance?: (cheminChapitre: string, book: string, ch: string) => void, corpus?: CorpusForge }} [options]
 * @returns {{ racine: unknown, materialises: number }}
 */
export function materialiserLeDocument(chemin, { attendu, surDependance, corpus } = {}) {
  const abs = resolve(chemin)
  exigerLaPorte(abs, porteDeTousLesProjets, 'materialiserLeDocument')
  const lecteur = lecteurDu(chemin, corpus, 'materialiserLeDocument')
  const texte = readFileSync(abs, 'utf8')
  if (attendu !== undefined && attendu !== texte) throw new Error(`materialiserLeDocument : ${chemin} — le texte reçu n'est pas celui du disque`)
  return materialiser(JSON.parse(texte), { ...lecteur, surDependance })
}

/**
 * La violation de résolution du document candidat `doc` (un JSON reçu, avant son écriture à `cible`) : le code de la
 * première adresse de prose qui ne se résout pas (`ErreurDeResolution`) et le chemin de son nœud dans `doc`, ou `null`
 * s'il se matérialise. Le Source se lit comme pour `materialiserLeDocument` du même chemin (`lecteurDu`) : sous la passe
 * si `cible` est livrée, et un `corpus` reçu pour elle lève ; sinon au `corpus` forgé, ou au lecteur par défaut. Jamais
 * le texte matérialisé, ni le détail de la levée, qui peut citer le chapitre.
 * @param {unknown} doc
 * @param {string} cible
 * @param {{ corpus?: CorpusForge }} [options]
 * @returns {string | null}
 */
export function violationDuDocument(doc, cible, { corpus } = {}) {
  const lecteur = lecteurDu(cible, corpus, 'violationDuDocument')
  try {
    materialiser(doc, lecteur)
  } catch (e) {
    if (!(e instanceof ErreurDeResolution)) throw e
    return `${e.code} : ${e.ou}`
  }
  return null
}
