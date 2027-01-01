// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { reconnaitreLesGestes, zoomDuChamp } from './gestes';
import { reposerLesRondsDuZoom, rondsDuZoom } from './kit';

/** Une surface dont un bouton est l'enfant, ses gestes reconnus, des seuls `boutons` qui glissent s'il en est, ce qu'ils
 *  demandent relevé, les clics que son parent reçoit et les captures du pointeur. */
function surface(boutons?: readonly number[]) {
  const parent = document.createElement('div');
  const el = document.createElement('div');
  const bouton = document.createElement('button');
  el.append(bouton);
  parent.append(el);
  document.body.append(parent);
  const releve = { glisser: [] as number[][], zoomer: [] as unknown[][], clics: 0, captures: 0 };
  parent.addEventListener('click', () => { releve.clics++; });
  el.setPointerCapture = () => { releve.captures++; };
  reconnaitreLesGestes(el, { glisser: (dx, dy) => releve.glisser.push([dx, dy]), zoomer: (pas, point) => releve.zoomer.push([pas, point]), boutons });
  const pointeur = (type: string, x: number, y: number, button = 0) => bouton.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button }));
  const cliquer = () => bouton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return { el, releve, pointeur, cliquer };
}

describe('les gestes du pointeur du kit (#6549)', () => {
  it('une surface qui glisse change son seul curseur, pas celui de ce qu’elle porte (MyEdO/game#7797)', () => {
    const { el, pointeur } = surface();
    const bouton = el.firstElementChild!;
    const profond = bouton.appendChild(document.createElement('i'));
    const style = document.createElement('style');
    style.textContent = readFileSync('hotes/kit/kit.css', 'utf8');
    document.head.append(style);
    el.style.setProperty('--repos', 'grab');
    const curseurs = () => [el, bouton, profond].map((x) => getComputedStyle(x).cursor);
    const repos = curseurs();
    pointeur('pointerdown', 10, 10);
    pointeur('pointermove', 30, 10);
    const glisse = curseurs();
    pointeur('pointerup', 30, 10);
    style.remove();
    expect([glisse[0], glisse.slice(1)]).toEqual(['grabbing', repos.slice(1)]);
  });

  it('un appui qui reste sous le seuil ne glisse pas, et son clic passe', () => {
    vi.useFakeTimers();
    const { releve, pointeur, cliquer } = surface();
    pointeur('pointerdown', 10, 10);
    pointeur('pointermove', 13, 12);
    pointeur('pointerup', 13, 12);
    cliquer();
    vi.runAllTimers();
    expect([releve.glisser, releve.clics]).toEqual([[], 1]);
    vi.useRealTimers();
  });

  it('un appui au-delà du seuil glisse des pixels parcourus depuis le pas précédent, porte `glisse`, et son clic s’arrête à la surface ; le suivant passe', () => {
    vi.useFakeTimers();
    const { el, releve, pointeur, cliquer } = surface();
    pointeur('pointerdown', 10, 10);
    pointeur('pointermove', 18, 10);
    expect(el.classList.contains('glisse')).toBe(true);
    pointeur('pointermove', 20, 4);
    pointeur('pointerup', 20, 4);
    expect(el.classList.contains('glisse')).toBe(false);
    cliquer();
    vi.runAllTimers();
    expect([releve.glisser, releve.clics]).toEqual([[[8, 0], [2, -6]], 0]);
    pointeur('pointerdown', 30, 30);
    pointeur('pointerup', 30, 30);
    cliquer();
    expect(releve.clics).toBe(1);
    vi.useRealTimers();
  });

  it('le relâchement arrête le glisser immédiatement et laisse passer le clic suivant', () => {
    const { releve, pointeur, cliquer } = surface([1]);
    pointeur('pointerdown', 10, 10, 1);
    pointeur('pointermove', 30, 10);
    pointeur('pointerup', 30, 10, 1);
    pointeur('pointermove', 55, 10);
    pointeur('pointerdown', 55, 10, 0);
    cliquer();
    expect([releve.glisser, releve.clics]).toEqual([[[20, 0]], 1]);
  });

  it('la molette cumule ses pas en crans : vers le haut rapproche, vers le bas éloigne, autour du pointeur', () => {
    const { el, releve } = surface();
    const molette = (deltaY: number) => el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, clientX: 40, clientY: 50 }));
    molette(-30);
    expect(releve.zoomer).toEqual([]);
    molette(-30);
    molette(100);
    expect(releve.zoomer).toEqual([[1, { x: 40, y: 50 }], [-1, { x: 40, y: 50 }]]);
  });

  it('deux doigts qui s’écartent rapprochent autour de leur milieu, qui se resserrent éloignent, sans glisser ; le doigt qui reste reprend le glisser (MyEdO/game#7898)', () => {
    const { el, releve } = surface();
    const doigt = (type: string, pointerId: number, x: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId, pointerType: 'touch', clientX: x, clientY: 50 }));
    doigt('pointerdown', 1, 100);
    doigt('pointerdown', 2, 200);
    doigt('pointermove', 2, 210);
    expect(releve.zoomer).toEqual([]);
    doigt('pointermove', 2, 220);
    expect(releve.zoomer).toEqual([[1, { x: 160, y: 50 }]]);
    doigt('pointermove', 2, 200);
    expect(releve.zoomer[1]).toEqual([-1, { x: 150, y: 50 }]);
    expect(releve.glisser).toEqual([]);
    doigt('pointerup', 2, 200);
    doigt('pointermove', 1, 110);
    expect([releve.glisser, releve.zoomer.length]).toEqual([[[10, 0]], 2]);
    doigt('pointerup', 1, 110);
  });

  it('seul un appui d’un bouton qui glisse glisse : l’appui d’un autre ne glisse pas, ne tient pas le pointeur, et son clic passe (#6789)', () => {
    vi.useFakeTimers();
    const { el, releve, pointeur, cliquer } = surface([1]);
    pointeur('pointerdown', 10, 10, 0);
    pointeur('pointermove', 30, 10);
    pointeur('pointerup', 30, 10);
    cliquer();
    vi.runAllTimers();
    expect([releve.glisser, releve.captures, el.classList.contains('glisse'), releve.clics]).toEqual([[], 0, false, 1]);
    pointeur('pointerdown', 10, 10, 1);
    pointeur('pointermove', 30, 10);
    expect([releve.glisser, releve.captures]).toEqual([[[20, 0]], 1]);
    vi.useRealTimers();
  });
});

