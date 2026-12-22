// CORRECTIONS À LA MAIN d'un livre extrait (#7482), REJOUABLES : applique un JSON de corrections lues au PDF, chaque
// fragment `avant` remplacé par `apres` à sa place exacte (`reecriture-ancree.mjs#remplacerAncre`), dans l'ordre du
// fichier. Elles se REJOUENT sur une découpe NEUVE du livre, pas sur des fichiers déjà corrigés.
//   [{ "fichier": "NN - X.md", "avant": "…", "apres": "…", "preuve": "PDF p.N : …", "admis": ["mot"] }]
// `admis`, facultatif : les mots qu'un refus « ajouté » ou « perdu » nomme, recopiés tels quels, vérifiés à l'œil sur
// la page citée (mot imprimé dans une image, en-tête d'une table réunie) ; il ne vaut que pour sa correction.
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
// REFUS, nommé, et rien n'est écrit :
//  — un champ absent, une `preuve` qui ne cite aucune page `p.N`, un `fichier` que le livre ne porte pas ;
//  — un `avant` introuvable ou vu plusieurs fois. En place, une correction déjà remplacée par son `apres` (présent une
//    seule fois, `avant` nulle part ailleurs) est dite « déjà posé » et passe ; rien ne le prouve pour une correction
//    à l'`apres` vide ou retouchée par une suivante : elle est refusée ;
//  — un mot AJOUTÉ que les pages citées n'impriment pas ;
//  — un mot PERDU : ôté par une correction, et que le fichier corrigé porte moins de fois que les pages citées ne
//    l'impriment. Le compte est celui du FICHIER : un mot courant ôté à tort d'un long fichier passe. Le code d'un
//    glyphe de PUCE (un caractère, `0 Texte` → `- Texte`, `check-source-puces.mjs`) n'est pas un mot : il part si
//    la correction pose au moins autant de `- ` en tête de ligne ;
//  — un mot `admis` qui n'aurait pas été refusé (« admis sans objet »).
// Un mot est une suite de lettres ou de chiffres (`motsDe`), balises et casse ôtées ; un mot coupé en fin de ligne,
// ou espacé par le crénage (quatre lettres au moins, mots ENTIERS consécutifs de la page), se lit recollé.
// NON VU, à relire à l'œil : un signe changé (`+10` → `-10`), un mot déplacé.
//
// Usage : node scripts/raw/corriger-livre.mjs <clé du livre> <corrections.json> [--apply]
// Sans `--apply`, rend ce qu'il ferait.
import { readFileSync, writeFileSync } from 'node:fs'
import { livreExtraitDe, pdfRequisDe } from './_lib.mjs'
import { compterAncre, remplacerAncre } from '../source/reecriture-ancree.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { lignesAffichees } from './lib/pdf-extract.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'

const CHAMPS = ['fichier', 'avant', 'apres', 'preuve']
const LETTRES_RECOLLEES = 4

/** Les pages PDF (1-based) qu'une preuve cite : `p.12`, `p.12-13`. PURE. @param {unknown} preuve @returns {number[]} */
export const pagesCitees = (preuve) =>
  [...String(preuve ?? '').matchAll(/\bp\.\s*(\d+)(?:\s*[-–]\s*(\d+))?/g)].flatMap(([, a, b]) =>
    Array.from({ length: Math.max(1, Number(b ?? a) - Number(a) + 1) }, (_, i) => Number(a) + i))

const comparable = (texte) => texte.normalize('NFKC').toLowerCase().replace(/<[^>]*>/g, ' ')

/** Ce que des lignes affichées du PDF impriment : `compte` (mot → occurrences) et `porte(mot)`, césure et crénage
 *  recollés. PURE. @param {string[]} lignes */
function motsImprimes(lignes) {
  const texte = comparable(lignes.join('\n'))
  const compte = motsDe(texte)
  const recolles = motsDe(texte.replace(/[-\u00ad\u2010\u2011]\s*\n\s*/g, ''))
  const suite = texte.match(/[\p{L}\p{N}]+/gu) ?? []
  const recolle = (mot) => suite.some((_, i) => {
    let lu = ''
    for (let j = i; j < suite.length && lu.length < mot.length; j += 1) lu += suite[j]
    return lu === mot
  })
  return { compte, porte: (mot) => compte.has(mot) || recolles.has(mot) || (mot.length >= LETTRES_RECOLLEES && recolle(mot)) }
}

const puces = (texte) => (texte.match(/^\s*- /gm) ?? []).length

/** L'`avant` d'une correction est-il déjà remplacé par son `apres` ? PURE. */
const dejaPosee = (texte, { avant, apres }) => apres !== '' && compterAncre(texte, apres) === 1
  && (apres.includes(avant) ? !texte.replace(apres, () => '\0').includes(avant) : !texte.includes(avant))

/**
 * Les textes corrigés d'un livre — PUR.
 * @param {Map<string, string>} textes nom de fichier → texte
 * @param {{ fichier: string, avant: string, apres: string, preuve: string, admis?: string[] }[]} corrections
 * @param {Map<number, string[] | null>} pages lignes affichées par page PDF 1-based
 * @returns {{ textes: Map<string, string>, posees: number, deja: string[], refus: string[] }}
 */
