// @vitest-environment jsdom
/** L'écran de la grande scène (`monterLEcranDeScene`, MyEdO/game#7827) : le groupe marche le long de son chemin, ce qui
 *  l'attend s'ouvre à son arrivée, ses sorties se pressent. Scène et carte CONSTRUITES. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { engage } from '../../src/noyau/creation/engagement.testkit';
import { lieuDeTest } from '../../src/engine/lieuDeTest.testkit';
import { emptyNarratif } from '../../src/noyau/monde/campaignNarratif';
import type { WorldMap } from '../../src/noyau/worldMap';
import { enScene } from '../../src/hote/enScene';
import * as figurinesEnVue from '../../src/hote/figurinesEnVue';
import type { VueDeLaCompagnie } from '../kit/compagnieDeScene';
import type { VueDeLaGrandeScene } from '../kit/grandeScene';
import { monterLEcranDeScene } from './ecranDeScene';
import { dessinsDeLaPage } from './page';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';
import type { Scene } from '../../src/noyau/monde/scene';

type Porteur = VueDeLaGrandeScene['scene']['porteurs'][number];

const [PORT, RUINE] = ['port-a-l-ecran', 'ruine-a-l-ecran'].map((id) => lieuDeTest(id));
const CARTE = {
  id: 'carte', label: 'Carte',
  places: [
    { id: PORT, label: 'Le Port', pos: { x: 0, y: 0 }, scene: { id: 'port' } },
    { id: RUINE, label: 'La Ruine', pos: { x: 50, y: 0 }, scene: { id: 'ruine' } },
  ],
  routes: [{ id: 'piste', a: { id: PORT }, b: { id: RUINE }, km: 60, modes: ['pied'] }],
} as unknown as WorldMap;

poserLEcranDeJsdom();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] });
  vi.stubGlobal('Worker', class {});
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});
afterEach(() => {
  for (const el of document.querySelectorAll<HTMLElement>('.grande-scene')) el.hidden = true;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** L'écran monté sur un groupe de deux héros au port, montré une première fois si `montre`, le port bâti de `bati` ; `montrer` le montre à la case `x`, au bout
 *  du chemin qui y mène, sa scène dite par `scene`. */
function aLEcran(montre = true, bati: Partial<Scene> = {}) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4 } });
  const port = { ...emptyScene('port', 12, 12), zoneJouable: { x: 1, y: 1, w: 10, h: 10 }, ...bati };
  port.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 5 } });
  banc.getState().chargerLeProjet({ scenes: [port, emptyScene('ruine', 6, 6)], entryId: 'port', worldMap: CARTE, narratif: emptyNarratif(), projet: null });
  for (const id of ['h1', 'h2']) banc.getState().recruterLeHeros(engage(id));
  banc.setState({ partyPos: { x: 2, y: 5 } });
  const racine = document.createElement('div');
  document.body.replaceChildren(racine);
  const clics: unknown[] = [], vie = new AbortController();
  const etat = () => banc.getState() as never;
  const ecran = monterLEcranDeScene(racine, dessinsDeLaPage(etat), { cliquer: (cible, id) => clics.push([cible, id]), vie: vie.signal });
  const montrer = (x: number, scene: Partial<VueDeLaGrandeScene['scene']> = {}, fenetre = false) => {
    const de = banc.getState().partyPos.x;
    banc.setState({ partyPos: { x, y: 5 } });
    const chemin = Array.from({ length: Math.abs(x - de) + 1 }, (_, i) => ({ x: de + i * Math.sign(x - de), y: 5, z: 0 }));
    ecran.montrer(etat(), { scene: { ...enScene(etat())!, ...scene }, equipe: enScene(etat())!.equipe.map((m) => ({ ...m, attrs: '' })), pied: [], mener: null, fenetre, nouvelles: [], trouvaille: null, fouille: null, refus: null, chapitre: null, metier: null, choix: null, bourse: null }, chemin);
  };
  if (montre) montrer(2);
  const meneur = () => { const el = racine.querySelector<HTMLElement>('.pion.camp-groupe')!; return [parseFloat(el.style.left), el.classList.contains('marche')] as const; };
  return { racine, ecran, montrer, meneur, clics, quitter: () => vie.abort() };
}

