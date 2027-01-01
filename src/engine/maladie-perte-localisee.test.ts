import { enJours, auxDes, tickDisease } from './maladie.testkit';
/** La Localisation d'une maladie et la perte qu'elle déclare. MSRC 55 l.74 ; LDB 20 l.170 ; CRB 039 l.179-181 ; Lustria 79 l.105 */
import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import type { Difficulty, HitLocation } from './types';
import { MINUTES_PER_DAY } from './clock';
import { compterLaPerteLocalisee, contractDisease, guerison, leverLesPertesLocalisees, localiserLaMaladie } from './disease';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desEnSuite, desDuTest } from './dice.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeTest } from './issueDeTest';
import { issue } from './tests.testkit';
import { applyOps } from './ops';
import { applique, porteEntretien } from './upkeepPorte.testkit';
import type { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGLES_DES_FLUX, catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

type OpDAuteur = z.output<typeof gameOpSchema>;
const vide = catalogueDeTest({});
const source = { book: 'livre-de-base', page: 189 };
const id = <T extends 'symptome' | 'maladie' | 'trauma'>(type: T, nom: string) => idDeFixtureSousCatalogue(type, nom, undefined, vide);
const resistance = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const [perte, perte5e, perteMaladroite, pertePropre, blesse, toxine] = ['perte', 'perte-5e', 'perte-maladroite', 'perte-propre', 'blesse', 'toxine'].map((n) => id('symptome', `${n}-du-banc`));
const [gangrene, gangrene5e, maladroite, gangrenePropre, pourriture, purulente] = ['gangrene', 'gangrene-5e', 'maladroite', 'gangrene-propre', 'pourriture', 'purulente'].map((n) => id('maladie', `${n}-du-banc`));
const [nez, main, pied] = ['nez', 'main', 'pied'].map((n) => id('trauma', `${n}-du-banc`));

const vides = { kind: 'sequence' as const, etapes: [] };
const effet = (...ops: OpDAuteur[]) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops } });
const a = (...locs: HitLocation[]) => (locs.length === 1
  ? { kind: 'location' as const, is: locs[0] }
  : { kind: 'any' as const, of: locs.map((is) => ({ kind: 'location' as const, is })) });
const si = (condition: ReturnType<typeof a>, ...ops: OpDAuteur[]) => ({ kind: 'si' as const, condition, alors: effet(...ops) });
const epreuve = (difficulty: Difficulty) => ({ kind: 'test' as const, test: { skill: { id: resistance }, difficulty }, reussite: vides, echec: vides });
const cycle = { test: { ...epreuve('accessible'), echec: effet({ op: 'kill' }) } };
const aLaPerte = { kind: 'sequence' as const, etapes: [
  si(a('tete'), { op: 'amputer', sequels: [nez] }),
  si(a('brasG', 'brasD'), { op: 'amputer', sequels: [main], partieDuBras: 'main' }),
  si(a('jambeG', 'jambeD'), { op: 'amputer', sequels: [pied], partieDeJambe: 'pied' }),
] };
const prolonge = { op: 'contractDisease' as const, contraction: false as const, duration: enJours(2) };
const symptome = (sid: string, details: object) => ({ id: sid, type: 'symptoms' as const, label: sid, source, desc: 'Fixture.', ...details });
const maladie = (mid: string, symptoms: NonNullable<LivreDeTest['maladies.json']>[number]['symptoms']) => ({
  id: mid, type: 'maladies' as const, label: mid, source, desc: 'Fixture.', contractDifficulty: 'intermediaire' as const,
  incubation: { dice: { n: 1, sides: 10 }, unite: 'days' as const }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' as const }, symptoms,
});
const trauma = (tid: string, details: object = {}) => ({ id: tid, type: 'traumas' as const, label: tid, desc: 'Fixture.', amputation: true as const, source, ...details });
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [{ type: 'skills', id: resistance, label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
  'traumas.json': [trauma('amputation-plaie', { needsSurgery: true }), trauma(nez), trauma(main), trauma(pied)],
  'symptoms.json': [
    symptome(perte, { perteLocalisee: {
      test: epreuve('difficile'), aLaPerte,
      symptomesDeLaLocalisation: [{ symptom: blesse }, { symptom: toxine, jusquALaPerte: true }],
    } }),
    symptome(perte5e, { perteLocalisee: {
      test: epreuve('difficile'), aLaPerte,
      aLaLocalisation: si(a('corps'), { op: 'contractDisease', disease: { id: purulente } }),
    } }),
    symptome(perteMaladroite, { perteLocalisee: {
      test: epreuve('difficile'),
      aLaPerte: { kind: 'sequence', etapes: [aLaPerte, { kind: 'si', condition: { kind: 'maladresse' }, alors: effet({ op: 'kill' }) }] },
    } }),
    symptome(pertePropre, { perteLocalisee: { test: epreuve('difficile'), aLaPerte: effet(prolonge), aLaLocalisation: effet(prolonge) } }),
    symptome(blesse, { onTick: cycle }),
    symptome(toxine, { onTick: cycle }),
  ],
  'maladies.json': [
    maladie(gangrene, [{ symptom: perte }]),
    maladie(gangrenePropre, [{ symptom: pertePropre }]),
    maladie(gangrene5e, [{ symptom: perte5e }]),
    maladie(maladroite, [{ symptom: perteMaladroite }]),
    maladie(pourriture, [{ symptom: perte, localisation: 'jambe' }]),
    maladie(purulente, []),
  ],
});

