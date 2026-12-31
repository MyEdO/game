// @vitest-environment jsdom
/** La page d'un jeu de campagne entre dans une ville à plan et en sort (MyEdO/game#4277) : un clic sur le symbole de la
 *  ville demande à la partie sa carte au cadre de la ville (`{ cadre }`), que la page montre au rendu, ses lieux et le
 *  geste qui en sort ; ce geste la ramène à la carte du monde. Fixture : le paquet de test du commun, ses lieux B et C
 *  réunis dans une ville à plan, le groupe au lieu A, hors d'elle, chaque lieu et chaque route à une rencontre de sa scène B, sous un tour d'un jour. Sans `Worker` (jsdom), la partie se sert sur-le-champ. */
import { describe, expect, it, vi } from 'vitest';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { entreeDeLAccueil } from './accueil.testkit';
import { explorer, pageDeCampagne } from './pageDeCampagne';
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { campagneDuPaquet } from '../../src/noyau';
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import { file } from '../../src/data/schemas/defs-scenes/paquet-de-test';
import paquetDeTest from '../../src/scenes/fixtures/paquet-de-test.json';

const DANS_LA_VILLE = new Set(['lieu-b', 'lieu-c']);
/** La rencontre que le tour exige à chaque lieu et à chaque route : celle, sans membre, que la scène B du paquet reçoit,
 *  l'adversaire à son point d'entrée. */
const RENCONTRE = { scene: { id: 'scene-de-test-b' }, encounter: 'rencontre' };
const paquet = {
  ...paquetDeTest,
  scenes: paquetDeTest.scenes.map((sc) => (sc.id === RENCONTRE.scene.id ? { ...sc, encounters: [{ id: RENCONTRE.encounter, members: [], adversaire: { id: 'arrivee' } }] } : sc)),
  worldMap: {
    ...paquetDeTest.worldMap,
    regions: [{ id: 'haute-ville', label: 'La Haute Ville', plan: { pos: { x: 70, y: 40 } } }],
    places: paquetDeTest.worldMap.places.map((l) => ({ ...l, scene: RENCONTRE.scene, ...(DANS_LA_VILLE.has(l.id) && { region: { id: 'haute-ville' } }) })),
    routes: paquetDeTest.worldMap.routes.map((r) => ({ ...r, ambush: RENCONTRE })),
  },
};
const campagne = campagneDuPaquet(paquet, file);
/** Le tour d'un jour, ses rencontres résumées, sans levée : la page montre la carte d'une partie qui a son tour. */
const partie = partieDeCampagne(campagne, { ...contenu, campagnes: [campagne], reglageDuTour: { duree: 24 * 60, rencontre: RENCONTRE.encounter, rencontres: 'resumees' } });

const joueur = { id: 'test', composition: contenu.composition, formatDuContenu: contenu.formatDuContenu };

const enScene = { barre: ['carte', 'lieu', 'nuit'] } as const;

