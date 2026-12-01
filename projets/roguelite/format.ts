/** Le contenu propre au roguelite que porte sa SaveGame. MyEdO/game#5251 */
import type { Money } from '../../src/noyau';
import type { IdBatiment, LieuDeSejour, Rang, TypeDeSalle } from './src/jeu/valeurs';
import type { EcranVu } from './src/jeu/quete';

/** MyEdO/game#5122 */
export type Sejour = { ou: LieuDeSejour; reste: number; total: number };

/** MyEdO/game#5206 */
export type Salle = { type: TypeDeSalle; ennemis: string[]; faite: boolean; ouverte?: true };

/** MyEdO/game#5206 */
export type Expedition = {
  destination: string;
  salles: Salle[];
  index: number;
  bourseAuDepart: { [K in keyof Money]: Money[K] };
  tropheesAuDepart: number;
  /** MyEdO/game#4574 */
  px: number;
  prieres: string[];
  munitions?: Record<string, Record<string, number>>;
  /** Minutes de la dernière journée restant à jouer. MyEdO/game#5251 */
  jourAPasser?: number;
};

/** Le suivi éditorial par héros, indexé par son id du monde. */
export type SuiviDuHeros = {
  /** MyEdO/game#4574 */
  expeditions: number;
  /** MyEdO/game#4574 */
  victoires: number;
  /** MyEdO/game#5122 */
  sejour?: Sejour;
  /** MyEdO/game#4990 */
  rang?: Rang;
};

export type ContenuDuProjet = {
  /** MyEdO/game#5251 */
  graine: number;
  /** MyEdO/game#5064 */
  batiments: Record<IdBatiment, number>;
  /** MyEdO/game#5206 */
  expedition: Expedition | null;
  /** MyEdO/game#5213 */
  tutoriel: { vus: EcranVu[] } | null;
  /** MyEdO/game#5206 */
  journal: string[];
  heros: Record<string, SuiviDuHeros>;
};
