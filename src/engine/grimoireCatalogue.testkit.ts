import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { CastingKind } from './combatFeatures/types';

export const TALENT_MINEUR = 'magie-mineure-du-catalogue-de-test';
export const CREATURE_A_SORTS = 'creature-a-sorts-du-catalogue-de-test';
export const SORTS_IMPRIMES = ['alerte', 'bruits'] as const;
/** Sort d'Arcane ordinaire ni commun, ni d'un Domaine, ni listé par un Domaine. MyEdO/game#5868 */
export const SORT_SANS_DOMAINE = 'arcane-sans-domaine-de-test';
/** Sort d'Arcane sans Domaine propre que le Domaine du Feu de test liste (`extraSpells`). MyEdO/game#5868 */
export const SORT_LISTE_PAR_LE_FEU = 'arcane-liste-par-le-feu-de-test';
/** Sort de Magie mineure que la liste propre du Groupe `skaven` de test tient (`pettySpells`). MyEdO/game#5888 */
export const SORT_MINEUR_PROPRE = 'mineur-propre-de-test';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
type Sort = NonNullable<LivreDeTest['spells.json']>[number];
type Dieu = NonNullable<LivreDeTest['gods.json']>[number];
type Talent = NonNullable<LivreDeTest['talents.json']>[number];

const sort = (id: string, famille: Sort['famille'], ecole: string, subType: string | null = null, domainId?: Sort['domain']): Sort => ({
  id, type: 'spells', label: id, famille, ecole, subType, domain: domainId,
  cn: famille === 'arcane' ? 4 : null, range: null, target: null, duration: null, desc: 'Sort de test.', source: SOURCE,
});

type Bareme = NonNullable<NonNullable<Talent['combat']>['apprentissage']>;

const talent = (id: string, label: string, castingKind: CastingKind, specsSource?: Talent['specsSource'], apprentissage?: Bareme): Talent => ({
  id, type: 'talents', label, source: SOURCE, max: null, test: null, combat: { castingKind, ...(apprentissage ? { apprentissage } : {}) }, specsSource,
});

const culte = (id: string, label: string, { blessings = [], miracles = [], chaosSpells }: Partial<Dieu>): Dieu =>
  ({ id, type: 'gods', label, blessings, miracles, chaosSpells, associatedSkills: ['priere'] });

const SHALLYA = culte('shallya', 'Shallya de test', {
  blessings: [
    'benediction-de-conscience', 'benediction-de-convalescence', 'benediction-de-guerison',
    'benediction-de-protection', 'benediction-de-souffle', 'benediction-de-tenacite',
  ],
});
const SIGMAR = culte('sigmar', 'Culte de test', {
  blessings: ['benediction-de-bataille'],
  miracles: ['comete-a-deux-queues', 'feu-de-l-ame', 'flambeau-de-vertu', 'marteau-ardent-de-sigmar'],
});
const ULRIC = culte('ulric', 'Ulric de test', { blessings: ['benediction-de-bataille'], miracles: ['frisson-du-givre'] });
const TAAL = culte('taal', 'Taal de test', { miracles: ['bondissant-comme-un-cerf'] });
const TZEENTCH = culte('tzeentch', 'Tzeentch de test', {
  chaosSpells: ['trahison-de-tzeentch', 'aura-doree-de-tzeentch', 'feu-bleu-de-tzeentch', 'tremblement'],
});
const NURGLE = culte('nurgle', 'Nurgle de test', { chaosSpells: ['flot-de-corruption'] });
const SLAANESH = culte('slaanesh', 'Slaanesh de test', { chaosSpells: ['consentement', 'cacophonie-scabreuse', 'langue-aceree'] });

