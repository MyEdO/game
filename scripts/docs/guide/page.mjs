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

/** Les chapitres de la page, `[titre, sujets, ses listes du catalogue]`, chaque sujet en `[titre, ses parties « Règle », ses renvois, la liste du catalogue qui le finit, son titre
 *  dans l'édition qui le nomme autrement (« en4e », « en5e »)]`. `dites`
 *  nomme les sections que le chapitre du sujet dit déjà : la page ne les répète pas. `renvois` ouvre, sous une rubrique du sujet, un autre
 *  sujet ou une de ses parties, `{ rubrique: { nom: 'Sujet~Partie' } }` ; `voir` y mène en fin de page, `['Sujet~Partie']` quand il a sa place ailleurs. Une section qui parle de plusieurs sujets se range par rubrique,
 *  `4e/x#section~Rubrique`. Toute section de règle de l'Atlas y est rangée ou dite, et toutes ses rubriques avec elle. Le `lecteur` donne les
 *  pages et les tables des livres, `donnees` les cellules « = » d'une table. */
export function chapitresDe(sections, sommaire, lecteur, donnees) {
  const parId = new Map(sections.map((s) => [s.id, s]))
  const sujetsDuSommaire = sommaire.flatMap(({ sujets }) => sujets)
  const rangees = sujetsDuSommaire.flatMap((s) => s.sections)
  const pris = new Set([...rangees.map((ou) => ou.split('~')[0]), ...sujetsDuSommaire.flatMap((s) => s.dites ?? [])])
  const refuser = (ids, motif) => { if (ids.length) throw new Error(`sommaire.json : ${motif}, ${ids.join(', ')}`) }
  refuser([...pris].filter((id) => !parId.has(id)), 'section absente de l’Atlas')
  refuser(rangees.filter((ou) => !parId.get(ou.split('~')[0]).regle), 'section rangée sans sa « ### Règle »')
  refuser(rangees.filter((ou) => ou.includes('~') && !laRegleDe(parId, ou).regle), 'rubrique absente de sa section')
  refuser([...parId.keys()].filter((id) => !pris.has(id)), 'section de l’Atlas que le guide ne range pas (écris sa « ### Règle » et range-la dans un sujet, ou nomme-la dans les « dites » du sujet qui la dit déjà ; `.claude/rules/guide-des-regles.md`)')
  const placees = new Set(rangees)
  refuser([...Map.groupBy(rangees, (ou) => ou)].filter(([, fois]) => fois.length > 1).map(([ou]) => ou), 'section rangée dans deux sujets (range-la dans un seul, et nomme-le dans le « voir » de l’autre)')
  refuser([...new Set(rangees.map((ou) => ou.split('~')[0]))].filter((id) => !placees.has(id)).flatMap((id) => rubriquesDe(parId.get(id).regle).map(([rubrique]) => `${id}~${rubrique}`)).filter((ou) => !placees.has(ou)), 'rubrique que le guide ne range pas')
  const chapitres = sommaire.map(({ titre, listes = [], sujets }) => [
    titre,
    sujets.map((sujet) => [
      sujet.titre,
      blocsDuSujet(sujet.sections.map((ou) => laRegleDe(parId, ou)), phrase, lecteur, donnees),
      [
        ...Object.entries(sujet.renvois ?? {}).map(([rubrique, siens]) => [rubrique, Object.entries(siens).map(([nom, ou]) => [nom, ...ou.split('~')])]),
        ...(sujet.voir ? [['Voir aussi', sujet.voir.map((ou) => [ou.split('~').at(-1), ...ou.split('~')])]] : []),
      ],
      ...(sujet.en4e || sujet.en5e ? [sujet.liste, { 4: sujet.en4e, 5: sujet.en5e }] : sujet.liste ? [sujet.liste] : []),
    ]),
    listes,
  ])
  const passages = chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r)))
  const nommes = new Set(passages.map(({ id }) => id))
  refuser(passages.flatMap(({ x = [] }) => x).filter((id) => !nommes.has(id)), 'remplace un passage absent')
  const places = Map.groupBy(chapitres.flatMap(([, sujets]) => sujets.flatMap(([titre, blocs]) => [titre, ...blocs.map(({ t }) => `${titre}~${t}`)])), (p) => p)
  const vises = Map.groupBy(sujetsDuSommaire.flatMap(({ renvois = {} }) => Object.values(renvois).flatMap(Object.values)), (p) => p)
  refuser([...vises.keys(), ...sujetsDuSommaire.flatMap(({ voir = [] }) => voir)].filter((p) => places.get(p)?.length !== 1), 'renvoi vers une partie absente ou en double')
  refuser([...vises].filter(([, fois]) => fois.length > 1).map(([p]) => p), 'deux renvois mènent au même endroit')
  return chapitres
}

