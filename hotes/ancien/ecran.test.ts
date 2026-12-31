// @vitest-environment jsdom
// MyEdO/game#5805
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auxPlaces, cadreA, ecran, fenetreDuBas, installerLesMenus, menuDeGestes, place, ajusterLaScene, CADRES, tenirLaScene } from './ecran';
import { plaque } from './primitives';
import { direLEcranPose } from '../kit/pose';

const poser = (html: string) => {
  document.body.innerHTML = html;
  return document.body;
};
const vue = (largeur: number, hauteur: number) => Object.assign(window, { innerWidth: largeur, innerHeight: hauteur });
afterEach(() => { document.body.innerHTML = ''; });

describe('le gabarit d’écran du kit', () => {
  it('étend le plan de travail entre ses colonnes fixes et au-dessus de son pied (#6789)', () => {
    const cadres = `<div ${place(CADRES.plan)} data-extension="xy"></div><div ${place(CADRES.inspecteur)} data-extension="y"></div>
      <div ${place(CADRES.pied)} data-extension="x"></div>`;
    const page = poser(ecran({ nom: 'Campagne', classe: 'lieu', cadres }));
    for (const [w, h] of [[1600, 720], [1280, 960], [1280, 720]]) {
      vue(w, h);
      ajusterLaScene(720);
      const [plan, panneau, pied] = [...page.querySelectorAll<HTMLElement>('[data-extension]')].map((e) => e.style);
      expect(parseFloat(plan.left) + parseFloat(plan.width) + 12).toBe(parseFloat(panneau.left));
      expect(parseFloat(plan.top) + parseFloat(plan.height) + 12).toBe(parseFloat(pied.top));
      expect(plan.width).toBe(pied.width);
      expect(parseFloat(panneau.left) + parseFloat(panneau.width)).toBe(w - 12);
    }
  });

  it('l’échelle de la scène suit la hauteur de la vue', () => {
    const page = poser(ecran({ nom: 'Fiche', cadres: '' }));
    vue(1366, 540);
    ajusterLaScene(720);
    expect(page.querySelector<HTMLElement>('.scene-fixe')!.style.transform).toBe('scale(0.75)');
  });

  it('tenue, la scène reprend son échelle à chaque écran posé et à chaque taille de la fenêtre', () => {
    tenirLaScene();
    vue(1600, 900);
    const scene = poser(ecran({ nom: 'Fiche', cadres: '' })).querySelector<HTMLElement>('.scene-fixe')!;
    document.documentElement.style.setProperty('--echelle', '2');
    direLEcranPose();
    expect([scene.style.transform, document.documentElement.style.getPropertyValue('--echelle')]).toEqual(['scale(1.25)', '1.25']);
    vue(1280, 720);
    dispatchEvent(new Event('resize'));
    expect(scene.style.transform).toBe('scale(1)');
  });

  it('la fenêtre du bas pose autant de plaques qu’elle a de gestes, six par rang', () => {
    const page = poser(fenetreDuBas('Test', {}, Array.from({ length: 20 }, () => '<button class="plaque">Lancer</button>')));
    const hauts = [...page.querySelectorAll<HTMLElement>('[data-place^="fenetre/plaque-"]')].map((p) => p.style.top);
    expect(hauts).toHaveLength(20);
    expect(new Set(hauts).size, 'quatre rangs').toBe(4);
  });

  it('la fenêtre du bas pose sa rangée de gestes quand elle porte une plaque ou sa réserve, rien sinon : la rangée vide ne couvre pas le bas de ses places', () => {
    const rangee = (plaques: string[], reserve = '') => poser(fenetreDuBas('Butin', { 'pleine-droite': 'objets' }, plaques, { reserve })).querySelector('#jet [data-place="fenetre/gestes"]');
    expect([rangee([]), !!rangee(['<button class="plaque">Lancer</button>']), !!rangee([], '<span>réserve</span>')]).toEqual([null, true, true]);
  });

  it('l’écran est un dialogue nommé : ses cadres à leur rôle, le socle en rangée avec sa consigne, la croix', () => {
    const page = poser(ecran({ nom: 'Fiche de Bjorn', fermer: { trace: '<path/>' }, cadres: cadreA(CADRES.identite, 'identité'), socle: { cartes: ['<button class="carte">A</button>', '<button class="carte">B</button>'], consigne: 'Qui tente ?' } }));
    const dialogue = page.querySelector('[role="dialog"]')!;
    expect(dialogue.getAttribute('aria-label')).toBe('Fiche de Bjorn');
    expect(page.querySelector<HTMLElement>('.place-cadre')!.dataset.rect).toBe(CADRES.identite.join(' '));
    const socle = page.querySelector('.socle-compagnie')!;
    expect(socle.closest<HTMLElement>('.place-cadre')!.dataset.rect).toBe(CADRES.socle.join(' '));
    expect(socle.classList.contains('a-choisir')).toBe(true);
    expect(socle.querySelector('.ruban')!.textContent).toBe('Qui tente ?');
    expect(socle.querySelectorAll('.rang-heros > .carte')).toHaveLength(2);
    expect(page.querySelector<HTMLElement>('.croix button')!.dataset.a).toBe('fermer-panneau');
  });

  it('un lieu n’est pas un dialogue ; sa croix ne tient qu’à `fermer` ; un socle sans carte dit son vide', () => {
    const lieu = (fermer?: { trace: string }) => poser(ecran({ nom: 'Hameau', classe: 'lieu', ...(fermer ? { fermer } : {}), cadres: '', socle: { cartes: [], vide: 'Personne.' } }));
    expect(lieu().querySelector('.croix')).toBeNull();
    const page = lieu({ trace: '<path/>' });
    expect(page.querySelector('[role="dialog"]')).toBeNull();
    expect(page.querySelector<HTMLElement>('.lieu .croix button')!.dataset.a).toBe('fermer-panneau');
    expect(page.querySelector('.socle-compagnie .vide')!.textContent).toBe('Personne.');
  });

  it('le nom du cartouche se serre jusqu’à tenir sur sa ligne, puis reprend son corps quand un nom court le remplace (#7160)', () => {
    const page = poser(ecran({ nom: 'Mer', classe: 'lieu', cadres: '<section class="cadre de-titre"><div class="n" style="font-size:31px">Activités de la semaine</div></section>' }));
    const n = page.querySelector<HTMLElement>('.n')!;
    vi.spyOn(n, 'clientWidth', 'get').mockReturnValue(280);
    vi.spyOn(n, 'scrollWidth', 'get').mockImplementation(() => n.textContent!.length * parseFloat(n.style.fontSize || '31') / 2.3);
    page.insertAdjacentHTML('beforeend', '<style>.n{font-size:31px}</style>');
    const corps = () => { ajusterLaScene(720); return n.style.fontSize; };
    expect(corps()).toBe('28px');
    n.textContent = 'Le port';
    expect(corps()).toBe('');
  });

  it('la scène se réduit à la hauteur de vue demandée et ancre ses cadres : le socle au bas de la vue', () => {
    vue(1366, 768);
    const page = poser(ecran({ nom: 'Fiche', fermer: { trace: '<path/>' }, cadres: cadreA(CADRES.identite, ''), socle: { cartes: [] } }));
    ajusterLaScene(960);
    const scene = page.querySelector<HTMLElement>('.scene-fixe')!;
    expect(scene.style.transform).toBe('scale(0.8)');
    expect(scene.style.height).toBe('960px');
    const socle = page.querySelector<HTMLElement>('.socle-compagnie')!.closest<HTMLElement>('.place-cadre')!;
    expect(socle.style.top).toBe(`${CADRES.socle[1] + 960 - 720}px`);
    expect(page.querySelector<HTMLElement>(`[data-rect="${CADRES.identite.join(' ')}"]`)!.style.top).toBe(`${CADRES.identite[1]}px`);
  });

  it('sur une vue plus haute que 16:9, un cadre étiré garde son haut et prend la hauteur gagnée, sans s’élargir à `hauteur` ; elle se dit à ses places', () => {
    vue(1280, 960);
    const page = poser(ecran({ nom: 'Création', cadres: cadreA(CADRES.choix, auxPlaces('choix', { corps: 'corps', pied: 'pied' }, 'test'), { etire: 'hauteur' }) + cadreA(CADRES.batiment, '', { etire: true }) }));
    ajusterLaScene(720);
    const [choix, batiment] = [...page.querySelectorAll<HTMLElement>('.place-cadre')].map((c) => [c.style.top, c.style.width, c.style.height]);
    expect(choix).toEqual([`${CADRES.choix[1]}px`, `${CADRES.choix[2]}px`, `${CADRES.choix[3] + 240}px`]);
    expect(batiment).toEqual([`${CADRES.batiment[1]}px`, `${CADRES.batiment[2]}px`, `${CADRES.batiment[3] + 240}px`]);
    expect(page.querySelector<HTMLElement>('.scene-fixe')!.style.getPropertyValue('--gain-de-hauteur')).toBe('240px');
    expect(['corps', 'pied'].map((n) => page.querySelector(`[data-place="choix/${n}"]`)!.getAttribute('style')), 'le corps grandit, son pied descend').toEqual([
      expect.stringMatching(/top:15px;.*height:calc\(424px \+ 1\*var\(--gain-de-hauteur,0px\)\)/), expect.stringMatching(/top:calc\(447px \+ 1\*var\(--gain-de-hauteur,0px\)\);.*height:53px/),
    ]);
    vue(1280, 720);
    ajusterLaScene(720);
    expect(page.querySelector<HTMLElement>('.place-cadre')!.style.height, 'à la vue de référence, son rectangle').toBe(`${CADRES.choix[3]}px`);
  });
});

