/**
 * Le gabarit d'écran de gestion du kit (MyEdO/game#5805) : la scène fixe des maquettes (1280 × 720, `CADRES`), ses
 * cadres posés à leur rôle (`cadreA`), le socle des cartes au pied, la croix. La scène tient l'écran, réduite d'un bloc
 * et centrée (`ajusterLaScene`) ; sous 900 px de large, ses cadres s'empilent et défilent. Chaînes HTML que dessine
 * `ecran.css`.
 */
import { cartouche } from './figures';
import { cadre, croix, esc } from './kit';

/** Un rectangle de la scène fixe : x, y, largeur, hauteur. */
export type Rect = [number, number, number, number];

/** La table rôle → rectangle de la scène fixe (`Rect`), une seule pour le web et les maquettes : chaque cadre récurrent
 *  y a sa ligne, la même dans tous les états et sur tous les écrans, et son contenu s'y adapte (fiche
 *  `user-doctrine-boites-fixes-d-un-ecran-a-l-autre`, `hotes/godot/cibles/propositions/dispositions.md`). Ce qui suit ce
 *  qu'il désigne n'y figure pas (`data-mobile` des maquettes). */
export const CADRES = {
  /* le bas : le socle (bandeau, barre de l'actif), la fenêtre qui le remplace, le carton et l'issue au-dessus ; les coins */
  socle: [160, 560, 960, 152], fenetre: [160, 500, 960, 212], carton: [160, 222, 960, 278], issue: [360, 190, 560, 150],
  retour: [30, 592, 124, 94], coins: [1198, 579, 52, 118], 'action-de-coin': [1120, 603, 136, 89],
  /* le lieu et la route : le cartouche, le récit, les colonnes, la page, les écrans à ouvrir, le journal */
  cartouche: [24, 20, 372, 96], recit: [32, 136, 340, 112], 'colonne-gauche': [24, 136, 372, 304], note: [24, 456, 372, 100],
  hotes: [412, 20, 340, 480], 'hotes-en-deux': [412, 20, 468, 480], page: [776, 20, 480, 480],
  'colonne-droite': [896, 20, 360, 420], vignette: [896, 20, 360, 180], 'colonne-droite-basse': [896, 220, 360, 220],
  'ouvrir-1': [1120, 460, 136, 44], 'ouvrir-2': [1120, 512, 136, 44], journal: [956, 316, 300, 132],
  regard: [823, 20, 433, 58], 'gestes-du-groupe': [30, 376, 188, 180], frise: [180, 508, 920, 44],
  'carte-du-monde': [24, 136, 852, 364], 'carte-de-la-ville': [412, 20, 468, 420],
  /* le combat */
  round: [22, 16, 214, 66], ordre: [22, 96, 134, 616], systeme: [1214, 18, 44, 44], 'fin-du-tour': [1133, 582, 104, 116],
  'journal-entier': [856, 70, 400, 236],
  /* la fiche : l'identité, le profil, ses panneaux ; la création */
  identite: [26, 20, 340, 536], profil: [384, 20, 800, 96], figure: [384, 136, 180, 420], sections: [582, 136, 674, 420],
  'progression-gauche': [384, 136, 470, 420], 'progression-droite': [872, 136, 384, 420],
  etapes: [26, 12, 1228, 74], choix: [26, 96, 484, 460], detail: [527, 96, 370, 460], 'heros-neuf': [914, 96, 340, 460],
  /* la gestion et l'ouverture */
  fermer: [1214, 18, 44, 44], 'colonne-gestion': [24, 136, 372, 560], registre: [420, 60, 674, 636], signets: [1096, 66, 176, 626],
  affaire: [420, 76, 836, 620], emplacements: [24, 196, 1232, 286], avis: [28, 520, 371, 28],
  'feuillets-de-seance': [24, 136, 1232, 348], 'groupe-de-seance': [24, 604, 1072, 92], campagnes: [956, 76, 300, 468],
  tablee: [412, 136, 428, 560], 'volet-droit': [856, 76, 400, 620],
  'titre-libre': [84, 32, 980, 182], entrees: [88, 236, 330, 460], outils: [772, 623, 484, 75], 'seance-du-chapitre': [24, 509, 1072, 203],
  /* la consultation : la barre, la liste, la fiche ; l'Index posé par-dessus la liste et la fiche */
  'barre-du-compendium': [16, 8, 1248, 44], 'liste-du-compendium': [16, 60, 300, 644], 'fiche-du-compendium': [328, 60, 936, 644], 'index-du-compendium': [16, 60, 1248, 644],
  /* l'outil d'édition */
  'barre-d-outils': [12, 10, 1256, 66], volets: [12, 92, 240, 616], plan: [264, 84, 692, 576], pied: [264, 672, 692, 36], inspecteur: [968, 84, 300, 624],
} satisfies Record<string, Rect>;
/** Ce qu'un cadre étiré gagne au plus en largeur sur son rectangle. */
const ETIREMENT_EN_LARGEUR = 240;

