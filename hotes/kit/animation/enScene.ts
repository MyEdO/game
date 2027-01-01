/**
 * UN CORPS DANS LA SCÈNE : sa place et son allure quand il marche, joue ses postures ou met la main sur quelque chose qui s'y trouve.
 * MyEdO/game#7981
 */
import { mainAuPoint, type Place } from './acteur';
import type { Corps } from './corps';
import { porter } from './gestes';
import type { Allure, Main, Objet } from './pose';
import { jouer, type Temps } from './postures';
import { trajet } from './temps';
import type { Point } from './trace';

export interface EnScene { place: Place; allure: Allure }
/** Où passe un marcheur : ses [instant, abscisse]. */
export type Etapes = Parameters<typeof trajet>[1];
/** Un corps qui marche ou court à travers `etapes`, chaque main à son occupation. */
export function auPas(corps: Corps, ms: number, etapes: Etapes, [y, echelle]: readonly [y: number, echelle: number], occupations: Parameters<typeof porter>[2] = [null, null], reste: Allure = {}): EnScene {
  const { x, marche, versLaGauche } = trajet(ms, etapes, echelle), a: Allure = { vue: 'profil', marche, versLaGauche, ...reste };
  return { place: { x, y, echelle }, allure: { ...a, mains: porter(corps, a, occupations) } };
}
/** Un jeu de postures, à sa place dans la scène. */
export function enJeu(corps: Corps, ms: number, jeu: readonly Temps[], y: number, options: Parameters<typeof jouer>[3]): EnScene {
  const { x, allure } = jouer(corps, ms, jeu, options);
  return { place: { x, y, echelle: options.echelle }, allure };
}
/** Ce que tient une main fermée sur un objet peint ailleurs. */
export const RIEN: Objet = () => {};
/** Le point de la scène où va une main à mesure que `part` va de 0 à 1 ; `angle` : celui de ce qu'elle y serre. */
export interface Prise { ou: Point; angle?: number; part: number }
/** `qui`, chaque main menée de sa posture à sa prise. */
export function mainsSur(corps: Corps, qui: EnScene, prises: readonly [Prise | null, Prise | null]): EnScene {
  const mains = qui.allure.mains!.map((m, i): Main => {
    const p = prises[i];
    if (!p || p.part <= 0) return m;
    const { ou, angle } = mainAuPoint(corps, qui.place, qui.allure, p.ou, p.angle);
    return { ou: [m.ou[0] + (ou[0] - m.ou[0]) * p.part, m.ou[1] + (ou[1] - m.ou[1]) * p.part], ...(p.part > 0.7 && p.angle !== undefined ? { tient: RIEN, angle } : {}) };
  }) as unknown as [Main, Main];
  return { ...qui, allure: { ...qui.allure, mains } };
}
