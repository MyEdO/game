import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import type { PlateauDuPas } from './figurinesDuCombat';
import type { Point } from '../kit/encre';

/** Un pion couché : sa figure tourne de `angle` degrés autour de son pied, vers l'arrière de son camp, puis recule de
 *  `recul` px et se lève de `levee` px (`.couche .corps`, `pions.css`). */
const GISANT = { angle: 84, recul: 28, levee: 6 };
/** La pose couchée d'une figure tournée vers `sens` (1 : vers la droite), sa transformation CSS. */
export const poseGisante = (sens: number) => `translate(${-sens * GISANT.recul}px, ${-GISANT.levee}px) rotate(${sens * GISANT.angle}deg)`;
/** Le point `[x, y]` d'une figure (repère de son pied) une fois couchée vers `sens` (`poseGisante`). */
export const coucher = ([x, y]: Point, sens: number): Point => {
  const a = (sens * GISANT.angle * Math.PI) / 180;
  return [x * Math.cos(a) - y * Math.sin(a) - sens * GISANT.recul, x * Math.sin(a) + y * Math.cos(a) - GISANT.levee];
};

/** Le pion gît-il, éteint : resté dans la rencontre (pas `sorti`), il est hors de combat (`horsDAction`). */
export const gisant = (c: CombattantProjete): boolean => !c.sorti && c.horsDAction;

/** La figure du pion est-elle couchée : resté dans la rencontre (pas `sorti`), il gît ou il porte une marque qui couche
 *  son porteur (`MarqueDEtat.couche`) ? */
export const seCouche = (c: CombattantProjete, marques: PlateauDuPas['marques'][string] = []): boolean => !c.sorti && (gisant(c) || marques.some((m) => m.couche));
