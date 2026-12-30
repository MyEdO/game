/** Les marques du kit (#5220) : le sceau de cire et la réglette. Chaînes HTML que dessine `kit.css`. */
import { picto, type DessinDIcone } from './kit';

type TailleDeSceau = 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre';
/** Le sceau de cire : un pictogramme gravé (`picto`) ou un chiffre, nombre ou chiffres écrits (`05` d'un d100), rien pour
 *  une chaîne vide ; `etat` : réussite, réussite critique (cerclée d'or) ou empreinte vide ; `de` : le dé dont le chiffre
 *  est le jet, écrit dessous. */
export const sceau = (contenu: DessinDIcone | string | number, taille: TailleDeSceau = 'petit', { etat = '', de = '' }: { etat?: '' | 'reussite' | 'critique' | 'vide'; de?: string } = {}) =>
  `<div class="sceau ${taille}${etat === 'critique' ? ' reussite critique' : etat ? ` ${etat}` : ''}${de ? ' de' : ''}" data-primitive="sceau">${typeof contenu === 'object' ? picto(contenu, { menu: 12, petit: 15, moyen: 20, grand: 26, maitre: 32 }[taille], '', 1.9) : contenu === '' ? '' : `<b>${contenu}</b>`}${de ? `<i>${de}</i>` : ''}</div>`;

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
