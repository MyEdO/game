import { auxDes, avecSesTemps } from './maladie.testkit';
/**
 * Une conséquence de maladie, un fait (#4574 lot D) : chaque producteur de contraction rend exactement le fait `maladie`
 * de son porteur, jamais une ligne ; un immunisé ne contracte rien ; la Durée allongée ou raccourcie se dit par
 * `dureeDeMaladie`, ses jours réels. LDB 20 l.10-14, l.127-129, l.200 ; EDOC 08 l.122 ; LDB 41 l.84 ; MSRC 04 l.186
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyOps } from './ops';
import { applyContraction, applyDiseasePersist, contractDisease, contractDiseaseOnce, tickDisease, type Disease } from './disease';
import { resolveWoundsHeal } from './healing';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest, desEnSuite } from './dice.testkit';
import { faitsDe, type Applique } from './faits';
import type { Combatant } from './types';
import type { GameOp } from './ops';
import { issueDeMarge } from './issueDeTest';

const source = { book: 'livre-de-base', page: 188 };
const unDixJours = { dice: { n: 1, sides: 10 }, unit: 'days' } as const;
const maladie = (id: string, details: Partial<NonNullable<LivreDeTest['maladies.json']>[number]> = {}): NonNullable<LivreDeTest['maladies.json']>[number] => ({
  type: 'maladies', id, label: id, source, contractDifficulty: 'intermediaire', incubation: unDixJours, duration: unDixJours, symptoms: [], ...details,
});
const vide = catalogueDeTest({});
const fievre = idDeFixtureSousCatalogue('maladie', 'fievre-du-banc', undefined, vide);
const toux = idDeFixtureSousCatalogue('symptome', 'toux-du-banc', undefined, vide);
const pousse = idDeFixtureSousCatalogue('symptome', 'pousse-du-banc', undefined, vide);
const rale = idDeFixtureSousCatalogue('symptome', 'rale-du-banc', undefined, vide);
const febrile = idDeFixtureSousCatalogue('maladie', 'febrile-du-banc', undefined, vide);
/** Les ops de symptôme de la maladie fébrile, celles que joue sa Poussée : la Toux portée Grave, sinon le Râle gagné. EDOC 08 l.104-108 */
const gain: Extract<GameOp, { op: 'grantSymptom' }> = { op: 'grantSymptom', disease: { id: febrile }, symptom: { id: rale }, severity: 'grave' };
const toussePlus: Extract<GameOp, { op: 'aggravateSymptom' }> = { op: 'aggravateSymptom', disease: { id: febrile }, symptom: { id: toux }, severity: 'grave', otherwise: [gain] };
const catalogue = catalogueDeTest({
  'symptoms.json': [
    { type: 'symptoms', id: toux, label: 'Toux du banc', source },
    { type: 'symptoms', id: rale, label: 'Râle du banc', source },
    { type: 'symptoms', id: pousse, label: 'Poussée du banc', source, onTick: { ops: [{ op: 'aggravateSymptom', disease: { id: febrile }, symptom: { id: toux }, severity: 'grave', otherwise: [{ op: 'grantSymptom', disease: { id: febrile }, symptom: { id: rale }, severity: 'grave' }] }] } },
  ],
  'maladies.json': [
    maladie(febrile, { symptoms: [{ symptomId: toux, severity: 'moderee' }] }),
    maladie(fievre, { reExposition: { prolonge: unDixJours }, apresGuerison: 'immunite' }),
    maladie('infection-mineure', { apresGuerison: 'immunite' }),
    maladie('persistante-du-banc'),
  ],
  'reglesOptionnelles.json': REGLES_DES_FLUX,
});
const contexte = { idNeuf: idsDeTest, rng: desDuTest, onTempsDeMaladie: auxDes(desDuTest, catalogue), auteurId: null, catalogue };
const heros = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros', ...over });
const portee = (id: string, jours: number, over: Partial<Disease> = {}): Disease =>
  ({ ...contractDisease(id, { incubation: 0, duration: jours }, catalogue)!, phase: 'active', minutesLeft: jours * MINUTES_PER_DAY, ...over });
