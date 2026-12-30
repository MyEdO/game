/**
 * Les primitives de base du kit d'interface web commun (#5220), en chaînes HTML : matières, pictogramme, cadre et ruban,
 * plaque, action de coin, rond et les gestes qui le portent (outil, croix, coins, retour, ouvrir, moins-plus, ronds du zoom), médaillon, jauge,
 * portrait, onglets et signets, case d'objet, et ce qui se pose au survol : l'aperçu d'une chose
 * (`apercu`, que `apercuDe` lui fait porter) et la bulle (`bulle`), posés par `./survols`. Un pictogramme est le dessin d'une icône du
 * catalogue (`DessinDIcone`, `src/data/schemas/icons`), que l'appelant passe ; `picto` peint un tracé nu au trait de la primitive
 * qui le porte. Elles composent le DOM que dessine `kit.css` ; chaque racine porte
 * `data-primitive`, le nom de sa primitive.
 */
import type { Apercu as ApercuDeLaVue } from '../../src/hote/elements';
import type { dessinDeLIcone } from '../../src/hote/icones';
import type { Place } from './pages';
import { nom, sousTitre } from './textes.ts';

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

const FERRURES = '<i class="ferrure hg"></i><i class="ferrure hd"></i><i class="ferrure bg"></i><i class="ferrure bd"></i>';

/** Le ruban : le titre d'un cadre, ou l'onglet ouvert. */
export const ruban = (texte: string): string => `<div class="ruban gothique" data-primitive="ruban">${texte}</div>`;

/** Le cadre de chêne ferré du kit, son fond (`bois` sombre ou `parchemin`), sa tête (des onglets, des clous, posés sur le
 *  cadre) et son ruban de titre ; `attrs`, ceux de sa racine ; `ferre: false` : sans ses ferrures. Son fond est
 *  l'emplacement `contenu` du relevé `brut` des maquettes (`scripts/maquettes/rendre.mjs`). */
export const cadre = (contenu: string, { ruban: titre = '', fond = '', classe = '', tete = '', attrs = '', ferre = true } = {}): string =>
  `<section class="cadre bois ${classe}"${attrs ? ` ${attrs}` : ''} data-primitive="cadre"><div class="fond ${fond}" data-emplacement="contenu">${contenu}</div>${tete}${ferre ? FERRURES : ''}${titre ? ruban(titre) : ''}</section>`;

/** La plaque du kit en bouton : repos laiton, `armee` (l'appel principal), `fermee` (désactivée), `survol` (l'allure du
 *  survol, que la planche montre) ; `taille` `geste` : la rangée des gestes de la fenêtre du bas, sur trois lignes au
 *  plus ; `gauche` : son contenu à gauche ; `aLaLigne` : son libellé trop long passe à la ligne, la plaque à sa hauteur ; `icone`, son pictogramme (`picto`) ; `numero`, sa touche, en tête ; `prix`,
 *  un nombre à droite du libellé, seul au centre sans libellé ; `titre`, sa bulle ; `bulle` : la bulle de son survol,
 *  montrée ouverte (HTML de l'hôte) ; `vide` : fermée à l'œil, elle se presse quand même. */
export const plaque = (libelle: string, attrs: string, { armee = false, fermee = false, survol = false, gauche = false, aLaLigne = false, icone = undefined as DessinDIcone | undefined, numero = '', prix = '', taille = 'moyenne' as 'petite' | 'moyenne' | 'appel' | 'geste', titre = '', bulle = '', vide = false } = {}): string =>
  `<button type="button" class="plaque ${fermee || vide ? 'fer fermee' : 'laiton'} ${taille}${armee ? ' armee' : ''}${survol ? ' survol' : ''}${gauche ? ' gauche' : ''}${aLaLigne ? ' a-la-ligne' : ''}" ${attrs}${fermee ? ' disabled' : ''}${titre ? ` data-bulle="${titre}"` : ''} data-primitive="plaque"><div>${numero ? `<b class="numero">${numero}</b>` : ''}${icone ? picto(icone, 19, '', 1.7) : ''}${libelle ? `<span>${libelle}</span>` : ''}${prix ? `<span class="prix chiffres${libelle ? '' : ' seul'}">${prix}</span>` : ''}${bulle}</div></button>`;

/** Le médaillon du kit : un rond à pictogramme (`picto`), à sa `taille` ; `ferme` : ce qu'il désigne est fermé ;
 *  `inerte` : un titre, qui ne se presse pas ; `vise` : ce qu'il désigne est visé. */
