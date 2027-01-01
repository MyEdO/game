/**
 * Les seuls Sorts qu'une Carrière laisse apprendre d'un Talent (`careers.talentsBornes`), sur des Carrières, un Talent et des
 * Sorts de fixture. CRB 071 l.289 ; #7376
 */
import { describe, expect, it } from 'vitest';
import { niveauxDeTest } from '../data/carriereDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { garanti } from '../lib/garanti';
import { combattantDeTest } from './combattantDeTest.testkit';
import { learnableSpells, spellCost, talentOuvre } from './grimoire';
import type { Combatant } from './types';

const source = { book: 'core-rulebook-5e', page: 1 };
const [ADMIS, AUTRE, COMMUN, METAL] = ['admis', 'autre', 'commun', 'metal'].map((n) => idDeFixture('spell', n));
const ARCANES = idDeFixture('talent', 'arcanes-de-test');
const [BORNEE, DEUX_BORNES, MEME_LORE, AU_CHOIX, AUTRE_LORE, SANS_MAGIE] = ['bornee', 'deux-bornes', 'meme-lore', 'au-choix', 'autre-lore', 'sans-magie'].map((n) => idDeFixture('career', n));
const sort = (id: string, domaine?: string) => ({
  id, type: 'spells', label: id, ecole: 'sort', famille: 'arcane', subType: null, ...(domaine ? { domain: { id: domaine } } : { commun: true }), cn: 4, range: null, target: null, duration: null, desc: 'Sort de test.', source,
});
const carriere = (id: string, champs: object = {}) => ({ id, type: 'careers', label: id, desc: 'Carrière de test.', class: { id: 'lettres' }, source, ...champs });
/** Les niveaux de `id`, dont le deuxième offre `talent`. */
const niveaux = (id: string, talent?: object) => niveauxDeTest(id as never, 1, 2).map((n) => (n.niveau === 2 && talent ? { ...n, talents: [talent] } : n));

const CAT = catalogueDeTest({
  'talents.json': [{ id: ARCANES, type: 'talents', label: 'Arcanes', source, max: null, specsSource: 'arcaneDomains', grantsArcaneDomain: true, combat: { castingKind: 'arcane', apprentissage: { offerts: 0, cout: 100, pas: 100, tranche: 5 } } }],
  'domains.json': [{ id: 'cieux', type: 'domains', label: 'Cieux' }, { id: 'metal', type: 'domains', label: 'Métal' }],
  'spells.json': [sort(ADMIS, 'cieux'), sort(AUTRE, 'cieux'), sort(COMMUN), sort(METAL, 'metal')],
  'careers.json': [carriere(BORNEE, { talentsBornes: [{ talent: { id: ARCANES, spec: 'cieux' }, spells: [ADMIS] }] }),
    carriere(DEUX_BORNES, { talentsBornes: [{ talent: { id: ARCANES, spec: 'cieux' }, spells: [ADMIS] }, { talent: { id: ARCANES, spec: 'metal' }, spells: [COMMUN] }] }), ...[MEME_LORE, AU_CHOIX, AUTRE_LORE, SANS_MAGIE].map((id) => carriere(id))],
  'careerLevels.json': [
    ...niveaux(BORNEE, { id: ARCANES, spec: 'cieux' }), ...niveaux(MEME_LORE, { id: ARCANES, spec: 'cieux' }), ...niveaux(AU_CHOIX, { id: ARCANES, choix: ['metal', 'cieux'] }),
    ...niveaux(DEUX_BORNES, { id: ARCANES, choix: ['metal', 'cieux'] }), ...niveaux(AUTRE_LORE, { id: ARCANES, spec: 'metal' }), ...niveaux(SANS_MAGIE),
  ],
} as never as LivreDeTest);

const lanceur = (carrieres: Record<string, number>, spec = 'cieux'): Combatant => combattantDeTest({
  id: 'l', label: 'Lanceur', camp: 'groupe', characteristics: { intelligence: 42, 'force-mentale': 35 }, careerHistory: carrieres, spells: [], talents: [{ talentId: ARCANES, spec, times: 1 }],
} as never);
const donnee = (id: string) => garanti(CAT['spells.json'].find((s) => s.id === id), id, 'sort') as Parameters<typeof spellCost>[1];
const offerts = (c: Combatant) => learnableSpells(c, CAT).map(({ spell }) => spell.id).sort();

describe('le Talent borné par la Carrière qui le donne (CRB 071 l.289)', () => {
  it('l’offre et l’achat ne tiennent que ses Sorts', () => {
    const c = lanceur({ [BORNEE]: 2 });
    expect(offerts(c)).toEqual([ADMIS]);
    expect([ADMIS, AUTRE, COMMUN].map((id) => spellCost(c, donnee(id), CAT))).toEqual([100, null, null]);
  });

  it.each([
    ['une autre Carrière du même Lore', MEME_LORE, true],
    ['une Carrière qui l’offre au choix', AU_CHOIX, true],
    ['une Carrière d’un autre Lore', AUTRE_LORE, false],
    ['une Carrière sans magie', SANS_MAGIE, false],
  ])('%s, prise au premier Niveau', (_, autre, ouvre) => {
    expect(offerts(lanceur({ [BORNEE]: 2, [autre]: 1 }))).toEqual(ouvre ? [ADMIS, AUTRE, COMMUN].sort() : [ADMIS]);
  });

  it('une Carrière borne chacun de ses Talents à ses Sorts (VDM 15 l.92-98)', () => {
    expect(['cieux', 'metal'].map((spec) => offerts(lanceur({ [DEUX_BORNES]: 2 }, spec)))).toEqual([[ADMIS], [COMMUN]]);
  });

  it('ne borne ni une autre spécialisation du Talent, ni qui n’a pas pris la Carrière', () => {
    expect(offerts(lanceur({ [BORNEE]: 2 }, 'metal'))).toEqual([COMMUN, METAL].sort());
    expect(offerts(lanceur({}))).toEqual([ADMIS, AUTRE, COMMUN].sort());
  });

  it('le verdict du Talent sans porteur reste celui de son Lore', () => {
    expect(talentOuvre({ kind: 'arcane', spec: 'cieux' }, donnee(AUTRE), CAT)).toBe(true);
  });
});
