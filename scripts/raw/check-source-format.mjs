// Garde du FORMAT CANONIQUE des extractions de `Source/` (#1739, épique #1388). Toutes les
// extractions n'ont pas la même FORME : six livres portent un en-tête `*Folio N+*` et des ancres
// seules sur leur ligne (chaîne de 2026-07-07), un livre n'a aucun folio, quatre dossiers sont
// antérieurs au pipeline. Le format canonique — celui que `docs/ajouter-un-livre-source.md` décrit,
// que le découpeur produit — est UN, et cette garde MESURE l'écart de chaque dossier à ce format.
//
// QUI POSSÈDE QUOI : `docs/ajouter-un-livre-source.md` § « Format canonique » DÉFINIT la forme ;
// ce script la MESURE et NOMME les dossiers hors format ; `src/data/books.json` reste la source
// unique des livres à `dir`. Les dossiers FR encore hors registre sont
// atteints par BALAYAGE de `Source/` sur les préfixes de `PREFIXES_FR` — sans quoi un dossier
// suivi mais non enregistré échapperait à toute garde.
//
// LE GESTE, UN SEUL : REJOUER la chaîne canonique sur le livre — re-découpe depuis la sortie
// Marker conservée sous `Source/_marker/`, ou ré-extraction quand cette sortie manque. Jamais un
// remède local de chapitre — fiche `.claude/memory/user-doctrine-format-unifie-reextraction-permise.md`.
//
// DEUX RÉGIMES, UNE DONNÉE. Le GRAIN d'un livre est sa LISTE DE DÉCOUPE
// (`scripts/raw/decoupes/<id>.json`), et elle s'applique par DEUX voies : le découpeur, quand le
// livre est (ré-)extrait ; `scripts/raw/recouper-source.mjs`, quand le `.md` en service porte des
// réparations de contenu qu'un rejeu de la sortie Marker écraserait (§ 7 de
// `docs/ajouter-un-livre-source.md`). D'où :
//  — livre AVEC liste : le dossier se CONFRONTE à la liste (`ecartsAuGrain`) — noms, ligne 1,
//    ouverture, index. Tout écart est un ROUGE NOMMÉ, sans stock : le geste tient en une commande.
//  — livre SANS liste : son grain n'est déclaré nulle part. Une entrée de stock par chapitre
//    (famille `sans-decoupe`), qui sort quand le livre est mis au grain.
//
// LIVRE SANS FOLIO IMPRIMÉ (#3884) : la liste de découpe d'un document qui n'imprime AUCUN folio le
// DÉCLARE (`sansFolio`, lu par `_lib.mjs#sansFolioDe`) ; la famille `sans-folio` ne juge alors aucun de
// ses chapitres. Un livre sans cette déclaration est jugé chapitre par chapitre, sauf un chapitre SANS
// ligne de contenu (`_lib.mjs#premiereLigneDeContenu`, #5224) : rien à y adresser, il n'est pas jugé.
//
// STOCK NOMINATIF (`scripts/raw/source-format-stock.json`, régime #1711) : une ENTRÉE par
// (famille, FICHIER, détail), clé `famille :: fichier :: ref :: occurrence`
// (`guards/lib/stock.mjs`, `cleDeSite` — seule définition, #1727). Le `fichier` est le chapitre
// fautif lui-même, la `ref` son détail : aucune clé ne porte le compte d'un DOSSIER, qu'un livre
// qui entre ou sort de la chaîne déplacerait tout entier (#1739, pose des folios du CRB). Un
// chemin de DOSSIER nu ne tombe sous aucun motif de `scripts/guards/lib/stocksNominatifs.mjs`
// (`CHEMIN_SOURCE` exige `.md`). Les deux sens sont rouges : un écart MESURÉ hors du stock
// (ré-extraire le livre ; stock sous la porte des comptes), une entrée SANS écart mesuré (la retirer).
//
// MOBILIER DE PAGE (famille `mobilier`, #1739) : pour tout livre dont la liste de découpe porte des
// `onglets`, un chiffre d'onglet ou un folio mêlé au flux est un ROUGE NOMMÉ, sans stock — le geste
// est `node scripts/raw/reparer-mobilier.mjs <id>`. Le prédicat est celui de la sonde
// (`lib/mobilier.mjs`), importé, jamais redit ; un mot du livre qui y tombe s'exempte AU SITE
// (`scripts/guards/lib/mobilierExemptions.mjs`) pour ses `jetons` sites exactement : au-delà, le site
// est rouge ; en deçà, l'exemption l'est.
//
// TITRES SOUDÉS (famille `titre-soude`, #1739) : pour tout livre dont la liste de découpe porte un
// `gabaritTitre`, une ligne ouverte par un gras que suit autre chose que sa prose ou une ligne de
// titre à deux groupes gras est un ROUGE NOMMÉ, sans stock — le geste est
// `node scripts/raw/reparer-titres.mjs <id>`. Le prédicat est celui de la réparation
// (`lib/titres-soudes.mjs`), importé, jamais redit.
//
// TITRE DE NIVEAU DE CARRIÈRE (famille `titre-de-niveau`, #5341) : sur tous les `.md` de tout dossier
// suivi, un titre de niveau de carrière hors de sa forme canonique (`#### **<Nom> – <Métal> <N>**`, ou
// `#### h **…**`) est un ROUGE NOMMÉ, sans stock — le geste est
// `node scripts/raw/reparer-titres-de-niveau.mjs <id>`. Le prédicat est celui de la réparation
// (`lib/titres-de-niveau.mjs`), importé, jamais redit. Un livre qui porte des titres de niveau et dont le
// `niveauDeSection` (`_lib.mjs#niveauDeSectionDe`) est 4 ou plus rougit aussi : un titre de niveau
// n'ouvre jamais une section. Chaque titre porte le glyphe de son niveau (`h`/`H`, `②` à `⑤`) et
// les niveaux d'un fichier suivent leur cycle (#5362, `rupturesDeCycle`) : une table de schéma de
// progression ramène l'attendu à son premier niveau, sinon l'attendu est le successeur — le geste est
// `node scripts/raw/reparer-schemas-de-progression.mjs <id>`. Un cycle TRONQUÉ en fin de carrière (titre
// perdu ou illisible avant le schéma suivant) échappe à cette garde : seul le témoin PDF le voit,
// `node scripts/raw/reparer-schemas-de-progression.mjs <id> --check`, local (aucun PDF suivi, aucune gate).
//
// LIGNE DE CORPS PRISE POUR UN TITRE (famille `corps-en-titre`, #5382) : sur tous les `.md` de tout dossier suivi, une
// marque de titre sur l'étiquette d'un champ de carrière (`**Possessions :**`), et hors VO sur une ligne ouverte en
// minuscule, est un ROUGE NOMMÉ, sans stock. Prédicat : `lib/corps-en-titre.mjs`.
//
// PARAGRAPHE COUPÉ (famille `paragraphe-coupe`, #5395) : sur tous les `.md` de tout dossier suivi, une phrase laissée en
// deux paragraphes est un ROUGE NOMMÉ, sans stock — le geste est `node scripts/raw/reparer-paragraphes.mjs <id>`. Prédicat :
// `lib/paragraphes.mjs`. Une ligne que le livre imprime ainsi (courrier déchiré, encart qui reprend au milieu d'une phrase)
// est exemptée AU SITE (`scripts/guards/lib/paragraphesExemptions.mjs`).
//
// TRAIT D'UNION VERBE-PRONOM (famille `imperatif-soude`, #1595) : sur tous les `.md` de tout dossier FR,
// un pronom soudé à son verbe ou détaché d'une espace est un ROUGE NOMMÉ, sans stock — le geste est
// de rendre le trait d'union au `.md`, puis `npm run raw:reanchor`. Le prédicat est dans
// `scripts/guards/lib/imperatifSoude.mjs`.
//
// MOT COMPOSÉ (famille `compose-soude`, #5526) : sur tous les `.md` de tout dossier dont le livre est au
// registre, hors VO, avec un `pdf`, une graphie d'un mot composé qui n'est pas la majoritaire UNIQUE de
// son DOSSIER (`luimême` contre `lui-même`), ou du CORPUS quand son dossier ne l'écrit que soudée
// (`passetemps`, #5560), est un ROUGE NOMMÉ, sans stock — le geste est
// `node scripts/raw/reparer-typographie.mjs <id> --apply`, puis `npm run raw:reanchor -- --apply`. Le
// prédicat est dans `scripts/guards/lib/typographie.mjs` ; une forme que le PDF imprime s'exempte AU SITE
// (`EXEMPTIONS_COMPOSE`, `scripts/guards/lib/typographieExemptions.mjs`) pour ses `jetons` sites
// exactement : au-delà, le site est rouge ; en deçà, l'exemption l'est.
//
// ESPACE DE PONCTUATION (famille `espace-ponctuation`, #5536) : sur les mêmes dossiers, une espace
// perdue avant `? ! ; : »`, après `«`, ou après `:` et `;` est un ROUGE NOMMÉ, sans stock — même
// geste. Le prédicat est dans `scripts/guards/lib/typographie.mjs` ; une forme que le PDF imprime collée
// s'exempte AU SITE (`EXEMPTIONS_ESPACE`, même fichier, même régime).
//
// ESPACE DE TROP (famille `espace-de-trop`, #5557) : sur les mêmes dossiers, une espace devant `,` `.` ou
// `)`, après une apostrophe d'élision ou `(`, ou d'un seul côté d'un trait d'union entre deux mots est un
// ROUGE NOMMÉ, sans stock — le geste est de l'ôter au `.md`, puis `npm run raw:reanchor -- --apply`. Même
// module de prédicat ; une espace que le PDF imprime s'exempte AU SITE (`EXEMPTIONS_DE_TROP`).
//
// Re-run    : node scripts/raw/check-source-format.mjs
// Régénérer : npx tsx scripts/guards/lib/regenStock.mts scripts/raw/check-source-format.mjs [--lot <#N …>] — le
// lot est REQUIS dès qu'une entrée NEUVE naît (politique `SOUS_LOT`, scripts/guards/lib/stockDeSites.mjs)
import { existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listerDossier, parUnitesDeCode } from '../guards/lib/lister.mjs'
import { BOOKS, readText } from './_lib.mjs'
import { cleDeSite, ecartDuVolet, phraseDeNaissance, remedeDeNaissance } from '../guards/lib/stock.mjs'
import { SOUS_LOT, comptesParFamille, lireEntreesDeSite, naissanceEnPlace } from '../guards/lib/stockDeSites.mjs'
import { estLigneDeTable } from '../../src/data/schemas/source/decoupe/bloc.ts'
import { estSeparateur } from '../../src/data/schemas/source/decoupe/table.ts'
import {
  graphieDeChapitre,
  graphieDuFichier,
  largeurDeChapitre,
  ligne1DePlage,
  numeroDuFichier,
  plageDeLigne1,
  titreDuFichier,
} from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { estLigneDeTitre, ouvreSur } from './lib/titres.mjs'
import {
  decoupeDe,
  livreDuDossier,
  livresATitres,
  livresDecoupes,
  niveauDeSectionDe,
  nomsDeLaListe,
  ongletsDe,
  REGISTRE_LIVRES,
  sansFolioDe,
  premiereLigneDeContenu,
} from './_lib.mjs'
import { mobilierDuDossier } from './lib/mobilier.mjs'
import { exempter, exemptionsFausses } from '../guards/lib/exemptionsAuSite.mjs'
import { sitesDeTitresSoudes } from './lib/titres-soudes.mjs'
import { corpsEnTitre } from './lib/corps-en-titre.mjs'
import { coupuresDeParagraphe } from './lib/paragraphes.mjs'
import { MARQUE, rupturesDeCycle, titresDeNiveau } from './lib/titres-de-niveau.mjs'
import { EXEMPTIONS_PARAGRAPHE } from '../guards/lib/paragraphesExemptions.mjs'
import { EXEMPTIONS_MOBILIER } from '../guards/lib/mobilierExemptions.mjs'
import { sitesImperatifSoude } from '../guards/lib/imperatifSoude.mjs'
import { sitesComposeSoude, sitesEspaceDeTrop, sitesEspacePonctuation, variantesDe } from '../guards/lib/typographie.mjs'
import { EXEMPTIONS_COMPOSE, EXEMPTIONS_DE_TROP, EXEMPTIONS_ESPACE } from '../guards/lib/typographieExemptions.mjs'
import { PORTEURS } from '../guards/lib/porteursDesComptes.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

