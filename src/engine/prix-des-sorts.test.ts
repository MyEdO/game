/**
 * Le prix d'un Sort en donnée (`combat.apprentissage`), sur des Talents et des Sorts de fixture : les barèmes du CRB
 * (CRB 021 l.33-43, l.117-129, l.348-358, l.468-478, l.744-746) et ceux du LDB (LDB 10 l.623, l.679-685, l.701-705,
 * l.713). #7376
 */
import { describe, expect, it } from 'vitest';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { arcaneDomainGate } from './careerSlots';
import { combattantDeTest } from './combattantDeTest.testkit';
import { canCastFromGrimoire, casterTalents, corruptionDuSort, offertsDuTalent, prixDuSort, sortsDuTalent, vautUnePrise } from './grimoire';
import { applyTalentAcquisition } from './talentEffects';
import { objetDeTest } from './objetsDeTest.testkit';
import { garanti } from '../lib/garanti';
import type { Combatant } from './types';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Sort = NonNullable<LivreDeTest['spells.json']>[number];
type Bareme = NonNullable<NonNullable<Talent['combat']>['apprentissage']>;
const source = { book: 'core-rulebook-5e', page: 1 };
const ids = (nom: string, n: number) => Array.from({ length: n }, (_, i) => idDeFixture('spell', `${nom}-${i}`));
const [FEU, METAL, NOIR, MINEURS, MIRACLES, PACTES, COMMUNS] = ['feu', 'metal', 'dhar', 'mineur', 'miracle', 'pacte', 'commun'].map((n) => ids(n, 27));
const sort = (id: string, famille: Sort['famille'], domaine?: string): Sort => ({
  id, type: 'spells', label: id, ecole: 'sort', famille, subType: null, ...(domaine ? { domain: { id: domaine } } : {}), cn: 4, range: null, target: null, duration: null, desc: 'Sort de test.', source,
} as Sort);
const talent = (id: string, castingKind: NonNullable<Talent['combat']>['castingKind'], apprentissage: Bareme): Talent =>
  ({ id, type: 'talents', label: id, source, max: null, test: null, combat: { castingKind, apprentissage } });

const [ARCANES, CHAOS, INVOCATION, MINEURE, SORCIER, ARCANES_LDB, CHAOS_LDB, INVOCATION_LDB, MINEURE_LDB] =
  ['arcanes', 'chaos', 'invocation', 'mineure', 'sorcier', 'arcanes-ldb', 'chaos-ldb', 'invocation-ldb', 'mineure-ldb'].map((n) => idDeFixture('talent', `${n}-de-test`));
const PAR_CINQ = { cout: 100, pas: 100, tranche: 5, plafond: 5 };
const CAT = catalogueDeTest({
  'talents.json': [
    { ...talent(ARCANES, 'arcane', { offerts: 1, ...PAR_CINQ, domaineSombreSeul: true, domaineSuivant: { spells: 8 } }), grantsArcaneDomain: true },
    talent(CHAOS, 'chaos', { offerts: 1, ...PAR_CINQ, corruption: 1 }),
    talent(INVOCATION, 'invocation', { offerts: 1, ...PAR_CINQ }),
    talent(MINEURE, 'mineure', { offerts: 3, ...PAR_CINQ, cout: 50, pas: 50 }),
    talent(SORCIER, 'arcane', { offerts: 1, cout: 200, pas: 100, tranche: 1, domains: ['feu', 'dhar'] }),
    talent(ARCANES_LDB, 'arcane', { offerts: 0, cout: 100, pas: 100, tranche: { bonusOf: 'intelligence' } }),
    talent(CHAOS_LDB, 'chaos', { offerts: 1, cout: 100, pas: 0, tranche: 1, unePrise: true, corruption: 1 }),
    talent(INVOCATION_LDB, 'invocation', { offerts: 1, cout: 100, pas: 100, tranche: 1 }),
    talent(MINEURE_LDB, 'mineure', { offerts: { bonusOf: 'force-mentale' }, cout: 50, pas: 50, tranche: { bonusOf: 'force-mentale' } }),
  ],
  'domains.json': [{ id: 'feu', type: 'domains', label: 'Feu' }, { id: 'metal', type: 'domains', label: 'Métal' }, { id: 'dhar', type: 'domains', label: 'Dhar', dark: true }],
  'gods.json': [{ id: 'dieu', type: 'gods', label: 'Dieu', blessings: [], miracles: MIRACLES }, { id: 'sombre', type: 'gods', label: 'Sombre', blessings: [], miracles: [], chaosSpells: PACTES }],
  'spells.json': [
    ...FEU.map((id) => sort(id, 'arcane', 'feu')), ...METAL.map((id) => sort(id, 'arcane', 'metal')), ...NOIR.map((id) => sort(id, 'arcane', 'dhar')), ...COMMUNS.map((id) => ({ ...sort(id, 'arcane'), commun: true })),
    ...MINEURS.map((id) => sort(id, 'mineure')), ...MIRACLES.map((id) => sort(id, 'invocation')), ...PACTES.map((id) => sort(id, 'chaos')),
  ],
} as never as LivreDeTest);