/** Ce qui se pose à un rectangle de la scène fixe : `data-rect`, que `ajusterLaScene` ancre au bord le plus proche. */
export const place = (rect: readonly number[]) => `data-rect="${rect.join(' ')}" style="left:${rect[0]}px;top:${rect[1]}px${rect[2] ? `;width:${rect[2]}px;height:${rect[3]}px` : ''}"`;

/** Un cadre du kit posé à son rectangle de la scène fixe ; `etire` : il prend la place que l'écran laisse au-delà de la
 *  vue de référence (`ajusterLaScene`). */
export const cadreA = (rect: Rect, contenu: string, o: { ruban?: string; fond?: string; classe?: string; tete?: string; etire?: boolean } = {}) =>
  `<div class="place-cadre" ${place(rect)}${o.etire ? ' data-etire' : ''} data-primitive="cadreA">${cadre(contenu, { fond: o.fond ?? 'parchemin', ruban: o.ruban ?? '', classe: `pan ${o.classe ?? ''}`, tete: o.tete ?? '' })}</div>`;

/** Le cartouche de titre de l'écran (`cartouche` du kit, `taille` `titre`), posé au rôle `cartouche` de la scène fixe. */
export const cartoucheAuTitre = (o: { icone: string; nom: string; sous: string | string[]; cle?: string }) =>
  `<div class="place-cadre" ${place(CADRES.cartouche)}>${cartouche({ ...o, taille: 'titre' })}</div>`;

/** Le socle au pied de l'écran : ses `cartes`, déjà rendues (`carte`), en rangée ; `consigne` : l'écran attend qu'on y
 *  choisisse, et le dit sur son ruban ; `vide` : ce qu'il dit sans carte. */
interface Socle { cartes: string[]; consigne?: string; vide?: string }

/** Les `cases` déjà rendues (`carte`) en rangée, de quatre à six de front, serrées au-delà de quatre ; la rangée défile
 *  au-delà de six. */
export const rangeeDeCases = (cases: readonly string[]): string =>
  `<div class="rang-heros${cases.length > 4 ? ' serre' : ''}" style="--n:${Math.min(6, Math.max(4, cases.length))}">${cases.join('')}</div>`;

/** Le socle posé de l'écran : ses cartes en rangée (`rangeeDeCases`), ou ce qu'il dit sans carte. */
const socleDeLEcran = ({ cartes, consigne, vide }: Socle): string => {
  const rangee = cartes.length ? rangeeDeCases(cartes) : `<p class="glose courante vide">${esc(vide ?? '')}</p>`;
  return cadreA(CADRES.socle, rangee, { fond: '', classe: `socle-compagnie${consigne ? ' a-choisir' : ''}`, ruban: consigne ? esc(consigne) : '' });
};

