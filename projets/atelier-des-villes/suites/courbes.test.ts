// @vitest-environment jsdom
/** Les courbes de niveau à l'Atelier des villes : tracées, tirées, réglées et retirées à la souris, écrites à leur secteur. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monterAtelierEmprises, type Etat } from '../../../hotes/pions/atelierEmprises';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { formulaire, trace } from '../atelier';

const catalogue = catalogueDuProcessus();
const LARGEUR = 1000;

/** L'Atelier sur une ville vide de 100 cases, 10 pixels par case ; ses gestes se donnent en cases. */
function monte(secteurs: Etat['secteurs'] = []) {
  document.body.innerHTML = '<main></main>';
  let vu = secteurs;
  monterAtelierEmprises(document.querySelector('main')!, {
    trace, formulaire, catalogue, secteurs, modeleInitial: formulaire.empriseNeuve(catalogue),
    repere: { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 },
    fond: { centre: { x: 50, y: 50 }, largeur: 100, url: undefined, matrice: undefined, fortifications: undefined },
    ecriture: { ouvrir() {}, suivre() {}, envoyer() {}, geste: (suite) => { vu = suite as Etat['secteurs']; } },
    voir3d() {},
  });
  const chercher = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const plan = chercher('.ae-sol');
  const souris = (type: string, x: number, y: number) =>
    plan.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, button: 0, clientX: 10 * x, clientY: 10 * y }), { pointerId: 1 }));
  const regler = (cle: string, valeur: string) => {
    const champ = chercher<HTMLInputElement>(`[data-${cle}]`);
    champ.value = valeur;
    champ.dispatchEvent(new Event('change'));
  };
  chercher('[data-outil="courbe"]').click();
  regler('secteur-ouvert', 'colline');
  return {
    regler, cliquer: (cle: string) => chercher(`[data-${cle}]`).click(), secteurs: () => vu, message: () => chercher('[role="status"]').textContent,
    tracer: (...points: [number, number][]) => [...points, points[0]].forEach(([x, y]) => { souris('pointermove', x, y); souris('pointerdown', x, y); }),
    tirer(de: [number, number], vers: [number, number]) {
      souris('pointerdown', ...de);
      souris('pointermove', ...vers);
      souris('pointerup', ...vers);
    },
  };
}

describe('les courbes de niveau à l’Atelier des villes', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(LARGEUR);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(LARGEUR);
    SVGElement.prototype.setPointerCapture = () => {};
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const PIED: [number, number][] = [[10, 10], [60, 10], [60, 60], [10, 60]];

  it('se tracent point à point à l’altitude réglée, au secteur ouvert, qui naît s’il n’existe pas', () => {
    const atelier = monte();
    atelier.regler('altitude', '6');
    atelier.tracer(...PIED);
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], courbesDeNiveau: [{ id: 'colline-courbe-1', altitudeM: 6, contour: PIED.map(([x, y]) => ({ x, y })) }] }]);
  });

  it('se retouchent : un point tiré, un milieu qui devient un point, l’altitude, puis le retrait', () => {
    const atelier = monte();
    atelier.tracer(...PIED);
    const courbe = () => atelier.secteurs()[0]?.courbesDeNiveau?.[0];
    atelier.tirer([60, 60], [70, 65]);
    expect(courbe()?.contour[2]).toEqual({ x: 70, y: 65 });
    atelier.tirer([35, 10], [35, 5]);
    expect(courbe()?.contour[1]).toEqual({ x: 35, y: 5 });
    atelier.cliquer('sommet');
    expect(courbe()?.contour).toHaveLength(4);
    atelier.regler('altitude', '9');
    atelier.cliquer('regler-courbe');
    expect(courbe()?.altitudeM).toBe(9);
    atelier.cliquer('retirer-courbe');
    expect(atelier.secteurs()).toEqual([]);
  });

  it('se refusent si elles se croisent, et rien ne change', () => {
    const atelier = monte();
    atelier.tracer(...PIED);
    const avant = atelier.secteurs();
    atelier.tracer([30, 30], [80, 30], [80, 40], [30, 40]);
    expect(atelier.message()).toBe('Deux courbes de niveau se croisent : colline-courbe-1 et colline-courbe-2.');
    expect(atelier.secteurs()).toBe(avant);
  });
});
