/** Les pièces de base de l'ancien kit d'écrans : cadre, ruban, plaque, médaillon, jauge, onglets, marques et titres. MyEdO/game#7875 */
import { cleDuFocus, retrouver } from '../kit/pose';
import { defile } from '../kit/pages';
import { releve } from '../kit/textes';
import { puce } from '../kit/listes';
import { type DessinDIcone, picto, type TailleDeRond, type EtatDuRond, habitDuRond, coeurDuRond, rond, type Apercu, apercuDe, esc } from '../kit/kit';

const FERRURES = '<i class="ferrure hg"></i><i class="ferrure hd"></i><i class="ferrure bg"></i><i class="ferrure bd"></i>';

type TailleDeSceau = 'menu' | 'petit' | 'moyen' | 'grand' | 'maitre';
/** Le sceau de cire : un pictogramme gravé (`picto`) ou un chiffre, nombre ou chiffres écrits (`05` d'un d100), rien pour
 *  une chaîne vide ; `etat` : réussite, réussite critique (cerclée d'or) ou empreinte vide ; `de` : le dé dont le chiffre
 *  est le jet, écrit dessous. */
export const sceau = (contenu: DessinDIcone | string | number, taille: TailleDeSceau = 'petit', { etat = '', de = '' }: { etat?: '' | 'reussite' | 'critique' | 'vide'; de?: string } = {}) =>
  `<div class="sceau ${taille}${etat === 'critique' ? ' reussite critique' : etat ? ` ${etat}` : ''}${de ? ' de' : ''}" data-primitive="sceau">${typeof contenu === 'object' ? picto(contenu, { menu: 12, petit: 15, moyen: 20, grand: 26, maitre: 32 }[taille], '', 1.9) : contenu === '' ? '' : `<b>${contenu}</b>`}${de ? `<i>${de}</i>` : ''}</div>`;

/** Le rond en marque : une image nommée `libelle` à l'habit du rond, qui ne se presse pas ; `arme` : son laiton vif. */
export const rondEnMarque = (dessin: DessinDIcone, libelle: string, taille: TailleDeRond, arme = false): string =>
  `<span class="${habitDuRond(taille, { arme })}" role="img" aria-label="${libelle}" data-primitive="rond">${coeurDuRond(dessin, taille)}</span>`;

/** Le ruban : le titre d'un cadre, ou l'onglet ouvert. */
export const ruban = (texte: string): string => `<div class="ruban gothique" data-primitive="ruban">${texte}</div>`;

/** Le cadre de chêne ferré du kit, son fond (`bois` sombre ou `parchemin`), sa tête (des onglets, des clous, posés sur le
 *  cadre) et son ruban de titre ; `attrs`, ceux de sa racine ; `ferre: false` : sans ses ferrures. */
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

/** Le rond d'un geste à libellé, que le bouton du geste porte. */
const rondDuGeste = (dessin: DessinDIcone, taille: TailleDeRond, etat: EtatDuRond = {}) => `<div class="${habitDuRond(taille, etat)}">${coeurDuRond(dessin, taille)}</div>`;

/** L'outil : un rond et son libellé dessous ; `ouvert` : son écran est posé ; `taille` du rond, `grand` hors du jeu. */
export const outil = (dessin: DessinDIcone, libelle: string, attrs: string, { ouvert = false, ferme = false, taille = 'petit' as TailleDeRond } = {}): string =>
  `<button type="button" class="outil${ouvert ? ' ouvert' : ''}" ${attrs} aria-pressed="${ouvert}"${ferme ? ' disabled' : ''} data-primitive="outil">${rondDuGeste(dessin, taille, { ferme, arme: ouvert })}<span class="rubrique">${libelle}</span></button>`;

/** Fermer un panneau : le rond de laiton au pictogramme de fermeture (`interface/fermer`), `moyen` pour l'écran, `petit`
 *  dans un panneau ; la feuille le place. */
