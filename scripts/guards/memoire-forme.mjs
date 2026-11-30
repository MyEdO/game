// FORME DU STOCK PERMANENT — ce qui est chargé à chaque session (fiches de mémoire, skills, agents,
// credo) porte une RÈGLE, pas un RÉCIT. Le récit (ce qui a été vécu, mesuré, daté) est de l'histoire :
// git la porte. La consigne vit chez son porteur (.claude/rules/contexte-agents.md) ; une fiche
// `user-*` ne porte que la PAROLE datée de l'utilisateur et le nom de ce porteur.
//
// PÉRIMÈTRE JUGÉ (cinq familles) :
//   0. `.claude/memory/*.md` qui n'est ni `user-*.md` ni `MEMORY.md` — REFUSÉ, sans liste : une fiche
//      ne naît que `user-*`, pour un verbatim daté ; toute autre consigne va à son porteur.
//   I. `.claude/memory/MEMORY.md` — l'en-tête de ROUTAGE, sous `PLAFONDS_DE_L_INDEX` (lignes, octets,
//      caractères) ; sa croissance entre au budget du contexte permanent (`budget-contexte.mjs`).
//   A. `.claude/memory/user-*.md` — FORME FERMÉE (`defautsDeFiche`), tout le reste refusé :
//      frontmatter aux seules clés `name` (= nom du fichier), `description` (dérivée de la ligne
//      `Porteur :`), `metadata.type: user` ; au corps, des lignes vides et trois formes de ligne : le
//      verbatim daté (`LIGNE_VERBATIM`, au moins une citation `« … »` fermée, au plus `CONTEXTE_MAX`
//      octets hors citations, aucune forme du texte de l'assistant `ANNONCES_ASSISTANT`), la question
//      posée (`LIGNE_QUESTION`, suivie d'un verbatim qui y répond, au plus `CONTEXTE_MAX` octets), et
//      la ligne `Porteur :` (`LIGNE_PORTEUR`), unique, en dernier. Le LIEN à double sens
//      (`defautsDeLien`) : chaque porteur est suivi par git, n'est pas généré et nomme la fiche.
//   R. `.claude/rules/*.md` — 1. fichier entier > REGLE_TAILLE_MAX octets (« 4 Ko maximum par fichier »,
//      .claude/rules/contexte-agents.md) ; 2. toute date ISO hors d'une ligne de citation (celle qui
//      porte `«`) ; 3. toute ligne qui cite l'utilisateur (`CITATION_DE_L_UTILISATEUR`) sans sa date ;
//      frontmatter `paths:` exclu ; 4. les motifs de RÉCIT.
//   B. `.claude/skills/*/SKILL.md`, `.claude/agents/*.md`, `.claude/credo.md` — les motifs de RÉCIT
//      seulement (leur `description:` est plafonnée par `budget-contexte.mjs`).
//
// ANGLES MORTS DÉCLARÉS : une consigne mise ENTIÈRE entre `« »` sur une ligne de verbatim datée est une
// fausse citation que la forme ne voit pas — la forme borne ce que la session écrit AUTOUR de la parole,
// jamais l'authenticité de la parole ; le contenu d'une citation n'est pas jugé (un verbatim ne se
// tronque pas) ; une question posée n'est pas confrontée à la vraie question de l'assistant ; le lien
// vérifie que le porteur NOMME la fiche, pas qu'il porte sa consigne ; les motifs de récit sont une
// liste FERMÉE, pas une détection sémantique ; pour une règle, une parole de l'utilisateur citée sans
// marqueur d'attribution (`Verbatim`, `utilisateur`) suivi de `:` puis `«` n'est pas vue citée.
import { Buffer } from 'node:buffer'

/** Plafond d'une règle `.claude/rules/*.md`, fichier entier, en octets : .claude/rules/contexte-agents.md. */
export const REGLE_TAILLE_MAX = 4096

/** Plafond, en octets, de ce qu'une ligne de fiche porte HORS citations : qui parle à qui, `#N`, lien. */
export const CONTEXTE_MAX = 160

/** Le NOM d'un fichier admis à plat sous `.claude/memory/` : l'en-tête `MEMORY.md` ou une fiche `user-*`. PURE. */
export const estNomDeMemoireAdmis = (nom) => nom === 'MEMORY.md' || /^user-[a-z0-9-]+\.md$/.test(String(nom ?? ''))

