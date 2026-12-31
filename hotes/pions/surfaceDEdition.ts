/** La surface de l'éditeur de scènes et de cartes. MyEdO/game#6789 */
import type { CalqueAffiche } from '../../src/hote/editeur/zones';
import type { DessinsDeLHote } from '../kit/elements';
import { reconnaitreLesGestes, zoomDuChamp } from '../kit/gestes';
import { reposerLesRondsDuZoom, rondsDuZoom } from '../kit/kit';

/** Un rectangle posé sur la vue de référence, 1280 × 720 : x, y, largeur, hauteur. */
export type Rect = [number, number, number, number];
/** Le rectangle du plan. */
export const PLAN: Rect = [264, 84, 692, 576];

/** Ce qu'un cadre étiré gagne au plus en largeur sur son rectangle. */
const ETIREMENT_EN_LARGEUR = 240;

/** Comment un cadre prend la place que la vue gagne : en largeur et en hauteur, ou en hauteur seule. */
export type Etirement = true | 'hauteur';

/** L'échelle de la vue de référence sur l'écran, à la `hauteur` de vue (1 sous 900 px de large, où les cadres s'empilent). */
export const echelleDeLaScene = (hauteur: number): number => (window.innerWidth < 900 ? 1 : Math.min(window.innerWidth / 1280, window.innerHeight / 720, window.innerHeight / hauteur));

/** Le rectangle ancré au bord de la vue `largeur` × `hauteur` le plus proche de son centre ; hors d'un `lieu`, il reste groupé au centre. */
export function ancrerLeCadre([x, y, l, h]: Rect, largeur: number, hauteur: number, lieu: boolean, etire?: Etirement): Rect {
  const cx = x + l / 2;
  const gain = etire === true ? Math.min(largeur - 1280, ETIREMENT_EN_LARGEUR) : 0;
  return [
    !lieu || cx === 640 ? x + (largeur - 1280 - gain) / 2 : cx > 640 ? x + largeur - 1280 : x,
    !etire && y + h / 2 > 360 ? y + hauteur - 720 : y,
    l + gain, etire ? h + hauteur - 720 : h,
  ];
}

/** Le cadre du plan en pixels d'écran, après l'ancrage du lieu. */
export function planDeLEditeur() {
  const { innerWidth: w, innerHeight: h } = window;
  if (w < 900 || h === 0) return { x: 0, y: h * 0.15, largeur: Math.max(1, w), hauteur: Math.max(1, h * 0.55) };
  const k = echelleDeLaScene(720);
  const [x, y, l, hauteur] = ancrerLeCadre(PLAN, w / k, h / k, true);
  return { x: x * k, y: y * k, largeur: l * k, hauteur: hauteur * k };
}

/** Le calque est une image unité. Ses colonnes de transformation sont les deux côtés de la planche projetés. */
export function poserLaPlanche(sol: SVGSVGElement, url: string | undefined, c: CalqueAffiche | null, projeter: (coin: { x: number; y: number }) => readonly [number, number]): void {
  const precedent = sol.querySelector(':scope > image[data-editeur="calque"]');
  if (!url || !c) return void precedent?.remove();
  const [[x, y], [a, b], , [d, e]] = c.coins.map(projeter);
  const image = precedent ?? sol.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'image');
  image.setAttribute('data-editeur', 'calque');
  image.setAttribute('pointer-events', 'none');
  image.setAttribute('preserveAspectRatio', 'none');
  image.setAttribute('width', '1');
  image.setAttribute('height', '1');
  image.setAttribute('opacity', String(c.opacite));
  image.setAttribute('transform', `matrix(${a - x} ${b - y} ${d - x} ${e - y} ${x} ${y})`);
  if (image.getAttribute('href') !== url) image.setAttribute('href', url);
  if (c.dessus) sol.append(image);
  else {
    const fond = sol.querySelector(':scope > .penombre');
    if (fond) fond.after(image);
    else sol.prepend(image);
  }
}

type Point = { case: { x: number; y: number }; f: { x: number; y: number } };

