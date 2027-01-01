// LES ÉTAPES DU TRAIN DE PUBLICATION (`scripts/ops/publier.mjs`) et les purs qu'elles composent.
//
// CLÔTURE, gardée contre une retouche de bonne foi (#1806) : une étape ne tient que son contexte
// (`contexteDe`, `publierTrain.mjs`), qui porte des QUESTIONS (`questionsDuTrain`) et des gestes NOMMÉS aux
// arguments validés (`commit` → `commitDe`, `fusionner`, `abandonnerFusion`, `conclureFusionSansCiblesPures`,
// `pousser`, `tronc`, `npm`,
// `genCode`, `coursesCi`, `coursesDeFile`, `parentsDe`, `jobsEnEchec`, `lirePr`, `ouvrirPr`, `demanderFusion`,
// `lireTicket`, `commenter`, `synchroniserPrincipal`). Le test de clôture (`etapesDuTrain.test.mjs`) refuse
// à ce module toute liaison, importée de n'importe quel module de sa clôture, qui atteint un lancement
// de processus par l'une des SOURCES de capacité de sa table : import d'un module intégré hors de ses
// inertes, import d'un paquet, import d'un module du dépôt qui l'exporte lanceuse ou n'est pas lu,
// import dynamique ou `require`, `createRequire`/`getBuiltinModule`/`binding`, accès ambiant (global
// lu hors de ses inertes), évaluation ; `import.meta` est inerte. Résidu que le test ne garde pas :
// évaluation par `.constructor`, état mutable posé par un autre module, effet au chargement d'un
// module de la clôture (#2073).
import { TRONC } from '../guards/lib/git/reperes.mjs'
import { refusDeGit, reussi } from '../guards/lib/git/verdict.mjs'
import { urlOrigineAcceptee } from '../guards/lib/gitPorte.mjs'
import { corpsDePr } from '../guards/lib/fusionPr.mjs'
import { PLAFOND_RELANCES, phraseDesJobs, prefixeDeFile, verdictJuge } from '../guards/lib/coursesCi.mjs'
import { numerosCites, numerosFermes } from '../guards/lib/fermetures.mjs'
import { DEPOT } from '../guards/lib/ticketsGh.mjs'
import { refusDeSujet } from '../guards/lib/sujetDeCommit.mjs'
import { marqueDe } from '../guards/lib/plageFermante.mjs'
import { estCiblePure } from '../docs/build-all.mjs'
import { resoudreOutilLocal } from '../lancer-local.mjs'
import { correspondGlob } from '../guards/lib/lister.mjs'
import { coupeAuMot } from '../../src/lib/coupeAuMot.mjs'
import { DESTINATIONS, SORTIES_PAR_CLE, remplacerCleJson } from '../agents/compat-core.mjs'

/** Période des sondes de la PR et des courses, en millisecondes. */
export const PERIODE_SONDE_MS = 30_000

/** Reprises qu'un lot tente avant de rendre la main — FUSION d'`origin/main` d'une PR en conflit, ou nouvelle
 *  demande de fusion après une course de file annulée ou une sortie de file sans course en échec : au-delà, la
 *  cause n'est pas le tronc. */
export const BORNE_EJECTIONS = 1

/** Marque d'IDEMPOTENCE du pilotage : elle porte le commit de fusion publié. */
export const marquePublication = (sha) => `<!-- publier: ${sha} -->`

/** Titre de la PR d'une branche : aucun mot fermant (`closing keywords`), la fermeture appartient au
 *  workflow `fermetures.yml`. */
export const titreDePr = (branche) => `publication ${branche}`


// ── Purs : verdicts et mise en forme ───────────────────────────────────────────────────

/**
 * Le refus d'une branche qu'aucun filtre `push.branches` de `ci.yml` (`branchesDePush`,
 * scripts/gates/workflowsDuDepot.mjs) ne déclenche, ou `null`. PUR. Sans course de branche, l'étape
 * `file` attendrait jusqu'à sa borne. `filtres === null` : un `push` sans filtre de branche.
 * @param {string} branche @param {string[]|null} filtres @returns {string|null}
 */
export function refusDeBranche(branche, filtres) {
  if (filtres === null || filtres.some((f) => correspondGlob(branche, f))) return null
  return `la branche ${branche} ne déclenche pas \`ci.yml\` (push.branches : ${filtres.join(', ') || 'aucun `push`'}) : aucune course de branche, la file ne l’accepterait pas — publier depuis une branche qu’un de ces filtres nomme`
}

/**
 * Les refus de l'ÉTAT LOCAL que l'étape `preflight` oppose avant toute lecture d'origin, dans son ordre : rebase
 * entamé (`entame`, `rebaseEntame` de gitPorte.mjs), HEAD détachée hors publication isolée, branche hors des
 * `push.branches` de `ci.yml` (`refusDeBranche` ; `lireFiltres` rend ceux de `filtresDePushDe`, son exception est un
 * refus), vitest absent de l'arbre `racine` (`resoudreOutilLocal`, #5616). Le préflight rend le premier ; l'essai à
 * blanc des portes (`scripts/git-hooks/essai.mjs`) les rend tous.
 * @param {{ racine: string, entame: string | null, detachee: boolean, publication: boolean, branche: string, lireFiltres: () => string[] | null }} etat
 * @returns {string[]}
 */
export function refusDeLEtatLocal({ racine, entame, detachee, publication, branche, lireFiltres }) {
  const refus = []
  if (entame) refus.push(`rebase interrompu (${entame}) : \`git rebase --abort\` ou \`--continue\` à la main, puis \`--reprendre\``)
  if (detachee && !publication) refus.push('HEAD DÉTACHÉ : le train publie une branche, pas un sha errant')
  else try {
    const horsCi = refusDeBranche(branche, lireFiltres())
    if (horsCi) refus.push(horsCi)
  } catch (e) {
    refus.push(e.message)
  }
  const outil = resoudreOutilLocal(racine, 'vitest', 'vitest')
  if (outil.refus) refus.push(outil.refus)
  return refus
}

