import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import type { PlayerText } from '../i18n/playerText';

/** Un enfant conçu : la minute de sa conception, son terme, l'autre parent (nommé au jour de la conception), l'id de sa mère, puis,
 *  né, la minute de sa naissance, son sexe et, si une aura l'a changée, la part de son espérance de vie. LDB 43 l.50 ; VDM 55 l.20 */
export interface Enfant { concuLe: number; terme: number; avec: { id: string; nom: PlayerText }; mere: string; neLe?: number; sexe?: Sexe; longevite?: number }
