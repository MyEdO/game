/** Les mesures d'un pion posé au plateau, lues sur son élément. */
import type { CombattantProjete } from '../../src/hote/projection';
import type { Point } from '../kit/effets';
import { teteDeLaFigurine } from './figures';
import { coucher } from './gestesDesPions';
import { JAUGE_AU_DESSUS, PIED_DU_PION } from './plateau';

/** Un pion du plateau : un combattant projeté posé sur une case (`CombattantProjete`), gisant s'il est hors de combat
 *  (`gisant`). */
export interface PionDuPlateau extends Pick<CombattantProjete, 'portee' | 'forme' | 'vue'> {
  id: string;
  label: string;
  camp: 'heros' | 'ennemi';
  pv: number;
  max: number;
  x: number;
  y: number;
  z: number;
  hors: boolean;
  /** Sa figure est couchée (`seCouche`). */
  couche: boolean;
}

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
/** Le pied et la tête de la figure d'un pion dans sa boîte, couchés avec elle (`coucher`) : là où se posent les marques
 *  de ses États. */
export function piedEtTete(q: PionDuPlateau): { pied: Point; tete: Point } {
  const sens = q.camp === 'heros' ? 1 : -1;
  const [pied, tete] = ([[0, 0], teteDeLaFigurine(q, q.camp)] as Point[]).map((pt) => (q.couche ? coucher(pt, sens) : pt));
  return { pied: [PIED_DU_PION[0] + pied[0], PIED_DU_PION[1] + pied[1]], tete: [PIED_DU_PION[0] + tete[0], PIED_DU_PION[1] + tete[1]] };
}
/** La graine stable des marques d'un pion, tirée de son id. */
export const grainePar = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Le haut de la figure du pion `el`, aux unités d'une figurine de taille d'homme : ce dont monte ou descend ce qui se pose au-dessus d'elle, ou sous son socle quand elle gît. */
export const auDessusDe = (el: HTMLElement): number => (el.matches('.couche') ? -138 : Math.max(-28, hautDe(el) - 92));
/** Ce qu'occupe un mot au-dessus d'un pion ou sous son socle, aux unités de la figurine : sa demi-largeur, sa hauteur, celle où il se peint, et de combien il descend pour passer sous le socle. */
const MOT = { demi: 28, haut: 18, au: 100, sousLeSocle: -138 } as const;
/** De combien monte un mot sur le pion `el` (`auDessusDe`) : sous son socle quand il s'écrirait, au-dessus, sur l'un des `autres`, et que la place y est libre. */
export function hautDuMot(el: HTMLElement, autres: Iterable<HTMLElement>): number {
  const [x, pied] = piedDe(el), s = echelleDe(el), voisins = [...autres].filter((q) => q !== el), dessus = auDessusDe(el);
  const couvre = (au: number) => voisins.some((q) => { const [X, Y] = piedDe(q), k = echelleDe(q), y = pied - (MOT.au + au) * s; return Math.abs(X - x) < MOT.demi * s + 24 * k && y > Y - hautDe(q) * k && y - MOT.haut * s < Y + 12 * k; });
  return couvre(dessus) && !couvre(MOT.sousLeSocle) ? MOT.sousLeSocle : dessus;
}
