// @vitest-environment jsdom
/** Un choix important en scène : ce que chaque voie donne, le geste qui l'engage, ce qui s'y règle, et la création qui l'ouvre. MyEdO/game#6587 */
import { describe, expect, it } from 'vitest';
import { bouton, entite, ligne, puce, type Bouton, type Choix, type Entite, type Jeu } from '../../src/hote/elements';
import { carteDuChoix, choixDeScene, valeursPresentees, type Allees, type Presentee, type VueDuChoix } from './choixDeScene';
import type { DessinsDeLHote } from './elements';

const DESSINS = { icone: () => ({ trace: '' }), paysage: () => '', fond: () => '', portrait: (id: string) => `<svg data-tete="${id}"></svg>`, figurine: (id: string) => `<svg data-qui="${id}"></svg>` } as unknown as DessinsDeLHote;
const geste = (n: string): Jeu => ({ type: n, args: [] });
const voie = (id: string, o: Partial<Bouton> = {}, sorte = 'presentation/gods'): Presentee => ({
  ...bouton(id, id, geste(id)), ...o,
  presentation: {
    ...entite(sorte, `Le ${id}`, [
      ligne('sous', `Sous ${id}`), ligne('question', 'Quel dieu ?'), ligne('propos', `Propos ${id}`), ligne('engager', `Servir ${id}`),
      puce('fait/prix', 'Prix', '100 PX'), entite('prodiges/0', 'Ses Bénédictions', [puce('p0', 'Protection', null)]), entite('interdits', 'Ce qu’il interdit', [ligne('i0', 'Mentir')]),
    ]),
  } as Entite,
});
const ALLEES: Allees = { regarder: (v) => `data-vu="${v.id}"`, engager: (v) => `data-pris="${v.id}"`, quitter: 'data-sorti' };
const lire = (v: Partial<VueDuChoix> & Pick<VueDuChoix, 'sorte'>): HTMLElement => Object.assign(document.createElement('div'), {
  innerHTML: choixDeScene({ titre: 'La foi', sous: '', regardee: v.sorte[0], heros: 'heros', reglages: null, plusieurs: null, allees: ALLEES, refus: null, ...v }, DESSINS),
});
const textes = (e: ParentNode, sel: string) => [...e.querySelectorAll(sel)].map((x) => x.textContent!.trim());
const appel = (e: ParentNode) => e.querySelector<HTMLElement>('.gs-appel')!;