it('l’écran quitté ne garde ni minuteur ni image en attente, marche comprise (refs #7930)', () => {
  const { montrer, meneur, quitter } = aLEcran();
  montrer(8);
  expect(meneur()[1], 'témoin : la marche est en cours').toBe(true);
  const enAttente = vi.getTimerCount();
  quitter();
  expect(enAttente - vi.getTimerCount(), 'l’image de la marche et la vue à redessiner ; jsdom a les siens').toBe(2);
});

it('le meneur gagne sa case pas après pas, son compagnon avec lui, puis ce qui attend son arrivée se joue', () => {
  const { racine, ecran, montrer, meneur } = aLEcran();
  const [depart] = meneur();
  montrer(8);
  let arrive = 0;
  ecran.aLArrivee(() => { arrive += 1; });
  expect(meneur()).toEqual([depart, true]);
  expect(racine.querySelectorAll('.pion.marche'), 'son compagnon aussi').toHaveLength(2);
  vi.advanceTimersByTime(500);
  const [enRoute] = meneur();
  expect([enRoute > depart, arrive]).toEqual([true, 0]);
  vi.advanceTimersByTime(3000);
  const [arrivee, marche] = meneur();
  expect([arrivee > enRoute, marche, arrive]).toEqual([true, false, 1]);
});

it('qui se tient là d’une autre compagnie garde sa case quand le groupe marche (MyEdO/game#7875)', () => {
  const { plateauEnVue } = figurinesEnVue;
  vi.spyOn(figurinesEnVue, 'plateauEnVue').mockImplementation((etat) => plateauEnVue(etat).flatMap((c, i) => (i ? [c] : [c, { ...c, id: 'recrue', pos: [9, 9, 0] }])));
  const { racine, montrer } = aLEcran();
  montrer(8);
  expect([...racine.querySelectorAll<HTMLElement>('.pion.marche')].map((el) => el.dataset.id)).toEqual(['h1', 'h2']);
});

it('un autre geste en chemin repart de là où l’on en est, et ce qu’attendait la première arrivée ne se joue pas', () => {
  const { ecran, montrer, meneur } = aLEcran();
  montrer(8);
  let arrive = 0;
  ecran.aLArrivee(() => { arrive += 1; });
  vi.advanceTimersByTime(400);
  const [enRoute] = meneur();
  montrer(4);
  expect(meneur()).toEqual([enRoute, true]);
  vi.advanceTimersByTime(4000);
  expect([meneur()[1], arrive]).toEqual([false, 0]);
});

it('la conversation s’ouvre à l’arrivée ; une touche y mène d’un coup', () => {
  const { racine, montrer, meneur } = aLEcran();
  montrer(8, { conversation: { orateur: null, replique: 'Halte.', reponses: [] } });
  vi.advanceTimersByTime(300);
  expect(racine.querySelector('.gs-conversation')).toBeNull();
  dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }));
  expect([racine.querySelector('.gs-replique')?.textContent, meneur()[1]]).toEqual(['Halte.', false]);
});

it('sous une demande de mouvement réduit, le groupe est à sa case sur-le-champ', () => {
  const { montrer, meneur } = aLEcran();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  montrer(8);
  expect(meneur()[1]).toBe(false);
});

it('une sortie porte le nom de son lieu, son voyage et le départ qu’elle joue', () => {
  const { racine } = aLEcran();
  const [sortie, ...autres] = racine.querySelectorAll<HTMLElement>('.gs-sortie');
  expect(autres).toEqual([]);
  expect([sortie.querySelector('b')!.textContent, sortie.dataset.partir, sortie.querySelector('small') !== null]).toEqual(['La Ruine', RUINE, true]);
  expect(racine.querySelectorAll('.gs-seuil')).toHaveLength(1);
});

