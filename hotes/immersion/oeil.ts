/**
 * L'œil de l'immersion, sans règle : posé à une vue,
 * mené au clavier (ZQSD aux places de WASD, flèches, Maj pour courir) et à la souris glissée ou captive, à hauteur d'œil au-dessus
 * du sol de sa case.
 */
import { Euler, type PerspectiveCamera, Vector3 } from 'three';
import type { VolumeDuMonde } from '../../src/noyau/index';
import type { suivreLesEscaliers } from './escaliers';
import { regardDuVisiteur } from '../../src/noyau/index';

/** Une vue nommée : le point d'où l'œil regarde, en cases (continu : une case est centrée sur ses coordonnées entières),
 *  et sa couche, son lacet au compas (degrés, 90 à l'est) et son tangage (degrés, négatif vers le bas). Le champ
 *  vertical `champDeg` (degrés) et la hauteur `oeilM` de l'œil au-dessus du sol (m), se relèvent d'une pose de référence. */
export interface VueDeLOeil {
  nom: string;
  regard: 'immersion';
  case: { x: number; y: number };
  etage?: number;
  lacet: number;
  tangage: number;
  champDeg?: number;
  oeilM?: number;
}

/** Les vitesses de la marche et de la course (m/s), celles d'`Immersion`. */
const VITESSE_M_S = 3;
const VITESSE_DE_COURSE_M_S = 6;
const ROTATION_RAD_S = 100 * Math.PI / 180;
/** Par `KeyboardEvent.code` : pas à droite, pas en avant, rotation à gauche. */
const TOUCHES: Readonly<Record<string, readonly [number, number, number]>> = {
  KeyW: [0, 1, 0], ArrowUp: [0, 1, 0], KeyS: [0, -1, 0], ArrowDown: [0, -1, 0], KeyA: [-1, 0, 0], KeyD: [1, 0, 0],
  ArrowLeft: [0, 0, 1], ArrowRight: [0, 0, -1],
};

/** La hauteur (m) de l'œil au point `x,y` (en cases, continu) de la couche `z` : le sol de la case qui contient le point
 *  (`hauteurs`) plus l'œil debout, ou sous le plafond de cette case qui l'abaisse ; aucune hors des cases de la couche. */
export function hauteurDeLOeil(hauteurs: VolumeDuMonde['hauteurs'], plateau: { oeilM: number; oeilsSousPlafond: Record<string, number> }, x: number, y: number, z: number): number | null {
  const [cx, cy] = [Math.round(x), Math.round(y)];
  const sol = hauteurs.find((c) => c.z === z)?.rangees[cy]?.[cx];
  return sol === undefined ? null : sol + (plateau.oeilsSousPlafond[`${cx},${cy},${z}`] ?? plateau.oeilM);
}

/** La place et l'orientation (ordre YXZ) de l'œil à la vue `vue` sur une scène de `mpc` mètres par case, à son point
 *  continu, l'œil à `hauteur` (m). */
export function poseDeLaVue(vue: VueDeLOeil, mpc: number, hauteur: number): { position: Vector3; rotation: Euler } {
  const degres = Math.PI / 180;
  return { position: new Vector3(vue.case.x * mpc, hauteur, vue.case.y * mpc), rotation: new Euler(vue.tangage * degres, -vue.lacet * degres, 0, 'YXZ') };
}

/** Les écarts (rad) au cap qu'un corps arrêté essaie, du plus petit au plus grand. */
const GLISSEMENTS = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((k) => k * Math.PI / 9);

/** Le pas `dx,dy` tenté par `essayer`, qui dit s'il tient ; arrêté, il glisse le long de l'obstacle, quelle que soit son orientation. */
export function glisserLePas(dx: number, dy: number, essayer: (dx: number, dy: number) => boolean): boolean {
  return GLISSEMENTS.some((a) => {
    const c = Math.cos(a), s = Math.sin(a);
    return essayer(c * (dx * c - dy * s), c * (dx * s + dy * c));
  });
}

/** L'œil `camera` mené sur `element` : glisser ou capturer au clic, marcher et tourner au clavier à chaque image (`avancer`), à la
 *  hauteur que `hauteur` donne à son point (en cases, continu) sur la couche `z`, gardée hors des cases de la couche. Où un
 *  plan de bâtiment porte, `dedans` donne la place de l'œil au bout du pas (mètres de la scène), ou `null` s'il l'arrête. Sous `porte`, l'œil est mené d'ailleurs : il regarde sans marcher. */
