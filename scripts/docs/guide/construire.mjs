// Guide des règles pour humains : une page HTML construite depuis l'Atlas.
//   npm run guide:construire            → dist/guide-des-regles/index.html
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { livreDuSigle, REGISTRE_LIVRES } from '../../raw/_lib.mjs'
import { parLibelle } from '../../../src/lib/ordre.mjs'
import { alternationDe } from '../../../src/lib/regex.ts'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { LIVRE_DE_COEUR, pourHumain, refsDe, sectionsDeLAtlas } from './fiches.mjs'
import { familiesDuCatalogue } from './catalogue.mjs'
import { compendiumParEdition } from './compendium.mjs'
import { phrase, tableHtml } from './html.mjs'
import { convertiEn5e, enFrancais, majuscule, titreEnFrancais } from './traduction.mjs'
import { blocsDuSujet } from './regles.mjs'
import CATALOGUE from './catalogue.json' with { type: 'json' }
import VF from './vf.json' with { type: 'json' }
import SOMMAIRE from './sommaire.json' with { type: 'json' }

export const CIBLE = 'dist/guide-des-regles/index.html'
const SQUELETTE = new URL('./page.html', import.meta.url)

const SIGLE_DU_COEUR = Object.fromEntries(Object.entries(LIVRE_DE_COEUR).map(([edition, b]) => [edition, b.abbr]))
const SIGLES_DES_COEURS = new Set(Object.values(SIGLE_DU_COEUR))
const LIVRE_DU_TITRE = new RegExp(`^(${alternationDe(REGISTRE_LIVRES.map((b) => b.abbr).filter(Boolean))}) ?: ?`)

const RENDU = {
  titre: (md) => `<h4>${phrase(md.replace(/^#+ /, ''))}</h4>`,
  table: tableHtml,
  puce: (md) => md.replace(/^\s*(?:[-*]|(\d+)\.) (.*)$/s, (_, n, t) => `<div class="li"${n ? ` data-n="${n}"` : ''}>${phrase(t)}</div>`),
  texte: (md) => `<p>${phrase(md)}</p>`,
  citation: (md) => `<p>${phrase(md)}</p>`,
}

const lePlusCite = (refs) => {
  const comptes = new Map()
  for (const { sigle } of refs) comptes.set(sigle, (comptes.get(sigle) ?? 0) + 1)
  return [...comptes].sort((a, b) => b[1] - a[1])[0]?.[0]
}

/** Les blocs d'une section prêts à lire, `{ livre, genre, texte, marque }` : le livre est celui que cite le passage, ou le précédent. */
export function passagesDe(section) {
  const coeur = SIGLE_DU_COEUR[section.coeur]
  const enVO = LIVRE_DE_COEUR[section.coeur].language === 'VO'
  const duTitre = LIVRE_DU_TITRE.exec(section.titre)?.[1]
  const parDefaut = duTitre ?? (enVO ? coeur : lePlusCite(section.blocs.flatMap((b) => refsDe(b.md))) ?? coeur)
  let livre = parDefaut
  const passages = section.blocs.map(({ genre, md, marque }) => {
    if (genre === 'titre') livre = parDefaut
    else if (!duTitre && !enVO) livre = lePlusCite(refsDe(md)) ?? livre
    const brut = pourHumain(md)
    const texte = !enVO ? brut : genre === 'titre' ? `### ${titreEnFrancais(brut.replace(/^#+ /, ''))}` : enFrancais(brut)
    return { livre, genre, texte: genre === 'texte' ? majuscule(texte) : texte, marque }
  }).filter(({ texte }) => /\p{L}/u.test(texte.replace(/⟦[^⟧]*⟧/g, '')))
  return passages.filter((p, i) => p.genre !== 'titre' || (passages[i + 1] && passages[i + 1].genre !== 'titre'))
}

const titreDe = (section) => {
  const titre = pourHumain(section.titre.replace(LIVRE_DU_TITRE, ''))
  return LIVRE_DE_COEUR[section.coeur].language === 'VO' ? titreEnFrancais(titre) : majuscule(titre)
}

const MARQUES = { redite: 1, reecrit: 2 }
/** Une section pour la page : son titre, puis ses passages `[livre, html 4e, html 5e s'il diffère, marque]`. */
function sectionDePage(section, titre = titreDe(section)) {
  const passages = passagesDe(section).map(({ livre, genre, texte, marque }) => {
    const html = RENDU[genre](texte)
    const converti = SIGLES_DES_COEURS.has(livre) ? html : RENDU[genre](convertiEn5e(texte))
    return [livre, html, converti === html ? 0 : converti, MARQUES[marque] ?? 0]
  })
  return passages.length ? [['H', titre, Number.parseInt(section.coeur, 10)], ...passages] : []
}