export const croix = (dessin: DessinDIcone, attrs: string, taille: 'petit' | 'moyen' = 'moyen'): string =>
  `<div class="croix" data-primitive="croix">${rond(dessin, 'Fermer', attrs, taille)}</div>`;

/** L'action de coin, qui concerne tout l'écran : la pile de ses `plaques` (`plaque`), la principale au-dessus ; `attrs`,
 *  ceux de la pile. */
export const actionDeCoin = (plaques: string, attrs: string): string => `<div class="action-de-coin" ${attrs} data-primitive="actionDeCoin">${plaques}</div>`;

/** Quitter un lieu ou un écran : le grand rond du coin bas-gauche, son libellé au-dessus dit où l'on retourne. */
export const retour = (libelle: string, dessin: DessinDIcone, attrs: string): string =>
  `<button type="button" class="retour" ${attrs} data-primitive="retour">${rondDuGeste(dessin, 'grand')}<span class="rubrique ombre">${libelle}</span></button>`;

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

/** Le genre d'une chose de règle. */
export type GenreDeChose = 'talent' | 'competence' | 'trait' | 'sort' | 'objet' | 'etat' | 'sequelle' | 'mutation' | 'maladie' | 'caracteristique';

/** Les genres de ce qui frappe son porteur, à la cire. */
const A_LA_CIRE: ReadonlySet<GenreDeChose> = new Set(['etat', 'sequelle', 'mutation', 'maladie']);

/** La mention d'une chose de règle, citée dans une rangée ou sous une rubrique : son `nom` et son `rang` (un niveau, un
 *  nombre, une variation) à sa suite ; en pastille, une Caractéristique en rectangle (son abréviation), un État, une
 *  séquelle, une Mutation et une maladie à la cire ;
 *  `malus` : ce qui dessert (un Défaut, une variation négative), au sang ; `choisie` : son détail est montré, au laiton ;
 *  `refus` la ferme et se dit au survol ; `apercu` : son détail au survol ; `attrs`, ceux du geste qui l'ouvre. */
export interface Mention { genre: GenreDeChose; nom: string; rang?: string | number | null; malus?: boolean; choisie?: boolean; refus?: string | null; apercu?: Apercu; attrs?: string }

export const mention = ({ genre, nom, rang, malus = false, choisie = false, refus, apercu, attrs = '' }: Mention) =>
  `<span class="etiquette ${genre === 'caracteristique' ? 'rectangle' : 'pastille'} mention${choisie ? ' or choisie' : refus ? ' fer refusee' : A_LA_CIRE.has(genre) ? ' cire' : malus ? ' malus' : ''}" data-genre="${genre}"${refus ? ` data-bulle="${esc(refus)}"` : ''}${apercuDe(apercu)}${attrs ? ` ${attrs}` : ''} data-primitive="mention">${nom}${rang == null ? '' : `<em>${rang}</em>`}</span>`;

/** Le filet : `fondu` s'éteint vers les bords, `losange` au milieu, `or` sur un fond sombre. */
export const filet = ({ fondu = false, losange = false, or = false } = {}) =>
  `<div class="filet${fondu ? ' fondu' : ''}${or ? ' or' : ''}" data-primitive="filet">${losange ? puce() : ''}</div>`;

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

/** Un rang de pas : `pleins` sur `total` ; en losanges, `taille` moyen ou petit, `teinte` cire ; `forme` clous : des ronds
 *  d'or par groupes de cinq. */
export const rangDePas = ({ pleins, total, taille = 'moyen', teinte = '', forme = 'losanges' }: { pleins: number; total: number; taille?: 'moyen' | 'petit'; teinte?: '' | 'cire'; forme?: 'losanges' | 'clous' }) => {
  const n = Math.max(0, Math.min(total, pleins));
  return `<div class="pas ${forme === 'clous' ? 'clous' : `${taille}${teinte ? ` ${teinte}` : ''}`}" role="img" aria-label="${n} sur ${total}" data-primitive="rangDePas">${Array.from({ length: total }, (_, k) => `<i${k < n ? '' : ' class="vide"'}></i>`).join('')}</div>`;
};