const sansArticle = (titre) => plat(titre).replace(/^(?:les?|la) |^l['’]/, '')
/** Chaque chose n'a qu'une place : un nom pour un chapitre, un sujet ou une liste ; une liste sous un seul chapitre, ou ouverte par un seul
 *  sujet, ou « lue », quand les sujets disent déjà ses fiches. */
function refuserLesDoublons(chapitres, listes) {
  const refuser = (noms, motif) => { if (noms.length) throw new Error(`${motif}, ${noms.join(', ')}`) }
  const ouvertes = chapitres.flatMap(([, sujets, siennes]) => [...siennes, ...sujets.flatMap(([, , , liste]) => liste ?? [])])
  refuser(ouvertes.filter((titre) => !listes.some((l) => l[0] === titre && !l[3])), 'une liste ouverte est absente du catalogue ou déjà lue')
  refuser(listes.filter(([titre, , , lue]) => !lue && !ouvertes.includes(titre)).map(([titre]) => titre), 'catalogue.json : une liste que rien n’ouvre')
  const deux = (vus) => [...Map.groupBy(vus, sansArticle).values()].filter((n) => n.length > 1).map(([titre]) => titre)
  refuser(deux(ouvertes), 'une liste est ouverte deux fois')
  refuser(deux(chapitres.flatMap(([titre, sujets, siennes]) => [titre, ...sujets.map(([t]) => t), ...siennes])), 'sommaire.json : deux places portent le même nom')
}

/** La page entière ; `motsDeJoueur` donne aux sujets et à leurs parties les autres mots qu'un joueur cherche, `synonymes` les
 *  mots qui se cherchent l'un pour l'autre partout. PURE. */
export function pageDuGuide(squelette, { chapitres, listes, motsDeJoueur, synonymes, jour, version }) {
  const passages = chapitres.flatMap(([, sujets]) => sujets.flatMap(([, blocs]) => blocs.flatMap(({ r }) => r)))
  const fiches = listes.flatMap(([, , siennes]) => siennes)
  const connues = new Set(fiches.map(([id]) => id))
  const absentes = passages.flatMap(({ t }) => (t && !connues.has(t) ? [t] : []))
  if (absentes.length) throw new Error(`un chapitre cite une table absente du Compendium, ${absentes.join(', ')}`)
  refuserLesDoublons(chapitres, listes)
  const places = new Set(chapitres.flatMap(([, sujets]) => sujets.flatMap(([titre, blocs]) => [titre, ...blocs.map(({ t }) => `${titre}~${t}`)])))
  const perdus = Object.keys(motsDeJoueur).filter((place) => !places.has(place))
  if (perdus.length) throw new Error(`mots-de-joueur.json : place absente du guide, ${perdus.join(', ')}`)
  const sigles = new Set([...passages.map(({ l }) => l), ...fiches.map(([, , , livre]) => livre)].filter(Boolean))
  const noms = tableTotale([...sigles], (sigle) => REGISTRE_LIVRES.find((b) => b.abbr === sigle)?.label ?? sigle)
  const donnees = JSON.stringify({ chapitres, listes, noms, motsDeJoueur, synonymes, jour, version }).replaceAll('<', '\\u003c').replace(/ (?=[:;?!»%])|(?<=«) |(?<=\d) (?=\d{3}\b|(?:CO|DR|pistoles?|sous|mètres?)\b)|(?<=\b(?:Bronze|Argent|Or)) (?=\d)/g, '\u00a0').replace(/(?<=[\s(])–(?=\d)/g, '−').replace(/(?<=\)|\d[dD]\d+)((?:\\u003c\/b>)?) milles\b/g, '$1 × 1,6 km').replace(/\b1 mille\b/g, '1,6 km').replace(/(?<![\d,.])1 mètres\b/g, '1 mètre')
  return squelette.replace('__DONNEES__', () => donnees)
}
