import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX, testNommeDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 190 };
type PsyDeTest = NonNullable<LivreDeTest['psychology.json']>[number];
type TraitDeTest = NonNullable<LivreDeTest['traits.json']>[number];
const psy = (id: string, extra: Partial<PsyDeTest> = {}): PsyDeTest => ({ id, type: 'psychology', label: `Psy ${id}`, marqueCouleur: '#808080', rendu: null, source, ...extra });
const CIBLEE: Partial<PsyDeTest> = { targets: ['groupe', 'individu'] };
const trait = (id: string, capabilities: TraitDeTest['capabilities'], extra: Partial<TraitDeTest> = {}): TraitDeTest =>
  ({ id, type: 'traits', label: `Trait ${id}`, capabilities, source, ...extra });
type CapacitesDeTest = NonNullable<TraitDeTest['capabilities']>;
const traitCible = (id: NonNullable<CapacitesDeTest['psychType']>, extra: CapacitesDeTest = {}): TraitDeTest =>
  trait(id, { psychType: id, ...extra }, { specsSource: 'ciblesPsy' });
const groupe = (id: string) => ({ id, type: 'groups', label: `Groupe ${id}` }) as const;
export const LIVRE_DE_LA_PSYCHOLOGIE = {
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { type: 'reglesOptionnelles', id: 'psycho-acquisition-optionnelle', label: 'Acquisition de Traits psychologiques', citation: 'ADE II 30 l.3', group: 'Psychologie', kind: 'flag', default: false },
  ],
  'regles.json': [
    { id: 'ignorer-la-peur', type: 'regles', label: 'Ignorer la peur', desc: 'Peur de fixture.', source, tests: [testNommeDeTest('ignorer', 'calme', 'accessible')] },
    { id: 'trauma', type: 'regles', label: 'Trauma', desc: 'Trauma de fixture.', source, tests: [testNommeDeTest('cauchemars', 'calme', 'facile'), testNommeDeTest('ambition-aneantie', 'calme', 'accessible')] },
  ],
  'psychology.json': [
    psy('peur', { resolution: 'etendu' }),
    psy('terreur', { resolution: 'terreur', failCondition: { id: 'brise' }, failAmount: { base: 'indice', perDegreeOfFailure: 1 }, becomes: { id: 'peur' } }),
    psy('animosite', { ...CIBLEE, endedByOtherPsych: true }),
    psy('haine', CIBLEE),
    psy('prejuge', { ...CIBLEE, endedByOtherPsych: true }),
    psy('amour', { targets: ['individu'], triggerOn: 'threatened' }),
    psy('camaraderie', { ...CIBLEE, triggerOn: 'threatened' }),
    psy('phobie', { ...CIBLEE, targetCauses: { kind: 'peur', indice: 1 } }),
    psy('frenesie', { psychImmune: true }),
  ],
  'traits.json': [
    trait('peur', { psychType: 'peur' }, { indice: { label: 'Indice' } }),
    trait('terreur', { psychType: 'terreur' }, { indice: { label: 'Indice' } }),
    trait('immunite-psychologique', { psychImmune: true }),
    trait('arme', undefined, { indice: { label: 'Indice' } }),
    trait('frenesie', { frenzyCapable: true }),
    traitCible('animosite'), traitCible('haine'), traitCible('prejuge'), traitCible('amour'), traitCible('camaraderie'),
    traitCible('phobie', { psychIndice: 1 }),
    trait('taille', { psychParTaille: [{ psychType: { id: 'peur' }, ecartMin: 1, indice: 'ecart' }, { psychType: { id: 'terreur' }, ecartMin: 2, indice: 'ecart' }] }),
  ],
  'talents.json': [
    { id: 'frenesie', type: 'talents', label: 'Frénésie', max: 1, specs: [], confereTrait: { id: 'frenesie' }, source },
    { id: 'haine', type: 'talents', label: 'Haine', max: 1, specsSource: 'ciblesPsy', confereTrait: { id: 'haine' }, source },
  ],
  'groups.json': ['elfe', 'skaven', 'nain', 'soldat', 'humain', 'peau-verte'].map(groupe),
  'etats.json': [
    { id: 'brise', type: 'etats', label: 'Brisé', marqueCouleur: '#808080', perStack: true, source },
    { id: 'sonne', type: 'etats', label: 'Sonné', marqueCouleur: '#808080', perStack: true, passive: [{ op: 'testMod', amount: -10 }], source },
  ],
  'skills.json': [{ id: 'calme', type: 'skills', label: 'Calme', characteristic: 'force-mentale', acces: 'base', specs: [], source }],
} satisfies LivreDeTest;

/** Le catalogue `cat`, ses Traits psychologiques et le Groupe des Mutants, l'acquisition d'une Psychologie `active` ou non. ADE II 29 l.77 */
export function avecLAcquisition(cat: Catalogue, active: boolean): Catalogue {
  const livre = livreDe(cat);
  return catalogueDeTest({
    ...livre,
    'reglesOptionnelles.json': [...livre['reglesOptionnelles.json'] ?? [], ...LIVRE_DE_LA_PSYCHOLOGIE['reglesOptionnelles.json'].filter((r) => r.id === 'psycho-acquisition-optionnelle')],
    'psychology.json': LIVRE_DE_LA_PSYCHOLOGIE['psychology.json'],
    'groups.json': [...livre['groups.json'] ?? [], { id: 'mutants', type: 'groups', label: 'Mutants' }],
    regles: { ...livre.regles, 'psycho-acquisition-optionnelle': active },
  });
}