const lanceur = (talents: readonly [string, string?, number?][], spells: readonly string[] = [], plus: object = {}): Combatant => combattantDeTest({
  id: 'l', label: 'Lanceur', camp: 'groupe', characteristics: { intelligence: 42, 'force-mentale': 35 },
  talents: talents.map(([talentId, spec, times = 1]) => ({ talentId, times, ...(spec ? { spec } : {}) })), spells: [...spells], ...plus,
} as never);
const donnee = (id: string) => garanti(CAT['spells.json'].find((s) => s.id === id), id, 'sort') as Parameters<typeof prixDuSort>[1];
const CONNUS = [0, 1, 5, 6, 10, 11, 21, 25];
/** Le prix du Sort suivant de `serie` pour qui en connaît déjà chacun des nombres `CONNUS`. */
const grille = (talents: readonly [string, string?, number?][], serie: readonly string[], connus = CONNUS) =>
  connus.map((n) => prixDuSort(lanceur(talents), donnee(serie[n]), serie.slice(0, n), CAT));

describe('les barèmes du CRB', () => {
  it.each([
    ['Arcane Magic (l.33-43)', ARCANES, 'feu', FEU, [0, 100, 100, 200, 200, 300, 500, 500]],
    ['Chaos Magic (l.117-129)', CHAOS, 'sombre', PACTES, [0, 100, 100, 200, 200, 300, 500, 500]],
    ['Invoke (l.348-358)', INVOCATION, 'dieu', MIRACLES, [0, 100, 100, 200, 200, 300, 500, 500]],
    ['Petty Magic (l.468-478)', MINEURE, undefined, MINEURS, [0, 0, 50, 100, 100, 150, 250, 250]],
  ] as const)('%s', (_, id, spec, serie, prix) => {
    expect(grille([[id, spec]], serie)).toEqual(prix);
    expect(grille([[id, spec]], serie, [26]), '« 21 and up » : la dernière tranche').toEqual([prix[7]]);
  });

  it('Witch! : 200 PX, 100 de plus à chaque Sort, tous Domaines ouverts confondus ; le premier offert (l.744-746)', () => {
    expect(grille([[SORCIER]], FEU, [0, 1, 2, 5])).toEqual([0, 200, 300, 600]);
    expect(prixDuSort(lanceur([[SORCIER]]), donnee(NOIR[0]), [FEU[0], FEU[1]], CAT), 'le Dhar compte avec le Feu').toBe(300);
    expect([METAL[0], COMMUNS[0]].map((id) => prixDuSort(lanceur([[SORCIER]]), donnee(id), [], CAT)), 'ni Domaine fermé, ni Arcanes communs (CRB 070 l.397)').toEqual([null, null]);
  });

  it('le Sort offert l’est à chaque Domaine : le second Domaine offre le sien, le premier n’en offre pas un de plus', () => {
    const deux = lanceur([[ARCANES, 'feu'], [ARCANES, 'metal']]);
    expect(prixDuSort(deux, donnee(METAL[0]), FEU.slice(0, 8), CAT)).toBe(0);
    expect(prixDuSort(deux, donnee(METAL[1]), [...FEU.slice(0, 8), METAL[0]], CAT)).toBe(200);
    expect(prixDuSort(deux, donnee(FEU[8]), FEU.slice(0, 8), CAT)).toBe(200);
  });

  it('1 Corruption par Sort du Chaos, sans prise de plus ; aucune ailleurs (l.119)', () => {
    const [chaos] = casterTalents(lanceur([[CHAOS, 'sombre']]), CAT);
    const [arcanes] = casterTalents(lanceur([[ARCANES, 'feu']]), CAT);
    expect([corruptionDuSort(chaos, donnee(PACTES[0])), vautUnePrise(chaos, donnee(PACTES[0])), corruptionDuSort(arcanes, donnee(FEU[0]))]).toEqual([1, false, 0]);
  });

  it('un Domaine sombre s’apprend seul ; un Domaine de plus demande 8 Sorts, sans Augmentation (l.35 ; CRB 070 l.159)', () => {
    const elfe = (spells: string[]) => lanceur([[ARCANES, 'feu']], spells, { species: 'elfe' });
    const cat = { ...CAT, 'species.json': [{ id: 'elfe', arcaneDomainsBonusOf: 'force-mentale' }] } as never as typeof CAT;
    expect(arcaneDomainGate(lanceur([]), 'dhar', CAT)).toEqual({ ok: true });
    expect(arcaneDomainGate(lanceur([[ARCANES, 'feu']]), 'metal', CAT)).toMatchObject({ ok: false, reason: { motif: 'domainCap' } });
    expect(arcaneDomainGate(elfe(FEU.slice(0, 7)), 'metal', cat)).toMatchObject({ ok: false, reason: { motif: 'prevDomain', known: 7, sorts: 8, augmentations: 0 } });
    expect(arcaneDomainGate(elfe(FEU.slice(0, 8)), 'metal', cat)).toEqual({ ok: true });
  });

  it('Witch! ne lit pas de grimoire (CRB 070 l.123)', () => {
    const items = [objetDeTest('grimoire', { sortsEcrits: [FEU[0]] })];
    const lit = (talents: [string, string?][]) => canCastFromGrimoire(lanceur(talents, [], { items }), donnee(FEU[0]), CAT);
    expect([lit([[ARCANES, 'feu']]), lit([[SORCIER]])]).toEqual([true, false]);
  });
});