const malade = (mid: string) => combattantDeTest({ id: 'm', characteristics: { endurance: 20 }, diseases: [contractDisease(mid, { incubation: 'instant', duration: enJours(10) }, cat)!] });
/** Les specs remises à la porte par une journée d'entretien de `c`, BE 2. */
function journee(c: ReturnType<typeof malade>) {
  const { specs, defer } = porteEntretien();
  tickDisease(c, MINUTES_PER_DAY, auxDes(desEnSuite([]), cat), defer, undefined, cat);
  return specs;
}
/** L'issue d'un Test raté au d100 `roll`, à −3 DR. */
const rateA = (roll: number) => issueDeTest({ roll, target: 50, ...issue(-3, false) }, { requis: 0 }, cat);
const symptomesDe = (c: ReturnType<typeof malade>) => c.diseases![0].symptoms.map((s) => [s.symptom, !!s.deLaLocalisation]);

describe('le tirage de la Localisation part à la porte (MSRC 55 l.74 ; LDB 20 l.170)', () => {
  it('au premier jour actif, une seule fois, à la forme du porteur, sans un dé du moteur', () => {
    const c = malade(gangrene);
    expect(journee(c)).toEqual([{ kind: 'localisation-de-maladie', label: gangrene, tirage: { forme: 'humanoide' }, meta: { diseaseName: gangrene } }]);
    expect(journee(c)).toEqual([]);
    expect(c.diseases![0].localisation).toBeUndefined();
  });

  it('la Localisation imposée par la maladie se pose sans tirage, côté droit, et le Test de perte part à la Difficulté de la donnée (Lustria 79 l.105)', () => {
    const c = malade(pourriture);
    const specs = journee(c);
    expect(c.diseases![0].localisation).toBe('jambeD');
    expect(specs.map((s) => s.kind)).toEqual(['maladie-test-quotidien', 'maladie-test-quotidien', 'maladie-perte-localisee']);
    expect(specs[2]).toMatchObject({ test: { skill: { id: resistance } }, difficulty: 'difficile', meta: { diseaseName: pourriture, symptom: perte, be: 2, localisation: 'jambeD' } });
  });
});

describe('la Localisation tirée décide de la suite (LDB 20 l.170 ; CRB 039 l.179)', () => {
  it('au Corps, rien à perdre : la perte tombe, aucun Test ne la suit', () => {
    const c = malade(gangrene);
    journee(c);
    expect(localiserLaMaladie(c, gangrene, 'corps', cat)).toEqual([]);
    expect(symptomesDe(c)).toEqual([]);
    expect(journee(c)).toEqual([]);
  });

  it('au Corps, la maladie qui le déclare en contracte une autre', () => {
    const c = malade(gangrene5e);
    journee(c);
    expect(localiserLaMaladie(c, gangrene5e, 'corps', cat)).toEqual([{ op: 'contractDisease', disease: { id: purulente } }]);
  });

  it.each(['tete', 'brasG', 'jambeD'] as const)('à %s, ses symptômes de Localisation la rejoignent', (loc) => {
    const c = malade(gangrene);
    journee(c);
    expect(localiserLaMaladie(c, gangrene, loc, cat)).toEqual([]);
    expect(c.diseases![0].localisation).toBe(loc);
    expect(symptomesDe(c)).toEqual([[perte, false], [blesse, true], [toxine, true]]);
  });
});

