// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { cadre, jauge, plaque } from './kit';

/** Le fragment HTML `html` posé dans un conteneur. */
const poser = (html: string) => {
  const hote = document.createElement('div');
  hote.innerHTML = html;
  return hote;
};

describe('les primitives du kit', () => {
  it('la plaque est un bouton : fermée, il ne se presse pas ; armée, elle porte l’appel principal', () => {
    const fermee = poser(plaque('Partir', 'data-a="partir"', { fermee: true })).querySelector('button')!;
    const armee = poser(plaque('Partir', 'data-a="partir"', { armee: true })).querySelector('button')!;
    expect(fermee.disabled).toBe(true);
    expect(fermee.classList.contains('fermee')).toBe(true);
    expect(armee.disabled).toBe(false);
    expect(armee.classList.contains('armee')).toBe(true);
    expect(armee.dataset.a).toBe('partir');
  });

  it('la jauge borne sa part entre vide et pleine', () => {
    const largeur = (part: number) => poser(jauge(part)).querySelector<HTMLElement>('.jauge > i')!.style.width;
    expect([largeur(-1), largeur(0.25), largeur(2)]).toEqual(['0%', '25%', '100%']);
  });

  it('le cadre pose son contenu dans son fond, et son ruban sur lui', () => {
    const c = poser(cadre('<p>corps</p>', { ruban: 'Titre', fond: 'parchemin' })).firstElementChild!;
    expect(c.querySelector(':scope > .fond.parchemin > p')?.textContent).toBe('corps');
    expect(c.querySelector(':scope > .ruban')?.textContent).toBe('Titre');
  });
});
