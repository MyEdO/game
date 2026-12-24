// Les termes de jeu en français pour une fiche dont le livre de cœur est en VO, et la conversion d'une règle 4e vers la 5e.
// Le nom d'une entrée du catalogue vient des données ; `termes.json` porte les mots de règle qui n'ont pas d'entrée.
import { alternationDe } from '../../../src/lib/regex.ts'
import { LIVRE_DE_COEUR } from './fiches.mjs'
import MOTS from './termes.json' with { type: 'json' }

export const LIVRE_VO = Object.values(LIVRE_DE_COEUR).find((b) => b.language === 'VO')

const { competences: COMPETENCES, difficultes: DIFFICULTES } = MOTS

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

/** Ce qui passe en français les termes de jeu VO d'un texte de fiche : ceux du `catalogue`, puis ceux de `termes.json`, qui
 *  l'emportent ; `null` y laisse un mot en VO. PURE. @param {Record<string, string>} [catalogue] */
export function traducteurDe(catalogue = {}) {
  const termes = Object.fromEntries(Object.entries({ ...catalogue, ...COMPETENCES, ...DIFFICULTES, ...MOTS.termes }).filter(([, fr]) => fr))
  const motif = new RegExp(`(?<![\\w-])(?:${alternationDe(Object.keys(termes))})(?![\\w-])`, 'g')
  return (/** @type {string} */ md) => {
    const lus = md.replace(TEST_A_DEUX, testADeux).replace(TEST, testEnFrancais).replace(motif, (mot) => termes[mot])
    return ELISIONS.reduce((t, [m, par]) => t.replace(m, par), lus)
  }
}

/** La part de mots anglais d'un texte : ce qui reste d'une citation dans une synthèse. PURE. */
const MOT_ANGLAIS = /(?<!\p{L})(?:the|of|and|your|you|with|when|from|that|this|if|is|are|for|their|any|must|may|which)(?!\p{L})/giu
export const motsAnglais = (texte) => (texte.match(MOT_ANGLAIS) ?? []).length

