import type { Depot } from '../gitPorte.mjs';
import type { ResultatGit } from './verdict.mjs';

export function pousser(depot: Depot, geste: { vers: string; bail?: false | string }): ResultatGit;
export function fetchOrigin(depot: Depot, opts?: { branche?: string; objets?: never } | { objets: readonly string[]; branche?: never }): ResultatGit;
/** Le commit des `chemins` nommés, message par l'entrée standard. */
export function commitDe(depot: Depot, p: { message: string; chemins: readonly string[]; vide?: boolean }): ResultatGit;
/** Un blob écrit tel quel dans la base d'objets. */
export function ecrireBlob(depot: Depot, contenu: Buffer | string): ResultatGit;
/** Des entrées posées ou retirées dans l'index `index`. */
export function poserDansIndex(
  depot: Depot,
  p: { index: string; entrees: readonly ({ chemin: string; mode: string; sha: string } | { chemin: string; retirer: true })[] },
): ResultatGit;
/** Les chemins de l'arbre de travail portés dans l'index `index` comme `git add` les poserait. */
export function stagerDuTravail(depot: Depot, p: { index: string; chemins: readonly string[] }): ResultatGit;
/** L'arbre de l'index `index` écrit dans la base d'objets. */
export function ecrireArbre(depot: Depot, p: { index: string }): ResultatGit;
/** Un commit sans ref de `arbre` sur `parents`. */
export function commitSansRef(depot: Depot, p: { arbre: string; parents: readonly string[]; message: string }): ResultatGit;
/** Les entrées aux stats périmées de l'index `index`, rafraîchies. */
export function rafraichirIndex(depot: Depot, p: { index: string }): ResultatGit;
/** L'arbre de travail et l'index `index` avancés de `de` à `vers` (`read-tree -m -u`). */
export function avancerArbre(depot: Depot, p: { index: string; de: string; vers: string }): ResultatGit;
/** Le hook `nom` joué sur `args`. */
export function lancerHook(depot: Depot, nom: string, args: readonly string[]): ResultatGit;
/** Le résultat d'un ordre de transaction de refs. */
export type OrdreDeRefs = { ok: true } | { ok: false; raison: string };
/** Une transaction de refs gardée ouverte (`update-ref --stdin`). */
export function transactionDeRefs(
  depot: Depot,
  p: { message: string },
): {
  pid: number | undefined;
  start(): Promise<OrdreDeRefs>;
  update(ref: string, nouveau: string, ancien: string): Promise<OrdreDeRefs>;
  prepare(): Promise<OrdreDeRefs>;
  commit(): Promise<OrdreDeRefs>;
  abort(): Promise<OrdreDeRefs>;
};
