// LES PR OUVERTES QUI SE RECOUVRENT (#6602). La file de fusion bâtit chaque entrée sur celles qui la précèdent : une PR
// dont les changements recouvrent ceux d'une PR entrée avant elle ne se construit pas et sort de file sans course
// (#6594 derrière #6542, 2026-12-09). Le fil d'une PR ne mesure que sa PR contre `main` ; ce relevé la mesure contre
// chaque autre PR ouverte, comme GitHub les fusionne (`conflitsDesFusions` : sans pilote local), sur `origin/main` :
// `main + a`, puis `main + a + b`. Une PR empilée sur une autre (sa tête descend de l'autre) ne se juge pas contre elle.
//
// Usage : `npm run ops:chevauchements` imprime les conflits de chaque PR avec `main` et de chaque paire.
// `-- --pr <N>` (`.github/workflows/chevauchements.yml`, à chaque PR armée ou mise en file) pose sur la PR N un
// courrier qui nomme les PR qu'elle recouvre, une fois par tête de N ; aucun courrier sans recouvrement. Sortie 1 sur
// une lecture ou une écriture refusée.
import { argv, cwd, env, exit, stderr, stdout } from 'node:process'
import { DEPOT, appelGhRunner, pagesRest, poserCommentaire } from '../guards/lib/ticketsGh.mjs'
import { TRONC } from '../guards/lib/git/reperes.mjs'
import { commitSansRef, fetchOrigin } from '../guards/lib/git/ecriture.mjs'
import { conflitsDesFusions } from '../guards/lib/git/changements.mjs'
import { depotDe } from '../guards/lib/gitPorte.mjs'
import { estAncetre, shaDe } from '../guards/lib/git/histoire.mjs'
import { refusDeGit, reussi } from '../guards/lib/git/verdict.mjs'

/** @typedef {{ numero: number, titre: string, branche: string, sha: string, armee: boolean }} PrOuverte */
/** @typedef {{ avecMain: { numero: number, conflits: string[] }[], paires: { a: number, b: number, conflits: string[] }[] }} Releve */

/** L'identité des commits sans ref de `main + a` : objets jamais publiés, qu'un runner sans `user.name` écrit aussi. */
const IDENTITE = Object.freeze({ GIT_AUTHOR_NAME: 'chevauchements', GIT_AUTHOR_EMAIL: 'chevauchements@invalid', GIT_COMMITTER_NAME: 'chevauchements', GIT_COMMITTER_EMAIL: 'chevauchements@invalid' })

/** La marque d'idempotence du courrier posé pour la tête `sha`. PUR. */
export const marqueDuCourrier = (sha) => `<!-- chevauchements ${sha} -->`

/** Les PR qui peuvent entrer en file, projetées : ouvertes, hors brouillon, vers `main`, d'une branche du dépôt
 *  (`prsOuvertes` : la liste REST `pulls`). PUR. @returns {PrOuverte[]} */
export const prsAJuger = (prsOuvertes) => prsOuvertes
  .filter((pr) => pr.state === 'open' && !pr.draft && pr.base?.ref === TRONC.nom && pr.head?.repo?.full_name === DEPOT)
  .map((pr) => ({ numero: pr.number, titre: pr.title, branche: pr.head.ref, sha: pr.head.sha, armee: pr.auto_merge != null }))
  .sort((a, b) => a.numero - b.numero)

/**
 * Le relevé des PR `prs` sur le commit `tronc` (`Releve`) : chaque `main + pr` qui n'est pas propre et ses chemins en
 * conflit, puis, pour chaque paire dont aucune n'est empilée sur l'autre et dont chacune se fusionne seule à `main`,
 * chaque `main + a + b` qui n'est pas propre.
 * @param {import('../guards/lib/gitPorte.mjs').Depot} depot @param {string} tronc @param {PrOuverte[]} prs
 * @returns {Releve}
 */
export function releverChevauchements(depot, tronc, prs) {
  const seules = conflitsDesFusions(depot, prs.map((pr) => ({ parents: [tronc, pr.sha], nom: `#${pr.numero}` })))
  const avecMain = prs.map((pr, i) => ({ numero: pr.numero, propre: seules[i].propre, conflits: seules[i].conflits }))
  const fusionnees = prs.flatMap((pr, i) => {
    if (!seules[i].propre) return []
    const commit = commitSansRef(depot, { arbre: seules[i].arbre, parents: [tronc, pr.sha], message: `#${pr.numero} sur ${tronc}` })
    if (!reussi(commit)) throw new Error(`#${pr.numero} : main + PR non écrite : ${refusDeGit(commit)}`)
    return [{ pr, commit: commit.valeur.stdout.trim() }]
  })
  const empilee = (a, b) => [[a, b], [b, a]].some(([x, y]) => {
    const vu = estAncetre(depot, x.sha, y.sha)
    if (!vu.disponible || vu.absent) throw new Error(`#${x.numero} et #${y.numero} : ascendance illisible : ${vu.raison ?? 'tête absente'}`)
    return vu.valeur
  })
  const paires = fusionnees.flatMap((a, i) => fusionnees.slice(i + 1).filter((b) => !empilee(a.pr, b.pr)).map((b) => ({ a, b })))
  const fusions = conflitsDesFusions(depot, paires.map(({ a, b }) => ({ parents: [a.commit, b.pr.sha], nom: `#${a.pr.numero} + #${b.pr.numero}` })))
  return {
    avecMain: avecMain.filter((m) => !m.propre).map(({ numero, conflits }) => ({ numero, conflits })),
    paires: paires.flatMap(({ a, b }, i) => (fusions[i].propre ? [] : [{ a: a.pr.numero, b: b.pr.numero, conflits: fusions[i].conflits }])),
  }
}

