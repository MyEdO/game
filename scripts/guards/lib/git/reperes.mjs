/** Les REPÈRES que nomme un appelant de git : les images qui ne sont pas des refs, le tronc, un sha complet, la racine
 *  sur le disque, l'environnement d'une git feinte. L'hôte : `gitPorte.mjs`. */
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/**
 * La configuration que la PLOMBERIE de l'hôte lit encore, épinglée sur toute commande : une liste
 * FERMÉE, un réglage par ligne. Un réglage lu par une porcelaine n'entre pas ici : le lecteur qui le
 * subit passe en plomberie, ou pose le drapeau qui prime (#1806).
 */
export const OPTIONS_DE_L_HOTE = Object.freeze([
  '-c', 'core.quotePath=false', // git help config, core.quotePath : en-têtes d'un patch `diff-tree -p` / `diff-index -p`
  '-c', 'merge.conflictStyle=merge', // git help config, merge.conflictStyle : l'arbre de `merge-tree` (baseDe)
  '-c', 'i18n.logOutputEncoding=UTF-8', // git help config, i18n.logOutputEncoding : `rev-list --format` (journalDe)
])

/** Racine de l'arbre git qui contient `dir` — le premier dossier porté par un `.git` en remontant —,
 *  ou `null` s'il n'y en a aucun. Lue sur le DISQUE, pas par `racineDe` : elle répond sans git, et
 *  pour une cible qui n'existe pas encore. @param {string} [dir] @returns {string | null} */
export function racineSurDisque(dir = process.cwd()) {
  let courant = resolve(dir)
  for (;;) {
    if (existsSync(join(courant, '.git'))) return courant
    const parent = dirname(courant)
    if (parent === courant) return null
    courant = parent
  }
}

export const CONTRATS_DE_DERIVATION = [
  { fonction: racineSurDisque, lectures: 'corpus', retour: { type: 'union', variantes: [{ type: 'racineGit', argument: 0 }, { type: 'null' }] } },
]

/**
 * La variable d'environnement d'une git FEINTE (#2225, #2114) : une liste JSON de règles
 * `{ si: string[], status: number, stdout?: string, stderr?: string }`, ou `{ si: string[], absent: true }`
 * (le binaire INTROUVABLE : le spawn échoue en `ENOENT`, comme sans git au `PATH`). La première règle
 * dont chaque mot de `si` est un argument de la commande y RÉPOND, sans processus ; aucune règle : git
 * répond. Elle passe aux processus enfants comme `PATH`, sur toute plateforme.
 */
export const ENV_GIT_FEINT = 'WFRP_GIT_FEINT'

/** Ce qu'imprime sur stderr chaque réponse FEINTE, comme `MARQUE_REJEU` chaque rejeu : un vert obtenu
 *  sous `ENV_GIT_FEINT` se voit. */
export const MARQUE_FEINTE = '[git] feinte — WFRP_GIT_FEINT répond'

/** L'option `index` d'une lecture qui lit l'index DU DÉPÔT, hors du `GIT_INDEX_FILE` que pose la commande
 *  en cours (`interroger`, `indexEmprunte`). */
export const INDEX_DU_DEPOT = null

/** Marques des images qui ne sont pas des refs : l'index, l'arbre de travail des chemins suivis
 *  présents sur le disque (`git commit -a`, `git commit -h` : « commit all changed files », un suivi
 *  supprimé du disque est supprimé), et l'arbre de travail entier, non-suivis compris. */
export const INDEX = ':index'
export const SUIVI = ':suivi'
export const TRAVAIL = ':travail'

/** Un sha COMPLET (SHA-1 ou SHA-256), jamais abrégé. PUR. @param {unknown} texte @returns {boolean} */
export const estShaComplet = (texte) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(String(texte ?? ''))

/** Le TRONC de l'origine : son nom de branche, sa ref côté distant, et sa ref de suivi locale. */
export const TRONC = Object.freeze({ nom: 'main', branche: 'refs/heads/main', suivi: 'origin/main' })
