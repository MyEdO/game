// Les règles à la table : un fichier par sujet sous `regles/`, au format validé ici, puis rendues pour la page.
// Une règle dit d'où elle vient par ses réfs : elles seules donnent son édition, son supplément et ses pages.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { listerDossier } from '../../guards/lib/lister.mjs'
import { livreDuSigle, texteDuChapitre } from '../../raw/_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'
import { pageDe, refsDe } from './fiches.mjs'
import { jetDe, tableATirer } from './html.mjs'
import { convertiEn5e } from './traduction.mjs'

const DOSSIER = new URL('./regles/', import.meta.url)
const EDITIONS = ['4e', '5e']

const REF = z.string().regex(/^\p{Lu}[\p{L}\d]*(?: \p{Lu}+)? \d+ l\.\d+(?:-\d+)?$/u)
const COMMUN = {
  /** Nom stable, posé dès qu'une autre règle la remplace. */
  id: z.string().regex(/^[a-z0-9-]+$/).optional(),
  refs: z.array(REF).min(1),
  /** Un supplément qui ne vaut qu'avec un des deux livres de base. */
  seulement: z.enum(EDITIONS).optional(),
  remplace: z.array(z.string()).min(1).optional(),
}
const TEXTE = z.string().min(1)
const REGLE = z.union([
  /** Ce qu'on fait : la situation, ce qu'on lance, ce que ça donne. */
  z.strictObject({ ...COMMUN, quand: TEXTE.optional(), jet: TEXTE.optional(), effet: TEXTE }),
  /** Un bonus ou un malus, dans l'unité du livre cité : ±10 en 4e, ±1 DR en 5e. */
  z.strictObject({ ...COMMUN, quand: TEXTE, valeur: z.int() }),
  /** Une table écrite ici, sa première rangée en tête si elle n'ouvre pas par un nombre. */
  z.strictObject({ ...COMMUN, table: z.array(z.array(z.string()).min(2)).min(2) }),
  /** Une table lue au livre, lignes comprises. */
  z.strictObject({ ...COMMUN, tableDe: REF }),
])
const BLOC = z.union([
  z.strictObject({ titre: TEXTE, facon: TEXTE.optional(), etapes: z.literal(true).optional(), regles: z.array(REGLE).min(1) }),
  /** Les blocs d'un autre fichier, quand ses règles valent aussi pour ce sujet. */
  z.strictObject({ de: TEXTE }),
])
const POINTS = z.array(TEXTE).min(1)
/** Le système raconté à qui le découvre : à quoi il sert, à quelle table il va, ce qu'il demande, un exemple joué. */
const PRESENTATION = z.strictObject({
  idee: TEXTE,
  /** À quelle table il va ou non, pour un système dont on peut se passer. */
  pour: POINTS.optional(),
  contre: POINTS.optional(),
  joueurs: TEXTE,
  mj: TEXTE,
  commencer: POINTS,
  exemple: z.union([POINTS, z.strictObject({ '4e': POINTS, '5e': POINTS })]),
})
export const FICHIER = z.strictObject({ presentation: PRESENTATION.optional(), blocs: z.array(BLOC).min(1) })

const coeurDe = (sigle) => livreDuSigle(sigle)?.coeur ?? null

/** Où une règle s'applique : ses éditions, son supplément, ses pages par édition. */
function provenance({ refs, seulement }, ou) {
  const lues = refs.flatMap((r) => refsDe(r))
  const supplements = [...new Set(lues.map((r) => r.sigle).filter((s) => !coeurDe(s)))]
  if (supplements.length > 1 || (supplements.length && lues.some((r) => coeurDe(r.sigle)))) throw new Error(`${ou} : une règle vient d'un supplément ou des livres de base, pas des deux`)
  const editions = seulement ? [seulement] : supplements.length ? EDITIONS : EDITIONS.filter((e) => lues.some((r) => coeurDe(r.sigle) === e))
  const pages = lues.map(({ sigle, ch, ligne }) => {
    const page = pageDe(sigle, ch, ligne)
    if (!page) throw new Error(`${ou} : la réf ${sigle} ${ch} l.${ligne} n'a pas de page`)
    return [coeurDe(sigle) ?? sigle, page]
  })
  return { editions, livre: supplements[0] ?? 0, pages }
}

/** Les rangées d'une table du livre. */
function rangeesDe(ref) {
  const [, sigle, ch, debut, fin] = /^(.+) (\d+) l\.(\d+)-(\d+)$/.exec(ref)
  const lignes = texteDuChapitre(sigle, ch, LECTEUR_DU_DISQUE).texte.split('\n').slice(Number(debut) - 1, Number(fin))
  return lignes.filter((l) => l.includes('|') && !/^\|?[\s:|-]+$/.test(l))
    .map((l) => l.slice(l.indexOf('|') + 1).replace(/\|\s*$/, '').split('|').map((c) => c.replace(/<br>/g, ' ').replace(/\s+/g, ' ').replace(/ : /, ' : ').trim()))
    .map((cellules) => cellules.slice(0, cellules.findLastIndex(Boolean) + 1))
}

