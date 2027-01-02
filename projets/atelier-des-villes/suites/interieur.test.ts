// @vitest-environment jsdom
/** Le volet « Intérieur » de l'Atelier des villes (#7260) : pièces, porte et escalier d'une maison sans bâtiment, tracés
 *  aux coordonnées du plan, écrits au relevé, et ce que le plan en dit. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { monterLInterieur, VOLET_DE_L_INTERIEUR } from '../../../hotes/pions/atelierInterieur';
import { avecLesDecors, idDeDecorLibre, secteurOuvertPar } from '../../../hotes/pions/atelierEmprises/ville';
import type { Etat } from '../../../hotes/pions/atelierEmprises/contrat';
import type { Batiment, Decor, Emprise } from '../../../hotes/pions/documentEmprises';
import { dessinsDeLaPage } from '../../../hotes/pions/page';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { RETOUR_DE_POSE_M } from '../../../src/data/schemas/piecesDArete';
import { formulaire, trace } from '../atelier';

const catalogue = catalogueDuProcessus();
const repere = { origineDuReleve: { x: 100, z: 200 }, metresPerTile: 2 };
/** Une maison de 8 m sur 6, de deux niveaux, sa porte au milieu du côté bas ; en cases du plan. */
const angles = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }];
const tracee = trace.creerEmprise('maison', angles, repere, formulaire.empriseNeuve(catalogue));
const maison = {
  ...tracee, batisseur: { ...tracee.batisseur!, floors: 2, story: 3, h: 6.2 },
  ajouts: [{ type: 'porteDeFacade', modele: 'cintree', cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' }],
} as Emprise;

function monte(bati = maison, poses: readonly Decor[] = [], tenter = (action: () => void) => action(), voisines: readonly Emprise[] = [], dAutreSecteur: readonly Emprise[] = []) {
  document.body.innerHTML = `<div id="cadre">${VOLET_DE_L_INTERIEUR((id, texte) => `<button data-outil="${id}">${texte}</button>`)}</div>`;
  const cadre = document.querySelector<HTMLElement>('#cadre')!;
  let batiments: Batiment[] = [], decors: readonly Decor[] = poses;
  const interieur = monterLInterieur({
    cadre, repere, catalogue, trace, formulaire,
    dessins: dessinsDeLaPage(() => { throw new Error('aucun combattant'); }),
    emprises: () => [bati, ...voisines, ...dAutreSecteur], batiments: () => batiments,
    ecrire: (b, suite) => {
      const refus = suite && interieur.refus(suite, [bati]);
      if (refus) throw new Error(refus);
      batiments = [...batiments.filter((x) => x !== b), ...(suite ? [suite] : [])];
    },
    secteur: () => ({ emprises: [bati, ...voisines], decors }), ecrireLesDecors: (_b, suite) => { decors = suite; interieur.montrer(bati, false); }, idDeDecorLibre: (maison, prop, pris) => idDeDecorLibre({ secteurs: [{ id: 'essai', emprises: [], decors: [...decors] }] }, maison, prop, pris),
    rafraichir: () => interieur.montrer(bati, false), tenter,
  });
  cadre.querySelector<HTMLDetailsElement>('[data-interieur]')!.open = true;
  interieur.montrer(bati, false);
  const textes = (selecteur: string) => [...cadre.querySelectorAll(selecteur)].map((li) => li.textContent);
  return { cadre, interieur, batiments: () => batiments, decors: () => decors, revoir: () => interieur.montrer(bati, false), habiller: (ajouts: Emprise['ajouts']) => { bati = { ...bati, ajouts }; interieur.montrer(bati, false); }, signalements: () => { vi.runAllTimers(); return textes('[data-signalements] li'); }, dedans: () => textes('[data-dedans] li') };
}

describe('les décors d’un secteur sans maison', () => {
  const decor = (id: string, x: number): Decor => ({ id, kind: 'prop', decor: { id: 'tonneau' }, pos: { x, y: 5 } });
  const b = { id: 'maison', emprises: ['maison'] } as Batiment;
  const etat = { secteurs: [{ id: 'rue', emprises: [], decors: [decor('pres', 3), decor('loin', 300)] }, { id: 'ilot', emprises: [maison], decors: [decor('sien', 1)] }], selection: [] } as unknown as Etat;

  it('s’ouvrent avec la maison voisine, sous le même objet tant que rien ne change', () => {
    const tenu = secteurOuvertPar(etat, b);
    expect(tenu.decors.map((d) => d.id)).toEqual(['sien', 'pres']);
    expect(secteurOuvertPar({ ...etat }, b)).toBe(tenu);
  });

  it('retournent à leur secteur, et un décor neuf va à celui de la maison', () => {
    const [rue, ilot] = avecLesDecors(etat, b, [decor('sien', 1), decor('pres', 4), decor('neuf', 2)]);
    expect(rue.decors.map((d) => [d.id, d.pos.x])).toEqual([['pres', 4], ['loin', 300]]);
    expect(ilot.decors.map((d) => d.id)).toEqual(['sien', 'neuf']);
    expect(avecLesDecors(etat, b, [decor('sien', 1)])[0].decors.map((d) => d.id)).toEqual(['loin']);
  });
});

describe('volet « Intérieur » de l’Atelier des villes', () => {
  let m: ReturnType<typeof monte>;
  beforeEach(() => { vi.useFakeTimers(); m = monte(); });
  afterEach(() => { vi.useRealTimers(); });
  /** La porte de la rue donne dans la pièce de gauche. */
  const deuxPieces = () => {
    m.interieur.terminer('piece', [angles[0], { x: 2.5, y: 0 }, { x: 2.5, y: 3 }, angles[3]]);
    m.interieur.terminer('piece', [{ x: 2.5, y: 0 }, angles[1], angles[2], { x: 2.5, y: 3 }]);
  };

  it('une maison sans bâtiment montre l’escalier calculé, que « Reprendre » écrit', () => {
    expect(m.dedans()).toEqual(['Escalier vers étage 1 · calculé']);
    expect(m.batiments()).toEqual([]);
    m.cadre.querySelector<HTMLButtonElement>('[data-fixer-les-volees]')!.click();
    expect(m.batiments()).toMatchObject([{ id: 'maison', emprises: ['maison'], passages: [{ type: 'volee', niveau: 0 }] }]);
  });

  it('une pièce et un escalier s’écrivent au relevé ; une pièce qu’on n’atteint pas se signale jusqu’à sa porte', () => {
    deuxPieces();
    m.interieur.terminer('volee', [{ x: 0.5, y: 2.6 }, { x: 0.5, y: 0.9 }]);
    m.revoir();
    expect(m.batiments()[0].pieces?.map((p) => p.contour[1])).toEqual([{ x: 105, z: 200 }, { x: 108, z: 200 }]);
    expect(m.batiments()[0].passages).toMatchObject([{ type: 'volee', trajet: [{ x: 101, z: 205.2 }, { x: 101, z: 201.8 }] }]);
    const isolee = m.signalements().filter((s) => s?.includes('ne s’atteint pas depuis la rue'));
    expect(isolee).toHaveLength(1);
    m.interieur.cliquer('ouverture', { x: 2.6, y: 1.5 });
    m.revoir();
    expect(m.batiments()[0].passages?.[1], 'posée sur l’axe du mur visé').toMatchObject({ type: 'baie', x: 105, z: 203, battant: 'ferme' });
    expect(m.signalements().filter((s) => s?.includes('ne s’atteint pas depuis la rue'))).toEqual([]);
  });

  it('tirer l’angle commun de deux pièces les garde jointes ; retirer tout rend la maison sans bâtiment', () => {
    deuxPieces();
    m.revoir();
    const rang = m.interieur.poignees().findIndex((p) => p.x === 2.5 && p.y === 0);
    m.interieur.tirer(rang, { x: 3, y: 0 });
    expect(m.batiments()[0].pieces?.map((p) => p.contour.filter((q) => q.x === 106 && q.z === 200).length)).toEqual([1, 1]);
    for (let n = 0; n < 2; n++) {
      m.revoir();
      if (m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.hidden) m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id]')!.click();
      m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    }
    expect(m.batiments()).toEqual([]);
  });

  /** Pose le meuble `prop` d'un clic en (x, y), en cases du plan. */
  const poser = (prop: string, x: number, y: number) => {
    m.cadre.querySelector<HTMLSelectElement>('[data-meuble-a-poser]')!.value = prop;
    m.interieur.cliquer('meuble', { x, y });
  };
  const pose = (rang = 0) => trace.poseDuMeuble(m.decors()[rang], repere, catalogue);

  it('un meuble posé près d’un mur s’y adosse, et se place où l’on clique loin des murs', () => {
    poser('lit', 0.6, 1.5);
    expect(pose().lacet, 'dos au mur de gauche, il regarde l’est').toBe(90);
    const dos = Math.min(...trace.contourDuMeuble(m.decors()[0], repere, catalogue).map((p) => p.x)), parement = 100 + RETOUR_DE_POSE_M;
    expect(dos - parement).toBeGreaterThan(0);
    expect(dos - parement).toBeLessThan(0.05);
    poser('table', 2, 1.4);
    expect(pose(1)).toMatchObject({ x: 104, z: 202.8, lacet: 180, niveau: 0 });
    expect(m.decors().map((d) => d.id)).toEqual(['maison-lit-1', 'maison-table-1']);
  });

  it('un clic dans l’épaisseur de la façade adosse le meuble du côté de la pièce', () => {
    poser('lit', 0.6, 1.5);
    poser('lit', 0.02, 1.5);
    expect(pose(1)).toMatchObject({ x: pose().x, lacet: 90 });
  });

  it('un décor adossé se hausse jusqu’au plafond, ou jusqu’à celui de l’étage sous un vide ; loin d’un mur, il reste au sol', () => {
    const hauteur = m.cadre.querySelector<HTMLInputElement>('[data-surelevation-meuble]')!, cachee = () => m.cadre.querySelector<HTMLElement>('[data-hauteur-fixation]')!.hidden;
    m.interieur.terminer('piece', angles);
    poser('banniere-des-charpentiers', 0.2, 1.5);
    const sousPlafond = Number(hauteur.max);
    expect(sousPlafond).toBeGreaterThan(1);
    expect(sousPlafond, 'un étage de 3 m').toBeLessThan(1.3);
    hauteur.value = '1';
    hauteur.dispatchEvent(new Event('change'));
    expect(m.decors()[0].sureleveM).toBe(1);
    expect(m.cadre.querySelector<HTMLElement>('[data-cap-du-meuble]')!.hidden).toBe(false);
    const niveau = m.cadre.querySelector<HTMLSelectElement>('[data-niveau-interieur]')!;
    const monter = (n: string) => { niveau.value = n; niveau.dispatchEvent(new Event('change')); };
    monter('1');
    m.interieur.terminer('piece', angles);
    m.interieur.terminer('vide', [{ x: 0, y: 0.5 }, { x: 2, y: 0.5 }, { x: 2, y: 2.5 }, { x: 0, y: 2.5 }]);
    monter('0');
    m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id="maison-banniere-des-charpentiers-1"]')!.click();
    expect(Number(hauteur.max) - sousPlafond).toBeCloseTo(3.2, 2);
    poser('banniere-des-charpentiers', 2.8, 1.5);
    expect(cachee()).toBe(true);
  });

  it('un meuble se déplace et se tourne par ses deux poignées, par son cap et par quart de tour, puis se retire', () => {
    poser('table', 2, 1.4);
    m.interieur.tirer(0, { x: 2.5, y: 1.2 });
    expect(pose()).toMatchObject({ x: 105, z: 202.4, lacet: 180 });
    m.interieur.tirer(1, { x: 3.5, y: 1.2 });
    expect(pose()).toMatchObject({ x: 105, z: 202.4, lacet: 90 });
    m.cadre.querySelector<HTMLButtonElement>('[data-quart-de-tour]')!.click();
    expect(pose().lacet).toBe(180);
    const cap = m.cadre.querySelector<HTMLInputElement>('[data-lacet]')!;
    cap.value = '217.5';
    cap.dispatchEvent(new Event('change'));
    expect(pose()).toMatchObject({ x: 105, z: 202.4, lacet: 217.5 });
    cap.value = '44.999';
    cap.dispatchEvent(new Event('change'));
    expect(m.decors()[0]).toMatchObject({ facing: 'E', biaisDeg: -45 });
    m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    expect(m.decors()).toEqual([]);
  });

  it('un meuble se pose dans un souterrain creusé hors de la maison, jamais dans la terre autour', () => {
    const niveau = m.cadre.querySelector<HTMLSelectElement>('[data-niveau-interieur]')!;
    niveau.value = '-1';
    niveau.dispatchEvent(new Event('change'));
    m.interieur.terminer('piece', [{ x: 3, y: 1 }, { x: 9, y: 1 }, { x: 9, y: 2 }, { x: 3, y: 2 }]);
    poser('coffre', 8, 1.5);
    expect(pose()).toMatchObject({ niveau: -1 });
    m.revoir();
    expect(m.dedans().some((l) => l?.startsWith('Coffre'))).toBe(true);
    expect(() => poser('coffre', 8, 3)).toThrow('Restez entre les murs');
  });

  it('trace un couloir par son axe et sa largeur, et dérobe sa porte à la pièce d’où il part', () => {
    const niveau = m.cadre.querySelector<HTMLSelectElement>('[data-niveau-interieur]')!;
    niveau.value = '-1';
    niveau.dispatchEvent(new Event('change'));
    m.interieur.terminer('piece', angles);
    m.cadre.querySelector<HTMLInputElement>('[data-largeur-du-couloir]')!.value = '2';
    m.interieur.terminer('couloir', [{ x: 4, y: 1.5 }, { x: 9, y: 1.5 }]);
    const [cave, couloir] = m.batiments()[0].pieces!;
    expect(couloir.contour.map(({ x, z }) => [x - cave.contour[0].x, z - cave.contour[0].z])).toEqual([[8, 4], [18, 4], [18, 2], [8, 2]]);
    m.interieur.cliquer('ouverture', { x: 4, y: 1.5 });
    m.revoir();
    const offerts = [...m.cadre.querySelectorAll<HTMLElement>('[data-id^="valeur/passages/0/derobee/ajouter/"]')];
    expect(offerts.map((b) => b.textContent!.trim())).toEqual([cave.label, couloir.label]);
    offerts[0].click();
    expect(m.batiments()[0].passages).toMatchObject([{ battant: 'ferme', derobee: { id: cave.id } }]);
  });

  it('ouvre le mur entre deux pièces, en fait un garde-corps, une arcade, puis le rebâtit', () => {
    m.interieur.terminer('piece', [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 3 }, { x: 0, y: 3 }]);
    m.interieur.terminer('piece', [{ x: 2, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 2, y: 3 }]);
    const formes = [1, 2, 3, 4].map(() => { m.interieur.cliquer('mur', { x: 2.05, y: 1.5 }); return m.batiments()[0].limites; });
    expect(formes).toEqual([[{ forme: 'ouverte', entre: ['piece-1', 'piece-2'] }], [{ forme: 'gardeCorps', entre: ['piece-1', 'piece-2'] }], [{ forme: 'arcade', entre: ['piece-1', 'piece-2'], traveeM: 3, matiere: 'stone', epaisseurM: 0.4 }], undefined]);
    expect(() => m.interieur.cliquer('mur', { x: 1, y: 1.5 })).toThrow('Cliquez plus près du bord');
  });

  it('règle la lumière du meuble seul, la déplace et revient au modèle sans changer la pose', () => {
    const lumiere = m.cadre.querySelector<HTMLFieldSetElement>('[data-lumiere-du-meuble]')!;
    const ton = lumiere.querySelector('select')!, rayon = lumiere.querySelector('input')!;
    const changer = (champ: HTMLSelectElement | HTMLInputElement, valeur: string) => {
      champ.value = valeur;
      champ.dispatchEvent(new Event('change'));
    };
    poser('table', 1, 1);
    expect(lumiere.hidden).toBe(true);
    poser('chandelier', 3, 2);
    const [voisin, lampe] = m.decors();
    expect(lumiere.hidden).toBe(false);
    expect([...ton.options].slice(1).map((o) => o.value)).toEqual(catalogue['lightTones.json'].map((t) => t.id));
    changer(ton, 'flamme-argentee');
    expect(m.decors()[1]).toEqual({ ...lampe, light: { tone: { id: 'flamme-argentee' } } });
    changer(rayon, '0');
    expect(m.decors()[1].light).toEqual({ tone: { id: 'flamme-argentee' }, radiusM: 0 });
    changer(rayon, '4.5');
    m.interieur.tirer(0, { x: 2.5, y: 1.2 });
    expect(m.decors()[1].light).toEqual({ tone: { id: 'flamme-argentee' }, radiusM: 4.5 });
    expect(pose(1)).toMatchObject({ x: 105, z: 202.4 });
    const deplace = pose(1);
    changer(ton, '');
    expect(m.decors()[1].light).toEqual({ radiusM: 4.5 });
    changer(rayon, '');
    expect(m.decors()[1]).not.toHaveProperty('light');
    expect(pose(1)).toEqual(deplace);
    expect(m.decors()[0]).toBe(voisin);
  });

  it('fixe un loup centré au-dessus du portail, le retrouve sur la façade et règle sa hauteur sans le tourner', () => {
    const prop = 'tete-de-loup-de-pierre';
    m.cadre.querySelector<HTMLSelectElement>('[data-meuble-a-poser]')!.value = prop;
    m.cadre.querySelector<HTMLInputElement>('[data-cote-facade]')!.value = '2';
    m.cadre.querySelector<HTMLInputElement>('[data-surelevation-facade]')!.value = '1.2';
    m.cadre.querySelector<HTMLButtonElement>('[data-fixer-facade]')!.click();
    expect(m.decors()).toMatchObject([{ id: 'maison-tete-de-loup-de-pierre-1', decor: { id: prop }, sureleveM: 1.2 }]);
    expect(pose()).toMatchObject({ x: 104, lacet: 180, niveau: 0 });
    expect(Math.min(...trace.contourDuMeuble(m.decors()[0], repere, catalogue).map((p) => p.y))).toBeCloseTo(206.02, 2);
    expect(m.signalements()).toEqual([]);
    const ecrite = m.decors()[0];
    const erreurs: string[] = [];
    m = monte(maison, [ecrite], (action) => { try { action(); } catch (e) { erreurs.push((e as Error).message); } });
    expect(m.dedans()).toContain('Tête de loup de pierre · façade');
    m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id="maison-tete-de-loup-de-pierre-1"]')!.click();
    expect(m.interieur.poignees()).toEqual([]);
    expect(m.cadre.querySelector<HTMLElement>('[data-cap-du-meuble]')!.hidden).toBe(true);
    const hauteur = m.cadre.querySelector<HTMLInputElement>('[data-surelevation-meuble]')!;
    expect(hauteur.valueAsNumber).toBe(1.2);
    hauteur.value = '3.3';
    hauteur.dispatchEvent(new Event('change'));
    expect(erreurs).toEqual(['Le décor dépasserait la hauteur du mur.']);
    expect(m.decors()).toEqual([ecrite]);
    expect(hauteur.valueAsNumber).toBe(1.2);
    hauteur.value = '1.5';
    hauteur.dispatchEvent(new Event('change'));
    expect(m.decors()).toEqual([{ ...ecrite, sureleveM: 1.5 }]);
    m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    expect(m.decors()).toEqual([]);
  });

  it('remplace un meuble par le décor à poser, seul ou avec tous ses semblables, chacun à sa place', () => {
    const poses = [[102, 202, 30], [106, 204, 120]].reduce<readonly Decor[]>((decors, [x, z, lacet], i) => trace.poserLeMeuble(decors, `caisse-${i}`, 'caisse', { x, z, lacet, niveau: 0 }, repere, catalogue), []);
    m = monte(maison, poses);
    const remplacer = (id: string, par: string, semblables: boolean) => {
      m.cadre.querySelector<HTMLButtonElement>(`[data-dedans-id="${id}"]`)!.click();
      m.cadre.querySelector<HTMLSelectElement>('[data-meuble-a-poser]')!.value = par;
      m.cadre.querySelector<HTMLInputElement>('[data-semblables]')!.checked = semblables;
      m.cadre.querySelector<HTMLButtonElement>('[data-remplacer]')!.click();
      return m.decors().map((d) => [d.id, d.decor!.id]);
    };
    expect(remplacer('caisse-0', 'caisse-eventree', true)).toEqual([['caisse-0', 'caisse-eventree'], ['caisse-1', 'caisse-eventree']]);
    expect(remplacer('caisse-1', 'tabouret-a-trois-pieds', false)).toEqual([['caisse-0', 'caisse-eventree'], ['caisse-1', 'tabouret-a-trois-pieds']]);
    m.decors().forEach((d, i) => expect(trace.poseDuMeuble(d, repere, catalogue)).toEqual(trace.poseDuMeuble(poses[i], repere, catalogue)));
  });

  it.each(catalogue['trains-de-vie.json'].map(({ id }) => id))('meuble au train de vie « %s » les niveaux vides, et eux seuls, sans rien gêner', (train) => {
    const lit = trace.poserLeMeuble([], 'lit-du-haut', 'lit', { x: 103, z: 203, lacet: 0, niveau: 1 }, repere, catalogue), erreurs: string[] = [];
    m = monte(maison, lit, (action) => { try { action(); } catch (e) { erreurs.push((e as Error).message); } });
    const meubler = () => {
      m.cadre.querySelector<HTMLSelectElement>('[data-train-de-vie]')!.value = train;
      m.cadre.querySelector<HTMLButtonElement>('[data-meubler]')!.click();
    };
    const dits = () => trace.interieurDuTrace([maison], { id: 'maison', emprises: ['maison'] }, { emprises: [maison], decors: m.decors() }, repere, catalogue).signalements;
    const avant = dits();
    meubler();
    expect(m.decors().filter((d) => d.z === 1)).toEqual(lit);
    expect(m.decors().filter((d) => !d.z).length).toBeGreaterThan(1);
    expect(new Set(m.decors().map((d) => d.id)).size).toBe(m.decors().length);
    expect(dits()).toEqual(avant);
    const meublee = m.decors();
    meubler();
    expect(m.decors()).toBe(meublee);
    expect(erreurs).toEqual(['Chaque niveau de cette maison a déjà ses meubles, ou n’a pas la place d’en recevoir.']);
  });

  it('range à la place libre la plus proche le meuble qui barre la porte, et laisse les autres où ils sont', () => {
    const devantLaPorte = { x: 104, z: 205.2, lacet: 0, niveau: 0 }, auMur = { x: 101, z: 204, lacet: 0, niveau: 0 }, erreurs: string[] = [];
    m = monte(maison, trace.poserLeMeuble(trace.poserLeMeuble([], 'coffre', 'coffre', devantLaPorte, repere, catalogue), 'tabouret', 'tabouret-a-trois-pieds', auMur, repere, catalogue),
      (action) => { try { action(); } catch (e) { erreurs.push((e as Error).message); } });
    const dits = () => trace.interieurDuTrace([maison], { id: 'maison', emprises: ['maison'] }, { emprises: [maison], decors: m.decors() }, repere, catalogue).signalements;
    const ranger = () => m.cadre.querySelector<HTMLButtonElement>('[data-ranger]')!.click();
    expect(dits()).toContainEqual(expect.stringContaining('gêne une porte'));
    ranger();
    expect(dits()).toEqual([]);
    expect(trace.poseDuMeuble(m.decors().find((d) => d.id === 'tabouret')!, repere, catalogue)).toMatchObject(auMur);
    ranger();
    expect(erreurs).toEqual(['Aucun meuble de cette maison n’a de meilleure place.']);
  });

  it.each(catalogue['trains-de-vie.json'].map(({ id }) => id))('cloisonne au train de vie « %s » les niveaux d’une pièce, toutes atteintes, une fois', (train) => {
    const erreurs: string[] = [];
    m = monte(maison, [], (action) => { try { action(); } catch (e) { erreurs.push((e as Error).message); } });
    const cloisonner = () => {
      m.cadre.querySelector<HTMLSelectElement>('[data-train-de-vie]')!.value = train;
      m.cadre.querySelector<HTMLButtonElement>('[data-cloisonner]')!.click();
    };
    cloisonner();
    m.revoir();
    const [b] = m.batiments();
    expect(b.pieces!.length).toBeGreaterThan(1);
    expect(m.signalements()).toEqual([]);
    cloisonner();
    expect(m.batiments()).toEqual([b]);
    expect(erreurs).toEqual(['Chaque niveau de cette maison a déjà ses pièces.']);
  });

  it('vide une maison de ses pièces et de ses meubles, sans toucher à la rue ni à sa façade', () => {
    const rue = trace.poserLeMeuble([], 'tonneau-de-la-rue', 'tonneau', { x: 104, z: 209, lacet: 0, niveau: 0 }, repere, catalogue);
    m = monte(maison, trace.poserLeMeuble(rue, 'lit-du-haut', 'lit', { x: 103, z: 203, lacet: 0, niveau: 1 }, repere, catalogue));
    m.cadre.querySelector<HTMLButtonElement>('[data-cloisonner]')!.click();
    expect(m.batiments()[0].pieces!.length).toBeGreaterThan(1);
    m.cadre.querySelector<HTMLButtonElement>('[data-vider]')!.click();
    expect(m.batiments()).toEqual([]);
    expect(m.decors()).toEqual(rue);
  });

  it('refuse une pièce relevée devant la porte d’une mitoyenne que ses propres voisines enclavent', () => {
    const maisonDe = (id: string, x0: number, y0: number, x1: number, y1: number) => trace.creerEmprise(id, [{ x: x0, y: y1 }, { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }], repere, formulaire.empriseNeuve(catalogue));
    const enclavee = maisonDe('enclavee', 4, 0, 6, 3), autour = [maisonDe('nord', 4, -3, 6, 0), maisonDe('sud', 4, 3, 6, 6), maisonDe('fond', 6, -3, 9, 6)];
    const au = (x: number, y: number) => ({ x: 100 + 2 * x, z: 200 + 2 * y });
    const b = { id: 'maison', emprises: ['maison'], pieces: [{ id: 'haute', label: 'Haute', niveau: 0, contour: [au(2.6, 0), au(4, 0), au(4, 3), au(2.6, 3)], releveM: 0.6 }, { id: 'basse', label: 'Basse', niveau: 0, contour: [au(0, 0), au(2.6, 0), au(2.6, 3), au(0, 3)] }] } as Batiment;
    const refus = (emprises: readonly Emprise[]) => trace.interieurDuTrace(emprises, b, { emprises, decors: [] }, repere, catalogue).refus;
    expect(refus([maison, enclavee]), 'elle a sa porte sur la rue').toBeUndefined();
    expect(refus([maison, enclavee, ...autour])).toContain('relevée devant une porte du dehors');
  });

  it('retrouve et retire une fixation dont l’ancre est à plus de quatre mètres du mur', () => {
    const tracee = trace.creerEmprise('halle', angles.map(({ x, y }) => ({ x: 2 * x, y: 2 * y })), repere, formulaire.empriseNeuve(catalogue));
    const halle = { ...tracee, batisseur: { ...tracee.batisseur!, floors: 1, story: 13, h: 13.2 } } as Emprise;
    const tour = trace.fixerEnFacade(halle, 'tour', 'tour-en-ruine', { cote: 0, x: 0, sureleveM: 4, niveau: 0 }, repere, catalogue);
    expect(repere.origineDuReleve.z - trace.poseDuMeuble(tour, repere, catalogue).z).toBeCloseTo(4.32, 2);
    m = monte(halle, [tour]);
    const ligne = m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id="tour"]')!;
    expect(ligne.textContent).toContain('Tour en ruine · façade');
    ligne.click();
    m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    expect(m.decors()).toEqual([]);
  });

  it('garde le bon côté de rue dans les deux sens et refuse les fixations hors mur', () => {
    const poserSur = (e: Emprise, valeurs: Partial<Parameters<typeof trace.fixerEnFacade>[3]>) =>
      trace.fixerEnFacade(e, 'decor', 'tete-de-loup-de-pierre', { cote: 0, x: 0, sureleveM: 0, niveau: 0, ...valeurs }, repere, catalogue);
    const mur = { ...maison, contour: [...angles].reverse() };
    const decale = poserSur(mur, { x: 1 });
    expect(trace.poseDuMeuble(decale, repere, catalogue)).toMatchObject({ x: 105, lacet: 180 });
    expect(decale).not.toHaveProperty('sureleveM');
    const oblique = { ...maison, contour: angles.map(({ x, y }) => ({ x: x - y, y: x + y })) };
    expect(poserSur(oblique, {})).toMatchObject({ facing: 'E', biaisDeg: -45 });
    expect(() => poserSur(maison, { sureleveM: 3.3 })).toThrow('hauteur du mur');
    const retrait = { ...maison, batisseur: { ...maison.batisseur!, retraitsDeNiveau: [{ niveau: 1, cote: 0, retraitM: 0.3 }] } } as Emprise;
    expect(() => poserSur(retrait, { sureleveM: 0.1 })).toThrow('hauteur du mur');
    expect(poserSur(retrait, { cote: 2, sureleveM: 1 })).toHaveProperty('sureleveM', 1);
    for (const valeur of [{ cote: -1 }, { cote: 0.5 }, { cote: 4 }, { x: Infinity }, { x: -4 }, { x: 4 }, { sureleveM: -1 }, { sureleveM: NaN }, { niveau: 1 }]) {
      expect(() => poserSur(maison, valeur)).toThrow();
    }
  });

  it('à l’étage, un meuble ne se pose ni ne se tire hors des murs', () => {
    const niveau = m.cadre.querySelector<HTMLSelectElement>('[data-niveau-interieur]')!;
    niveau.value = '1';
    niveau.dispatchEvent(new Event('change'));
    expect(() => poser('table', 5, 1.4)).toThrow('Restez entre les murs');
    poser('table', 2, 1.4);
    expect(() => m.interieur.tirer(0, { x: 2, y: 4 })).toThrow('Restez entre les murs');
    expect(pose()).toMatchObject({ x: 104, z: 202.8 });
  });

  it('au rez-de-chaussée, la rue reçoit un décor, listé « rue », que ses poignées déplacent, mais pas la maison d’à côté', () => {
    const voisine = { ...maison, id: 'voisine', label: 'La voisine', contour: angles.map(({ x, y }) => ({ x: x + 6, y })) } as Emprise;
    m = monte(maison, [], undefined, [voisine]);
    poser('tonneau', 5, 1.4);
    m.revoir();
    expect(m.dedans()).toContain('Tonneau · rue');
    m.interieur.tirer(0, { x: 5, y: 2 });
    expect(pose()).toMatchObject({ x: 110, z: 204, niveau: 0 });
    expect(() => m.interieur.tirer(0, { x: 7, y: 1 })).toThrow('Ouvrez « La voisine »');
    expect(() => poser('tonneau', 7, 1)).toThrow('Ouvrez « La voisine »');
  });

  it('un décor de la rue loin de tout se retrouve par la maison la plus proche de son secteur, et par elle seule', () => {
    const voisine = { ...maison, id: 'voisine', label: 'La voisine', contour: angles.map(({ x, y }) => ({ x: x + 6, y })) } as Emprise;
    const loin: Decor = { id: 'tonneau-au-loin', kind: 'prop', pos: { x: -9, y: 1 }, decor: { id: 'tonneau' } };
    expect(monte(maison, [loin], undefined, [voisine]).dedans()).toContain('Tonneau · rue');
    expect(monte(voisine, [loin], undefined, [maison]).dedans()).not.toContain('Tonneau · rue');
    const enclos = { id: 'enclos', label: 'Un enclos', style: { id: 'maison' }, contour: angles.map(({ x, y }) => ({ x: x - 9, y })), batisseur: { type: 'cloture', nature: 'mur', h: 1.2 } } as Emprise;
    expect(monte(maison, [loin], undefined, [enclos]).dedans()).toContain('Tonneau · rue');
  });

  it('un décor du secteur logé dans la maison d’un autre se signale chez la plus proche du sien, qui le retire', () => {
    const voisine = { ...maison, id: 'voisine', label: 'La voisine', contour: angles.map(({ x, y }) => ({ x: x + 6, y })) } as Emprise;
    const egare: Decor = { id: 'tonneau-egare', kind: 'prop', pos: { x: 7, y: 1 }, decor: { id: 'tonneau' } };
    const dits = () => m.signalements().filter((s) => s!.includes('La voisine'));
    m = monte(maison, [egare], undefined, [], [voisine]);
    expect(m.dedans()).toContain('Tonneau · rue');
    expect(dits()).toEqual([expect.stringContaining('tonneau-egare')]);
    m = monte(maison, [egare], undefined, [voisine]);
    expect(m.dedans()).not.toContain('Tonneau · rue');
    expect(dits()).toEqual([]);
  });

  it('un ajout dont le mur touche la maison d’à côté se signale, sauf au-dessus de son toit', () => {
    const lanterne = (y: number) => ({ type: 'lanterne', cote: 1, x: 0, y, z: 0.1 }) as const;
    const garnie = { ...maison, ajouts: [...maison.ajouts!, lanterne(2.4), lanterne(9)] } as Emprise;
    const collee = { ...maison, id: 'collee', label: 'La voisine', contour: angles.map(({ x, y }) => ({ x: x + 4, y })) } as Emprise;
    const dits = (voisines: Emprise[]) => monte(garnie, [], undefined, voisines).signalements().filter((s) => s!.includes('La voisine'));
    expect(dits([])).toEqual([]);
    expect(dits([collee])).toEqual([expect.stringMatching(/n° 2\./)]);
  });

  it('une lanterne déplacée ne fait relire la maison qu’au repos, une porte tout de suite', () => {
    const lire = vi.spyOn(trace, 'interieurDuTrace');
    try {
      const lanterne = { type: 'lanterne', cote: 2, x: 2, y: 2.4, z: 0.1 } as const, [porte] = maison.ajouts!;
      m = monte();
      lire.mockClear();
      m.habiller([porte, lanterne]);
      m.habiller([porte, { ...lanterne, x: 2.2 }]);
      expect(lire).not.toHaveBeenCalled();
      vi.runAllTimers();
      expect(lire).toHaveBeenCalledTimes(1);
      m.habiller([{ ...porte, x: 0.4 } as typeof porte, lanterne]);
      expect(lire).toHaveBeenCalledTimes(2);
    } finally {
      lire.mockRestore();
    }
  });

  it('ses signalements se cherchent au repos, et le disent en attendant', () => {
    const vus = () => m.cadre.querySelector('[data-signalements]')!.getAttribute('aria-busy');
    expect(vus()).toBe('true');
    vi.runAllTimers();
    expect(vus()).toBe('false');
  });

  it('une applique clouée laisse le dedans tel quel, un trou dans le mur le change', () => {
    const avec = (modele: 'crane' | 'trou', x: number) => ({ ...maison, ajouts: [...maison.ajouts!, { type: 'applique' as const, modele, cote: 2, x, y: 2.4, z: 0, w: 0.4, h: 0.4, graine: 1 }] });
    expect(trace.memeDedans(avec('crane', 1), avec('crane', 2))).toBe(true);
    expect(trace.memeDedans(avec('trou', 1), avec('trou', 2))).toBe(false);
  });

  it('un tonneau posé sur un autre le suit, et retombe quand on le retire', () => {
    poser('tonneau', 2, 1.4);
    poser('tonneau', 2, 1.4);
    expect(m.decors()[1].sur).toBe('maison-tonneau-1');
    m.revoir();
    m.cadre.querySelector<HTMLButtonElement>('[data-dedans-id="maison-tonneau-1"]')!.click();
    m.interieur.tirer(0, { x: 2.5, y: 1.2 });
    expect([pose(0), pose(1)]).toMatchObject([{ x: 105, z: 202.4 }, { x: 105, z: 202.4 }]);
    m.cadre.querySelector<HTMLButtonElement>('[data-retirer-du-dedans]')!.click();
    expect(m.decors()).toMatchObject([{ id: 'maison-tonneau-2' }]);
    expect(m.decors()[0]).not.toHaveProperty('sur');
  });

  it('un meuble devant la porte de la rue se signale tant qu’il la gêne', () => {
    poser('table', 2, 2.6);
    expect(m.signalements().filter((s) => s?.includes('gêne une porte'))).toHaveLength(1);
    expect(m.dedans()[m.dedans().length - 1]).toContain('mal placé');
    m.interieur.tirer(0, { x: 2, y: 1 });
    expect(m.signalements().filter((s) => s?.includes('gêne une porte'))).toEqual([]);
  });

  it('le foyer d’une maison sans cheminée se signale, et plus une fois la cheminée rendue ; devant une fenêtre, il se signale encore', () => {
    const dePans = { ...maison.batisseur!, genre: 'marchand' };
    m = monte({ ...maison, batisseur: { ...dePans, cheminee: false } } as Emprise);
    poser('cheminee-interieure', 0.4, 2.3);
    expect(m.signalements().filter((s) => s?.includes('n’a aucun conduit'))).toHaveLength(1);
    m = monte({ ...maison, batisseur: { ...dePans, cheminee: true } } as Emprise);
    poser('cheminee-interieure', 0.4, 2.3);
    expect(m.signalements().filter((s) => s?.includes('n’a aucun conduit'))).toEqual([]);
    m.interieur.tirer(0, { x: 0.4, y: 1.5 });
    expect(m.signalements().filter((s) => s?.includes('n’a aucun conduit'))).toHaveLength(1);
  });

  it('un contour qui se croise se refuse, et rien ne s’écrit', () => {
    expect(() => m.interieur.terminer('piece', [angles[0], angles[2], angles[1], angles[3]])).toThrow('Le contour se croise.');
    expect(m.batiments()).toEqual([]);
  });
});
