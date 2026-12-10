// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { reconnaitreLesGestes } from './gestes';

/** Une surface dont un bouton est l'enfant, ses gestes reconnus, ce qu'ils demandent relevé, et les clics que son parent
 *  reçoit. */
function surface() {
  const parent = document.createElement('div');
  const el = document.createElement('div');
  const bouton = document.createElement('button');
  el.append(bouton);
  parent.append(el);
  document.body.append(parent);
  const releve = { glisser: [] as number[][], zoomer: [] as unknown[][], clics: 0 };
  parent.addEventListener('click', () => { releve.clics++; });
  reconnaitreLesGestes(el, { glisser: (dx, dy) => releve.glisser.push([dx, dy]), zoomer: (pas, point) => releve.zoomer.push([pas, point]) });
  const pointeur = (type: string, x: number, y: number) => bouton.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y }));
  const cliquer = () => bouton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  return { el, releve, pointeur, cliquer };
}

describe('les gestes du pointeur du kit (#6549)', () => {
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

  it('la molette cumule ses pas en crans : vers le haut rapproche, vers le bas éloigne, autour du pointeur', () => {
    const { el, releve } = surface();
    const molette = (deltaY: number) => el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY, clientX: 40, clientY: 50 }));
    molette(-30);
    expect(releve.zoomer).toEqual([]);
    molette(-30);
    molette(100);
    expect(releve.zoomer).toEqual([[1, { x: 40, y: 50 }], [-1, { x: 40, y: 50 }]]);
  });
});
