// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { puce } from '../../src/hote/elements';
import type { MarcheurEnScene } from '../../src/hote/enScene';
import { compagnieDeScene, troupesDe, type VueDeLaCompagnie } from './compagnieDeScene';
import type { DessinsDeLHote } from './elements';

const DESSINS = {
  icone: (id: string) => ({ trace: `<path id="${id}"/>` }), portrait: () => '', figurine: (id: string) => `<svg class="figurine" data-qui="${id}"></svg>`,
} as unknown as DessinsDeLHote;
const LEGER: MarcheurEnScene['charge'] = { porte: 3, limite: 9, cout: null, bulle: 'Au-delà de 9 : −1 en Mouvement', immobile: false };
const homme = (id: string, troupe: string | null, vie: [number, number] = [10, 10], rang?: MarcheurEnScene['rang']): MarcheurEnScene =>
  ({ id, nom: id, qui: troupe, caractere: null, vie, etats: [], rang, px: 0, charge: LEGER, troupe, nommable: false, bete: false, renvoi: { jeu: { type: 'renvoyerLeHeros', args: [id] }, refus: null }, roles: [] });
const BANDE = [
  homme('chef', null, [12, 12], 'chef'), homme('second', null, [12, 12], 'lieutenant'),
  ...['s1', 's2', 's3', 's4', 's5'].map((id, i) => homme(id, 'Skaven', [i ? 10 : 4, 10])), ...['r1', 'r2'].map((id) => homme(id, 'Rat géant')),
];
const VUE: VueDeLaCompagnie = {
  nom: 'Le clan', membres: BANDE, choisi: 'chef', troupe: null, renvoyer: false, route: false, faits: [], bourse: { argent: { gold: 1, silver: 0, brass: 0 } },
  commun: { scores: [], porte: [], sac: [], distingue: [] }, outils: [], gestes: [], suite: null, refus: null,
};
const lire = (v: Partial<VueDeLaCompagnie>): HTMLElement => Object.assign(document.createElement('div'), { innerHTML: compagnieDeScene({ ...VUE, ...v }, DESSINS) });
const qui = (e: ParentNode) => [...e.querySelectorAll<HTMLElement>('[data-qui]')].map((x) => x.dataset.qui);

describe('la page de la bande (MyEdO/game#7875)', () => {
  it('une bande nombreuse se range par troupe, qui a un rang devant ; un petit groupe tient sur un rang', () => {
    const page = lire({});
    expect([...page.querySelectorAll('.gs-troupe')].map((t) => [t.querySelector('b')!.textContent, t.querySelector('small')!.textContent, qui(t), t.querySelector<HTMLElement>('.gs-vie > i')!.style.width])).toEqual([
      ['Skaven', 'Cinq, un blessé', ['s1', 's2', 's3', 's4', 's5'], '88%'], ['Rat géant', 'Deux, tous prêts', ['r1', 'r2'], '100%'],
    ]);
    expect(qui(page.querySelector('.gs-rang')!)).toEqual(['chef', 'second']);
    const petit = lire({ membres: BANDE.slice(0, 8) });
    expect([petit.querySelector('.gs-troupe'), qui(petit.querySelector('.gs-rang')!).length, troupesDe(BANDE.slice(0, 8))]).toEqual([null, 8, []]);
  });

  it('la troupe choisie montre chacun de ses hommes, qui s’ouvre d’un clic ; un de ses hommes choisi, elle reste éclairée', () => {
    const page = lire({ troupe: 'Rat géant' });
    expect([...page.querySelectorAll<HTMLElement>('.gs-panneau [data-membre-en-scene]')].map((b) => b.dataset.membreEnScene)).toEqual(['r1', 'r2']);
    const eclaires = (v: HTMLElement) => [...v.querySelectorAll('[aria-pressed="true"]')].map((b) => b.querySelector('b')!.textContent);
    expect([eclaires(page), eclaires(lire({ choisi: 's2' }))]).toEqual([['Rat géant'], ['Skaven']]);
  });

  it('sous le nom, le rang ou la blessure de qui en a un ; son rang expliqué au survol de son panneau ; ses PX à dépenser à la suite', () => {
    const membres = [homme('chef', null, [12, 12], 'chef'), homme('b', null, [3, 12], 'lieutenant'), { ...homme('s', 'Skaven'), px: 40 }];
    const page = lire({ membres, rangDansLaBande: puce('rang-de-bande/chef', 'Chef', null, 'Il mène la bande.') });
    expect([...page.querySelectorAll('.gs-compagnon > span:not(.gs-pied, .gs-vie, .gs-mesure)')].map((e) => e.textContent)).toEqual(['Votre chef', 'Blessé', 'Skaven 40 PX']);
    expect([...page.querySelectorAll('.gs-px')].map((e) => [e.textContent, e.closest<HTMLElement>('[data-membre-en-scene]')!.dataset.membreEnScene])).toEqual([['40 PX', 's']]);
    const rang = page.querySelector<HTMLElement>('.gs-panneau .gs-ligne')!;
    expect([rang.textContent, rang.dataset.bulle]).toEqual(['Chef', 'Il mène la bande.']);
  });

  it('ses Blessures, puis l’Encombrement de chacun : rouge quand il déborde, ce qu’il coûte en bulle, écrit au panneau de qui est choisi ; une troupe additionne et compte qui porte trop', () => {
    const lourd: MarcheurEnScene['charge'] = { porte: 14, limite: 9, cout: '−1 en Mouvement', bulle: '−1 en Mouvement', immobile: false };
    const membres = BANDE.map((m) => (['chef', 's2', 's4'].includes(m.id) ? { ...m, charge: lourd } : m));
    const lus = (page: ParentNode, ou: string) => [...page.querySelectorAll<HTMLElement>(`${ou} .gs-mesure:has(> .gs-jauge)`)].map((e) => [e.querySelector('em')!.textContent, e.classList.contains('passee'), e.querySelector('small')?.textContent ?? null, e.dataset.bulle ?? null]);
    const page = lire({ membres });
    expect(lus(page, '.gs-rang')).toEqual([['14 / 9', true, null, '−1 en Mouvement'], ['3 / 9', false, null, LEGER.bulle]]);
    expect(lus(page, '.gs-troupes')).toEqual([['37 / 45', true, 'Deux portent trop', 's2 14 / 9 : −1 en Mouvement\ns4 14 / 9 : −1 en Mouvement'], ['6 / 18', false, null, null]]);
    expect(lus(page, '.gs-panneau'), 'et au panneau de qui est choisi').toEqual([['14 / 9', true, '−1 en Mouvement', '−1 en Mouvement']]);
    const troupe = lire({ membres, troupe: 'Skaven' });
    expect([lus(troupe, '.gs-panneau > .gs-corps >').length, [...troupe.querySelectorAll('.gs-panneau .gs-essai:has(.passee) .gs-elu > b')].map((e) => e.textContent)]).toEqual([1, ['s2', 's4']]);
  });

  it('renvoyer se confirme : le geste n’est à presser qu’une fois demandé, et jamais refusé', () => {
    const geste = (v: Partial<VueDeLaCompagnie>) => lire(v).querySelector<HTMLElement>('.gs-panneau [data-jeu*="renvoyerLeHeros"]')?.dataset.jeu ?? null;
    const refuse = BANDE.map((m) => ({ ...m, renvoi: { ...m.renvoi, refus: 'Il se bat' } }));
    expect([geste({}), geste({ renvoyer: true }), geste({ renvoyer: true, membres: refuse })]).toEqual([null, expect.stringContaining('chef'), null]);
  });
});
