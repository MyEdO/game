// @vitest-environment jsdom
/** L'éditeur du plateau des pions (MyEdO/game#6548) joue la session d'édition par la porte du pont : l'appui sur une
 *  case levée y pose l'entité et son repère à sa place, l'appui sur un décor vise la case du décor, le glissé déplace
 *  la sélection d'un seul geste par case et se relâche même hors du plateau, un identifiant déjà porté se refuse, dit,
 *  la session inchangée, et un formulaire incomplet se tait comme dans l'éditeur Godot ; la page reçoit la session dès
 *  l'ouverture et joue par `jouer` la même porte que les boutons, son refus dit comme le leur (MyEdO/game#6549). */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition, sceneEditee, type Scene, type SessionDEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { catalogueAvec } from '../../src/data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest } from '../../src/noyau/monde/sceneCatalogue.testkit';
import { tileCenter } from '../../src/geometry/iso';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLEditeurDuPlateau } from './editeurDuPlateau';

/** La fiche de personnage que la suite déclare. */
const FICHE = 'fiche-de-l-editeur-du-plateau';
const fiche: NonNullable<LivreDeTest['creatures.json']>[number] = {
  id: FICHE, type: 'creatures', label: FICHE, source: { book: 'LDB', page: 1 }, title: null, folder: null,
  char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
};
/** Le seul décor du catalogue de la suite : une boîte. */
const CAISSE = decorBoiteDeTest('abreuvoir');
const CATALOGUE = catalogueDeTest({ ...livreDe(catalogueAvec({ 'creatures.json': [fiche] })), 'props.json': [CAISSE] });

const [W, H] = [6, 5];
/** La scène de la suite : la case (2, 1) levée, une caisse en (4, 3), un personnage en (1, 3) ; et une autre scène. */
function scenes(): Scene[] {
  const scene = emptyScene('atelier', W, H, CATALOGUE);
  scene.layers[0].height = Array.from({ length: W * H }, (_, i) => (i === 1 * W + 2 ? 2 : 0));
  scene.entities = [
    { id: 'caisse', kind: 'prop', pos: { x: 4, y: 3 }, decor: { id: CAISSE.id } },
    { id: 'garde', kind: 'personnage', pos: { x: 1, y: 3 }, creature: { id: FICHE } },
  ];
  return [scene, emptyScene('autre', W, H, CATALOGUE)];
}
const ouverte = (): SessionDEdition => ouvrirLEdition({ scenes: scenes(), narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false }, CATALOGUE);

const DESSINS: DessinsDeLHote = {
  icone: () => ({ svg: '' }),
  fond: () => '<svg></svg>',
  paysage: () => '<svg></svg>',
  portrait: () => '<i></i>',
  motifs: { largeur: 100, hauteur: 100, dessins: {} },
  decor: { largeur: 100, hauteur: 64 },
};

/** Le décalage de l'écran au plateau : la matrice d'écran du sol du plateau, inversée, le translate de tant. */
const [DX, DY] = [-300, 120];
class PointDeTest {
  constructor(readonly x: number, readonly y: number) {}
  matrixTransform(m: { a: number; b: number; c: number; d: number; e: number; f: number }) {
    return new PointDeTest(m.a * this.x + m.c * this.y + m.e, m.b * this.x + m.d * this.y + m.f);
  }
}
beforeAll(() => {
  vi.stubGlobal('DOMPoint', PointDeTest);
  (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => ({ inverse: () => ({ a: 1, b: 0, c: 0, d: 1, e: DX, f: DY }) });
});
afterEach(() => document.body.replaceChildren());
afterAll(() => {
  vi.unstubAllGlobals();
  delete (SVGElement.prototype as unknown as { getScreenCTM?: unknown }).getScreenCTM;
});

/** L'éditeur monté sur `depart`, chaque session retenue gardée. */
function monte(depart: SessionDEdition, zones: Parameters<typeof monterLEditeurDuPlateau>[2]['zones'] = []) {
  const racine = document.body.appendChild(document.createElement('div'));
  const editees: SessionDEdition[] = [];
  const { jouer } = monterLEditeurDuPlateau(racine, depart, { zones, dessins: DESSINS, quandEdite: (s) => editees.push(s) });
  const derniere = () => editees[editees.length - 1];
  /** Le pointeur `type` sur `cible` au point (px, py) du plateau. */
  const pointer = (type: string, cible: Element, [px, py]: readonly [number, number], buttons = 1) =>
    cible.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, buttons, clientX: px - DX, clientY: py - DY }));
  return { racine, editees, derniere, pointer, jouer };
}

/** La levée en pixels d'un élément du plateau : le `translate` vertical de son groupe levé. */
const leveeDe = (el: Element) => -Number(/translate\(0,(-?[\d.]+)\)/.exec(el.closest('.levee')?.getAttribute('transform') ?? 'translate(0,0)')![1]);
const centre = (x: number, y: number): [number, number] => { const c = tileCenter(x, y, { w: W, h: H }); return [c.cx, c.cy]; };

