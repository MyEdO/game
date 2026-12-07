import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;

/** Ce que lit l'Exposition (`engine/exposure`) : ses États, le jet de Résistance et la pénalité sans Manteau. LDB 18 l.326-334 */
export const LIVRE_D_EXPOSITION = {
  'etats.json': ['extenue', 'inconscient', 'a-terre'].map((id) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#6a6a90', source })),
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    id: 'exposition-sans-manteau', type: 'reglesOptionnelles', label: 'Pénalité sans Manteau', ref: 'LDB 65 l.44',
    group: 'Voyage', kind: 'param', default: 10, min: 0, max: 30,
  }],
} satisfies LivreDeTest;

export const catalogueDExposition = (livre: LivreDeTest = {}) => catalogueDeTest({ ...LIVRE_D_EXPOSITION, ...livre });
