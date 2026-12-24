// Les chapitres et la page du guide des règles, en valeurs : `construire.mjs` seul écrit.
import { REGISTRE_LIVRES } from '../../raw/_lib.mjs'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { plat } from './catalogue.mjs'
import { phrase } from './html.mjs'
import { blocsDuSujet } from './regles.mjs'

/** Les parties d'une « Règle », chacune avec sa rubrique. */
const rubriquesDe = (regle) => regle.split(/^(?=#### )/m).filter((p) => p.startsWith('#### ')).map((p) => [/^#### (?:(.+?) › )?/.exec(p)[1] ?? '', p])

/** La section `id`, bornée à sa rubrique quand le sommaire en nomme une, `id~Rubrique`. */
function laRegleDe(parId, ou) {
  const [id, voulue] = ou.split('~')
  const section = parId.get(id)
  return voulue === undefined ? section : { ...section, regle: rubriquesDe(section.regle).filter(([rubrique]) => rubrique === voulue).map(([, partie]) => partie).join('') }
}

/** Les chapitres de la page, `[titre, sujets, où il se range]`, chaque sujet en `[titre, ses parties « Règle »]`. `dites` nomme les
 *  sections que le chapitre du sujet dit déjà : la page ne les répète pas. `renvois` range sous un chapitre des parties écrites
 *  ailleurs, `{ nom: 'Sujet~Partie' }`. Une section qui parle de plusieurs sujets se range par rubrique, `4e/x#section~Rubrique`.
 *  Toute section de règle de l'Atlas y est rangée ou dite, et toutes ses rubriques avec elle. Le `lecteur` donne les pages et les tables des livres. */
export function chapitresDe(sections, sommaire, lecteur) {
  const parId = new Map(sections.map((s) => [s.id, s]))
  const sujetsDuSommaire = sommaire.flatMap(({ sujets }) => sujets)
  const rangees = sujetsDuSommaire.flatMap((s) => s.sections)
  const pris = new Set([...rangees.map((ou) => ou.split('~')[0]), ...sujetsDuSommaire.flatMap((s) => s.dites ?? [])])
  const refuser = (ids, motif) => { if (ids.length) throw new Error(`sommaire.json : ${motif}, ${ids.join(', ')}`) }
  refuser(sommaire.filter(({ moment }) => !moment).map(({ titre }) => titre), 'chapitre sans son « moment », la page ne l’afficherait pas')
  refuser([...pris].filter((id) => !parId.has(id)), 'section absente de l’Atlas')
  refuser(rangees.filter((ou) => !parId.get(ou.split('~')[0]).regle), 'section rangée sans sa « ### Règle »')
  refuser(rangees.filter((ou) => ou.includes('~') && !laRegleDe(parId, ou).regle), 'rubrique absente de sa section')
  refuser([...parId.keys()].filter((id) => !pris.has(id)), 'section de l’Atlas que le guide ne range pas (écris sa « ### Règle » et range-la dans un sujet, ou nomme-la dans les « dites » du sujet qui la dit déjà)')
  const placees = new Set(rangees)
  refuser([...new Set(rangees.map((ou) => ou.split('~')[0]))].filter((id) => !placees.has(id)).flatMap((id) => rubriquesDe(parId.get(id).regle).map(([rubrique]) => `${id}~${rubrique}`)).filter((ou) => !placees.has(ou)), 'rubrique que le guide ne range pas')
  const chapitres = sommaire.map(({ titre, moment, renvois = {}, sujets }) => [
    titre,
    sujets.map((sujet) => [sujet.titre, blocsDuSujet(sujet.sections.map((ou) => laRegleDe(parId, ou)), phrase, lecteur)]),
    { moment, renvois: Object.entries(renvois).map(([nom, partie]) => [nom, ...partie.split('~')]) },
  ])
  const parties = Map.groupBy(chapitres.flatMap(([, sujets]) => sujets.flatMap(([titre, blocs]) => blocs.map(({ t }) => `${titre}~${t}`))), (p) => p)
  refuser(chapitres.flatMap(([, , { renvois }]) => renvois.map(([, ...partie]) => partie.join('~'))).filter((p) => parties.get(p)?.length !== 1), 'renvoi vers une partie absente ou en double')
  return chapitres
}

const sansArticle = (titre) => plat(titre).replace(/^(?:les?|la) |^l['’]/, '')
/** Un nom n'a qu'une ligne à l'accueil. Une liste au nom d'un chapitre ou d'un sujet n'y a donc pas la sienne : ou bien ce chapitre lit ses
 *  fiches (« lues »), ou bien il l'ouvre par « Liste : … ». */
function listesDesChapitres(chapitres, familles) {
  const refuser = (noms, motif) => { if (noms.length) throw new Error(`${motif}, ${noms.join(', ')}`) }
  const places = Map.groupBy(chapitres.flatMap(([titre, sujets]) => [{ titre, sujets }, ...sujets.map((s) => ({ titre: s[0], sujets: [s] }))]), ({ titre }) => sansArticle(titre))
  refuser([...places.values()].filter((p) => p.length > 1).map(([{ titre }]) => titre), 'sommaire.json : deux chapitres ou sujets portent le même nom')
  const homonymes = familles.flatMap(([, listes]) => listes).flatMap(([titre, , fiches]) => (places.get(sansArticle(titre)) ?? []).map(({ sujets }) => {
    const passages = sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r))
    const noms = new Set(sujets.map(([nom]) => plat(nom)))
    return { titre, lue: fiches.some(([cle, nom]) => noms.has(plat(nom)) || passages.some(({ t }) => t === cle)), ouverte: passages.some(({ v }) => v === titre) }
  }))
  refuser(homonymes.filter(({ lue, ouverte }) => lue === ouverte).map(({ titre }) => titre), 'une liste du catalogue porte le nom d’un chapitre qui doit lire ses fiches ou l’ouvrir par « Liste : … », pas les deux')
  return { lues: homonymes.filter(({ lue }) => lue).map(({ titre }) => titre), ouvertes: homonymes.filter(({ ouverte }) => ouverte).map(({ titre }) => titre) }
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
  const noms = tableTotale([...sigles], (sigle) => REGISTRE_LIVRES.find((b) => b.abbr === sigle)?.label ?? sigle)
  const donnees = JSON.stringify({ chapitres, familles, ...listesDesChapitres(chapitres, familles), noms, jour }).replaceAll('<', '\\u003c').replace(/ (?=[:;?!»%])|(?<=«) |(?<=\d) (?=\d{3}\b|(?:CO|DR|pistoles?|sous|mètres?)\b)|(?<=\b(?:Bronze|Argent|Or)) (?=\d)/g, '\u00a0').replace(/(?<=[\s(])–(?=\d)/g, '−')
  return squelette.replace('__DONNEES__', () => donnees)
}
