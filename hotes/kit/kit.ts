/**
 * Les primitives de base du kit d'interface web commun (#5220), en chaînes HTML : le pictogramme, le portrait, le rond et
 * les gestes qui le portent, et ce qui se pose au survol, l'aperçu d'une chose (`apercu`, que `apercuDe` lui fait porter)
 * et la bulle (`bulle`), par `./survols`. Un pictogramme est le dessin d'une icône du catalogue (`DessinDIcone`,
 * `src/data/schemas/icons`), que l'appelant passe ; `picto` peint un tracé nu au trait de la primitive qui le porte. Elles
 * composent le DOM que dessine `kit.css` ; chaque racine porte `data-primitive`, le nom de sa primitive.
 */
import type { Apercu as ApercuDeLaVue } from '../../src/hote/elements';
import type { dessinDeLIcone } from '../../src/hote/icones';

import { nom, sousTitre } from './textes';

const NS = 'http://www.w3.org/2000/svg';

/** Le dessin d'une icône du catalogue (`src/data/schemas/icons`), intérieur d'un `viewBox` 0 0 24 24 : un tracé nu (`trace`)
 *  ou une pièce peinte (`svg`). */
export type DessinDIcone = ReturnType<typeof dessinDeLIcone>;
/** La peinture d'un tracé nu, que le pictogramme pose sur son `<svg>`. */
export const PEINTURE_DU_PICTO = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
/** Le trait d'un tracé nu quand la primitive qui le porte n'en nomme pas d'autre. */
export const TRAIT_DU_PICTO = 1.6;

/** Un pictogramme : le dessin `dessin` d'une icône, passé par l'appelant ; un tracé nu peint à `trait`, une pièce peinte
 *  telle quelle ; `couleur` : sa teinte hors de la pièce qui le porte. */
export const picto = (dessin: DessinDIcone, taille = 22, couleur = '', trait = TRAIT_DU_PICTO): string =>
  `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" aria-hidden="true"${couleur ? ` style="color:${couleur}"` : ''}${dessin.trace === undefined ? '' : ` ${PEINTURE_DU_PICTO} stroke-width="${trait}"`} data-primitive="picto">${dessin.trace ?? dessin.svg}</svg>`;

/** Ce que montre un portrait : le `groupe` ou une `esquisse` en laiton, les `ennemis` ou un `neutre` en fer, une place `libre`. */
export type Camp = 'groupe' | 'ennemis' | 'neutre' | 'esquisse' | 'libre';

/** Le cadre de portrait du kit autour d'un buste (un `<svg>` complet ; d'une place libre, son pictogramme), à sa `taille` ;
 *  `choisi` : le halo de qui agit ; `sien` : le camp nommé où il se bat, à sa teinte (`camps.css`) ; `classe` : un état du projet (`hors`). `voie` : le signe de la spécialisation et son nom éventuel. */