export const medaillon = (dessin: DessinDIcone, { taille = 'moyen', ferme = false, inerte = false, vise = false }: { taille?: 'grand' | 'moyen' | 'petit'; ferme?: boolean; inerte?: boolean; vise?: boolean } = {}): string =>
  `<div class="medaillon ${ferme || inerte ? 'fer' : 'laiton'} ${taille}${ferme ? ' ferme' : ''}${inerte ? ' inerte' : ''}${vise ? ' vise' : ''}" data-primitive="medaillon"><div>${picto(dessin, { grand: 27, moyen: 20, petit: 15 }[taille])}</div></div>`;

/** La part `n` gardée entre vide (0) et pleine (1). */
const borne = (n: number) => Math.max(0, Math.min(1, n));

/** La jauge du kit (`cire` : la vie ; `or`) ; `ajout` : la part prévue, hachurée à la suite, dans la jauge. */
export const jauge = (part: number, { teinte = 'cire' as 'cire' | 'or', taille = 'fine' as 'fine' | 'forte', ajout = 0 } = {}): string => {
  const p = borne(part);
  const a = Math.min(borne(ajout), 1 - p);
  return `<div class="jauge ${teinte} ${taille}" data-primitive="jauge"><i style="width:${p * 100}%"></i>${a ? `<u style="left:${p * 100}%;width:${a * 100}%"></u>` : ''}</div>`;
};

type TailleDeRond = 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre';
/** L'état d'un rond : `ferme` (désactivé), `arme` (l'appel, ou l'écran qu'il ouvre est posé), `survol` (l'allure du survol,
 *  que la planche montre), `marque` (une image nommée, qui ne se presse pas : une coche, une pastille). */
interface EtatDuRond { ferme?: boolean; arme?: boolean; survol?: boolean; marque?: boolean; bulle?: string }
/** L'habit du rond : sa matière, sa taille et son état. */
const habitDuRond = (taille: TailleDeRond, { ferme = false, arme = false, survol = false }: EtatDuRond) =>
  `bouton-rond ${ferme ? 'fer ferme' : 'laiton'} ${taille}${arme ? ' arme' : ''}${survol ? ' survol' : ''}`;
/** Le cœur du rond : un pictogramme (`picto`) à la taille et au trait du rond, ou un chiffre. */
const coeurDuRond = (contenu: DessinDIcone | number, taille: TailleDeRond) =>
  `<div>${typeof contenu === 'number' ? `<b>${contenu}</b>` : picto(contenu, { menu: 11, petit: 18, moyen: 20, grand: 24, maitre: 44 }[taille], '', taille === 'menu' ? 3 : TRAIT_DU_PICTO)}</div>`;
/** Le rond d'un geste à libellé, que le bouton du geste porte. */
const rondDuGeste = (dessin: DessinDIcone, taille: TailleDeRond, etat: EtatDuRond = {}) => `<div class="${habitDuRond(taille, etat)}">${coeurDuRond(dessin, taille)}</div>`;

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

/** L'outil : un rond et son libellé dessous ; `ouvert` : son écran est posé ; `taille` du rond, `grand` hors du jeu. */
export const outil = (dessin: DessinDIcone, libelle: string, attrs: string, { ouvert = false, ferme = false, taille = 'petit' as TailleDeRond } = {}): string =>
  `<button type="button" class="outil${ouvert ? ' ouvert' : ''}" ${attrs} aria-pressed="${ouvert}"${ferme ? ' disabled' : ''} data-primitive="outil">${rondDuGeste(dessin, taille, { ferme, arme: ouvert })}<span class="rubrique">${libelle}</span></button>`;

/** Fermer un panneau : le rond de laiton au pictogramme de fermeture (`interface/fermer`), `moyen` pour l'écran, `petit`
 *  dans un panneau ; la feuille le place. */
export const croix = (dessin: DessinDIcone, attrs: string, taille: 'petit' | 'moyen' = 'moyen'): string =>
  `<div class="croix" data-primitive="croix">${rond(dessin, 'Fermer', attrs, taille)}</div>`;

/** Les ronds du coin bas-droit de l'écran (le journal, et le système sous lui) ; `attrs`, ceux de leur pile. */
export const coins = (ronds: string, attrs = ''): string => `<div class="coins-de-l-ecran" ${attrs} data-primitive="coins">${ronds}</div>`;

