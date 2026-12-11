/**
 * Fin de séance de jeu : chaque case cochée rapporte au héros ce que son modèle de progression lui donne (`modeleDe`).
 * PUR : la couche state applique la récompense (`terminerLaSeance` du noyau). LDB 05 l.793-841 ; LDB 17 l.79-85 ;
 * CRB 017 l.13-25, l.66-70 ; CRB 116 l.35
 */
import { Combatant } from './types';
import { determinationDe, resolveMax } from './talentEffects';
import {
  CASE_DU_CHAMP_D_HISTORIQUE,
  modeleDe,
  type AxeDuGroupe,
  type AxeDuHerosDeLaSeance,
  type ChampDHistorique,
  type RecompenseDeSeance,
} from './modeleDeProgression';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Ce que la case `axe` cochée rapporte à `hero`, lu sur son modèle ; `null` quand son modèle ne l'ouvre pas. */
export const recompenseDeLaSeance = (hero: Pick<Combatant, 'progression'>, axe: AxeDuGroupe | AxeDuHerosDeLaSeance): RecompenseDeSeance | null =>
  modeleDe(hero).finDeSeance[axe] ?? null;

/** Le champ d'historique `champ` est-il ouvert à `hero` : son modèle porte-t-il sa case ? LDB 05 l.795-799 ; LDB 17 l.81 ;
 *  CRB 017 l.13 ; CRB 116 l.35 */
export const champDHistoriqueOuvert = (hero: Pick<Combatant, 'progression'>, champ: ChampDHistorique): boolean =>
  recompenseDeLaSeance(hero, CASE_DU_CHAMP_D_HISTORIQUE[champ]) !== null;

/** Le total de Détermination de `hero` après `points` Points regagnés, plafonné à son maximum (`resolveMax`). LDB 17 l.81 */
export function regainDetermination(hero: Combatant, points = 1, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.min(resolveMax(hero, cat), determinationDe(hero) + Math.max(0, points));
}
