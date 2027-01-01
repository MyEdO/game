/** Déclarations des questions git consommées depuis TypeScript (`cssCouchesAudit.ts`, `cssImages.d.mts`, `regenStock.mts`, `corpusDesComptes.mts`), avec celles de `git/`. */
import type { RequeteMesuree } from './requeteMesuree.mjs';
import type { EchecGit } from './git/verdict.mjs';

/** La marque d'une poignée `depotDe` (`git/commande.mjs`, `MARQUE_DEPOT`). */
declare const MARQUE_DEPOT: unique symbol;

/** Le DÉPÔT git d'un `cwd` (`depotDe`) : une poignée opaque et MARQUÉE, premier paramètre de chaque
 *  question ; un `{ cwd }` écrit à la main n'en est pas une. */
export type Depot = Readonly<{ cwd: string; [MARQUE_DEPOT]: true }>;
export function relireRequeteMesuree(depot: Depot, requete: RequeteMesuree): RequeteMesuree;

/** Le dépôt git de `cwd`. */
export function depotDe(
  cwd: string,
  opts?: {
    env?: NodeJS.ProcessEnv | (() => NodeJS.ProcessEnv);
    spawn?: typeof import('node:child_process').spawnSync;
    attendre?: (ms: number) => void;
    enPanne?: (raison: string, vu: EchecGit) => void;
    porte?: import('./serrureDesProjets.mjs').PasseDesProjets;
    /** Retient le texte de chaque blob lu d'un arbre nommé par son id, et lit d'avance les chemins qu'il retient. */
    blobs?: (chemin: string) => boolean;
  },
): Depot;
/** La racine de l'arbre de travail, `null` hors d'un arbre. */
export function racineDe(depot: Depot): string | null;
/** Les worktrees du dépôt, le principal en tête ; `null` si git ne les rend pas. */
export function worktreesDe(depot: Depot): {
  chemin: string; head: string | null; branche: string | null; principal: boolean; nu: boolean;
  verrouille: boolean; verrouillePour: string | null; prunable: string | null;
}[] | null;
/** La configuration brute (`config --null --list`) ; toute indisponibilité lève. */
export function configurationDe(depot: Depot, opts?: { environnement?: NodeJS.ProcessEnv }): string;
/** Les commits que la fusion en cours fusionne dans HEAD (`MERGE_HEAD`), vide hors fusion. */
export function fusionnesEnCours(depot: Depot): string[];