const page = document.createElement('main');
/** Les lieux montrés, chacun une fois : son symbole et son nom sont deux groupes. */
const lieux = () => [...new Set([...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .lieu[data-lieu]')].map((g) => g.dataset.lieu!))];
/** Le geste qui sort du plan de la ville montrée, `null` sur la carte du monde. */
const sortie = () => page.querySelector<HTMLElement>('.gs-barre [data-jeu]');
/** Les lieux de la liste ouverte à gauche. MyEdO/game#7320 */
const liste = () => [...page.querySelectorAll<HTMLElement>('.panneau-a-gauche [data-resultats] button[data-domaine]')].map((b) => b.dataset.domaine!).sort();

describe('la page d’un jeu de campagne entre dans une ville à plan et en sort (MyEdO/game#4277)', () => {
  poserLEcranDeJsdom();
  it('le symbole de la ville ouvre son plan, ses seuls lieux et le geste qui en sort ; ce geste rend la carte du monde', () => {
    document.body.replaceChildren(page);
    pageDeCampagne({ partie, joueur, titre: 'Test', depart: 'lieu-a', enScene, adresse: import.meta.url })(page, null, () => 1);
    expect(page.querySelector('[data-id="salon"]'), 'une campagne au départ fixé se joue seul').toBeNull();
    page.querySelector<HTMLElement>('[data-id="observer"]')!.click();
    expect([lieux().includes('haute-ville'), lieux().some((id) => DANS_LA_VILLE.has(id)), sortie()], 'la carte du monde, la ville en un symbole').toEqual([true, false, null]);
    page.querySelector('.lieu[data-lieu="haute-ville"][data-jeu] .prise')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect([lieux().filter((id) => DANS_LA_VILLE.has(id)).sort(), lieux().includes('haute-ville'), sortie()?.textContent, JSON.parse(sortie()!.dataset.jeu!)], 'le plan de la ville').toEqual([['lieu-b', 'lieu-c'], false, 'Sortir de La Haute Ville', { type: 'changerDeCadre', args: [null] }]);
    page.querySelector<HTMLElement>('.gs-barre [data-panneau="lieux"]')!.click();
    expect(liste(), 'la liste de gauche : les lieux du plan de la ville (#7320)').toEqual(['lieu-b', 'lieu-c']);
    sortie()!.click();
    expect([lieux().includes('haute-ville'), sortie()], 'de retour sur la carte du monde').toEqual([true, null]);
  }, 60_000);
});

describe('la carte d’une campagne se garde et se reprend (#7160)', () => {
  poserLEcranDeJsdom();
  it('« Observer le monde » écrit chaque tour avec sa chronique, puis offre de les reprendre ou d’en ouvrir un neuf', () => {
    const stockage = stockageEnMemoire();
    const ouvertes: number[] = [];
    const tirerUneGraine = () => { ouvertes.push(ouvertes.length + 1); return ouvertes.length; };
    const ouvrirLaPage = () => {
      const page = document.createElement('main');
      document.body.replaceChildren(page);
      pageDeCampagne({ partie, joueur, titre: 'Test', depart: 'lieu-a', enScene, adresse: import.meta.url })(page, stockage, tirerUneGraine);
      const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
      return { $, clic: (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); }, tour: () => $('.gs-lieu p > b')?.textContent };
    };
    const premiere = ouvrirLaPage();
    premiere.clic('[data-id="observer"]');
    premiere.clic('[data-tour]');
    premiere.clic('[data-panneau="chronique"]');
    const chronique = premiere.$('.panneau-de-la-carte .gs-corps')!.textContent;
    expect([premiere.tour(), chronique?.startsWith('Tour 1')]).toEqual(['Tour 2', true]);

    const reprise = ouvrirLaPage();
    expect(reprise.$('[data-id="continuer"]'), 'un monde observé n’est pas une partie du groupe (#7541)').toBeNull();
    reprise.clic('[data-id="observer"]');
    expect(reprise.$('.monde')!.hidden, 'le choix avant la carte').toBe(true);
    reprise.clic('[data-observation="reprendre"]');
    expect(reprise.tour()).toBe('Tour 2');
    reprise.clic('[data-panneau="chronique"]');
    expect(reprise.$('.panneau-de-la-carte .gs-corps')!.textContent).toBe(chronique);

    const neuve = ouvrirLaPage();
    neuve.clic('[data-id="observer"]');
    neuve.clic('[data-accueil]');
    expect(neuve.$('[data-id="observer"]'), 'annulé, l’écran titre').not.toBeNull();
    neuve.clic('[data-id="observer"]');
    neuve.clic('[data-observation="nouvelle"]');
    expect(neuve.tour()).toBe('Tour 1');
    expect(ouvertes, 'une graine par monde neuf, aucune à la reprise').toEqual([1, 2]);
  }, 60_000);
});

describe('une visite de la ville en 3D (MyEdO/game#7254)', () => {
  poserLEcranDeJsdom();
  it('« Visiter en 3D », seule à l’écran titre, ouvre la visite ; son retour rend l’écran titre, et `?jeu` ses autres entrées', () => {
    const accueil = { scenario: 'ville', vue: '' };
    const ouvrirLaPage = () => {
      const page = document.createElement('main');
      document.body.replaceChildren(page);
      pageDeCampagne({ partie, joueur, titre: 'Test', depart: 'lieu-a', enScene, adresse: import.meta.url, survol: { accueil, arrivee: accueil, vues: ['pont'] }, seuleEntree: 'visiter' })(page, null, () => 1);
      return page;
    };
    const entrees = (page: HTMLElement) => [...page.querySelectorAll<HTMLElement>('.accueil-de-campagne [data-id]')].map((b) => b.dataset.id);
    const page = ouvrirLaPage();
    expect([entrees(page), entreeDeLAccueil(page, 'visiter')!.textContent]).toEqual([['visiter'], 'EntréeVisiter en 3D']);
    entreeDeLAccueil(page, 'visiter')!.click();
    const retour = page.querySelector<HTMLElement>('.visite-de-campagne [data-retour-carte]')!;
    expect([retour.textContent, page.querySelector<HTMLElement>('.accueil-de-campagne')!.hidden]).toEqual(['Retour au titre', true]);
    retour.click();
    expect([page.querySelector('.visite-de-campagne'), page.querySelector<HTMLElement>('.accueil-de-campagne')!.hidden, entrees(page)]).toEqual([null, false, ['visiter']]);
    expect(document.activeElement, 'le bouton reprend la main').toBe(entreeDeLAccueil(page, 'visiter'));

    history.replaceState(null, '', '?jeu');
    try {
      expect(entrees(ouvrirLaPage())).toEqual(['jouer', 'observer', 'visiter', 'reglages']);
    } finally {
      history.replaceState(null, '', location.pathname);
    }
  }, 60_000);
  it('l’Échap qui referme la fenêtre ouverte devant elle ne la quitte pas ; le suivant la quitte', () => {
    const page = document.createElement('main'), retour = vi.fn(), vie = new AbortController();
    document.body.replaceChildren(page);
    let fenetre = true;
    addEventListener('keydown', (e) => {
      if (!fenetre) return;
      fenetre = false;
      e.preventDefault();
      visite.suspendre(false);
    }, { signal: vie.signal });
    const visite = explorer(page, { scenario: 'ville', vue: '' }, retour);
    const echap = () => page.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    visite.suspendre(true);
    echap();
    expect([retour.mock.calls.length, page.querySelector<HTMLElement>('.visite-de-campagne')?.hidden]).toEqual([0, false]);
    echap();
    vie.abort();
    expect([retour.mock.calls.length, page.querySelector('.visite-de-campagne')]).toEqual([1, null]);
  });
});