const LIVRE: LivreDeTest = {
  'talents.json': [
    talent(TALENT_MINEUR, 'Magie mineure', 'mineure', undefined, { offerts: { bonusOf: 'force-mentale' }, cout: 50, pas: 50, tranche: { bonusOf: 'force-mentale' } }),
    talent('magie-des-arcanes', 'Arcane de test', 'arcane', 'arcaneDomains', { offerts: 0, cout: 100, pas: 100, tranche: { bonusOf: 'intelligence' } }),
    talent('invocation', 'Invocation de test', 'invocation', 'cultMiracles', { offerts: 1, cout: 100, pas: 100, tranche: 1 }),
    talent('beni', 'Béni de test', 'beni', 'cultBlessings'),
    talent('magie-du-chaos', 'Magie du Chaos de test', 'chaos', 'cultChaos', { offerts: 1, cout: 100, pas: 0, tranche: 1, unePrise: true, corruption: 1 }),
  ],
  'gods.json': [SHALLYA, SIGMAR, ULRIC, TAAL, TZEENTCH, NURGLE, SLAANESH],
  'groups.json': [{ id: 'skaven', type: 'groups', label: 'Skaven de test', race: true, pettySpells: [idDeFixture('spell', SORT_MINEUR_PROPRE)] }],
  'reglesOptionnelles.json': [{
    type: 'reglesOptionnelles', id: 'magie-skaven-sorts-ordinaires', label: 'Lanceurs skavens : sorts ordinaires',
    citation: 'LRCC 23 l.15, l.37', group: 'Magie', kind: 'flag', default: false,
  }],
  'domains.json': [
    { id: 'feu', type: 'domains', label: 'Feu de test', extraSpells: [idDeFixture('spell', SORT_LISTE_PAR_LE_FEU)] },
    { id: 'ombres', type: 'domains', label: 'Ombres de test' },
  ],
  'spells.json': [
    ...['alerte', 'bruits', 'choc', 'conservation', 'flechette', 'drain', SORT_MINEUR_PROPRE].map((id) => sort(id, 'mineure', 'Magie mineure')),
    { ...sort('arme-aethyrique', 'arcane', 'Magie des Arcanes'), commun: true },
    sort(SORT_SANS_DOMAINE, 'arcane', 'Magie des Arcanes'),
    sort(SORT_LISTE_PAR_LE_FEU, 'arcane', 'Magie des Arcanes'),
    ...['cauteriser', 'coeurs-ardents', 'couronne-de-flammes', 'arcane-du-feu-de-test-i', 'arcane-du-feu-de-test-ii']
      .map((id) => sort(id, 'arcane', 'Magie des Arcanes', 'Feu', { id: 'feu' })),
    sort('destrier-d-ombre', 'arcane', 'Magie des Arcanes', 'Ombres', { id: 'ombres' }),
    ...[SIGMAR, ULRIC, TAAL].flatMap((dieu) => dieu.miracles.map((id) => sort(id, 'invocation', 'Invocation', dieu.label))),
    ...[...new Set([...SHALLYA.blessings, ...SIGMAR.blessings])].map((id) => sort(id, 'beni', 'Béni')),
    ...[TZEENTCH, NURGLE, SLAANESH].flatMap((dieu) => (dieu.chaosSpells ?? []).map((id) => sort(id, 'chaos', 'Chaos', dieu.label))),
    sort('aspect-sublime', 'chaos', 'Chaos'),
  ],
  'traits.json': [
    { id: 'lanceur-de-sorts', type: 'traits', label: 'Lanceur de Sorts', source: SOURCE, desc: 'Trait de test.', capabilities: { spellcaster: true } },
    { id: 'miracles', type: 'traits', label: 'Miracles', source: SOURCE, desc: 'Trait de test.', capabilities: { castingKind: 'invocation' } },
  ],
  'creatures.json': [{
    id: CREATURE_A_SORTS, type: 'creatures', label: 'Porteur de sorts de test', source: SOURCE, titre: null, folder: null,
    char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [...SORTS_IMPRIMES],
    appearance: { species: 'humain' },
  }],
};

export const CAT_DE_SORTS = catalogueDeTest(LIVRE);
export const sortDeTest = (id: string) => entreeDe('spells', id, CAT_DE_SORTS)!;
export const dieuDeTest = (id: string) => entreeDe('gods', id, CAT_DE_SORTS)!;
