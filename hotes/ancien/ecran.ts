/** La scène en panneaux de l'ancien kit : ses cadres à leur rôle (`cadreA`), les places de leur intérieur (`PLACES`), la fenêtre
 *  du bas, l'issue, le carton et la croix. MyEdO/game#5805, #7875 */
import { type Rect, type Etirement, CADRES } from '../kit/ecran';
import { cadre, type PartsDeLaColonne, colonne, clouer, issue, croix } from './primitives';
import { calque } from '../kit/paysage';
import { cartouche } from './figures';
import { defile } from '../kit/pages';
import { releve, glose } from '../kit/textes';
import { type DessinDIcone, bulle, rond, esc } from '../kit/kit';

/** Les places d'un écran à surface (`.ecran-a-surface`), où une carte prend tout l'écran sous ses pièces : à côté du
 *  cartouche et du socle de `CADRES`, les ronds qui ouvrent, le panneau à droite, l'appel au-dessus du coin du socle, la
 *  mini-carte, son zoom, et la colonne de gauche ; `titre` et `appelLong`, le cartouche et l'appel au texte long ;
 *  `preparatifs`, le départ que le groupe prépare. */
export const PLACES_SUR_LA_SURFACE = {
  ronds: [980, 18, 276, 56], panneau: [896, 98, 360, 380], appel: [1040, 492, 216, 56], miniCarte: [24, 396, 250, 154],
  zoom: [282, 442, 48, 108], vues: [338, 442, 48, 108], gauche: [24, 124, 306, 262],
  titre: [24, 20, 640, 96], appelLong: [980, 492, 276, 56], preparatifs: [150, 92, 980, 450],
} satisfies Record<string, Rect>;

/** Les places du camp d'un testeur dans la place `gauche` de la fenêtre, en miroir dans `droite` : le portrait,
 *  l'identité, la rangée des dés à un y fixe, l'issue (le verdict et le DR, une ligne) du pied du portrait sur la largeur
 *  du camp, à 10 px au-dessus de la rangée des gestes (`camp`, `jet.ts`). */
const PLACES_DU_CAMP = { portrait: [0, 0, 74, 92], identite: [86, 0, 186, 50], des: [86, 54, 186, 50], issue: [0, 98, 272, 18] };

/** Un jet avant le dé au centre de la fenêtre, quelle que soit sa situation (`reglage`, `jet.ts`) ;
 *  une nature absente laisse sa place vide : ce sur quoi il porte, au rect de la même ligne du jet tombé ; la sorte du Test et sa difficulté ; la
 *  figure (la silhouette des localisations) et, à côté d'elle, trois lignes de réglage de 280 ; sans figure, trois lignes
 *  pleines qui prennent aussi sa colonne, la première sur deux bandes, son libellé au-dessus de ses options ; quatre
 *  cartes de choix ou d'enjeu, deux par bande, sur la largeur du centre ; le cumul d'un Test étendu et la phrase, aux
 *  rects du DR et de la phrase du jet tombé. Deux places partagent une bande quand aucun état ne les porte ensemble : les
 *  cartes 1-2 et la ligne 1, les cartes 3-4 et la ligne 2, le cumul et la ligne 2, la phrase et les lignes 2-3. */
const PLACES_DU_REGLAGE = {
  sous: [308, 14, 326, 14], mot: [308, 28, 326, 22], figure: [300, 51, 54, 90],
  'ligne-1': [362, 51, 280, 30], 'ligne-2': [362, 81, 280, 30], 'ligne-3': [362, 111, 280, 30],
  'pleine-1': [300, 51, 342, 52], 'pleine-2': [300, 81, 342, 30], 'pleine-3': [300, 111, 342, 30],
  'carte-1': [308, 53, 161, 26], 'carte-2': [473, 53, 161, 26], 'carte-3': [308, 83, 161, 26], 'carte-4': [473, 83, 161, 26],
  cumul: [308, 88, 326, 14], phrase: [308, 104, 326, 34],
};

