// État « coupée par la limite » d'une session Claude (#5573), mesuré dans la QUEUE de son transcript
// (`~/.claude/projects/<cwd encodé>/<session>.jsonl`). Sonde des 69 coupures du poste et design :
// https://github.com/MyEdO/game/issues/5573#issuecomment-7341550639
import fs from 'node:fs'
import { homedir } from 'node:os'
import { racineDuCwd } from './cachePromptDonnee.mjs'

/** Octets lus en fin de transcript : la coupure et ce qui la lève tiennent dans les dernières lignes. Valeur maison. */
export const QUEUE_OCTETS = 256 * 1024

/** Ligne système de la coupure en douceur (v2.1.316 « continuing automatically at », v2.1.333 « set to continue
 *  automatically at ») ; le moteur n'en pose aucun champ structuré. */
const ATTEINTE = /^Usage limit reached · /
const RELANCE = /continu(?:e|ing) automatically/
const LEVEE = /^Usage limit reset/

const informationnel = (l) => l.type === 'system' && l.subtype === 'informational' && typeof l.content === 'string'
const texteDe = (l) => (Array.isArray(l.message?.content) ? l.message.content.find((c) => c?.type === 'text')?.text : null) ?? ''
const instant = (epoch) => (Number.isFinite(epoch) ? new Date(epoch * 1000).toISOString() : null)

/**
 * L'état de limite que portent les `lignes` (objets JSON, dans l'ordre) de la queue d'un transcript : `null` si la
 * session n'est pas coupée, sinon `{ depuis, repriseA, texte, relanceProgrammee }`. Coupent : l'`assistant`
 * `error === 'rate_limit'` et `isApiErrorMessage` (`repriseA` de `quotaLimits.resetsAt`, en s), l'avertissement
 * `user` `usageLimitNote` (le tour de grâce qui le suit ne lève rien), la ligne système « Usage limit reached · » ;
 * lèvent : la ligne système « Usage limit reset », un `assistant` hors erreur d'API hors tour de grâce, un `user`
 * d'origine `human`. PURE.
 */
export function etatDeLimite(lignes) {
  let etat = null, grace = false
  for (const l of lignes) {
    if (l?.type === 'assistant' && l.isApiErrorMessage === true && l.error === 'rate_limit') {
      etat = { depuis: etat?.depuis ?? l.timestamp, repriseA: instant(l.quotaLimits?.resetsAt) ?? etat?.repriseA ?? null, texte: texteDe(l), relanceProgrammee: etat?.relanceProgrammee ?? false }
    } else if (l?.type === 'assistant' && l.isApiErrorMessage !== true) { if (!grace) etat = null }
    else if (l?.type === 'user' && l.usageLimitNote) {
      etat = { depuis: etat?.depuis ?? l.timestamp, repriseA: etat?.repriseA ?? null, texte: etat?.texte ?? '', relanceProgrammee: etat?.relanceProgrammee ?? false }
      grace = true
    } else if ((l?.type === 'user' && l.origin?.kind === 'human') || (informationnel(l) && LEVEE.test(l.content))) { etat = null; grace = false }
    else if (informationnel(l) && ATTEINTE.test(l.content)) {
      etat = { depuis: etat?.depuis ?? l.timestamp, repriseA: etat?.repriseA ?? null, texte: etat?.texte || l.content, relanceProgrammee: RELANCE.test(l.content) }
    }
  }
  return etat
}

/** Les lignes JSON des `octets` derniers octets du fichier `chemin` : toute ligne illisible, dont la première
 *  tronquée par la coupe, écartée ; `[]` si le fichier n'existe pas. */
export function lireQueue(chemin, octets = QUEUE_OCTETS) {
  let fd
  try { fd = fs.openSync(chemin, 'r') } catch (e) { if (e.code === 'ENOENT') return []; throw e }
  try {
    const taille = fs.fstatSync(fd).size, debut = Math.max(0, taille - octets)
    const tampon = Buffer.alloc(taille - debut)
    fs.readSync(fd, tampon, 0, tampon.length, debut)
    return tampon.toString('utf8').split('\n').flatMap((l) => { try { return l.trim() ? [JSON.parse(l)] : [] } catch { return [] } })
  } finally { fs.closeSync(fd) }
}