/**
 * La course de file la plus récente de la PR `numero` sur la tête `tete`, ou `null`. `courses`
 * triées ; `parentsDe(sha)` rend `{ok, parents}`. Méthode MERGE (scripts/ops/ruleset-main.mjs) : le
 * commit de file de la tête a `tete` pour parent — la course d'une entrée antérieure de la même PR,
 * éjectée, n'est pas celle de la tête. Une course d'`ecartees` (`coursesDeFileTerminees`) non plus (#2392).
 */
export const courseDeFile = (courses, numero, { tete, parentsDe, ecartees = new Set() }) =>
  (courses ?? []).find((c) => {
    if (!String(c?.headBranch ?? '').startsWith(prefixeDeFile(numero)) || ecartees.has(c.databaseId)) return false
    const vu = parentsDe(String(c.headSha ?? ''))
    return vu.ok && vu.parents.includes(tete)
  }) ?? null

/** Les `databaseId` des courses de file TERMINÉES de la PR `numero` (#2392, #5234). PUR. */
export const coursesDeFileTerminees = (courses, numero) => (courses ?? [])
  .filter((c) => String(c?.headBranch ?? '').startsWith(prefixeDeFile(numero)) && String(c.status ?? 'completed') === 'completed')
  .map((c) => c.databaseId)

/**
 * Une PR de l'API REST (`GET /repos/{owner}/{repo}/pulls`), réduite à ce que le train lit. PUR.
 * `mergeable_state` n'est rendu que par la lecture d'UNE PR (`GET …/pulls/{n}`), et GitHub le calcule
 * en différé : `conflit` vaut `true` sur `dirty`, `null` sur `unknown` ou absent (calcul en cours),
 * `false` sinon.
 * @returns {{numero:number, etat:'ouverte'|'fusionnee'|'fermee', tete:string,
 *   fusion:string|null, conflit:boolean|null}}
 */
export const prDeRest = (p) => ({
  numero: p.number,
  etat: p.merged_at ? 'fusionnee' : p.state === 'open' ? 'ouverte' : 'fermee',
  tete: p.head?.sha ?? null,
  fusion: p.merged_at ? p.merge_commit_sha ?? null : null,
  conflit: p.mergeable_state === 'dirty' ? true : p.mergeable_state === 'unknown' || p.mergeable_state == null ? null : false,
})

/**
 * La PR d'une branche parmi ses PR réduites (`prDeRest`, récentes d'abord) : l'OUVERTE, sinon la
 * FUSIONNÉE dont la tête est `tete`. PUR.
 * @returns {object|null}
 */
export function prDeLaBranche(prs, tete) {
  const liste = prs ?? []
  return liste.find((p) => p?.etat === 'ouverte')
    ?? liste.find((p) => p?.etat === 'fusionnee' && p?.tete === tete)
    ?? null
}

/**
 * Où en est la PR `pr` de la tête `tete`. PUR. L'appartenance à la file n'est exposée qu'en GraphQL
 * (#1804) : une PR `ouverte` sur la tête est jugée par la demande de fusion de l'étape `file`.
 * @returns {'fusionnee'|'absente'|'tete-changee'|'ouverte'}
 */
export function etatDeLaPr(pr, tete) {
  if (!pr) return 'absente'
  if (pr.etat === 'fusionnee') return 'fusionnee'
  if (pr.tete !== tete) return 'tete-changee'
  return 'ouverte'
}

// #2578
export function estMiroir(chemin, lire) {
  const c = String(chemin ?? '').replace(/\\/g, '/')
  if (!c) return false
  if (DESTINATIONS.some((r) => c === r || c.startsWith(`${r}/`))) return !SORTIES_PAR_CLE.has(c) || seuleLaCleGereeAChange(c, lire)
  return false
}

/** Le disque de la sortie par clé `chemin` égale-t-il son texte de HEAD, la seule clé gérée remplacée
 *  par celle du disque ? Disque absent, illisible en JSON ou sans la clé : non. PURE. */
function seuleLaCleGereeAChange(chemin, lire) {
  const { tete, disque } = lire?.(chemin) ?? { tete: null, disque: null }
  if (disque === null) return false
  const cle = SORTIES_PAR_CLE.get(chemin)
  try {
    const valeur = JSON.parse(disque)?.[cle]
    return valeur !== undefined && remplacerCleJson(tete, cle, valeur) === disque
  } catch {
    return false
  }
}

// #2578
export function partitionSales(chemins, lire) {
  const derives = []
  const manuscrits = []
  for (const c of chemins ?? []) (estMiroir(c, lire) ? derives : manuscrits).push(c)
  return { derives, manuscrits }
}

/** Le partage (`partitionSales`) des chemins sales du train, `chemins` lus à l'arbre par défaut. */
const salesDuTrain = (ctx, chemins = ctx.questions.cheminsSales()) => partitionSales(chemins, ctx.questions.textesDe)

/** Motif du commit des miroirs de configuration. */
export const MOTIF_MIROIRS = 'miroirs de configuration produits par les hooks'

/** Motif de la fusion d'`origin/main` qui REPREND une PR que le serveur ne fusionne pas : en conflit
 *  avec la base. */
export const MOTIF_REPRISE = 'fusion d’origin/main : reprise d’une PR que la file de fusion refuse'

/** Motif du commit des stocks de sites régénérés après une fusion du tronc. */
export const MOTIF_STOCKS = 'stocks de sites régénérés au point fixe après fusion du tronc'

/** Refus commun aux commits du train : sans `#N`, la porte du commit refuserait le message. */
export const REFUS_SANS_TICKET =
  'aucun `#N` cité par la plage : le commit du train n’aurait aucun ticket, et la porte du commit le refuse — cite un ticket dans un commit de la plage'

/** La PLAGE dont les `#N` légitiment un commit du train : les commits de la branche absents du tronc. */
export const PLAGE_DE_CITATIONS = `${TRONC.suivi}..HEAD`