/** Un jet tombé au centre de la fenêtre, quelle que soit sa situation (`verdict`, `jet.ts`) : ce
 *  sur quoi il porte, la grande ligne de l'issue, la ligne des conséquences, le DR (net, ou le cumul d'un Test étendu
 *  sur le DR visé), la phrase d'issue ; une conséquence absente laisse sa ligne vide. */
const PLACES_DE_L_ISSUE = { sous: [308, 14, 326, 14], mot: [308, 28, 326, 38], consequences: [308, 66, 326, 22], dr: [308, 88, 326, 14], phrase: [308, 104, 326, 34] };

/** Les rects `table`, chacun à son nom préfixé de `prefixe`. */
const prefixees = (prefixe: string, table: Record<string, number[]>): Record<string, Rect> =>
  Object.fromEntries(Object.entries(table).map(([nom, rect]) => [`${prefixe}${nom}`, rect as Rect]));

/** Le nombre de plaques que tient un rang des gestes de la fenêtre. */
const PLAQUES_PAR_RANG = 6;

/** La table place → rect (x, y, largeur, hauteur) dans le fond de son cadre (`<cadre>/<place>`), la même dans tous les
 *  états et sur tous les écrans : ce qui manque à un état laisse sa place vide, rien ne glisse (fiche
 *  `user-doctrine-boites-fixes-d-un-ecran-a-l-autre`).
 *  La fenêtre (`fenetreDuBas`) : le héros ou le titre à gauche, le centre, l'autre camp ou ce que le centre décide à
 *  droite ; trois emplacements de carte de même largeur, chacun sous sa ligne de rubrique, que la liste paginée, la
 *  table tirée ou la table de Tests remplacent par la place large (`toute`, sans rien à gauche), et dont le troisième cède sa colonne à ce que le choix
 *  vise ; les trois colonnes sur toute la hauteur (`pleine-*`) ; la réserve et six places de plaque dans la rangée des
 *  gestes, la principale dans la première, les suivantes au rang d'après, que la rangée fait défiler ; les testeurs à désigner au bout de la rangée, à la place des deux dernières
 *  plaques ; le camp d'un testeur dans la place `gauche` ou `droite` (`PLACES_DU_CAMP`).
 *  L'identité d'un héros (`ficheDuHeros`, `fiche.ts`) : son portrait, ses réserves à côté de lui, son nom et ce qu'il
 *  est, ses mesures, sa bourse et ses États, son profil ; les cinq onglets de ses sections, une section absente laissant
 *  le sien vide.
 *  Le choix d'un parcours par étapes (`parcoursParEtapes`, `parcours.ts`) : quatre rangées, les deux dernières sous un filet, les
 *  bascules au pied de la troisième, la rangée haute des deuxième et troisième, ou ses deux colonnes ; le corps, la liste et son pied ; une place en couvre
 *  d'autres seulement quand aucune page ne les porte ensemble.
 *  L'issue (`issueAuxPlaces`) : sous la bannière, ce que l'issue laisse, sur sa largeur ; la sortie.
 *  Le carton d'un arrêt : la vignette, le titre, le texte jusqu'au geste (de toute la largeur du titre sans sceau à
 *  droite : `texte-plein`), les cartes du choix (ou les paies et les parts qui les règlent) sous le texte
 *  (`texte-du-choix`) quand l'arrêt en ouvre un, le geste qui commet, ou les gestes centrés sur toute la largeur du carton (`fondDeCarton`). */
