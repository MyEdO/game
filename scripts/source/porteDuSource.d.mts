import type { ChapitreParse } from '../../src/data/schemas/source/decoupe/bloc.ts';
import type { LecteurDesFolios } from './lieux.mjs';
import type { Adresse } from './adresses.mjs';

/** Un chapitre tel que le reçoit un invariant du corpus : son texte (fins de ligne au LF) et son parse. */
export interface ChapitreJuge { texte: string; parse: ChapitreParse }
/** Un chapitre d'un livre tel que le reçoit un invariant de livre : le même, et le nom de base de son fichier. */
export interface ChapitreDuLivre extends ChapitreJuge { fichier: string }
/** Un `.md` d'un dossier du Source : son nom de base et son texte. */
export interface DocumentDuSource { fichier: string; texte: string }
/** Un corpus forgé (`lire`, `chemin`), que seuls les tests injectent. */
export interface CorpusForge { lire: (book: string, ch: string) => unknown; chemin: (book: string, ch: string) => string | null }
/** Une adresse de prose lue par la porte : sa prose résolue, ou l'`erreur` de sa résolution. */
export interface AdresseLue {
  adresse: Adresse;
  resolu: { ch: string; fichier: string | null };
  prose?: { etat: 'inline'; md: string } | { etat: 'resolue'; md: string; folios: number[] } | { etat: 'absente' };
  erreur?: string;
}

/** Les violations de `invariant` sur chaque chapitre du corpus, identité du chapitre attachée. */
export function violationsDuCorpus<V>(
  invariant: (chapitre: ChapitreJuge) => Iterable<V>,
): (({ livre: string; chapitre: string } | { dossier: string; fichier: string }) & { violation: V })[];
/** Les violations de `invariant` sur chaque dossier FR du corpus, dossier attaché. */
export function violationsDesDossiers<V>(
  invariant: (dossier: string, fichiers: DocumentDuSource[]) => Iterable<V>,
): { dossier: string; violation: V }[];
/** Les violations de `invariant` sur chaque livre extrait, ou cité par `cites`, livre attaché ; son lecteur est borné au jugement. */
export function violationsDesLivres<V, D = never>(
  invariant: (chapitres: ChapitreDuLivre[], cites: D[], lecteur: LecteurDesFolios) => Iterable<V>,
  options?: { cites?: Iterable<D & { book: string }> },
): { livre: string; violation: V }[];
/** Les violations de `invariant`, jugé une fois au lecteur de plusieurs livres, rendues telles quelles. */
export function violationsDuLecteur<V>(
  invariant: (lecteur: LecteurDesFolios) => Iterable<V>,
  options?: { cites?: Iterable<{ book: string }> },
): V[];
/** Les violations de `invariant` sur chaque adresse de prose du dépôt, identité de l'adresse attachée. */
export function violationsDesAdresses<V>(
  invariant: (lue: AdresseLue) => Iterable<V>,
): { fichier: string; chemin: string; id: string; violation: V }[];
/** Le document JSON `chemin` matérialisé au lecteur de la porte (passe s'il est livré, sinon `corpus` ou disque). */
export function materialiserLeDocument(
  chemin: string,
  options?: { attendu?: string; surDependance?: (cheminChapitre: string, book: string, ch: string) => void; corpus?: CorpusForge },
): { racine: unknown; materialises: number };
/** La violation de résolution du document candidat `doc` destiné à `cible`, ou `null` s'il se matérialise. */
export function violationDuDocument(doc: unknown, cible: string, options?: { corpus?: CorpusForge }): string | null;
