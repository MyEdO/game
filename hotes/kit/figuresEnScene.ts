/** LES FIGURES D'UNE BANDE EN SCÈNE, et la tête de l'écran qui les montre (MyEdO/game#5215, MyEdO/game#5325) : ce que
 *  partagent la faction à choisir et la table en ligne. Feuille : `fondation.css`. */
import type { Entite, Ligne, Portrait } from '../../src/hote/elements';
import { CADRES, place } from './ecran';
import type { DessinsDeLHote, GesteDePage } from './elements';
import { ecu } from './ecu';
import { esc } from './kit';

/** Où se tient une figure : son axe `x`, ses pieds à `pied` du bas de son cadre, sa `hauteur` ; `loin`, au second rang ;
 *  `versLaGauche`, tournée ; `rang`, son plan, du plus lointain au plus proche. */
export interface PoseDeFigure { x: number; pied: number; hauteur: number; loin?: boolean; versLaGauche?: boolean; rang?: number }

/** La figure du combattant `combattant` à sa pose. */
export const figureEnScene = (combattant: string, { x, pied, hauteur, loin, versLaGauche = false, rang }: PoseDeFigure, d: Pick<DessinsDeLHote, 'figurine'>): string =>
  `<div class="fig${loin ? ' loin' : ''}" style="left:${x}px;bottom:${pied}px;height:${hauteur}px${rang === undefined ? '' : `;z-index:${rang}`}" data-primitive="figureEnScene">${d.figurine?.(combattant, versLaGauche) ?? ''}</div>`;

/** Les portraits que porte l'entité `e`. */
export const portraitsDe = (e: Entite): Portrait[] => e.elements.filter((x): x is Portrait => x.type === 'portrait');
/** Les combattants que montre l'entité `e`. */
export const figuresDe = (e: Entite): string[] => portraitsDe(e).map((p) => p.combattant);

/** Le texte de la ligne `id` de l'entité `e`, vide sans elle. */
export const texteDeLaLigne = (e: Entite, id: string): string => esc(e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id)?.texte ?? '');

/** La classe d'un nom de plus de `lettres` lettres, que sa feuille rapetisse. */
export const siLong = (nom: string, lettres: number): string => (nom.length > lettres ? ' long' : '');

/** Les attributs du geste local `g` qui quitte l'écran, que joue aussi Échap. */
const quitter = (g: GesteDePage): string => `type="button" data-geste="${esc(g.id)}" data-a="fermer-panneau" data-bulle="${esc(g.libelle)}"`;

/** Le contenu d'une tête d'écran : inerte, ou, sous `retour`, le geste local qui quitte l'écran. */
export const teteQuiQuitte = (classe: string, contenu: string, rect: readonly number[], retour?: GesteDePage): string =>
  `<div class="${classe}" ${place(rect)}>${retour ? `<button ${quitter(retour)}>${contenu}<span class="hors-vue">${esc(retour.libelle)}</span></button>` : contenu}</div>`;

/** La tête d'une bande ou d'une table : son écu, son nom, la ligne `sous` dessous. */
export const teteDeBande = (e: Entite, sous: string, d: DessinsDeLHote, retour?: GesteDePage): string =>
  teteQuiQuitte('tete-de-bande', `${e.blason ? ecu(e.blason, d) : ''}<span><span class="titre${siLong(e.nom, 34)}" role="heading" aria-level="1">${esc(e.nom)}</span><span class="sous">${sous}</span></span>`, CADRES['titre-de-la-bande'], retour);
