/** Les marques du kit (#5220) : le sceau de cire et la réglette. Chaînes HTML que dessine `kit.css`. */
import { picto, type DessinDIcone } from './kit';

/** Le sceau de cire où se grave le pictogramme `dessin`. */
export const sceau = (dessin: DessinDIcone): string => `<div class="sceau" data-primitive="sceau">${picto(dessin, 12, '', 1.9)}</div>`;

/** La réglette : la part `part` (de 0 à 1) d'une valeur réglée ; `largeur` en px, ou celle de son hôte (`null`) ;
 *  `prise`, les attributs du champ qu'elle porte quand elle se règle (ses bornes, sa valeur, son nom), à la souris, au
 *  doigt et au clavier. */
export const reglette = (part: number, largeur: number | null = 118, { prise = '' } = {}) => {
  const p = Math.max(0, Math.min(1, part)) * 100;
  return `<span class="reglette" data-primitive="reglette"${largeur == null ? '' : ` style="width:${largeur}px"`}>${prise && `<input type="range" ${prise}>`}<u style="width:${p}%"></u><i style="left:${p}%"></i></span>`;
};

/** Pose la poignée de la réglette là où le champ `prise` qu'elle porte est tiré. */
export function suivreLaPrise(prise: EventTarget | null): void {
  if (!(prise instanceof HTMLInputElement) || prise.type !== 'range') return;
  const p = `${((prise.valueAsNumber - Number(prise.min)) / (Number(prise.max) - Number(prise.min))) * 100}%`;
  const [plein, poignee] = ['u', 'i'].map((s) => prise.parentElement!.querySelector<HTMLElement>(s)!);
  plein.style.width = p;
  poignee.style.left = p;
}
