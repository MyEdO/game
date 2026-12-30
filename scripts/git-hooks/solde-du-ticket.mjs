/** Le solde d'un ticket : ses sections, ses restes, ses captures, sa nature. */
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { depotAuxPannes } from '../guards/lib/gitPorte.mjs'
import { cheminsIgnores } from '../guards/lib/git/images.mjs'
import { sectionDe, sectionDeLivraison } from '../guards/lib/livraison.mjs'
import { TITRE_DECISION, natureDuSolde, refusDeDecision } from '../guards/lib/nature.mjs'

const VERIFIE_RE = /VERIFIE\s*:\s*(.+)/i
export const MIN_VERIFIE_LEN = 40
// Une section d'un solde court de son titre de niveau 2 jusqu'au PROCHAIN titre de niveau 2, ou la
// fin du fichier : une ligne VIDE n'y termine rien, et les sous-titres `###` en font partie. Borne
// unique des trois sections (« Restes », « Recette visuelle », « Réfutation ») — la borne à la
// première ligne blanche rendait 1 reste vu pour 5 réels dès qu'une liste était aérée, et cachait la
// grammaire de tout ce qui suivait le blanc (sonde D1 : 4 dispositions invalides sur 5 acceptées).
const TITRE_RESTES = 'Restes'
const TITRE_RECETTE_VISUELLE = 'Recette visuelle'


/** Nombre de fois que le titre `## <titre>` apparaît dans le document. Une section DUPLIQUÉE n'est pas
 *  une section plus longue : `sectionDe` rend la PREMIÈRE, et tout ce que porte la seconde échappe au
 *  plafond comme à la grammaire — elle se refuse, elle ne se devine pas. */