/**
 * Message d'un commit du train (`chore(config)` des dérivés, `chore(merge)` de la reprise). PURE — une
 * seule forme. Le SUJET tient la règle du dépôt (`scripts/guards/lib/sujetDeCommit.mjs`, mesurée ici
 * par `refusDeSujet`, jamais par un compte recopié) ; le MOTIF va au CORPS. Quand les `refs` d'une
 * plage chargée feraient déborder le sujet, elles descendent au corps : `numerosCites` lit le message
 * ENTIER (`scripts/guards/lib/fermetures.mjs`), corps compris.
 * @param {{portee:string, titre:string, numeros:string[], motif:string}} p
 */
export const messageDuTrain = ({ portee, titre, numeros, motif }) => {
  const refs = numeros.map((n) => `refs #${n}`).join(' ')
  const avecRefs = `${portee}: ${refs} — ${titre}\n\n${motif}\n`
  if (refs && refusDeSujet(avecRefs) === null) return avecRefs
  return `${portee}: ${titre}\n\n${motif}\n${refs ? `\n${refs}\n` : ''}`
}

/**
 * La FIN d'une sortie de commande — là où une porte imprime son verdict. PURE : les lignes `⛔` si
 * la sortie en porte, sinon ses `max` DERNIERS caractères.
 */
export const finDeSortie = (texte, max = 400) => {
  const t = String(texte ?? '').trim()
  const refus = t.split(/\r?\n/).filter((l) => l.includes('⛔'))
  if (refus.length) return refus.join('\n').slice(-max)
  return t.slice(-max)
}

/** Première ligne d'un message de commit, coupée au mot vers `max` (`coupeAuMot`). PURE. */
export const titreDeCommit = (message, max = 120) => {
  const ligne = String(message ?? '').split('\n')[0].trim()
  return coupeAuMot(ligne, max)
}

/**
 * Corps du commentaire de pilotage d'UN ticket. PURE — la marque est TOUJOURS la dernière ligne.
 * @param {{numero:string, base:string, tete:string, fusion:string, commits:{sha:string,message:string}[],
 *   file:{pr?:number, attenteSecondes?:number},
 *   ferme:boolean, fermeParCi?:boolean, fermeAutrement?:boolean}} p
 */
export function corpsDePilotage({ numero, base, tete, fusion, commits, file, ferme, fermeParCi = false, fermeAutrement = false }) {
  const court = (sha) => String(sha ?? '').slice(0, 9)
  const lignes = [
    `## Publication ${court(fusion)}`,
    '',
    `Plage publiée : \`${court(base)} → ${court(tete)}\`, entrée sur \`main\` par le commit de file \`${court(fusion)}\`.`,
    '',
    `### Commits (${commits.length})`,
    ...commits.map((c) => `- \`${court(c.sha)}\` ${titreDeCommit(c.message)}`),
    '',
    '### File de fusion',
    file?.pr ? `- PR #${file.pr} : https://github.com/${DEPOT}/pull/${file.pr}` : '- PR non lue.',
  ]
  if (typeof file?.attenteSecondes === 'number')
    lignes.push(`- attente de la file : ${(file.attenteSecondes / 60).toFixed(1)} min (temps d’attente, pas de machine locale).`)
  lignes.push('')
  if (fermeAutrement) lignes.push(`#${numero} était déjà FERMÉ par un autre geste que cette publication.`)
  else if (fermeParCi) lignes.push(`#${numero} a été FERMÉ par la CI (job \`fermetures\`) sur cette publication.`)
  else if (ferme) lignes.push(`Ce commit FERME #${numero} : fermeture par le job \`fermetures\` de la CI.`)
  else lignes.push(`#${numero} est rattaché (\`refs\`) par cette publication, non fermé.`)
  lignes.push('', marquePublication(fusion))
  return `${lignes.join('\n')}\n`
}


/** Les `#N` cités par les commits de la branche absents du tronc, dédupliqués. */
function numerosDeLaPlage(questions) {
  return [...new Set(questions.commitsDeLaPlage(PLAGE_DE_CITATIONS).flatMap((c) => numerosCites(c.message)))]
}

/**
 * COMMIT des MIROIRS de configuration : stage des chemins EXPLICITES, message qui cite les tickets de
 * la plage, `journal.tete` avancé.
 * @param {object} ctx @param {{chemins:string[], numeros:string[], journal:object}} p
 * @returns {{ok:boolean, raison?:string, detail?:object, dit?:string}}
 */
function commettreMiroirs(ctx, { chemins, numeros, journal }) {
  const commit = ctx.commit({ message: messageDuTrain({ portee: 'chore(config)', titre: 'miroirs de configuration', numeros, motif: MOTIF_MIROIRS }), chemins })
  if (!reussi(commit)) return { ok: false, raison: `\`git add\` puis \`git commit\` des miroirs ont échoué : ${refusDeGit(commit)}` }
  journal.tete = ctx.tete
  return { ok: true, detail: { chemins, numeros }, dit: `${chemins.length} miroir(s) commis — tête ${journal.tete.slice(0, 9)}` }
}


/**
 * Régénère les stocks de sites au point fixe (`npm run stocks:regen`, `regenStock.mts --tous`) quand la
 * branche a absorbé le tronc pendant le lot, puis commet ceux qu'elle a écrits. Une fusion sous pilote
 * (`merge-stocks.mjs`) rend l'union des côtés, pas la mesure de l'arbre fusionné (#2525). Les chemins
 * commis sont les manuscrits sales dont l'attribut `merge` vaut `stocks` ; tout autre manuscrit sale
 * est laissé au contrôle de l'étape, rien n'est commis. Une croissance refusée par la porte du commit
 * reste rouge : le train n'écrit jamais de `CLIQUET:`.
 * @returns {{ok: true, dit?: string} | {ok: false, raison: string}}
 */