export const PLACES: Readonly<Record<string, Rect>> = {
  ...prefixees('fenetre/reglage-', PLACES_DU_REGLAGE),
  ...prefixees('fenetre/issue-', PLACES_DE_L_ISSUE),
  'fenetre/gauche': [16, 14, 272, 124], 'fenetre/centre': [300, 14, 342, 112], 'fenetre/droite': [654, 14, 272, 124],
  ...Object.fromEntries(Object.entries(PLACES_DU_CAMP).flatMap(([nom, [x, y, l, h]]) => [[`fenetre/gauche-${nom}`, [16 + x, 14 + y, l, h] as Rect], [`fenetre/droite-${nom}`, [654 + 272 - x - l, 14 + y, l, h] as Rect]])),
  'fenetre/large': [300, 14, 626, 124], 'fenetre/toute': [16, 14, 910, 124],
  'fenetre/pleine-gauche': [16, 14, 272, 172], 'fenetre/pleine-centre': [300, 14, 342, 172], 'fenetre/pleine-droite': [654, 14, 272, 172], 'fenetre/pleine-large': [300, 14, 626, 172],
  'fenetre/rubrique-1': [300, 14, 200, 16], 'fenetre/rubrique-2': [513, 14, 200, 16], 'fenetre/rubrique-3': [726, 14, 200, 16],
  'fenetre/carte-1': [300, 32, 200, 92], 'fenetre/carte-2': [513, 32, 200, 92], 'fenetre/carte-3': [726, 32, 200, 92],
  'fenetre/cible': [726, 14, 200, 112],
  /* ce que le choix vise, à la place du troisième emplacement : le portrait au rect de celui du camp de droite,
     l'identité et sa rangée à sa gauche */
  'fenetre/cible-portrait': [852, 14, 74, 92], 'fenetre/cible-identite': [726, 14, 116, 64], 'fenetre/cible-des': [726, 78, 116, 50], 'fenetre/cible-issue': [726, 112, 200, 14],
  'fenetre/gestes': [20, 141, 902, 40], 'fenetre/reserve': [20, 140, 214, 42], 'fenetre/testeurs': [702, 141, 219, 40], 'fenetre/saisie': [702, 141, 219, 40],
  ...Object.fromEntries(Array.from({ length: 12 }, (_, k) => [`fenetre/plaque-${k + 1}`, [246 + 114 * (k % PLAQUES_PAR_RANG), 141 + 46 * Math.floor(k / PLAQUES_PAR_RANG), 105, 40] as Rect])),
  'issue/suite': [0, 168, 560, 26], 'issue/geste': [153, 214, 254, 52],
  'carton/vignette': [20, 24, 140, 140], 'carton/tete': [184, 22, 734, 34], 'carton/texte': [184, 60, 654, 154], 'carton/texte-plein': [184, 60, 734, 154], 'carton/texte-du-choix': [184, 60, 654, 70],
  'identite-du-heros/portrait': [19, 15, 136, 168], 'identite-du-heros/reserves': [165, 15, 98, 168], 'identite-du-heros/nom': [19, 189, 244, 76],
  'identite-du-heros/mesures': [19, 269, 244, 44], 'identite-du-heros/etats': [19, 321, 244, 58], 'identite-du-heros/profil': [19, 385, 244, 119],
  ...Object.fromEntries(Array.from({ length: 5 }, (_, k) => [`sections-du-heros/onglet-${k + 1}`, [8 + 164 * k, -18, 160, 32] as Rect])),
  'choix/rangee-1': [19, 15, 428, 104], 'choix/rangee-2': [19, 119, 428, 56], 'choix/rangee-3': [19, 175, 428, 201], 'choix/rangee-4': [19, 376, 428, 124],
  'choix/rangees-2-3': [19, 119, 428, 257], 'choix/colonne-1': [19, 119, 170, 257], 'choix/colonne-2': [201, 119, 246, 257],
  'choix/bascules': [19, 344, 428, 32], 'choix/corps': [19, 15, 428, 424], 'choix/pied': [19, 447, 428, 53],
  'carton/choix': [184, 130, 734, 84], 'carton/paies': [184, 130, 354, 84], 'carton/parts': [552, 130, 366, 128], 'carton/geste': [211, 218, 300, 40], 'carton/geste-centre': [321, 218, 300, 40],
  'carton/gestes': [20, 218, 902, 40],
  /* la grille des colonnes d'un lieu ou d'une route, et de la page d'un service (`colonneAuxPlaces`) : la tête, le corps,
     ou le corps sur la bande de la tête quand le panneau n'en a pas (`plein`), sur celle du geste quand rien ne s'y décide
     (`corps-sans-geste`, `plein-sans-geste`), ce qui décide au pied du corps (`pied`, que le corps laisse dans tous les états, sauf où rien
     n'y viendra : `corps-sans-pied`), le geste au pied, la note sous lui ; à gauche, le corps prend la hauteur que la note laisse au plein */
  'colonne-droite/tete': [14, 20, 314, 48], 'colonne-droite/corps': [14, 74, 314, 262], 'colonne-droite/corps-sans-geste': [14, 74, 314, 312], 'colonne-droite/plein': [14, 20, 314, 316], 'colonne-droite/geste': [14, 346, 314, 40],
  'colonne-droite/onglet-1': [8, -18, 160, 32], 'colonne-droite/onglet-2': [174, -18, 160, 32],
  'colonne-droite-basse/plein': [14, 16, 314, 120], 'colonne-droite-basse/plein-sans-geste': [14, 16, 314, 180], 'colonne-droite-basse/geste': [14, 140, 314, 56],
  'colonne-gauche/tete': [15, 20, 324, 50], 'colonne-gauche/corps': [15, 76, 324, 204], 'colonne-gauche/plein': [15, 20, 324, 232], 'colonne-gauche/note': [15, 258, 324, 17],
  'page/tete': [20, 16, 422, 44], 'page/corps': [20, 66, 422, 256], 'page/corps-sans-pied': [20, 66, 422, 306], 'page/pied': [20, 328, 422, 50], 'page/geste': [20, 382, 422, 44], 'page/note': [20, 432, 422, 22],
  /* le geste qui commet un feuillet de la gestion, au pied fixe de son cadre */
  'colonne-gestion/geste': [12, 490, 330, 40],
  /* la barre de l'actif (`tourDeCombat`) : ses onglets, une place par onglet, la rangée de l'onglet ouvert, ses plaques, trois
     par rang, ou ses gestes, cinq par rang, l'un sous l'autre, ce qu'elle ne tient pas défilant (`tourDeCombat`) ; autant de places que la plus grande
     surface d'`actions.json` en offre (`situation`, 27 ; `gestes`, 12) */
  ...Object.fromEntries(Array.from({ length: 3 }, (_, k) => [`socle/onglet-${k + 1}`, [470 + 114 * k, -18, 108, 32] as Rect])),
  'socle/gestes': [470, 24, 450, 104],
  ...Object.fromEntries(Array.from({ length: 27 }, (_, k) => [`socle/plaque-${k + 1}`, [470 + 153 * (k % 3), 24 + 46 * Math.floor(k / 3), 144, 40] as Rect])),
  ...Object.fromEntries(Array.from({ length: 15 }, (_, k) => [`socle/geste-${k + 1}`, [470 + 90 * (k % 5), 24 + 76 * Math.floor(k / 5), 90, 72] as Rect])),
  /* l'actif au pied de l'ordre du tour, haut d'une ligne d'état qu'il porte ou non */
  'ordre/actif': [0, 458, 134, 158],
  /* le bandeau du groupe (`bandeauDuGroupe`, `bandeau.ts`) : quatre cases égales */
  ...Object.fromEntries(Array.from({ length: 4 }, (_, k) => [`socle/case-${k + 1}`, [235.5 * k, 0, 235.5, 134] as Rect])),
  /* l'identité d'une possession (`dossier`, `dossier.ts`) : sa tête, ses mesures, ses compteurs ; les cinq onglets de
     ses sections, une section absente laissant le sien vide */
  'identite/tete': [19, 15, 284, 168], 'identite/mesures': [19, 183, 284, 100], 'identite/reserves': [19, 283, 284, 221],
  ...Object.fromEntries(Array.from({ length: 5 }, (_, k) => [`sections/onglet-${k + 1}`, [8 + 128 * k, -18, 124, 32] as Rect])),
  /* le grand titre libre du chapitre (`titreLibre`, `chapitre.ts`) : le sur-titre, le nom, le filet, ce qui le suit ;
     sous le cadre, le chapitre sur sa toile et le corps */
  'titre-libre/sur': [4, 0, 976, 20], 'titre-libre/nom': [0, 20, 980, 92], 'titre-libre/filet': [4, 118, 560, 7], 'titre-libre/suite': [4, 130, 760, 42],
  'titre-libre/toile': [-6, 176, 612, 58], 'titre-libre/corps': [4, 242, 976, 240],
};

