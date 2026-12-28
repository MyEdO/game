#!/usr/bin/env node
// Pilote de fusion (`merge driver`) `cles` des listes de mots (`src/i18n/messages/fr/*.ts`). Invoqué par git via
// .gitattributes :
//   node scripts/git-hooks/merge-cles.mjs %O %A %B %P
// %O = ancêtre commun, %A = version COURANTE (le fichier que le pilote écrit), %B = version entrante, %P = chemin réel.
//
// D'ABORD la fusion des imports (`fusionnerImports`, elle-même 3-voies d'abord) : sans conflit, elle est rendue telle
// quelle. EN CONFLIT : un bloc dont les trois versions ne portent que des ENTRÉES (`'clé': 'texte',` sur une ligne, sous
// ses lignes de commentaire) est fusionné PAR CLÉ. Une clé prend la valeur du côté qui l'a changée depuis l'ancêtre
// (ajout, retrait, texte, commentaire). L'ordre est celui de la version courante ; une entrée entrante se pose derrière
// celle qu'elle suit dans sa version, après les ajouts de la version courante.
// REPLIS, le bloc restant en conflit : une clé changée différemment des deux côtés, une clé écrite deux fois, une ligne
// d'une autre forme. REPLI du fichier entier sur la fusion des imports : une clé que la fusion écrirait deux fois, toute
// exception.
import '../node-requis.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { threeWayDiff3 } from './three-way.mjs'
import { fusionnerImports } from './merge-imports.mjs'
import { segmentsDeFusion } from '../guards/lib/blocsDeFusion.mjs'

/** Repli : le bloc, ou le fichier, n'est pas admis. */
class NonAdmis extends Error {}

const COTES = /** @type {const} */ (['ours', 'base', 'theirs'])
const ENTREE = /^\s*('(?:[^'\\]|\\.)+'|"(?:[^"\\]|\\.)+"|[\w$]+): (?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"),(?:\s*\/\/.*)?\r?\n$/
const COMMENTAIRE = /^\s*(?:\/\/.*)?\r?\n$/
/** Le rang des commentaires qu'aucune entrée du bloc ne suit. */
const QUEUE = Symbol('queue')

/** Les entrées des lignes `lignes`, par clé : la ligne, sous ses commentaires. */
function entreesDe(lignes) {
  const entrees = new Map()
  let texte = ''
  for (const ligne of lignes) {
    texte += ligne
    if (COMMENTAIRE.test(ligne)) continue
    const cle = ENTREE.exec(ligne)?.[1]
    if (!cle || entrees.has(cle)) throw new NonAdmis()
    entrees.set(cle, texte)
    texte = ''
  }
  if (texte) entrees.set(QUEUE, texte)
  return entrees
}

/** Le texte d'un bloc en conflit fusionné par clé. */
function blocFusionne(bloc) {
  const [A, O, B] = COTES.map((cote) => entreesDe(bloc[cote]))
  const fusionnee = (cle) => {
    const [a, o, b] = [A.get(cle), O.get(cle), B.get(cle)]
    if (a !== b && a !== o && b !== o) throw new NonAdmis()
    return a === o ? b : a
  }
  const ordre = [...A.keys()].filter((cle) => cle !== QUEUE)
  let precedente
  for (const cle of B.keys()) {
    if (cle === QUEUE) continue
    if (!A.has(cle)) {
      let place = precedente === undefined ? 0 : ordre.indexOf(precedente) + 1
      while (place < ordre.length && !B.has(ordre[place]) && !O.has(ordre[place])) place += 1
      ordre.splice(place, 0, cle)
    }
    precedente = cle
  }
  return [...ordre, QUEUE].map((cle) => fusionnee(cle) ?? '').join('')
}

/** Lève si `texte` écrit deux fois la même clé. */
function refuserLesDoublons(texte) {
  const vues = new Set()
  for (const ligne of texte.match(/[^\n]*\n/g) ?? []) {
    const cle = ENTREE.exec(ligne)?.[1]
    if (!cle) continue
    if (vues.has(cle)) throw new NonAdmis()
    vues.add(cle)
  }
}

/** Fusion de trois versions d'une liste de mots. Retourne `{ text, conflict }`. */
export async function fusionnerCles(versions) {
  const ordinaire = await fusionnerImports(versions)
  if (!ordinaire.conflict) return ordinaire
  try {
    const { text, taille } = threeWayDiff3(versions.ours, versions.base, versions.theirs)
    const segments = segmentsDeFusion(text, taille)
    if (!segments) throw new NonAdmis()
    let resolus = 0
    const resolu = segments.map((s) => {
      if ('lignes' in s) return s
      try {
        const lignes = [blocFusionne(s)]
        resolus += 1
        return { lignes }
      } catch (e) {
        if (e instanceof NonAdmis) return s
        throw e
      }
    })
    if (!resolus) return ordinaire
    const [ours, base, theirs] = COTES.map((cote) => resolu.map((s) => ('lignes' in s ? s.lignes : s[cote]).join('')).join(''))
    const fusion = await fusionnerImports({ ...versions, ours, base, theirs })
    refuserLesDoublons(ours)
    refuserLesDoublons(theirs)
    return fusion
  } catch {
    return ordinaire
  }
}

async function main(argv) {
  const [O, A, B, P] = argv
  if (!O || !A || !B || !P) {
    process.stderr.write('merge-cles: usage — merge-cles.mjs %O %A %B %P\n')
    return 2
  }
  const res = await fusionnerCles({
    base: readFileSync(O, 'utf8'), ours: readFileSync(A, 'utf8'), theirs: readFileSync(B, 'utf8'), chemin: P,
    labels: { ours: `${P} (courant)`, base: `${P} (ancêtre)`, theirs: `${P} (entrant)` },
  })
  writeFileSync(A, res.text)
  if (res.conflict) {
    process.stderr.write(`merge-cles: ${P} — conflit résiduel : une clé changée des deux côtés, ou une ligne d'une autre forme.\n`)
    return 1
  }
  return 0
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2))