/** Un champ de 200 × 100 pixels au coin (0, 0) de l'écran, qui défile autour de son cadre ; le cadre, au coin (10, 20) du
 *  champ, a la largeur de son dessin de 100 pixels à l'échelle posée ; la pile des ronds du zoom sœur du champ ; son zoom
 *  aux `bornes`, et les échelles posées. */
function champ(bornes: { loin: number; pres: number }) {
  const parent = document.createElement('div');
  const el = document.createElement('div');
  const cadre = document.createElement('div');
  el.append(cadre);
  parent.append(el);
  const dessins = { zoomAvant: { trace: '' }, zoomArriere: { trace: '' } };
  parent.insertAdjacentHTML('beforeend', rondsDuZoom(dessins));
  document.body.append(parent);
  const poses: number[] = [];
  const posee = () => poses[poses.length - 1];
  el.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  cadre.getBoundingClientRect = () => new DOMRect(10 - el.scrollLeft, 20 - el.scrollTop, 100 * posee(), 50 * posee());
  for (const axe of ['scrollLeft', 'scrollTop']) {
    let v = 0;
    Object.defineProperty(el, axe, { get: () => v, set: (n: number) => { v = n; } });
  }
  const zoom = zoomDuChamp(el, { bornes, poser: (k) => poses.push(k), borner: (_, reste) => reposerLesRondsDuZoom(parent.querySelector('.ronds-du-zoom')!, rondsDuZoom(dessins, reste)) });
  const fermes = () => ['1', '-1'].map((pas) => parent.querySelector<HTMLButtonElement>(`.ronds-du-zoom [data-zoom="${pas}"]`)!.disabled);
  /** Le point du dessin, à l'échelle 1, sous le point (x, y) de l'écran. */
  const sous = (x: number, y: number) => {
    const r = cadre.getBoundingClientRect();
    return [(x - r.left) / posee(), (y - r.top) / posee()];
  };
  return { zoom, poses, posee, fermes, sous, parent };
}

describe('le zoom à crans d’un champ qui défile (`zoomDuChamp`, #6789)', () => {
  it('`cadrer` pose l’échelle d’ouverture, fois le cran gardé, entre les bornes', () => {
    const { zoom, poses } = champ({ loin: 0.5, pres: 2 });
    zoom.cadrer(0.8);
    zoom.zoomer(1);
    zoom.cadrer(1.2);
    zoom.cadrer(3);
    expect(poses).toEqual([0.8, 1, 1.5, 2]);
  });

  it('un cran garde sous le pointeur le point du dessin qu’il désigne', () => {
    const { zoom, sous } = champ({ loin: 0.5, pres: 2 });
    zoom.cadrer(1);
    const avant = sous(60, 50);
    zoom.zoomer(1, { x: 60, y: 50 });
    expect(sous(60, 50)).toEqual(avant);
    expect(avant).toEqual([50, 30]);
    const ailleurs = sous(90, 30);
    zoom.zoomer(-1, { x: 90, y: 30 });
    zoom.zoomer(-1, { x: 90, y: 30 });
    expect(sous(90, 30).map((v) => +v.toFixed(9))).toEqual(ailleurs.map((v) => +v.toFixed(9)));
  });

  it('la borne atteinte ferme son rond, dans une pile neuve à la place de l’ancienne, et le cran ne la passe pas', () => {
    const { zoom, posee, fermes, parent } = champ({ loin: 0.8, pres: 1.25 });
    zoom.cadrer(1);
    expect(fermes()).toEqual([false, false]);
    zoom.zoomer(1);
    expect([posee(), fermes()]).toEqual([1.25, [true, false]]);
    zoom.zoomer(1);
    expect(posee()).toBe(1.25);
    zoom.zoomer(-1);
    zoom.zoomer(-1);
    expect([posee(), fermes(), parent.querySelectorAll('.ronds-du-zoom').length]).toEqual([0.8, [false, true], 1]);
  });
});
