// LA FILE COMMUNE DES PARTIES (#5041) : les jobs `suite i/K` d'une course se partagent la suite paquet par paquet, chacun
// réservant le suivant quand un de ses workers se libère ; une machine lente en joue moins. Une réservation est une entrée du
// cache d'Actions, jamais remplie : GitHub n'en crée qu'une par clé et refuse les suivantes (409 `already_exists`). Sonde du
// 2026-12-31, trois jobs, 60 clés : 60 réservées, aucune deux fois.
import { createHash } from 'node:crypto'
import { relative, sep } from 'node:path'
import { forksRenouveles } from './ouvriers.mjs'
import { TAS_DE_RENOUVELLEMENT_MO, TETE_DE_LA_SUITE, empreinteDe } from './partition.mjs'

/** Le service de cache d'Actions et son jeton, que `.github/actions/file-commune` pose dans l'environnement du job. */
export const VARIABLE_SERVICE = 'WFRP_FILE_SERVICE'
export const VARIABLE_JETON = 'WFRP_FILE_JETON'

/** Durée visée d'un paquet, en ms, et celle prêtée à un fichier absent de la tête, qui n'y entre qu'à 3 s. GitHub n'admet que
 *  200 créations d'entrée de cache par minute et par dépôt. Paramètres maison (#5041). */
const PAQUET_MS = 120_000
const FICHIER_COURT_MS = 3_000

/** Les fichiers `ordre`, dans cet ordre, en paquets de `PAQUET_MS` au plus ; un fichier plus long est seul au sien. PURE. */
export function paquetsDe(ordre, tete = TETE_DE_LA_SUITE) {
  const paquets = []
  let reste = 0
  for (const fichier of ordre) {
    const ms = tete[fichier] ?? FICHIER_COURT_MS
    if (ms > reste) {
      paquets.push([])
      reste = PAQUET_MS
    }
    paquets.at(-1).push(fichier)
    reste -= ms
  }
  return paquets
}

function sansReponse(motif) {
  process.stdout.write(`::warning title=File commune::réservation sans réponse : ${motif}\n`)
  return 'inconnue'
}

/** Réserve `cle` au service : `refusee` si une autre partie la tient, `prise`, ou `inconnue`, motif dit en avertissement de la
 *  course, quand le service a répondu autre chose. Il n'admet qu'une `version` de 64 caractères : sonde du 2027-01-02, 400 à 12. */
async function reserver({ service, jeton }, cle) {
  try {
    const reponse = await fetch(new URL('twirp/github.actions.results.api.v1.CacheService/CreateCacheEntry', service), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${jeton}` },
      body: JSON.stringify({ key: cle, version: createHash('sha256').update(cle).digest('hex') }),
      signal: AbortSignal.timeout(20_000),
    })
    const corps = await reponse.json()
    if (reponse.status === 409 && corps.code === 'already_exists') return 'refusee'
    if (reponse.ok && corps.ok === true) return 'prise'
    return sansReponse(`${reponse.status} ${corps.msg ?? ''}`)
  } catch (e) {
    return sansReponse(e.message)
  }
}

/** `(nom) => Promise<'prise' | 'refusee' | 'inconnue'>` : les réservations de l'essai en cours, ou `null` hors d'Actions. Leur
 *  clé porte l'empreinte des `paquets` : deux parties ne se partagent que les mêmes. */
function reservationsDe(env, paquets) {
  const acces = { service: env[VARIABLE_SERVICE], jeton: env[VARIABLE_JETON] }
  if (!acces.service || !acces.jeton) return null
  const prefixe = `suite-${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT}-${empreinteDe(paquets.map((p) => p.join(' ')))}`
  return (nom) => reserver(acces, `${prefixe}-${nom}`)
}

/** L'ouverture de la file commune des `paquets` par la partie `i` : `prise`, elle y joue ; `refusee`, elle y a déjà joué dans cet
 *  essai, et ce qu'elle y tenait est perdu ; `inconnue` ou `undefined`, il n'y a pas de file. */
export async function ouvrirLaFile(env, { i }, paquets) {
  return reservationsDe(env, paquets)?.(`ouverture-${i}`)
}

/** Ce que le lanceur lit de chaque paquet : les fichiers d'un paquet pris attendent leur verdict. */
export const SORT_D_UN_PAQUET = /^\[file\] paquet (\d+) (pris|laissé)$/

/** Les réglages de Vitest (`test`) qui jouent les `paquets` pris à la file commune, dans leur ordre. Le premier fichier d'un
 *  paquet le réserve, et seul un paquet qu'une autre partie tient se laisse : dans le doute, il se joue. */
export function reglagesDeLaFile(paquets, racine) {
  const reserverLe = reservationsDe(process.env, paquets)
  const cheminDe = (absolu) => relative(racine, absolu).split(sep).join('/')
  const rangs = new Map(paquets.flat().map((fichier, rang) => [fichier, rang]))
  const numeros = new Map(paquets.flatMap((paquet, n) => paquet.map((fichier) => [fichier, n])))
  const prises = new Map()
  const prendre = async (n) => {
    const pris = await reserverLe(`paquet-${n}`) !== 'refusee'
    process.stdout.write(`[file] paquet ${n} ${pris ? 'pris' : 'laissé'}\n`)
    return pris
  }
  return {
    // Une partie arrivée quand tout est pris n'a rien à jouer.
    passWithNoTests: true,
    pool: forksRenouveles(TAS_DE_RENOUVELLEMENT_MO, (absolu) => {
      const n = numeros.get(cheminDe(absolu))
      if (!prises.has(n)) prises.set(n, prendre(n))
      return prises.get(n)
    }),
    sequence: {
      sequencer: class {
        shard(fichiers) { return fichiers }
        sort(fichiers) { return [...fichiers].sort((a, b) => rangs.get(cheminDe(a.moduleId)) - rangs.get(cheminDe(b.moduleId))) }
      },
    },
  }
}
