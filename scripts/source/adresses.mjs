// INVENTAIRE des adresses de prose du dépôt — LA définition du walk, source unique.
//
// Une adresse (`descRef`) peut vivre à toute profondeur de n'importe quel `.json` des deux racines
// de documents AUTHORÉS (`src/data`, `src/scenes`). Qui veut les voir toutes — la garde de
// re-résolution (`src/data/prose-resolution.test.ts`), la sonde de matérialisation
// (`src/data/schemas/source/prose-source.test.ts`), l'outil de réparation (`reparer-adresses.mjs`) — les
// prend ICI : un second walk quelque part et le périmètre des deux diverge en silence.
//
// Le listage passe par la primitive d'ORDRE TOTAL `listerArbre` (`scripts/guards/lib/lister.mjs`) :
// l'ordre du système de fichiers ferait varier l'ordre d'un rapport d'une machine à l'autre.
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listerArbre } from '../guards/lib/lister.mjs'

/** Racine du dépôt, déduite de la place de ce module (`scripts/source/`). */
export const RACINE_DEPOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))))

/** Chemin absolu d'un chemin relatif à la racine du dépôt, d'où que le processus soit lancé (#3120). */
export const cheminDuDepot = (chemin) => resolve(RACINE_DEPOT, chemin)

/** Racines de documents authorés, relatives à la racine du dépôt, en chemins POSIX. */
export const RACINES_PAR_DEFAUT = ['src/data', 'src/scenes']

/** Clé qui porte l'adresse d'un nœud dans les documents authorés. */
export const CLE_PAR_DEFAUT = 'descRef'

/**
 * Chemins POSIX — relatifs à la racine du dépôt — des `.json` d'UNE racine, à toute profondeur.
 * Une racine absente LÈVE (défaut de `listerArbre`) : un chemin qui a bougé doit être bruyant, une
 * racine vide rendrait un périmètre vide et des gardes vertes sur le néant. `porte` : la passe qu'exige
 * une racine sous `projets/` (`listerArbre`).
 * @param {string} racineRelative @param {string} [racine] @param {object} [porte] @returns {string[]}
 */
export function fichiersJsonDe(racineRelative, racine = RACINE_DEPOT, porte = undefined) {
  return listerArbre(join(racine, racineRelative), { filtre: (rel) => rel.endsWith('.json'), porte })
    .map((rel) => `${racineRelative}/${rel}`)
}

/**
 * Tous les `.json` des racines données, chemins POSIX relatifs à la racine du dépôt.
 * @param {string[]} [racines] @param {string} [racine] @param {object} [porte] @returns {string[]}
 */
export function fichiersJson(racines = RACINES_PAR_DEFAUT, racine = RACINE_DEPOT, porte = undefined) {
  return racines.flatMap((r) => fichiersJsonDe(r, racine, porte))
}

/** @typedef {{ fichier: string, chemin: string, id: string, ref: object, noeud: object, source?: { book: string, page?: number } }} Adresse */

/**
 * Nœuds porteurs d'une adresse sous la clé `cle` (`descRef` par défaut), à toute profondeur des racines données.
 *
 * `fichier` = chemin POSIX relatif à la racine du dépôt ; `chemin` = chemin de clés jusqu'au nœud
 * (`[3].effects[0]`) ; `id` = l'`id` STABLE de l'entrée porteuse quand elle en a un, sinon le
 * `chemin` — jamais un libellé (doctrine 2026-07-09) ; `noeud` = le nœud lui-même, que la porte
 * FAIL-CLOSED `resoudreProse` juge ENTIER (la paire `desc` + `descRef` est un refus) ;
 * `source` = la citation du nœud, sinon celle du plus proche nœud qui le porte.
 * LÈVE, nommément, sur un `.json` qui ne parse plus : un document perdu est un rouge, pas un vide.
 * @param {string[]} [racines] @param {string} [racine] @param {string} [cle] @param {object} [porte] @returns {Adresse[]}
 */
export function adressesDuDepot(racines = RACINES_PAR_DEFAUT, racine = RACINE_DEPOT, cle = CLE_PAR_DEFAUT, porte = undefined) {
  /** @type {Adresse[]} */
  const out = []
  for (const fichier of fichiersJson(racines, racine, porte)) {
    let data
    try {
      data = JSON.parse(readFileSync(join(racine, fichier), 'utf8'))
    } catch (e) {
      // FAIL-LOUD : un `.json` d'une racine de données qui ne parse plus n'est pas « zéro adresse »,
      // c'est un document PERDU — l'avaler rendrait la garde de re-résolution verte sur le vide et
      // laisserait une écriture qui casse un document passer pour un succès.
      throw new Error(`document illisible : ${fichier} — ${e instanceof Error ? e.message : String(e)}`, { cause: e })
    }
    const walk = (node, chemin, citation) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach((x, i) => walk(x, `${chemin}[${i}]`, citation))
        return
      }
      const source = node.source?.book !== undefined ? node.source : citation
      if (node[cle] !== undefined) {
        const id = typeof node.id === 'string' ? node.id : chemin || '?'
        out.push({ fichier, chemin, id, ref: node[cle], noeud: node, source })
      }
      for (const [k, v] of Object.entries(node)) walk(v, chemin ? `${chemin}.${k}` : k, source)
    }
    walk(data, '')
  }
  return out
}

/**
 * Les `.json` qui portent au moins une adresse, groupés par fichier — dérivé d'`adressesDuDepot`,
 * jamais un second balayage.
 * @param {string[]} [racines] @param {string} [racine] @returns {{ fichier: string, adresses: Adresse[] }[]}
 */
export function fichiersAdresses(racines = RACINES_PAR_DEFAUT, racine = RACINE_DEPOT) {
  /** @type {Map<string, Adresse[]>} */
  const parFichier = new Map()
  for (const a of adressesDuDepot(racines, racine)) {
    const vues = parFichier.get(a.fichier)
    if (vues) vues.push(a)
    else parFichier.set(a.fichier, [a])
  }
  return [...parFichier.entries()].map(([fichier, adresses]) => ({ fichier, adresses }))
}