/** Ce que les places d'un cadre étiré prennent de sa hauteur gagnée (`--gain-de-hauteur`) : la part dont leur haut descend, la
 *  part dont elles grandissent ; une place sans ligne garde son rectangle. */
const PARTS_DU_GAIN: Readonly<Record<string, readonly [descend: number, grandit: number]>> = {
  'choix/rangee-3': [0, 0.65], 'choix/rangees-2-3': [0, 0.65], 'choix/colonne-1': [0, 0.65], 'choix/colonne-2': [0, 0.65],
  'choix/bascules': [0.65, 0], 'choix/rangee-4': [0.65, 0.35], 'choix/corps': [0, 1], 'choix/pied': [1, 0],
};

/** La mesure `px` d'une place, et sa `part` de la hauteur gagnée. */
const avecSaPart = (px: number, part: number): string => (part ? `calc(${px}px + ${part}*var(--gain-de-hauteur,0px))` : `${px}px`);

/** Ce qui se pose à un rectangle de la scène fixe : `data-rect`, que `ajusterLaScene` ancre au bord le plus proche. */
export const place = (rect: readonly number[]) => `data-rect="${rect.join(' ')}" style="left:${rect[0]}px;top:${rect[1]}px${rect[2] ? `;width:${rect[2]}px;height:${rect[3]}px` : ''}"`;

