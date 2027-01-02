// @vitest-environment jsdom
// MyEdO/game#7981
import { describe, expect, it, vi } from 'vitest';
import { flotterSur, quiCachent, seRetirer, soulever, tenirLaScene } from './gestesDesPions';
import { aCote, bouscules, corpsDe, deSesPiedsASaRage, emporteContreLesSiens, hautDuMot, placeDuChiffre } from './mesuresDesPions';

/** Un pion au pied `[x, y]`, haut de `haut`, à l'échelle `s`. */
function pion([x, y]: readonly [number, number], { haut = 98, s = 1, classe = '' } = {}): HTMLElement {
  const el = document.createElement('div');
  Object.assign(el.dataset, { px: String(x), py: String(y) });
  el.style.setProperty('--haut', `${haut}px`); el.style.setProperty('--s', String(s)); el.className = classe;
  return el;
}

describe('ce qui s’écrit sur un pion', () => {
  it('le chiffre naît au-dessus de lui, et du côté libre quand un autre s’y tient', () => {
    const lui = pion([0, 0]);
    expect(placeDuChiffre(lui, [lui])[0]).toBe(0);
    const [dx] = placeDuChiffre(lui, [lui, pion([10, -60])]);
    expect(Math.abs(dx)).toBeGreaterThan(20);
    expect(Math.sign(placeDuChiffre(lui, [lui, pion([10, -60]), pion([50, -20])])[0])).toBe(-1);
  });

  it('garde toute la montée du chiffre en vue au bord supérieur du champ', () => {
    const champ = document.createElement('div'), lui = pion([80, 180], { s: 1.5 });
    Object.defineProperty(champ, 'clientWidth', { value: 800 });
    const [dx, dy] = placeDuChiffre(lui, [lui], [], 20, { champ, cadre: champ, coin: { x: 0, y: 0 }, k: 2, libre: { gauche: 0, droite: 800, bas: 600 } });
    expect(dx).toBeGreaterThan(0);
    expect(180 + (dy - 34) * 1.5).toBeGreaterThanOrEqual(0);
  });

  it('le chiffre de qui est couché naît sous lui', () => {
    const lui = pion([0, 0], { classe: 'couche' });
    expect(placeDuChiffre(lui, [lui])[1]).toBeGreaterThan(0);
  });

  it('deux états simultanés laissent voir le corps du géant et se lisent sur deux lignes', () => {
    const lui = pion([0, 0], { haut: 175, classe: 'couche' }), eux = [lui, pion([94, 0])];
    const premier = placeDuChiffre(lui, eux, [], 20, undefined, true);
    const second = placeDuChiffre(lui, eux, [premier], 28, undefined, true);
    expect(Math.max(premier[0], second[0])).toBeLessThan(-90);
    expect(Math.abs(premier[1] - second[1])).toBeGreaterThanOrEqual(24);
  });

  it('le mot ne s’écrit pas sur le chiffre qui monte encore de lui', () => {
    const lui = pion([0, 0], { classe: 'couche' }), chiffre = placeDuChiffre(lui, [lui]), mot = placeDuChiffre(lui, [lui], [chiffre], 64);
    expect(Math.abs(mot[1] - chiffre[1])).toBeGreaterThanOrEqual(24);
  });

  it('le mot passe sous son socle quand il s’écrirait sur un autre', () => {
    const lui = pion([0, 0]);
    expect(hautDuMot(lui, [lui, pion([0, -80])])).toBeLessThan(hautDuMot(lui, [lui]));
  });

  it('le nom du sort passe au-dessus de la jauge du combattant derrière le lanceur', () => {
    const lui = pion([0, 0]);
    expect(hautDuMot(lui, [lui, pion([65, -60])], true)).toBeGreaterThan(hautDuMot(lui, [lui], true));
  });
});