function regenererStocks(ctx, journal) {
  const vu = ctx.npm('stocks:regen')
  if (vu.status !== 0)
    return { ok: false, raison: `\`npm run stocks:regen\` a rendu ${vu.status ?? vu.signal} après la fusion du tronc : stocks de sites non régénérés (sortie au journal du train)` }
  const { manuscrits } = salesDuTrain(ctx)
  const attributs = ctx.questions.attributsDeFusion(manuscrits)
  const stocks = manuscrits.filter((c) => attributs.get(c) === 'stocks')
  if (!stocks.length || stocks.length !== manuscrits.length) return { ok: true }
  const numeros = numerosDeLaPlage(ctx.questions)
  if (!numeros.length) return { ok: false, raison: REFUS_SANS_TICKET }
  const commit = ctx.commit({ message: messageDuTrain({ portee: 'chore(stocks)', titre: 'stocks de sites', numeros, motif: MOTIF_STOCKS }), chemins: stocks })
  if (!reussi(commit))
    return { ok: false, raison: `commit des stocks de sites régénérés REFUSÉ par la porte du commit (une croissance née de la fusion du tronc : \`CLIQUET:\` à écrire à la main) :\n${stocks.map((c) => `    ${c}`).join('\n')}\n${refusDeGit(commit)}` }
  journal.tete = ctx.tete
  return { ok: true, dit: `${stocks.length} stock(s) de sites régénéré(s) commis — tête ${journal.tete.slice(0, 9)}` }
}

// #2801
export function finaliserFusion(ctx, journal) {
  const base = ctx.questions.baseAuTronc()
  const { manuscrits } = salesDuTrain(ctx)
  const attributs = ctx.questions.attributsDeFusion(manuscrits)
  const stocksSales = manuscrits.some((c) => attributs.get(c) === 'stocks')
  if (journal.base && base !== journal.base && (journal.baseFinalisee !== base || stocksSales)) {
    const stocks = regenererStocks(ctx, journal)
    if (!stocks.ok) return stocks
    if (stocks.dit) ctx.journaliser(`[publier] finalisation — ${stocks.dit}\n`)
  }
  const sales = salesDuTrain(ctx)
  if (sales.manuscrits.length) return { ok: false, raison: `arbre NON COMMITÉ (${sales.manuscrits.length}) — on ne publie que du committé :\n${sales.manuscrits.map((c) => `    ${c}`).join('\n')}` }
  if (sales.derives.length) {
    const numeros = numerosDeLaPlage(ctx.questions)
    if (!numeros.length) return { ok: false, raison: REFUS_SANS_TICKET }
    const commit = commettreMiroirs(ctx, { chemins: sales.derives, numeros, journal })
    if (!commit.ok) return commit
  }
  journal.baseFinalisee = base
  return { ok: true }
}

/** La course de BRANCHE de la tête `tete`, jugée (`verdictJuge`) ; une lecture indisponible est `illisible`. */
function brancheJugee(ctx, tete) {
  const vues = ctx.coursesCi(tete)
  return vues.disponible ? verdictJuge(vues.valeur, tete, ctx.jobsEnEchec) : { etat: 'illisible', raison: vues.raison }
}

/**
 * Ce que la course de branche jugée `ci` (`brancheJugee`) dit de la PR `pr` sur la tête `tete`. PUR. `null` :
 * verte. `{raison}` : rouge, ou annulée à son `PLAFOND_RELANCES`ᵉ essai. `{dit}` : on attend — en vol,
 * absente, illisible, ou annulée sous le plafond (#2392).
 */
function issueDeBranche(ci, pr, tete) {
  if (ci.etat === 'verte') return null
  if (ci.etat !== 'rouge' && ci.etat !== 'annulee')
    return { dit: `course de la branche ${ci.etat === 'illisible' ? `illisible : ${ci.raison}` : ci.etat}` }
  const id = ci.course.databaseId
  const essai = ci.course.attempt ?? 1
  const jobs = ci.jobsIllisibles ? ` (jobs illisibles : ${ci.jobsIllisibles})` : ci.rouges ? ` (${phraseDesJobs(ci)})` : ''
  const course = `course CI ${ci.etat} de la branche sur ${tete.slice(0, 9)}${jobs}`
  const url = `https://github.com/${DEPOT}/actions/runs/${id}`
  if (ci.etat === 'rouge') return { raison: `${course} — la PR #${pr.numero} n’entre pas dans la file : ${url}` }
  if (essai < PLAFOND_RELANCES) return { dit: `${course}, essai ${essai}/${PLAFOND_RELANCES} : ${url}` }
  return { raison: `${course}, essai ${essai}/${PLAFOND_RELANCES} — \`gh run rerun ${id} --failed\` puis \`npm run ops:publier -- --reprendre\` — la PR #${pr.numero} n’entre pas dans la file : ${url}` }
}

/**
 * Une PR mise en file y est encore, ou en a été ÉJECTÉE (`merge-queue-reject.md`, « will be removed
 * from the queue »). La course de branche et le CONFLIT avec la base se jugent en tête de l'étape
 * `file`. Une course de file rouge ATTRIBUÉE à la PR est un ROUGE nommé, ses jobs et son URL : la course
 * de branche ne joue qu'un sous-ensemble des gates (#3412, en-tête de `ci.yml`), donc ce rouge est d'abord
 * celui de la PR, et une fusion d'`origin/main` rejouerait le même arbre en file. Elle n'est attribuée que
 * si `G^1`, le premier parent de son commit de file, est dans `origin/main` ; sinon GitHub reconstruit
 * l'entrée (`managing-a-merge-queue.md` l.104-109) et on attend. Des jobs illisibles se NOMMENT. Une course
 * de file EN VOL ou ANNULÉE se juge sur ses jobs déjà conclus (#4197) : annulée sans job rouge, elle se redemande
 * sur la même tête (#2392) ; `ecartees` : les courses terminées avant la demande (`coursesDeFileTerminees`).
 * @returns {{attendre:true, dit:string}|{redemander:true, raison:string}|{rouge:true, raison:string}}
 */