/** Le seul fait de `a`, quand `a` ne porte que lui. */
const seulFait = (a: Applique) => {
  expect(a.map((e) => e.sorte), 'une entrée, un fait, aucune ligne').toEqual(['fait']);
  return faitsDe(a)[0];
};

/** Les producteurs de contraction, chacun sur `c`, pour la maladie `fievre-du-banc`. */
const PRODUCTEURS: [string, (c: Combatant) => Applique][] = [
  ['op `contractDisease`', (c) => applyOps(c, [{ op: 'contractDisease', disease: { id: fievre } }], contexte)],
  ['Test de Contraction raté', (c) => applyContraction(c, 'fievre-du-banc', false, auxDes(desDuTest, catalogue), 0, undefined, catalogue)],
  ['Exposition à l’incubation tirée', (c) => contractDiseaseOnce(c, 'fievre-du-banc', auxDes(desDuTest, catalogue), { incubation: 'raw' }, catalogue)],
];

describe('contraction : un producteur, un fait `maladie` (LDB 20 l.10-14)', () => {
  it.each(PRODUCTEURS)('%s → le fait `maladie` du porteur, sans ligne', (_nom, produire) => {
    const c = heros();
    expect(seulFait(produire(c))).toEqual({ genre: 'maladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', issue: 'contractee', valeur: 1 });
    expect((c.diseases ?? []).map((d) => d.id)).toContain('fievre-du-banc');
  });

  it('échec stupéfiant de Guérison → le fait `maladie` de l’Infection mineure (LDB 09 l.263)', () => {
    const c = heros();
    const { log } = resolveWoundsHeal(c, 0, -6, false, auxDes(desDuTest, catalogue), 0, { test: 'guerison', bandages: false }, catalogue);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: 'h', camp: 'groupe', id: 'infection-mineure', issue: 'contractee', valeur: 1 }]);
  });

  it.each(PRODUCTEURS)('immunisé : %s ne contracte rien et n’en pose aucun fait (LDB 20 l.127-129)', (_nom, produire) => {
    const c = heros({ maladiesSurvecues: ['fievre-du-banc'] });
    expect(produire(c)).toEqual([]);
    expect((c.diseases ?? []).map((d) => d.id)).not.toContain('fievre-du-banc');
  });

  it('immunisé : l’échec stupéfiant de Guérison ne contracte rien (LDB 09 l.263 ; LDB 20 l.127-129)', () => {
    const c = heros({ maladiesSurvecues: ['infection-mineure'] });
    const { log } = resolveWoundsHeal(c, 0, -6, false, auxDes(desDuTest, catalogue), 0, { test: 'guerison', bandages: false }, catalogue);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([]);
    expect(c.diseases ?? []).toEqual([]);
  });
});

describe('Durée de maladie : allongée ou raccourcie de ses jours réels (`dureeDeMaladie`)', () => {
  it('ré-exposé, la Durée s’allonge du dé tiré (EDOC 08 l.122)', () => {
    const c = heros({ diseases: [portee('fievre-du-banc', 5)] });
    expect(seulFait(avecSesTemps(desEnSuite([6]), catalogue, (ouvrir) => contractDiseaseOnce(c, 'fievre-du-banc', ouvrir, undefined, catalogue))))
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
    const a = applyOps(c, [{ op: 'reduceDiseaseDays', days: 0, daysPerSL: { every: 1, amount: 1 } }], { ...contexte, issue: issueDeMarge(3) });
    expect(seulFait(a)).toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'fievre-du-banc', valeur: -1 });
    expect(c.diseases![0].minutesLeft).toBe(MINUTES_PER_DAY);
  });

  it('Persistant, échec minime : la Durée repart du dé tiré (LDB 20 l.200)', () => {
    const c = heros({ diseases: [portee('persistante-du-banc', 0, { endTestPending: true })] });
    expect(seulFait(avecSesTemps(desEnSuite([4]), catalogue, (ouvrir) => applyDiseasePersist(c, 'persistante-du-banc', false, -1, ouvrir, catalogue))))
      .toEqual({ genre: 'dureeDeMaladie', cible: 'h', camp: 'groupe', id: 'persistante-du-banc', valeur: 4 });
  });
});

