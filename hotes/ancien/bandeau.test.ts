// @vitest-environment jsdom
// MyEdO/game#7160
import { expect, it } from 'vitest';
import type { Entite } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { jeuDuClic, type DessinsDeLHote } from '../kit/elements';

const dessins = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', figurine: () => '',
  portrait: (id: string, taille?: string, choisi?: boolean) => `<i class="buste" data-de="${id}" data-taille="${taille}"${choisi ? ' data-choisi' : ''}></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
} satisfies DessinsDeLHote;

/** Un héros du groupe comme `herosDuGroupe` le pose : portrait, carrière, Blessures, le bouton de sa fiche (`lue`). */
const heros = (id: string, nom: string, lue: boolean): Entite => ({
  type: 'entite', id: `heros/${id}`, ton: 'neutre', nom, elements: [
    { type: 'portrait', id: 'portrait', combattant: id },
    { type: 'ligne', id: 'carriere', ton: 'neutre', texte: 'Soldate', detail: null, touche: null },
    { type: 'jauge', id: 'blessures', ton: 'neutre', libelle: 'Blessures', courant: 8, max: 14, texte: '8 / 14' },
    { type: 'bouton', id: `fiche/${id}`, libelle: 'Fiche', jeu: { fiche: lue ? null : { porteur: id } }, presse: lue, focus: false, detail: null, touche: null, refus: null },
  ],
});
const poser = (cases: Entite[]) => {
  const page = document.createElement('div');
  page.innerHTML = bandeauDesHeros(cases, dessins);
  return page;
};

it('pose une case par héros au socle, celui dont la fiche est ouverte en lumière, la case ouvrant sa fiche', () => {
  const page = poser([heros('greta', 'Greta', true), heros('bjorn', 'Bjorn', false)]);
  const cases = [...page.querySelectorAll<HTMLElement>('#bandeau[data-piece="socle"] [data-place^="socle/case-"] > .case-du-heros')];
  expect(cases.map((c) => [c.dataset.id, c.classList.contains('choisi'), c.getAttribute('aria-pressed'), c.querySelector('[data-choisi]') !== null, c.querySelector('.pv')!.textContent]))
    .toEqual([['heros/greta', true, 'true', true, '8 / 14'], ['heros/bjorn', false, 'false', false, '8 / 14']]);
  expect(jeuDuClic(cases[1]!.querySelector('.nom-propre'))).toEqual({ fiche: { porteur: 'bjorn' } });
});

it('au-delà de quatre héros, serre toutes les cases sur deux rangées, leurs portraits petits', () => {
  const page = poser(['a', 'b', 'c', 'd', 'e'].map((id) => heros(id, id, false)));
  expect(page.querySelectorAll('[data-place^="socle/case-"]')).toHaveLength(0);
  expect([...page.querySelectorAll('.cases-du-bandeau[data-defile] > .place > .case-du-heros > .buste')].map((b) => b.getAttribute('data-taille'))).toEqual(Array(5).fill('petit'));
  expect([...page.querySelectorAll<HTMLElement>('.case-du-heros .qui')].map((q) => q.dataset.bulle), 'un nom coupé se lit au survol').toEqual(['a', 'b', 'c', 'd', 'e']);
  const mesures = [...poser(['Blasius Lindtmann-Hohenstein', 'b', 'c', 'd', 'e'].map((n) => heros(n, n, false))).querySelectorAll<HTMLElement>('.case-du-heros')].map((c) => [c.style.getPropertyValue('--signes'), c.style.getPropertyValue('--lettres')]);
  expect(mesures.slice(0, 2), 'les signes du nom, et ceux de son plus long morceau insécable').toEqual([['28', '10'], ['1', '1']]);
});

it('dit les États d’un héros sur une ligne : le premier, puis le compte des autres, nommés au survol ; aux cases serrées, à la place de sa carrière', () => {
  const etat = (id: string, libelle: string, valeur: string) => ({ type: 'puce' as const, id: `etat/${id}`, ton: 'alerte' as const, libelle, valeur, detail: null, jeu: null });
  const atteint = (id: string): Entite => {
    const h = heros(id, id, false);
    return { ...h, elements: [...h.elements, etat('inconscient', 'Inconscient', '1'), etat('hemorragique', 'Hémorragique', '2'), etat('a-terre', 'À terre', '1')] };
  };
  const lus = (page: HTMLElement) => {
    const c = page.querySelector<HTMLElement>('.case-du-heros')!;
    return [c.querySelectorAll('.puces-en-ligne').length, c.querySelectorAll('.puces-en-ligne [data-id]').length, c.querySelector('.autres')!.textContent, c.querySelector<HTMLElement>('.autres')!.dataset.bulle, c.textContent!.includes('Soldate')];
  };
  expect(lus(poser([atteint('a')]))).toEqual([1, 1, '+2', 'Hémorragique 2, À terre 1', true]);
  expect(lus(poser(['a', 'b', 'c', 'd', 'e'].map(atteint)))).toEqual([1, 1, '+2', 'Hémorragique 2, À terre 1', false]);
});
