/**
 * LE GUIDE D'UN JEU DE CAMPAGNE (MyEdO/game#5215) : ce qu'il dit au joueur la première fois que chaque chose arrive (`Bulle`), la semaine 0
 * qu'il lui fait vivre avant de fonder sa bande (`Prologue`), et les niveaux de difficulté entre lesquels il choisit ensuite, conseillé
 * (`conseiller`). Le jeu en écrit les mots.
 */
import { ficheDEntite, sourceDeLaGraine, type Livre, type RecrueDuProfil, type SceneEntity } from '../noyau';
import type { PartieDeCampagne } from './partieDeCampagne';
import { apparenceDuCombattant } from './projection';

/** Ce que le guide dit devant `cible`, le sélecteur de ce qu'il montre, la première fois qu'il est à l'écran ; un passage entre `**` ressort.
 *  `serie` : la suite de bulles où elle tient son rang ; `quand` : pendant le `Prologue` seulement, ou jamais pendant lui. */
export interface Bulle { id: string; cible: string; texte: string; serie?: string; quand?: 'semaineZero' | 'ensuite' }

/** Un niveau de difficulté que le joueur peut choisir (`JeuOuvert.niveaux`) : sa devise, sa gravure, et ce qu'il change, un nom et sa valeur, `auDepart` : seulement pour une bande qui se
 *  fonde. */
export interface NiveauAChoisir { id: string; nom: string; devise: string; gravure: string; change: readonly { nom: string; valeur: string; auDepart?: true }[] }

/** Comment la semaine 0 a fini : le quartier pris ou non, et combien des hommes prêtés y sont restés. */
export interface IssueDeLaSemaineZero { pris: boolean; morts: number }

/** La semaine 0 d'une faction : sa partie, jamais gardée, et la troupe qu'on y prête au joueur (`rappelerLesPretes`). */
export interface Prologue { partie: PartieDeCampagne; troupe: readonly RecrueDuProfil<Livre>[] }

export interface Guide {
  /** Qui parle au joueur : le personnage d'une scène du jeu. */
  qui: SceneEntity & { label: string };
  bulles: readonly Bulle[];
  niveaux: readonly NiveauAChoisir[];
  /** Le niveau conseillé après une semaine 0 finie sur `issue`, `null` pour qui l'a passée, et ce que le guide en dit. */
  conseiller(issue: IssueDeLaSemaineZero | null): { niveau: string; dit: string };
  prologue(faction: string): Prologue;
}

/** L'apparence de qui parle au joueur. */
export const apparenceDuGuide = ({ qui }: Pick<Guide, 'qui'>) => apparenceDuCombattant(ficheDEntite(qui, () => undefined, sourceDeLaGraine));