/**
 * Les tournures qui disent « je raconte ce qui s'est passé » — liste FERMÉE. Chacune a été relevée
 * en tête des fiches qui avaient le plus grossi (#1728 : `vécu #254`, `mesuré le 2026-09-08`,
 * `précédent : la fausse piste…`, `audit 2026-07`, `session du 3 août`).
 */
export const MOTIFS_DE_RECIT = [
  { nom: 'vécu', re: /\bvécu\b/i },
  { nom: 'mesuré le', re: /\bmesuré le\b/i },
  { nom: 'précédent :', re: /\bprécédent\s*:/i },
  { nom: 'audit 20', re: /\baudit 20\d\d/i },
  { nom: 'session du', re: /\bsession du\b/i },
]

/** Une date ISO `AAAA-MM-JJ`, celle que porte une ligne de citation verbatim. */
export const DATE = /20\d\d-\d\d-\d\d/

/**
 * Une ligne de règle qui CITE l'utilisateur : un marqueur d'attribution (`Verbatim`, `Verbatims`,
 * `utilisateur`), au plus 40 caractères (date, contexte, gras), puis `:` et la citation `«`.
 */
export const CITATION_DE_L_UTILISATEUR = /\b(verbatims?|utilisateur)\b[^«:\n]{0,40}:\s*«/i

/** Les trois formes de ligne d'une fiche. */
const LIGNE_VERBATIM = /^\*\*Verbatim \(20\d\d-\d\d-\d\d\)\*\*/
const LIGNE_QUESTION = /^\*Question posée \(non-verbatim utilisateur\) : [^«»]+\*$/
const LIGNE_PORTEUR = /^Porteur : `[^`]+`(?:, `[^`]+`)*$/

/** Le MARQUEUR du texte de l'ASSISTANT (question posée, évaluation) : jamais la parole de l'utilisateur. */
const MARQUEUR_ASSISTANT = /non-verbatim utilisateur/

/** Une ligne telle que `ANNONCES_ASSISTANT` la lit : apostrophe typographique rendue droite, gras et
 *  italique (`*`, `_`) retirés, casse basse. */
const formeDAnnonce = (ligne) => ligne.replace(/[’‘]/g, "'").replace(/[*_]/g, '').toLowerCase()

