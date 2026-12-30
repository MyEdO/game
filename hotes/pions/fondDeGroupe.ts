/** Un plateau en fond plein écran, centré sur les figurines du groupe au-dessus du socle. MyEdO/game#6789 */
import type { Banniere, CampEnVue } from '../../src/hote/campDuCombattant';
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { figurine, hauteurDeLaFigurine } from './figures';
import { esc } from '../kit/kit';
import { dessinerLePlateau, placeDuPion } from './plateau';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';

interface MembreDuFond {
  x: number;
  y: number;
  apparence: Parameters<typeof figurine>[0];
  gisant: boolean;
}

/** Une figurine posée à sa `place` sur un plateau, au socle de son camp ; `id` la désigne, son `nom` se lit au survol et,
 *  `choisi`, au-dessus d'elle. */
export function pionPose(place: ReturnType<typeof placeDuPion>, { apparence, camp, sien, gisant = false, choisi = false, id, nom }: {
  apparence: Parameters<typeof figurine>[0]; camp: CampEnVue; sien?: Banniere['camp']; gisant?: boolean; choisi?: boolean; id?: string; nom?: string;
}): string {
  return `<div class="pion camp-${camp}${sien ? ` du-${sien}` : ''}${gisant ? ' gisant' : ''}${choisi ? ' actif' : ''}"${id === undefined ? '' : ` data-id="${esc(id)}"`}${nom === undefined || choisi ? '' : ` data-bulle="${esc(nom)}"`} style="left:${place.gauche}px;top:${place.haut}px;z-index:${place.rang};--s:${place.echelle};--haut:${hauteurDeLaFigurine(apparence) + 14}px">${figurine(apparence, camp)}${choisi && nom ? `<b class="nom-du-pion">${esc(nom)}</b>` : ''}</div>`;
}

/** Chaque membre est placé par rapport au coin de la zone jouable. */
export function fondDeGroupe(terrain: TerrainEnVue, heros: readonly MembreDuFond[]): string {
  const plateau = dessinerLePlateau(terrain);
  const { x: x0, y: y0 } = plateau.terrain.zoneJouable;
  const places = heros.map((h) => placeDuPion(plateau, x0 + h.x, y0 + h.y, 1, 0));
  const pions = heros.map((h, i) => pionPose(places[i], { ...h, camp: 'groupe' })).join('');
  const { x, y, largeur, hauteur } = plateau.cadrage;
  const [gx, gy] = places.length ? [places.reduce((t, q) => t + q.px, 0) / places.length, places.reduce((t, q) => t + q.py, 0) / places.length - 50 * places[0].echelle] : [x + largeur / 2, y + hauteur / 2];
  return `<div class="fond-expe" data-cadrage="${x} ${y} ${largeur} ${hauteur}" data-groupe="${gx} ${gy}" aria-hidden="true"><div class="plateau">${plateau.svg}<div class="pions">${pions}</div></div></div>`;
}

/** Où se tient le groupe d'un fond, en part de la place au-dessus du socle : entre les colonnes des cadres. */
const CENTRE_DU_GROUPE = [0.5, 0.5];
/** La hauteur d'une figurine du fond, en part de la place libre. */
const HAUTEUR_DE_FIGURINE = 0.24;

/** Cadre le fond de l'expédition : il couvre l'écran, le groupe au centre de la place libre. */
export function ajusterLeFond(): void {
  const t = document.querySelector<HTMLElement>('.fond-expe');
  if (!t) return;
  const [x, y, l, h] = (t.dataset.cadrage ?? '').split(' ').map(Number);
  const [gx, gy] = (t.dataset.groupe ?? '').split(' ').map(Number);
  const W = t.clientWidth;
  const H = t.clientHeight;
  const libre = H - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bas')) || 0);
  // Une figurine (150 px de haut à son échelle) ne passe pas le quart de la place libre ; le plateau couvre l'écran quand il le peut.
  const k = Math.min(Math.max(W / l, H / h), (libre * HAUTEUR_DE_FIGURINE) / (150 * ECHELLE_DES_FIGURINES));
  const tx = W * CENTRE_DU_GROUPE[0] - (gx - x) * k;
  const ty = libre * CENTRE_DU_GROUPE[1] - (gy - y) * k;
  t.querySelector<HTMLElement>('.plateau')!.style.transform = `translate(${tx}px, ${ty}px) scale(${k}) translate(${-x}px, ${-y}px)`;
}