/** @typedef {(texte: string) => string} Phrase */
/** @param {string[][]} rangees @param {Phrase} phrase */
function tableHtml(rangees, phrase) {
  const html = rangees.map(([jet, ...cellules]) => [jet, ...cellules.map(phrase)])
  const aTirer = rangees.length >= 10 && tableATirer(html)
  if (aTirer) return aTirer
  const enTete = !jetDe(rangees[0][0])
  return `<div class="tw"><table>${html.map(([jet, ...cellules], i) => {
    const c = enTete && !i ? 'th' : 'td'
    return `<tr>${[phrase(jet), ...cellules].map((x) => `<${c}>${x}</${c}>`).join('')}</tr>`
  }).join('')}</table></div>`
}

/** Une règle pour la page : `h` par édition, `v` son bonus, `l` son supplément, `p` ses pages. */
function regleDePage(regle, ou, phrase) {
  const { editions, livre, pages } = provenance(regle, ou)
  const html = (texte) => (regle.table ?? regle.tableDe
    ? tableHtml((regle.table ?? rangeesDe(regle.tableDe)).map((r) => r.map(texte)), phrase)
    : 'valeur' in regle ? phrase(texte(regle.quand))
      : `${regle.quand ? `<b>${phrase(texte(regle.quand))}</b>` : ''}${regle.jet ? `<span class="jet">${phrase(texte(regle.jet))}</span>` : ''}<span>${phrase(texte(regle.effet))}</span>`)
  const lu = { '4e': (t) => t, '5e': livre ? convertiEn5e : (t) => t }
  return {
    ...(regle.id && { id: regle.id }), ...(livre && { l: livre }), ...(regle.remplace && { x: regle.remplace }),
    ...('valeur' in regle && { v: Object.fromEntries(editions.map((e) => [Number.parseInt(e, 10), livre && e === '5e' ? regle.valeur / 10 : regle.valeur])) }),
    h: Object.fromEntries(editions.map((e) => [Number.parseInt(e, 10), html(lu[e])])),
    p: pages,
  }
}

/** Les sujets écrits au format, par nom de fichier, validés. */
export const sujetsDeRegles = () => Object.fromEntries(listerDossier(fileURLToPath(DOSSIER)).map((f) => [f.replace(/\.json$/, ''), FICHIER.parse(JSON.parse(readFileSync(new URL(f, DOSSIER), 'utf8')))]))

const blocsDeFichier = (sujets, nom, phrase) => {
  if (!sujets[nom]) throw new Error(`regles/${nom}.json n'existe pas`)
  return sujets[nom].blocs.flatMap((bloc) => (bloc.de ? blocsDeFichier(sujets, bloc.de, phrase) : [{
    t: bloc.titre, ...(bloc.facon && { f: bloc.facon }), ...(bloc.etapes && { e: 1 }),
    r: bloc.regles.map((r, i) => regleDePage(r, `${nom} › ${bloc.titre} › ${i + 1}`, phrase)),
  }]))
}

/** @param {string[]} points @param {Phrase} phrase */
const pointsHtml = (points, phrase, numerotes = false) => points.map((p, i) => `<div class="li"${numerotes ? ` data-n="${i + 1}"` : ''}>${phrase(p)}</div>`).join('')

/** La présentation d'un système pour la page : son idée, puis son html par édition. PURE. @param {z.infer<typeof PRESENTATION>} p @param {Phrase} phrase */
export function presentationDe(p, phrase) {
  const { exemple } = p
  const html = (edition) => [
    `<p>${phrase(p.idee)}</p>`,
    p.pour ? `<h4>Prends-le si</h4>${pointsHtml(p.pour, phrase)}` : '',
    p.contre ? `<h4>Laisse-le si</h4>${pointsHtml(p.contre, phrase)}` : '',
    `<h4>Côté joueurs</h4><p>${phrase(p.joueurs)}</p><h4>Côté MJ</h4><p>${phrase(p.mj)}</p>`,
    `<h4>Pour commencer</h4>${pointsHtml(p.commencer, phrase, true)}`,
    `<h4>Un exemple</h4>${pointsHtml(Array.isArray(exemple) ? exemple : exemple[edition], phrase, true)}`,
  ].join('')
  return { idee: phrase(p.idee), h: Object.fromEntries(EDITIONS.map((e) => [Number.parseInt(e, 10), html(e)])) }
}

/** Les blocs d'un sujet pour la page. PURE. @param {Record<string, z.infer<typeof FICHIER>>} sujets @param {string} nom @param {Phrase} phrase */
export function blocsDuSujet(sujets, nom, phrase) {
  const blocs = blocsDeFichier(sujets, nom, phrase)
  const ids = new Set(blocs.flatMap((b) => b.r.map((r) => r.id)))
  const perdues = blocs.flatMap((b) => b.r.flatMap((r) => r.x ?? [])).filter((id) => !ids.has(id))
  if (perdues.length) throw new Error(`${nom} : remplace une règle absente, ${perdues.join(', ')}`)
  return blocs
}