const AVANTAGE = [
  [/([ldLD]|[Qq]u)['’]Avantages?\b/g, '$1’Élan'],
  [/\b(?:[Uu]n|deux|trois) Avantages?\b|(?:\+ ?)?(?<!\d)\d+ \**Avantages?\b(?: (?:de plus|supplémentaires?))?/g, 'l’Élan'],
  [/\b(?:[Ss]es|[Ss]on) Avantages?\b/g, 'son Élan'],
  [/\b(?:[Ll]eurs?) Avantages?\b/g, 'leur Élan'],
  [/\b(?:[Dd]es|[Ll]es) Avantages?\b/g, 'l’Élan'],
  [/(?<!\bpar )\bAvantages?\b/g, 'Élan'],
]
/** Ce que la 5e n'a plus : la Résilience se lit Destin, la Détermination se lit Chance. CRB 116 l.33-35. */
const RESERVES = [
  [/(Destin|Chance)( ou|,| et) (?:de |toute |la |sa |ta )*(?:Résilience|Détermination)(?!\p{L})/gu, '$1'],
  [/(?<!\p{L})([Ll])a (?:Résilience)(?!\p{L})/gu, '$1e Destin'],
  [/(?<!\p{L})([Ss]|[Tt])a Résilience(?!\p{L})/gu, '$1on Destin'],
  [/de le Destin/g, 'du Destin'],
  [/(?<!\p{L})Résilience(?!\p{L})/gu, 'Destin'],
  [/(?<!\p{L})Détermination(?!\p{L}| inébranlable)/gu, 'Chance'],
]
/** Ce qu'un ±10 change sans être la Difficulté d'un Test : une Caractéristique, des Dégâts, un compte, le jet d'une table. */
const COMPTE = "(?:Capacité de (?:Combat|Tir)|Force(?: Mentale)?|Endurance|Initiative|Agilité|Dextérité|Intelligence|Sociabilité|Mouvement|CC|CT|Dex|Soc|Int|FM|Ag|F|E|I|M|[Cc]aractéristiques?|[Dd]égâts?|Blessures?|BF)(?!\\p{L})"
const LIAISON = "(?:(?:à|en|de|aux?|sur|d['’]|l['’]|la|les?|leurs?|ses|son|sa|tes|ton|ta|vos|votre|ces) ?)*(?:score (?:initial )?d(?:e |['’]))?"
/** Le mot « Test » décide, ou ce qu'on tente. */
const D_UN_TEST = /^(?! ?%)[^.;]{0,12}\bTests?\b|^ ?(?:pour(?! chaque)|contre|aux tentatives)(?!\p{L})/u
const COMPTE_APRES = new RegExp(`^(?: ?(?:à|ou) [+−–-]\\d+)? ?${LIAISON}(?:${COMPTE}|Points?|Moral|Humeur|mètres|m(?!\\p{L})|CO|DR|%|score de combat|Tableau|tirage|(?:lancer|jet)(?: sur l| :| de (?:Blessure|sévérité))|résultat)|^ pour chaque|^ par Caractéristique`, 'u')
/** « Endurance −20 », « votre Force augmente de +10 », « un lancer de dés de +10 » : ce qui change est dit avant, sans autre bonus entre les deux. */
const COMPTE_AVANT = new RegExp(`(?:(?<!\\p{L}|Bonus d(?:e |['’]))(?:${COMPTE}|[Vv]aleur|Arme|Souffle|Cornes|lancer de dés|Coups Critiques))(?:(?!\\bTests?\\b)[^.;(]){0,50}$`, 'u')
const SIGNE = /[+−–-]\s?\d+/
const MODIFICATEUR = /(?<![\d%] ?)([+−–-])\s?(\d)0(?![\d%])/g

/** Un ±5 n'a pas de DR : il se compte sur ce qu'on teste. */
const CINQ = /((?<!\d)[+−–-]\s?5) (?:à (?:tous )?(?:les|vos|tes|ses|leurs) |aux |à ses )Tests (?:de |d['’])(?=\p{Lu})/gu

/** La phrase où se lit un ±10, avant et après lui, sans sa mise en forme. */
const autour = (texte, debut, fin) => [texte.slice(0, debut).split(/[.;!?](?=\s)|\n/).at(-1), texte.slice(fin)].map((t) => t.replaceAll('*', ''))
const horsTest = (avant, apres) => !D_UN_TEST.test(apres)
  && (COMPTE_APRES.test(apres) || (!/\bTests? (?:de |d['’])[^,]*$/.test(avant) && COMPTE_AVANT.test(avant.split(SIGNE).at(-1))))

/** @param {string} texte @param {string} [sujet] ce que le texte chiffre : le titre de sa colonne ou de son en-tête @param {boolean} [difficulteSeule] */
const enDR = (texte, sujet = '', difficulteSeule = false) => {
  const difficulte = texte.replace(/\(([+−–-])(\d)0\)/g, '($1$2 DR)').replace(/\(\+0\)/g, '(+0 DR)')
  const dr = difficulteSeule ? difficulte : difficulte.replace(MODIFICATEUR, (lu, signe, n, place) => {
    const [avant, apres] = autour(difficulte, place, place + lu.length)
    return horsTest(`${sujet} ${avant}`, apres) ? lu : `${signe}${n} DR`
  })
  const reserves = RESERVES.reduce((t, [motif, par]) => t.replace(motif, par), dr.replace(CINQ, '$1 en '))
  return /groupe/i.test(reserves) ? reserves : AVANTAGE.reduce((t, [motif, par]) => t.replace(motif, par), reserves)
}
/** La colonne ou la table entière d'une table qui compte autre chose qu'un Test. */
const COLONNE_HORS_TEST = /^\W*(?:NI\b|Humeur|Portée|Prix|Coût|Enc\b)/
const TABLE_HORS_TEST = /^\W*Enc(?:ombrement)?\b/
/** Les rangées d'une table 4e lues en 5e, colonne par colonne. PURE. @param {string[][]} rangees */
export const rangeesEn5e = (rangees) => {
  const entiere = TABLE_HORS_TEST.test(rangees[0].find((c) => c.trim()) ?? '')
  return rangees.map((r) => r.map((c, i) => enDR(c, rangees[0][i], entiere || /1?d100/i.test(c) || COLONNE_HORS_TEST.test(rangees[0][i] ?? ''))))
}
/** Une règle 4e lue en 5e : la Difficulté d'un Test compte en DR, ±10 devient ±1 DR ; l'Avantage devient l'Élan, sauf celui de
 *  groupe ; Résilience et Détermination deviennent Destin et Chance. CRB 116 l.3-36. `sujet` nomme ce que `md` chiffre. PURE.
 *  @param {string} md @param {string} [sujet] */
export const convertiEn5e = (md, sujet = '') => {
  const tirage = /1?d100/i.test(md)
  return md.split(/((?:^\|.*(?:\n|$))+)/m).map((bloc) => (bloc.startsWith('|') && !tirage
    ? rangeesEn5e(bloc.split('\n').map((l) => l.split('|'))).map((r) => r.join('|')).join('\n')
    : enDR(bloc, sujet, tirage))).join('')
}