it.each([860, 519])('les sorties se tiennent au-dessus de la frise du groupe et des gestes du lieu, à l’écart l’une de l’autre, les gestes commençant à %i (MyEdO/game#7875, MyEdO/game#7801)', (haut) => {
  const FRISE = new DOMRect(44, 640, 956, 400), LIEU = new DOMRect(1040, haut, 840, 1040 - haut);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1920);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(1080);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(240);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return this.matches('.gs-equipe > *') ? FRISE : this.matches('.gs-lieu') ? LIEU : new DOMRect();
  });
  const { racine, montrer } = aLEcran();
  racine.style.fontSize = '21px';
  const porte = (x: number, y: number): Porteur => ({ id: `porte-${x}-${y}`, nom: 'Porte', role: 'Entrer', personne: false, cle: false, pos: { x, y, z: 0 }, cases: [{ x, y }], jeu: { type: 'fenetreFermer', args: ['carte'] } });
  montrer(2, { porteurs: [[0, 11], [1, 11], [2, 11], [11, 11], [11, 10]].map(([x, y]) => porte(x, y)) });
  const places = [...racine.querySelectorAll<HTMLElement>('.gs-sortie')].map((e) => /translate\((.+)px, (.+)px\) translate/.exec(e.style.transform)!.slice(1).map(Number));
  const sur = ({ left, right }: typeof FRISE) => places.filter(([x]) => x + 120 > left && x - 120 < right);
  expect(sur(FRISE).length, 'témoin : des sorties au-dessus de la frise').toBeGreaterThan(1);
  for (const pied of [FRISE, LIEU]) for (const [, y] of sur(pied)) expect(y).toBeLessThan(pied.top - 25);
  for (const [i, [x, y]] of places.entries()) for (const [a, b] of places.slice(i + 1)) expect(Math.abs(a - x) >= 240 || Math.abs(b - y) >= 50, `${x},${y} et ${a},${b}`).toBe(true);
  vi.restoreAllMocks();
});

it('au téléphone, le groupe se tient au-dessus des gestes du lieu, si haut qu’ils montent (MyEdO/game#7801)', () => {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(844);
  const auPlateau = (lieu: { y: number; h: number }) => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.matches('.gs-lieu') ? new DOMRect(13, lieu.y, 369, lieu.h) : new DOMRect(0, 0, 0, 0);
    });
    const { racine } = aLEcran();
    const pion = racine.querySelector<HTMLElement>('.pion.camp-groupe')!, plateau = pion.closest<HTMLElement>('[style*="scale"]')!;
    const [, y, k] = /translate\(.+px, (.+)px\) scale\((.+)\)/.exec(plateau.style.transform)!.map(Number);
    return y + parseFloat(pion.style.top) * k;
  };
  const [bas, haut] = [auPlateau({ y: 700, h: 100 }), auPlateau({ y: 353, h: 396 })];
  expect(haut).toBeLessThan(353);
  expect(bas).toBeGreaterThan(haut);
});
it('une sortie neuve naît à sa place ; la même, redessinée, part d’où elle était', () => {
  const mesurees: [transform: string, transition: string][] = [];
  const { racine, montrer } = aLEcran();
  const sortie = () => racine.querySelector<HTMLElement>('.gs-sortie')!;
  const [premiere, place] = [sortie(), sortie().style.transform];
  expect([place, premiere.style.transition]).toEqual([expect.stringContaining('translate'), 'none']);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (this.matches('.gs-sortie')) mesurees.push([this.style.transform, this.style.transition]);
    return 0;
  });
  montrer(2);
  expect(sortie()).not.toBe(premiere);
  expect([mesurees[0], sortie().style.transition]).toEqual([[place, ''], '']);
  vi.restoreAllMocks();
});

it('une porte se presse à son nom, sans marcher jusqu’à elle ; une fenêtre ouverte la retire avec les sorties', () => {
  const { racine, montrer, clics } = aLEcran();
  const porte: Porteur = { id: 'porte', nom: 'L’Atelier', role: 'Entrer', personne: false, cle: true, pos: { x: 5, y: 2, z: 0 }, cases: [{ x: 5, y: 2 }], jeu: { type: 'fenetreFermer', args: ['carte'] } };
  montrer(2, { porteurs: [porte] });
  const bouton = racine.querySelector<HTMLElement>('.gs-sortie.porte')!;
  expect([bouton.querySelector('b')!.textContent, bouton.querySelector('small')!.textContent, bouton.classList.contains('cle')]).toEqual(['L’Atelier', 'Entrer', true]);
  bouton.click();
  expect(clics).toEqual([[porte.pos, 'porte']]);
  montrer(2, { porteurs: [porte] }, true);
  expect(racine.querySelectorAll('.gs-sortie')).toHaveLength(0);
});

