// Les termes de jeu en français pour une fiche dont le livre de cœur est en VO, et la conversion d'une règle 4e vers la 5e.
// Le nom d'une entrée du catalogue vient des données ; `termes.json` porte les mots de règle qui n'ont pas d'entrée.
import { readText } from '../../raw/_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'
import { alternationDe } from '../../../src/lib/regex.ts'
import { LIVRE_DE_COEUR } from './fiches.mjs'
import MOTS from './termes.json' with { type: 'json' }

const DONNEES = 'src/data'
const CATALOGUES = ['etats', 'talents', 'qualities', 'psychology', 'traits', 'skills', 'symptoms', 'maladies']
const LIVRE_VO = Object.values(LIVRE_DE_COEUR).find((b) => b.language === 'VO')

const sansParenthese = (nom) => nom.replace(/\*/g, '').replace(/ \(.*$/, '').trim()

/** Le titre imprimé d'une adresse du livre de cœur en VO. */
function titreVO({ ch, parts }) {
  const { sec, secOcc = 1 } = parts?.[0] ?? {}
  return LECTEUR_DU_DISQUE.lire(LIVRE_VO.id, ch)?.sections.find((s) => s.slug === sec && s.occ === secOcc)?.title
}

/** Titre VO → nom français, pour chaque entrée du catalogue que le cœur en VO décrit. */
function termesDuCatalogue() {
  const termes = {}
  for (const nom of CATALOGUES) {
    for (const { label, descRef, variants = [] } of JSON.parse(readText(`${DONNEES}/${nom}.json`))) {
      const vo = [descRef, variants.find((v) => v.when?.coeur === LIVRE_VO.coeur)?.descRef].find((d) => d?.book === LIVRE_VO.id)
      const titre = vo && titreVO(vo)
      if (titre) termes[sansParenthese(titre)] ??= sansParenthese(label)
    }
  }
  return termes
}

const { competences: COMPETENCES, difficultes: DIFFICULTES } = MOTS
/** Tous les termes : ceux du catalogue, puis ceux de `termes.json`, qui l'emportent ; `null` y laisse un mot en VO. */
export const TERMES = Object.fromEntries(Object.entries({ ...termesDuCatalogue(), ...COMPETENCES, ...DIFFICULTES, ...MOTS.termes }).filter(([, fr]) => fr))

const TERME = new RegExp(`(?<![\\w-])(?:${alternationDe(Object.keys(TERMES))})(?![\\w-])`, 'g')

const GRAS = '\\**'
/** « Challenging (+0 SL) Opposed Ride Test » : la difficulté, l'opposition, la Compétence et sa spécialité, puis Test. */
const TEST = new RegExp(
  `(?:\\b([ldLD])['’])?${GRAS}(?:(${alternationDe(Object.keys(DIFFICULTES))})(?: \\(([^()]*?) ?SL\\))?${GRAS} )?${GRAS}(?:(Opposed|Extended) )?${GRAS}(${alternationDe(Object.keys(COMPETENCES))})(?: \\(([^()]+)\\))?${GRAS} ${GRAS}(Tests?)${GRAS}(?![\\w-])`, 'g')
const COMPETENCE = `(?:${alternationDe(Object.keys(COMPETENCES))})(?: \\([^()]+\\))?`
/** « Opposed Stealth/Perception Test », « Dodge ou Perform (Acrobatics) Test » : deux Compétences pour un Test. */
const TEST_A_DEUX = new RegExp(`(Opposed )?${GRAS}(${COMPETENCE})(?:(/)| (ou|et) )(${COMPETENCE}) (Tests?)(?![\\w-])`, 'g')
const competenceEnFrancais = (vo) => vo.replace(/^[^(]+?(?= \(|$)/, (nom) => COMPETENCES[nom])
const testADeux = (_, oppose, a, face, lien, b, test) =>
  `${test}${oppose ? ` ${MOTS.termes.Opposed}${test === 'Tests' ? 's' : ''}` : ''} ${de(competenceEnFrancais(a))} ${face ? 'contre' : lien} ${face ? competenceEnFrancais(b) : de(competenceEnFrancais(b))}`

const ARTICLES = { l: 'le ', d: 'de ', L: 'Le ', D: 'De ' }

const de = (mot) => (/^[AEÉIOU]/.test(mot) ? `d’${mot}` : `de ${mot}`)

function testEnFrancais(vo, article, difficulte, dr, forme, competence, specialite, test) {
  const pluriel = test === 'Tests'
  const mots = [
    test, forme && MOTS.termes[forme] + (pluriel ? 's' : ''), de(COMPETENCES[competence]), specialite && `(${specialite})`,
    difficulte && DIFFICULTES[difficulte], dr && `(${dr} DR)`,
  ].filter(Boolean).join(' ')
  const marques = vo.split('**').length - 1
  const ouvert = marques % 2 === 0 ? marques > 0 : /^(?:[ldLD]['’])?\*\*/.test(vo)
  const ferme = marques % 2 === 0 ? marques > 0 : !ouvert
  return `${ARTICLES[article] ?? ''}${ouvert ? '**' : ''}${mots}${ferme ? '**' : ''}`
}

/** Élisions que le remplacement d'un mot par un autre laisse à faire ou à défaire. */
const VOYELLE = '(\\**)(?=[AÉE][a-zé])'
const CONSONNE = '(\\**)(?=[BCDFGJKLMNPRSTVbcdfgjklmnpqrstv][a-zé])'
const ELISIONS = [
  [new RegExp(`(?<!\\p{L})([Ll])[ea] ${VOYELLE}`, 'gu'), '$1’$2'],
  [new RegExp(`(?<!\\p{L})([Dd])u ${VOYELLE}`, 'gu'), '$1e l’$2'],
  [new RegExp(`(?<!\\p{L})([Dd]|[Qq]u)e ${VOYELLE}`, 'gu'), '$1’$2'],
  [new RegExp(`(?<!\\p{L})au ${VOYELLE}`, 'gu'), 'à l’$1'],
  [new RegExp(`(?<!\\p{L})([LlDd])['’]${CONSONNE}`, 'gu'), '$1e $2'],
  [/(?<!\p{L})([Dd])e le (?=[*«]*\p{Lu})/gu, '$1u '],
  [/(?<!\p{L})([Dd])e les (?=[*«]*\p{Lu})/gu, '$1es '],
  [/(?<!\p{L})([àÀ]) le (?=[*«]*\p{Lu})/gu, (_, a) => (a === 'à' ? 'au ' : 'Au ')],
  [/(?<!\p{L})([àÀ]) les (?=[*«]*\p{Lu})/gu, (_, a) => (a === 'à' ? 'aux ' : 'Aux ')],
  [/(?<![\d+−–-])1 (\**)Dégâts/g, '1 $1Dégât'],
]

/** Un renvoi du livre à lui-même, « (page 163) » ou « (pages 173–176) ». */
const PAGES_DU_LIVRE = /\(pages? (\d+(?:[–-]\d+)?)\)/g

/** Un texte de fiche dont les termes de jeu VO passent en français. PURE. */
export function enFrancais(md) {
  const termes = md.replace(TEST_A_DEUX, testADeux).replace(TEST, testEnFrancais).replace(TERME, (mot) => TERMES[mot])
  return ELISIONS.reduce((t, [motif, par]) => t.replace(motif, par), termes).replace(PAGES_DU_LIVRE, `⟦${LIVRE_VO.coeur} p. $1⟧`)
}

/** Un texte dont la première lettre est une capitale. PURE. */
export const majuscule = (texte) => texte.replace(/^([^\p{L}⟦]*)(\p{L})/u, (_, avant, lettre) => avant + lettre.toUpperCase())

/** Le titre d'une fiche dont le livre de cœur est en VO : « Prone — à terre » donne son nom français. PURE. */
export const titreEnFrancais = (titre) => majuscule(enFrancais(titre.replace(/^[^—]*[A-Za-z][^—]* — /, '')))

/** La part de mots anglais d'un texte : ce qui reste d'une citation dans une synthèse. PURE. */
const MOT_ANGLAIS = /(?<!\p{L})(?:the|of|and|your|you|with|when|from|that|this|if|is|are|for|their|any|must|may|which)(?!\p{L})/giu
export const motsAnglais = (texte) => (texte.match(MOT_ANGLAIS) ?? []).length

const AVANTAGE = [
  [/([ldLD]|[Qq]u)['’]Avantages?\b/g, '$1’Élan'],
  [/\b(?:[Uu]n|\+1) Avantage\b/g, 'l’Élan'],
  [/\b(?:[Ss]es|[Ss]on) Avantages?\b/g, 'son Élan'],
  [/\b(?:[Ll]eurs?) Avantages?\b/g, 'leur Élan'],
  [/\b(?:[Dd]es|[Ll]es) Avantages?\b/g, 'l’Élan'],
  [/(?<!\d ?\**|\bpar )\bAvantages?\b/g, 'Élan'],
]
/** Ce que la 5e n'a plus : la Résilience se lit Destin, la Détermination se lit Chance. CRB 116 l.33-35. */
const RESERVES = [
  [/(Destin|Chance) ou (?:de |la |sa |ta )?(?:Résilience|Détermination)(?!\p{L})/gu, '$1'],
  [/(Points? de )Résilience(?!\p{L})/gu, '$1Destin'],
  [/(Points? de )Détermination(?!\p{L})/gu, '$1Chance'],
]
const CARACTERISTIQUE = "(?:Capacité de (?:Combat|Tir)|Force(?: Mentale)?|Endurance|Initiative|Agilité|Dextérité|Intelligence|Sociabilité|Mouvement|CC|CT|Dex|Soc|Int|FM)(?!\\p{L})"
/** Ce qu'un ±10 change sans être la Difficulté d'un Test : une Caractéristique, des Dégâts, un compte, le jet d'une table. */
const HORS_TEST = new RegExp(`^ ?(?:(?:à l'|à la|au|aux|en|de|d['’]) ?)?(?:${CARACTERISTIQUE}|Dégâts?|Blessures?|Points?|Moral|Humeur|mètres|m(?!\\p{L})|CO|DR|%|(?:lancer|jet)(?: sur l| :| de Blessure)|résultat)`, 'u')
const MODIFICATEUR = /(?<![\d%] ?)([+−–-])\s?(\d)0(?![\d%])/g
/** La colonne d'une table qui compte autre chose qu'un Test. */
const COLONNE_HORS_TEST = /^\W*(?:Dégâts|NI\b|Humeur|Portée|Prix|Coût|Enc\b|Blessures)/

/** @param {string} texte @param {boolean} [difficulteSeule] */
const enDR = (texte, difficulteSeule) => {
  const difficulte = texte.replace(/\(([+−–-])(\d)0\)/g, '($1$2 DR)').replace(/\(\+0\)/g, '(+0 DR)')
  const dr = difficulteSeule ? difficulte
    : difficulte.replace(MODIFICATEUR, (lu, signe, n, place) => (HORS_TEST.test(difficulte.slice(place + lu.length)) ? lu : `${signe}${n} DR`))
  const reserves = RESERVES.reduce((t, [motif, par]) => t.replace(motif, par), dr)
  return /groupe/i.test(reserves) ? reserves : AVANTAGE.reduce((t, [motif, par]) => t.replace(motif, par), reserves)
}
/** La table entière compte un poids, dit par sa première colonne. */
const TABLE_HORS_TEST = /^\W*Enc(?:ombrement)?\b/
/** Les rangées d'une table 4e lues en 5e, colonne par colonne. PURE. @param {string[][]} rangees */
export const rangeesEn5e = (rangees) => {
  const entiere = TABLE_HORS_TEST.test(rangees[0].find((c) => c.trim()) ?? '')
  return rangees.map((r) => r.map((c, i) => enDR(c, entiere || /1?d100/i.test(c) || COLONNE_HORS_TEST.test(rangees[0][i] ?? ''))))
}
/** Une règle 4e lue en 5e : la Difficulté d'un Test compte en DR, ±10 devient ±1 DR ; l'Avantage devient l'Élan, sauf celui de
 *  groupe ou compté en points ; Résilience et Détermination deviennent Destin et Chance. CRB 116 l.3-36. PURE. */
export const convertiEn5e = (md) => {
  const tirage = /1?d100/i.test(md)
  return md.split(/((?:^\|.*(?:\n|$))+)/m).map((bloc) => (bloc.startsWith('|') && !tirage
    ? rangeesEn5e(bloc.split('\n').map((l) => l.split('|'))).map((r) => r.join('|')).join('\n')
    : enDR(bloc, tirage))).join('')
}
