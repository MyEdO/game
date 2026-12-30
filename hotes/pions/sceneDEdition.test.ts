// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import type { PionDuPlacement } from '../../src/hote/editeur/placement';
import type { DessinsDeLHote } from '../kit/elements';
import { centre, pointer, poserLePointeurDeJsdom } from './editeurDuPlateau.testkit';
import { monterLaSceneDEdition } from './sceneDEdition';
import { planDeLEditeur } from './surfaceDEdition';

poserLePointeurDeJsdom();

const dessins: DessinsDeLHote = {
  icone: () => ({ svg: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const dimensions = { w: 6, h: 12 };
const fermetures: (() => void)[] = [];

function monter(placementDePersonnages = false, pions: readonly PionDuPlacement[] = [], couches = 1) {
  const arene = emptyScene('arene', dimensions.w, dimensions.h);
  const layers = Array.from({ length: couches }, (_, z) => ({ ...arene.layers[0], z }));
  const projet = { id: 'test', scenes: [{ ...arene, layers }], narratif: emptyNarratif() } as ProjetDEdition;
  const session = ouvrirLEdition(projet, { duDepot: false, placementDePersonnages });
  const surface = document.body.appendChild(document.createElement('div'));
  const jouer = vi.fn();
  const scene = monterLaSceneDEdition(surface, dessins, jouer, placementDePersonnages ? { pions: () => pions, libre: planDeLEditeur } : undefined);
  fermetures.push(scene.fermer);
  scene.rendre(session);
  const champ = surface.querySelector<HTMLElement>('.champ-de-la-scene')!;
  const plateau = surface.querySelector<HTMLElement>('.plateau')!;
  return { surface, session, scene, jouer, champ, plateau };
}

afterEach(() => {
  for (const fermer of fermetures.splice(0)) fermer();
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it('cale les quatre coins au plan ancré, sans perdre le cran de zoom à la sélection ou au redimensionnement', () => {
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1280);
  const hauteur = vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(720);
  const { surface, session, scene, champ, plateau } = monter(true);
  const k = () => Number(/^scale\(([^)]+)\)/.exec(plateau.style.transform)![1]);
  expect(planDeLEditeur()).toEqual({ x: 264, y: 84, largeur: 692, hauteur: 576 });
  const initial = k();
  expect(initial).toBeCloseTo(1.08125);
  surface.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.click();
  expect(k()).toBeCloseTo(initial * 1.25);
  champ.scrollLeft = 330;
  scene.rendre(session);
  expect(champ.scrollLeft).toBe(330);
  hauteur.mockReturnValue(860);
  window.dispatchEvent(new Event('resize'));
  expect(planDeLEditeur().y).toBe(224);
  expect(k()).toBeCloseTo(initial * 1.25);
  champ.dispatchEvent(new WheelEvent('wheel', { deltaY: 60 }));
  expect(k()).toBeCloseTo(initial);
});

it('glisse le champ au milieu seul et détache le pointeur et le redimensionnement à la fermeture', () => {
  const { scene, jouer, plateau, champ } = monter();
  const deplacer = (button: number) => {
    champ.dispatchEvent(new PointerEvent('pointerdown', { button, pointerId: 2 }));
    champ.dispatchEvent(new PointerEvent('pointermove', { clientX: 20, clientY: 10, pointerId: 2 }));
    champ.dispatchEvent(new PointerEvent('pointerup', { button, pointerId: 2 }));
  };
  champ.scrollLeft = 100;
  champ.scrollTop = 90;
  deplacer(2);
  expect([champ.scrollLeft, champ.scrollTop]).toEqual([100, 90]);
  deplacer(1);
  expect([champ.scrollLeft, champ.scrollTop]).toEqual([80, 80]);
  expect(jouer).not.toHaveBeenCalled();
  pointer('pointerdown', plateau, centre(1, 1, dimensions));
  scene.fermer();
  pointer('pointerup', document.body, centre(3, 3, dimensions), 0);
  window.dispatchEvent(new Event('resize'));
  expect(jouer).toHaveBeenCalledTimes(1);
  expect(champ.scrollLeft).toBe(80);
});

it('au placement, le vide glisse le plateau de tout bouton, un pion se prend sans le glisser', () => {
  const pion: PionDuPlacement = { id: 'a', nom: 'Anna', camp: 'groupe', sien: 'groupe', x: 2, y: 2, z: 0, empreinte: 1, choisi: false, portee: null, forme: null };
  const { jouer, plateau, champ } = monter(true, [pion]);
  const glisser = (cible: Element, [x, y]: readonly [number, number]) => {
    const [cx, cy] = [x + 300, y - 120];
    cible.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, buttons: 1, clientX: cx, clientY: cy }));
    cible.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 2, buttons: 1, clientX: cx + 20, clientY: cy + 10 }));
    cible.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2, clientX: cx + 20, clientY: cy + 10 }));
  };
  champ.scrollLeft = 100;
  champ.scrollTop = 90;
  glisser(plateau.querySelector('.pion .corps')!, centre(2, 2, dimensions));
  expect([champ.scrollLeft, champ.scrollTop]).toEqual([100, 90]);
  expect(jouer.mock.calls.map(([j]) => j.edition.geste)).toEqual(['appui', 'glisse', 'relache']);
  glisser(plateau, centre(4, 8, dimensions));
  expect([champ.scrollLeft, champ.scrollTop]).toEqual([80, 80]);
  expect(jouer).toHaveBeenCalledTimes(3);
});