/** Un seul pointeur peint. Le relâché se reçoit sur le document, y compris hors du champ. */
export function brancherLePointeur(champ: HTMLElement, pointDe: (ev: MouseEvent) => Point | null, jouer: (jeu: object) => void) {
  const doc = champ.ownerDocument;
  let tenue: { id: number; point: Point } | null = null;
  const lever = () => {
    tenue = null;
    doc.removeEventListener('pointerup', relache);
    doc.removeEventListener('pointercancel', relache);
  };
  const relache = (ev: PointerEvent) => {
    if (!tenue || ev.pointerId !== tenue.id) return;
    const point = ev.type === 'pointercancel' ? tenue.point : pointDe(ev) ?? tenue.point;
    lever();
    jouer({ edition: { geste: 'relache', point } });
  };
  const appui = (ev: PointerEvent) => {
    if (ev.button !== 0 || tenue) return;
    ev.preventDefault();
    const point = pointDe(ev);
    if (!point) return;
    tenue = { id: ev.pointerId, point };
    doc.addEventListener('pointerup', relache);
    doc.addEventListener('pointercancel', relache);
    jouer({ edition: { geste: 'appui', point } });
  };
  const glisse = (ev: PointerEvent) => {
    if (!tenue || ev.pointerId !== tenue.id || !(ev.buttons & 1)) return;
    const point = pointDe(ev);
    if (!point) return;
    const avant = tenue.point.case;
    tenue.point = point;
    if (point.case.x !== avant.x || point.case.y !== avant.y) jouer({ edition: { geste: 'glisse', point } });
  };
  champ.addEventListener('pointerdown', appui);
  champ.addEventListener('pointermove', glisse);
  return () => {
    lever();
    champ.removeEventListener('pointerdown', appui);
    champ.removeEventListener('pointermove', glisse);
  };
}

/** Le champ sous les ronds est déplacé avec la molette enfoncée.
 *  La molette zoome sous le pointeur et les ronds autour du centre du plan. Avec `tient`, il se glisse de tout bouton et du
 *  doigt, sauf quand elle dit une chose prise. `libre` : la part de l'écran où cadrer, au lieu de la surface. */
export function monterLeZoom(surface: HTMLElement, champ: HTMLElement, dessins: DessinsDeLHote, bornes: { loin: number; pres: number }, poser: (k: number) => void, tient?: () => boolean, libre?: typeof planDeLEditeur) {
  const ronds = { zoomAvant: dessins.icone('interface/zoom-avant'), zoomArriere: dessins.icone('interface/zoom-arriere') };
  surface.insertAdjacentHTML('beforeend', rondsDuZoom(ronds));
  const zoom = zoomDuChamp(champ, { bornes, poser, borner: (_, reste) => reposerLesRondsDuZoom(surface.querySelector('.ronds-du-zoom')!, rondsDuZoom(ronds, reste)) });
  const emplacement = () => {
    if (libre) return libre();
    const { x, y, width, height } = surface.getBoundingClientRect();
    return width && height ? { x, y, largeur: width, hauteur: height } : planDeLEditeur();
  };
  const cadrer = (ouverture: number) => {
    const plan = emplacement();
    const r = surface.getBoundingClientRect();
    surface.style.setProperty('--droite-du-plan', `${plan.x + plan.largeur - r.left}px`);
    surface.style.setProperty('--bas-du-plan', `${plan.y + plan.hauteur - r.top}px`);
    return zoom.cadrer(ouverture);
  };
  const cliquer = (ev: MouseEvent) => {
    const rond = ev.target instanceof Element && ev.target.closest<HTMLButtonElement>('.ronds-du-zoom [data-zoom]');
    if (!rond || rond.disabled) return;
    const p = emplacement();
    zoom.zoomer(Number(rond.dataset.zoom), { x: p.x + p.largeur / 2, y: p.y + p.hauteur / 2 });
  };
  surface.addEventListener('click', cliquer);
  champ.addEventListener('pointerdown', (ev) => {
    if (ev.button === 1) ev.preventDefault();
  });
  reconnaitreLesGestes(champ, {
    ...(tient ? {} : { boutons: [1] }),
    glisser(dx, dy) {
      if (tient?.()) return;
      champ.scrollLeft -= dx;
      champ.scrollTop -= dy;
    },
    zoomer: zoom.zoomer,
  });
  return { cadrer, fermer() { surface.removeEventListener('click', cliquer); } };
}