function causeDEjection(ctx, pr, tete, ecartees, sortieDeFile) {
  const vues = ctx.coursesDeFile()
  if (!vues.disponible) return { attendre: true, dit: `courses de file illisibles : ${vues.raison}` }
  const course = courseDeFile(vues.valeur, pr.numero, { tete, parentsDe: ctx.parentsDe, ecartees })
  const juge = course ? verdictJuge([course], course.headSha, ctx.jobsEnEchec) : { etat: 'absente' }
  const { etat } = juge
  if (!['rouge', 'annulee'].includes(etat)) return sortieDeFile
    ? { redemander: true, raison: `PR #${pr.numero} sortie de la file sans course en échec (course de file ${etat})` }
    : { attendre: true, dit: `course de file ${etat}` }
  const url = `https://github.com/${DEPOT}/actions/runs/${course.databaseId}`
  const base = ctx.parentsDe(course.headSha).parents?.[0]
  const vuTronc = ctx.tronc()
  if (!vuTronc.disponible) return { attendre: true, dit: `course de file ${etat} ${url}, origin non consultable : ${refusDeGit(vuTronc)}` }
  const dansLeTronc = base && vuTronc.sha ? ctx.questions.estAncetre(base, vuTronc.sha) : null
  if (!(dansLeTronc?.disponible && !dansLeTronc.absent && dansLeTronc.valeur))
    return { attendre: true, dit: `course de file ${etat} ${url} sur un groupe (G^1 ${String(base ?? '?').slice(0, 9)} hors d’${TRONC.suivi}) : GitHub reconstruit l’entrée` }
  if (juge.jobsIllisibles) return { rouge: true, raison: `PR #${pr.numero} éjectée par la course ${url} ; jobs illisibles : ${juge.jobsIllisibles}` }
  const jobs = phraseDesJobs(juge) || 'aucun job nommé'
  if (juge.etat === 'annulee') return { redemander: true, raison: `PR #${pr.numero} éjectée par la course ${url} ANNULÉE — ${jobs}` }
  return { rouge: true, raison: `PR #${pr.numero} éjectée par la course ${url} — ${jobs}` }
}

/** Le refus d'une reprise au-delà de `BORNE_EJECTIONS`, ou `null`. PUR. */
const ejectionHorsBorne = (journal, cause) => (journal.ejections ?? 0) >= BORNE_EJECTIONS
  ? `${cause.raison} — reprise une ${(journal.ejections ?? 0) + 1}ᵉ fois, au-delà de la borne (${BORNE_EJECTIONS})`
  : null

/**
 * Reprise BORNÉE d'une PR que le serveur ne fusionne pas (#2178, design v3 ; #2525) : en conflit avec la
 * base, relue avant ou après la demande. FUSION d'`origin/main` dans la branche — jamais un rebase —,
 * puis finalisation des stocks et miroirs, `push-branche`, `pr` et `file` se rejouent.
 * Un conflit dont TOUS les chemins sont des cibles PURES (`estCiblePure`) se conclut en les retirant
 * de l'index, puis les cibles de code se produisent (`post-merge` ne joue pas sur un `git commit`) ;
 * tout autre conflit abandonne la fusion.
 */
