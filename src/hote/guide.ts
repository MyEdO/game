/**
 * LE GUIDE D'UN JEU DE CAMPAGNE (MyEdO/game#5215) : ce qu'il dit au joueur la première fois que chaque chose arrive (`Bulle`), la semaine 0
 * qu'il lui fait vivre avant de fonder sa bande (`Prologue`), et les niveaux de difficulté entre lesquels il choisit ensuite, conseillé
 * (`conseiller`). Le jeu en écrit les mots.
 */
import type { z } from 'zod';
import type { bulleSchema, niveauDeDifficulteSchema } from '../data/schemas/defs-scenes/reglages';
import { ficheDEntite, sourceDeLaGraine, type Livre, type RecrueDuProfil, type SceneEntity } from '../noyau';
import type { PartieDeCampagne } from './partieDeCampagne';
import { apparenceDuCombattant } from './figurinesEnVue';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Ce que le guide dit devant ce qu'il montre (`bulleSchema`). */
export type Bulle = z.output<typeof bulleSchema>;

/** Un niveau de difficulté que le joueur peut choisir (`niveauDeDifficulteSchema`). */
export type NiveauAChoisir = Pick<z.output<typeof niveauDeDifficulteSchema>, 'id' | 'nom' | 'gravure' | 'change'>;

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
export const apparenceDuGuide = ({ qui }: Pick<Guide, 'qui'>, cat: Catalogue = catalogueDuProcessus()) => apparenceDuCombattant(ficheDEntite(qui, () => undefined, sourceDeLaGraine, undefined, cat), cat);