export const STOCK_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '..', PORTEURS.SOURCE_FORMAT)

/** Le volet SOUS LA PORTE des comptes (`SOUS_LA_PORTE`, `scripts/guards/lib/occurrencesStock.mjs`), mesuré par
 *  ses sites (`scanAll`) : son porteur, une entrée de stock de sites, sa clé `cleDeSite`, son compte `nombre`. */
export const SOURCE_FORMAT = {
  porteur: PORTEURS.SOURCE_FORMAT,
  nom: PORTEURS.SOURCE_FORMAT,
  site: cleDeSite,
  cible: () => 'Corriger le site : la mise en forme du chapitre (scripts/raw/check-source-format.mjs).',
  nombre: (e) => Number(e.nombre),
}

/** Racine des extractions. */
export const RACINE_SOURCE = 'Source'

/** Préfixes des dossiers FRANÇAIS suivis de `Source/`. La garde couvre en plus tout livre à `dir`
 *  de `books.json`, quel que soit son préfixe (`dossiersFR`). Le reste de `Source/` est la VO du
 *  dépôt parent MJ, hors de cette garde ; son unique livre citable est nommé au AGENTS.md
 *  § Sources VF. */
export const PREFIXES_FR = [
  'Warhammer v4 - ',
  'WH - V4 - ',
]