describe('l’éditeur du plateau des pions (#6548)', () => {
  it('l’appui sur une case levée y pose l’entité, et son repère se dessine à sa place', () => {
    const { racine, derniere, pointer } = monte(editer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: FICHE } }));
    const losange = racine.querySelector('.case[data-cle="2,1"]')!;
    const leve = leveeDe(losange);
    expect(leve, 'la case est levée').toBeGreaterThan(0);
    const [cx, cy] = centre(2, 1);
    pointer('pointerdown', losange, [cx, cy - leve]);
    pointer('pointerup', losange, [cx, cy - leve], 0);
    const posee = sceneEditee(derniere()).entities.find((e) => e.kind === 'personnage' && e.id !== 'garde')!;
    expect(posee.pos).toEqual({ x: 2, y: 1 });
    expect(racine.querySelector(`[data-repere="${posee.id}"]`)!.getAttribute('transform')).toBe(`translate(${cx},${cy - leve})`);
  });

  it('l’appui sur un décor vise la case du décor, où qu’on touche son dessin', () => {
    const { racine, derniere, pointer } = monte(ouverte());
    pointer('pointerdown', racine.querySelector('g.decor[data-cle="caisse"]')!, centre(4, 0));
    expect(derniere().sel).toEqual({ type: 'entity', id: 'caisse' });
  });

  it('le glissé de la sélection la déplace, un seul geste par case neuve', () => {
    const { racine, editees, derniere, pointer } = monte(ouverte());
    const sur = (x: number, y: number) => racine.querySelector(`.case[data-cle="${x},${y}"]`)!;
    pointer('pointerdown', sur(1, 3), centre(1, 3));
    pointer('pointermove', sur(1, 3), centre(1, 3));
    pointer('pointermove', sur(2, 3), centre(2, 3));
    pointer('pointermove', sur(2, 3), [centre(2, 3)[0] + 3, centre(2, 3)[1]]);
    pointer('pointerup', sur(2, 3), centre(2, 3), 0);
    expect(sceneEditee(derniere()).entities.find((e) => e.id === 'garde')!.pos).toEqual({ x: 2, y: 3 });
    expect(editees.length, 'l’ouverture, appui, un glissé, relâché').toBe(4);
  });

  it('identifier la scène d’un identifiant déjà porté se refuse, dit, la session inchangée', () => {
    const depart = ouverte();
    const { racine, editees } = monte(depart, ['editeur.inspecteur']);
    const form = racine.querySelector<HTMLFormElement>('form[data-verbe="identifier"]')!;
    form.querySelector('input')!.value = 'autre';
    form.querySelector<HTMLElement>('[data-a="formulaire"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(editees, 'l’ouverture seule').toEqual([depart]);
    expect(racine.querySelector('[data-editeur="refus"] .glose.avertissement')!.textContent).toContain('autre');
  });

  it('un formulaire incomplet se refuse sans rien dire, la session inchangée', () => {
    const depart = ouverte();
    const { racine, editees } = monte(depart, ['editeur.inspecteur']);
    const form = racine.querySelector<HTMLFormElement>('form[data-verbe="drapeau"]')!;
    form.querySelector('input')!.value = '';
    form.querySelector<HTMLElement>('[data-a="formulaire"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(editees, 'l’ouverture seule').toEqual([depart]);
    expect(racine.querySelector('[data-editeur="refus"]')!.innerHTML).toBe('');
  });

  it('le glissé relâché hors du plateau clôt le geste et redessine le décor déplacé', () => {
    const { racine, derniere, pointer } = monte(ouverte());
    const avant = racine.querySelector('g.decor[data-cle="caisse"]')!.outerHTML;
    pointer('pointerdown', racine.querySelector('g.decor[data-cle="caisse"]')!, centre(4, 3));
    pointer('pointermove', racine.querySelector('.case[data-cle="1,1"]')!, centre(1, 1));
    pointer('pointerup', document.body, centre(1, 1), 0);
    expect(derniere().geste).toBeNull();
    expect(sceneEditee(derniere()).entities.find((e) => e.id === 'caisse')!.pos).toEqual({ x: 1, y: 1 });
    expect(racine.querySelector('g.decor[data-cle="caisse"]')!.outerHTML).not.toBe(avant);
  });

  it('la page reçoit la session à l’ouverture, puis joue par `jouer` la porte des boutons : refusée, dite comme eux ; retenue, rendue', () => {
    const depart = ouverte();
    const { racine, editees, derniere, pointer, jouer } = monte(depart);
    expect(editees, 'l’ouverture').toEqual([depart]);
    const venue = { id: 'pnj-venu', kind: 'personnage', label: 'Venu', creature: { id: FICHE }, pos: { x: 0, y: 0 } };
    jouer({ edition: { geste: 'coller', entite: venue } });
    expect(editees, 'sans case pointée, rien de retenu').toEqual([depart]);
    expect(racine.querySelector('[data-editeur="refus"] .glose.avertissement')!.textContent).toBe('Pointez une case de cette couche');
    pointer('pointerdown', racine.querySelector('.case[data-cle="3,2"]')!, centre(3, 2));
    pointer('pointerup', racine.querySelector('.case[data-cle="3,2"]')!, centre(3, 2), 0);
    jouer({ edition: { geste: 'coller', entite: venue } });
    expect(racine.querySelector('[data-editeur="refus"]')!.innerHTML, 'le refus effacé').toBe('');
    const posee = sceneEditee(derniere()).entities.find((e) => e.label === 'Venu')!;
    expect(posee.pos).toEqual({ x: 3, y: 2 });
    expect(racine.querySelector(`[data-repere="${posee.id}"]`), 'son repère dessiné').not.toBeNull();
  });
});
