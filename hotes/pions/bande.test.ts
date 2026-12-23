// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { catalogueDeTest } from '../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import { setBourseBrass } from '../../src/engine/bourse';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import type { Trauma } from '../../src/engine/types';
import { formatMoney, totalDesBourses } from '../../src/noyau/index';
import type { DessinsDeLHote } from '../kit/elements';
import { monterLeGabarit } from '../kit/gabarits';
import { zoneDeLaBande, type Membre } from './bande';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** Le catalogue de fixture qui porte la Bourse. */
const CATALOGUE = catalogueDeTest({
  'trappings.json': [{
    id: 'bourse', type: 'trappings', label: 'Bourse de test', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, price: null, qualities: [], source: { book: 'livre-de-base', page: 301 },
  }],
});

/** Une séquelle de fixture. */
const sequelle = (uid: string, label: string, issue: Pick<Trauma, 'recoveryDays' | 'needsSurgery'> = {}): Trauma => ({ uid, label, location: 'brasG', ...issue });

/** Un membre de fixture : `sous` sous de cuivre en bourse, ses séquelles. */
function membre(id: string, label: string, sous: number, traumas: Trauma[] = [], dead = false): Membre {
  const c = combattantDeTest({ id, label, kind: 'heros', items: [], traumas, dead });
  setBourseBrass(c, sous, idsDeTest, CATALOGUE);
  return c;
}

/** La bande montrée dans un conteneur, la bourse écrite par le noyau. */
function montrer(membres: Membre[]) {
  const hote = document.createElement('div');
  hote.innerHTML = monterLeGabarit('bande', { 'groupe.heros': zoneDeLaBande(membres, (c) => formatMoney(totalDesBourses([c]))) }, DESSINS, { campement: {
    onglets: [['partie', 'Campement'], ['bande', 'Bande']], onglet: 'bande', bataille: { id: 'bataille', libelle: 'Livrer', refus: null }, formation: [], deployee: false, gestes: [],
    ouvrir: { type: 'bouton', id: 'recruter', libelle: 'Recruter', jeu: { creation: { geste: 'ouvrir', args: [] } }, presse: false, focus: false, detail: null, touche: null, refus: null },
  } });
  return hote;
}

describe('l’écran de la bande, au kit commun (#5205)', () => {
  const bande = [
    membre('a', 'Ansgar', 4, [sequelle('t1', 'Déchirure', { recoveryDays: 10 }), sequelle('t2', 'Déchirure', { recoveryDays: 23 }), sequelle('t3', 'Fracture', { needsSurgery: true })]),
    membre('b', 'Brunhilde', 0, [sequelle('t4', 'Main amputée')]),
    membre('c', 'Cuno', 252, [], true),
  ];
  const ecran = montrer(bande);
  const rangDe = (id: string) => ecran.querySelector(`.membre[data-id="${id}"] [data-primitive="rang"]`)!;

  it('sa composition : chaque membre, dans l’ordre, à son rang du kit, et leur nombre', () => {
    expect([...ecran.querySelectorAll('.membre')].map((m) => m.querySelector('[data-primitive="nom"]')?.textContent)).toEqual(['Ansgar', 'Brunhilde', 'Cuno']);
    expect(ecran.querySelector('[data-primitive="rubrique"]')?.textContent).toBe('Composition 3 membres');
    expect(ecran.querySelector('.ecran-de-la-bande [data-primitive="ruban"]')?.textContent).toBe('La bande');
    expect(rangDe('c').classList.contains('hors')).toBe(true);
    expect(rangDe('a').classList.contains('hors')).toBe(false);
  });

  it('la bourse de chaque héros, telle que le noyau l’écrit', () => {
    const bourse = (id: string) => [...rangDe(id).querySelectorAll('[data-primitive="ligne"]')].find((l) => l.querySelector('.rub')?.textContent === 'Bourse')?.querySelector('.valeur')?.textContent;
    expect(bande.map((c) => bourse(c.id))).toEqual(['4 sc', '0 sc', '1 CO 1/–']);
  });

  it('ses Blessures en mesure du kit', () => {
    const [c] = bande;
    expect(rangDe('a').querySelector('.libelle-valeur.mesure .valeur')?.textContent).toBe(`${c.wounds.current} / ${c.wounds.max}`);
  });

  it('les séquelles : une mention par nature, à la cire, son nombre et son issue', () => {
    const mentions = (id: string) => [...rangDe(id).querySelectorAll<HTMLElement>('[data-primitive="mention"]')].map((e) => [e.textContent, e.dataset.genre, e.classList.contains('cire')]);
    expect(mentions('a')).toEqual([['Déchirure ×2 · repos 23 j', 'sequelle', true], ['Fracture · chirurgie', 'sequelle', true]]);
    expect(mentions('b')).toEqual([['Main amputée · permanente', 'sequelle', true]]);
    expect(mentions('c')).toEqual([]);
  });
});