/** Un cadre du kit posé à son rectangle de la scène fixe ; `etire` : il prend la place que l'écran laisse au-delà de la
 *  vue de référence (`Etirement`) ; `attrs` : ceux du cadre, qui le nomment. */
export const cadreA = (rect: Rect, contenu: string, o: { ruban?: string; fond?: string; classe?: string; tete?: string; etire?: Etirement; attrs?: string } = {}) =>
  `<div class="place-cadre" ${place(rect)}${o.etire ? ` data-etire${o.etire === true ? '' : `="${o.etire}"`}` : ''} data-primitive="cadreA">${cadre(contenu, { fond: o.fond ?? 'parchemin', ruban: o.ruban ?? '', classe: `pan ${o.classe ?? ''}`, tete: o.tete ?? '', attrs: o.attrs ?? '' })}</div>`;

/** Le cartouche de titre de l'écran (`cartouche` du kit, `taille` `titre`), posé au rôle `cartouche` de la scène fixe ;
 *  `attrs`, ceux du cadre, qui le nomment. */
export const cartoucheAuTitre = (o: { icone: DessinDIcone; nom: string; sous: string | string[]; cle?: string; attrs?: string; fin?: string }) =>
  `<div class="place-cadre" ${place(CADRES.cartouche)}>${cartouche({ ...o, taille: 'titre' })}</div>`;

/** Ce qu'un cadre porte à ses places, par nom de place ; une place sans contenu n'est pas posée. */
export type AuxPlaces = Readonly<Record<string, string | false | null | undefined>>;

/** Le rect de la place `nom` (`PLACES`). */
function rectDeLaPlace(nom: string): Rect {
  const rect = PLACES[nom];
  if (!rect) throw new Error(`place ${nom} : hors de la table des places`);
  return rect;
}

/** Les attributs de la place `nom` du cadre `cadre` (`<cadre>/<nom>`, `PLACES`), posée en style relatif à son porteur,
 *  dont `origine` est le coin dans le fond du cadre ; `primitive` : celle qui pose. */
export const aLaPlace = (cadre: string, nom: string, primitive: string, [ox, oy]: readonly number[] = [0, 0]): string => {
  const [x, y, l, h] = rectDeLaPlace(`${cadre}/${nom}`);
  const [descend, grandit] = PARTS_DU_GAIN[`${cadre}/${nom}`] ?? [0, 0];
  return `data-primitive="${primitive}" data-emplacement="place" data-place="${cadre}/${nom}" style="position:absolute;left:${x - ox}px;top:${avecSaPart(y - oy, descend)};width:${l}px;height:${avecSaPart(h, grandit)}"`;
};

/** Le refus d'un geste sur la scène, ou ce qu'elle attend du joueur (`consigne`), dit en bulle au-dessus de la fenêtre et du
 *  socle, au milieu ; `texte` : HTML déjà rendu. */