/** L'écran de gestion : son `nom` (celui du dialogue), ses `cadres` posés (`cadreA`), son socle et, si l'écran se ferme,
 *  la croix, dont `fermer` est le dessin (`interface/fermer`). `classe` : `lieu` est la scène même d'un lieu, posée sur
 *  son décor, sans croix ni dialogue ; `neutre` se pose sur ce qu'il recouvre, qui reste visible, sans fond plein ni
 *  socle. */
export function ecran(o: { nom: string; classe?: 'lieu' | 'neutre'; cadres: string; socle: Socle; fermer?: string }): string {
  const lieu = o.classe === 'lieu';
  return `<div class="ecran-plein ${o.classe ?? ''}"${lieu ? '' : ` role="dialog" aria-label="${esc(o.nom)}"`} data-primitive="ecran"><div class="scene-fixe">
    ${o.cadres}
    ${o.classe === 'neutre' ? '' : socleDeLEcran(o.socle)}
    ${lieu || o.fermer === undefined ? '' : croix(o.fermer, 'data-a="fermer-panneau"')}
  </div></div>`;
}

/** L'échelle de la scène fixe sur l'écran, à la `hauteur` de vue (1 sous 900 px de large, où les cadres s'empilent). */
const echelleDeLaScene = (hauteur: number): number => (window.innerWidth < 900 ? 1 : Math.min(window.innerWidth / 1280, window.innerHeight / 720, window.innerHeight / hauteur));

/** Pose la scène fixe sur l'écran, à l'échelle où il montre `hauteur` pixels logiques (les maquettes visent 720), sans
 *  jamais dépasser la vue de référence 1280 × 720. La scène prend toute la vue ; chaque pièce à `data-rect` s'ancre en
 *  hauteur au bord le plus proche de son centre (le socle en bas partout). En largeur, un lieu ancre chaque pièce au
 *  bord le plus proche, ou la centre si elle l'est, et le décor prend la place gagnée (`dispositions.md`, « Vue de
 *  référence et ancrages » ; `placeDe` de `rendu.js`) ; un autre écran garde ses cadres groupés au centre. Une pièce à
 *  `data-etire` prend en plus la hauteur et la largeur que la vue gagne sur 1280 × 720. Sous 900 px de large, les
 *  cadres s'empilent. */
export function ajusterLaScene(hauteur: number): void {
  const k = echelleDeLaScene(hauteur);
  document.querySelectorAll<HTMLElement>('.scene-fixe').forEach((s) => ajuster(s, k));
  // Le décor des lieux s'arrête au haut du socle (`--bas`, en pixels de l'écran).
  document.documentElement.style.setProperty('--bas', `${window.innerWidth < 900 ? 0 : Math.round((720 - CADRES.socle[1]) * k)}px`);
  // Les survols de bois, posés hors de la scène, se lisent à son échelle (`--echelle`).
  document.documentElement.style.setProperty('--echelle', String(k));
}

function ajuster(s: HTMLElement, k: number): void {
  if (window.innerWidth < 900) return void Object.assign(s.style, { transform: '', width: '', height: '' });
  const largeur = window.innerWidth / k;
  const hauteur = window.innerHeight / k;
  const ancreLaLargeur = !!s.closest('.lieu');
  Object.assign(s.style, { transform: `scale(${k})`, width: `${largeur}px`, height: `${hauteur}px` });
  s.querySelectorAll<HTMLElement>('[data-rect]').forEach((el) => {
    const [x, y, l = 0, h = 0] = (el.dataset.rect ?? '').split(' ').map(Number);
    const cx = x + l / 2;
    const gain = el.dataset.etire == null ? 0 : Math.min(largeur - 1280, ETIREMENT_EN_LARGEUR);
    if (el.dataset.etire != null) Object.assign(el.style, { width: `${l + gain}px`, height: `${h + hauteur - 720}px` });
    el.style.left = `${!ancreLaLargeur || cx === 640 ? x + (largeur - 1280 - gain) / 2 : cx > 640 ? x + largeur - 1280 : x}px`;
    el.style.top = `${y + h / 2 > 360 ? y + hauteur - 720 : y}px`;
  });
}