/** Les clous de la tête d'un cadre (`cadre({ tete })`) : ceux d'un meuble aux bords et à ses quarts, ou d'un bandeau de
 *  `cases`, aux bords et entre deux cases. */
export const clouer = (cases = 0) => (cases ? [0, 1].map(() => [0.05, ...Array.from({ length: cases - 1 }, (_, k) => (k + 1) / cases), 0.945]) : [[0.0593, 0.2797, 0.7203, 0.9407], [0.0593, 0.2797, 0.5, 0.7203, 0.9407]])
  .map((rangee, k) => rangee.map((t) => `<i class="clou" data-primitive="clouer" style="left:${(100 * t).toFixed(2)}%;${k ? 'bottom' : 'top'}:3px"></i>`).join('')).join('');

/** Les attributs de la place d'une part, de son nom : l'hôte qui pose chaque part à son rect la nomme à sa table. */
export type Place = (nom: string) => string;

/** La place d'une part nommée par son seul nom. */
const placeNommee: Place = (nom) => `data-place="${nom}"`;

/** Les parts d'une colonne (`colonne`), en HTML. */
export interface PartsDeLaColonne { tete?: string; corps?: string; pied?: string; geste?: string; liste?: boolean }

/** La colonne d'un panneau : sa tête, son corps qui défile et prend la hauteur laissée (`liste` : une liste longue par
 *  nature), ce qui décide au pied du corps (`pied`) et son geste au pied ; `place` nomme la place de chaque part. */
export const colonne = ({ tete = '', corps = '', pied = '', geste = '', liste = false, place = placeNommee }: PartsDeLaColonne & { place?: Place }) =>
  `<div class="colonne-de-panneau" data-primitive="colonne">${Object.entries({ tete, corps: corps && defile(corps, { liste }), pied, geste }).filter(([, html]) => html).map(([nom, html]) => `<div class="place" ${place(nom)}>${html}</div>`).join('')}</div>`;

/** La bannière d'issue d'un combat (`texte`, que `cle` nomme au relevé), et sous elle ce que l'issue laisse (`suite`) et
 *  sa sortie (`geste`, une plaque d'appel) ; `attrs` la nomme à sa place. */
export const issue = (texte: string, { suite = '', geste = '', cle = '', attrs = '' } = {}) =>
  `<div class="issue-du-combat"${attrs ? ` ${attrs}` : ''} data-primitive="issue"><div class="banniere"><span class="gothique"${releve(cle)}>${texte}</span></div>${suite ? `<p class="ombre">${suite}</p>` : ''}${geste}</div>`;

/** Les pas d'une page à l'autre de ce qui se pagine (`data-pagine`), de part et d'autre de la page lue (`lue`, que
 *  `paginer` écrit pour un texte) ; `classe` les nomme à leur feuille, `dessins` leurs flèches. */
export const pasDePage = (dessins: { precedent: DessinDIcone; suivant: DessinDIcone }, { lue = '', classe = '' } = {}): string => {
  const pas = (sens: '-1' | '1', dessin: DessinDIcone, libelle: string) =>
    `<button type="button" class="pas" data-tourner="${sens}" aria-label="${libelle}">${picto(dessin, 13, 'var(--encre-2)', 2)}</button>`;
  return `<span class="pas-a-pas${classe ? ` ${classe}` : ''}" data-primitive="pasDePage">${pas('-1', dessins.precedent, 'Page précédente')}<b class="rubrique">${lue}</b>${pas('1', dessins.suivant, 'Page suivante')}</span>`;
};