export function corriger(textes, corrections, pages) {
  const out = new Map(textes)
  const deja = []
  const refus = []
  const posees = []
  corrections.forEach((c, i) => {
    const nom = `n° ${i + 1} ${c?.fichier ?? '(sans fichier)'} « ${String(c?.avant ?? '').replace(/\s+/g, ' ').slice(0, 60)} »`
    const refuser = (raison) => { refus.push(`${nom} : ${raison}`) }
    const absents = CHAMPS.filter((k) => typeof c?.[k] !== 'string' || (k !== 'apres' && !c[k]))
    if (absents.length) return refuser(`champ(s) absent(s) : ${absents.join(', ')}`)
    const admis = c.admis ?? []
    if (!Array.isArray(admis)) return refuser('`admis` n\'est pas une liste de mots')
    const citees = pagesCitees(c.preuve)
    if (!citees.length) return refuser(`la preuve « ${c.preuve} » ne cite aucune page p.N`)
    const horsPdf = citees.filter((p) => !pages.get(p))
    if (horsPdf.length) return refuser(`page(s) ${horsPdf.join(', ')} absente(s) du PDF`)
    const texte = out.get(c.fichier)
    if (texte === undefined) return refuser('fichier absent du livre')
    if (dejaPosee(texte, c)) return deja.push(nom)
    const r = remplacerAncre(texte, c.avant, () => c.apres)
    if (r.erreur) return refuser(r.erreur)
    const imprimes = motsImprimes(citees.flatMap((p) => pages.get(p)))
    const { retires, ajoutes } = ecartDeMots(motsDe(comparable(c.avant)), motsDe(comparable(c.apres)))
    const inventes = [...ajoutes.keys()].filter((mot) => !imprimes.porte(mot))
    const nonAdmis = inventes.filter((mot) => !admis.includes(mot))
    if (nonAdmis.length) return refuser(`mot(s) ajouté(s) que la page ${citees.join(', ')} n'imprime pas : ${nonAdmis.join(', ')}`)
    out.set(c.fichier, r.texte)
    const posePuces = puces(c.apres) - puces(c.avant)
    const otes = [...retires].filter(([mot, n]) => mot.length > 1 || n > posePuces).map(([mot]) => mot)
    return posees.push({ fichier: c.fichier, citees, otes, inventes, admis, imprimes, refuser })
  })
  // La perte se juge au texte FINAL : une correction peut reposer ailleurs ce qu'une autre ôte.
  const finals = new Map([...new Set(posees.map((p) => p.fichier))].map((f) => [f, motsDe(comparable(out.get(f)))]))
  for (const { fichier, citees, otes, inventes, admis, imprimes, refuser } of posees) {
    const perdus = otes.filter((mot) => (finals.get(fichier).get(mot) ?? 0) < (imprimes.compte.get(mot) ?? 0))
    const nonAdmis = perdus.filter((mot) => !admis.includes(mot))
    if (nonAdmis.length) refuser(`mot(s) perdu(s) que la page ${citees.join(', ')} imprime : ${nonAdmis.join(', ')}`)
    const sansObjet = admis.filter((mot) => !inventes.includes(mot) && !perdus.includes(mot))
    if (sansObjet.length) refuser(`admis sans objet : ${sansObjet.join(', ')}`)
  }
  return { textes: out, posees: posees.length, deja, refus }
}

function main() {
  const args = process.argv.slice(2)
  const [cle, chemin] = args.filter((a) => !a.startsWith('--'))
  if (!cle || !chemin) { console.error('usage : node scripts/raw/corriger-livre.mjs <clé du livre> <corrections.json> [--apply]'); process.exitCode = 2; return }
  const livre = livreExtraitDe(cle)
  if (!livre) { console.error(`corriger-livre : aucun livre extrait de clé « ${cle} »`); process.exitCode = 2; return }
  const corrections = JSON.parse(readFileSync(chemin, 'utf8'))
  if (!Array.isArray(corrections)) { console.error(`corriger-livre : ${chemin} n'est pas un tableau de corrections`); process.exitCode = 2; return }
  const dir = cheminDe(livre.dir)
  let avant
  try { avant = new Map(lireDossier(dir).map(({ nom, texte }) => [nom, texte])) } catch (e) { console.error(`corriger-livre : ${e.message}`); process.exitCode = 2; return }
  const citees = [...new Set(corrections.flatMap((c) => pagesCitees(c?.preuve)))].filter((p) => p > 0)
  const lues = lignesAffichees(pdfRequisDe(cle), citees.map((p) => p - 1))
  const { textes, posees, deja, refus } = corriger(avant, corrections, new Map([...lues].map(([k, l]) => [k + 1, l])))
  for (const d of deja) console.log(`DÉJÀ POSÉ ${d}`)
  for (const r of refus) console.log(`REFUS ${r}`)
  if (refus.length) { console.log(`rien n'est écrit : ${refus.length} refus sur ${corrections.length} correction(s).`); process.exitCode = 1; return }
  const changes = [...textes].filter(([nom, t]) => t !== avant.get(nom))
  const apply = args.includes('--apply')
  if (apply) for (const [nom, t] of changes) writeFileSync(`${dir}/${nom}`, t)
  console.log(`${posees} correction(s) ${apply ? 'posée(s)' : 'à poser'}, ${deja.length} déjà posée(s), ${changes.length} fichier(s)${apply ? '' : ' — --apply pour écrire'}`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