/** L'action de coin, qui concerne tout l'écran : la pile de ses `plaques` (`plaque`), la principale au-dessus ; `attrs`,
 *  ceux de la pile. */
export const actionDeCoin = (plaques: string, attrs: string): string => `<div class="action-de-coin" ${attrs} data-primitive="actionDeCoin">${plaques}</div>`;

/** Quitter un lieu ou un écran : le grand rond du coin bas-gauche, son libellé au-dessus dit où l'on retourne. */
export const retour = (libelle: string, dessin: DessinDIcone, attrs: string): string =>
  `<button type="button" class="retour" ${attrs} data-primitive="retour">${rondDuGeste(dessin, 'grand')}<span class="rubrique ombre">${libelle}</span></button>`;

/** Ouvrir un écran posé sur celui-ci : le rond du bord droit, son libellé à sa gauche. */
export const ouvrir = (libelle: string, dessin: DessinDIcone, attrs: string): string =>
  `<button type="button" class="ouvrir" ${attrs} data-primitive="ouvrir"><span class="rubrique ombre">${libelle}</span>${rondDuGeste(dessin, 'moyen')}</button>`;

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

/** Une case d'objet : son pictogramme (`picto`), son compte, son nom dessous, son aperçu ; `attrs` en fait un bouton, `refus`
 *  le ferme et se dit au survol. Sans icône, la case est vide. */
export function caseObjet(o: { icone?: DessinDIcone; nom: string; apercu?: Apercu; compte?: number; attrs?: string; refus?: string | null; taille?: 'grande' | 'petite' }) {
  const vide = !o.icone;
  const corps = `${vide ? '' : picto(o.icone!, o.taille === 'grande' ? 30 : 22)}${o.compte && o.compte > 1 ? `<em class="chiffres">${o.compte}</em>` : ''}`;
  const porte = apercuDe(o.apercu);
  const boite = o.attrs
    ? `<button type="button" class="boite-objet" ${o.attrs}${porte}${o.refus ? ` disabled data-bulle="${esc(o.refus)}"` : ''}>${corps}</button>`
    : `<span class="boite-objet"${porte}>${corps}</span>`;
  return `<div class="case-objet ${o.taille ?? 'petite'}${vide ? ' vide' : ''}" data-primitive="caseObjet">${boite}<span class="nom-objet">${esc(o.nom)}</span></div>`;
}

/** Les onglets du kit sur le bord haut d'un cadre, chacun son id, son nom et son compte s'il en a un : l'actif est le
 *  ruban, les autres des plaques ; `place`, chacun dans sa place, nommée par son id ; `geste`, celui que leurs plaques
 *  jouent (`data-a`). */
export const onglets = (noms: [id: string, nom: string, compte?: number][], actif: string, { place, geste = 'onglet' }: { place?: Place; geste?: string } = {}) => `<div class="onglets" data-primitive="onglets">${noms.map(([id, nomme, compte]) => {
  const libelle = compte == null ? nomme : `${nomme} <em class="chiffres">${compte}</em>`;
  const onglet = id === actif ? ruban(libelle) : plaque(libelle, `data-a="${geste}" data-k="${id}"`, { taille: 'petite' });
  return place ? `<div class="place" ${place(id)}>${onglet}</div>` : onglet;
}).join('')}</div>`;

/** Une section d'un registre en signets : sa clé, son nom, son compte, et `marque` : une de ses règles est modifiée. */
export interface Signet { id: string; nom: string; compte?: number; marque?: boolean }
/** Les sections d'un registre en signets, la forme verticale des onglets au bord droit : l'ouverte est de laiton ;
 *  `attrs` les nomme à leur place. */
export const signets = (sections: Signet[], ouverte: string, { attrs = '' } = {}) =>
  `<div class="signets"${attrs ? ` ${attrs}` : ''} data-primitive="signets">${sections.map(({ id, nom, compte, marque = false }) => `<button type="button" class="signet${id === ouverte ? ` ouvert${nom.length > 12 ? ' serre' : ''}` : ''}" data-a="onglet" data-k="${id}" aria-pressed="${id === ouverte}"><span class="rubrique">${nom}</span>${marque ? '<i class="cire"></i>' : ''}${compte == null ? '' : `<em class="chiffres">${compte}</em>`}</button>`).join('')}</div>`;
