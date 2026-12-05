/**
 * Une conséquence de maladie, un fait (#4574 lot D) : chaque producteur de contraction rend exactement le fait `maladie`
 * de son porteur, jamais une ligne ; un immunisé ne contracte rien ; la Durée allongée ou raccourcie se dit par
 * `dureeDeMaladie`, ses jours réels. LDB 20 l.10-14, l.127-129, l.200 ; EDOC 08 l.122 ; LDB 41 l.84 ; MSRC 04 l.186
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyOps } from './ops';
import { applyContraction, applyDiseasePersist, avancerLesMaladies, contractDisease, contractDiseaseOnce, type Disease } from './disease';
import { resolveWoundsHeal } from './healing';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest, desEnSuite } from './dice.testkit';
import { faitsDe, type Applique } from './faits';
import type { Combatant } from './types';

const source = { book: 'livre-de-base', page: 188 };
const unDixJours = { dice: { n: 1, sides: 10 }, unit: 'days' } as const;
const maladie = (id: string, details: Partial<NonNullable<LivreDeTest['maladies.json']>[number]> = {}): NonNullable<LivreDeTest['maladies.json']>[number] => ({
  type: 'maladies', id, label: id, source, contractDifficulty: 'intermediaire', incubation: unDixJours, duration: unDixJours, symptoms: [], ...details,
});
const fievre = idDeFixtureSousCatalogue('maladie', 'fievre-du-banc', undefined, catalogueDeTest({}));
const catalogue = catalogueDeTest({
  'maladies.json': [
    maladie(fievre, { reExposition: { prolonge: unDixJours } }),
    maladie('mue-du-banc', { mutation: { afterDays: 1, into: fievre } }),
    maladie('persistante-du-banc'),
  ],
});
const contexte = { idNeuf: idsDeTest, rng: desDuTest, auteurId: null, catalogue };
const heros = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros', ...over });
const portee = (id: string, jours: number, over: Partial<Disease> = {}): Disease =>
  ({ ...contractDisease(id, desDuTest, { incubation: 0, duration: jours }, catalogue)!, phase: 'active', minutesLeft: jours * MINUTES_PER_DAY, ...over });
/** Le seul fait de `a`, quand `a` ne porte que lui. */
const seulFait = (a: Applique) => {
  expect(a.map((e) => e.sorte), 'une entrée, un fait, aucune ligne').toEqual(['fait']);
  return faitsDe(a)[0];
};

/** Les producteurs de contraction, chacun sur `c`, pour la maladie `id` (`fievre-du-banc`, sauf la mue). */
const PRODUCTEURS: [string, (c: Combatant) => Applique][] = [
  ['op `contractDisease`', (c) => applyOps(c, [{ op: 'contractDisease', disease: { id: fievre } }], contexte)],
  ['Test de Contraction raté', (c) => applyContraction(c, 'fievre-du-banc', false, desDuTest, undefined, catalogue)],
  ['Exposition à l’incubation tirée', (c) => contractDiseaseOnce(c, 'fievre-du-banc', desDuTest, { incubation: 'raw' }, catalogue)],
  ['mue de la maladie portée', (c) => {
    c.diseases = [portee('mue-du-banc', 5)];
    return avancerLesMaladies(c, 2 * MINUTES_PER_DAY, desDuTest, undefined, catalogue).filter((e) => e.sorte === 'fait');
  }],
];

describe('contraction : un producteur, un fait `maladie` (LDB 20 l.10-14)', () => {
  it.each(PRODUCTEURS)('%s → le fait `maladie` du porteur, sans ligne', (_nom, produire) => {
    const c = heros();
    expect(seulFait(produire(c))).toEqual({ genre: 'maladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', valeur: 1 });
    expect((c.diseases ?? []).map((d) => d.id)).toContain('fievre-du-banc');
  });

  it('échec stupéfiant de Guérison → le fait `maladie` de l’Infection mineure (LDB 09 l.263)', () => {
    const c = heros();
    const { log } = resolveWoundsHeal(c, 0, -6, false, desDuTest, { test: 'guerison', bandages: false });
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: 'h', camp: 'groupe', id: 'infection-mineure', valeur: 1 }]);
  });

  it.each(PRODUCTEURS)('immunisé : %s ne contracte rien et n’en pose aucun fait (LDB 20 l.127-129)', (_nom, produire) => {
    const c = heros({ diseaseImmunities: ['fievre-du-banc'] });
    expect(produire(c)).toEqual([]);
    expect((c.diseases ?? []).map((d) => d.id)).not.toContain('fievre-du-banc');
  });

  it('immunisé : l’échec stupéfiant de Guérison ne contracte rien (LDB 09 l.263 ; LDB 20 l.127-129)', () => {
    const c = heros({ diseaseImmunities: ['infection-mineure'] });
    const { log } = resolveWoundsHeal(c, 0, -6, false, desDuTest, { test: 'guerison', bandages: false });
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([]);
    expect(c.diseases ?? []).toEqual([]);
  });
});

describe('Durée de maladie : allongée ou raccourcie de ses jours réels (`dureeDeMaladie`)', () => {
  it('ré-exposé, la Durée s’allonge du dé tiré (EDOC 08 l.122)', () => {
    const c = heros({ diseases: [portee('fievre-du-banc', 5)] });
    expect(seulFait(contractDiseaseOnce(c, 'fievre-du-banc', desEnSuite([6]), undefined, catalogue)))
      .toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', valeur: 6 });
  });

  it('Bénédiction « une fois » à un jour restant : inchangée, et le verrou posé (LDB 41 l.84)', () => {
    const c = heros({ diseases: [portee('fievre-du-banc', 1)] });
    const a = applyOps(c, [{ op: 'reduceDiseaseDays', days: 1, oncePerDisease: true }], contexte);
    expect(seulFait(a)).toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', valeur: 0 });
    expect(c.diseases![0].convalescenceBlessed).toBe(true);
  });

  it('3 jours par DR sur 2 jours restants : −1, au plancher d’un jour (MSRC 04 l.186)', () => {
    const c = heros({ diseases: [portee('fievre-du-banc', 2)] });
    const a = applyOps(c, [{ op: 'reduceDiseaseDays', days: 0, daysPerSL: { every: 1, amount: 1 } }], { ...contexte, sl: 3 });
    expect(seulFait(a)).toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', valeur: -1 });
    expect(c.diseases![0].minutesLeft).toBe(MINUTES_PER_DAY);
  });

  it('Persistant, échec minime : la Durée repart du dé tiré (LDB 20 l.200)', () => {
    const c = heros({ diseases: [portee('persistante-du-banc', 0, { endTestPending: true })] });
    expect(seulFait(applyDiseasePersist(c, 'persistante-du-banc', false, -1, desEnSuite([4]), catalogue)))
      .toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'persistante-du-banc', valeur: 4 });
  });
});
