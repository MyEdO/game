import { describe, it, expect } from 'vitest';
import { prayerSinLock, priestCult, type SpellLike } from './canauxDeMagie';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';

/** Les verrous de Péché d'un culte (`sinLocks` de `godsDef`). MDG 53 l.5 */
const VERROUILLE = 'culte-a-verrous-de-test';
const OUVERT = 'culte-sans-verrou-de-test';
const source = { book: 'livre-de-base', page: 1 };
const talent = (id: 'beni' | 'invocation') => ({ id, type: 'talents' as const, label: `Talent de test ${id}`, source, max: null, test: null, combat: { castingKind: id }, specsSource: 'cultMiracles' as const });
const culte = { type: 'gods' as const, blessings: [], miracles: [], associatedSkills: ['priere' as const] };
const CAT = catalogueDeTest({
  'talents.json': [talent('beni'), talent('invocation')],
  'gods.json': [
    { ...culte, id: VERROUILLE, label: 'Culte à verrous', sinLocks: { invocation: 2, beni: 5 } },
    { ...culte, id: OUVERT, label: 'Culte sans verrou' },
  ],
});
const pretre = (spec: string, sinPoints: number, talentId: 'beni' | 'invocation' = 'invocation') =>
  combattantDeTest({ id: 'p', camp: 'groupe', sinPoints, talents: [{ talentId, spec, times: 1 }] });

const miracle: SpellLike = { label: 'Miracle de test', ecole: 'Miracle', cn: null, famille: 'invocation' };
const benediction: SpellLike = { label: 'Bénédiction de test', ecole: 'Bénédiction', cn: null, famille: 'beni' };
const arcane: SpellLike = { label: 'Sort de test', ecole: 'Sort', cn: 0, famille: 'arcane' };

describe('prayerSinLock — le verrou de Péché du culte', () => {
  it('priestCult lit la spécialisation du Talent de Prière', () => {
    expect([pretre(VERROUILLE, 0), pretre(OUVERT, 0, 'beni')].map((p) => priestCult(p, CAT))).toEqual([VERROUILLE, OUVERT]);
  });

  it.each([['invocation', miracle, 2], ['beni', benediction, 5]] as const)('%s : fermé dès son seuil, ouvert un Point de Péché en dessous', (famille, priere, threshold) => {
    expect(prayerSinLock(pretre(VERROUILLE, threshold - 1, famille), priere, CAT)).toBeNull();
    for (const peche of [threshold, threshold + 5]) expect(prayerSinLock(pretre(VERROUILLE, peche, famille), priere, CAT)).toEqual({ famille, threshold, cult: VERROUILLE });
  });

  it('un culte sans verrou ne ferme rien, un Sort arcanique non plus', () => {
    expect(prayerSinLock(pretre(OUVERT, 9, 'beni'), benediction, CAT)).toBeNull();
    expect(prayerSinLock(pretre(VERROUILLE, 9), arcane, CAT)).toBeNull();
  });
});
