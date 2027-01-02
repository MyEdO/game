/** L'état d'une poursuite complexe en cours. */
import type { PositionsDeCourse } from '../engine/courseComplexe';
import { type PursuitPolicy, type RuptureDeCombat } from '../engine/pursuit';
import type { CampsDePoursuite } from './coureurs';

/** Ce qu'une fenêtre met en jeu, dans l'ordre où un Round les joue ; les rênes et la rupture ne s'ouvrent qu'au départ. */
export const PHASES = ['attelage', 'rupture', 'tirage', 'allure', 'course', 'obstacles', 'creation', 'rattrapage', 'epuisement'] as const;
export type Phase = (typeof PHASES)[number];

/** La charge utile d'une poursuite complexe. */
export interface CourseEnPoints extends CampsDePoursuite, PositionsDeCourse {
  phase: Phase;
  /** Le Round couru, 0 tant que la Fuite se teste. */
  round: number;
  /** La Distance qui sème. AA 83 l.11-24 */
  evasion: number;
  policy: PursuitPolicy;
  /** Le fuyard dont la Fuite se teste au départ, et si son adversaire l'a frappé. AA 83 l.123 */
  rompu?: { id: string; coup: boolean };
  /** Les coureurs qu'un Obstacle arrête jusqu'au Round suivant. AA 83 l.56 */
  arretes: string[];
  /** Les Rounds courus d'affilée. AA 83 l.72-74 */
  foulees: Record<string, number>;
  /** Ceux dont la bête n'a pas voulu repartir. AA 83 l.76 */
  auPas: string[];
  /** Ceux que leur véhicule brisé laisse à pied. EDOC 044 l.87 */
  aPied: string[];
  /** Les enlisés, sur quelle rangée d'Obstacle et depuis combien de Rounds. AA 83 l.88 */
  enlises: Record<string, { rangee: string; rounds: number }>;
  /** Les poursuivis que chaque poursuivant a dépassés. AA 83 l.42 */
  depasses: Record<string, string[]>;
  /** Le coureur qui mène le véhicule du trajet, les bêtes qui le tirent (`attelageDuTrajet`), et ceux qu'il transporte. AA 83 l.25 */
  attelage?: { cocher: string; betes: string[]; passagers: string[] };
  /** Les fiches hébergées qui ne courent pas : les passants. */
  figurants: string[];
  /** Le prochain numéro d'Obstacle. */
  prochain: number;
}

/** D'où part une poursuite que le plateau a mesurée : les mètres qui séparent chaque coureur de son adversaire le plus
 *  proche, et la rupture du dernier fuyard. AA 83 l.7-26, AA 83 l.113-123 */
export interface DepartDuPlateau { metres: Readonly<Record<string, number>>; rompu?: { id: string; rupture: RuptureDeCombat } }