/** Les familles d'écart, dans l'ordre du rapport. Chacune est un défaut de FORME distinct. */
export const FAMILLES = [
  'ligne1-hors-format',
  'sans-folio',
  'ancre-seule',
  'nom-de-signet',
  'html-residuel',
  'index-mort',
  'table-sans-separateur',
  'largeur-de-numero',
  'sans-decoupe',
]

export const INDEX = '00 - Index.md'

/** Ancre de page telle que la chaîne canonique la pose (INLINE, préfixe du texte de sa ligne). */
const ANCRE_PAGE = /<span [^>]*id="page-[^"]*"[^>]*>\s*<\/span>/g
const ANCRE_SEULE = /^<span [^>]*id="page-[^"]*"[^>]*>\s*<\/span>$/

/**
 * FORME de la ligne 1 d'un chapitre, ou `null` si elle est canonique. La forme est ce que le stock
 * NOMME : c'est elle qui dit de quelle chaîne d'extraction le livre est sorti.
 * @param {string} ligne @returns {string | null}
 */
export function formeDeLigne1(ligne) {
  const t = ligne.trim()
  if (plageDeLigne1(t) != null) return null
  if (/^\*Folio -?\d+\+?\*$/.test(t)) return '*Folio N+*'
  if (t.startsWith('#')) return '# Titre'
  if (t === '') return '(ligne vide)'
  return 'autre'
}

/** Le titre d'un chapitre est-il un SIGNET Word (`_GoBack`, `_gjdgxs`, `Sans titre`) plutôt que le
 *  titre imprimé ? Ces noms polluent l'index et rendent la réf de chapitre illisible. */
export const estNomDeSignet = (titre) => titre.startsWith('_') || /^sans titre$/i.test(titre.trim())

/** La ligne DÉBARRASSÉE de ses ancres de page. */
const sansAncres = (ligne) => ligne.replace(ANCRE_PAGE, '')

/**
 * Blocs de TABLE d'un texte : suites maximales de lignes ouvrant par `|`.
 * @returns {{ total: number, sansSeparateur: number }}
 */
export function comptesDeTables(texte) {
  const lignes = texte.split('\n')
  let total = 0
  let sansSeparateur = 0
  let bloc = []
  const clore = () => {
    if (!bloc.length) return
    total += 1
    if (bloc.length < 2 || !estSeparateur(bloc[1])) sansSeparateur += 1
    bloc = []
  }
  for (const l of lignes) {
    if (estLigneDeTable(l)) bloc.push(sansAncres(l))
    else clore()
  }
  clore()
  return { total, sansSeparateur }
}

/**
 * Balises HTML RÉSIDUELLES d'un texte, par nom de balise. Hors périmètre : `<br>` (le RAW imprimé
 * porte de vraies césures) et les ancres de page, qui SONT le format canonique. Une ancre sans
 * `data-folio` n'est donc pas comptée ici : la famille `sans-folio` la nomme déjà, au grain du
 * chapitre — la compter deux fois dirait deux réparations là où il n'y en a qu'une.
 * @returns {Map<string, number>}
 */
export function balisesResiduelles(texte) {
  const out = new Map()
  // Balise OUVRANTE seule : compter aussi `</sup>` doublerait chaque ÉLÉMENT (mesuré le
  // 2026-09-14 : 392 balises pour 196 `<sup>` imprimés).
  for (const m of texte.replace(ANCRE_PAGE, '').matchAll(/<([a-zA-Z][\w-]*)\b[^>]*>/g)) {
    const tag = m[1].toLowerCase()
    if (tag === 'br') continue
    out.set(tag, (out.get(tag) ?? 0) + 1)
  }
  return out
}

/**
 * PREMIÈRE ligne de TITRE d'un chapitre, ou `null` s'il n'en porte aucune — un fichier sans titre
 * (couverture, planche) n'a pas d'ouverture à juger. La ligne est rendue TELLE QUELLE : c'est le
 * prédicat d'ouverture (`lib/titres.mjs`) qui la lit, et lui seul.
 * @param {string} texte @returns {string | null}
 */
export function ligneDOuverture(texte) {
  return texte.split('\n').find((l) => estLigneDeTitre(l)) ?? null
}

