/** Les mesures d'un pion posé au plateau, lues sur son élément. */
import type { Point } from '../kit/effets';
import { JAUGE_AU_DESSUS, PIED_DU_PION } from './plateau';

/** L'échelle d'un pion sur le plateau. */
export const echelleDe = (el: HTMLElement) => Number(el.style.getPropertyValue('--s')) || 1;
/** Le pied d'un pion sur le plateau. */
export const piedDe = (el: HTMLElement): Point => [Number(el.dataset.px), Number(el.dataset.py)];
/** Le pied d'un pion là où l'écran le montre, en route d'un point à l'autre de sa marche (`suivreLeChemin`). */
export const piedEnRoute = (el: HTMLElement): Point => { const { left, top } = getComputedStyle(el); return [parseFloat(left) + PIED_DU_PION[0], parseFloat(top) + PIED_DU_PION[1]]; };
/** L'échelle des effets peints sur un pion d'échelle `s` : à la mesure de sa figurine. */
export const aLaMesure = (s: number) => 1.8 * s;
/** La hauteur du pion `el`, sa jauge comprise. */
export const hautDe = (el: HTMLElement): number => parseFloat(el.style.getPropertyValue('--haut'));
/** La hauteur du cœur de la figure du pion `el`, aux unités de la figurine ; celle où un visuel posé à un pied se peint (`VISUELS`). */
export const coeurDe = (el: HTMLElement): number => (el.matches('.couche') ? 12 : (hautDe(el) - JAUGE_AU_DESSUS) / 2), COEUR = 48;
/** De combien la figure `vers` est à l'écart de la figure `de`, aux unités de la figurine. */
export const ecartDe = (de: HTMLElement, vers: HTMLElement): Point => { const [[x0, y0], [x1, y1]] = [piedDe(de), piedDe(vers)], k = echelleDe(de); return [(x1 - x0) / k, (y1 - y0) / k]; };
/** La bouche d'une arme à feu mise en joue, du pied de qui la tient, devant lui, au pied où se peint son éclair. */
export const AU_CANON: Point = [38, -8];
