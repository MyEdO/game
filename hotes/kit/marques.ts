/**
 * Les marques du kit (#5220) : disque numéroté, réserves, sceau de cire, dé, rang de pas, réglette et clous d'un cadre.
 * Chaînes HTML que dessine `kit.css`.
 */
import { picto, type DessinDIcone } from './kit';

/** Le disque numéroté ; `vide` : la réserve est épuisée. */
export const disque = (n: number | string, { taille = 'moyen', vide = false }: { taille?: 'grand' | 'moyen' | 'petit'; vide?: boolean } = {}) =>
  `<div class="disque fer ${taille}${vide ? ' vide' : ''}" data-primitive="disque"><div>${n}</div></div>`;

/** Une réserve d'un héros : sa valeur, son icône (un pictogramme, ou le portrait de qui la porte) et son nom ; `bulle` :
 *  la bulle de son survol, montrée ouverte (HTML de l'hôte). */
export interface Reserve { valeur: number; icone: string; nom: string; bulle?: string; attrs?: string }
/** Les réserves d'un héros : un jeton par réserve dans sa case de largeur fixe, son icône et son disque ; son nom et sa
 *  valeur dans la bulle de son survol ; `attrs`, ceux qui désignent l'élément qu'il montre. */
export const reserves = (jetons: Reserve[], taille: 'grand' | 'petit' = 'petit') =>
  `<div class="en-reserve ${taille}" data-primitive="reserves">${jetons.map(({ valeur, icone, nom, bulle = '', attrs = '' }) => `<div class="res${valeur ? '' : ' vide'}"${attrs ? ` ${attrs}` : ''} data-bulle="${nom} : ${valeur}">${icone}${disque(valeur, { taille, vide: !valeur })}${bulle}</div>`).join('')}</div>`;

/** Le dé du kit, un d10 vu de face : la silhouette et la face du dé de `navigation/d10-plein`, son chiffre dessus, rien
 *  avant le dé ; à 36×40, `grand` à 54×60. */
export const d10 = (texte: string, taille: 'moyen' | 'grand' = 'moyen') => `<svg data-primitive="d10" width="${taille === 'grand' ? 54 : 36}" height="${taille === 'grand' ? 60 : 40}" viewBox="0.5 -0.5 23 25" role="img" aria-label="${texte}"><path d="M12 1L21.5 9.9V14.1L12 23L2.5 14.1V9.9Z" fill="#b8a67e"/><path d="M12 23V18.4L4.8 13.6L2.5 14.1ZM12 23V18.4L19.2 13.6L21.5 14.1Z" fill="#2a1d12" fill-opacity=".16"/><path d="M12 1L19.2 13.6L12 18.4L4.8 13.6Z" fill="#f1e6cc"/><path d="M12 1L19.2 13.6L12 18.4L4.8 13.6ZM4.8 13.6L2.5 14.1M19.2 13.6L21.5 14.1M12 18.4V23" fill="none" stroke="#2a1d12" stroke-width=".55" stroke-linejoin="round"/><path d="M12 1L21.5 9.9V14.1L12 23L2.5 14.1V9.9Z" fill="none" stroke="#2a1d12" stroke-width=".8" stroke-linejoin="round"/><text x="12" y="${texte.length > 1 ? 14.2 : 14.8}" text-anchor="middle" font-family="Grenze Gotisch" font-weight="600" font-size="${texte.length > 1 ? 6.6 : 8.4}" fill="#2a1d12">${texte}</text></svg>`;

type TailleDeSceau = 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre';
/** Le sceau de cire : un pictogramme gravé (`picto`) ou un chiffre, nombre ou chiffres écrits (`05` d'un d100), rien pour
 *  une chaîne vide ; `etat` : réussite, réussite critique (cerclée d'or) ou empreinte vide ; `de` : le dé dont le chiffre
 *  est le jet, écrit dessous. */
export const sceau = (contenu: DessinDIcone | string | number, taille: TailleDeSceau = 'petit', { etat = '', de = '' }: { etat?: '' | 'reussite' | 'critique' | 'vide'; de?: string } = {}) =>
  `<div class="sceau ${taille}${etat === 'critique' ? ' reussite critique' : etat ? ` ${etat}` : ''}${de ? ' de' : ''}" data-primitive="sceau">${typeof contenu === 'object' ? picto(contenu, { menu: 12, petit: 15, moyen: 20, grand: 26, maitre: 32 }[taille], '', 1.9) : contenu === '' ? '' : `<b>${contenu}</b>`}${de ? `<i>${de}</i>` : ''}</div>`;

/** Un rang de pas : `pleins` sur `total` ; en losanges, `taille` moyen ou petit, `teinte` cire ; `forme` clous : des ronds
 *  d'or par groupes de cinq. */
export const rangDePas = ({ pleins, total, taille = 'moyen', teinte = '', forme = 'losanges' }: { pleins: number; total: number; taille?: 'moyen' | 'petit'; teinte?: '' | 'cire'; forme?: 'losanges' | 'clous' }) => {
  const n = Math.max(0, Math.min(total, pleins));
  return `<div class="pas ${forme === 'clous' ? 'clous' : `${taille}${teinte ? ` ${teinte}` : ''}`}" role="img" aria-label="${n} sur ${total}" data-primitive="rangDePas">${Array.from({ length: total }, (_, k) => `<i${k < n ? '' : ' class="vide"'}></i>`).join('')}</div>`;
};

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

/** Les clous de la tête d'un cadre (`cadre({ tete })`) : ceux d'un meuble aux bords et à ses quarts, ou d'un bandeau de
 *  `cases`, aux bords et entre deux cases. */
export const clouer = (cases = 0) => (cases ? [0, 1].map(() => [0.05, ...Array.from({ length: cases - 1 }, (_, k) => (k + 1) / cases), 0.945]) : [[0.0593, 0.2797, 0.7203, 0.9407], [0.0593, 0.2797, 0.5, 0.7203, 0.9407]])
  .map((rangee, k) => rangee.map((t) => `<i class="clou" data-primitive="clouer" style="left:${(100 * t).toFixed(2)}%;${k ? 'bottom' : 'top'}:3px"></i>`).join('')).join('');