export const avisDeLaScene = (texte: string, { consigne = false }: { consigne?: boolean } = {}): string => {
  const [x, y, l] = CADRES.fenetre;
  return `<div class="avis-de-la-scene${consigne ? ' consigne' : ''}" role="${consigne ? 'status' : 'alert'}" ${place([x, y, l, 0])} data-primitive="avisDeLaScene">${bulle(texte)}</div>`;
};

/** Chaque contenu `contenus` du cadre `cadre` à sa place (`aLaPlace`), inerte à celles de `inertes`. */
export const auxPlaces = (cadre: string, contenus: AuxPlaces, primitive: string, origine: readonly number[] = [0, 0], inertes: readonly string[] = []): string =>
  Object.entries(contenus).flatMap(([nom, html]) => (html ? [`<div class="place" ${aLaPlace(cadre, nom, primitive, origine)}${inertes.includes(nom) ? ' inert' : ''}>${html}</div>`] : [])).join('');

/** La colonne `parts` (`colonne`) d'un panneau au rôle `cadre` : chaque part à sa place (`<cadre>/tete`, `corps`, `pied`,
 *  `geste`, `note`) ; sans tête, le corps prend aussi sa bande (`<cadre>/plein`), et sans geste, la sienne là où le cadre
 *  la prévoit (`<cadre>/corps-sans-geste`, `plein-sans-geste`) ; un `pied` absent, et non vide, lui laisse aussi la sienne
 *  (`<cadre>/corps-sans-pied`). */
export function colonneAuxPlaces(cadre: string, parts: PartsDeLaColonne): string {
  const seul = (corps: string): string =>
    [...(parts.geste ? [] : ['geste']), ...(parts.pied === undefined ? ['pied'] : [])].map((part) => `${corps}-sans-${part}`).find((nom) => PLACES[`${cadre}/${nom}`]) ?? corps;
  return colonne({ ...parts, place: (nom) => aLaPlace(cadre, nom !== 'corps' ? nom : seul(parts.tete ? 'corps' : 'plein'), 'colonneAuxPlaces') });
}

/** La fenêtre du bas, posée au rôle `fenetre` à la place du socle : son `ruban`, ses `places` (`fenetre/<nom>`), puis la
 *  rangée des gestes de la fenêtre (`fenetre.gestes`), une place par plaque (`plaques`, la principale en premier) et la
 *  `reserve` qu'elles dépensent, posée seulement quand elle porte quelque chose, pour ne pas couvrir le bas des places ;
 *  `saisie`, le formulaire d'un geste au bout de la rangée ; `classe` : la variante de son fond. */
export const fenetreDuBas = (ruban: string, places: AuxPlaces, plaques: readonly string[], { classe = '', reserve = '', saisie = '' } = {}): string => {
  const gestes = rectDeLaPlace('fenetre/gestes');
  const { testeurs = '', ...reste } = places;
  // Les testeurs, au bout de la rangée, y prennent la place des deux dernières plaques.
  const parRang = PLAQUES_PAR_RANG - (testeurs ? 2 : 0);
  const rangDe = (k: number) => k % parRang + PLAQUES_PAR_RANG * Math.floor(k / parRang) + 1;
  const rangee = auxPlaces('fenetre', { reserve, saisie, ...Object.fromEntries(plaques.map((p, k) => [`plaque-${rangDe(k)}`, p])) }, 'fenetreDuBas', gestes);
  return cadre(`
  ${auxPlaces('fenetre', reste, 'fenetreDuBas')}
  ${rangee && `<div id="suites" data-primitive="fenetreDuBas" data-place="fenetre/gestes" data-zone="fenetre.gestes" style="position:absolute;left:${gestes[0]}px;top:${gestes[1]}px;width:${gestes[2]}px;height:${gestes[3]}px">${plaques.length > parRang ? defile(rangee) : rangee}</div>`}
  ${auxPlaces('fenetre', { testeurs }, 'fenetreDuBas')}
`, { fond: `parchemin ${classe}`, ruban, tete: clouer(), attrs: `id="jet" data-piece="fenetre" ${place(CADRES.fenetre)}` });
};