describe('le menu ⋮', () => {
  let racine: HTMLElement;
  beforeEach(() => {
    installerLesMenus();
    racine = document.createElement('main');
    document.body.replaceChildren(racine);
  });
  const nomme = (a: string) => racine.querySelector<HTMLElement>(`[data-a="${a}"]`)!;
  const souris = (cible: Element, type: string) => cible.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
  const ouvrir = () => {
    racine.innerHTML = `${menuDeGestes('Autres gestes', plaque('Imprimer', 'data-a="imprimer"'))}<p>Greta</p>`;
    const menu = racine.querySelector<HTMLDetailsElement>('details')!;
    menu.open = true;
    return menu;
  };
  it('son bouton est nommé et ses gestes sous lui', () => {
    document.body.innerHTML = menuDeGestes('Fichiers', plaque('Importer', ''));
    expect([document.querySelector('summary')!.getAttribute('aria-label'), document.querySelectorAll('details > .cadre .plaque').length]).toEqual(['Fichiers', 1]);
  });
  it('se ferme au clic dehors et après un geste, qui se joue', () => {
    const joues: string[] = [];
    racine.addEventListener('click', (ev) => { const a = (ev.target as Element).closest<HTMLElement>('[data-a]')?.dataset.a; if (a) joues.push(a); });
    const menu = ouvrir();
    souris(racine.querySelector('p')!, 'click');
    expect(menu.open).toBe(false);
    menu.open = true;
    nomme('imprimer').focus();
    souris(nomme('imprimer'), 'click');
    expect([menu.open, joues, document.activeElement]).toEqual([false, ['imprimer'], menu.querySelector('summary')]);
  });
  it('se ferme par Échap, le focus à son bouton, sans fermer ce qui est derrière', () => {
    const menu = ouvrir();
    const derriere = vi.fn();
    racine.addEventListener('keydown', derriere);
    nomme('imprimer').focus();
    nomme('imprimer').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect([menu.open, document.activeElement, derriere.mock.calls.length]).toEqual([false, menu.querySelector('summary'), 0]);
  });
});