/** Les recouvrements de la PR `numero` dans `releve` : `main` (`autre: null`) puis chaque PR. PUR. */
export const recouvrementsDe = (releve, numero) => [
  ...releve.avecMain.filter((m) => m.numero === numero).map((m) => ({ autre: null, conflits: m.conflits })),
  ...releve.paires.filter((p) => p.a === numero || p.b === numero).map((p) => ({ autre: p.a === numero ? p.b : p.a, conflits: p.conflits })),
]

/** Le relevé imprimé, une ligne par conflit. PUR. */
export const texteDuReleve = (releve, tronc, prs) => [
  `Chevauchements de ${prs.length} PR ouvertes sur main ${tronc.slice(0, 10)} (fusion sans pilote local) :`,
  ...releve.avecMain.map((m) => `- #${m.numero} contre main : ${m.conflits.join(', ')}`),
  ...releve.paires.map((p) => `- #${p.a} contre #${p.b} : ${p.conflits.join(', ')}`),
  ...(releve.avecMain.length || releve.paires.length ? [] : ['- aucun']),
].join('\n')

/**
 * Le courrier pour la PR `pr`, qui recouvre `recouvrements` parmi `prs`, signé du run `run`, ou `null` sans
 * recouvrement. PUR. Skill `se-coordonner-entre-comptes`, « Le courrier ».
 */
export function courrierPour(pr, recouvrements, { tronc, prs, run }) {
  if (!recouvrements.length) return null
  const parNumero = new Map(prs.map((p) => [p.numero, p]))
  const lignes = recouvrements.map(({ autre, conflits }) => {
    if (autre === null) return `- \`main\` : ${conflits.map((c) => `\`${c}\``).join(', ')}`
    const p = parNumero.get(autre)
    return `- #${autre} (\`${p.branche}\`, ${p.armee ? 'fusion automatique armée' : 'non armée'}) : ${conflits.map((c) => `\`${c}\``).join(', ')}`
  })
  return [
    `**Courrier** pour le fil qui tient cette PR · de ${run} (relevé des chevauchements, #6602) · réponse sur #6602`,
    `Objet : cette PR ne se fusionne pas proprement avec ${recouvrements.length === 1 ? 'ce qui suit' : `ces ${recouvrements.length} lignes`} ; la seconde des deux à entrer en file en sortira.`,
    `Fait : \`git merge-tree\` sans pilote local, \`main\` à \`${tronc.slice(0, 10)}\`, tête \`${pr.sha.slice(0, 10)}\` (\`npm run ops:chevauchements\`) :`,
    ...lignes,
    'Demande : en conflit avec `main`, rebaser avant la file ; face à une PR armée ou en file, la laisser entrer puis rebaser une fois, ou prévenir son fil par courrier pour convenir de l’ordre.',
    '',
    marqueDuCourrier(pr.sha),
  ].join('\n')
}

if (import.meta.main) {
  const sortir = (message) => {
    stderr.write(`[chevauchements] ${message}\n`)
    exit(1)
  }
  const i = argv.indexOf('--pr')
  const cible = i < 0 ? null : Number(argv[i + 1])
  if (cible !== null && !(Number.isSafeInteger(cible) && cible > 0)) sortir(`--pr invalide : « ${argv[i + 1] ?? ''} »`)
  const depot = depotDe(cwd(), { env: { ...env, ...IDENTITE } })
  const appel = appelGhRunner({ cwd: cwd() })
  const lues = pagesRest(`repos/${DEPOT}/pulls?state=open`, appel)
  if (!lues.ok) sortir(`PR ouvertes illisibles : ${lues.raison}`)
  const prs = prsAJuger(lues.entrees)
  const pr = cible === null ? null : prs.find((p) => p.numero === cible)
  if (cible !== null && !pr) {
    stdout.write(`[chevauchements] #${cible} hors des PR à juger (fermée, brouillon ou d'une autre base)\n`)
    exit(0)
  }
  for (const vu of [fetchOrigin(depot), fetchOrigin(depot, { objets: prs.map((p) => p.sha) })])
    if (!reussi(vu)) sortir(`fetch refusé : ${refusDeGit(vu)}`)
  const tronc = shaDe(depot, TRONC.suivi)
  if (!tronc) sortir(`${TRONC.suivi} illisible`)
  const releve = releverChevauchements(depot, tronc, prs)
  stdout.write(`${texteDuReleve(releve, tronc, prs)}\n`)
  if (pr) {
    const run = env.RUN_URL ?? 'npm run ops:chevauchements'
    const corps = courrierPour(pr, recouvrementsDe(releve, pr.numero), { tronc, prs, run })
    if (!corps) exit(0)
    const commentaires = pagesRest(`repos/${DEPOT}/issues/${pr.numero}/comments`, appel)
    if (!commentaires.ok) sortir(`commentaires de #${pr.numero} illisibles : ${commentaires.raison}`)
    if (commentaires.entrees.some((c) => String(c.body ?? '').includes(marqueDuCourrier(pr.sha)))) {
      stdout.write(`[chevauchements] #${pr.numero} : courrier déjà posé pour ${pr.sha.slice(0, 10)}\n`)
      exit(0)
    }
    const pose = poserCommentaire({ depot: DEPOT, numero: pr.numero, corps, appel })
    if (!pose.ok) sortir(`courrier refusé sur #${pr.numero} : ${pose.raison}`)
    stdout.write(`[chevauchements] #${pr.numero} : courrier posé\n`)
  }
}