/** Chaque contenu `contenus` du cadre `cadre` à sa place (`<cadre>/<nom>`, `PLACES`), l'une sous l'autre dans leur
 *  ordre, en colonne posée au haut de la première, chacune dans son écart à la précédente : chacune au moins de sa
 *  hauteur, celle que son contenu allonge pousse les suivantes d'autant ; `primitive` : celle qui pose. */
function placesEmpilees(cadre: string, contenus: AuxPlaces, primitive: string): string {
  const poses = Object.entries(contenus).flatMap(([nom, html]) => (html ? [{ nom, html, rect: rectDeLaPlace(`${cadre}/${nom}`) }] : []));
  if (!poses.length) return '';
  let bas = poses[0].rect[1];
  const colonne = poses.map(({ nom, html, rect: [x, y, l, h] }) => {
    const ecart = y - bas;
    bas = y + h;
    return `<div style="padding:${ecart}px 0 0 ${x}px"><div class="place" data-primitive="${primitive}" data-emplacement="place" data-place="${cadre}/${nom}" style="width:${l}px;min-height:${h}px">${html}</div></div>`;
  }).join('');
  return `<div class="places-empilees" style="position:absolute;left:0;top:${poses[0].rect[1]}px">${colonne}</div>`;
}

/** La bannière d'issue d'un combat (`issue`), posée au rôle `issue`, et sous elle, l'une sous l'autre à leur place
 *  (`issue/suite`, `issue/geste`, `placesEmpilees`), ce que l'issue laisse (`suite`) et sa sortie (`geste`, une plaque
 *  d'appel) : une suite sur deux lignes descend la sortie d'autant. */
export const issueAuxPlaces = (texte: string, { suite = '', geste = '' } = {}): string =>
  issue(texte, { cle: 'issue', attrs: `data-piece="issue" ${place(CADRES.issue)}`, geste: placesEmpilees('issue', { suite: suite && `<p class="ombre"${releve("suite de l'issue")}>${suite}</p>`, geste }, 'issueAuxPlaces') });

/** Le geste qui fait avancer le combat ou le clôt : le rond maître de son dessin `trace` sous son libellé `texte`, posé
 *  au rôle `fin-du-tour` ; `ferme` : éteint, il ne se presse pas ; `attrs`, ceux du rond ;
 *  `bulle`, son aide au survol ; `avis`, la bulle que son geste armé pose. */
export const rondDeFin = (trace: DessinDIcone, texte: string, { ferme = false, attrs = '', bulle = '', avis = '' } = {}): string =>
  `<div id="fin" class="${ferme ? 'ferme' : ''}" data-piece="fin-du-tour" ${place(CADRES['fin-du-tour'])} data-primitive="rondDeFin">${rond(trace, texte, attrs, 'maitre', { ferme, bulle })}<span class="rubrique ombre">${texte}</span>${avis}</div>`;

/** Le fond d'un carton (récit, confirmation) : sa `vignette` (HTML déjà rendu), son titre et son sur-titre ; `texte`
 *  défile entre le titre et les gestes, qui restent au pied. Sans sceau à droite, le texte prend la largeur du titre
 *  (`carton/texte-plein`) ; les gestes se centrent sur toute la largeur du carton (`carton/gestes`). Le cadre qui le
 *  porte a la classe `carton`. */
export interface FondDeCarton { vignette: string; titre: string; surTitre: string; texte: string; gestes: string }

export function fondDeCarton(o: FondDeCarton): string {
  const ici = (nom: 'vignette' | 'tete' | 'texte' | 'gestes', contenu: string) => {
    const [x, y, l, h] = rectDeLaPlace(`carton/${nom === 'texte' ? 'texte-plein' : nom}`);
    return `<div class="place-carton" data-place="${nom}" data-primitive="fondDeCarton" style="left:${x}px;top:${y}px;width:${l}px;height:${h}px">${contenu}</div>`;
  };
  return ici('vignette', o.vignette)
    + ici('tete', `<span class="nom-propre grand gothique">${esc(o.titre)}</span><span class="sous-titre">${esc(o.surTitre)}</span>`)
    + ici('texte', o.texte) + ici('gestes', `<div class="gestes">${o.gestes}</div>`);
}

