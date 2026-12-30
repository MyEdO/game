import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DE_GUERISON, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { profilDeTest } from '../engine/combattantDeTest.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';

type TableDeNature = NonNullable<LivreDeTest['mutation-nature.json']>[number];
type TableDeMutations = NonNullable<LivreDeTest['mutationTables.json']>[number];
type MutationDeTest = NonNullable<LivreDeTest['mutations.json']>[number];
type TestDeRegle = NonNullable<NonNullable<LivreDeTest['regles.json']>[number]['tests']>[number];
type Race = TableDeNature['race']['id'];

const source = { book: 'livre-de-base', page: 1 } as const;
const d100 = { n: 1, sides: 100 };

function tableDeNature(race: Race, dernierePhysique: number): TableDeNature {
  return {
    id: `mutation-nature-${race}`, type: 'mutation-nature', label: 'Dissolution', race: { id: race }, die: d100,
    entries: [
      ...(dernierePhysique > 0 ? [{ id: 'physique' as const, min: 1, max: dernierePhysique }] : []),
      { id: 'mentale', min: dernierePhysique + 1, max: 100 },
    ],
  };
}

function espece(id: string, refChar: Race): NonNullable<LivreDeTest['species.json']>[number] {
  return {
    id, type: 'species', label: id, refChar: { id: refChar }, refCareer: { id: 'humain' }, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(), skills: [], talents: [], grantGroups: [], source,
  };
}

function table(id: string, ids: readonly TableDeMutations['entries'][number]['id'][]): TableDeMutations {
  return {
    id, type: 'mutationTables', label: id, die: d100,
    entries: ids.map((id, i) => ({ id, min: Math.floor(i * 100 / ids.length) + 1, max: Math.floor((i + 1) * 100 / ids.length) })),
  };
}

function mutation(id: string, label: string, kind: MutationDeTest['kind'] = 'physique'): MutationDeTest {
  return { id, type: 'mutations', label, kind, desc: '' };
}

function test(id: string, label: string, skill: TestDeRegle['test']['skill']['id']): TestDeRegle {
  return { id, label, source, test: { skill: { id: skill }, difficulty: 'intermediaire' } };
}

export const LIVRE_DE_CORRUPTION = {
  'regles.json': [
    { id: 'influences-corruptrices', type: 'regles', label: 'Exposition', desc: '', source, tests: [
      test('physique', 'Influence physique', 'resistance'), test('spirituelle', 'Corruption spirituelle', 'calme'),
    ],
      gains: {
        mineure: { echec: 1, reussite: [] },
        moderee: { echec: 2, reussite: [{ drMax: 1, points: 1 }] },
        majeure: { echec: 3, reussite: [{ drMax: 1, points: 2 }, { drMax: 3, points: 1 }] },
      },
    },
    { id: 'corrompu', type: 'regles', label: 'Corrompu', desc: '', source,
      tests: [test('contenir', 'Seuil de Corruption franchi', 'resistance')] },
    { id: 'sombre-pacte', type: 'regles', label: 'Sombre Pacte', desc: '', source },
    ...REGLES_DE_GUERISON,
  ],
  'characteristics.json': [reserve('resilience', [depense('je-te-renie', '4e')])],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    id: 'corruption-tables-edoc', type: 'reglesOptionnelles', label: 'Tables de Corruption', citation: 'EDOC 084 l.12',
    source, group: 'Corruption', kind: 'mode', default: 'ldb', options: ['ldb', 'khorne', 'nurgle'],
  }],
  'skills.json': [
    { id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source },
    { id: 'calme', type: 'skills', label: 'Calme', characteristic: 'force-mentale', acces: 'base', source },
  ],
  'stakes.json': [
    { id: 'exposition-a-la-corruption', type: 'stakes', label: 'Exposition', cascade: 'combat', form: 'descripteur',
      template: 'Ce que coûte un échec', source },
    { id: 'corruption-seuil', type: 'stakes', label: 'Seuil de Corruption', cascade: 'combat', form: 'descripteur',
      template: 'Contenir, ou muter', source },
    { id: 'mutation-nature', type: 'stakes', label: 'Dissolution', cascade: 'combat', form: 'descripteur',
      template: 'Choix de la nature', entryCategory: 'mutationTables', source },
    { id: 'mutation-tableau', type: 'stakes', label: 'Mutation', cascade: 'combat', form: 'descripteur',
      template: 'Conséquence de la mutation', entryCategory: 'mutations', source },
  ],
  'species.json': [
    espece('humains-reiklander', 'humain'), espece('nains', 'nain'), espece('hauts-elfes', 'haut-elfe'),
    espece('halflings', 'halfling'), espece('ogres', 'ogre'), espece('gnomes', 'gnome'),
  ],
  'mutation-nature.json': [
    tableDeNature('humain', 50), tableDeNature('nain', 5), tableDeNature('haut-elfe', 0),
    tableDeNature('halfling', 10), tableDeNature('ogre', 10), tableDeNature('gnome', 50),
  ],
  'mutationTables.json': [
    table('physique', ['corpulent', 'ecailles-epineuses', 'cornes-asymetriques', 'sang-acide']),
    table('mentale', ['bete-interieure']),
    { ...table('edoc-phys-khorne', []), entries: [{ id: 'tete-bestiale', min: 1, max: 100, sousTable: { id: 'edoc-tete-bestiale-khorne' } }] },
    table('edoc-mental-khorne', ['visions-torturees']),
    table('edoc-phys-nurgle', ['ailes']),
    table('edoc-mental-nurgle', ['reves-chaotiques']),
    table('edoc-tete-bestiale-khorne', ['tete-bestiale-ours', 'tete-bestiale-araignee-geante', 'cornes-asymetriques']),
  ],
  'mutations.json': [
    mutation('corpulent', 'Mutation corpulente'), mutation('ecailles-epineuses', 'Écailles'),
    mutation('cornes-asymetriques', 'Cornes'), mutation('sang-acide', 'Sang acide'),
    mutation('bete-interieure', 'Bête intérieure', 'mentale'), mutation('visions-torturees', 'Visions', 'mentale'),
    mutation('ailes', 'Ailes'), mutation('reves-chaotiques', 'Rêves', 'mentale'),
    mutation('tete-bestiale-ours', 'Ours'), mutation('tete-bestiale-araignee-geante', 'Araignée'),
    mutation('tete-bestiale', 'Tête bestiale'),
  ],
  'trappings.json': [MAINS_NUES_DE_TEST],
} satisfies LivreDeTest;

export const catalogueDeCorruption = (livre: LivreDeTest = {}) => catalogueDeTest({ ...LIVRE_DE_CORRUPTION, ...livre });