describe('symptôme gagné, aggravé ou atténué : le fait `effet` de son op, à la source de la maladie (EDOC 08 l.104-108 ; LDB 20 l.159)', () => {
  const sourceMaladie = { source: { kind: 'maladie' as const, id: febrile } };
  const { otherwise: _echelon, ...aggravation } = toussePlus;
  const effetDe = (op: unknown, duree?: unknown) => ({ genre: 'effet', cible: 'h', camp: 'groupe', op, valeur: 1, ...(duree ? { duree } : {}) });
  const febrileDe = (severity: 'moderee' | 'grave') => portee(febrile, 5, { symptoms: [{ symptomId: toux, severity }] });

  it('applyOps : l’aggravation se dit par son op sans échelon suivant, à la source de la maladie', () => {
    const c = heros({ diseases: [febrileDe('moderee')] });
    const a = applyOps(c, [toussePlus], { ...contexte, ...sourceMaladie });
    expect(seulFait(a)).toEqual(effetDe(aggravation));
    expect(a[0]).toMatchObject({ source: { entite: { kind: 'maladie', id: febrile } } });
  });

  it('applyOps : déjà à l’échelon, rien de propre — les faits de l’échelon suivant', () => {
    const c = heros({ diseases: [febrileDe('grave')] });
    expect(faitsDe(applyOps(c, [toussePlus], { ...contexte, ...sourceMaladie }))).toEqual([effetDe(gain)]);
  });

  it('applyOps : symptôme absent, rien', () => {
    const c = heros({ diseases: [portee(febrile, 5, { symptoms: [] })] });
    expect(applyOps(c, [toussePlus], { ...contexte, ...sourceMaladie })).toEqual([]);
  });

  it('applyOps : l’atténuation se dit par son op, avec sa durée', () => {
    const c = heros({ diseases: [febrileDe('grave')] });
    const a = applyOps(c, [{ op: 'attenuateSymptom', disease: { id: febrile }, symptom: { id: toux } }], { ...contexte, defaultDurationRounds: 2 });
    expect(seulFait(a)).toEqual(effetDe({ op: 'attenuateSymptom', disease: { id: febrile }, symptom: { id: toux } }, { rounds: 2 }));
  });
});

describe('symptôme poussé sans jet par la journée de la maladie : le même fait que par `applyOps` (LDB 20 l.145)', () => {
  const { otherwise: _echelon, ...aggravation } = toussePlus;
  const effetDe = (op: unknown) => ({ genre: 'effet', cible: 'h', camp: 'groupe', op, valeur: 1 });
  const febrileDe = (severity: 'moderee' | 'grave') => portee(febrile, 5, { symptoms: [{ symptomId: toux, severity }, { symptomId: pousse }] });
  const uneJournee = (c: Combatant) => tickDisease(c, MINUTES_PER_DAY, auxDes(desDuTest, catalogue), () => {}, 0, undefined, catalogue).filter((e) => e.sorte === 'fait' && e.fait.genre === 'effet');

  it('l’aggravation, à la source de la maladie', () => {
    const c = heros({ diseases: [febrileDe('moderee')] });
    expect(uneJournee(c)).toEqual([{ sorte: 'fait', nom: 'Hans', fait: effetDe(aggravation), source: { entite: { kind: 'maladie', id: febrile } } }]);
  });

  it('déjà à l’échelon : le gain de l’échelon suivant, à la source de la maladie', () => {
    const c = heros({ diseases: [febrileDe('grave')] });
    expect(uneJournee(c)).toEqual([{ sorte: 'fait', nom: 'Hans', fait: effetDe(gain), source: { entite: { kind: 'maladie', id: febrile } } }]);
  });
});