/** Le transcript d'une session Claude : celui de sa dernière transition qui en porte un (hook `Stop`), sinon la
 *  dérivation de Claude Code depuis son `worktree` et son id natif ; `null` sans l'un ni l'autre. PURE. */
export function transcriptDe({ transitions, worktree, nativeSessionId, maison }) {
  const porte = transitions.findLast((t) => typeof t.transcript === 'string' && t.transcript)
  if (porte) return porte.transcript
  return nativeSessionId ? `${racineDuCwd(worktree, maison)}/${nativeSessionId}.jsonl` : null
}

/** Plafond du texte d'un signalement de suivi (`LONGUEUR_TEXTE`, `scripts/ops/suiviDonnee.mjs`). */
const SIGNALEMENT_MAX = 300
const PROCHAIN = /^\s*prochain geste : /

/**
 * Le point de reprise d'une session Claude coupée par la limite, signalé à chaque suivi qu'elle lie (geste
 * `signaler` par `editer`, le chemin de `npm run ops:suivi -- <N> --signaler`) : heure de coupure, heure de
 * reprise, prochain geste du suivi. La coupure se lit au transcript que Claude Code dérive de la `racine` de la
 * session et de son id natif `session` (`transcriptDe`) : sans coupure, rien. Un signalement déjà porté par le
 * suivi n'est pas répété. Rend un résultat par suivi lié.
 */
export async function pointDeReprise({ session, racine, dossier, maison = homedir(), maintenant = new Date(), lire = lireQueue }) {
  const coupure = etatDeLimite(lire(transcriptDe({ transitions: [], worktree: racine, nativeSessionId: session, maison })))
  if (!coupure) return []
  const { suivisLies, lignesDeSituation, editer } = await import('./suivi.mjs')
  const { coupeAuMot } = await import('../../src/lib/coupeAuMot.mjs')
  return suivisLies({ session, dossier }).map((lu) => {
    if (!lu.suivi) return { epique: lu.epique, refus: lu.alerte }
    const prochain = lignesDeSituation(lu, { maintenant }).find((l) => PROCHAIN.test(l))?.trim() ?? 'prochain geste : aucun'
    const signal = coupeAuMot(`coupée par la limite le ${coupure.depuis} · reprise ${coupure.repriseA ?? (coupure.texte || 'inconnue')} · ${prochain}`, SIGNALEMENT_MAX)
    if (lu.suivi.aSignaler.some((s) => s.texte === signal)) return { epique: lu.epique, deja: signal }
    const { code, stderr } = editer({ numero: lu.epique, dossier, session, mutations: [{ geste: 'signaler', texte: signal }], maintenant })
    return code === 0 ? { epique: lu.epique, signale: signal } : { epique: lu.epique, refus: stderr.trim() }
  })
}

if (import.meta.main) {
  const { parseArgs } = await import('node:util')
  const { dossierDesSuivis } = await import('../guards/lib/gitPorte.mjs')
  const { values } = parseArgs({ options: { session: { type: 'string' }, racine: { type: 'string' } }, strict: true })
  const dossier = dossierDesSuivis(process.cwd())
  if (!values.session || !values.racine || !dossier.disponible) {
    process.stderr.write(`[session-limite] usage : --session <id Claude> --racine <racine de la session>${dossier.disponible ? '' : ` — ${dossier.raison}`}\n`)
    process.exitCode = 1
  } else {
    const resultats = await pointDeReprise({ session: values.session, racine: values.racine, dossier: dossier.valeur })
    process.stdout.write(`${JSON.stringify({ resultats })}\n`)
    process.exitCode = resultats.some((r) => r.refus) ? 1 : 0
  }
}
