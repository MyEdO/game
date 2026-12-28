/**
 * Verdicts de l'INTERLUDE, en module FEUILLE : les gestes d'Activité (`noyau/interlude/`,
 * `noyau/favorFlow.ts`) et l'écran d'interlude les lisent, sans que l'un importe l'autre.
 * Le geste applique le verdict en tête (`refuseSi`) ; l'écran le lit sans le recalculer.
 */
import { porteurParId } from '../monde/combatants';
import type { Combatant } from '../../engine/types';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { nomOuAbsence } from '../../engine/nom';
import type { NomDeDonnee } from '../../i18n/playerText';

/** L'état que lisent les verdicts d'interlude. */
export type EtatDInterlude = Jeu & Partial<CatalogueDeLaPartie>;

/** Le participant `id` de l'interlude, héros du groupe, détenu ou familier à qui son créateur offre une Activité
 *  (`porteurParId`) : lecture UNIQUE des verdicts. VDM 02 l.783-790 ; DSLF 094 l.5 */
export const herosDe = (s: EtatDInterlude, id: string): Combatant | undefined => porteurParId(s, id);

/** Les Événements de la période sont-ils encore à tirer (phase `'tirage'`, #942 L7) ? LDB 22 l.5 */
export function interludeDrawPending(s: Pick<Jeu, 'interlude'>): boolean {
  return s.interlude?.phase === 'tirage';
}

export const nomDuHeros = (s: EtatDInterlude, heroId: string): NomDeDonnee => nomOuAbsence(herosDe(s, heroId), 'heros', heroId);
