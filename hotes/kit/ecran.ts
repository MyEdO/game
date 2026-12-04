/**
 * Le gabarit d'écran de gestion du kit (MyEdO/game#5805) : la scène fixe des maquettes (1280 × 720, `CADRES`), ses
 * cadres posés à leur rôle (`cadreA`), le socle des cartes au pied, la croix. La scène tient l'écran, réduite d'un bloc
 * et centrée (`ajusterLaScene`) ; sous 900 px de large, ses cadres s'empilent et défilent. Chaînes HTML que dessine
 * `ecran.css`.
 */
import { cadre, croix, esc } from './kit';

/** Un rectangle de la scène fixe : x, y, largeur, hauteur. */
export type Rect = [number, number, number, number];

/** Les rectangles des cadres, tels quels de la table `CADRES` des maquettes
 *  (`hotes/godot/cibles/propositions/sources/rendu.js`) : un rôle, un rectangle. */
export const CADRES = {
  cartouche: [24, 20, 372, 96], recit: [32, 136, 340, 112], 'colonne-gauche': [24, 136, 372, 304], note: [24, 456, 372, 100],
  page: [776, 20, 480, 480], 'colonne-droite': [896, 20, 360, 420], vignette: [896, 20, 360, 180], frise: [180, 508, 920, 44],
  coins: [1198, 579, 52, 118], 'action-de-coin': [1120, 603, 136, 89], identite: [26, 20, 340, 536], bande: [384, 20, 800, 96],
  socle: [160, 560, 960, 152], fermer: [1214, 18, 44, 44], carton: [160, 222, 960, 278],
  gauche: [384, 136, 470, 420], droite: [872, 136, 384, 420],
} satisfies Record<string, Rect>;
/** Ce qu'un cadre étiré gagne au plus en largeur sur son rectangle. */
const ETIREMENT_EN_LARGEUR = 240;

/** Ce qui se pose à un rectangle de la scène fixe : `data-rect`, que `ajusterLaScene` ancre au bord le plus proche. */
export const place = (rect: readonly number[]) => `data-rect="${rect.join(' ')}" style="left:${rect[0]}px;top:${rect[1]}px${rect[2] ? `;width:${rect[2]}px;height:${rect[3]}px` : ''}"`;

/** Un cadre du kit posé à son rectangle de la scène fixe ; `etire` : il prend la place que l'écran laisse au-delà de la
 *  vue de référence (`ajusterLaScene`). */
export const cadreA = (rect: Rect, contenu: string, o: { ruban?: string; fond?: string; classe?: string; tete?: string; etire?: boolean } = {}) =>
  `<div class="place-cadre" ${place(rect)}${o.etire ? ' data-etire' : ''} data-primitive="cadreA">${cadre(contenu, { fond: o.fond ?? 'parchemin', ruban: o.ruban ?? '', classe: `pan ${o.classe ?? ''}`, balise: 'div', tete: o.tete ?? '' })}</div>`;

/** Le socle au pied de l'écran : ses `cartes`, déjà rendues (`carte`), en rangée ; `consigne` : l'écran attend qu'on y
 *  choisisse, et le dit sur son ruban ; `vide` : ce qu'il dit sans carte. */
interface Socle { cartes: string[]; consigne?: string; vide?: string }

/** L'écran de gestion : son `nom` (celui du dialogue), ses `cadres` posés (`cadreA`), son socle et la croix, dont
 *  `fermer` est le dessin (`interface/fermer`). `classe` : `lieu` est la scène même d'un lieu, posée sur son décor, sans
 *  croix ni dialogue. */
export function ecran(o: { nom: string; classe?: 'lieu'; cadres: string; socle: Socle; fermer: string }): string {
  const { cartes, consigne, vide } = o.socle;
  const lieu = o.classe === 'lieu';
  const rangee = cartes.length
    ? `<div class="rang-heros${cartes.length > 4 ? ' serre' : ''}" style="--n:${Math.min(6, Math.max(4, cartes.length))}">${cartes.join('')}</div>`
    : `<p class="glose courante vide">${esc(vide ?? '')}</p>`;
  return `<div class="ecran-plein ${o.classe ?? ''}"${lieu ? '' : ` role="dialog" aria-label="${esc(o.nom)}"`} data-primitive="ecran"><div class="scene-fixe">
    ${o.cadres}
    ${cadreA(CADRES.socle, rangee, { fond: '', classe: `socle-compagnie${consigne ? ' a-choisir' : ''}`, ruban: consigne ? esc(consigne) : '' })}
    ${lieu ? '' : croix(o.fermer, 'data-a="fermer-panneau"')}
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
