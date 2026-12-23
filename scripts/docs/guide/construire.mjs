// Guide des règles pour humains : une page HTML construite depuis l'Atlas.
//   npm run guide:construire            → dist/guide-des-regles/index.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { livreDuSigle } from '../../raw/_lib.mjs'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { sectionsDeLAtlas } from './fiches.mjs'
import { familiesDuCatalogue } from './catalogue.mjs'
import { compendiumParEdition } from './compendium.mjs'
import { phrase } from './html.mjs'
import { blocsDuSujet } from './regles.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }
import VF from './vf.json' with { type: 'json' }
import SOMMAIRE from './sommaire.json' with { type: 'json' }

export const CIBLE = 'dist/guide-des-regles/index.html'
const SQUELETTE = new URL('./page.html', import.meta.url)

/** Les chapitres de la page, `[titre, sujets, où il se range]`, chaque sujet en `[titre, ses parties « Règle »]`. `dites` nomme les
 *  sections que le chapitre du sujet dit déjà : la page ne les répète pas. `renvois` range sous un chapitre des parties écrites
 *  ailleurs, `{ nom: 'Sujet~Partie' }`. Toute section de règle de l'Atlas y est rangée ou dite. PURE. */
export function chapitresDe(sections, sommaire) {
  const parId = new Map(sections.map((s) => [s.id, s]))
  const sujetsDuSommaire = sommaire.flatMap(({ sujets }) => sujets)
  const pris = new Set(sujetsDuSommaire.flatMap((s) => [...s.sections, ...(s.dites ?? [])]))
  const refuser = (ids, motif) => { if (ids.length) throw new Error(`sommaire.json : ${motif}, ${ids.join(', ')}`) }
  refuser(sommaire.filter(({ moment }) => !moment).map(({ titre }) => titre), 'chapitre sans son « moment », la page ne l’afficherait pas')
  refuser([...pris].filter((id) => !parId.has(id)), 'section absente de l’Atlas')
  refuser(sujetsDuSommaire.flatMap((s) => s.sections).filter((id) => !parId.get(id).regle), 'section rangée sans sa « ### Règle »')
  refuser([...parId.keys()].filter((id) => !pris.has(id)), 'section de l’Atlas que le guide ne range pas (écris sa « ### Règle » et range-la dans un sujet, ou nomme-la dans les « dites » du sujet qui la dit déjà)')
  const chapitres = sommaire.map(({ titre, moment, listes = [], renvois = {}, sujets }) => [
    titre,
    sujets.map((sujet) => [sujet.titre, blocsDuSujet(sujet.sections.map((id) => parId.get(id)), phrase)]),
    { moment, listes, renvois: Object.entries(renvois).map(([nom, partie]) => [nom, ...partie.split('~')]) },
  ])
  const parties = Map.groupBy(chapitres.flatMap(([, sujets]) => sujets.flatMap(([titre, blocs]) => blocs.map(({ t }) => `${titre}~${t}`))), (p) => p)
  refuser(chapitres.flatMap(([, , { renvois }]) => renvois.map(([, ...partie]) => partie.join('~'))).filter((p) => parties.get(p)?.length !== 1), 'renvoi vers une partie absente ou en double')
  return chapitres
}

/** La page entière. PURE. */
export function pageDuGuide(squelette, { chapitres, familles, jour }) {
  const passages = chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r)))
  const fiches = familles.flatMap(([, listes]) => listes.flatMap(([, , siennes]) => siennes))
  const connues = new Set(fiches.map(([id]) => id))
  const absentes = passages.flatMap(({ t }) => (t && !connues.has(t) ? [t] : []))
  if (absentes.length) throw new Error(`un chapitre cite une table absente du Compendium, ${absentes.join(', ')}`)
  const listes = new Set(familles.flatMap(([, siennes]) => siennes.map(([titre]) => titre)))
  const sansListe = passages.flatMap(({ v }) => (v && !listes.has(v) ? [v] : []))
  if (sansListe.length) throw new Error(`un chapitre cite une liste absente du catalogue, ${sansListe.join(', ')}`)
  const sigles = new Set([...passages.map(({ l }) => l), ...fiches.map(([, , , livre]) => livre)].filter(Boolean))
  const noms = tableTotale([...sigles], (sigle) => livreDuSigle(sigle)?.label ?? sigle)
  const donnees = JSON.stringify({ chapitres, familles, noms, jour }).replaceAll('<', '\\u003c').replace(/ (?=[:;?!»%])|(?<=«) |(?<=\d) (?=\d{3}\b|(?:CO|DR|pistoles?|sous|mètres?)\b)|(?<=\b(?:Bronze|Argent|Or)) (?=\d)/g, '\u00a0').replace(/(?<=[\s(])–(?=\d)/g, '−')
  return squelette.replace('__DONNEES__', () => donnees)
}

if (import.meta.main) {
  const familles = familiesDuCatalogue(await compendiumParEdition(), CATALOGUE, VF)
  const chapitres = chapitresDe(sectionsDeLAtlas(), SOMMAIRE)
  mkdirSync(dirname(CIBLE), { recursive: true })
  writeFileSync(CIBLE, pageDuGuide(readFileSync(SQUELETTE, 'utf8'), { chapitres, familles, jour: new Date().toISOString().slice(0, 10) }))
  console.log(`${CIBLE} : ${chapitres.reduce((n, [, sujets]) => n + sujets.length, 0)} sujets, ${familles.reduce((n, [, listes]) => n + listes.reduce((m, [, , fiches]) => m + fiches.length, 0), 0)} fiches`)
  process.exit(0) // le chargeur de Vite garde le processus ouvert
}