describe('un coup dans la mêlée', () => {
  it('un coup lourd chasse le corps, jamais son socle', () => {
    const lui = pion([0, 0]), chasses: string[] = [];
    lui.innerHTML = '<svg class="figurine"><g class="socle"></g><g class="corps"></g></svg><canvas class="figurant"></canvas>';
    for (const q of lui.querySelectorAll('*')) q.animate = (() => { chasses.push(q.getAttribute('class')!); }) as never;
    soulever(lui, 400, 14, 52);
    expect(chasses).toEqual(['corps', 'figurant']);
  });
  it('deux textes sur le même pion ne se recouvrent pas', () => {
    const la = document.createElement('div'), lui = pion([0, 0]);
    lui.dataset.id = 'a'; la.append(lui);
    flotterSur(la, lui, 'Paré', 'defense', '', null); flotterSur(la, lui, 'À Terre', 'etat', '', null);
    const marges = [...la.querySelectorAll<HTMLElement>('.flottant')].map((q) => parseFloat(q.style.marginTop));
    expect(marges[0]).toBeCloseTo(0);
    expect(marges[1]).toBeLessThan(-22 / 17);
  });
  const plateau = (...pions: HTMLElement[]) => { const el = document.createElement('div'); pions.forEach((q) => { q.classList.add('pion'); el.append(q); }); return el; };
  it('laisse la scène à qui agit, et à qui porte encore un texte, jusqu’à la fin du dernier échange', () => {
    const [de, vers] = [pion([0, 0]), pion([60, 0])], la = plateau(de, vers), dits: (() => void)[] = [], horloge = vi.spyOn(performance, 'now').mockReturnValue(0), enScene = () => [la, de, vers].map((q) => q.classList.contains('en-vedette'));
    const plusTard = (faire: () => void) => { dits.push(faire); };
    tenirLaScene(la, [de, vers, null], 500, plusTard);
    horloge.mockReturnValue(300);
    vers.classList.add('dit');
    tenirLaScene(la, [de], 500, plusTard);
    expect(enScene()).toEqual([true, true, true]);
    vers.classList.remove('dit');
    tenirLaScene(la, [de], 500, plusTard);
    expect(enScene()).toEqual([true, true, false]);
    dits[2]();
    expect(enScene()).toEqual([false, false, false]);
    horloge.mockRestore();
  });
  it('garde le petit devant le géant pendant le contact et laisse le témoin s’effacer', () => {
    const petit = pion([0, 0]), grand = pion([0, 65], { s: 2 }), temoin = pion([5, 85]), la = plateau(petit, grand, temoin);
    petit.style.zIndex = '10'; grand.style.zIndex = '20';
    petit.animate = vi.fn();
    const plusTard = vi.fn();
    seRetirer([grand], 480, plusTard);
    tenirLaScene(la, [petit, grand], 900, plusTard);
    seRetirer([petit, grand, temoin], 480, plusTard);
    expect([...la.querySelectorAll('.en-retrait')]).toEqual([temoin]);
    expect(petit.animate).toHaveBeenCalledWith([{ zIndex: 21 }, { zIndex: 21 }], { duration: 900 });
    expect(petit.style.zIndex).toBe('10');
  });
  it('dégage le petit combattant dans le dessin du géant, sans déplacer son socle au premier plan', () => {
    const petit = pion([0, 0]), grand = pion([0, 65], { s: 2 }), la = plateau(petit, grand);
    const toile = document.createElement('canvas');
    toile.className = 'figurant';
    grand.append(toile);
    petit.animate = vi.fn();
    toile.animate = vi.fn();
    tenirLaScene(la, [petit, grand], 900, vi.fn());
    expect(petit.animate).not.toHaveBeenCalled();
    expect(toile.animate).toHaveBeenCalledWith(expect.arrayContaining([{ maskImage: expect.stringContaining('radial-gradient') }]), { duration: 900 });
  });
  it('dégage le témoin au milieu du bond même derrière sa cible', () => {
    const de = pion([0, 0]), vers = pion([90, 0]), temoin = pion([45, -10]), loin = pion([45, -100]);
    expect(quiCachent(plateau(de, vers, temoin, loin), de, vers, [90, -40])).toEqual([temoin]);
  });
  it('efface qui se tient devant l’attaquant ou sa cible', () => {
    const de = pion([0, 0], { classe: 'camp-ennemis' }), vers = pion([60, 0]), devantLui = pion([5, 30]), loin = pion([300, 30]);
    expect(quiCachent(plateau(de, vers, devantLui, loin), de, vers, [60, -50])).toEqual([devantLui]);
    expect(quiCachent(plateau(de, vers, loin), de, vers, [290, -30])).toEqual([loin]);
  });

  it('l’attaquant passe devant un voisin de sa taille, ni un géant devant le petit qu’il couvrirait', () => {
    expect(aCote(pion([0, 0]), pion([60, 0]))).toBe(true);
    expect([100, 60].map((x) => aCote(pion([0, 0], { haut: 200, s: 1.8 }), pion([x, 0])))).toEqual([true, false]);
  });
});

