// @vitest-environment jsdom
/** Ce qui se trace du terrain à l'Atelier des villes : tracé, tiré, réglé et retiré à la souris, écrit à son secteur. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monterAtelierEmprises } from '../../../hotes/pions/atelierEmprises';
import type { Etat } from '../../../hotes/pions/atelierEmprises/contrat';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { formulaire, trace } from '../atelier';

const catalogue = catalogueDuProcessus();
const LARGEUR = 1000;

/** L'Atelier sur une ville vide de 100 cases, 10 pixels par case ; ses gestes se donnent en cases. */
function monte(outil: 'courbe' | 'terrasse' | 'montee' | 'sol' | 'ponton' | 'murs', secteurs: Etat['secteurs'] = []) {
  document.body.innerHTML = '<main></main>';
  let vu = secteurs;
  monterAtelierEmprises(document.querySelector('main')!, {
    trace, formulaire, catalogue, secteurs, modeleInitial: formulaire.empriseNeuve(catalogue),
    repere: { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 },
    fond: { centre: { x: 50, y: 50 }, largeur: 100, url: undefined, matrice: undefined, fortifications: undefined },
    ecriture: { ouvrir() {}, suivre() {}, envoyer() {}, geste: (suite) => { vu = suite as Etat['secteurs']; } },
    voir3d() {},
    ouvrage: () => ({ nom: 'essai', contenu: '' }),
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
  const poser = (...points: [number, number][]) => points.forEach(([x, y]) => { souris('pointermove', x, y); souris('pointerdown', x, y); });
  chercher(`[data-outil="${outil}"]`).click();
  regler('secteur-ouvert', 'colline');
  return {
    regler, cliquer: (cle: string) => chercher(`[data-${cle}]`).click(), secteurs: () => vu, message: () => chercher('[role="status"]').textContent,
    poser, tracer: (...points: [number, number][]) => poser(...points, points[0]),
    tirer(de: [number, number], vers: [number, number]) {
      souris('pointerdown', ...de);
      souris('pointermove', ...vers);
      souris('pointerup', ...vers);
    },
  };
}

describe('le terrain à l’Atelier des villes', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(LARGEUR);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(LARGEUR);
    SVGElement.prototype.setPointerCapture = () => {};
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const PIED: [number, number][] = [[10, 10], [60, 10], [60, 60], [10, 60]];

  it('les courbes de niveau se tracent point à point à l’altitude réglée, au secteur ouvert, qui naît s’il n’existe pas', () => {
    const atelier = monte('courbe');
    atelier.regler('altitude', '6');
    atelier.tracer(...PIED);
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], courbesDeNiveau: [{ id: 'colline-courbe-1', altitudeM: 6, contour: PIED.map(([x, y]) => ({ x, y })) }] }]);
  });

  it('une courbe se retouche : un point tiré, un milieu qui devient un point, l’altitude, puis le retrait', () => {
    const atelier = monte('courbe');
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

  it('deux courbes qui se croisent se refusent, et rien ne change', () => {
    const atelier = monte('courbe');
    atelier.tracer(...PIED);
    const avant = atelier.secteurs();
    atelier.tracer([30, 30], [80, 30], [80, 40], [30, 40]);
    expect(atelier.message()).toBe('Deux courbes de niveau se croisent : colline-courbe-1 et colline-courbe-2.');
    expect(atelier.secteurs()).toBe(avant);
  });

  it('une maison tracée sur une autre se refuse, et rien ne change', () => {
    const atelier = monte('murs');
    atelier.tracer(...PIED);
    const avant = atelier.secteurs(), [{ id }] = avant[0].emprises;
    atelier.cliquer('outil="murs"');
    atelier.tracer([30, 30], [80, 30], [80, 40], [30, 40]);
    expect(atelier.message()).toMatch(new RegExp(`« .+ » et « ${id} » occupent la même place|« ${id} » et « .+ » occupent la même place`));
    expect(atelier.secteurs()).toBe(avant);
    vi.stubGlobal('confirm', () => true);
    atelier.cliquer('outil="choisir"');
    atelier.cliquer('outil="murs"');
    atelier.tracer([60, 10], [80, 10], [80, 20], [60, 20]);
    expect(atelier.secteurs()[0].emprises).toHaveLength(2);
  });

  it('un sol se trace de son terrain et de son usure, se règle, puis se retire', () => {
    const atelier = monte('sol');
    atelier.regler('terrain', 'dalle');
    atelier.regler('usure', '20');
    atelier.tracer(...PIED);
    const contour = PIED.map(([x, y]) => ({ x, y }));
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], sols: [{ id: 'colline-sol-1', terrain: { id: 'dalle' }, usure: 0.2, contour }] }]);
    atelier.regler('terrain', 'boue');
    atelier.regler('usure', '90');
    atelier.cliquer('regler-sol');
    expect(atelier.secteurs()[0].sols).toEqual([{ id: 'colline-sol-1', terrain: { id: 'boue' }, usure: 0.9, contour }]);
    atelier.cliquer('retirer-sol');
    expect(atelier.secteurs()).toEqual([]);
  });

  it('« Planter le sol choisi » garnit une allée tracée sur la pelouse, au secteur du sol, d’un seul geste qui s’annule', () => {
    const atelier = monte('sol');
    atelier.regler('terrain', 'herbe');
    atelier.tracer([5, 5], [80, 5], [80, 60], [5, 60]);
    atelier.regler('terrain', 'route');
    atelier.tracer([10, 20], [60, 20], [60, 22], [10, 22]);
    atelier.regler('decor-a-planter', 'tilleul');
    atelier.regler('disposition', 'dehors');
    atelier.regler('pas-des-pieds', '10');
    atelier.cliquer('planter');
    const decors = atelier.secteurs()[0].decors;
    expect(decors.map((d) => d.decor?.id)).toEqual(Array(20).fill('tilleul'));
    expect(decors[0].id).toBe('colline-sol-2-tilleul-1');
    expect(atelier.message()).toBe('Pieds plantés sur « colline-sol-2 » : 20.');
    atelier.cliquer('annuler');
    expect(atelier.secteurs()[0].decors).toEqual([]);
  });

  it.each([['sol', 'sols'], ['terrasse', 'terrasses']] as const)('un tracé en couvre un autre : %s', (genre, liste) => {
    const atelier = monte(genre);
    atelier.tracer(...PIED);
    atelier.tracer([30, 30], [80, 30], [80, 40], [30, 40]);
    expect(atelier.secteurs()[0][liste]?.map((s) => s.id)).toEqual([`colline-${genre}-1`, `colline-${genre}-2`]);
  });

  it('une terrasse se trace à l’altitude réglée, se règle, puis se retire', () => {
    const atelier = monte('terrasse');
    atelier.regler('niveau-de-terrasse', '4.5');
    atelier.tracer(...PIED);
    const contour = PIED.map(([x, y]) => ({ x, y }));
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], terrasses: [{ id: 'colline-terrasse-1', altitudeM: 4.5, contour }] }]);
    atelier.regler('niveau-de-terrasse', '7');
    atelier.cliquer('regler-terrasse');
    expect(atelier.secteurs()[0].terrasses).toEqual([{ id: 'colline-terrasse-1', altitudeM: 7, contour }]);
    atelier.cliquer('retirer-terrasse');
    expect(atelier.secteurs()).toEqual([]);
  });

  it('une montée se ferme au quatrième point, en escalier ou en rampe', () => {
    const atelier = monte('montee');
    atelier.poser(...PIED);
    const contour = PIED.map(([x, y]) => ({ x, y }));
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], montees: [{ id: 'colline-montee-1', marches: true, contour }] }]);
    atelier.cliquer('marches');
    atelier.cliquer('regler-montee');
    expect(atelier.secteurs()[0].montees?.[0].marches).toBeUndefined();
    atelier.cliquer('retirer-montee');
    expect(atelier.secteurs()).toEqual([]);
  });

  it('un ponton devient une estacade, son escalier refusé où il ne tient pas', () => {
    const atelier = monte('ponton');
    for (const [champ, valeur] of [['hauteur-du-ponton', '2.2'], ['estacade-du-ponton', 'forte'], ['marches-du-ponton', 'depart']] as const) atelier.regler(champ, valeur);
    atelier.poser([20, 20], [20, 14], [20, 14]);
    const estacade = { id: 'colline-ponton-1', passerelle: [{ x: 40, z: 40 }, { x: 40, z: 28 }], largeurM: 2.4, hauteurM: 2.2, estacade: 'forte', marches: 'depart' };
    expect(atelier.secteurs()[0].pontons).toEqual([estacade]);
    atelier.regler('hauteur-du-ponton', '10');
    atelier.cliquer('regler-ponton');
    expect(atelier.secteurs()[0].pontons).toEqual([estacade]);
  });

  it('un ponton se trace par son axe, en mètres du relevé, puis s’abrite, se tire et se retire', () => {
    const atelier = monte('ponton');
    atelier.regler('largeur-du-ponton', '2');
    atelier.poser([20, 20], [20, 14], [20, 14]);
    const ponton = { id: 'colline-ponton-1', passerelle: [{ x: 40, z: 40 }, { x: 40, z: 28 }], largeurM: 2 };
    expect(atelier.secteurs()).toEqual([{ id: 'colline', emprises: [], decors: [], pontons: [ponton] }]);
    atelier.regler('abri-du-ponton', '6');
    atelier.cliquer('regler-ponton');
    expect(atelier.secteurs()[0].pontons).toEqual([{ ...ponton, abriM: 6 }]);
    atelier.regler('abri-du-ponton', '0');
    atelier.cliquer('regler-ponton');
    atelier.tirer([20, 17], [24, 17]);
    expect(atelier.secteurs()[0].pontons).toEqual([{ ...ponton, passerelle: [{ x: 40, z: 40 }, { x: 48, z: 34 }, { x: 40, z: 28 }] }]);
    atelier.cliquer('sommet');
    expect(atelier.secteurs()[0].pontons).toEqual([ponton]);
    atelier.cliquer('sommet');
    expect(atelier.secteurs()[0].pontons).toEqual([ponton]);
    atelier.cliquer('retirer-ponton');
    expect(atelier.secteurs()).toEqual([]);
  });
});