/** Le menu ⋮ : les gestes secondaires `gestes` (des plaques) sous un bouton que `nom` nomme, ouverts au clic et au clavier ;
 *  `installerLesMenus` les ferme. */
export const menuDeGestes = (nom: string, gestes: string): string =>
  `<details class="menu-de-gestes" data-primitive="menuDeGestes"><summary class="bouton-rond laiton moyen" aria-label="${nom}" data-bulle="${nom}"><div><b>⋮</b></div></summary>${cadre(gestes, { fond: 'parchemin', ferre: false })}</details>`;

/** Ferme chaque menu ⋮ (`menuDeGestes`) que `cible` quitte ou dont elle joue un geste ; son bouton reprend le focus qu'il tenait. */
function fermerLesMenus(cible?: Element): void {
  for (const menu of document.querySelectorAll<HTMLElement>('.menu-de-gestes[open]')) {
    if (cible && menu.contains(cible) && !cible.closest('button:not(.pas)')) continue;
    if (menu.contains(document.activeElement)) menu.querySelector('summary')!.focus({ preventScroll: true });
    menu.removeAttribute('open');
  }
}

/** Fait vivre les menus ⋮ de la page : le clic dehors, un geste joué et Échap les ferment. Une fois par document. */
export function installerLesMenus(): void {
  if (document.documentElement.hasAttribute('data-menus-de-gestes')) return;
  document.documentElement.setAttribute('data-menus-de-gestes', '');
  document.addEventListener('click', (ev) => fermerLesMenus(ev.target as Element), true);
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || !document.querySelector('.menu-de-gestes[open]')) return;
    ev.stopPropagation();
    fermerLesMenus();
  }, true);
}

/** Le socle au pied de l'écran : ses `cartes`, déjà rendues (`carte`), en rangée ; `consigne` : l'écran attend qu'on y
 *  choisisse, et le dit sur son ruban ; `vide` : ce qu'il dit sans carte. */
interface Socle { cartes: string[]; consigne?: string; vide?: string }

/** Le socle au pied de l'écran, à son rôle. */
function socleAuPied({ cartes, consigne, vide }: Socle): string {
  const rangee = cartes.length
    ? `<div class="rang-heros${cartes.length > 4 ? ' serre' : ''}" style="--n:${Math.min(6, Math.max(4, cartes.length))}">${cartes.join('')}</div>`
    : glose({ texte: esc(vide ?? ''), variante: 'vide' });
  return cadreA(CADRES.socle, rangee, { fond: '', classe: `socle-compagnie${consigne ? ' a-choisir' : ''}`, ruban: consigne ? esc(consigne) : '' });
}

/** L'écran de gestion : son `nom` (celui du dialogue), ses `cadres` posés (`cadreA`), son socle s'il en a un et, si
 *  l'écran se ferme, la croix, dont `fermer` est le dessin (`interface/fermer`). `classe` : `lieu` est la scène même
 *  d'un lieu ou d'une surface vivante (`.ecran-a-surface`), posée sur ce qu'elle couvre, sans dialogue ; `sur-le-jeu` :
 *  le dialogue voile le jeu qu'il laisse voir sous lui. `decor` : le dessin d'un paysage, sur toute la vue derrière les
 *  cadres. */
export function ecran(o: { nom: string; classe?: 'lieu' | 'sur-le-jeu'; decor?: string; cadres: string; socle?: Socle; fermer?: DessinDIcone }): string {
  const lieu = o.classe === 'lieu';
  return `<div class="ecran-plein ${o.classe ?? ''}"${lieu ? '' : ` role="dialog" aria-label="${esc(o.nom)}"`} data-primitive="ecran">${o.decor ? `<div class="decor-d-ecran">${calque(o.decor)}</div>` : ''}<div class="scene-fixe">
    ${o.cadres}
    ${o.socle ? socleAuPied(o.socle) : ''}
    ${o.fermer === undefined ? '' : croix(o.fermer, 'data-a="fermer-panneau"')}
  </div></div>`;
}