// #2626
function fusionnerDansTrain(ctx, journal, cause, de = TRONC.suivi) {
  const numeros = numerosDeLaPlage(ctx.questions)
  if (!numeros.length) return { ok: false, raison: REFUS_SANS_TICKET }
  const message = messageDuTrain({ portee: 'chore(merge)', titre: `fusion de ${de} dans ${ctx.branche}`, numeros, motif: MOTIF_REPRISE })
  const vu = ctx.fusionner({ message, ...(de === TRONC.suivi ? {} : { de }) })
  if (!reussi(vu)) {
    // #2203
    const conflits = ctx.questions.cheminsEnConflit()
    const pures = conflits.length > 0 && conflits.every((c) => estCiblePure(c, ctx.generators))
    const conclue = pures ? ctx.conclureFusionSansCiblesPures({ chemins: conflits, message }) : null
    if (!conclue || !reussi(conclue)) {
      if (conflits.length) ctx.abandonnerFusion()
      return {
        ok: false,
        raison: `${cause.raison} — fusion de ${de} REFUSÉE${conflits.length ? ` (CONFLIT, abandonnée) — fichiers :\n${conflits.map((f) => `    ${f}`).join('\n')}\n  → \`git merge ${de}\` à la main, puis \`--reprendre\`` : ''} : ${refusDeGit(vu)}${conclue ? `\n  retrait des cibles pures en échec : ${refusDeGit(conclue)}` : ''}`,
      }
    }
    const code = ctx.genCode()
    if (code.status !== 0)
      return { ok: false, raison: `${cause.raison} — fusion conclue, mais les cibles de code ne sont pas produites (\`npm run gen\` a rendu ${code.status ?? code.signal})${code.stderr ? `\n${finDeSortie(code.stderr)}` : ''}` }
  }
  const finalisation = finaliserFusion(ctx, journal)
  if (!finalisation.ok) return finalisation
  journal.tete = ctx.tete
  return { ok: true, dit: `${cause.raison} — ${de} fusionné (tête ${journal.tete.slice(0, 9)})` }
}

function reprendreEnConflit(ctx, journal, cause) {
  const horsBorne = ejectionHorsBorne(journal, cause)
  if (horsBorne) return { ok: false, raison: `${horsBorne} : la cause n’est pas le tronc` }
  const vuTronc = ctx.tronc()
  if (!vuTronc.disponible) return { ok: false, raison: `${cause.raison} — origin non consultable pour la reprise : ${refusDeGit(vuTronc)}` }
  const fusion = fusionnerDansTrain(ctx, journal, cause)
  if (!fusion.ok) return fusion
  journal.ejections = (journal.ejections ?? 0) + 1
  journal.tete = ctx.tete
  return {
    ok: true,
    relancer: ['push-branche', 'pr', 'file'],
    dit: `${cause.raison} — ${TRONC.suivi} fusionné (tête ${journal.tete.slice(0, 9)}) : le train reprend au push`,
  }
}

/** La table des ÉTAPES : nom, `jouer(ctx, journal)`, `dejaFaite(ctx, journal)`. Ajouter une étape,
 *  c'est ajouter UNE entrée ici — rien d'autre. */
export const ETAPES = [
  {
    nom: 'preflight',
    // TOUJOURS rejouée : elle EST la garde. Elle pose la tête et, sur un lot neuf, la base du lot
    // (`merge-base origin/main HEAD`) utilisée par la finalisation.
    dejaFaite: () => false,
    jouer(ctx, journal) {
      const { racine, questions } = ctx
      const [refusLocal] = refusDeLEtatLocal({
        racine, entame: questions.rebaseEntame(), detachee: questions.brancheDe() === null, publication: Boolean(ctx.publication),
        branche: ctx.branche, lireFiltres: () => ctx.filtresDePush,
      })
      if (refusLocal) return { ok: false, raison: refusLocal }
      const origine = questions.origineDe()
      if (!urlOrigineAcceptee(origine)) return { ok: false, raison: `origin étranger au dépôt : ${origine ?? 'illisible'}` }
      const vuFetch = ctx.tronc()
      if (!vuFetch.disponible) return { ok: false, raison: `origin non consultable : ${refusDeGit(vuFetch)}` }
      // #2328 A3
      const fusions = questions.verdictDesFusions()
      if (!fusions.ok) return { ok: false, raison: fusions.texte }
      const finalisation = finaliserFusion(ctx, journal)
      if (!finalisation.ok) return finalisation
      // Une branche déjà fusionnée (étape `file` verte) n'a plus rien d'absent du tronc : sa reprise
      // rejoue le pilotage.
      if (!journal.etapes.file?.detail?.fusion && !questions.combienDe([PLAGE_DE_CITATIONS]))
        return { ok: false, raison: `rien à publier : ${PLAGE_DE_CITATIONS} est VIDE` }
      journal.base ??= questions.baseAuTronc()
      if (!journal.base) return { ok: false, raison: `aucune base commune entre ${TRONC.suivi} et HEAD` }
      journal.tete = ctx.tete
      const rattraper = journal.publication?.rattraper
      if (rattraper) {
        const ascendance = questions.estAncetre(rattraper, 'HEAD')
        if (!ascendance.disponible || ascendance.absent)
          return { ok: false, raison: `rattrapage de ${rattraper} : ascendance indéterminée` }
        if (!ascendance.valeur) {
          const fusion = fusionnerDansTrain(ctx, journal, { raison: `publication précédente ${rattraper}` }, rattraper)
          if (!fusion.ok) return fusion
          ctx.journaliser(`[publier] preflight — ${fusion.dit}\n`)
        }
      }
      return {
        ok: true,
        detail: { base: journal.base },
        dit: `arbre propre, origin consultable, outillage local posé, base ${journal.base.slice(0, 9)}`,
      }
    },
  },
  {
    // PUSH DE LA BRANCHE : il déclenche la CI de la tête, que la PR exige verte avant d'entrer dans la
    // file. `--force-with-lease` : il n'écrase que ce qu'on a lu (`pousser`, git/ecriture.mjs).
    nom: 'push-branche',
    dejaFaite(ctx, journal) {
      if (!journal.tete) return false
      return ctx.questions.shaDe(`origin/${ctx.branche}`) === journal.tete
    },
    jouer(ctx, journal) {
      if (!journal.publication || typeof journal.publication.bail !== 'string')
        return { ok: false, raison: 'publication sans bail distant capturé : relancer le train depuis son lanceur' }
      const vu = ctx.pousser({ vers: `refs/heads/${ctx.branche}`, bail: journal.publication.bail })
      if (!reussi(vu))
        return { ok: false, raison: `push de la branche REFUSÉ :\n${refusDeGit(vu)}` }
      journal.publication.bail = journal.tete
      journal.publication.publie = journal.tete
      return { ok: true, dit: `${journal.tete.slice(0, 9)} poussé sur ${ctx.branche} — la course de branche juge` }
    },
  },
  {
    // #2626 ; #5103 : l'étape ouvre la PR sans l'armer — l'armement attend la course de branche verte, à l'étape `file`.
    nom: 'pr',
    dejaFaite(ctx, journal) {
      const vu = ctx.lirePr()
      return vu.ok && ['fusionnee', 'ouverte'].includes(etatDeLaPr(prDeLaBranche(vu.prs, journal.tete), journal.tete))
    },
    jouer(ctx, journal) {
      const lu = ctx.lirePr()
      if (!lu.ok) return { ok: false, raison: `PR de ${ctx.branche} illisible : ${lu.raison}` }
      let pr = prDeLaBranche(lu.prs, journal.tete)
      if (!pr) {
        const ouverte = ctx.ouvrirPr({
          titre: titreDePr(ctx.branche),
          corps: corpsDePr(journal.tete),
        })
        if (!ouverte.ok) return { ok: false, raison: `\`POST /repos/{owner}/{repo}/pulls\` REFUSÉ : ${ouverte.raison}` }
        const relu = ctx.lirePr()
        pr = relu.ok ? prDeLaBranche(relu.prs, journal.tete) : null
        if (!pr) return { ok: false, raison: `PR de ${ctx.branche} créée mais illisible${relu.ok ? '' : ` : ${relu.raison}`}` }
      }
      const etat = etatDeLaPr(pr, journal.tete)
      if (etat === 'fusionnee') return { ok: true, detail: { pr: pr.numero }, dit: `PR #${pr.numero} déjà fusionnée` }
      if (etat !== 'ouverte') return { ok: false, raison: `PR #${pr.numero} : ${etat}, tête publiée ${journal.tete}` }
      return { ok: true, detail: { pr: pr.numero }, dit: `PR #${pr.numero} ouverte sur ${journal.tete.slice(0, 9)}` }
    },
  },
  {
    // #2178 ; #2437 ; #2392 ; https://docs.github.com/en/graphql/reference/input-objects#enqueuepullrequestinput
    nom: 'file',
    dejaFaite(ctx, journal) {
      const vue = journal.etapes.file
      return vue?.etat === 'vert' && vue.tete === ctx.tete && Boolean(vue.detail?.fusion)
    },
    jouer(ctx, journal) {
      const debut = ctx.maintenant()
      const fin = debut + ctx.options.fileTimeoutMin * 60_000
      // Le compte de la PREMIÈRE issue qui le porte (`fusionDePr`).
      let compte = null
      const attendu = (v) => ({ ...v, detail: { ...(v.detail ?? {}), ...(compte ? { compte } : {}), attenteSecondes: (ctx.maintenant() - debut) / 1000 } })
      const sousLeCompte = (issue) => (issue.compte ? ` sous le compte « ${issue.compte} »` : '')
      const noterLeCompte = (issue) => {
        if (compte || !issue.compte) return
        compte = issue.compte
        ctx.journaliser(issue.deja && issue.statut === 'enqueued'
          ? `[publier] file — déjà en file, constaté sous le compte « ${compte} »\n`
          : `[publier] file — demande de fusion sous le compte « ${compte} »\n`)
      }
      const fusionnee = (pr, fusion) =>
        attendu({ ok: true, detail: { pr: pr.numero, fusion }, dit: `PR #${pr.numero} fusionnée en ${String(fusion ?? '?').slice(0, 9)}` })
      // #2626
      let demande = null
      // Le refus de la demande (`{pr, raison}`), en attente de la relecture de la PR : un conflit la
      // reprend, une PR propre le rend ; aucune nouvelle demande tant qu'il est posé.
      let refus = null
      const refuser = (pr, raison) => { refus = { pr: pr.numero, raison }; demande = null }
      const ecartees = new Set()
      const ecarterLesCoursesTerminees = (courses, numero) => {
        for (const id of coursesDeFileTerminees(courses, numero)) ecartees.add(id)
      }
      const patienter = () => ctx.dormir(Math.max(0, Math.min(PERIODE_SONDE_MS, fin - ctx.maintenant())))
      while (ctx.maintenant() < fin) {
        const lu = ctx.lirePr()
        if (!lu.ok) ctx.journaliser(`[publier] file — PR illisible : ${lu.raison}\n`)
        else {
          const pr = prDeLaBranche(lu.prs, journal.tete)
          const etat = etatDeLaPr(pr, journal.tete)
          ctx.journaliser(`[publier] file — ${etat}${pr ? ` (PR #${pr.numero})` : ''}\n`)
          if (etat === 'fusionnee') return fusionnee(pr, pr.fusion)
          if (etat === 'absente') return attendu({ ok: false, raison: `aucune PR ouverte ni fusionnée pour ${ctx.branche} à ${journal.tete.slice(0, 9)}` })
          if (etat === 'tete-changee') {
            const avant = ctx.questions.estAncetre(pr.tete, journal.tete)
            if (!(avant.disponible && !avant.absent && avant.valeur))
              return attendu({ ok: false, raison: `la PR #${pr.numero} porte ${String(pr.tete).slice(0, 9)}, pas la tête publiée ${journal.tete.slice(0, 9)} : un push hors du train — relancer \`npm run ops:publier\`` })
            ctx.journaliser(`[publier] file — la PR #${pr.numero} porte ${String(pr.tete).slice(0, 9)}, ancêtre de la tête publiée : GitHub n’a pas encore vu le push\n`)
            patienter()
            continue
          }
          const branche = issueDeBranche(brancheJugee(ctx, journal.tete), pr, journal.tete)
          if (branche?.raison) return attendu({ ok: false, detail: { pr: pr.numero }, raison: branche.raison })
          if (branche) ctx.journaliser(`[publier] file — ${branche.dit}\n`)
          // #2525
          if (pr.conflit === true) return attendu(reprendreEnConflit(ctx, journal, { raison: `PR #${pr.numero} en CONFLIT avec la base` }))
          // #5103 : la file éjecte une PR entrée avant que la course de branche de sa tête ait conclu.
          if (branche) {
            patienter()
            continue
          }
          if (refus) {
            if (pr.conflit === false) return attendu({ ok: false, detail: { pr: refus.pr }, raison: refus.raison })
            ctx.journaliser(`[publier] file — PR #${pr.numero} : demande refusée, conflit avec la base pas encore jugé par GitHub\n`)
            patienter()
            continue
          }
          // #5037 : la file éjecte en INVALID_MERGE_COMMIT une PR armée avant que GitHub ait jugé sa fusionnabilité.
          if (!demande && pr.conflit === null) {
            ctx.journaliser(`[publier] file — PR #${pr.numero} : fusionnabilité pas encore jugée par GitHub\n`)
            patienter()
            continue
          }
          let issue = ctx.etatFileDePr({ numero: pr.numero, sha: journal.tete })
          noterLeCompte(issue)
          if (!issue.ok || issue.statut === 'anomalie')
            return attendu({ ok: false, detail: { pr: pr.numero }, raison: `lecture de file de la PR #${pr.numero} REFUSÉE${sousLeCompte(issue)} : ${issue.raison}` })
          const fileMasquee = issue.fileObservable === false
          if (!demande && fileMasquee) {
            const vues = ctx.coursesDeFile()
            if (!vues.disponible) {
              ctx.journaliser(`[publier] file — courses de file illisibles avant la demande : ${vues.raison}\n`)
              patienter()
              continue
            }
            ecarterLesCoursesTerminees(vues.valeur, pr.numero)
            let refusDesParents = null
            const course = courseDeFile(vues.valeur, pr.numero, {
              tete: journal.tete,
              parentsDe(sha) {
                const parents = ctx.parentsDe(sha)
                if (!parents.ok) refusDesParents ??= parents.raison ?? 'réponse indisponible'
                return parents
              },
              ecartees,
            })
            if (course) demande = 'armed'
            else if (refusDesParents !== null) {
              ctx.journaliser(`[publier] file — parents du groupe illisibles avant la demande : ${refusDesParents}\n`)
              patienter()
              continue
            }
          }
          if (!demande && !issue.statut) {
            issue = ctx.demanderFusion({ numero: pr.numero, sha: journal.tete })
            noterLeCompte(issue)
            if (!issue.ok) {
              refuser(pr, `demande de fusion de la PR #${pr.numero} REFUSÉE${sousLeCompte(issue)} : ${issue.raison}`)
              continue
            }
          }
          if (issue.statut === 'merged') return fusionnee(pr, issue.fusion)
          if (!demande && !fileMasquee && ['armed', 'enqueued'].includes(issue.statut)) {
            const vues = ctx.coursesDeFile()
            if (vues.disponible) ecarterLesCoursesTerminees(vues.valeur, pr.numero)
            else ctx.journaliser(`[publier] file — courses de file illisibles à la demande : ${vues.raison}\n`)
          }
          if (issue.statut === 'enqueued' || (issue.statut === 'armed' && issue.fileObservable === false)) demande = issue.statut
          if (issue.statut === 'armed') ctx.journaliser(`[publier] file — PR #${pr.numero} armée, GitHub attend les checks\n`)
          if (demande) {
            const sortieDeFile = demande === 'enqueued' && issue.statut !== 'enqueued'
            const cause = causeDEjection(ctx, pr, journal.tete, ecartees, sortieDeFile)
            if (cause.attendre) ctx.journaliser(`[publier] file — PR #${pr.numero} : ${cause.dit}\n`)
            else if (cause.redemander) {
              const horsBorne = ejectionHorsBorne(journal, cause)
              if (horsBorne) return attendu({ ok: false, detail: { pr: pr.numero }, raison: horsBorne })
              journal.ejections = (journal.ejections ?? 0) + 1
              ctx.journaliser(`[publier] file — ${cause.raison} : nouvelle demande de fusion sur ${journal.tete.slice(0, 9)}\n`)
              demande = null
              continue
            } else return attendu({ ok: false, detail: { pr: pr.numero }, raison: cause.raison })
          }
        }
        patienter()
      }
      if (refus) return attendu({ ok: false, detail: { pr: refus.pr }, raison: refus.raison })
      return attendu({
        indetermine: true,
        raison: `aucune fusion en ${ctx.options.fileTimeoutMin} min pour ${journal.tete.slice(0, 9)} — \`--reprendre\` reprend l’observation de l’auto-merge et de la file`,
      })
    },
  },
  {
    nom: 'pilotage',
    // Le journal SUFFIT : chaque commentaire est déjà idempotent par sa marque (relue par `gh` dans
    // `jouer`), et une étape verte pour CETTE tête a posé ou constaté les N de CETTE plage.
    dejaFaite(ctx, journal) {
      const vue = journal.etapes.pilotage
      return vue?.etat === 'vert' && vue.tete === ctx.tete
    },
    jouer(ctx, journal) {
      const file = journal.etapes.file?.detail ?? {}
      const fusion = file.fusion
      if (!fusion) return { ok: false, raison: 'aucun commit de fusion au journal de l’étape `file`' }
      const vuTronc = ctx.tronc()
      if (!vuTronc.disponible) return { ok: false, raison: `origin non consultable : ${refusDeGit(vuTronc)}` }
      // Méthode MERGE (scripts/ops/ruleset-main.mjs) : `fusion^1` = `main` d'avant, `fusion^2` = la tête
      // de la PR. La plage est celle de la branche, jamais le commit de fusion (« Merge pull request #N »).
      const base = ctx.questions.shaDe(`${fusion}^1`)
      const tete = ctx.questions.shaDe(`${fusion}^2`)
      if (!base || !tete) return { ok: false, raison: `${fusion.slice(0, 9)} n’a pas deux parents lisibles après fetch` }
      const commits = ctx.questions.commitsDeLaPlage(`${base}..${tete}`)
      const numeros = [...new Set(commits.flatMap((c) => numerosCites(c.message)))]
      const fermes = new Set(commits.flatMap((c) => numerosFermes(c.message)))
      const rates = []
      const poses = []
      for (const numero of numeros) {
        const vue = ctx.lireTicket(numero)
        if (!vue.ok) {
          rates.push(`#${numero} : ${vue.raison}`)
          continue
        }
        const corpsVus = vue.corps
        if (corpsVus.some((c) => c.includes(marquePublication(fusion)))) {
          ctx.journaliser(`[publier] pilotage — #${numero} déjà piloté\n`)
          continue
        }
        const fermeParCi = corpsVus.some((c) => commits.some((k) => c.includes(marqueDe(k.sha))))
        const corps = corpsDePilotage({
          numero,
          base,
          tete,
          fusion,
          commits,
          file,
          ferme: fermes.has(numero),
          fermeParCi,
          fermeAutrement: vue.etat.toLowerCase() === 'closed' && !fermeParCi,
        })
        const pose = ctx.commenter(numero, corps)
        if (pose.ok) poses.push(numero)
        else rates.push(`#${numero} : ${pose.raison}`)
      }
      if (rates.length) return { ok: false, detail: { poses, rates }, raison: `pilotage manqué sur ${rates.length} ticket(s) :\n${rates.map((r) => `    ${r}`).join('\n')}` }
      return { ok: true, detail: { poses, numeros }, dit: `${poses.length} commentaire(s) posé(s) sur ${numeros.length} ticket(s) cité(s)` }
    },
  },
  {
    nom: 'fin',
    dejaFaite(ctx, journal) {
      return journal.etapes.fin?.etat === 'vert' && journal.etapes.fin.tete === ctx.tete
    },
    // #2187, #2493 : le principal synchronisé sur la fusion ; son état est un fait distinct de la publication,
    // jamais un échec du train.
    jouer(ctx, journal) {
      const fusion = journal.etapes.file?.detail?.fusion ?? null
      const principal = ctx.synchroniserPrincipal({ visee: fusion })
      return { ok: true, detail: { principal }, dit: `publication complète de ${journal.tete?.slice(0, 9)} en ${String(fusion ?? '?').slice(0, 9)} ; principal ${principal.ligne}` }
    },
  },
]
