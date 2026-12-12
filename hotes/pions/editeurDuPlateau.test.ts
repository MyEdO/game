// @vitest-environment jsdom
/** L'éditeur du plateau des pions (MyEdO/game#6548) joue la session d'édition par la porte du pont : l'appui sur une
 *  case levée y pose l'entité et son repère à sa place, l'appui sur un décor vise la case du décor, le glissé déplace
 *  la sélection d'un seul geste par case et se relâche même hors du plateau, un identifiant déjà porté se refuse, dit,
 *  la session inchangée, et un formulaire incomplet se tait comme dans l'éditeur Godot ; la page reçoit la session dès
 *  l'ouverture et joue par `jouer` la même porte que les boutons, son refus dit comme le leur (MyEdO/game#6549). */
import { afterEach, describe, expect, it } from 'vitest';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition, sceneEditee, type Scene, type SessionDEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { catalogueAvec } from '../../src/data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest } from '../../src/noyau/monde/sceneCatalogue.testkit';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLEditeurDuPlateau } from './editeurDuPlateau';
import { pointer, poserLePointeurDeJsdom } from './editeurDuPlateau.testkit';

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

poserLePointeurDeJsdom();
afterEach(() => document.body.replaceChildren());

/** L'éditeur monté sur `depart`, chaque session retenue gardée. */
function monte(depart: SessionDEdition) {
  const racine = document.body.appendChild(document.createElement('div'));
  const editees: SessionDEdition[] = [];
  const { jouer } = monterLEditeurDuPlateau(racine, depart, { dessins: DESSINS, quandEdite: (s) => editees.push(s) });
  const derniere = () => editees[editees.length - 1];
  return { racine, editees, derniere, pointer, jouer };
}

const centre = (x: number, y: number): [number, number] => [(x + 0.5) * 30, (y + 0.5) * 30];

describe('l’éditeur du plateau des pions (#6548)', () => {
  it('conserve le plateau au changement d’outil et remplace la surface au changement de document (#6789)', () => {
    const racine = document.body.appendChild(document.createElement('div'));
    const editeur = monterLEditeurDuPlateau(racine, ouverte(), { dessins: DESSINS, quandEdite: () => {} });
    const presser = (id: string) => racine.querySelector<HTMLButtonElement>(`[data-id="${id}"]`)!.click();
    const plateau = racine.querySelector<HTMLElement>('.plateau')!;
    expect(parseFloat(plateau.style.width)).toBeGreaterThan(0);
    expect(parseFloat(plateau.style.height)).toBeGreaterThan(0);
    const volet = () => racine.querySelector<HTMLElement>('[data-volet]:not([hidden])')?.dataset.volet;
    const ouvrir = (cle: string) => racine.querySelector<HTMLButtonElement>(`.volets-d-edition [data-k="${cle}"]`)!.click();
    expect(volet()).toBe('scenes');
    const inspecteur = racine.querySelector('.edition-inspecteur')!;
    ouvrir('outil');
    expect(inspecteur.isConnected).toBe(true);
    expect(volet()).toBe('outil');
    presser('outil/tile');
    expect(volet()).toBe('outil');
    expect(racine.querySelector('.plateau')).toBe(plateau);
    presser('document/carte');
    expect(plateau.isConnected).toBe(false);
    expect(racine.querySelector('.carte-d-edition')).toBeTruthy();
    presser('document/scene');
    expect(volet()).toBe('outil');
    ouvrir('scenes');
    expect(volet()).toBe('scenes');
    expect(racine.querySelector('.plateau')).toBeTruthy();
    editeur.fermer();
    expect(racine.childElementCount).toBe(0);
  });

  it('au placement une fiche absente garde son repère nommé et le départ reste distinct', () => {
    const plateau = scenes();
    plateau[0].entities.push(
      { id: 'brouillon', kind: 'personnage', label: 'Inconnu', pos: { x: 1, y: 1 } },
      { id: 'depart', kind: 'heroStart', pos: { x: 2, y: 3 } },
    );
    const depart = ouvrirLEdition({ scenes: plateau, narratif: emptyNarratif() } as ProjetDEdition,
      { duDepot: false, placementDePersonnages: true }, CATALOGUE);
    const { racine } = monte(depart);
    const repere = racine.querySelector('[data-repere="brouillon"]')!;
    expect(repere.querySelector('circle')).not.toBeNull();
    expect(repere.querySelector('text')?.textContent).toBe('Inconnu');
    expect(repere.querySelector('.figurine')).toBeNull();
    expect(racine.querySelector('[data-repere="depart"] > circle')).not.toBeNull();
  });

  it('l’appui sur une case levée y pose l’entité, et son repère se dessine à sa place', () => {
    const { racine, derniere, pointer } = monte(editer(ouverte(), { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: FICHE } }));
    const caseLevee = racine.querySelector('.case[data-cle="2,1"]')!;
    const leve = Number(caseLevee.getAttribute('data-hauteur'));
    expect(leve, 'la case est levée').toBeGreaterThan(0);
    const [cx, cy] = centre(2, 1);
    pointer('pointerdown', caseLevee, [cx, cy]);
    pointer('pointerup', caseLevee, [cx, cy], 0);
    const posee = sceneEditee(derniere()).entities.find((e) => e.kind === 'personnage' && e.id !== 'garde')!;
    expect(posee.pos).toEqual({ x: 2, y: 1 });
    expect(racine.querySelector(`[data-repere="${posee.id}"]`)!.getAttribute('transform')).toBe(`translate(${cx},${cy})`);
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
    const { racine, editees } = monte(depart);
    const form = racine.querySelector<HTMLFormElement>('form[data-verbe="identifier"]')!;
    form.querySelector('input')!.value = 'autre';
    form.querySelector<HTMLElement>('[data-a="formulaire"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(editees, 'l’ouverture seule').toEqual([depart]);
    expect(racine.querySelector('[data-id="refus"] .glose.avertissement')!.textContent).toContain('autre');
  });

  it('un formulaire incomplet se refuse sans rien dire, la session inchangée', () => {
    const depart = ouverte();
    const { racine, editees } = monte(depart);
    const form = racine.querySelector<HTMLFormElement>('form[data-verbe="drapeau"]')!;
    form.querySelector('input')!.value = '';
    form.querySelector<HTMLElement>('[data-a="formulaire"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(editees, 'l’ouverture seule').toEqual([depart]);
    expect(racine.querySelector('[data-id="refus"]')).toBeNull();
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
    expect(racine.querySelector('[data-id="refus"] .glose.avertissement')!.textContent).toBe('Pointez une case de cette couche');
    pointer('pointerdown', racine.querySelector('.case[data-cle="3,2"]')!, centre(3, 2));
    pointer('pointerup', racine.querySelector('.case[data-cle="3,2"]')!, centre(3, 2), 0);
    jouer({ edition: { geste: 'coller', entite: venue } });
    expect(racine.querySelector('[data-id="refus"]'), 'le refus effacé').toBeNull();
    const posee = sceneEditee(derniere()).entities.find((e) => e.label === 'Venu')!;
    expect(posee.pos).toEqual({ x: 3, y: 2 });
    expect(racine.querySelector(`[data-repere="${posee.id}"]`), 'son repère dessiné').not.toBeNull();
  });
});