/** Cibles des liens RELATIFS d'un index (`[x](<01 - Y.md>)` ou `[x](01%20-%20Y.md)`). */
export function liensDIndex(texte) {
  const out = []
  for (const m of texte.matchAll(/\]\((?:<([^>]+)>|([^)\s]+))\)/g)) {
    const cible = m[1] ?? m[2]
    if (/^(?:https?:|mailto:|#)/.test(cible)) continue
    let decode = cible
    try { decode = decodeURIComponent(cible) } catch { /* cible non décodable : jugée telle quelle */ }
    out.push(decode)
  }
  return out
}

/**
 * Sites d'écart d'UN dossier (PUR : aucun accès disque). `dir` est le chemin POSIX du dossier ;
 * `fichiers` la liste `{ nom, texte }` de ses `.md`. UN SITE PAR FICHIER fautif et par famille (et
 * par balise pour `html-residuel`) : le `fichier` du stock est CE fichier, la `ref` porte son détail
 * SANS cardinal ; le compte d'occurrences du défaut dans CE fichier est le `nombre`, hors clé — une
 * réparation partielle ne change pas l'identité du site.
 *
 * COUVERTURE DITE : les familles (1) à (4), (8) et (9) ne jugent que les fichiers au motif
 * `NN - X.md` (`CHAPITRE_RE`), `00 - Index.md` exclu — un `.md` hors motif leur est INVISIBLE
 * (mesuré le 2026-09-14 : 0 fichier hors motif sur les 20 dossiers FR). Les familles (5)
 * `html-residuel` et (7) `table-sans-separateur` balaient TOUS les `.md` du dossier, index compris ;
 * (6) `index-mort` ne lit que `00 - Index.md`.
 * `sansFolio` : le livre déclare n'imprimer aucun folio (`_lib.mjs#sansFolioDe`) — (2) se tait.
 * @param {string} dir @param {{ nom: string, texte: string }[]} fichiers
 * @param {object[] | null} [liste] @param {boolean} [sansFolio]
 * @returns {(import('../guards/lib/stock.mjs').Site & { famille: string, nombre?: number })[]}
 */
export function sitesDuDossier(dir, fichiers, liste = null, sansFolio = false) {
  const out = []
  const noms = new Set(fichiers.map((f) => f.nom))
  const chapitres = fichiers.filter((f) => numeroDuFichier(f.nom) != null)
  const chemin = (nom) => `${dir}/${nom}`
  const site = (famille, nom, ref, nombre = null) => out.push({ famille, fichier: chemin(nom), ref, ...(nombre == null ? {} : { nombre }) })

  // (1) ligne 1 hors format — sa FORME.
  for (const { nom, texte } of chapitres) {
    const forme = formeDeLigne1(texte.split('\n')[0] ?? '')
    if (forme) site('ligne1-hors-format', nom, forme)
  }

  // (2) chapitre à contenu SANS aucune ancre `data-folio` : rien n'y est adressable au folio imprimé.
  // Un chapitre sans ligne de contenu n'a rien à adresser (#5224).
  if (!sansFolio) {
    for (const { nom, texte } of chapitres) {
      if (!/data-folio/.test(texte) && premiereLigneDeContenu(texte.split('\n')) >= 0) site('sans-folio', nom, 'aucune ancre data-folio')
    }
  }

  // (3) ancres SEULES sur leur ligne : la forme « scan/folio », qui casse l'adressage au texte
  // (l'ancre ne préfixe plus le paragraphe qu'elle ouvre), `data-folio` posé ou non.
  for (const { nom, texte } of chapitres) {
    const seules = texte.split('\n').filter((l) => ANCRE_SEULE.test(l.trim())).length
    if (seules) site('ancre-seule', nom, 'ancre(s) seule(s)', seules)
  }

  // (4) nom de SIGNET Word à la place du titre imprimé.
  for (const { nom } of chapitres) if (estNomDeSignet(titreDuFichier(nom))) site('nom-de-signet', nom, titreDuFichier(nom))

  // (5) HTML résiduel — par BALISE (chacune se retire d'un geste distinct).
  for (const { nom, texte } of fichiers) {
    const balises = balisesResiduelles(texte)
    for (const tag of [...balises.keys()].sort(parUnitesDeCode)) site('html-residuel', nom, `<${tag}>`, balises.get(tag))
  }

  // (6) index MORT : un lien relatif vers un fichier absent du dossier.
  const index = fichiers.find((f) => f.nom === INDEX)
  if (index) {
    const morts = liensDIndex(index.texte).filter((c) => !noms.has(c))
    if (morts.length) site('index-mort', INDEX, 'lien(s) mort(s)', morts.length)
  }

  // (7) tables sans ligne de SÉPARATEUR : le bloc n'est pas une table pour un parseur Markdown.
  for (const { nom, texte } of fichiers) {
    const { sansSeparateur } = comptesDeTables(texte)
    if (sansSeparateur) site('table-sans-separateur', nom, 'table(s) sans séparateur', sansSeparateur)
  }

  // (8) LARGEUR de numéro hétérogène : dans un dossier, TOUT préfixe a la largeur du plus grand
  // numéro du dossier (`largeurDeChapitre`, `src/data/schemas/source/decoupe/chapitre.ts`). Mêlées (`07` et `100`
  // côte à côte), le tri lexicographique de n'importe quel listeur ment sur l'ordre des chapitres.
  const numeros = chapitres.map((f) => numeroDuFichier(f.nom))
  if (numeros.length) {
    const largeur = largeurDeChapitre(Math.max(...numeros))
    for (const f of chapitres) {
      if (graphieDuFichier(f.nom) !== graphieDeChapitre(numeroDuFichier(f.nom), largeur)) site('largeur-de-numero', f.nom, `hors largeur ${largeur}`)
    }
  }

  // (9) SANS DÉCOUPE : aucune LISTE DE DÉCOUPE (`scripts/raw/decoupes/<id>.json`) pour ce livre, donc
  // le GRAIN de ses chapitres n'est déclaré nulle part et rien ne peut le confronter.
  if (liste == null) for (const { nom } of chapitres) site('sans-decoupe', nom, 'grain non déclaré')

  return out
}

/**
 * ÉCART AU GRAIN d'un livre QUI A UNE LISTE : ce que la liste déclare, confronté à ce que le dossier
 * porte — les NOMS, la LIGNE 1, le titre d'OUVERTURE et l'INDEX. La liste est la DÉCLARATION, le
 * dossier est le FAIT : tout écart est un ROUGE NOMMÉ, jamais une entrée de stock. Un stock dirait
 * « toléré » là où le geste tient en une commande (`node scripts/raw/recouper-source.mjs <id>`).
 * PUR : la liste est DONNÉE.
 * @param {string} dir @param {{ nom: string, texte: string }[]} fichiers
 * @param {{ titre: string, ouverture?: string, page: number, pageFin: number }[]} liste
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export function ecartsAuGrain(dir, fichiers, liste) {
  const out = []
  const chemin = (nom) => `${dir}/${nom}`
  const parNom = new Map(fichiers.map((f) => [f.nom, f.texte]))
  const attendus = nomsDeLaListe(liste)

  const servis = fichiers.filter((f) => numeroDuFichier(f.nom) != null).map((f) => f.nom)
  const enTrop = servis.filter((n) => !attendus.includes(n))
  const manquants = attendus.filter((n) => !parNom.has(n))
  for (const n of manquants) out.push({ fichier: chemin(n), ref: 'déclaré par la liste de découpe, ABSENT du dossier' })
  for (const n of enTrop) out.push({ fichier: chemin(n), ref: 'servi, ABSENT de la liste de découpe' })

  liste.forEach((e, i) => {
    const nom = attendus[i]
    const texte = parNom.get(nom)
    if (texte == null) return
    const attendue = ligne1DePlage(e.page, e.pageFin)
    const l1 = (texte.split('\n')[0] ?? '').trim()
    if (l1 !== attendue) out.push({ fichier: chemin(nom), ref: `ligne 1 « ${l1.slice(0, 40)} » pour ${attendue}` })
    if (e.ouverture == null) return
    const ligne = ligneDOuverture(texte)
    if (ligne == null || !ouvreSur(ligne, e.ouverture)) {
      const vue = ligne == null ? null : ligne.replace(/<\/?span[^>]*>/g, '').trim()
      out.push({ fichier: chemin(nom), ref: `n'ouvre pas sur « ${e.ouverture} » (${vue == null ? 'aucune ligne de titre' : `l.1 de titre « ${vue.slice(0, 48)} »`})` })
    }
  })

  const index = parNom.get(INDEX)
  if (index == null) out.push({ fichier: chemin(INDEX), ref: 'index ABSENT d’un livre à liste de découpe' })
  else {
    const cibles = liensDIndex(index).filter((c) => c.endsWith('.md'))
    if (cibles.join('\u0000') !== attendus.join('\u0000')) {
      out.push({ fichier: chemin(INDEX), ref: `${cibles.length} lien(s) pour ${attendus.length} fichier(s) déclaré(s), ou hors ordre` })
    }
  }
  return out
}

/** Chemin POSIX d'un dossier depuis la racine du dépôt. */
export const cheminDe = (dir) => String(dir).split('\\').join('/').replace(/\/$/, '')

/** Les `.md` du dossier d'un livre, lus (CRLF normalisé par `readText`). LÈVE si le dossier manque ou n'en porte aucun :
 *  un livre non découpé rendrait « 0 site ». */
export function lireDossier(dir) {
  const noms = listerDossier(dir, { absent: 'vide' }).filter((n) => n.endsWith('.md'))
  if (!noms.length) throw new Error(`livre non découpé : aucun fichier .md dans ${dir} (scripts/raw/split-livre.mjs)`)
  return noms.map((nom) => ({ nom, texte: readText(join(dir, nom)) }))
}

/**
 * LISTE DE DÉCOUPE du livre servi par ce dossier, ou `null` s'il n'en a pas — la résolution passe
 * par le registre (`src/data/books.json` → `id`), jamais par le nom du dossier : aucun livre n'est
 * nommé dans ce code.
 * @param {string} dir @returns {object[] | null}
 */
export function listeDuDossier(dir, registre = REGISTRE_LIVRES, avecListe = livresDecoupes()) {
  const livre = livreDuDossier(dir, registre)
  return livre && avecListe.includes(livre.id) ? decoupeDe(livre.id) : null
}

/** Le livre servi par ce dossier DÉCLARE-t-il n'imprimer aucun folio ? Faux pour un livre sans liste. */
export function sansFolioDuDossier(dir, registre = REGISTRE_LIVRES, avecListe = livresDecoupes()) {
  const livre = livreDuDossier(dir, registre)
  return livre != null && avecListe.includes(livre.id) && sansFolioDe(livre.id)
}

/** Le geste des familles typographiques (`compose-soude`, `espace-ponctuation`). */
const GESTE_TYPOGRAPHIE = 'node scripts/raw/reparer-typographie.mjs <id> --apply, puis npm run raw:reanchor -- --apply'

/** Les familles ROUGES, nommées sans stock, dans l'ordre du rapport : l'en-tête de leur section, geste compris. */
export const ROUGES = [
  { famille: 'grain', entete: (n) => `GRAIN — ${n} écart(s) à la liste de découpe (geste : node scripts/raw/recouper-source.mjs <id>) :` },
  { famille: 'mobilier', entete: (n) => `MOBILIER — ${n} site(s) de mobilier de page (geste : node scripts/raw/reparer-mobilier.mjs <id>) :` },
  { famille: 'titre-soude', entete: (n) => `TITRES SOUDÉS — ${n} ligne(s) (geste : node scripts/raw/reparer-titres.mjs <id>) :` },
  {
    famille: 'titre-de-niveau',
    entete: (n) => `TITRES DE NIVEAU DE CARRIÈRE — ${n} site(s) (geste : node scripts/raw/reparer-titres-de-niveau.mjs <id> pour la forme, node scripts/raw/reparer-schemas-de-progression.mjs <id> pour le glyphe) :`,
  },
  { famille: 'corps-en-titre', entete: (n) => `CORPS EN TITRE — ${n} ligne(s) (geste : ôter la marque ou rendre la ligne à sa phrase par node scripts/raw/corriger-livre.mjs <id>, puis npm run raw:reanchor) :` },
  { famille: 'paragraphe-coupe', entete: (n) => `PARAGRAPHE COUPÉ — ${n} coupure(s) (geste : node scripts/raw/reparer-paragraphes.mjs <id> --apply, puis npm run raw:reanchor -- --apply) :` },
  { famille: 'imperatif-soude', entete: (n) => `TRAIT D'UNION VERBE-PRONOM — ${n} site(s) (geste : rendre le trait d'union au .md, puis npm run raw:reanchor) :` },
  { famille: 'compose-soude', entete: (n) => `MOT COMPOSÉ — ${n} graphie(s) hors majoritaire (geste : ${GESTE_TYPOGRAPHIE}) :` },
  { famille: 'espace-ponctuation', entete: (n) => `ESPACE DE PONCTUATION — ${n} espace(s) perdue(s) (geste : ${GESTE_TYPOGRAPHIE}) :` },
  { famille: 'espace-de-trop', entete: (n) => `ESPACE DE TROP — ${n} espace(s) (geste : node scripts/raw/reparer-typographie.mjs <id>, puis npm run raw:reanchor -- --apply) :` },
]

/** Les exemptions AU SITE (`exemptionsAuSite.mjs`) de chaque famille rouge qui en porte, par famille. */
export const EXEMPTIONS = { mobilier: EXEMPTIONS_MOBILIER, 'compose-soude': EXEMPTIONS_COMPOSE, 'espace-ponctuation': EXEMPTIONS_ESPACE, 'espace-de-trop': EXEMPTIONS_DE_TROP, 'paragraphe-coupe': EXEMPTIONS_PARAGRAPHE }

/** Le livre servi est-il jugé par les familles typographiques ? Au registre, hors VO, à `pdf` : la preuve d'une
 *  exemption se lit au PDF. PUR. */
export const estTypographique = (livre) => livre != null && livre.langue !== 'VO' && Boolean(livre.pdf)

/** Les sites MOT COMPOSÉ d'un dossier, `exempter` posé : la majorité se lit au DOSSIER, et au `corpus` (`variantesDe` des livres
 *  typographiques) pour une soudure que son dossier n'écrit jamais à trait d'union. Sites fichier par fichier. PUR. */
const composesSoudesDuDossier = (dir, fichiers, exemptions, corpus) => {
  const locales = variantesDe(fichiers.map((f) => f.texte))
  const ailleurs = new Map([...corpus].filter(([cle]) => !locales.has(cle)))
  return fichiers.flatMap(({ nom, texte }) => {
    const fichier = `${dir}/${nom}`
    const seules = sitesComposeSoude(texte, ailleurs).filter((s) => s.majoritaire && !s.jeton.includes('-'))
    const ici = [...sitesComposeSoude(texte, locales), ...seules].map((s) => ({ ...s, fichier, classe: s.majoritaire ? `pour « ${s.majoritaire} »` : 'sans majoritaire' }))
    return exempter(ici, fichier, texte, exemptions)
  })
}

/** Les sites d'ESPACE d'un dossier que rend `sitesDe` (`sitesEspacePonctuation`, `sitesEspaceDeTrop`), `exempter` posé. PUR. */
const espacesDuDossier = (sitesDe, dir, fichiers, exemptions) =>
  fichiers.flatMap(({ nom, texte }) => {
    const fichier = `${dir}/${nom}`
    return exempter(sitesDe(texte).map((s) => ({ ...s, fichier, classe: `c.${s.colonne}` })), fichier, texte, exemptions)
  })

/** Les sites PARAGRAPHE COUPÉ d'un dossier, `exempter` posé : l'ancre d'une exemption désigne la 1re moitié. PUR. */
const paragraphesCoupesDuDossier = (dir, fichiers, exemptions) =>
  fichiers.flatMap(({ nom, texte }) => {
    const fichier = `${dir}/${nom}`
    const lignes = texte.split('\n')
    const sites = coupuresDeParagraphe(lignes).map((i) => ({ ligne: i + 1, fichier, classe: 'suivie de', jeton: lignes[i + 2].slice(0, 40), texte: lignes[i] }))
    return exempter(sites, fichier, texte, exemptions)
  })

/**
 * La MESURE d'UN dossier, PURE sur ses textes : `dir` est le chemin POSIX du dossier relatif au dépôt, `fichiers` les
 * `{ fichier, texte }` de ses `.md`. La configuration du livre servi (liste de découpe, `sansFolio`, onglets, gabarit de
 * titre, `niveauDeSection`, exemptions du dossier) se lit hors `Source/`, au `registre`. Rend les sites des familles à
 * stock (`sitesDuDossier`), puis ceux des `ROUGES`, chacun nommé à sa `famille` ; `compose-soude`,
 * `espace-ponctuation` et `espace-de-trop` ne jugent que le dossier d'un livre typographique (`estTypographique`), `imperatif-soude` que celui
 * d'un livre hors VO, et une exemption d'un autre dossier y couvre 0 site.
 * @param {string} dir @param {readonly { fichier: string, texte: string }[]} lus
 * @param {Record<keyof typeof EXEMPTIONS, object[]>} [exemptions] @param {object[]} [registre]
 * @param {Map<string, Map<string, number>>} [corpus] les `variantesDe` de tous les livres typographiques
 * @returns {(import('../guards/lib/stock.mjs').Site & { famille: string, nombre?: number })[]}
 */
export function mesureDuDossier(dir, lus, exemptions = EXEMPTIONS, registre = REGISTRE_LIVRES, corpus = new Map()) {
  const fichiers = lus.map(({ fichier, texte }) => ({ nom: fichier, texte }))
  const textes = new Map(fichiers.map((f) => [f.nom, f.texte]))
  const texteDe = (nom) => textes.get(nom) ?? ''
  const livre = livreDuDossier(dir, registre)
  const liste = listeDuDossier(dir, registre)
  const ici = (famille) => exemptions[famille].filter((e) => dansLeDossier(e, dir))
  const [mobilier, compose, espace, deTrop, paragraphe] = ['mobilier', 'compose-soude', 'espace-ponctuation', 'espace-de-trop', 'paragraphe-coupe'].map(ici)
  const typographique = estTypographique(livre)
  const nommes = (famille, sites) => sites.map((s) => ({ famille, ...s }))
  return [
    ...sitesDuDossier(dir, fichiers, liste, sansFolioDuDossier(dir, registre)),
    ...nommes('grain', liste ? ecartsAuGrain(dir, fichiers, liste) : []),
    ...nommes('mobilier', rougesAuSite(liste ? mobilierDuDossier(dir, texteDe, liste, ongletsDe(livre.id), { exemptions: mobilier }) : [], mobilier)),
    ...nommes('titre-soude', livre && livresATitres().includes(livre.id) ? titresSoudesDuDossier(dir, texteDe, decoupeDe(livre.id)) : []),
    ...nommes('titre-de-niveau', titresDeNiveauDuDossier(dir, fichiers, niveauDeSectionDe(livre?.abbr))),
    ...nommes('corps-en-titre', fichiers.flatMap(({ nom, texte }) => corpsEnTitre(texte, { vo: livre?.langue === 'VO' }).map((s) => ({ fichier: `${dir}/${nom}`, ref: `l.${s.ligne} ${s.classe} : ${s.texte.trim().slice(0, 60)}` })))),
    ...nommes('paragraphe-coupe', rougesAuSite(paragraphesCoupesDuDossier(dir, fichiers, paragraphe), paragraphe)),
    ...nommes('imperatif-soude', livre?.langue === 'VO' ? [] : fichiers.flatMap(({ nom, texte }) => sitesImperatifSoude(texte).map((s) => rougeDUnSite({ ...s, fichier: `${dir}/${nom}` })))),
    ...nommes('compose-soude', rougesAuSite(typographique ? composesSoudesDuDossier(dir, fichiers, compose, corpus) : [], compose)),
    ...nommes('espace-ponctuation', rougesAuSite(typographique ? espacesDuDossier(sitesEspacePonctuation, dir, fichiers, espace) : [], espace)),
    ...nommes('espace-de-trop', rougesAuSite(typographique ? espacesDuDossier(sitesEspaceDeTrop, dir, fichiers, deTrop) : [], deTrop)),
  ]
}

/** Le `fichier` d'une exemption tombe-t-il dans le dossier `dir` (chemin POSIX) ? PUR. */
const dansLeDossier = (exemption, dir) => exemption.fichier.startsWith(`${dir}/`)

/** Les rouges des exemptions (`EXEMPTIONS`, par famille) dont le `fichier` ne tombe dans AUCUN des dossiers mesurés
 *  `dirs` (chemins POSIX) : aucune mesure de dossier ne les voit, chacune couvre 0 site. Chacun nommé à sa `famille`.
 *  PURE sur la configuration.
 * @param {string[]} dirs @param {Record<keyof typeof EXEMPTIONS, object[]>} [exemptions]
 * @returns {(import('../guards/lib/stock.mjs').Site & { famille: string })[]} */
export const exemptionsOrphelines = (dirs, exemptions = EXEMPTIONS) =>
  Object.entries(exemptions).flatMap(([famille, deLaFamille]) =>
    rougesAuSite([], deLaFamille.filter((e) => !dirs.some((dir) => dansLeDossier(e, dir)))).map((s) => ({ famille, ...s })))

/** La MESURE (`mesureDuDossier`) de tous les dossiers FR, lus sur le disque, dans l'ordre du corpus, puis les
 *  exemptions orphelines de ces dossiers (`exemptionsOrphelines`).
 * @param {string[]} [dossiers] @param {Record<keyof typeof EXEMPTIONS, object[]>} [exemptions] */
export const mesureAll = (dossiers = dossiersFR(), exemptions = EXEMPTIONS) => {
  const lus = dossiers.map((d) => ({ dir: cheminDe(d), fichiers: lireDossier(d).map(({ nom, texte }) => ({ fichier: nom, texte })) }))
  const corpus = variantesDe(lus.filter(({ dir }) => estTypographique(livreDuDossier(dir))).flatMap(({ fichiers }) => fichiers.map((f) => f.texte)))
  return [
    ...lus.flatMap(({ dir, fichiers }) => mesureDuDossier(dir, fichiers, exemptions, REGISTRE_LIVRES, corpus)),
    ...exemptionsOrphelines(dossiers.map(cheminDe), exemptions),
  ]
}

const rougeDUnSite = (s) => ({
  fichier: s.fichier,
  ref: `l.${s.ligne} ${s.classe} « ${s.jeton} » : ${s.texte.trim().slice(0, 60)}`,
})

/**
 * Les ROUGES d'une famille à exemptions au site (`EXEMPTIONS`) pour ses sites mesurés, `exempter` posé :
 * chaque site NON exempté, puis chaque exemption qui ne couvre pas exactement ses `jetons` sites —
 * `{ fichier, ref }`. PURE.
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export const rougesAuSite = (sites, exemptions) => [
  ...sites.filter((s) => !s.exemption).map(rougeDUnSite),
  ...exemptionsFausses(sites, exemptions).map(({ exemption: e, couverts }) => ({ fichier: e.fichier, ref: `exemption qui couvre ${couverts} site(s) pour ${e.jetons} déclaré(s) : ${e.ancre}` })),
]

/** Les ROUGES de la famille `titre-soude` d'UN dossier de livre, fichier par fichier dans l'ordre de sa
 *  liste de découpe — PUR : `texteDe(nom)` rend le texte d'un fichier. `{ fichier, ref }`.
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export const titresSoudesDuDossier = (dir, texteDe, liste) =>
  nomsDeLaListe(liste).flatMap((nom) => sitesDeTitresSoudes(texteDe(nom)).map((s) => ({ fichier: `${dir}/${nom}`, ref: `l.${s.ligne} ${s.classe} : ${s.texte.trim().slice(0, 60)}` })))

/**
 * Les ROUGES de la famille `titre-de-niveau` d'UN dossier — PUR : chaque titre de niveau de carrière
 * hors forme canonique, à sa ligne, puis, si le dossier en porte et que le `niveauDeSection` de son
 * livre est la profondeur de la marque canonique ou plus, le dossier lui-même ; chaque rupture du
 * CYCLE de glyphes d'un fichier (`rupturesDeCycle`, #5362). `{ fichier, ref }`.
 * @param {string} dir @param {{ nom: string, texte: string }[]} fichiers @param {number} niveauDeSection
 * @returns {import('../guards/lib/stock.mjs').Site[]}
 */
export function titresDeNiveauDuDossier(dir, fichiers, niveauDeSection) {
  let porte = false
  const out = fichiers.flatMap(({ nom, texte }) => {
    const fichier = `${dir}/${nom}`
    const titres = titresDeNiveau(texte)
    porte ||= titres.length > 0
    return [
      ...titres.filter((t) => t.site).map((t) => ({ fichier, ref: `l.${t.ligne} hors forme : ${t.texte.trim().slice(0, 60)}` })),
      ...rupturesDeCycle(texte).map((r) => ({ fichier, ref: `l.${r.ligne} ${r.motif} : ${r.texte.trim().slice(0, 60)}` })),
    ]
  })
  if (porte && niveauDeSection >= MARQUE.length) out.push({ fichier: dir, ref: `niveauDeSection ${niveauDeSection} : un titre de niveau de carrière ${MARQUE} y ouvrirait une section` })
  return out
}

/**
 * Les DOSSIERS FR suivis, dans l'ordre POSIX : l'union des livres à `dir` de `books.json` et du
 * balayage de `Source/` sur `PREFIXES_FR`. Un livre enregistré dont le dossier manque sur le disque
 * LÈVE — un corpus amputé rendrait un vert muet (`sourceCorpus.mjs`, refus du vide).
 * `porte` : la passe qu'exige le listage de `Source/` (`listerDossier`, `porteDuSource.mjs`).
 * @param {string} [racine] @param {[string, string][]} [books] @param {{ porte?: object }} [options]
 * @returns {string[]}
 */
export function dossiersFR(racine = RACINE_SOURCE, books = BOOKS, { porte } = {}) {
  const vus = new Set()
  for (const [abbr, dir] of books) {
    const p = cheminDe(dir)
    if (!existsSync(p)) throw new Error(`check-source-format : livre "${abbr}" de books.json sans dossier sur le disque (${p})`)
    vus.add(p)
  }
  for (const nom of listerDossier(racine, { absent: 'lever', porte })) {
    if (!PREFIXES_FR.some((p) => nom.startsWith(p))) continue
    const p = `${racine}/${nom}`
    let st
    try { st = statSync(p) } catch { continue }
    if (st.isDirectory()) vus.add(p)
  }
  const out = [...vus].sort(parUnitesDeCode)
  if (!out.length) throw new Error(`check-source-format : aucun dossier FR sous ${racine}/ — balayage amputé`)
  return out
}

/** Les sites des familles à stock (`FAMILLES`) d'une mesure (`mesureAll`). PURE. */
const sitesAStock = (mesure) => mesure.filter((s) => FAMILLES.includes(s.famille))

/** Les sites des familles à stock de tous les dossiers FR (`mesureAll`), dans l'ordre du corpus. */
export const scanAll = (dossiers = dossiersFR()) => sitesAStock(mesureAll(dossiers))

/** L'écart des `sites` au `stock` de ce volet (`ecartDuVolet`), un site neuf refusé comme à la porte des
 *  comptes (`remedeDeNaissance`). PURE. */
export const ecartDuStock = (sites, stock) =>
  ecartDuVolet({ sites, stock, ou: PORTEURS.SOURCE_FORMAT, remede: { neuve: remedeDeNaissance(SOURCE_FORMAT.cible) } })

/** Compte par DOSSIER de livre — le `fichier` d'un site nomme un CHAPITRE, le dossier en est le
 *  préfixe. C'est le grain du rapport : l'unité de réparation est le livre. */
export const comptesParDossier = (sites) => {
  const out = new Map()
  for (const s of sites) {
    const dossier = s.fichier.slice(0, s.fichier.lastIndexOf('/'))
    out.set(dossier, (out.get(dossier) ?? 0) + 1)
  }
  return out
}

const QUOI = (comptes) =>
  'Écart de FORME des extractions de `Source/` au format canonique (#1739, épique #1388) : une ' +
  'ENTRÉE par (famille, fichier, détail), clé `famille :: fichier :: ref :: occurrence` (régime ' +
  `#1711). Format DÉFINI par \`docs/ajouter-un-livre-source.md\` § « Format canonique ». ` +
  `${phraseDeNaissance(comptes, FAMILLES)} ` +
  'LE GESTE, UN SEUL — REJOUER la chaîne canonique sur le livre : re-découpe depuis la sortie ' +
  'Marker conservée sous `Source/_marker/`, ou ré-extraction quand cette sortie manque. Jamais un ' +
  'remède de chapitre (arbitrage utilisateur 2026-09-14 : « Il faut un format unifié pour toutes ' +
  'les extractions, donc s’il faut rééxtraire, on rééxtrait »). ' +
  'DÉCROISSANCE : un livre repassé par la chaîne sort du stock dans le train qui l’intègre — ses ' +
  'entrées se retirent dans le MÊME commit que le dossier remplacé, et la garde refuse alors toute ' +
  'entrée sans écart mesuré. L’ORDRE de ré-extraction vit sur #1739. ' +
  'CE QUE LE `fichier` NOMME — le chapitre fautif lui-même : la `ref` porte le détail de CE ' +
  'fichier, sans cardinal ; le `nombre`, hors clé, compte ses occurrences dans CE fichier, jamais dans un dossier. ' +
  'COUVERTURE DITE — les familles `ligne1-hors-format`, `sans-folio`, `ancre-seule`, ' +
  '`nom-de-signet`, `largeur-de-numero` et `sans-decoupe` ne jugent que les fichiers au motif `NN - X.md`, ' +
  '`00 - Index.md` exclu ; un `.md` ' +
  'hors motif leur est INVISIBLE (mesuré le 2026-09-14 : 0 fichier hors motif sur les 20 dossiers). ' +
  '`html-residuel` et `table-sans-separateur` balaient, eux, TOUS les `.md` du dossier. ' +
  'COUVERTURE DITE — `html-residuel` ne compte PAS les ancres de page : une ancre sans ' +
  '`data-folio` est déjà nommée par `sans-folio`, et la compter deux fois dirait deux réparations ' +
  'là où il n’y en a qu’une.'

/** La RÉGÉNÉRATION du stock (`RegenerationDeStock`, `stockDeSites.mjs`), sur des sites (par défaut, la
 *  mesure de tous les dossiers FR). Son `quoi` ne lit que les comptes À LA NAISSANCE (par défaut, ceux
 *  du stock en place), ceux du run pour un stock qui naît.
 * @returns {import('../guards/lib/stockDeSites.mjs').RegenerationDeStock[]}
 */
export const regenerations = (sites = scanAll(), naissance = naissanceEnPlace(STOCK_PATH, FAMILLES)) => [{
  chemin: STOCK_PATH,
  politique: SOUS_LOT,
  horsCollections: QUOI(naissance ?? comptesParFamille(sites, FAMILLES)),
  collections: [{ nom: 'entrees', sites }],
}]

function main() {
  const dossiers = dossiersFR()
  const mesure = mesureAll(dossiers)
  const sites = sitesAStock(mesure)
  const comptes = comptesParFamille(sites, FAMILLES)
  const stock = lireEntreesDeSite(STOCK_PATH)

  const parDossier = comptesParDossier(sites)
  console.log(
    `format des extractions : ${sites.length} écart(s) sur ${parDossier.size} dossier(s) hors format, ` +
      `${dossiers.length} dossier(s) FR balayé(s) — ${FAMILLES.map((f) => `${f} ${comptes[f]}`).join(', ')}`,
  )
  for (const dir of dossiers) {
    if (parDossier.has(dir)) console.log(`  ${dir} — ${parDossier.get(dir)} écart(s)`)
  }

  // Les ROUGES, nommés sans stock, chacun sous l'en-tête qui dit son geste.
  const rouges = ROUGES.map(({ famille, entete }) => ({ entete, sites: mesure.filter((s) => s.famille === famille) }))
  for (const { entete, sites: deLaFamille } of rouges) {
    if (!deLaFamille.length) continue
    console.log(entete(deLaFamille.length))
    for (const r of deLaFamille) console.log(`  ${r.fichier} — ${r.ref}`)
  }

  const { neuves, perimees } = ecartDuStock(sites, stock)
  if (neuves.length) {
    console.log('RÉGRESSION — écart(s) hors du stock :')
    for (const o of neuves) console.log(`  ${o}`)
  }
  if (perimees.length) {
    console.log('Entrée(s) SOLDÉE(s) (livre ré-extrait) :')
    for (const s of perimees) console.log(`  ${s}`)
  }
  if (!neuves.length && !perimees.length && rouges.every((r) => !r.sites.length)) {
    console.log('OK — cliquet aligné, aucune régression, aucun écart au grain, aucun mobilier de page, aucun titre soudé, aucun titre de niveau hors forme, aucune ligne de corps en titre, aucun trait d’union verbe-pronom perdu, aucune graphie de mot composé hors majoritaire, aucune espace de ponctuation perdue.')
    return
  }
  process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
