// Découpe l'extraction Marker d'un livre en fichiers `NNN - Titre.md` sous `Source/`, AU GRAIN DE
// SES SECTIONS : les frontières sont les LIGNES des titres d'ouverture que sa LISTE DE DÉCOUPE
// déclare (`scripts/raw/decoupes/<id du livre>.json`), cherchés DANS la page que la liste donne —
// une page peut porter deux sections. L'en-tête `*Pages PDF X-Y*` est COPIÉ de la liste
// (`spanDe`), retire les séparateurs `{N}----` et déballe le HTML `<sup>` (lib partagée
// `lib/marker-pages.mjs`, CONSIGNE de `deballerSup`).
//
// Le livre qu'il découpe est son ARGUMENT (id de `src/data/books.json`, ou chemin `.json` de la description d'un
// livre hors registre, `livreExtraitDe`) ; tout le reste est de la
// DONNÉE — liste de découpe, dossier et titre du livre, extraction Marker sous `sortieMarkerDe(id)`,
// d'un tenant ou par tranches (`racineDExtraction`).
//
// La sortie Marker ne porte PAS les réparations de contenu faites aux `.md` en service : rejouer ce
// découpeur les écraserait (§ 7 de `docs/ajouter-un-livre-source.md`). Il REFUSE donc d'écrire dans un
// dossier qui porte déjà un chapitre : re-couper un livre servi se fait par
// `scripts/raw/recouper-source.mjs`, qui prend les `.md` pour flux.
// Une ligne de l'extraction qu'aucun fichier ne porterait se NOMME par sa page, et le découpage réel refuse.
// Usage : node scripts/raw/split-livre.mjs <id> [--dry]  (`--dry` : aucune écriture, imprime le plan)
import { writeFileSync, mkdirSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import {
  mdsDeMarker,
  mdsDeRestitutions,
  pagesDeMarker,
  verifierExtraction,
  commandeRestitution,
  ligneDeBlocPerdu,
  tranchesDeListe,
  racineDExtraction,
} from './lib/marker-pages.mjs'
import { deballerSup } from './lib/titres.mjs'
import { listerDossier } from '../guards/lib/lister.mjs'
import { nomAscii } from '../source/nom-ascii.mjs'
import { copieMarkerDe, decoupeDe, livreExtraitDe, pdfRequisDe, sortieMarkerDe } from './_lib.mjs'
import { indexDe, spanDe } from './recouper-source.mjs'
import { graphieDeChapitre, largeurDeChapitre, ligne1DePlage, numeroDuFichier } from '../../src/data/schemas/source/decoupe/chapitre.ts'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

if (import.meta.main) exigerRacineAtlas()

const ARGS = process.argv.slice(2)
const DRY = ARGS.includes('--dry')

/** Clé du livre à découper (`livreExtraitDe`). */
const LIVRE = ARGS.find((a) => !a.startsWith('--'))
if (!LIVRE) { console.error('Usage : node scripts/raw/split-livre.mjs <id> [--dry]'); process.exit(1) }
// `Source/_marker/` et les PDF vivent dans l'arbre PRINCIPAL, résolus par la couture de `_lib.mjs` (#1739).
let livre
try { livre = livreExtraitDe(LIVRE) } catch (e) { console.error(e.message); process.exit(1) }
if (!livre) { console.error(`LIVRE INCONNU AU REGISTRE : ${LIVRE}`); process.exit(1) }
// Tout nom ÉCRIT sous `Source/` passe par `nomAscii` (#1699) : un chemin non ASCII ne naît pas ici.
const OUT = nomAscii(String(livre.dir).split('\\').join('/'))
// Un livre hors registre se relit au `dir` de sa description : l'écrire sous un autre nom le perdrait.
if (isAbsolute(livre.dir) && OUT !== livre.dir.split('\\').join('/')) {
  console.error(`DOSSIER NON ASCII : ${livre.dir} s'écrirait ${OUT} — corriger le champ \`dir\` de ${LIVRE}`)
  process.exit(1)
}
if (!DRY && listerDossier(OUT, { absent: 'vide' }).some((nom) => numeroDuFichier(nom) !== null)) {
  console.error(`DOSSIER DÉJÀ DÉCOUPÉ : ${OUT} porte des chapitres, que ce découpage écraserait avec leurs réparations.`)
  console.error(`  re-couper le livre servi : node scripts/raw/recouper-source.mjs ${LIVRE}`)
  console.error('  redécouper depuis la sortie Marker : supprimer d’abord le dossier')
  process.exit(1)
}
let MARKER_DIR
try { MARKER_DIR = racineDExtraction(sortieMarkerDe(LIVRE)) } catch (e) { console.error(e.message); process.exit(1) }
// PDF de référence des VÉRIFICATIONS (`verifierExtraction` : caractères affichés des pages que Marker
// a rendues vides, lignes affichées des autres).
let PDF
try { PDF = pdfRequisDe(LIVRE) } catch (e) { console.error(e.message); process.exit(1) }
const LISTE = decoupeDe(LIVRE)

// Marker paginé → texte PAR PAGE PDF, par la lib partagée `lib/marker-pages.mjs` (parseur UNIQUE,
// aussi consommé par `marker-split.mjs`).
let pageText
try {
  const mds = mdsDeMarker(MARKER_DIR)
  if (!mds.length) { console.error('EXTRACTION MARKER INTROUVABLE sous', MARKER_DIR); process.exit(1) }
  pageText = pagesDeMarker(mds)
} catch (e) { console.error(e.message); process.exit(1) }
if (!pageText.size) { console.error('AUCUNE PAGE PAGINÉE sous', MARKER_DIR); process.exit(1) }

// VÉRIFICATIONS de l'extraction (bloc partagé avec `marker-split.mjs`) : les restitutions ciblées
// sont fusionnées, les pages manquantes averties, et une page PERDUE (vide chez Marker, texte affiché
// au PDF) ARRÊTE le découpage — une planche muette ne se découvre pas après coup dans `Source/`.
let verif
try {
  verif = verifierExtraction(pageText, { pdfPath: PDF, restitutions: pagesDeMarker(mdsDeRestitutions(MARKER_DIR)) })
} catch (e) { console.error(e.message); process.exit(1) }
pageText = verif.pages
const lastPage = Math.max(...pageText.keys())
for (const pg of verif.manquantes) console.warn(`page ${pg} absente de l'extraction (page sans texte ?)`)
// BLOCS PERDUS (encadré, table jetés par la mise en page d'une page non vide) : imprimés, la découpe
// continue — la réparation se fait au `.md` découpé (§ 7 de `docs/ajouter-un-livre-source.md`).
for (const bloc of verif.blocs) console.warn(ligneDeBlocPerdu(bloc))
if (verif.perdues.length) {
  console.error(`PAGES PERDUES : ${verif.perdues.length} page(s) vide(s) chez Marker alors que le PDF en porte du texte — ré-extraire CHACUNE avant de découper :`)
  // Marker lit la COPIE DE TRAVAIL (`copieMarkerDe`), posée par la CLI de la couture.
  const copie = copieMarkerDe(LIVRE)
  console.error(`  (copie de travail : node scripts/raw/pdf-de.mjs --copie-marker ${LIVRE})`)
  for (const { page, affiches } of verif.perdues) {
    console.error(`  page ${page} (${affiches} caractères affichés)`)
    console.error(`    ${commandeRestitution(copie, MARKER_DIR, page)}`)
  }
  process.exit(1)
}

// Vérification : les pages de la liste sont croissantes (deux entrées peuvent PARTAGER une page) et
// dans l'extraction.
for (let c = 1; c < LISTE.length; c++) {
  if (LISTE[c].page < LISTE[c - 1].page) { console.error('LISTE DE DÉCOUPE NON CROISSANTE :', LISTE[c].titre); process.exit(1) }
}
if (LISTE[LISTE.length - 1].page > lastPage) { console.error(`DERNIÈRE ENTRÉE HORS EXTRACTION (${lastPage} pages)`); process.exit(1) }

// FLUX du livre : toutes les pages, dans l'ordre, et les BORNES de lignes de chacune — c'est DANS la
// page déclarée, et seulement là, que se cherche le titre d'ouverture d'un fichier.
const lignes = []
const bornes = new Map()
for (const pg of [...pageText.keys()].sort((a, b) => a - b)) {
  const debut = lignes.length
  for (const l of pageText.get(pg).split('\n')) lignes.push(l)
  bornes.set(pg, [debut, lignes.length])
}

const { tranches, introuvables, horsFichier } = tranchesDeListe(lignes, bornes, LISTE)
if (introuvables.length) {
  console.error(`TITRES D'OUVERTURE INTROUVABLES dans la sortie Marker : ${introuvables.length} / ${LISTE.length}`)
  for (const { entree, ouverture } of introuvables) {
    console.error(`  p.${entree.page} « ${ouverture} » → fichier « ${entree.titre} »`)
  }
  if (!DRY) process.exit(1)
  console.error('--dry : le plan ci-dessous OMET ces fichiers ; un découpage réel refuse.')
}

if (horsFichier.length) {
  console.error(`LIGNES HORS FICHIER : ${horsFichier.length} ligne(s) avant la première coupe, qu'aucun fichier ne porterait :`)
  for (const [pg, [de, a]] of bornes) {
    const n = horsFichier.filter((i) => i >= de && i < a).length
    if (n) console.error(`  page ${pg} : ${n} ligne(s)`)
  }
  console.error('  ouvrir la liste de découpe par une entrée sans `ouverture` à la première de ces pages')
  if (!DRY) process.exit(1)
}

if (!DRY) mkdirSync(OUT, { recursive: true })
// LARGEUR du dossier, arrêtée AVANT le premier fichier : tous les préfixes d'un livre la partagent.
const LARGEUR = largeurDeChapitre(LISTE.length)
const plan = []
for (const { entree, de, a } of tranches) {
  const brut = lignes.slice(de, a).join('\n').replace(/\n{3,}/g, '\n\n').trim()
  const body = deballerSup(brut)
  const sups = (brut.match(/<sup>/g) || []).length
  // PLAGE DE PAGES : COPIÉE de la liste, comme pour le re-coupeur — aucun outil ne la calcule.
  const span = spanDe(entree)
  const nom = nomAscii(`${graphieDeChapitre(plan.length + 1, LARGEUR)} - ${entree.titre}.md`)
  if (!DRY) writeFileSync(join(OUT, nom), `${ligne1DePlage(entree.page, entree.pageFin)}\n\n${body}\n`)
  plan.push({ nom, span })
  const premier = body.split('\n').find((l) => /^#{1,6}\s/.test(l)) || '(aucun en-tête)'
  console.log(`${nom}  (p.${span}, ${body.split('\n').length} lignes, ${Math.round(body.length / 1024)} Ko, ${sups} <sup> déballés) — 1er en-tête : ${premier.slice(0, 80)}`)
}
if (!DRY) writeFileSync(join(OUT, '00 - Index.md'), indexDe(basename(OUT), plan))
console.log(DRY
  ? `\n--dry : ${plan.length} fichier(s) + index PLANIFIÉS pour ${OUT} (${lastPage} pages extraites, ${introuvables.length} titre(s) introuvable(s)) — rien écrit`
  : `\n${plan.length} fichier(s) + index écrits dans ${OUT} (${lastPage} pages extraites)`)