it('la porte fermée toute proche s’offre au clic, sans déplacer le groupe ; loin d’elle, en conversation ou sous une fenêtre, elle se tait', () => {
  const piece: Partial<Scene> = {
    effectZones: [{ id: 'piece', label: 'Pièce', presentation: 'interior', area: { kind: 'rect', x: 1, y: 5, w: 10, h: 6 } }],
    walls: [{ x: 2, y: 5, side: 'N', door: true, closed: true }, { x: 9, y: 5, side: 'N', door: true }],
  };
  const { racine, montrer, clics } = aLEcran(true, piece);
  const portes = () => [...racine.querySelectorAll<HTMLElement>('.pions > .gestes-d-arete [data-jeu]')].map((el) => (JSON.parse(el.dataset.jeu!) as { type: string }).type);
  expect(portes()).toEqual(['actionnerLaPorte']);
  racine.querySelector<HTMLElement>('.gestes-d-arete [data-jeu]')!.click();
  expect(clics, 'le champ ne prend pas ce clic').toEqual([]);
  montrer(2, {}, true);
  expect(portes()).toEqual([]);
  montrer(2, { conversation: { orateur: null, replique: 'Halte.', reponses: [] } });
  expect(portes()).toEqual([]);
  montrer(8);
  vi.advanceTimersByTime(20_000);
  expect(portes()).toEqual([]);
});

it('un doigt lit d’abord le nom de ce qu’il touche, puis agit ; ce qui est tout près, l’objectif et l’outil « Noms » le disent d’emblée', () => {
  const { racine, montrer, clics } = aLEcran();
  expect(racine.classList.contains('noms'), 'à l’ouverture, la scène seule').toBe(false);
  const porte = (id: string, x: number, cle = false): Porteur => ({ id, nom: id, role: 'Entrer', personne: false, cle, pos: { x, y: 5, z: 0 }, cases: [{ x, y: 5 }], jeu: { type: 'fenetreFermer', args: ['carte'] } });
  montrer(2, { porteurs: [porte('loin', 11), porte('pres', 3), porte('but', 12, true)] });
  const bouton = (id: string) => racine.querySelector<HTMLElement>(`.gs-sortie[data-id="${id}"]`)!;
  const toucher = (id: string) => {
    dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch' }));
    bouton(id).click();
    return clics.length;
  };
  expect([toucher('loin'), bouton('loin').classList.contains('vise'), toucher('loin'), toucher('pres'), toucher('but')]).toEqual([0, true, 1, 2, 3]);
  montrer(2, { porteurs: [porte('loin', 11)] });
  racine.classList.add('noms');
  expect(toucher('loin')).toBe(4);
});

it('Échap referme la fenêtre ouverte sur la scène, même quand elle tient le focus ; ses autres touches restent à elle', () => {
  const { racine, montrer } = aLEcran();
  montrer(2, {}, true);
  const [page, vue, dedans, retour] = ['en-scene', 'vue', 'dedans', 'retour'].map((className) => Object.assign(document.createElement('div'), { className }));
  vue.append(dedans, retour);
  page.append(vue);
  racine.before(page);
  let refermee = 0;
  retour.onclick = () => { refermee += 1; };
  const presser = (key: string) => dedans.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  presser('n');
  expect(refermee).toBe(0);
  presser('Escape');
  expect(refermee).toBe(1);
});

/** Un membre du groupe à sa page, au guet. */
const membre = (id: string, nom: string): VueDeLaCompagnie['membres'][number] => ({
  id, nom, qui: null, caractere: null, vie: [9, 9], etats: [], px: 0, charge: { porte: 3, limite: 9, cout: null, bulle: 'Au-delà de 9', immobile: false }, troupe: null, nommable: false, bete: false, renvoi: { jeu: { type: 'fenetreFermer', args: ['carte'] }, refus: null },
  roles: [
    { id: 'guetter', libelle: `Guet de ${nom}`, famille: 'marche', effet: 'Voir venir', competence: null, tenu: true, refus: null, jeu: { type: 'fenetreFermer', args: ['carte'] } },
    { id: 'pister', libelle: 'Pister', famille: 'vivres', effet: 'Du gibier', competence: null, tenu: false, refus: 'Aucun gibier ici', jeu: { type: 'fenetreFermer', args: ['carte'] } },
    ...['Nage', 'Chant'].map((competence) => ({ id: competence, libelle: `Pratiquer (${competence})`, famille: 'exercice' as const, effet: 'Progresser', competence, tenu: false, refus: null, jeu: { type: 'fenetreFermer' as const, args: ['carte'] as [string] } })),
  ],
});
/** La page du groupe, hors du départ d'un voyage. */
const page: VueDeLaCompagnie = {
  nom: null, membres: [membre('h1', 'Ada'), membre('h2', 'Bruno')], choisi: 'h2', troupe: null, renvoyer: false, route: false, faits: ['3 jours de vivres'], bourse: { argent: { gold: 2, silver: 0, brass: 0 } }, outils: [], gestes: [], suite: null, refus: null,
  commun: { scores: [{ nom: 'Mêlée', valeur: '45' }], porte: [{ nom: 'Dague', valeur: 'Dégâts +6' }], sac: [{ nom: 'Corde' }], distingue: [{ nom: 'Robuste' }] },
};