/** Un sujet pour la page, `[titre, passages, chapitre]` : le chapitre réunit les parties « Règle » ; un sujet sans elles, ses passages. */
const sujetDePage = (titre, sections, noms = []) => {
  const ecrites = sections.filter((s) => s.regle)
  if (!ecrites.length) return [titre, sections.flatMap((s, i) => sectionDePage(s, noms[i]))]
  const manquent = sections.filter((s) => !s.regle).map((s) => s.id)
  if (manquent.length) throw new Error(`sommaire.json : « ${titre} » est un chapitre, et ces sections n'ont pas leur « ### Règle », ${manquent.join(', ')}`)
  return [titre, [], blocsDuSujet(ecrites, phrase)]
}

/** Les chapitres de la page, `[titre, sujets, où il se range]` : ceux du sommaire, puis le reste de l'Atlas par aire. `dites` nomme
 *  les sections que le chapitre du sujet dit déjà : la page ne les répète pas. `renvois` range sous un chapitre des parties écrites
 *  ailleurs, `{ nom: 'Sujet~Partie' }`. PURE. */
export function chapitresDe(sections, sommaire) {
  const parId = new Map(sections.map((s) => [s.id, s]))
  const pris = new Set()
  const choisis = sommaire.map(({ titre, moment, listes = [], renvois = {}, sujets }) => [titre, sujets.map((sujet) => {
    const entrees = sujet.sections.map((entree) => [entree].flat())
    const prendre = (id) => {
      const section = parId.get(id)
      if (!section) throw new Error(`sommaire.json : « ${sujet.titre} » cite une section absente de l'Atlas, ${id}`)
      pris.add(id)
      return section
    }
    sujet.dites?.forEach(prendre)
    return sujetDePage(sujet.titre, entrees.map(([id]) => prendre(id)), entrees.map(([, nom]) => nom))
  }), { moment, listes, renvois: Object.entries(renvois).map(([nom, partie]) => [nom, ...partie.split('~')]) }])
  const parties = Map.groupBy(choisis.flatMap(([, sujets]) => sujets.flatMap(([titre, , blocs = []]) => blocs.map(({ t }) => `${titre}~${t}`))), (p) => p)
  const perdus = choisis.flatMap(([, , { renvois }]) => renvois.map(([, ...partie]) => partie.join('~'))).filter((p) => parties.get(p)?.length !== 1)
  if (perdus.length) throw new Error(`sommaire.json : renvoi vers une partie absente ou en double, ${perdus.join(', ')}`)
  const entames = new Set(sections.filter((s) => pris.has(s.id)).map((s) => s.domaine))
  const reste = new Map()
  for (const section of sections.filter((s) => !pris.has(s.id))) {
    const sujet = sujetDePage(titreDe(section), [section])
    if (!sujet[1].length && !sujet[2]) continue
    if (!reste.has(section.domaine)) reste.set(section.domaine, [entames.has(section.domaine) ? `${section.aire} : le reste` : section.aire, []])
    reste.get(section.domaine)[1].push(sujet)
  }
  return [...choisis, ...[...reste.values()].sort((a, b) => parLibelle(a[0], b[0]))]
}

/** La page entière. PURE. */
export function pageDuGuide(squelette, { chapitres, familles, jour }) {
  const sigles = new Set(chapitres.flatMap(([, sujets]) => sujets.flatMap(([, passages, blocs = []]) => [...passages.map(([livre]) => livre), ...blocs.flatMap((b) => b.r.flatMap((r) => r.l ?? []))])))
  for (const [, listes] of familles) for (const [, , fiches] of listes) for (const [, , , livre] of fiches) sigles.add(livre)
  const connues = new Set(familles.flatMap(([, listes]) => listes.flatMap(([, , fiches]) => fiches.map(([id]) => id))))
  const absentes = chapitres.flatMap(([, sujets]) => sujets.flatMap(([, , blocs = []]) => blocs.flatMap(({ r }) => r.flatMap(({ t }) => (t && !connues.has(t) ? [t] : [])))))
  if (absentes.length) throw new Error(`un chapitre cite une table absente du Compendium, ${absentes.join(', ')}`)
  const listes = new Set(familles.flatMap(([, siennes]) => siennes.map(([titre]) => titre)))
  const sansListe = chapitres.flatMap(([, sujets]) => sujets.flatMap(([, , blocs = []]) => blocs.flatMap(({ r }) => r.flatMap(({ v }) => (v && !listes.has(v) ? [v] : [])))))
  if (sansListe.length) throw new Error(`un chapitre cite une liste absente du catalogue, ${sansListe.join(', ')}`)
  sigles.delete('H')
  sigles.delete('')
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