describe('la Localisation est perdue au-delà du Bonus d’Endurance (LDB 20 l.170 ; CRB 039 l.181)', () => {
  it.each([
    ['tete', nez, undefined],
    ['brasD', main, { partieDuBras: 'main' }],
    ['jambeG', pied, { partieDeJambe: 'pied' }],
  ] as const)('à %s, le BE+1e échec ampute à la Localisation tirée et lève la perte', (loc, sequelle, partie) => {
    const c = malade(gangrene);
    journee(c);
    localiserLaMaladie(c, gangrene, loc, cat);
    const spec = journee(c).find((s) => s.kind === 'maladie-perte-localisee')!;
    applique(c, spec, { success: false }, desDuTest, cat);
    applique(c, spec, { success: false }, desDuTest, cat);
    expect(c.traumas ?? []).toEqual([]);
    expect(applique(c, spec, { success: true }, desDuTest, cat)).toEqual([]);
    applique(c, spec, { success: false }, desDuTest, cat);
    expect(c.traumas?.filter((t) => !t.needsSurgery)).toMatchObject([{ traumaId: sequelle, location: loc, ...partie }]);
    expect(symptomesDe(c)).toEqual([]);
  });

  it('à la Localisation comme à la perte, l’op sans maladie vise celle du symptôme', () => {
    const c = malade(gangrenePropre);
    journee(c);
    const attendue = [{ ...prolonge, disease: { id: gangrenePropre } }];
    expect(localiserLaMaladie(c, gangrenePropre, 'tete', cat)).toEqual(attendue);
    expect(compterLaPerteLocalisee(c, gangrenePropre, rateA(98), 0, cat).perte?.ops).toEqual(attendue);
  });

  it('les échecs se comptent au porteur, BE compris', () => {
    const c = malade(gangrene);
    journee(c);
    localiserLaMaladie(c, gangrene, 'tete', cat);
    expect(compterLaPerteLocalisee(c, gangrene, rateA(98), 1, cat).perte).toBeUndefined();
    expect(compterLaPerteLocalisee(c, gangrene, rateA(98), 1, cat).perte).toEqual({ ops: [{ op: 'amputer', sequels: [nez] }], localisation: 'tete' });
  });

  it.each([[88, true], [98, false]])('la perte lit l’issue du Test qui la consomme : raté à %i (LDB 12 l.127)', (d100, maladroit) => {
    const c = malade(maladroite);
    journee(c);
    localiserLaMaladie(c, maladroite, 'tete', cat);
    expect(compterLaPerteLocalisee(c, maladroite, rateA(d100), 0, cat).perte?.ops).toEqual([{ op: 'amputer', sequels: [nez] }, ...(maladroit ? [{ op: 'kill' }] : [])]);
  });
});

describe('la Toxine survit à la guérison jusqu’à la perte (LDB 20 l.170)', () => {
  const sequelleA = (loc: HitLocation) => {
    const c = malade(gangrene);
    journee(c);
    localiserLaMaladie(c, gangrene, loc, cat);
    guerison(c, c.diseases![0], cat);
    return c;
  };

  it('guérie, la maladie ne garde que la Toxine, dont le Test quotidien part seul', () => {
    const c = sequelleA('jambeD');
    expect(c.diseases).toMatchObject([{ phase: 'sequelle', localisation: 'jambeD' }]);
    expect(symptomesDe(c)).toEqual([[toxine, true]]);
    expect(journee(c).map((s) => [s.kind, s.meta?.symptom])).toEqual([['maladie-test-quotidien', toxine]]);
  });

  it('la perte de la Localisation, d’où qu’elle vienne, emporte la séquelle', () => {
    const c = sequelleA('jambeD');
    applyOps(c, [{ op: 'amputer', sequels: [pied], localisation: 'jambeG' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(c.diseases).toHaveLength(1);
    applyOps(c, [{ op: 'amputer', sequels: [pied], localisation: 'jambeD' }], { catalogue: cat, auteurId: null, idNeuf: idsDeTest });
    expect(c.diseases).toEqual([]);
  });

  it('recontractée après sa séquelle, la maladie compte ses échecs de perte à sa nouvelle instance', () => {
    const c = sequelleA('jambeD');
    c.diseases!.push(contractDisease(gangrene, { incubation: 'instant', duration: enJours(10) }, cat)!);
    journee(c);
    localiserLaMaladie(c, gangrene, 'brasD', cat);
    const issues = [1, 2, 3].map(() => compterLaPerteLocalisee(c, gangrene, rateA(98), 2, cat));
    expect(issues[2].perte?.localisation).toBe('brasD');
    expect(c.diseases!.map((d) => [d.phase, d.echecsDePerte])).toEqual([['sequelle', undefined], ['active', 3]]);
  });

  it('une perte levée sur une maladie active ôte la perte et ses symptômes de Localisation', () => {
    const c = malade(gangrene);
    journee(c);
    localiserLaMaladie(c, gangrene, 'brasG', cat);
    leverLesPertesLocalisees(c, 'brasG', cat);
    expect(symptomesDe(c)).toEqual([]);
    expect(c.diseases![0].phase).toBe('active');
  });
});