/** Les cartes `cartes` (HTML) d'un choix, en liste ; au-delà de `parPage`, paginées à la page de la carte `choisie`. */
export const cartesPaginees = (cartes: readonly string[], choisie: number, parPage: number, dessins: Parameters<typeof pasDePage>[0]): string => {
  const debut = parPage * Math.floor(Math.max(0, choisie) / parPage), fin = Math.min(debut + parPage, cartes.length);
  return `<div class="cartes liste paginee" data-pagine="${parPage}" data-primitive="cartesPaginees">${cartes.map((c, k) => (k >= debut && k < fin ? c : c.replace('<button ', '<button hidden ')))
    .join('')}${pasDePage(dessins, { lue: `${debut + 1}-${fin} sur ${cartes.length}`, classe: 'page-de-liste' })}</div>`;
};

/** Joue `refaire`, qui redessine `el` hors de `poserLEcran`, et rend le focus au geste ou au champ qui le tenait. #7810 */
export function garderLeFocus(el: HTMLElement, refaire: () => void): void {
  const actif = el.contains(document.activeElement) ? document.activeElement : null;
  const cle = actif ? cleDuFocus(actif) : undefined;
  refaire();
  if (cle !== undefined) retrouver(el, cle)?.focus({ preventScroll: true });
}

/** « de » devant un nom, élidé devant une voyelle (« Bourse d’Ilyanwe », « Test d’Intuition »). */
export const de = (n: string) => (/^[aeiouàâäéèêëîïôöùûüœæ]/i.test(n) ? `d’${n}` : `de ${n}`);

/** Le titre d'un panneau, ou d'un écran hors cartouche (`ecran`, la forme du cartouche de titre) ; `cle` : son rôle au
 *  relevé. */
export const titre = ({ texte, cle = '', ecran = false }: { texte: string; cle?: string; ecran?: boolean }) =>
  `<div class="titre${ecran ? ' ecran' : ''} gothique" data-primitive="titre"${releve(cle)}>${texte}</div>`;

/** Les lettres du plus long mot de `texte`, un nom composé comptant entier, ou par ses parts là où le nom a toute sa hauteur
 *  (`parParts`) : une feuille y mesure le corps qui le tient (`--lettres`). */
export const plusLongMot = (texte: string, { parParts = false }: { parParts?: boolean } = {}): number =>
  Math.max(...texte.split(parParts ? /\s+|(?<=-)/ : /\s+/).map((mot) => mot.length));

/** Ce qu'une feuille lit du nom `texte` pour le tenir entier : sur une ligne (`--signes`), ou replié (`--lettres`). */
export const mesureDuNom = (texte: string): string => `--lettres:${plusLongMot(texte, { parParts: true })};--signes:${texte.length}`;

/** L'étiquette : `rectangle`, `pastille` ou `compte` (en chiffres) ; `teinte` or, cire ou fer, sinon au repos ; `valeur` :
 *  le nombre qui suit le texte ; `attrs` : ceux du geste qu'elle joue. */
export const etiquette = ({ texte, variante = 'rectangle', teinte = '', valeur, attrs = '' }: { texte: string; variante?: 'rectangle' | 'pastille' | 'compte'; teinte?: '' | 'or' | 'cire' | 'fer'; valeur?: number | string; attrs?: string }) =>
  `<span class="etiquette ${variante}${teinte ? ` ${teinte}` : ''}"${attrs ? ` ${attrs}` : ''} data-primitive="etiquette">${texte}${valeur == null ? '' : `<em>${valeur}</em>`}</span>`;

/** Joue `faire` au premier appel, puis plus rien ; un échec laisse l'appel suivant le rejouer. La partie neuve s'ouvre
 *  ainsi derrière l'écran titre une fois peint (`apresLaPeinture`), ou au premier geste s'il le devance. #7810 */
export function uneFois(faire: () => void): () => void {
  let fait = false;
  return () => {
    if (fait) return;
    faire();
    fait = true;
  };
}
