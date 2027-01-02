/**
 * LES RÈGLES PURES DE LA POURSUITE COMPLEXE : la position de chaque coureur en points de Distance, ce que son Test lui fait
 * parcourir, les Obstacles de sa route et l'épuisement. Le tirage, les fenêtres et les conséquences vivent chez
 * `noyau/poursuiteComplexe.ts`. AA 83 l.3-48, AA 83 l.50-123 ; MyEdO/game#451
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CourseComplexe, ObstacleDeCourse } from '../data/schemas/grammaire/poursuite';
import { garanti } from '../lib/garanti';
import { trouveDans } from './milieux';
import { metresParPointDeMouvement } from './movement';
import { maxBy } from './pick';
import type { RuptureDeCombat } from './pursuit';
import type { TestResult } from './tests';

/** Un Obstacle sur la route : sa rangée, sa position, et les coureurs qui l'ont derrière eux. AA 83 l.54-56 */
export interface ObstaclePose { uid: number; rangee: string; position: number; passes: string[] }

/** Où en est chaque coureur : sa position, et les points qu'il lui reste à courir ce Round. */
export interface PositionsDeCourse {
  positions: Record<string, number>;
  reste: Record<string, number>;
  obstacles: ObstaclePose[];
}

/** L'environnement d'une course : le plus encombré des milieux du site ; où la règle n'en connaît aucun, celui de sa Distance
 *  d'évasion par défaut. AA 83 l.11-24 */
export function environnementDe(regle: CourseComplexe, milieux: readonly string[], cat: Catalogue): CourseComplexe['environnements'][number] {
  const [dense] = regle.environnements.filter((e) => trouveDans(milieux, e.milieux, cat)).sort((a, b) => a.evasion - b.evasion);
  return dense ?? garanti(regle.environnements.find((e) => e.evasion === regle.evasionParDefaut), String(regle.evasionParDefaut), 'environnement par défaut');
}

/** Le DR que lit le tableau de progression, où +0 et −0 ne tiennent pas la même rangée. AA 83 l.29-39, AA 83 l.123 */
export const drDeProgression = ({ success, sl }: Pick<TestResult, 'success' | 'sl'>): number => (sl === 0 && !success ? -1 : sl);

/** La rangée du tableau de progression à `dr`. AA 83 l.29-39 */
export const rangeeDeProgression = (regle: CourseComplexe, dr: number): CourseComplexe['progression'][number] =>
  regle.progression.find((r) => r.dr === undefined || dr >= r.dr) ?? regle.progression[regle.progression.length - 1];

/** Les points que couvre en un Round un coureur au Mouvement `mouvement`, à la course ou, une bête `auPas`, à la marche :
 *  au moins 1. AA 83 l.35, AA 83 l.76 ; LDB 15 l.18-31 */
export const pointsParRound = (regle: CourseComplexe, mouvement: number, auPas: boolean, cat: Catalogue): number =>
  Math.max(1, Math.floor((mouvement * metresParPointDeMouvement(cat)[auPas ? 'marche' : 'course']) / regle.metresParPoint));

/** Les points que la rangée `r` donne à un coureur qui en couvre `points` : aucun quand il s'arrête ou tombe. AA 83 l.29-39 */
export const pointsDeLaRangee = (r: CourseComplexe['progression'][number], points: number): number => (r.ecart === undefined ? 0 : Math.max(0, points + r.ecart));

/** L'Obstacle qui arrête `id` : le plus proche qu'il n'a pas derrière lui, là où il se tient. AA 83 l.56 */
export const obstacleDevant = (p: PositionsDeCourse, id: string): ObstaclePose | undefined =>
  p.obstacles.find((o) => o.position === p.positions[id] && !o.passes.includes(id));

/** Avance chaque coureur de `ids` de ses points restants, jusqu'au premier Obstacle qu'il n'a pas franchi. AA 83 l.54-56 */
export function avancerLesCoureurs<P extends PositionsDeCourse>(p: P, ids: readonly string[]): P {
  const positions = { ...p.positions };
  const reste = { ...p.reste };
  for (const id of ids) {
    const depart = positions[id];
    const but = depart + (reste[id] ?? 0);
    const barre = Math.min(but, ...p.obstacles.filter((o) => !o.passes.includes(id) && o.position >= depart).map((o) => o.position));
    positions[id] = barre;
    reste[id] = but - barre;
  }
  return { ...p, positions, reste };
}

/** Les rangées d'Obstacle que l'on rencontre aux `milieux`, ou que laisse tomber l'objet `trapping`. AA 83 l.50-96 */
export const obstaclesPossibles = (regle: CourseComplexe, milieux: readonly string[], cat: Catalogue): ObstacleDeCourse[] =>
  regle.obstacles.filter((o) => !o.objets && (!o.milieux || !milieux.length || trouveDans(milieux, o.milieux, cat)));

/** Le Test de Résistance dû après `foulees` Rounds de course d'affilée ; passé la dernière rangée, elle se répète à chaque
 *  Round. AA 83 l.72-111 */
export function epreuveDEpuisement(tableau: CourseComplexe['epuisement']['aPied'], foulees: number): CourseComplexe['epuisement']['aPied'][number] | undefined {
  const derniere = maxBy(tableau, (r) => r.round)?.item;
  return derniere && foulees > derniere.round ? derniere : tableau.find((r) => r.round === foulees);
}

/** L'avance d'une rupture par l'Avantage ou l'Esquive ; la Fuite la doit à son Test (`undefined`). AA 83 l.118-123 */
export const avanceDeRuptureComplexe = (r: RuptureDeCombat): number | undefined => (r.voie === 'fuite' ? undefined : r.voie === 'avantage' && r.depense >= 3 ? 2 : 1);

/** Les points de départ des coureurs, à `metres` de leur adversaire le plus proche : ceux qui se tiennent à portée du premier
 *  partent à `depart`, les autres à leur distance, celle des poursuivis (`sens` 1) devant, celle des poursuivants (`sens` −1)
 *  derrière. AA 83 l.5-26 */
export function pointsDeDepart(regle: CourseComplexe, metres: Readonly<Record<string, number>>, depart: number, sens: 1 | -1): Record<string, number> {
  const premier = Math.min(...Object.values(metres));
  return Object.fromEntries(Object.entries(metres).map(([id, m]) => [id, depart + (m - premier > regle.ecartDuGroupe ? sens * Math.round((m - premier) / regle.metresParPoint) : 0)]));
}
