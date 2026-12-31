// @vitest-environment jsdom
/** Le sol d'un combat vivant dans la rue du nᵒ 48 : les portées du tour, le chemin sous le curseur et son clic, le toucher,
 *  le voile, et l'adversaire que le groupe ne voit pas. MyEdO/game#7456 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nouvelEntete, ouvrirLaPartie } from '../../src/hote/partieDeTest';
import { contenu } from '../../src/scenes/fixtures/contenuDuCommun';
import { scenario } from '../../src/scenes/test-scenarios/rue-du-48';
import type { DessinsDeLHote } from '../kit/elements';
import { fermerLeCombat, ouvrirLeCombat } from './ecranDeCombat';
import { cliquer, PLAQUE_DE_LA_FENETRE } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { poserLaPageDeLImmersion, suivreLesMontees } from './immersion.testkit';
import { VIE_DE_LA_PAGE } from './page';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

describe('le sol d’un combat en ville', () => {
  let ecran: HTMLElement;
  let ouverte: ReturnType<typeof ouvrirLaPartie>;
  poserLEcranDeJsdom();
  const page = poserLaPageDeLImmersion();
  const montees = suivreLesMontees();
  const un = <T extends Element = HTMLElement>(sel: string) => ecran.querySelector<T>(sel);
  const actif = () => {
    const { battle } = ouverte.partie.etat();
    return battle!.combatants.find((c) => c.id === battle!.order[battle!.turn])!;
  };
  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    for (const cote of ['clientWidth', 'clientHeight'] as const) vi.spyOn(Element.prototype, cote, 'get').mockReturnValue(600);
    page.servir({ 'vues/villes.json': '{}' });
    ecran = document.createElement('section');
    document.body.append(ecran);
    ouverte = ouvrirLaPartie([scenario], contenu, nouvelEntete([scenario], scenario.id, { graine: 1, cadence: 'manuel' }), () => {});
    ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, fin: () => {} });
    await vi.waitFor(() => expect(montees).toHaveLength(1), { timeout: 60_000, interval: 5 });
    await auTour();
  }, 120_000);
  afterEach(() => {
    fermerLeCombat();
    fermerLeCombat();
  });
  const auTour = () => vi.waitFor(() => {
    const plaque = un(PLAQUE_DE_LA_FENETRE);
    if (plaque) cliquer(plaque);
    expect(un('[data-id="fin-de-tour"]')).not.toBeNull();
    expect(un('.portees .bord')).not.toBeNull();
    expect(un('.sol-libre .voile')!.hasAttribute('visibility')).toBe(false);
  }, { timeout: 60_000, interval: 20 });

  /** Le geste `type` du pointeur au point (x, y) de la scène. */
  function pointer(type: string, x: number, y: number, pointerType = 'mouse') {
    const { pos, id } = actif(), pion = un(`.pion[data-id="${id}"]`)!, cadre = un('.plateau-cadre')!;
    const parUnite = Number(pion.dataset.px) / pos!.x, k = Number(cadre.style.getPropertyValue('--k'));
    const [, dx, dy] = /translate\((\S+)px, (\S+)px\)/.exec(un('.plateau')!.style.transform)!.map(Number);
    const ev = new MouseEvent(type, { bubbles: true, clientX: (x * parUnite + dx) * k, clientY: (y * parUnite + dy) * k });
    Object.defineProperty(ev, 'pointerType', { value: pointerType });
    un('.plateau')!.dispatchEvent(ev);
  }
  const mots = () => un('.mots-de-la-visee')!.textContent;

  it('la Marche se dessine, sans case, et le survol montre le chemin en mètres', async () => {
    expect(un('.portees .bord')!.classList.contains('zone-marche')).toBe(true);
    expect(un('.case')).toBeNull();
    pointer('pointermove', 31.5, 41);
    page.image(100);
    expect(mots()).toMatch(/^Marche · [\d,]+ m$/);
    expect(un('.visee-au-sol .couru')).not.toBeNull();
    pointer('pointermove', 30, 57);
    page.image(200);
    expect(mots()).toMatch(/^Hors de portée · /);
    expect(un('.visee-au-sol .reste')).not.toBeNull();
  });

  it('le clic mène l’actif au point visé, puis la portée se redessine de là', async () => {
    const avant = un('.portees .aires path')!.getAttribute('d');
    pointer('click', 31.5, 41);
    expect(Math.hypot(actif().pos!.x - 31.5, actif().pos!.y - 41)).toBeLessThan(0.01);
    await auTour();
    expect(un('.portees .aires path')!.getAttribute('d')).not.toBe(avant);
    expect(mots()).toBe('');
  });

  it('un toucher montre le chemin, le suivant au même point le joue', () => {
    const { x, y } = actif().pos!;
    pointer('click', 31.5, 41, 'touch');
    expect([actif().pos!.x, actif().pos!.y]).toEqual([x, y]);
    expect(mots()).toMatch(/^Marche · /);
    pointer('click', 31.55, 41, 'touch');
    expect(Math.hypot(actif().pos!.x - 31.5, actif().pos!.y - 41)).toBeLessThan(0.01);
  });

  it('la Course armée se dessine autour de la Marche', async () => {
    cliquer(ecran.querySelector('.main [data-id="autres-gestes"]')!);
    cliquer([...ecran.querySelectorAll('.main button')].find((b) => b.textContent!.includes('Course'))!);
    await vi.waitFor(() => expect([...ecran.querySelectorAll('.portees .aires path')].map((d) => d.classList.item(0))).toEqual(['zone-course', 'zone-marche']), { timeout: 60_000, interval: 20 });
  }, 90_000);

  it('le voile couvre ce que le groupe ne voit pas, et l’adversaire caché n’a pas de pion', () => {
    expect(un('.sol-libre .voile')!.getAttribute('fill-opacity')).toBe('0.18');
    expect(un('#sol-vu .vu')!.getAttribute('d')).toMatch(/^M/);
    const [dehors, dedans, aSaFenetre] = ouverte.partie.etat().battle!.combatants.filter((c) => c.camp !== 'groupe');
    expect([dehors, dedans, aSaFenetre].map((c) => un(`.pion[data-id="${c.id}"]`) !== null)).toEqual([true, false, true]);
  });
});