it('une partie reprise s’ouvre sur sa page, sans scène montrée encore ; fermer ce qui n’est pas ouvert ne pose rien', () => {
  const { racine, ecran } = aLEcran(false);
  ecran.enFond(null);
  expect(racine.classList.contains('en-fond')).toBe(false);
  ecran.enFond({ compagnie: page });
  expect([racine.classList.contains('en-fond'), racine.querySelectorAll('.gs-compagnon').length]).toEqual([true, 2]);
});

it('au bout d’un voyage, la page se pose devant le lieu où l’on arrive ; la scène rendue y remet le groupe (#7976)', () => {
  const { racine, ecran, montrer } = aLEcran();
  const groupe = () => racine.querySelectorAll('.pion.camp-groupe').length;
  const parti = groupe();
  ecran.enFond({ compagnie: page }, { decor: emptyScene('ruine', 6, 6), catalogue: catalogueDuBanc() });
  expect([racine.classList.contains('en-fond'), groupe(), racine.querySelectorAll('.gs-sortie').length]).toEqual([true, 0, 0]);
  montrer(2);
  expect([racine.classList.contains('en-fond'), groupe()]).toEqual([false, parti]);
});

it('la page du groupe se pose devant la scène assombrie : ses membres debout, ce que porte celui que l’on a choisi, ses rôles au départ d’un voyage', () => {
  const { racine, ecran } = aLEcran();
  ecran.enFond({ compagnie: { ...page, membres: page.membres.map((m) => ({ ...m, caractere: `Humeur de ${m.nom}` })) } });
  expect(racine.querySelector('.gs-corps > p')?.textContent, 'son caractère sous son nom').toBe('Humeur de Bruno');
  ecran.enFond({ compagnie: page });
  expect([...racine.querySelectorAll('.gs-corps > :not(h3)')].map((e) => e.textContent), 'hors du départ, ce que l’on vaut, ce que l’on porte et le rôle que l’on tient').toEqual(['45Mêlée', 'Blessures9 / 9', 'Encombrement3 / 9', 'DagueDégâts +6', 'Corde', 'Guet de BrunoVoir venir', 'Robuste']);
  ecran.enFond({ compagnie: { ...page, route: true } });
  expect(racine.classList.contains('en-fond')).toBe(true);
  expect([...racine.querySelectorAll<HTMLElement>('.gs-compagnon')].map((el) => [el.dataset.membreEnScene, el.getAttribute('aria-pressed')])).toEqual([['h1', 'false'], ['h2', 'true']]);
  expect(racine.querySelector('div.gs-ligne.tenu')!.textContent).toBe('Guet de BrunoVoir venir');
  expect([...racine.querySelectorAll<HTMLDetailsElement>('.gs-famille')].map((f) => [f.open, f.querySelector('p')?.textContent ?? null, [...f.querySelectorAll<HTMLElement>('.gs-ligne')].map((r) => [r.textContent, r.dataset.bulle].filter(Boolean).join(' : '))]), 'les rôles par famille, l’effet qu’ils partagent écrit une fois, le refus au survol').toEqual([
    [true, null, ['Guet de BrunoVoir venir']], [false, null, ['Pister : Aucun gibier ici']], [false, 'Progresser', ['Nage', 'Chant']],
  ]);
  // Une fenêtre fermée laisse le focus à sa vue vide : la page du fond garde ses touches ; une fenêtre ouverte garde les siennes.
  const outil = racine.querySelector<HTMLElement>('.gs-compagnie button')!;
  outil.dataset.touche = 'X';
  let presses = 0;
  outil.addEventListener('click', () => presses++);
  const vue = Object.assign(document.createElement('div'), { className: 'vue', tabIndex: -1 });
  racine.after(vue);
  const depuisLaVue = () => vue.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }));
  vue.textContent = 'Corruption';
  depuisLaVue();
  expect(presses, 'la fenêtre ouverte tient ses touches').toBe(0);
  vue.replaceChildren();
  depuisLaVue();
  expect(presses, 'la vue vide les laisse à la page').toBe(1);
  vue.remove();
  ecran.enFond(null);
  expect(racine.querySelector('.gs-compagnie')).toBeNull();
});