describe('un choix important en scène (MyEdO/game#6587)', () => {
  it('les valeurs présentées se groupent par sorte, les autres restent à leur liste', () => {
    const valeurs = [voie('sigmar'), bouton('aucun', 'Aucun', geste('aucun')), voie('feu', {}, 'presentation/domains'), voie('ulric')];
    expect(valeursPresentees({ valeurs }).map((s) => s.map((v) => v.id))).toEqual([['sigmar', 'ulric'], ['feu']]);
  });

  it('sa carte pose la question et compte les voies, puis nomme celle qui est prise', () => {
    const carte = (sorte: Presentee[]) => Object.assign(document.createElement('div'), { innerHTML: carteDuChoix(sorte, ALLEES.regarder, DESSINS) });
    const ouverte = carte([voie('sigmar', { refus: 'Trop cher.' }), voie('ulric')]), prise = carte([voie('sigmar'), voie('ulric', { presse: true })]);
    expect([ouverte.textContent, ouverte.querySelector('[data-vu]')!.getAttribute('data-vu')]).toEqual([expect.stringMatching(/Quel dieu \?.*2 voies/s), 'ulric']);
    expect([prise.textContent, prise.querySelector('[data-vu]')!.getAttribute('data-vu')]).toEqual([expect.stringMatching(/Le ulric.*Sous ulric/s), 'ulric']);
  });

  it('la regardée dit ce qu’elle est, ce qu’elle donne et ce qu’elle interdit ; l’écu de chacune mène à elle', () => {
    const page = lire({ sorte: [voie('sigmar'), voie('ulric')] });
    expect([textes(page, 'h1'), textes(page, '.gs-regardee > *'), textes(page, '.gs-presentation > p'), textes(page, '.gs-faits > div'), textes(page, '.gs-presentation h3')]).toEqual([['La foi'], ['', 'Le sigmar', 'Sous sigmar'], ['Propos sigmar'], ['Prix100 PX'], ['Ses Bénédictions', 'Ce qu’il interdit']]);
    expect([...page.querySelectorAll<HTMLElement>('.gs-offres button')].map((b) => [b.dataset.vu, b.classList.contains('vu')])).toEqual([['sigmar', true], ['ulric', false]]);
    expect(page.querySelector('.gs-bande-debout [data-qui="heros"]')).not.toBeNull();
    expect(lire({ sorte: [voie('sigmar')], heros: null }).querySelector('[data-qui]')).toBeNull();
  });

  it('le geste l’engage ou dit ce qui le refuse ; une fois prise, il revient à la page', () => {
    expect([appel(lire({ sorte: [voie('sigmar')] })).dataset.pris, appel(lire({ sorte: [voie('sigmar')] })).textContent]).toEqual(['sigmar', expect.stringContaining('Servir sigmar')]);
    const refusee = appel(lire({ sorte: [voie('sigmar', { refus: 'Il manque 20 PX.' })] }));
    expect([refusee.getAttribute('aria-disabled'), refusee.textContent]).toEqual(['true', expect.stringContaining('Il manque 20 PX.')]);
    expect('sorti' in appel(lire({ sorte: [voie('sigmar', { presse: true })] })).dataset).toBe(true);
  });

  it('ce qui se règle n’apparaît qu’une fois prise, d’un cran à l’autre ou ligne à ligne ; elle se garde quand tout est choisi', () => {
    const reglage = (id: string, prise: number, echelle?: true): Choix => ({
      type: 'choix', id, ton: 'neutre', libelle: id, focus: false, refus: null, ...(echelle ? { echelle } : {}), valeurs: [0, 1, 2].map((k) => ({ ...bouton(`${id}/${k}`, `${id} ${k}`, geste(`${id}/${k}`)), presse: k === prise })),
    } as Choix);
    const reglages = [reglage('apport', 0, true), reglage('preteur', -1)];
    expect(lire({ sorte: [voie('taverne')], reglages }).querySelector('.moins-plus')).toBeNull();
    const page = lire({ sorte: [voie('taverne', { presse: true })], reglages });
    const crans = [...page.querySelectorAll<HTMLButtonElement>('.moins-plus > button')];
    expect([textes(page, '.moins-plus > .chiffres'), crans.map((b) => [b.disabled || b.getAttribute('aria-disabled') === 'true', b.dataset.id ?? null])]).toEqual([['apport 0'], [[true, null], [false, 'apport/1']]]);
    expect([...page.querySelectorAll<HTMLElement>('.gs-presentation .gs-modes > button')].map((l) => [l.dataset.id, l.dataset.vu])).toEqual([0, 1, 2].map((k) => [`preteur/${k}`, 'taverne']));
    expect(appel(page).getAttribute('aria-disabled')).toBe('true');
    expect(appel(lire({ sorte: [voie('taverne', { presse: true })], reglages: [reglages[0], reglage('preteur', 1)] })).getAttribute('aria-disabled')).not.toBe('true');
  });

  it('un sort se choisit dans une galerie : son dessin, ceux déjà pris cochés, ce qu’il en reste, et l’oubli de celui qu’on rend', () => {
    const sort = (id: string, presse = false): Presentee => { const v = voie(id, { presse }, 'presentation/sorts'); return { ...v, presentation: { ...v.presentation, elements: [...v.presentation.elements, { type: 'icone', id: 'dessin', icone: `sort/${id}` }] } }; };
    const sorte = [sort('alerte', true), sort('choc'), sort('drain')];
    const page = lire({ sorte, regardee: sorte[1], plusieurs: { reste: 1, quota: 2 } });
    expect([...page.querySelectorAll('.gs-offres .gs-chose')].map((b) => [b.getAttribute('aria-pressed') === 'true', b.classList.contains('vu') ? 'true' : 'false'])).toEqual([[true, 'false'], [false, 'true'], [false, 'false']]);
    expect([appel(page).dataset.pris, appel(page).textContent]).toEqual(['choc', expect.stringContaining('1 sur 2')]);
    const prise = lire({ sorte, plusieurs: { reste: 1, quota: 2 } });
    expect([appel(prise).getAttribute('aria-disabled'), appel(prise).textContent]).toEqual(['true', expect.stringContaining('Encore 1 à choisir')]);
    expect(prise.querySelector('.gs-outils [data-pris="alerte"]')?.textContent).toContain('Oublier');
    const pleine = lire({ sorte: [sort('alerte', true), sort('choc', true)], plusieurs: { reste: 0, quota: 2 } });
    expect(['sorti' in appel(pleine).dataset, appel(pleine).getAttribute('aria-disabled')]).toEqual([true, null]);
  });

  it('un achat dit son prix sur son geste', () => {
    expect(appel(lire({ sorte: [voie('choc', { detail: '50 PX' })] })).textContent).toContain('50 PX');
  });
});
