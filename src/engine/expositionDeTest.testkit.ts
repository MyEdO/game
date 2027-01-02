import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { TAILLES_DU_BANC } from './tailles.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;

/** Ce que lit l'Exposition (`engine/exposure`) : sa règle, déclarée des deux côtés du cœur, ses États, le jet de
 *  Résistance, la pénalité sans Manteau et la dissipation de ses pénalités. LDB 18 l.324-332 ; CRB 037 l.55-59 */
export const LIVRE_D_EXPOSITION = {
  'sizes.json': TAILLES_DU_BANC,
  'regles.json': [{ id: 'exposition', type: 'regles', label: 'Exposition', source, desc: 'Exposition du témoin.',
    premierEchec: { froid: ['capacite-de-tir', 'agilite', 'dexterite'], chaleur: ['intelligence', 'force-mentale'] }, malusDEchec: -10,
    penaliteDEchec: 'caracteristiques', chuteSansCritique: false,
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 170 }, penaliteDEchec: 'desavantage', chuteSansCritique: true, rangees: [
      { id: 'sans-armure', label: 'Chaleur', dr: 1, famille: 'jet' },
      { id: 'couchage', label: 'Froid', dr: 2, famille: 'jet' },
    ] }] }],
  'etats.json': ['extenue', 'inconscient', 'a-terre'].map((id) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#6a6a90', source })),
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    id: 'exposition-sans-manteau', type: 'reglesOptionnelles', label: 'Pénalité sans Manteau', citation: 'LDB 65 l.44',
    group: 'Voyage', kind: 'param', default: 10, min: 0, max: 30,
  }, {
    id: 'exposition-dissipation-heures', type: 'reglesOptionnelles', label: 'Dissipation des pénalités d’Exposition', citation: 'LDB 18',
    group: 'Voyage', kind: 'param', default: 24, min: 1, max: 168,
  }],
} satisfies LivreDeTest;

export const catalogueDExposition = (livre: LivreDeTest = {}) => catalogueDeTest({ ...LIVRE_D_EXPOSITION, ...livre });