it('au placement, prendre un pion d’une autre couche y mène d’abord la session', () => {
  const { jouer, plateau } = monter(true, [{ id: 'a', nom: 'Anna', camp: 'groupe', sien: 'groupe', x: 2, y: 2, z: 1, empreinte: 1, choisi: false, portee: null, forme: null }], 2);
  const [x, y] = centre(2, 2, dimensions);
  plateau.querySelector('.pion .corps')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2, buttons: 1, clientX: x, clientY: y }));
  expect(jouer.mock.calls.map(([j]) => j.edition)).toEqual([{ geste: 'couche', z: 1 }, expect.objectContaining({ geste: 'appui' })]);
});

it('termine une peinture annulée au dernier point connu et ignore le relâché d’un autre doigt', () => {
  const { jouer, champ } = monter();
  champ.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 4 }));
  document.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5 }));
  expect(jouer).toHaveBeenCalledTimes(1);
  document.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 4 }));
  expect(jouer).toHaveBeenLastCalledWith({ edition: { geste: 'relache', point: jouer.mock.calls[0][0].edition.point } });
});

it('projette la planche dans le repère du sol, dessus ou dessous, sans masquer les gestes ni la surcouche', () => {
  const { session, scene, plateau } = monter();
  const s = editer(editer(session, { geste: 'planche' }), { geste: 'chargement', image: { largeur: 60, hauteur: 120 } });
  const url = 'data:image/png;base64,AAAA';
  scene.rendre(s, url);
  const sol = plateau.querySelector('.plateau-sol')!;
  const image = sol.querySelector('image[data-editeur="calque"]')!;
  expect(image.getAttribute('href')).toBe(url);
  expect(image.getAttribute('transform')).toBe('matrix(180 0 0 360 0 0)');
  expect(image.getAttribute('pointer-events')).toBe('none');
  expect(image.nextElementSibling?.getAttribute('data-editeur')).toBe('surcouche');
  scene.rendre(editer(s, { geste: 'calque', reglage: { dessus: false, opacite: 0.4 } }), url);
  expect(sol.querySelector('.penombre')!.nextElementSibling).toBe(image);
  expect(image.getAttribute('opacity')).toBe('0.4');
  scene.rendre(editer(s, { geste: 'calque', reglage: { visible: false } }), url);
  expect(sol.querySelector('[data-editeur="calque"]')).toBeNull();
});

it('cadre la grille orthogonale et conserve le zoom quand la coupe passe à l’étage', () => {
  const { surface, scene, plateau, champ, jouer } = monter();
  const cour = emptyScene('cour', 6, 12);
  cour.layers.push({ ...cour.layers[0], z: 1, height: Array(72).fill(4) });
  cour.walls = [{ x: 1, y: 1, side: 'E', door: true, closed: true }];
  const projet = { id: 'test', scenes: [cour], narratif: emptyNarratif() } as ProjetDEdition;
  const session = ouvrirLEdition(projet, { duDepot: false });
  Object.defineProperties(champ, { clientWidth: { value: 500 }, clientHeight: { value: 540 } });
  scene.rendre(session);
  expect(plateau.style.transform).toContain('scale(1.5)');
  expect(champ.scrollLeft).toBe(385);
  expect(champ.scrollTop).toBe(540);
  expect(plateau.querySelectorAll('.case')).toHaveLength(72);
  expect(plateau.querySelector('[data-piece="porte-fermee"]')).toBeTruthy();
  expect(plateau.querySelector('.case')!.getAttribute('data-hauteur')).toBe('0');
  surface.querySelector<HTMLButtonElement>('[data-zoom="1"]')!.click();
  scene.rendre(editer(session, { geste: 'couche', z: 1 }));
  expect(plateau.style.transform).toContain('scale(1.875)');
  expect(plateau.querySelector('[data-piece="porte-fermee"]')).toBeNull();
  expect(plateau.querySelector('.case')!.getAttribute('data-hauteur')).toBe('4');
  pointer('pointerdown', plateau, [57, 45]);
  expect(jouer).toHaveBeenCalledWith({ edition: { geste: 'appui', point: { case: { x: 1, y: 1 }, f: { x: 1.4, y: 1 } } } });
});

it('montre l’emprise du pinceau autour de la case survolée sans peindre avant l’appui', () => {
  const { session, scene, plateau, champ, jouer } = monter();
  const hauteur = editer(session, { geste: 'outil', outil: { mode: 'hauteur', metres: 1 } });
  scene.rendre(editer(hauteur, { geste: 'pinceau', taille: 3 }));
  pointer('pointermove', plateau, [75, 105], 0);
  const cadre = plateau.querySelector('[data-pinceau="3"]')!;
  expect(['x', 'y', 'width', 'height'].map((a) => cadre.getAttribute(a))).toEqual(['30', '60', '90', '90']);
  expect(jouer).not.toHaveBeenCalled();
  champ.dispatchEvent(new PointerEvent('pointerleave'));
  expect(plateau.querySelector('[data-pinceau]')).toBeNull();
});