/** Introducteur d'une question citée : `question(s)` ou la préposition `à`, `au`, `aux`. */
const INTRODUIT_QUESTION = /(?:\bquestions?|(?:^|[\s(,])(?:à|aux?))\s*:?\s*$/
/** Réponse citée qui suit une question citée : `:` ou `→`, puis `«`. */
const SUIVIE_DE_REPONSE = /^\s*[:→]\s*«/

/** Une question CITÉE (`« … ? »`) à profondeur de guillemets 0 — dedans, c'est la parole citée de
 *  l'utilisateur —, introduite par `INTRODUIT_QUESTION` ou suivie de `SUIVIE_DE_REPONSE`. */
const QUESTION_CITEE = {
  test(ligne) {
    for (let i = ligne.indexOf('«'); i >= 0; i = ligne.indexOf('«', i)) {
      let fin = i + 1
      for (let p = 1; fin < ligne.length && p > 0; fin++) p += ligne[fin] === '«' ? 1 : ligne[fin] === '»' ? -1 : 0
      const contenu = ligne.slice(i + 1, ligne[fin - 1] === '»' ? fin - 1 : fin)
      if (/\?\s*$/.test(contenu)
        && (INTRODUIT_QUESTION.test(ligne.slice(0, i)) || SUIVIE_DE_REPONSE.test(ligne.slice(fin)))) return true
      i = fin
    }
    return false
  },
}

/** Les FORMES du texte de l'assistant (lues sur `formeDAnnonce`) : une ou des questions posées — en
 *  tête de ligne, ou suivies de `(` ou `:` — ; une `QUESTION_CITEE` ; une option ou proposition en
 *  tête de ligne qui n'est ni retenue ni choisie ; une option ou proposition, ses titres entre « » ou
 *  non, puis un qualificatif non retenu ou écarté, où qu'elle soit ; une évaluation d'ingénierie en
 *  tête de ligne. L'option retenue ou choisie est la parole de l'utilisateur. */
const ANNONCES_ASSISTANT = [
  /^[\s>-]*questions? posées?/,
  /questions? posées?\s*[(:]/,
  QUESTION_CITEE,
  /^[\s>-]*(?:options?|propositions?)\b(?!\s+(?:retenue|choisie)s?\b)/,
  /\b(?:options?|propositions?)(?:\s*«[^»]*»(?:\s*(?:,|et)\s*«[^»]*»)*)?\s+(?:(?:est|sont|a été|ont été)\s+)?(?:non retenues?|écartées?)/,
  /^[\s>-]*[ée]valuation d'ingénierie/,
]

/**
 * Défauts de la convention du texte de l'assistant, ligne à ligne : une ligne marquée
 * (`non-verbatim utilisateur`) qui porte des « » range le texte de l'assistant là où un lecteur
 * cherche la parole de l'utilisateur ; une ligne qui l'annonce (`ANNONCES_ASSISTANT`) sans le marqueur
 * ferait passer ses « » pour la parole de l'utilisateur. PURE.
 * @param {string} fichier @param {string} texte
 * @returns {string[]} `fichier:ligne — …`, ligne du TEXTE reçu.
 */
export function defautsDuTexteAssistant(fichier, texte) {
  return String(texte).replace(/\r\n?/g, '\n').split('\n').flatMap((l, i) => {
    if (MARQUEUR_ASSISTANT.test(l)) {
      return /[«»]/.test(l)
        ? [`${fichier}:${i + 1} — texte de l'assistant (\`non-verbatim utilisateur\`) porteur de « » : il s'écrit sans guillemets français, réservés à la parole de l'utilisateur`]
        : []
    }
    return ANNONCES_ASSISTANT.some((forme) => forme.test(formeDAnnonce(l)))
      ? [`${fichier}:${i + 1} — texte de l'assistant (question, option non retenue, évaluation d'ingénierie) sans le marqueur \`non-verbatim utilisateur\` : ses « » passeraient pour la parole de l'utilisateur`]
      : []
  })
}

/**
 * Plafonds de CHARGEMENT de l'index. Doc memory : « The first 200 lines of `MEMORY.md`, or the first
 * 25KB, whichever comes first, are loaded at the start of every conversation. » Doc hooks : la sortie
 * d'un hook (`additionalContext`, stdout) est « capped at 10,000 characters » ; au-delà elle est remplacée
 * par un aperçu. En conteneur distant, c'est un hook qui porte l'index au contexte (#2710) : `caracteres`
 * lui laisse 500 caractères pour son en-tête et ses lignes de constat. `lignes` est plus strict que le
 * chargement (200) : `MEMORY.md` est un en-tête de ROUTAGE (.claude/rules/contexte-agents.md).
 */
export const PLAFONDS_DE_L_INDEX = Object.freeze({ lignes: 10, octets: 25_000, caracteres: 9_500 })

/** Le CORPS d'un document : ce qui suit le frontmatter YAML, ou tout le texte s'il n'y en a pas. PURE. */
export function corpsDe(texte) {
  const lignes = String(texte ?? '').split(/\r?\n/)
  if (lignes[0]?.trim() !== '---') return { corps: String(texte ?? ''), premiereLigne: 1 }
  const fin = lignes.findIndex((l, i) => i > 0 && l.trim() === '---')
  if (fin === -1) return { corps: String(texte ?? ''), premiereLigne: 1 }
  return { corps: lignes.slice(fin + 1).join('\n'), premiereLigne: fin + 2 }
}

/** La famille d'un chemin du périmètre : `'intrus'`, `'index'`, `'fiche'`, `'regle'`, `'prose'` ou `null` (hors périmètre). PURE. */
export function familleDe(chemin) {
  const rel = String(chemin ?? '').replace(/\\/g, '/')
  const memoire = /^\.claude\/memory\/([^/]+\.md)$/.exec(rel)
  if (memoire) {
    if (!estNomDeMemoireAdmis(memoire[1])) return 'intrus'
    return memoire[1] === 'MEMORY.md' ? 'index' : 'fiche'
  }
  if (/^\.claude\/rules\/[^/]+\.md$/.test(rel)) return 'regle'
  if (/^\.claude\/skills\/[^/]+\/SKILL\.md$/.test(rel)) return 'prose'
  if (/^\.claude\/agents\/[^/]+\.md$/.test(rel)) return 'prose'
  if (rel === '.claude/credo.md') return 'prose'
  return null
}

/** Le nom d'une fiche : son nom de fichier sans `.md`. PURE. */
const nomDeFiche = (chemin) => String(chemin).replace(/\\/g, '/').replace(/^.*\//, '').replace(/\.md$/, '')

/**
 * La ligne `Porteur :` d'une fiche (la dernière qui commence ainsi) et ses chemins, `null` sans elle. PURE.
 * @returns {{ ligne: number, chemins: string[] } | null} `ligne` du FICHIER.
 */
export function porteursDe(texte) {
  const lignes = String(texte ?? '').split(/\r?\n/)
  const i = lignes.findLastIndex((l) => LIGNE_PORTEUR.test(l))
  if (i === -1) return null
  return { ligne: i + 1, chemins: [...lignes[i].matchAll(/`([^`]+)`/g)].map((m) => m[1]) }
}

/** La `description` attendue d'une fiche dont `chemins` sont les porteurs. PURE. */
export const descriptionAttendue = (chemins) => `"Arbitrage utilisateur ; porteur : ${chemins.join(', ')}"`

/**
 * Le texte d'une ligne HORS citations (`« … »`, imbriquées comprises), et si ses guillemets sont
 * équilibrés avec au moins une citation fermée. PURE.
 */
function horsCitations(ligne) {
  let profondeur = 0
  let dehors = ''
  let citations = 0
  for (const c of ligne) {
    if (c === '«') profondeur++
    else if (c === '»') {
      if (profondeur === 0) return { dehors, citee: false }
      profondeur--
      if (profondeur === 0) citations++
    } else if (profondeur === 0) dehors += c
  }
  return { dehors, citee: profondeur === 0 && citations > 0 }
}

const octetsDe = (s) => Buffer.byteLength(s, 'utf8')
const VERS_LE_PORTEUR = 'une consigne va à son porteur (règle, skill, agent, doc : .claude/rules/contexte-agents.md), '
  + 'la fiche ne garde que la parole datée et la ligne `Porteur :`'

/** Le défaut d'une ligne qui n'a aucune des trois formes, nommé au plus près de ce qu'elle est. PURE. */
function ligneHorsForme(l) {
  if (/^\s*\*\*(?:why|how to apply)\b/i.test(l)) return { quoi: 'Why / How to apply', detail: `paragraphe de l'assistant refusé : ${VERS_LE_PORTEUR}.` }
  if (/^\s*(?:[-*+]|\d+[.)])\s/.test(l)) return { quoi: 'puce', detail: `une fiche ne porte pas de liste : un verbatim par ligne \`**Verbatim (AAAA-MM-JJ)** : « … »\` ; ${VERS_LE_PORTEUR}.` }
  if (/^\s*#{1,6}\s/.test(l)) return { quoi: 'titre', detail: `une fiche ne porte pas de titre : ${VERS_LE_PORTEUR}.` }
  if (/^\*question posée/i.test(l)) {
    return /[«»]/.test(l)
      ? { quoi: 'question guillemetée', detail: "la question de l'assistant s'écrit sans « » (réservés à la parole de l'utilisateur) : `*Question posée (non-verbatim utilisateur) : …*`." }
      : { quoi: 'question hors forme', detail: 'forme exacte : `*Question posée (non-verbatim utilisateur) : …*`.' }
  }
  if (MARQUEUR_ASSISTANT.test(l)) return { quoi: 'évaluation non-verbatim', detail: `seule la question posée est admise du texte de l'assistant ; une évaluation va au ticket, ${VERS_LE_PORTEUR}.` }
  if (/^\*\*verbatim\b/i.test(l)) return { quoi: 'verbatim hors forme', detail: 'forme exacte : `**Verbatim (AAAA-MM-JJ)**` en tête de ligne, date du jour de la parole (introuvable : celle du commit qui l\'a versée, `git log -S`).' }
  if (/^porteur\s*:/i.test(l)) return { quoi: 'porteur hors forme', detail: 'forme exacte : `Porteur : `chemin1`, `chemin2``, chemins suivis par git entre backticks.' }
  return { quoi: 'prose libre', detail: `hors des trois formes de ligne (verbatim daté, question posée, porteur) : ${VERS_LE_PORTEUR}.` }
}

/** Les défauts du FRONTMATTER d'une fiche. PURE. */
function defautsDuFrontmatter(chemin, texte, porteurs) {
  const lignes = String(texte ?? '').split(/\r?\n/)
  const fin = lignes[0]?.trim() === '---' ? lignes.findIndex((l, i) => i > 0 && l.trim() === '---') : -1
  if (fin === -1) return [{ ligne: 1, quoi: 'frontmatter absent', detail: 'une fiche ouvre sur `---`, `name`, `description`, `metadata: type: user`, `---`.' }]
  const defauts = []
  const vues = new Map()
  let parent = null
  for (let i = 1; i < fin; i++) {
    const l = lignes[i]
    const enfant = /^\s+([^:\s]+):\s*(.*)$/.exec(l)
    const cle = /^([^:\s]+):\s*(.*)$/.exec(l)
    if (enfant && parent === 'metadata') {
      if (enfant[1] !== 'type' || enfant[2].trim() !== 'user' || vues.has('metadata.type')) {
        defauts.push({ ligne: i + 1, quoi: 'clé de frontmatter en trop', detail: `\`metadata\` ne porte que \`type: user\` ; \`${l.trim()}\` est refusée.` })
      }
      vues.set('metadata.type', i + 1)
    } else if (cle && ['name', 'description', 'metadata'].includes(cle[1]) && !vues.has(cle[1])) {
      vues.set(cle[1], { ligne: i + 1, valeur: cle[2] })
      parent = cle[1]
    } else {
      defauts.push({ ligne: i + 1, quoi: 'clé de frontmatter en trop', detail: `seules \`name\`, \`description\` et \`metadata: type: user\` sont admises ; \`${l.trim()}\` est refusée.` })
      parent = null
    }
  }
  const nom = nomDeFiche(chemin)
  const name = vues.get('name')
  if (!name) defauts.push({ ligne: 1, quoi: 'clé de frontmatter manquante', detail: `\`name: ${nom}\`.` })
  else if (name.valeur.trim() !== nom) defauts.push({ ligne: name.ligne, quoi: 'name ≠ fichier', detail: `\`name\` vaut le nom du fichier : \`${nom}\`.` })
  const metadata = vues.get('metadata')
  if (!metadata || metadata.valeur.trim() || !vues.has('metadata.type')) {
    defauts.push({ ligne: metadata?.ligne ?? 1, quoi: 'clé de frontmatter manquante', detail: '`metadata:` puis, indentée, la seule clé `type: user`.' })
  }
  const description = vues.get('description')
  if (!description) defauts.push({ ligne: 1, quoi: 'clé de frontmatter manquante', detail: '`description`, dérivée de la ligne `Porteur :`.' })
  else if (porteurs && description.valeur.trim() !== descriptionAttendue(porteurs.chemins)) {
    defauts.push({ ligne: description.ligne, quoi: 'description qui dérive', detail: `elle reprend la ligne \`Porteur :\`, même ordre : \`description: ${descriptionAttendue(porteurs.chemins)}\`.` })
  }
  return defauts
}

/** Les défauts de la FORME FERMÉE d'une fiche `user-*` (en-tête de ce fichier, famille A). PURE. */
function defautsDeFiche(chemin, texte) {
  const { corps, premiereLigne } = corpsDe(texte)
  const lignes = corps.split(/\r?\n/)
  const nonVides = lignes.map((l, i) => ({ l, ligne: premiereLigne + i })).filter(({ l }) => l.trim())
  const lignesPorteur = nonVides.filter(({ l }) => LIGNE_PORTEUR.test(l))
  const porteurs = lignesPorteur.length ? porteursDe(texte) : null
  const defauts = defautsDuFrontmatter(chemin, texte, porteurs)
  nonVides.forEach(({ l, ligne }, k) => {
    if (LIGNE_PORTEUR.test(l)) {
      if (lignesPorteur.length > 1) defauts.push({ ligne, quoi: 'porteur en double', detail: 'une seule ligne `Porteur :`, qui liste tous les porteurs.' })
      else if (k !== nonVides.length - 1) defauts.push({ ligne, quoi: 'porteur pas en dernier', detail: 'la ligne `Porteur :` clôt la fiche.' })
      return
    }
    if (LIGNE_QUESTION.test(l)) {
      if (octetsDe(l) > CONTEXTE_MAX) defauts.push({ ligne, quoi: 'question trop longue', detail: `${octetsDe(l)} octets pour un plafond de ${CONTEXTE_MAX} : la question seule, ${VERS_LE_PORTEUR}.` })
      if (!nonVides.slice(k + 1).some((s) => LIGNE_VERBATIM.test(s.l))) defauts.push({ ligne, quoi: 'question sans réponse', detail: 'une question posée ne reste que si un verbatim qui suit y répond.' })
      return
    }
    if (!LIGNE_VERBATIM.test(l)) {
      defauts.push({ ligne, ...ligneHorsForme(l) })
      return
    }
    const { dehors, citee } = horsCitations(l)
    if (!citee) {
      defauts.push({ ligne, quoi: 'verbatim sans citation', detail: 'une ligne de verbatim porte la parole de l\'utilisateur entre « » fermés.' })
      return
    }
    if (octetsDe(dehors) > CONTEXTE_MAX) {
      defauts.push({ ligne, quoi: 'contexte trop long', detail: `${octetsDe(dehors)} octets hors « » pour un plafond de ${CONTEXTE_MAX} : le contexte dit qui parle à qui (\`#N\`, lien) ; ${VERS_LE_PORTEUR}.` })
    }
    for (const d of defautsDuTexteAssistant(chemin, l)) {
      defauts.push({ ligne, quoi: 'texte de l\'assistant', detail: `${d.replace(/^[^—]*— /, '')} — la question va sur sa ligne \`*Question posée (non-verbatim utilisateur) : …*\`.` })
    }
  })
  if (!nonVides.some(({ l }) => LIGNE_VERBATIM.test(l))) {
    defauts.push({ ligne: premiereLigne, quoi: 'sans verbatim', detail: 'une fiche `user-*` porte au moins une ligne `**Verbatim (AAAA-MM-JJ)** : « … »`.' })
  }
  if (!lignesPorteur.length) {
    defauts.push({ ligne: premiereLigne, quoi: 'sans porteur', detail: 'la fiche finit par `Porteur : `chemin``, le fichier qui porte la consigne et nomme la fiche.' })
  }
  return defauts
}

/**
 * Les défauts de forme d'un document du périmètre. PURE.
 * @param {string} chemin @param {string} texte
 * @returns {{ligne: number, quoi: string, detail: string}[]} vide si le chemin est hors périmètre.
 */
export function defautsDeForme(chemin, texte) {
  const famille = familleDe(chemin)
  if (!famille) return []
  if (famille === 'intrus') {
    return [{
      ligne: 1,
      quoi: 'fiche hors user-*',
      detail: 'une fiche de mémoire ne naît que `user-*`, pour un arbitrage utilisateur cité verbatim et daté ; '
        + 'une autre consigne va à son porteur (règle, skill, agent, doc : .claude/rules/contexte-agents.md).',
    }]
  }
  if (famille === 'index') return defautsDIndex(texte)
  const { corps, premiereLigne } = corpsDe(texte)
  const lignes = corps.split(/\r?\n/)
  const defauts = famille === 'fiche' ? defautsDeFiche(chemin, texte) : []
  if (famille === 'regle') defauts.push(...defautsDeRegle(texte, lignes, premiereLigne))
  lignes.forEach((l, i) => {
    for (const m of MOTIFS_DE_RECIT) {
      if (!m.re.test(l)) continue
      defauts.push({
        ligne: premiereLigne + i,
        quoi: 'motif de récit',
        detail: `« ${m.nom} » — écrire la RÈGLE au présent, sans l'épisode qui l'a révélée.`,
      })
    }
  })
  return defauts
}

/** Taille, date hors citation et citation sans date d'une règle `.claude/rules/*.md`. PURE. */
function defautsDeRegle(texte, lignes, premiereLigne) {
  const defauts = []
  const octets = octetsDe(String(texte ?? ''))
  if (octets > REGLE_TAILLE_MAX) {
    defauts.push({
      ligne: 1,
      quoi: 'règle trop longue',
      detail: `${octets} octets pour un plafond de ${REGLE_TAILLE_MAX} (.claude/rules/contexte-agents.md) — `
        + 'scinder par `paths:` ou renvoyer le détail à son doc.',
    })
  }
  lignes.forEach((l, i) => {
    if (DATE.test(l) && !l.includes('«')) {
      defauts.push({
        ligne: premiereLigne + i,
        quoi: 'date hors citation',
        detail: 'le stock permanent porte une RÈGLE, jamais quand elle a été apprise — seule une ligne de '
          + 'citation verbatim (« … ») porte une date ; retirer la date (git la porte).',
      })
    }
    if (CITATION_DE_L_UTILISATEUR.test(l) && !DATE.test(l)) {
      defauts.push({
        ligne: premiereLigne + i,
        quoi: 'citation sans date',
        detail: 'une parole de l\'utilisateur se consigne avec sa date AAAA-MM-JJ sur la ligne qui la cite ; '
          + 'introuvable, la date du commit qui l\'a versée au dépôt (`git log -S`).',
      })
    }
  })
  return defauts
}

/**
 * Le LIEN à double sens fiche ↔ porteur : chaque chemin de la ligne `Porteur :` d'une fiche est suivi
 * par git (`suivis`), n'est pas généré (`estGenere`), et son texte (`lire`) NOMME la fiche, borné
 * (`(?<![\w-])nom(?![\w-])` : un nom préfixe d'un autre ne compte pas). Une fiche sans ligne
 * `Porteur :` relève de `defautsDeForme`. PURE.
 * @param {{ chemin: string, texte: string }[]} fiches
 * @param {{ suivis: Iterable<string>, estGenere: (chemin: string) => boolean, lire: (chemin: string) => string | null }} acces
 * @returns {{ chemin: string, defauts: {ligne: number, quoi: string, detail: string}[] }[]} les fiches en défaut.
 */
export function defautsDeLien(fiches, { suivis, estGenere, lire }) {
  const suivi = new Set(suivis)
  return fiches.map(({ chemin, texte }) => {
    const porteurs = porteursDe(texte)
    if (!porteurs) return { chemin, defauts: [] }
    const nom = nomDeFiche(chemin)
    const borne = new RegExp(`(?<![\\w-])${nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`)
    const defauts = porteurs.chemins.flatMap((porteur) => {
      const defaut = (quoi, detail) => [{ ligne: porteurs.ligne, quoi, detail: `\`${porteur}\` : ${detail}` }]
      if (!suivi.has(porteur)) return defaut('porteur non suivi', 'absent de `git ls-files` ; un porteur est un fichier suivi.')
      if (estGenere(porteur)) return defaut('porteur généré', 'doc généré ou miroir (`scripts/docs/lib/cibles-generees.mjs`, `DESTINATIONS` de `scripts/agents/compat-core.mjs`) : le porteur est sa SOURCE manuscrite.')
      if (!borne.test(lire(porteur) ?? '')) return defaut('porteur muet', `ne nomme pas \`${nom}\` ; le porteur cite la fiche à côté de la consigne qu'elle fonde.`)
      return []
    })
    return { chemin, defauts }
  }).filter(({ defauts }) => defauts.length)
}

/** Les dépassements de `PLAFONDS_DE_L_INDEX` par le texte de l'index, ligne 1. PURE. */
function defautsDIndex(texte) {
  const normalise = String(texte ?? '').replace(/\r\n/g, '\n')
  const mesure = {
    lignes: normalise.split('\n').length - (normalise.endsWith('\n') ? 1 : 0),
    octets: octetsDe(normalise),
    caracteres: [...normalise].length,
  }
  return Object.entries(PLAFONDS_DE_L_INDEX)
    .filter(([unite, plafond]) => mesure[unite] > plafond)
    .map(([unite, plafond]) => ({
      ligne: 1,
      quoi: 'index hors plafond',
      detail: `${mesure[unite]} ${unite} pour un plafond de ${plafond} — MEMORY.md est un en-tête de ROUTAGE ; `
        + 'les verbatims vivent dans les fiches `user-*`, les consignes chez leur porteur.',
    }))
}

/** Le refus, prêt à être joint aux autres refus d'une porte. `null` si rien. PURE. */
export function raisonDeRefusDeForme(parFichier) {
  const lignes = parFichier
    .flatMap(({ chemin, defauts }) => defauts.map((d) => `${chemin}:${d.ligne} [${d.quoi}] ${d.detail}`))
  if (!lignes.length) return null
  return (
    'FORME DU STOCK PERMANENT — ces fichiers sont chargés à CHAQUE session : ils portent une règle, '
    + `jamais un récit (scripts/guards/memoire-forme.mjs) :\n${lignes.map((l) => `  ${l}`).join('\n')}`
  )
}
