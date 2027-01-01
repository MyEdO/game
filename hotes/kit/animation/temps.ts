/**
 * LE TEMPS D'UNE SCÈNE : ce que vaut un réglage à un instant, suivi de repère en repère, et le chemin d'un marcheur.
 * MyEdO/game#7981
 */
import { adoucie, fenetre } from '../peinture';
import type { Allure } from './pose';

/** Un repère : son instant, puis ce que vaut chaque réglage. */
export type Repere = readonly [ms: number, ...valeurs: number[]];

/** Ce que valent à `ms` les réglages posés par `reperes`, dans l'ordre du temps : adoucis de l'un au suivant, tenus avant le
 *  premier et après le dernier. */
export function suivre(ms: number, reperes: readonly Repere[]): number[] {
  const i = reperes.findIndex(([t]) => t > ms), [, ...fin] = reperes[reperes.length - 1];
  if (i < 0) return fin;
  const [t1, ...b] = reperes[i], [t0, ...a] = reperes[Math.max(0, i - 1)];
  const u = i ? adoucie(fenetre(ms, t0, t1)) : 1;
  return b.map((v, k) => (i ? a[k] + (v - a[k]) * u : v));
}

/** Ce que joue un marcheur à `ms` : où il en est, de quel côté il va, et sa marche. */
export interface Trajet { x: number; versLaGauche: boolean; marche: NonNullable<Allure['marche']> }
/** De quel temps un marcheur prend et perd son pas, en millisecondes. */
const PRISE_DU_PAS = 260;

/** Le trajet qui passe à chaque [instant, abscisse] de `etapes`, à pas égal entre deux, d'une figurine à l'`echelle`. Arrêté,
 *  il garde le côté de sa dernière marche. */
export function trajet(ms: number, etapes: readonly (readonly [ms: number, x: number])[], echelle: number): Trajet {
  let chemin = 0, versLaGauche = etapes.length > 1 && etapes[1][1] < etapes[0][1], ampleur = 0, vitesse = 0, x = etapes[0][1];
  for (let i = 1; i < etapes.length; i++) {
    const [[t0, x0], [t1, x1]] = [etapes[i - 1], etapes[i]];
    if (ms < t0) break;
    const u = fenetre(ms, t0, t1), marche = x1 !== x0;
    x = x0 + (x1 - x0) * u;
    chemin += Math.abs(x - x0) / echelle;
    if (marche) { versLaGauche = x1 < x0; vitesse = Math.abs(x1 - x0) / (t1 - t0) / echelle; }
    const suit = i + 1 < etapes.length && etapes[i + 1][1] !== x1, suivait = i > 1 && etapes[i - 2][1] !== x0;
    ampleur = marche && ms < t1 + PRISE_DU_PAS ? Math.min(suivait ? 1 : fenetre(ms, t0, t0 + PRISE_DU_PAS), suit ? 1 : 1 - fenetre(ms, t1, t1 + PRISE_DU_PAS)) : 0;
  }
  return { x, versLaGauche, marche: { chemin, ampleur, vitesse } };
}

/** La paupière d'un visage qui cligne, de 0 à 1, chacun à son rythme selon sa `graine`. */
export const clignement = (ms: number, graine: number): number => { const t = (ms + graine * 1370) % (3100 + (graine % 5) * 370); return t < 130 ? Math.sin((Math.PI * t) / 130) : 0; };