describe('ce qu’un coup vise', () => {
  it('le corps de sa cible, étendu à côté de son pied quand elle est à terre, mesuré de la figure qui frappe', () => {
    const geant = pion([0, 0], { s: 2 });
    expect(corpsDe(geant, pion([80, 20]), [20, 0])).toEqual([30, 10]);
    expect(corpsDe(geant, pion([80, 20], { classe: 'couche' }), [20, 0])[0]).not.toBe(30);
  });

  it('la Psychologie qui l’emporte contre les siens se dit, pas contre l’ennemi ni sans elle', () => {
    const plateau = [['a', 'ennemis'], ['b', 'ennemis'], ['c', 'groupe']].map(([id, camp]) => ({ id, camp })), pas = (kind: string) => ({ plateau, marques: { a: [{ id: { kind, id: 'x' }, couleur: '#fff' }] } }) as unknown as Parameters<typeof emporteContreLesSiens>[2];
    expect(emporteContreLesSiens('a', 'b', pas('psychologie'))?.entite.id).toBe('x');
    expect([emporteContreLesSiens('a', 'c', pas('psychologie')), emporteContreLesSiens('a', 'b', pas('etat')), emporteContreLesSiens('b', 'a', pas('psychologie'))]).toEqual([null, null, null]);
  });
});

describe('le passage d’un géant', () => {
  const chemin = [[0, 0], [60, 0], [120, 0]] as const, geant = pion([0, 0], { haut: 200, s: 1.8 });
  it('écarte les petits qu’il frôle en route, pas ceux qui sont loin, à terre ou à son arrivée', () => {
    const frole = pion([60, 10]), autres = [geant, frole, pion([60, 200]), pion([60, 10], { classe: 'couche' }), pion([122, 4])];
    expect(bouscules(geant, chemin.map(([x, y]) => [x, y]), autres).map(({ q, i }) => [q === frole, i])).toEqual([[true, 1]]);
  });

  it('le petit s’écarte en travers de la route, du côté où il se tient, assez pour que leurs socles se dégagent', () => {
    for (const cote of [-1, 1]) {
      const [{ ecart: [dx, dy] }] = bouscules(geant, chemin.map(([x, y]) => [x, y]), [pion([60, 10 * cote])]);
      expect(Math.abs(dx)).toBeLessThan(1e-9);
      expect(Math.sign(dy)).toBe(cote);
      expect(2 * Math.abs(10 * cote + dy)).toBeCloseTo(30 * 2.8);
    }
  });

  it('la vue montre celui qui enrage de ses pieds jusqu’au-dessus de sa tête', () => {
    const [pieds, haut] = deSesPiedsASaRage(geant, [5, 7]), [, bas] = deSesPiedsASaRage(pion([0, 0]), [5, 7]);
    expect(pieds).toEqual([5, 7]);
    expect(haut[1]).toBeLessThan(bas[1]);
  });

  it('n’écarte pas ses semblables', () => {
    expect(bouscules(pion([0, 0]), chemin.map(([x, y]) => [x, y]), [pion([60, 10])])).toEqual([]);
  });
});
