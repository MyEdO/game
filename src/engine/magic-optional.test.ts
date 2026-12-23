import { describe, it, expect } from 'vitest';
import { tiragesDImparfaite } from './magic';
import { domainEnvironmentBonus, isSorceryDomain } from './domainAttributes';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';

const CATALOGUE = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'domains.json': [
    { id: 'vie-temoin', label: 'Vie', type: 'domains', environmentBonus: { environments: ['rural', 'sauvage'], mod: 10 } },
    { id: 'sorcellerie-temoin', label: 'Sorcellerie', type: 'domains', sorcery: true },
  ],
});

describe('tirages d’Imparfaite d’un Test d’Incantation ou de Focalisation (LDB 46 l.89 ; LDB 49 l.5 ; VDM 02 l.157 ; CRB 070 l.127)', () => {
  const VDM = catalogueDeTest({ ...LIVRE_D_INCANTATION, regles: { 'magie-vdm-incantation': true } });
  const CRB = catalogueDeTest({ ...LIVRE_D_INCANTATION, coeur: '5e' });
  type Entree = Parameters<typeof tiragesDImparfaite>[0];
  const RIEN: Entree = { propre: null, roll: 27, reussi: true, influence: false, sorcellerie: false, composant: false };
  const [m, M] = ['mineure', 'majeure'] as const;
  /** Les tirages attendus, sans puis avec l'emballement de la Magie, et au cœur 5e près d'une influence, d'une Sorcellerie ou non, avec ou sans ingrédient. */
  const TABLE: { propre: Entree['propre']; sorcellerie: boolean; composant: boolean; calme: Entree['propre'][]; emballee: Entree['propre'][]; crb: Entree['propre'][] }[] = [
    { propre: null, sorcellerie: false, composant: false, calme: [], emballee: [m], crb: [] },
    { propre: null, sorcellerie: false, composant: true, calme: [], emballee: [m], crb: [] },
    { propre: null, sorcellerie: true, composant: false, calme: [m], emballee: [M], crb: [M] },
    { propre: null, sorcellerie: true, composant: true, calme: [], emballee: [m], crb: [] },
    { propre: m, sorcellerie: false, composant: false, calme: [m], emballee: [M], crb: [M] },
    { propre: m, sorcellerie: false, composant: true, calme: [m], emballee: [M], crb: [M] },
    { propre: m, sorcellerie: true, composant: false, calme: [m], emballee: [M], crb: [M] },
    { propre: m, sorcellerie: true, composant: true, calme: [m], emballee: [M], crb: [M] },
    { propre: M, sorcellerie: false, composant: false, calme: [M], emballee: [M, m], crb: [M] },
    { propre: M, sorcellerie: false, composant: true, calme: [M], emballee: [M, m], crb: [M] },
    { propre: M, sorcellerie: true, composant: false, calme: [M], emballee: [M, m], crb: [M] },
    { propre: M, sorcellerie: true, composant: true, calme: [M], emballee: [M, m], crb: [M] },
  ];
  it.each(TABLE)('propre $propre, Sorcellerie $sorcellerie, ingrédient $composant', ({ calme, emballee, crb, ...cas }) => {
    const tirer = (test: Partial<Entree>, cat = CATALOGUE) => tiragesDImparfaite({ ...RIEN, ...cas, ...test }, cat);
    for (const reussi of [true, false]) {
      expect(tirer({ roll: 27, reussi, influence: true }), `LDB, 27, réussi ${reussi}`).toEqual(calme);
      expect(tirer({ roll: 80, reussi, influence: true }), `LDB, 80, réussi ${reussi}`).toEqual(calme);
      expect(tirer({ roll: 28, reussi, influence: false }), `LDB, 28 loin, réussi ${reussi}`).toEqual(calme);
      expect(tirer({ roll: 28, reussi, influence: true }), `LDB, 28, réussi ${reussi}`).toEqual(emballee);
      expect(tirer({ roll: 27, reussi, influence: false }, VDM), `VDM, loin, réussi ${reussi}`).toEqual(calme);
      expect(tirer({ roll: 27, reussi, influence: true }, CRB), `CRB, 27, réussi ${reussi}`).toEqual(crb);
      expect(tirer({ roll: 28, reussi, influence: true }, CRB), `CRB, 28, réussi ${reussi}`).toEqual(crb);
      expect(tirer({ roll: 28, reussi, influence: false }, CRB), `CRB, loin, réussi ${reussi}`).toEqual(calme);
    }
    expect(tirer({ roll: 27, reussi: false, influence: true }, VDM), 'VDM, 27 raté').toEqual(emballee);
    expect(tirer({ roll: 28, reussi: true, influence: true }, VDM), 'VDM, 28 réussi').toEqual(calme);
  });
});

describe('Attributs de Domaine data-driven (LDB 48/49)', () => {
  it('Vie/Ghyran : +10 en environnement rural ou sauvage (LDB 48 l.690)', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'rural', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'sauvage', CATALOGUE)).toBe(10);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, 'urbain', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({ domainId: { id: 'vie-temoin' } }, undefined, CATALOGUE)).toBe(0);
  });
  it('un Domaine sans attribut d’environnement → 0', () => {
    expect(domainEnvironmentBonus({ domainId: { id: 'feu' } }, 'rural', CATALOGUE)).toBe(0);
    expect(domainEnvironmentBonus({}, 'rural', CATALOGUE)).toBe(0);
  });
  it('Sorcellerie : marqueur DONNÉE reconnu (LDB 49)', () => {
    expect(isSorceryDomain({ domainId: { id: 'sorcellerie-temoin' } }, CATALOGUE)).toBe(true);
    expect(isSorceryDomain({ domainId: { id: 'feu' } }, CATALOGUE)).toBe(false);
    expect(isSorceryDomain({}, CATALOGUE)).toBe(false);
  });
});
