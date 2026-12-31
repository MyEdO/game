// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import type { CalqueAffiche } from '../../src/hote/editeur/zones';
import type { Plan } from '../../src/hote/elements';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLaCarteDEdition } from './carteDEdition';
import { lieuDeTest } from '../../src/engine/lieuDeTest.testkit';

const dessins: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
const plan: Plan = {
  type: 'plan', id: 'carte/plan', unites: 100, cadre: { w: 100, h: 64 },
  emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, ecran: null, noms: null, niveaux: [1],
  points: [{ type: 'point', id: 'port', nom: 'Port', x: .5, y: .5, elements: [], ton: 'alerte' }],
  traits: [], pions: [], symbole: .02, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null,
};
const surface = document.createElement('div');
const jouer = vi.fn();
let carte: ReturnType<typeof monterLaCarteDEdition>;
function ouvrir() {
  document.body.append(surface);
  carte = monterLaCarteDEdition(surface, dessins, jouer);
  carte.rendre([plan]);
  return surface.querySelector<HTMLElement>('[data-zone="editeur.carte"]')!;
}
afterEach(() => {
  carte.fermer();
  surface.remove();
  jouer.mockClear();
});

const svg = () => surface.querySelector<SVGSVGElement>('[data-element="plan"] > svg')!;
function pointer(cible: EventTarget, type: string, x: number, y: number, pointerId = 1, button = 0) {
  cible.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button, buttons: 1, pointerId }));
}

it('joue le point continu et sa partie entière, une seule glisse par changement de case même après redessin', () => {
  const champ = ouvrir();
  svg().getBoundingClientRect = () => new DOMRect(10, 20, 1000, 640);
  pointer(champ, 'pointerdown', 135, 340);
  carte.rendre([plan]);
  svg().getBoundingClientRect = () => new DOMRect(10, 20, 1000, 640);
  pointer(champ, 'pointermove', 139, 340);
  pointer(champ, 'pointermove', 260, 340);
  pointer(document, 'pointerup', 260, 340, 2);
  pointer(document, 'pointerup', 510, 180);
  expect(jouer.mock.calls).toEqual([
    [{ edition: { geste: 'appui', point: { f: { x: 12.5, y: 50 }, case: { x: 12, y: 50 } } } }],
    [{ edition: { geste: 'glisse', point: { f: { x: 25, y: 50 }, case: { x: 25, y: 50 } } } }],
    [{ edition: { geste: 'relache', point: { f: { x: 50, y: 25 }, case: { x: 50, y: 25 } } } }],
  ]);
});

it('garde le zoom et la position, le bouton du milieu déplace le champ sans éditer', () => {
  const champ = ouvrir();
  const cadre = champ.firstElementChild as HTMLElement;
  champ.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, clientX: 120, clientY: 100 }));
  champ.scrollLeft = 100;
  champ.scrollTop = 90;
  pointer(champ, 'pointerdown', 120, 100, 1, 1);
  pointer(champ, 'pointermove', 130, 120, 1, 1);
  pointer(champ, 'pointerup', 130, 120, 1, 1);
  carte.rendre([plan]);
  expect([cadre.style.width, champ.scrollLeft, champ.scrollTop]).toEqual(['125%', 90, 70]);
  expect(jouer).not.toHaveBeenCalled();
});

it('tend la planche dans le repère du décor, à son opacité et au côté demandé', () => {
  ouvrir();
  const calque: CalqueAffiche = {
    sur: 'carte', image: 'calques/a/carte', opacite: .5, dessus: false,
    coins: [{ x: .5, y: 0 }, { x: .5, y: 1 }, { x: 0, y: 1 }, { x: 0, y: 0 }],
  };
  const url = 'data:image/png;base64,AA==';
  carte.rendre([plan], calque, url);
  const image = svg().firstElementChild!;
  expect(image.getAttribute('href')).toBe(url);
  expect(image.getAttribute('opacity')).toBe('0.5');
  expect(image.getAttribute('transform')).toBe('matrix(0 64 -50 0 50 0)');
  carte.rendre([plan], { ...calque, dessus: true }, url);
  expect(svg().lastElementChild?.getAttribute('href')).toBe(url);
  carte.rendre([plan], null);
  expect(svg().querySelector('image')).toBeNull();
});