export function compteSections(content, titre) {
  return String(content ?? '').match(new RegExp(`(?:^|\\n)##\\s*${titre}\\s*\\n`, 'gi'))?.length ?? 0
}
// Cinq dispositions, et cinq seulement.
//   `#N`                                   le reste ÉMET un ticket (plafonné, voir ci-dessous) ;
//   `corrigé dans ce commit <f>:<l>`       la correction part AVEC le solde ;
//   `corrigé par <sha> <f>:<l>`            la correction est DÉJÀ dans l'histoire (un solde écrit
//                                          après coup ne peut pas dire « ce commit » sans mentir) ;
//   `RAS : <justification>`                rien à router ;
//   `inventaire #<épic> : <état>`          écart PORTÉ à un programme (aucun ticket neuf émis).
const DISPOSITION_RE = /^-\s*.+->\s*(#\d+|corrigé dans ce commit\b.*|corrigé par\s+[0-9a-f]{7,40}\s+\S+:\d+|RAS\s*:\s*\S.*|inventaire\s+#\d+\s*:\s*\S.*)\s*$/iu
// Le plafond compte les tickets ÉMIS : un item qui route vers `#N` en compte un, que la ligne soit
// bien formée ou non (une queue de prose derrière le numéro est refusée à part, par la grammaire).
const ROUTANT_RE = /->\s*#\d+/
const CORRIGE_RE = /->\s*corrigé dans ce commit\b(.*)$/iu
export const CORRIGE_PAR_RE = /->\s*corrigé par\s+([0-9a-f]{7,40})\s+(\S+):(\d+)\s*$/iu
const INVENTAIRE_RE = /->\s*inventaire\s+#(\d+)\s*:\s*(\S.*)$/iu
// `fichier.ext:ligne` — le point d'extension distingue un chemin d'une prose à deux-points.
const REF_SITE_RE = /([A-Za-z0-9_@./\\-]+\.[A-Za-z0-9]+):(\d+)/g
// Skill orchestrer § Fermeture (audit 2026-08-30) : « une fermeture qui émettrait PLUS D'UN ticket
// de reste n'est PAS fermable : soit le lot GROSSIT pour absorber le reste, soit le ticket RESTE
// OUVERT avec la formule historique des soldes #829/#900 ».
const MAX_RESTES_ROUTANTS = 1
const MIN_ETAT_INVENTAIRE = 20
// Recette visuelle : la capture vit sous `public/qc/`.
const CAPTURE_RE = /capture\s*:\s*(\S+)/i
const DOSSIER_CAPTURES = 'public/qc/'
const ENTETE_PNG = [0x89, 0x50, 0x4e, 0x47]
const ENTETE_JPEG = [0xff, 0xd8, 0xff]
// Une capture d'écran de jeu pèse des dizaines de Kio ; 1 Kio est le plancher sous lequel il n'y a
// pas d'image, et 200 px la plus petite dimension dont on puisse JUGER quoi que ce soit.
const TAILLE_MIN_CAPTURE = 1024
const COTE_MIN_CAPTURE = 200
export const checkRefutationSection = (content) => sectionDeLivraison(content, 'REFUTATION')

/** Items de la section « ## Restes » d'un solde, un par ligne (`[]` si la section est absente ou
 *  vaut « RAS » pour le tout). Point d'entrée UNIQUE des mesures de stock et de la porte. */
export function restesItems(content) {
  const body = sectionDe(content, TITRE_RESTES)
  if (body === null) return []
  const lignes = lignesUtiles(body)
  return estRAS(lignes) ? [] : lignes
}

/** Lignes PORTEUSES d'une section : un sous-titre la STRUCTURE (il n'en est pas un item) et une ligne
 *  vide ne fait que séparer. */
function lignesUtiles(section) {
  return section.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
}

/** « RAS » pour le TOUT : le seul contenu de la section est ce mot. */
function estRAS(lignes) {
  return lignes.length === 1 && lignes[0] === 'RAS'
}

/** Items ROUTANTS (`-> #N`) : ceux qui émettent un ticket de reste. */
export function restesRoutants(content) {
  return restesItems(content).filter((l) => ROUTANT_RE.test(l))
}

/**
 * Contrôle d'une capture de recette visuelle : sous `public/qc/`, présente, d'un poids d'image, PNG
 * ou JPEG à ses octets de tête, aux dimensions lisibles (PNG : l'en-tête IHDR porte largeur et
 * hauteur), non IGNORÉE par git, et pas plus ANCIENNE que le dernier fichier d'écran stagé
 * (`mtimeMin`, millisecondes). `racine` = arbre où le chemin se résout.
 *
 * CE QUE CETTE PORTE PROUVE : qu'une image d'écran plausible existe et vient d'être produite —
 * garde-fou d'ÉTOURDERIE (chemin périmé, fichier vide, capture d'avant le geste), PAS de
 * CONTREFAÇON. Rien ici ne dit que l'image montre l'écran modifié : c'est la recette qui le juge.
 * `verifierCaptures` d'une seule capture.
 */
export const verifierCapture = (chemin, options) => verifierCaptures([chemin], options).get(chemin)

/** Le chemin d'une capture tel que la porte le lit : séparateurs POSIX, sans `./` de tête. PUR. */
const cheminDeCapture = (chemin) => String(chemin ?? '').replace(/\\/g, '/').replace(/^\.\//, '')

/**
 * Le contrôle de chacune des `chemins` (`verifierCapture`) : chemin ↦ `{ ok, problemes }`. Le sort
 * de TOUTES au commit se lit en UN lot (`cheminsIgnores`) dans `depot` (celui de `racine` par
 * défaut, ses pannes dans `pannes`), quel que soit leur nombre.
 * @param {readonly string[]} chemins
 * @param {{ racine?: string, mtimeMin?: number, pannes?: string[], depot?: import('../guards/lib/gitPorte.mjs').Depot }} [options]
 * @returns {Map<string, { ok: boolean, problemes: string[] }>}
 */
export function verifierCaptures(chemins, { racine = process.cwd(), mtimeMin = 0, pannes = [], depot = depotAuxPannes(racine, pannes) } = {}) {
  const sousLeDossier = chemins.map(cheminDeCapture).filter((norm) => norm.startsWith(DOSSIER_CAPTURES))
  const ignorees = cheminsIgnores(depot, [...new Set(sousLeDossier)], { suivisCompris: true })
  return new Map(chemins.map((chemin) => [chemin, jugerCapture(chemin, { racine, mtimeMin, ignorees })]))
}

/** Le contrôle d'UNE capture (`verifierCapture`), son sort au commit lu dans `ignorees`. */
function jugerCapture(chemin, { racine, mtimeMin, ignorees }) {
  const problemes = []
  const norm = cheminDeCapture(chemin)
  if (!norm.startsWith(DOSSIER_CAPTURES)) {
    problemes.push(`capture "${chemin}" hors de ${DOSSIER_CAPTURES} (les captures de recette y vivent)`)
    return { ok: false, problemes }
  }
  // Une capture qu'un `.gitignore` retient ne part PAS avec le commit : quiconque relit le solde
  // y trouve une preuve inouvrable. Le refus vient AVANT la lecture du disque — exister sur la
  // machine du geste ne la rend pas opposable. Hors dépôt, la porte ne juge que le disque : le banc
  // de `verifierCapture` travaille hors git.
  if (ignorees.has(norm)) {
    problemes.push(`capture "${norm}" IGNORÉE par git (.gitignore) — un solde ne cite qu'une preuve versionnée : la poser sous public/qc/soldes/`)
    return { ok: false, problemes }
  }
  let info
  let octets
  try {
    const abs = join(racine, norm)
    info = statSync(abs)
    octets = readFileSync(abs)
  } catch {
    problemes.push(`capture "${norm}" introuvable sur le disque`)
    return { ok: false, problemes }
  }
  const estPng = ENTETE_PNG.every((b, i) => octets[i] === b)
  const estJpeg = ENTETE_JPEG.every((b, i) => octets[i] === b)
  if (!estPng && !estJpeg) {
    problemes.push(`capture "${norm}" n'est ni un PNG ni un JPEG à ses octets de tête`)
    return { ok: false, problemes }
  }
  if (info.size < TAILLE_MIN_CAPTURE) {
    problemes.push(`capture "${norm}" trop légère (${info.size} octets, ${TAILLE_MIN_CAPTURE} minimum) — un en-tête d'image n'est pas une capture`)
  }
  if (estPng) {
    // En-tête IHDR : largeur à l'octet 16, hauteur à l'octet 20. Un fichier plus court que ça n'a pas
    // d'en-tête du tout — dimensions nulles, refus (un hook ne lève jamais).
    const largeur = octets.length >= 24 ? octets.readUInt32BE(16) : 0
    const hauteur = octets.length >= 24 ? octets.readUInt32BE(20) : 0
    if (largeur < COTE_MIN_CAPTURE || hauteur < COTE_MIN_CAPTURE) {
      problemes.push(`capture "${norm}" trop petite (${largeur}×${hauteur} px, ${COTE_MIN_CAPTURE} minimum par côté) — rien n'y est jugeable`)
    }
  }
  if (mtimeMin && info.mtimeMs < mtimeMin) {
    problemes.push(`capture "${norm}" plus ANCIENNE que le dernier fichier d'écran stagé — recapturer APRÈS le geste`)
  }
  return { ok: problemes.length === 0, problemes }
}

/** Section « ## Restes » : grammaire des dispositions, plafond de restes routants, preuve au site
 *  des corrections, garde de l'inventaire. Voir `validateSolde` pour le contexte injecté. */
function checkRestesSection(content, ctx) {
  const problems = []
  const section = sectionDe(content, TITRE_RESTES)
  if (section === null) {
    problems.push('section "## Restes" absente')
    return problems
  }
  const occurrences = compteSections(content, TITRE_RESTES)
  if (occurrences > 1) {
    problems.push(`section "## Restes" DUPLIQUÉE (${occurrences} fois) : seule la PREMIÈRE est lue — les items des suivantes échappent au plafond et à la grammaire. Fusionner en une seule section.`)
    return problems
  }

  if (estRAS(lignesUtiles(section))) return problems

  const lines = restesItems(content)
  if (lines.length === 0) {
    problems.push('section "## Restes" vide (attendu "RAS" ou des items "- <reste> -> <disposition>")')
    return problems
  }

  const routants = lines.filter((l) => ROUTANT_RE.test(l))
  if (routants.length > MAX_RESTES_ROUTANTS) {
    problems.push(
      `${routants.length} restes ROUTÉS vers un ticket neuf (plafond ${MAX_RESTES_ROUTANTS}) : le ticket reste ouvert ` +
      `sur ce reste — soit le lot GROSSIT pour absorber les restes, soit la fermeture attend (skill orchestrer ` +
      `§ Fermeture ; formule historique des soldes #829/#900)`,
    )
  }

  for (const [i, line] of lines.entries()) {
    if (!DISPOSITION_RE.test(line)) {
      problems.push(`item sans disposition valide dans "## Restes" (ligne ${i + 1} du bloc) : "${line}" — attendu "-> #N" / "-> corrigé dans ce commit (<fichier>:<ligne>)" / "-> corrigé par <sha> <fichier>:<ligne>" / "-> RAS : <justification>" / "-> inventaire #<épic> : <état>"`)
      continue
    }
    const corrige = CORRIGE_RE.exec(line)
    if (corrige) problems.push(...problemesCorrige(corrige[1], i + 1, ctx))
    const corrigePar = CORRIGE_PAR_RE.exec(line)
    if (corrigePar) problems.push(...problemesCorrigePar(corrigePar, i + 1, ctx))
    const inventaire = INVENTAIRE_RE.exec(line)
    if (inventaire) problems.push(...problemesInventaire(inventaire, i + 1, ctx))
  }
  return problems
}

/** « -> corrigé dans ce commit » : la correction se PROUVE à son site (`fichier:ligne`), le fichier
 *  doit être dans le diff STAGÉ et la ligne dans un de ses hunks. Les contrôles dont le contexte
 *  n'est pas fourni (appel PUR) ne se jouent pas — la grammaire, elle, est toujours exigée. */
function problemesCorrige(queue, rang, { fichiersEmportes, lignesEmportees }) {
  const problems = []
  const refs = [...String(queue).matchAll(REF_SITE_RE)]
    .map((m) => ({ fichier: m[1].replace(/\\/g, '/'), ligne: Number(m[2]) }))
  if (refs.length === 0) {
    problems.push(`item "corrigé dans ce commit" sans référence <fichier>:<ligne> (ligne ${rang} du bloc) — une correction annoncée se prouve à son site`)
    return problems
  }
  for (const ref of refs) {
    if (fichiersEmportes && !fichiersEmportes.some((f) => f.replace(/\\/g, '/') === ref.fichier)) {
      problems.push(`"corrigé dans ce commit" (ligne ${rang} du bloc) cite ${ref.fichier}, ABSENT de ce que ce commit emporte`)
      continue
    }
    if (!lignesEmportees) continue
    const lignes = lignesEmportees(ref.fichier)
    if (lignes && !lignes.includes(ref.ligne)) {
      problems.push(`"corrigé dans ce commit" (ligne ${rang} du bloc) cite ${ref.fichier}:${ref.ligne}, hors des lignes que ce commit modifie`)
    }
  }
  return problems
}

/** « -> corrigé par <sha> <fichier>:<ligne> » : la correction est DÉJÀ dans l'histoire. Trois faits se
 *  vérifient contre git, jamais sur parole : le commit cité est un ANCÊTRE de HEAD (il est bien dans
 *  cette histoire), il TOUCHE le fichier cité, et la LIGNE citée est dans un de ses hunks — la même
 *  preuve au site que « corrigé dans ce commit » exige, sans quoi « :999999 » passait. Cas fondateur :
 *  `.claude/soldes/584.md:7` — le fix vit dans 4d6e1ff78, le solde dans 8a2807134, aucune des autres
 *  dispositions ne le dit sans mentir. Fichier et ligne se lisent sur CE QUE FAIT le commit
 *  (`ceQueFaitLeCommit`) : une fusion ne prouve que son apport propre, jamais le travail qu'elle
 *  amène d'une autre branche. Un fichier touché sans hunk (binaire, mode seul) ne tranche pas la
 *  ligne. Contrôles non fournis (appel PUR) = non joués ; la grammaire, elle, est toujours exigée. */
function problemesCorrigePar([, sha, fichier, ligne], rang, { commitEstAncetre, fichiersDuCommit, lignesDuCommit }) {
  const problems = []
  const cite = fichier.replace(/\\/g, '/')
  if (commitEstAncetre && commitEstAncetre(sha) !== true) {
    problems.push(`"corrigé par ${sha}" (ligne ${rang} du bloc) cite un commit qui n'est pas un ANCÊTRE de HEAD — la correction annoncée n'est pas dans cette histoire`)
    return problems
  }
  if (fichiersDuCommit) {
    const touches = fichiersDuCommit(sha)
    if (touches && !touches.some((f) => f.replace(/\\/g, '/') === cite)) {
      problems.push(`"corrigé par ${sha}" (ligne ${rang} du bloc) cite ${cite}:${ligne}, que ce commit ne touche PAS`)
      return problems
    }
  }
  if (lignesDuCommit) {
    const lignes = lignesDuCommit(sha, cite)
    if (lignes && lignes.length > 0 && !lignes.includes(Number(ligne))) {
      problems.push(`"corrigé par ${sha}" (ligne ${rang} du bloc) cite ${cite}:${ligne}, hors des lignes que ce commit y modifie`)
    }
  }
  return problems
}

/** « -> inventaire #<épic> : <état> » : un écart PORTÉ, pas un reste routé. Le porter à un épic que
 *  LE MÊME commit ferme laisserait l'écart sans destinataire — il se convertit alors en ticket. */
function problemesInventaire([, epic, etat], rang, { issuesFermees }) {
  const problems = []
  const texte = etat.trim()
  if (texte.length < MIN_ETAT_INVENTAIRE) {
    problems.push(`"inventaire #${epic}" (ligne ${rang} du bloc) sans état lisible (${texte.length} car., ${MIN_ETAT_INVENTAIRE} requis)`)
  }
  if (issuesFermees.includes(Number(epic)) && /écart/i.test(texte)) {
    problems.push(`"inventaire #${epic}" (ligne ${rang} du bloc) porte un écart à un épic que CE COMMIT ferme : convertir en ticket par CLASSE avant la clôture`)
  }
  return problems
}

/** Section « ## Recette visuelle » : exigée dès que le diff stagé touche un fichier d'écran
 *  (périmètre historique, hors tests) — décision E1, un écran ne se solde pas sur parole. */
function checkRecetteVisuelle(content, { touchesUi, verifierCaptureDe }) {
  if (!touchesUi) return []
  const section = sectionDe(content, TITRE_RECETTE_VISUELLE)
  if (section === null) {
    return ['section "## Recette visuelle" absente alors que le commit touche un écran — y porter "capture: public/qc/<fichier>.png"']
  }
  const capture = captureDuSolde(content)
  if (!capture) {
    return ['"## Recette visuelle" sans ligne "capture: <chemin sous public/qc/>"']
  }
  return verifierCaptureDe(capture).problemes
}

const TITRE_SONDE = 'Sonde'
const BLOC_DE_CODE_RE = /^[ \t]*```[^\n]*\n[\s\S]*?^[ \t]*```[ \t]*\r?$/gm
const SHA_RE = /\b[0-9a-f]{7,40}\b/g

/** Les shas que cite la section « ## Sonde » d'un solde `caduc` (`natureDuSolde`), `[]` pour toute
 *  autre nature. PUR. @param {string | null} content @returns {string[]} */
export function shasDeLaSonde(content) {
  if (natureDuSolde(content).nature !== 'caduc') return []
  return [...new Set(sectionDe(content, TITRE_SONDE)?.match(SHA_RE) ?? [])]
}

/** La NATURE du solde (`natureDuSolde`) et sa preuve : `doublon` nomme `#M` ≠ `numero` ;
 *  `caduc` porte une « ## Sonde » à deux blocs de code (commande, sortie) qui nomme un sha ANCÊTRE de
 *  HEAD (`commitEstAncetre`, non joué sur un appel PUR) ; `décidé` porte une « ## Décision » dont une
 *  ligne cite `«…»` avec sa date (`refusDeDecision`, scripts/guards/lib/nature.mjs). */
function checkNature(content, { numero, commitEstAncetre }) {
  const lu = natureDuSolde(content, numero)
  if (lu.erreur) return [lu.erreur]
  if (lu.nature === 'caduc') {
    const sonde = sectionDe(content, TITRE_SONDE)
    if (sonde === null) return ['"NATURE: caduc" sans section "## Sonde" (bloc de code de la commande, bloc de code de sa sortie, sha où le constat ne se reproduit pas)']
    const blocs = sonde.match(BLOC_DE_CODE_RE)?.length ?? 0
    if (blocs < 2) return [`"## Sonde" porte ${blocs} bloc(s) de code — la commande PUIS sa sortie, deux blocs clôturés`]
    const shas = shasDeLaSonde(content)
    if (shas.length === 0) return ['"## Sonde" ne nomme aucun sha — le commit où le constat ne se reproduit pas']
    if (commitEstAncetre && !shas.some((sha) => commitEstAncetre(sha) === true)) {
      return [`"## Sonde" ne nomme aucun commit ANCÊTRE de HEAD (${shas.join(', ')}) — la sonde n'a pas été jouée dans cette histoire`]
    }
  }
  if (lu.nature === 'décidé') {
    const refus = refusDeDecision(sectionDe(content, TITRE_DECISION))
    if (refus) return [refus]
  }
  return []
}

/** La capture que cite la section « ## Recette visuelle » d'un solde, `null` sans section ni ligne
 *  `capture:`. PUR. @param {string | null} content @returns {string | null} */
export function captureDuSolde(content) {
  const section = content ? sectionDe(content, TITRE_RECETTE_VISUELLE) : null
  return section === null ? null : CAPTURE_RE.exec(section)?.[1] ?? null
}

/**
 * Valide le CONTENU d'un solde. `today` = date du jour en `YYYY-MM-DD`.
 * Contexte INJECTÉ (`decisionsDuCommit` le remplit depuis git/le disque, un appel nu ne joue que la grammaire) :
 * `fichiersEmportes` = chemins que le commit emporte ; `lignesEmportees(fichier)` = lignes que le commit y
 * modifie ; `issuesFermees` = tickets fermés par CE commit ; `touchesUi` = l’apport cumulé du ticket touche un écran ;
 * `verifierCaptureDe(chemin)` = contrôle de la capture de recette (voir `verifierCapture`) ;
 * `commitEstAncetre(sha)` / `fichiersDuCommit(sha)` / `lignesDuCommit(sha, fichier)` = l'histoire
 * git, pour « corrigé par <sha> » et la « ## Sonde » d'un solde `caduc` ; `numero` = le ticket que le
 * solde ferme (`checkNature`).
 */
export function validateSolde(content, today, {
  fichiersEmportes = null,
  lignesEmportees = null,
  issuesFermees = [],
  touchesUi = false,
  verifierCaptureDe = () => ({ ok: true, problemes: [] }),
  commitEstAncetre = null,
  fichiersDuCommit = null,
  lignesDuCommit = null,
  numero,
} = {}) {
  if (!content) return { ok: false, problems: ['fichier absent'], refuted: false }

  const problems = []

  const vMatch = VERIFIE_RE.exec(content)
  if (!vMatch) {
    problems.push('ligne "VERIFIE:" absente')
  } else if (vMatch[1].trim().length < MIN_VERIFIE_LEN) {
    problems.push(`"VERIFIE:" trop court (${vMatch[1].trim().length} car., ${MIN_VERIFIE_LEN} requis — décrire concrètement la vérification faite)`)
  }

  problems.push(...checkRestesSection(content, { fichiersEmportes, lignesEmportees, issuesFermees, commitEstAncetre, fichiersDuCommit, lignesDuCommit }))
  problems.push(...checkRecetteVisuelle(content, { touchesUi, verifierCaptureDe }))
  problems.push(...checkNature(content, { numero, commitEstAncetre }))

  const { problems: refutationProblems, refuted } = checkRefutationSection(content)
  problems.push(...refutationProblems)

  if (!content.includes(today)) {
    problems.push(`date du jour (${today}) absente du fichier — solde réchauffé refusé`)
  }

  return { ok: problems.length === 0, problems, refuted }
}