export function menerLOeil(camera: PerspectiveCamera, element: HTMLElement, mpc: number, z: number, hauteur: (x: number, y: number, z: number) => number | null,
  passage: (de: VueDeLOeil['case'], vers: VueDeLOeil['case']) => boolean, actionner?: (clic?: PointerEvent) => boolean,
  escaliers?: ReturnType<typeof suivreLesEscaliers>, dedans?: (x: number, z: number) => { x: number; y: number; z: number } | null | undefined, porte?: () => boolean) {
  const document = element.ownerDocument;
  const sourisCaptive = () => document.pointerLockElement === element;
  const tenues = new Set<string>();
  let course = false, suspendu = false, pousse: readonly [number, number] = [0, 0];
  let regardModifie = false;
  const regarder = (lacet: number, tangage: number) => {
    const { vitesse, inverse } = regardDuVisiteur(), v = Number(vitesse);
    camera.rotation.y += v * lacet;
    camera.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, camera.rotation.x + (inverse ? -v : v) * tangage));
    regardModifie = true;
  };
  const appui = (e: KeyboardEvent) => {
    if (suspendu || element.closest('[hidden]') || (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]'))) return;
    course = e.shiftKey;
    if ((e.code === 'KeyF' || e.code === 'KeyR') && !e.repeat && escaliers?.emprunter(e.code === 'KeyF' ? 1 : -1)) e.preventDefault();
    if (e.code === 'KeyE' && !e.repeat && actionner?.()) e.preventDefault();
    if (!(e.code in TOUCHES)) return;
    e.preventDefault();
    const sens = TOUCHES[e.code][2];
    if (sens && !tenues.has(e.code)) regarder(sens * ROTATION_RAD_S * 0.03, 0);
    tenues.add(e.code);
  };
  const relache = (e: KeyboardEvent) => {
    if (suspendu || element.closest('[hidden]')) return;
    course = e.shiftKey;
    tenues.delete(e.code);
  };
  let prise: { id: number; x: number; y: number; glisse: boolean } | null = null;
  const saisir = (e: PointerEvent) => {
    if (suspendu || prise || e.button !== 0) return;
    if (sourisCaptive()) {
      actionner?.();
      return;
    }
    element.setPointerCapture(e.pointerId);
    prise = { id: e.pointerId, x: e.clientX, y: e.clientY, glisse: false };
  };
  const glisser = (e: PointerEvent) => {
    if (!prise || e.pointerId !== prise.id || sourisCaptive()) return;
    const dx = e.clientX - prise.x, dy = e.clientY - prise.y;
    if (!prise.glisse && Math.hypot(dx, dy) < 3) return;
    prise.glisse = true;
    prise.x = e.clientX;
    prise.y = e.clientY;
    regarder(-dx * 0.004, -dy * 0.004);
  };
  const suivre = (e: MouseEvent) => {
    if (!suspendu && sourisCaptive()) regarder(-e.movementX * 0.002, -e.movementY * 0.002);
  };
  const lacher = () => {
    if (prise && element.hasPointerCapture(prise.id)) element.releasePointerCapture(prise.id);
    prise = null;
  };
  const finDuGeste = (e: PointerEvent) => {
    if (!prise || e.pointerId !== prise.id) return;
    const clic = e.type === 'pointerup' && !prise.glisse;
    lacher();
    if (clic && !actionner?.(e) && e.pointerType === 'mouse' && !sourisCaptive()) void element.requestPointerLock?.()?.catch(lacher);
  };
  const liberer = () => {
    lacher();
    tenues.clear();
    pousse = [0, 0];
    course = false;
  };
  const captureChangee = () => {
    if (!sourisCaptive()) liberer();
  };
  document.addEventListener('mousemove', suivre);
  document.addEventListener('pointerlockchange', captureChangee);
  addEventListener('blur', liberer);
  document.addEventListener('focusin', liberer);
  element.addEventListener('pointerdown', saisir);
  element.addEventListener('pointermove', glisser);
  element.addEventListener('pointerup', finDuGeste);
  element.addEventListener('pointercancel', finDuGeste);
  element.addEventListener('lostpointercapture', finDuGeste);
  addEventListener('keydown', appui);
  addEventListener('keyup', relache);
  return {
    suspendre(pause: boolean) {
      suspendu = pause;
      if (!pause) return;
      liberer();
      if (sourisCaptive()) document.exitPointerLock();
    },
    pousser: (droite: number, avant: number) => { if (!suspendu) pousse = [droite, avant]; },
    avancer(secondes: number): boolean {
      if (suspendu) return false;
      const dt = Math.min(secondes, 0.1);
      const [droite, avant, sens] = [...tenues].reduce(([d, a, r], t) => [d + TOUCHES[t][0], a + TOUCHES[t][1], r + TOUCHES[t][2]], [...pousse, 0]);
      if (sens) regarder(sens * ROTATION_RAD_S * dt, 0);
      const tourner = regardModifie;
      regardModifie = false;
      if (porte?.()) return true;
      const surMarche = escaliers?.avancer(dt, avant, course);
      if (surMarche !== undefined) return surMarche || tourner;
      const norme = Math.hypot(droite, avant);
      if (!norme) return tourner;
      const metres = (course ? VITESSE_DE_COURSE_M_S : VITESSE_M_S) * dt / Math.max(1, norme);
      const depart = camera.position;
      const sin = Math.sin(camera.rotation.y), cos = Math.cos(camera.rotation.y);
      const de = { x: depart.x / mpc, y: depart.z / mpc };
      const essayer = (dx: number, dy: number) => {
        const u = depart.x + dx, v = depart.z + dy;
        const vers = { x: u / mpc, y: v / mpc };
        const place = dedans?.(u, v);
        if (place !== undefined) {
          if (place) camera.position.copy(place);
          return !!place;
        }
        const oeil = escaliers?.sol() ?? hauteur(vers.x, vers.y, z);
        if (oeil === null || !(escaliers ? escaliers.libre({ x: u, y: v }) : passage(de, vers))) return false;
        camera.position.set(u, oeil, v);
        return true;
      };
      return glisserLePas((droite * cos - avant * sin) * metres, -(droite * sin + avant * cos) * metres, essayer) || tourner;
    },
    demonter() {
      escaliers?.demonter();
      liberer();
      removeEventListener('blur', liberer);
      document.removeEventListener('focusin', liberer);
      document.removeEventListener('mousemove', suivre);
      document.removeEventListener('pointerlockchange', captureChangee);
      if (sourisCaptive()) document.exitPointerLock();
      element.removeEventListener('pointerdown', saisir);
      element.removeEventListener('pointermove', glisser);
      element.removeEventListener('pointerup', finDuGeste);
      element.removeEventListener('pointercancel', finDuGeste);
      element.removeEventListener('lostpointercapture', finDuGeste);
      removeEventListener('keydown', appui);
      removeEventListener('keyup', relache);
    },
  };
}
