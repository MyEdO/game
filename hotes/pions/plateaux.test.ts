// MyEdO/game#6458 : sous Node, pour lire les paquets par `lireLesPaquets` ; la page se monte dans un document jsdom.
import { JSDOM } from 'jsdom';
import { afterAll, describe, expect, it } from 'vitest';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { plateauxDesProjets } from '../../src/hote/plateauxDesProjets';
import { monterLesPlateaux } from './plateaux';
import { lireLesPaquets } from '../../scripts/source/projetLivre.mjs';

/** L'observateur du navigateur, réduit à ce que la page en lit : chaque vue observée paraît aussitôt. */
class ObservateurImmediat {
  constructor(private readonly rappel: IntersectionObserverCallback) {}
  observe(target: Element) { this.rappel([{ isIntersecting: true, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver); }
  unobserve() {}
}

/** L'observateur sous lequel rien ne paraît : aucun plateau ne se dessine. */
class ObservateurSansVue { observe() {} unobserve() {} }

const paquets = await lireLesPaquets();
const projets = plateauxDesProjets(paquets);

const { window } = new JSDOM();
afterAll(() => { delete (globalThis as Partial<typeof globalThis>).IntersectionObserver; });

/** La page montée, sous l'observateur `Observateur`, en mode « désigner » si `designer` est donné. */
function monter(Observateur: typeof IntersectionObserver, designer?: Parameters<typeof monterLesPlateaux>[2]) {
  globalThis.IntersectionObserver = Observateur;
  const racine = window.document.createElement('main');
  monterLesPlateaux(racine, projets, designer);
  return racine;
}

describe('la page des plateaux de combat', () => {
  const racine = monter(ObservateurImmediat as unknown as typeof IntersectionObserver);

  it('lit chaque paquet de projet sur disque', () => {
    expect(paquets.length).toBeGreaterThan(0);
    expect(projets.map((p) => p.id)).toEqual(paquets.map((p) => p.paquet.id));
  });

  it('montre chaque scène de chaque paquet sur sa carte, son plateau dessiné', () => {
    for (const { fichier, paquet } of paquets) {
      const ids = paquet.scenes.map((s) => (s as { id: string }).id);
      const cartes = [...racine.querySelectorAll<HTMLElement>(`[data-projet="${paquet.id as string}"] .plateau-de-projet`)];
      expect(cartes.map((c) => c.dataset.scene), fichier).toEqual(ids);
      for (const c of cartes) expect(c.querySelector('[data-vue] svg.plateau-sol')?.childElementCount, c.dataset.scene).toBeGreaterThan(0);
    }
  });

  it('chaque plateau peint ses motifs de ses propres définitions, qu’un autre plateau soit caché ou non', () => {
    const porteurs = new Map<string, number>();
    for (const svg of racine.querySelectorAll('svg.plateau-sol')) {
      const ids = new Set([...svg.querySelectorAll('[id]')].map((e) => e.id));
      for (const id of ids) porteurs.set(id, (porteurs.get(id) ?? 0) + 1);
      expect([...svg.outerHTML.matchAll(/#(plateau-[^")]+)/g)].map((m) => m[1]).filter((id) => !ids.has(id))).toEqual([]);
    }
    expect([...porteurs].filter(([, n]) => n > 1)).toEqual([]);
  });

  it('ne dessine un plateau que quand sa carte paraît', () => {
    const sansVue = monter(ObservateurSansVue as unknown as typeof IntersectionObserver);
    expect(sansVue.querySelectorAll('.plateau-de-projet').length).toBeGreaterThan(0);
    expect(sansVue.querySelectorAll('svg.plateau-sol')).toHaveLength(0);
  });

  it('filtre ses cartes par libellé ou id', () => {
    const champ = racine.querySelector<HTMLInputElement>('[data-recherche]')!;
    const cherche = projets[0].plateaux[0].scene.id;
    champ.value = cherche.toUpperCase();
    champ.dispatchEvent(new window.Event('input'));
    const visibles = [...racine.querySelectorAll<HTMLElement>('.plateau-de-projet:not([hidden])')];
    expect(visibles.map((c) => c.dataset.scene)).toContain(cherche);
    expect(visibles.every((c) => c.dataset.cherche!.includes(cherche))).toBe(true);
    expect(visibles.length).toBeLessThan(racine.querySelectorAll('.plateau-de-projet').length);
  });

  it('sans mode « désigner », aucune carte n’offre « Choisir » ; en mode « désigner », chacune passe son plateau à la page', () => {
    expect(racine.querySelectorAll('[data-designer]')).toHaveLength(0);
    const designes: string[] = [];
    const designante = monter(ObservateurSansVue as unknown as typeof IntersectionObserver, (p) => designes.push(p.scene.id));
    const cartes = [...designante.querySelectorAll<HTMLElement>('.plateau-de-projet')];
    expect(cartes.every((c) => c.matches('[data-designer]') && c.querySelector('button')!.textContent === 'Choisir')).toBe(true);
    expect(designante.textContent).not.toMatch(/Routes|Lieux/);
    expect([designante.querySelector('code'), designante.querySelector<HTMLInputElement>('[data-recherche]')!.placeholder]).toEqual([null, 'un marché, une cave, un pont…']);
    const visee = cartes[cartes.length - 1];
    visee.querySelector('figcaption b')!.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(designes).toEqual([visee.dataset.scene]);
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'plateaux', construire: 'hotes/pions/plateaux/construire.mjs' }));
  });
});