describe('les barèmes du LDB, au PX près', () => {
  it.each([
    ['Magie des Arcanes, Bonus d’Intelligence 4 (l.680-686)', ARCANES_LDB, 'feu', FEU, [100, 100, 200, 200, 300, 300, 600, 700]],
    ['Invocation (l.625)', INVOCATION_LDB, 'dieu', MIRACLES, [0, 100, 500, 600, 1000, 1100, 2100, 2500]],
    ['Magie mineure, Bonus de Force Mentale 3 (l.714)', MINEURE_LDB, undefined, MINEURS, [0, 0, 100, 100, 200, 200, 350, 450]],
    ['Magie du Chaos, une prise (l.704-708)', CHAOS_LDB, 'sombre', PACTES, [0, 100, 100, 100, 100, 100, 100, 100]],
  ] as const)('%s', (_, id, spec, serie, prix) => {
    expect(grille([[id, spec]], serie)).toEqual(prix);
  });

  it('chaque prise du Chaos offre son Sort', () => {
    expect(grille([[CHAOS_LDB, 'sombre', 3]], PACTES, [2, 3])).toEqual([0, 100]);
    const [chaos] = casterTalents(lanceur([[CHAOS_LDB, 'sombre']]), CAT);
    expect(vautUnePrise(chaos, donnee(PACTES[0]))).toBe(true);
  });
});

it('les Sorts mineurs de la création sont ceux qu’offre le Talent (LDB 10 l.711 ; CRB 021 l.466)', () => {
  const offerts = (id: string, plus?: object) => { const c = lanceur([[id]], [], plus); return offertsDuTalent(c, casterTalents(c, CAT)[0], CAT); };
  expect([MINEURE, MINEURE_LDB, ARCANES_LDB].map((id) => offerts(id))).toEqual([3, 3, undefined]);
  expect(offerts(MINEURE, { characteristics: { 'force-mentale': 52 } }), 'trois, quel que soit le Bonus').toBe(3);
});

it('les Sorts qu’offre Magie mineure se comptent à l’acquisition du Talent, pas au Bonus du jour (LDB 10 l.711)', () => {
  const acquis = (fm: number) => {
    const c = lanceur([[MINEURE_LDB]], [], { characteristics: { 'force-mentale': fm } });
    applyTalentAcquisition(c, MINEURE_LDB, undefined, CAT);
    return c;
  };
  const prix = (c: Combatant, connus: number) => prixDuSort(c, donnee(MINEURS[connus]), MINEURS.slice(0, connus), CAT);
  const heros = acquis(25);
  expect([prix(heros, 1), prix(heros, 2)]).toEqual([0, 50]);
  heros.characteristics['force-mentale'] = 35;
  expect([prix(heros, 1), prix(heros, 2)], 'un Bonus gagné ensuite n’offre aucun Sort de plus').toEqual([0, 50]);
  expect(prix(acquis(5), 0), 'un Bonus de 0 n’en offre aucun').toBe(50);
});

it('les Sorts d’un Talent sont ceux qu’il ouvre, un Sort commun au Domaine qui le lance', () => {
  const c = lanceur([[ARCANES, 'feu'], [MINEURE]], [FEU[0], COMMUNS[0], MINEURS[0]]);
  expect([sortsDuTalent(c, { talentId: ARCANES, spec: 'feu' }, CAT), sortsDuTalent(c, { talentId: MINEURE }, CAT)]).toEqual([[FEU[0], COMMUNS[0]], [MINEURS[0]]]);
});