it('sur un plan de lieu sans cadre, étire le dessin et respecte les unités et l’emprise, puis oublie le pointeur à la fermeture', () => {
  const champ = ouvrir();
  carte.rendre([{ ...plan, id: 'lieu/plan', cadre: null, emprise: { x: .25, y: .125, largeur: .5, hauteur: .5 }, unites: 800 }]);
  expect(svg().getAttribute('viewBox')).toBe('25 8 50 32');
  expect(svg().getAttribute('preserveAspectRatio')).toBe('none');
  svg().getBoundingClientRect = () => new DOMRect(0, 0, 500, 300);
  pointer(champ, 'pointerdown', 250, 150);
  carte.fermer();
  pointer(document, 'pointerup', 250, 150);
  expect(jouer.mock.calls).toEqual([[{ edition: { geste: 'appui', point: { f: { x: 400, y: 300 }, case: { x: 400, y: 300 } } } }]]);
  expect(surface.childElementCount).toBe(0);
});

it('un changement de document annule la prise du pointeur précédent', () => {
  const champ = ouvrir();
  svg().getBoundingClientRect = () => new DOMRect(10, 20, 1000, 640);
  pointer(champ, 'pointerdown', 135, 340);
  carte.rendre([]);
  pointer(document, 'pointerup', 260, 340);
  expect(jouer.mock.calls.length).toBe(1);
  expect(surface.querySelector('[data-element="plan"]')).toBeNull();
});

it('présente le titre et les distances du document sur parchemin, et garde les noms et la direction réels', () => {
  const champ = ouvrir();
  const zone: Plan = {
    ...plan,
    points: [...plan.points, { ...plan.points[0], id: 'gare', ton: 'neutre', nom: 'Gare', x: .8 }],
    traits: [{ id: 'voie', de: 'port', vers: 'gare', trace: [{ x: .5, y: .5 }, { x: .8, y: .5 }], ton: 'neutre' }],
  };
  carte.rendre([zone], null, undefined, { titre: 'Vue <du port>', routes: [{ id: 'voie', km: 35, from: { id: 'gare' } }] });
  expect(champ.closest('.parchemin')?.querySelector('[data-primitive="titre"]')?.textContent).toBe('Vue <du port>');
  expect(champ.querySelector('.rose-des-vents text')?.textContent).toBe('N');
  expect(svg().querySelector('.distance-du-plan text')?.textContent).toBe('35 km ←');
  expect(svg().querySelectorAll('.halo-du-lieu').length).toBe(1);
  expect(svg().querySelectorAll('.cartouche-du-plan').length).toBe(3);
  carte.rendre([zone]);
  expect(champ.querySelector('.titre-de-la-carte')).toBeNull();
  expect(svg().querySelector('.distance-du-plan')).toBeNull();
});

it('le bout d’une route qui sort du plan y est sa flèche de sortie, large d’un symbole, sa pointe sur le bord, tout entière dans le cadre (#7024)', () => {
  ouvrir();
  carte.rendre([{ ...plan, points: [...plan.points, { type: 'point', id: 'skeggi', nom: 'Skeggi', x: 1, y: .5, elements: [], ton: 'neutre', sortie: { dx: 1, dy: 0, lieu: lieuDeTest('skeggi') } }] }]);
  const bout = svg().querySelector('g[data-id="skeggi"]')!;
  const trait = ['x1', 'y1', 'x2', 'y2'].map((a) => Number(bout.querySelector('.sortie line')!.getAttribute(a)));
  const pointe = bout.querySelector('.sortie path')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number);
  const sommets = [...trait, ...pointe].flatMap((v, i, t) => (i % 2 ? [] : [[v, t[i + 1]!] as const]));
  expect([bout.querySelector('use, circle:not([class])'), trait, pointe.slice(0, 2), sommets.filter(([x, y]) => x < 0 || x > 100 || y < 0 || y > 64)])
    .toEqual([null, [98, 32, 100, 32], [100, 32], []]);
});

it('dessine chaque route par sa trace, ses sommets du milieu compris, et pose sa distance au milieu du tronçon médian (#7300)', () => {
  ouvrir();
  const zone: Plan = {
    ...plan,
    points: [{ ...plan.points[0], x: .2, y: .2 }, { ...plan.points[0], id: 'gare', ton: 'neutre', nom: 'Gare', x: .8, y: .2 }],
    traits: [{ id: 'voie', de: 'port', vers: 'gare', trace: [{ x: .2, y: .2 }, { x: .5, y: .8 }, { x: .8, y: .2 }], ton: 'neutre' }],
  };
  carte.rendre([zone], null, undefined, { routes: [{ id: 'voie', km: 35 }] });
  const cartouche = svg().querySelector('.distance-du-plan text')!;
  expect([svg().querySelector('polyline[data-id="voie"]')!.getAttribute('points'), ['x', 'y'].map((a) => Math.round(Number(cartouche.getAttribute(a)) * 100) / 100)])
    .toEqual(['20,12.8 50,51.2 80,12.8', [67.6, 34.22]]);
});