export const portrait = (buste: string, camp: Camp, { taille = 'moyen', classe = '', choisi = false, sien, voie }: { sien?: string; voie?: { signe: string; nom?: string }; taille?: 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre' | 'affiche'; classe?: string; choisi?: boolean } = {}): string =>
  `<div class="portrait ${camp === 'libre' ? 'fer vide' : `${camp === 'groupe' || camp === 'esquisse' ? 'laiton' : 'fer'} ${camp}${sien ? ` du-${sien}` : ''}`} ${taille}${choisi ? ' choisi' : ''} ${classe}" data-primitive="portrait"><div>${buste}</div>${voie ? `<span class="voie-au-portrait">${voie.signe}${voie.nom ? `<b>${esc(voie.nom)}</b>` : ''}</span>` : ''}</div>`;

/** Les textures de bois et de parchemin, posées en variables CSS (`--tex-bois`, `--tex-parchemin`). */
export function poserLesTextures(): void {
  const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  document.documentElement.style.setProperty('--tex-bois', url(`<svg xmlns='${NS}' width='600' height='300'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.22' numOctaves='4' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.55  0 0 0 0 0.42  0 0 0 0 0.30  0.9 0.9 0.9 0 -0.75'/></filter><rect width='100%' height='100%' fill='#c9a57a'/><rect width='100%' height='100%' filter='url(#f)'/></svg>`));
  document.documentElement.style.setProperty('--tex-parchemin', url(`<svg xmlns='${NS}' width='500' height='400'><filter id='a' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.012' numOctaves='4' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.16  0.9 0.9 0.9 0 -0.95'/></filter><filter id='b' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='5' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.22 0'/></filter><rect width='100%' height='100%' fill='#fff'/><rect width='100%' height='100%' filter='url(#a)'/><rect width='100%' height='100%' filter='url(#b)'/></svg>`));
}

export type TailleDeRond = 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre';
/** L'état d'un rond : `ferme` (désactivé), `arme` (l'appel, ou l'écran qu'il ouvre est posé), `survol` (l'allure du survol,
 *  que la planche montre), `marque` (une image nommée, qui ne se presse pas : une coche, une pastille). */
export interface EtatDuRond { ferme?: boolean; arme?: boolean; survol?: boolean; marque?: boolean; bulle?: string }
/** L'habit du rond : sa matière, sa taille et son état. */
export const habitDuRond = (taille: TailleDeRond, { ferme = false, arme = false, survol = false }: EtatDuRond) =>
  `bouton-rond ${ferme ? 'fer ferme' : 'laiton'} ${taille}${arme ? ' arme' : ''}${survol ? ' survol' : ''}`;
/** Le cœur du rond : un pictogramme (`picto`) à la taille et au trait du rond, ou un chiffre. */
export const coeurDuRond = (contenu: DessinDIcone | number, taille: TailleDeRond) =>
  `<div>${typeof contenu === 'number' ? `<b>${contenu}</b>` : picto(contenu, { menu: 11, petit: 18, moyen: 20, grand: 24, maitre: 44 }[taille], '', taille === 'menu' ? 3 : TRAIT_DU_PICTO)}</div>`;

/** Le bouton rond du kit, sans libellé écrit : son pictogramme (`picto`) ou son chiffre, son nom en bulle, ou ce que `bulle` en dit ;
 *  `marque` : le même habit en image nommée, sans geste. */
export const rond = (contenu: DessinDIcone | number, libelle: string, attrs: string, taille: TailleDeRond = 'grand', etat: EtatDuRond = {}): string => etat.marque
  ? `<span class="${habitDuRond(taille, etat)}" role="img" aria-label="${libelle}" data-primitive="rond">${coeurDuRond(contenu, taille)}</span>`
  : `<button type="button" class="${habitDuRond(taille, etat)}" ${attrs} aria-label="${libelle}" data-bulle="${etat.bulle ?? libelle}"${etat.ferme ? ' disabled' : ''} data-primitive="rond">${coeurDuRond(contenu, taille)}</button>`;

/** Un geste de la page porté par un rond : son libellé, ses attributs, son dessin, s'il ne se presse pas, et s'il
 *  ouvre la page montrée. */
export interface GesteEnRond { libelle: string; attrs: string; icone: DessinDIcone; fermee?: boolean; ouvert?: boolean }
/** Le rond du geste `g`, au `taille` donné. */
export const gesteEnRond = (g: GesteEnRond, taille: TailleDeRond = 'grand'): string => rond(g.icone, esc(g.libelle), g.attrs, taille, { ferme: g.fermee, arme: g.ouvert });

/** Les ronds du coin bas-droit de l'écran (le journal, et le système sous lui) ; `attrs`, ceux de leur pile. */
export const coins = (ronds: string, attrs = ''): string => `<div class="coins-de-l-ecran" ${attrs} data-primitive="coins">${ronds}</div>`;

/** Le réglage d'une quantité : les dessins de − et de + (`picto`), ce qui fait chacun, et chaque bord atteint (`moins` ou
 *  `plus` faux), qui ferme le sien ; `taille` de ses ronds, `menu` sans elle. */
export interface Reglage { taille?: TailleDeRond; dessins: { moins: DessinDIcone; plus: DessinDIcone }; attrsMoins: string; attrsPlus: string; moins?: boolean; plus?: boolean }
/** Régler une quantité : − et +, la valeur réglée (`entre`) entre les deux. */
export const moinsPlus = (entre: string, { dessins, attrsMoins, attrsPlus, moins = true, plus = true, taille = 'menu' }: Reglage): string =>
  `<div class="moins-plus" data-primitive="moinsPlus">${rond(dessins.moins, 'Moins', attrsMoins, taille, { ferme: !moins })}${entre}${rond(dessins.plus, 'Plus', attrsPlus, taille, { ferme: !plus })}</div>`;

/** Les ronds du zoom, Rapprocher au-dessus d'Éloigner (`data-zoom` : 1, -1), leurs dessins (`interface/zoom-avant`,
 *  `interface/zoom-arriere`), chacun fermé à sa borne (`rapprocher` ou `eloigner` faux) ; `attrs`, ceux de leur pile. */
export const rondsDuZoom = (dessins: { zoomAvant: DessinDIcone; zoomArriere: DessinDIcone }, { rapprocher = true, eloigner = true } = {}, attrs = ''): string =>
  `<div class="ronds-du-zoom"${attrs ? ` ${attrs}` : ''} data-primitive="rondsDuZoom">${rond(dessins.zoomAvant, 'Rapprocher', 'data-zoom="1"', 'moyen', { ferme: !rapprocher })}${rond(dessins.zoomArriere, 'Éloigner', 'data-zoom="-1"', 'moyen', { ferme: !eloigner })}</div>`;

/** Remplace la pile `pile` des ronds du zoom par `ronds` (`rondsDuZoom`) : le rond qui tenait le focus le garde, sauf
 *  fermé à sa borne. */
export function reposerLesRondsDuZoom(pile: Element, ronds: string): void {
  const focus = pile.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.zoom : undefined;
  pile.insertAdjacentHTML('afterend', ronds);
  const neuve = pile.nextElementSibling!;
  pile.remove();
  if (focus) neuve.querySelector<HTMLButtonElement>(`[data-zoom="${focus}"]:not([disabled])`)?.focus();
}

/** Le texte `s` échappé pour le HTML. */
export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** `texte`, son initiale en majuscule. */
export const majuscule = (texte: string): string => texte.charAt(0).toLocaleUpperCase('fr') + texte.slice(1);

/** Ce qu'un aperçu montre (`Apercu` des éléments de la vue) ; ou, à la place du texte, une `planche` que l'interface
 *  compose elle-même (HTML déjà échappé), sur bois sombre ; ou un `corps` déjà composé (HTML déjà échappé), sur parchemin. */
export interface Apercu extends ApercuDeLaVue { planche?: string; corps?: string }
/** Les attributs qui font porter l'aperçu `a` (aucun sans lui), que `./survols` pose au survol. */
export const apercuDe = (a: Apercu | undefined) => (a ? ` data-apercu="${esc(JSON.stringify(a))}"` : '');
/** L'aperçu d'une chose, en HTML : son nom, ce qu'elle est, son `corps` (un emplacement, que l'interface remplit), sa
 *  `planche` sur bois sombre, son pied ; `vers` : le bord dont la pointe montre ce qu'il qualifie ; `attrs`,
 *  ceux de sa racine. Ses textes sont du HTML (`esc` d'un texte brut). `./survols` le pose au survol. */
export const apercu = ({ nom: nomme, nature = '', corps = '', planche = '', pied = '' }: Omit<Apercu, 'texte' | 'faits'>, { vers = 'gauche' as 'gauche' | 'droite' | 'haut' | 'bas', attrs = '' } = {}): string =>
  `<div class="apercu ${planche ? 'bois' : 'parchemin'} vers-${vers}"${attrs ? ` ${attrs}` : ''} data-primitive="apercu"><div class="tete">${nom({ texte: nomme, taille: 'grand' })}${nature ? sousTitre({ texte: nature }) : ''}</div>${corps}${planche ? `<div class="planche-apercu">${planche}</div>` : ''}${pied ? `<div class="pied glose avertissement">${pied}</div>` : ''}</div>`;

/** La bulle sur parchemin : la raison d'un refus, ou le détail de ce qu'elle qualifie (HTML) ; `attrs`, ceux de sa racine.
 *  `./survols` la pose au survol d'un `data-bulle`. */
export const bulle = (texte: string, attrs = ''): string => `<span class="bulle-refus parchemin"${attrs ? ` ${attrs}` : ''} data-primitive="bulle">${texte}</span>`;
