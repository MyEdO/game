// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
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

function monter() {
  const projet = { id: 'test', scenes: [emptyScene('arene', dimensions.w, dimensions.h)], narratif: emptyNarratif() } as ProjetDEdition;
  const session = ouvrirLEdition(projet, { duDepot: false });
  const surface = document.body.appendChild(document.createElement('div'));
  const jouer = vi.fn();
  const scene = monterLaSceneDEdition(surface, dessins, jouer);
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
  const { surface, session, scene, champ, plateau } = monter();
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
  expect(image.getAttribute('transform')).toBe('matrix(192 96 -384 192 384 144)');
  expect(image.getAttribute('pointer-events')).toBe('none');
  expect(image.nextElementSibling?.getAttribute('data-editeur')).toBe('surcouche');
  scene.rendre(editer(s, { geste: 'calque', reglage: { dessus: false, opacite: 0.4 } }), url);
  expect(sol.querySelector('.penombre')!.nextElementSibling).toBe(image);
  expect(image.getAttribute('opacity')).toBe('0.4');
  scene.rendre(editer(s, { geste: 'calque', reglage: { visible: false } }), url);
  expect(sol.querySelector('[data-editeur="calque"]')).toBeNull();
});
