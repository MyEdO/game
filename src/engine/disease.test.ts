import { diseasePassiveOps } from './passifsDeMaladie';
import { enJours, persistanceDeTest, auxDes, epreuvesAuxDes, maladieAuxDes, tickDisease, vivreUnJour, MALADIES_DE_TEST } from './maladie.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { Combatant, type CharKey, type UpkeepDeferTest } from './types';
import { faitsDe } from './faits';
import { campOf } from './relations';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import { RNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import { cureDiseases } from './rest';
import {
  contractDisease,
  diseaseBlesseCount,
  diseasePsychTraits,
  applyContraction,
  symptomOnTick,
  diseaseTestModLines,
  contractionSansObjet,
  localiserLaMaladie,
} from './disease';
import { applyDiseasePersist } from './cycleDesMaladies';
import { expositionSansObjet } from './expositionDeMaladie';
import { effectivePsychTraits, isFrenzyCapable } from './psychology';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from './ops';
import { issueDeMarge } from './issueDeTest';
import { ciblePsy } from './psych/ciblage';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';

const source = { book: 'livre-du-banc', page: 1 } as const;
const refs = catalogueDeTest({});
const symptomeId = (id: string) => idDeFixtureSousCatalogue('symptome', id, undefined, refs);
const etat = (id: string) => ({ id: idDeFixtureSousCatalogue('etat', id, undefined, refs) });
const resistance = { id: idDeFixtureSousCatalogue('skill', 'resistance', undefined, refs) };
const calme = { id: idDeFixtureSousCatalogue('skill', 'calme', undefined, refs) };
const infectionDuSang = { id: idDeFixtureSousCatalogue('maladie', 'septicemie-de-test', undefined, refs) };
const blessurePurulente = { id: idDeFixtureSousCatalogue('maladie', 'purulence-de-test', undefined, refs) };

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
type SymptomeDuBanc = NonNullable<LivreDeTest['symptoms.json']>[number];
type CycleDuBanc = NonNullable<NonNullable<SymptomeDuBanc['onTick']>['test']>;
type FeuilleDOp = Extract<CycleDuBanc['echec'], { kind: 'effet' }>['effet'];
type OpsDuCycle = Extract<FeuilleDOp, { type: 'ops' }>['ops'];

const unDix = { n: 1, sides: 10 } as const;
const unDixJours = { dice: unDix, unite: 'days' } as const;
const fixe = (plus: number, unit: MaladieDuBanc['incubation']['unite']): MaladieDuBanc['incubation'] => ({ dice: { n: 0, sides: 1, plus }, unite: unit });
const manifestation = (id: string, difficulty?: MaladieDuBanc['symptoms'][number]['difficulty']) => ({ symptom: symptomeId(id), difficulty });
const maladie = (
  id: string, symptoms: MaladieDuBanc['symptoms'], surcharges: Partial<MaladieDuBanc> = {},
): MaladieDuBanc => ({
  id, type: 'maladies', label: id, source, contractDifficulty: 'accessible', incubation: unDixJours, duration: unDixJours, symptoms, ...surcharges,
});
const symptome = (id: string, champs: Omit<SymptomeDuBanc, 'id' | 'type' | 'label' | 'desc' | 'source'>): SymptomeDuBanc =>
  ({ id, type: 'symptoms', label: id, source, ...champs });
const cycle = (test: CycleDuBanc['test'], ops: OpsDuCycle): CycleDuBanc => ({
  kind: 'test', test, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', ops, on: 'target' } },
});
const physiquesEtSociaux: CharKey[] = ['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'agilite', 'dexterite', 'sociabilite'];
const penalite = (characteristic: CharKey, amount: number) => ({ op: 'testMod' as const, amount, characteristic });
const catalogue = catalogueDeTest({
  'maladies.json': [
    maladie('infection-de-test', [manifestation('blesse'), manifestation('malaise'), manifestation('persistant', 'facile')]),
    maladie('purulence-de-test', [manifestation('fievre'), manifestation('persistant', 'intermediaire'), manifestation('malaise'), manifestation('blesse')]),
    maladie('septicemie-de-test', [manifestation('toxine')], { incubation: fixe(0, 'hours') }),
    maladie('courante-de-test', [manifestation('malaise')], { incubation: { dice: unDix, unite: 'hours' } }),
    maladie('mal-du-bord-de-test', [manifestation('malaise')], {
      incubation: fixe(0, 'hours'), duration: fixe(1, 'days'), endTestDifficulty: 'intermediaire', apresGuerison: 'accoutumance',
    }),
    maladie('verole-du-banc', [manifestation('malaise')], { incubation: fixe(0, 'hours'), duration: fixe(1, 'days'), apresGuerison: 'immunite' }),
    maladie('mal-du-bord-passager-de-test', [manifestation('malaise')], {
      incubation: fixe(0, 'hours'), duration: fixe(1, 'hours'), endTestDifficulty: 'intermediaire',
    }),
    maladie('vers-de-test', [manifestation('vers-de-test')], { duration: fixe(1, 'weeks') }),
    maladie('peste-du-banc', [manifestation('malaise')], { apresGuerison: 'testQuotidienAvecAvantage' }),
    maladie('pustules-du-banc', [manifestation('cicatrisant'), manifestation('malaise')], { incubation: fixe(0, 'hours'), duration: fixe(1, 'days') }),
    maladie('brume-du-banc', [manifestation('malaise')], {
      contractDifficulty: undefined, incubation: fixe(0, 'hours'), duration: fixe(1, 'days'), apresGuerison: 'accoutumance',
      epreuveTiree: { die: unDix, entries: [
        { min: 1, max: 5, test: { skill: resistance, difficulty: 'intermediaire' } },
        { min: 6, max: 10, test: { skill: calme, difficulty: 'complexe' } },
      ] },
    }),
    maladie('mal-mortel', [manifestation('mort-certaine')]),
    maladie('ver-localise-de-test', [manifestation('ver-localise-de-test')], {
      duration: fixe(7, 'days'), infectionPassive: [{ op: 'diseaseTestMod', amount: -5 }], infectionPeriodeJours: 30,
    }),
  ],
  'symptoms.json': [
    symptome('persistant', { persistance: persistanceDeTest(blessurePurulente.id, infectionDuSang.id) }),
    symptome('malaise', { passive: [{ op: 'condition', id: etat('extenue'), resolveWindow: 'none' }] }),
    symptome('fievre', { passive: physiquesEtSociaux.map((caracteristique) => penalite(caracteristique, -10)) }),
    symptome('blesse', {
      capabilities: { blocksHealing: true },
      onTick: { test: cycle({ skill: resistance, difficulty: 'accessible' }, [{ op: 'contractDisease', disease: blessurePurulente, incubation: 'instant' }]) },
    }),
    symptome('toxine', { onTick: {
      test: cycle({ skill: resistance, difficulty: 'tresFacile' }, [{ op: 'kill' }]),
      difficultyBySeverity: { moderee: 'facile', grave: 'accessible' },
    } }),
    symptome('mort-certaine', { onTick: { ops: [{ op: 'kill' }] } }),
    symptome('crampes-abdominales', { passive: [{ op: 'testMod', amount: -20 }] }),
    symptome('cicatrisant', { aLaFin: cycle({ skill: resistance, difficulty: 'accessible' }, [{ op: 'charDamage', characteristic: 'sociabilite', amount: 1 }]) }),
    symptome('vers-de-test', {
      capabilities: { persistentActive: true },
      onTick: {
        afterDays: { semaines: 1 },
        test: cycle({ characteristic: 'endurance', difficulty: 'accessible' }, [{
          op: 'rollTable', die: unDix, drAjoute: 'negatif',
          entries: [
            { min: 1, max: 2, ops: [{ op: 'charDamage', characteristic: 'initiative', amount: { dice: unDix } }] },
            { min: 13, max: 99, ops: [{ op: 'kill' }] },
          ],
        }]),
      },
    }),
    symptome('ver-localise-de-test', {
      passive: [penalite('agilite', -5)], visiblePassive: [penalite('sociabilite', -10)], visibleLocations: ['tete', 'brasG', 'brasD'],
      onTick: { afterDays: 7, once: true, ops: [
        { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: etat('sonne') },
      ] },
    }),
  ],
  'calendarWeekdays.json': Array.from({ length: 8 }, (_, jour) => ({
    id: `jour-${jour + 1}`, type: 'calendarWeekdays', label: `Jour ${jour + 1}`, source,
  })),
  'localisation.json': {
    type: 'localisation', id: 'localisation', label: 'Localisations du banc',
    shapes: { humanoide: [{ min: 1, max: 9, localisation: 'tete' }, { min: 10, max: 100, localisation: 'corps' }] },
  },
  'etats.json': ['extenue', 'sonne', 'a-terre', 'inconscient', 'munition-logee'].map((id) => ({ id, type: 'etats', label: id, marqueCouleur: '#6a6a90', source })),
  'reglesOptionnelles.json': REGLES_DES_FLUX,
});

const contracter = (id: string, rng: RNG, opts?: Parameters<typeof contractDisease>[1]) => maladieAuxDes(id, rng, opts, catalogue);
const avancer = (c: Combatant, minutes: number, rng: RNG, differe: UpkeepDeferTest) =>
  tickDisease(c, minutes, auxDes(rng, catalogue), epreuvesAuxDes(c, rng, differe, catalogue), undefined, catalogue);
const consequence = (c: Combatant, spec: Parameters<typeof applique>[1], resultat: Parameters<typeof applique>[2], rng: RNG, differe?: UpkeepDeferTest) =>
  applique(c, spec, resultat, rng, catalogue, differe);

/** RNG scripté : renvoie les valeurs dans l'ordre (déjà dans les bornes attendues). */
function seq(values: number[]): RNG {
  return desEnSuite(values);
}

/** La PORTE, quand le Test différé n'est PAS le sujet du test (avance d'incubation/durée) : elle reçoit
 *  et on n'en juge rien. Les tests qui jugent une CONSÉQUENCE collectent (`porteEntretien`) puis
 *  INJECTENT l'issue (`applique`) — le moteur ne roule aucun de ces jets (#1657 B3-3). */
const ignore: UpkeepDeferTest = () => {};

/** Porteur de sonde — un combattant valide : la guérison réconcilie les États PORTÉS par les passifs
 *  des symptômes (`syncDerivedConditions`), elle LIT donc les États. */
const sick = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({ label: 'Malade', diseases: [], ...over });

describe('disease — cycle de vie (LDB 20, sourcé)', () => {
  it('contractDisease(Infection Mineure) : incubation/durée figées, symptômes sourcés', () => {
    const dz = contracter('infection-de-test', seq([]), { incubation: enJours(3), duration: enJours(5) })!;
    expect(dz.phase).toBe('incubation');
    expect(dz.minutesLeft).toBe(3 * MINUTES_PER_DAY);
    expect(dz.durationMinutes).toBe(5 * MINUTES_PER_DAY);
    expect(dz.persistDifficulty).toBe('facile');
    expect(dz.symptoms.map((s) => s.symptom).sort()).toEqual(['blesse', 'malaise', 'persistant']);
  });

  it('contractDisease(nom inconnu) → null', () => {
    expect(contracter('Lèpre imaginaire', seq([]))).toBeNull();
  });

  // ── Durée unit-aware (heures|jours|minutes) → MINUTES — zéro dette « sous-journalier ≈ 0 jour » ──
  it('incubation en HEURES (Courante Galopante, LDB 20 l.43) : bascule en actif après quelques heures, DANS la journée', () => {
    // incubation 1d10 heures (jet=2 → 120 min), durée 1d10 jours (jet=4).
    const dz = contracter('courante-de-test', seq([2, 4]))!;
    expect(dz.phase).toBe('incubation'); // 2 h > 0 : plus jamais arrondi à 0 → vrai temps d'incubation
    expect(dz.minutesLeft).toBe(120);
    const c = sick({ diseases: [dz] });
    avancer(c, 60, seq([]), ignore); // +1 h (sous la journée) → pas encore
    expect(c.diseases![0].phase).toBe('incubation');
    expect(c.diseases![0].minutesLeft).toBe(60);
    avancer(c, 60, seq([]), ignore); // +1 h → 2 h écoulées → symptômes ACTIFS
    expect(c.diseases![0].phase).toBe('active');
    expect(c.diseases![0].minutesLeft).toBe(4 * MINUTES_PER_DAY); // durée mémorisée (4 jours)
  });

  it('maladie à l’ÉCHELLE jour : avance jour par jour (comportement existant préservé)', () => {
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: enJours(2), duration: enJours(5) })!] });
    avancer(c, MINUTES_PER_DAY, seq([]), ignore); // 1 jour
    expect(c.diseases![0].phase).toBe('incubation');
    expect(c.diseases![0].minutesLeft).toBe(1 * MINUTES_PER_DAY);
    avancer(c, MINUTES_PER_DAY, seq([]), ignore); // 2e jour → actif
    expect(c.diseases![0].phase).toBe('active');
    expect(c.diseases![0].minutesLeft).toBe(5 * MINUTES_PER_DAY);
  });

  it('durée en HEURES (MDG 75 l.19, « par heure ») : le Test de fin que déclare la maladie part DANS la journée', () => {
    const dz = contracter('mal-du-bord-passager-de-test', seq([]))!; // incubation instantanée (0) ; durée fixe 1 heure
    expect(dz.phase).toBe('active');
    expect(dz.minutesLeft).toBe(60);
    const c = sick({ diseases: [dz] });
    const { specs, defer } = porteEntretien();
    avancer(c, 60, seq([]), defer); // 1 h écoulée → fin de durée → le Test de fin part À LA PORTE
    expect(specs.map((s) => [s.kind, s.difficulty, s.meta])).toEqual([['maladie-fin-de-duree', 'intermediaire', { diseaseName: 'mal-du-bord-passager-de-test' }]]);
    const log = consequence(c, specs[0], { success: true }, desDuTest); // issue INJECTÉE : réussite
    expect(c.diseases).toHaveLength(0);
    expect(c.maladiesSurvecues ?? [], 'la forme temporaire n’immunise pas').toEqual([]);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: c.id, camp: campOf(c), id: 'mal-du-bord-passager-de-test', issue: 'guerie', valeur: -1 }]);
  });

  it('Test de fin déclaré par la maladie, raté même d’un échec Stupéfiant : une Durée de plus, rien de Persistant (MDG 75 l.19)', () => {
    const c = sick({ diseases: [contracter('mal-du-bord-passager-de-test', seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, 60, seq([]), defer);
    const log = consequence(c, specs[0], { success: false, sl: -10 }, seq([5]));
    expect(faitsDe(log).filter((f) => f.genre === 'maladie' || f.genre === 'dureeDeMaladie'), 'ni aggravation, ni contraction, ni durée tirée (LDB 20 l.194)').toEqual([]);
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft, d.endTestPending])).toEqual([['mal-du-bord-passager-de-test', 60, undefined]]);
  });

  /** Joue jusqu'au succès la chaîne des Tests de fin de `c` : chaque Test raté dont la Durée neuve est déjà
   *  écoulée en doit un autre (`applyDiseaseEnd`). Rend le nombre de Tests joués. */
  const chaineDesTestsDeFin = (c: Combatant, premier: Parameters<typeof applique>[1], issues: boolean[]): number => {
    let spec: Parameters<typeof applique>[1] | undefined = premier;
    let joues = 0;
    while (spec) {
      const { specs, defer } = porteEntretien();
      consequence(c, spec, { success: issues[joues++] ?? false, sl: -1 }, seq([]), defer);
      spec = specs[0];
    }
    return joues;
  };

  it('épreuve tirée : sujet et Difficulté retirés à chaque fin de Durée, puis l’accoutumance (Lustria 79 l.111-126)', () => {
    const c = sick({ diseases: [contracter('brume-du-banc', seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([8]), defer);
    consequence(c, specs[0], { success: false, sl: -10 }, seq([]));
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft])).toEqual([['brume-du-banc', MINUTES_PER_DAY]]);
    avancer(c, MINUTES_PER_DAY, seq([2]), defer);
    expect(specs.map((s) => [s.kind, s.test, s.difficulty])).toEqual([
      ['maladie-epreuve-tiree', { skill: calme }, 'complexe'],
      ['maladie-epreuve-tiree', { skill: resistance }, 'intermediaire'],
    ]);
    consequence(c, specs[1], { success: true }, seq([]));
    expect(c.diseases).toEqual([]);
    expect(contractionSansObjet(c, 'brume-du-banc', catalogue)).toMatchObject({ cause: 'immunise' });
  });

  it('accoutumance : un Test réussi immunise, une guérison sans Test non ; l’immunité fait l’inverse (Lustria 79 l.126 ; LDB 20 l.123)', () => {
    const suite = (id: string, faire: (c: Combatant) => void) => {
      const c = sick({});
      faire(c);
      return contractionSansObjet(c, id, catalogue)?.op === 'contractDisease';
    };
    const issues = ['brume-du-banc', 'mal-du-bord-de-test', 'verole-du-banc'].map((id) => [
      id,
      suite(id, (c) => applyContraction(c, id, true, auxDes(seq([]), catalogue), 0, undefined, catalogue)),
      suite(id, (c) => {
        c.diseases = [contracter(id, seq([]))!];
        cureDiseases(c, 1, id, undefined, catalogue);
        expect(c.diseases).toEqual([]);
      }),
    ]);
    expect(issues).toEqual([['brume-du-banc', true, false], ['mal-du-bord-de-test', true, false], ['verole-du-banc', false, true]]);
  });

  it('trois jours d’un bloc pour la forme d’un jour : un seul Test dû au pas, puis un Test par Durée écoulée (MDG 75 l.19)', () => {
    const c = sick({ diseases: [contracter('mal-du-bord-de-test', seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, 3 * MINUTES_PER_DAY, seq([]), defer);
    expect(specs.map((s) => s.kind), 'le Test en attente ne se redemande pas').toEqual(['maladie-fin-de-duree']);
    expect(c.diseases![0].attente?.filter((pas) => 'minuit' in pas), 'les deux minuits suivants l’attendent').toHaveLength(2);
    expect(chaineDesTestsDeFin(c, specs[0], [false, false, false]), 'trois Durées écoulées, trois Tests').toBe(3);
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft, d.endTestPending])).toEqual([['mal-du-bord-de-test', MINUTES_PER_DAY, undefined]]);
  });

  it('trois jours d’un bloc, succès au deuxième Test : guérie et immunisée (MDG 75 l.19)', () => {
    const c = sick({ diseases: [contracter('mal-du-bord-de-test', seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, 3 * MINUTES_PER_DAY, seq([]), defer);
    expect(chaineDesTestsDeFin(c, specs[0], [false, true])).toBe(2);
    expect(c.diseases).toEqual([]);
    expect(c.maladiesSurvecues).toEqual(['mal-du-bord-de-test']);
  });

  it('forme d’une heure sur un jour : les Tests s’enchaînent jusqu’au succès (MDG 75 l.19, « par heure »)', () => {
    const c = sick({ diseases: [contracter('mal-du-bord-passager-de-test', seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    expect(specs.map((s) => s.kind)).toEqual(['maladie-fin-de-duree']);
    expect(chaineDesTestsDeFin(c, specs[0], [false, false, false, false, true])).toBe(5);
    expect(c.diseases).toEqual([]);
  });

  it.each([
    ['mal-du-bord-passager-de-test', 24, 60],
    ['mal-du-bord-de-test', 1, MINUTES_PER_DAY],
  ] as const)('%s, un jour tout en échec : %i Test(s) de fin, puis une Durée pleine devant elle (MDG 75 l.19)', (id, tests, reste) => {
    const c = sick({ diseases: [contracter(id, seq([]))!] });
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    expect(chaineDesTestsDeFin(c, specs[0], [])).toBe(tests);
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft, d.endTestPending])).toEqual([[id, reste, undefined]]);
  });

  it('incubation → active : les symptômes se déclarent, puis comptent', () => {
    // L'État *Exténué* du Malaise (LDB 20 l.182) est un op `condition` du canal PASSIF du symptôme :
    // il n'est émis que lorsque la maladie est ACTIVE. C'est ce que le collecteur montre ici ; sa
    // matérialisation sur le porteur est le socle `syncDerivedConditions` (voir `rest.hors-store.test.ts`).
    const extenuePorte = (x: Combatant) => diseasePassiveOps(x, catalogue).filter((m) => m.op.op === 'condition' && m.op.id.id === 'extenue').length;
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: enJours(2), duration: enJours(5) })!] });
    expect(extenuePorte(c)).toBe(0); // incubation = pas encore de symptômes
    const log = avancer(c, 2 * MINUTES_PER_DAY, seq([]), ignore);
    expect(c.diseases![0].phase).toBe('active');
    expect(c.diseases![0].minutesLeft).toBe(5 * MINUTES_PER_DAY);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: c.id, camp: campOf(c), id: 'infection-de-test', issue: 'declaree', valeur: 1 }]);
    expect(extenuePorte(c)).toBe(1);
    expect(diseaseBlesseCount(c, catalogue)).toBe(1);
  });

  it('persistant réussi en fin de durée → guérison naturelle', () => {
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: 'instant', duration: enJours(1) })!] });
    // jour actif : Blessé (Résistance Accessible) puis persistant (Facile) — les DEUX partent à la porte,
    // et les DEUX sont ici réussis (issue INJECTÉE).
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    const log = specs.flatMap((s) => consequence(c, s, { success: true }, desDuTest));
    expect(c.diseases!.length).toBe(0);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: c.id, camp: campOf(c), id: 'infection-de-test', issue: 'guerie', valeur: -1 }]);
  });

  it('blessé raté → développe une Blessure Purulente (l.110)', () => {
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: 'instant', duration: enJours(1) })!] });
    // Blessé RATÉ → contracte BP (sa durée = 1d10 → 5) ; puis persistant RATÉ d'un échec MINIME (DR 0)
    // → BP (déjà là). L'Infection Mineure s'achève. Les deux issues sont INJECTÉES.
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    const tick = specs.find((s) => s.kind === 'maladie-test-quotidien')!;
    const persist = specs.find((s) => s.kind === 'maladie-persistance')!;
    consequence(c, tick, { success: false }, seq([5]));
    consequence(c, persist, { success: false, sl: -3 }, seq([5]));
    expect(c.diseases!.map((d) => d.id)).toEqual(['purulence-de-test']);
    expect(c.diseases![0].phase).toBe('active'); // contractée « instantanément » (LDB 20 l.27)
  });

  it('tickDisease(defer) : DIFFÈRE les Tests (cycle Blessé + persistant), n’en roule AUCUN, résolus par les applicateurs', () => {
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: 'instant', duration: enJours(1) })!] });
    const kinds: string[] = [];
    // seq([]) : si un seul jet était tiré, il renverrait undefined — la cascade ne DOIT rien rouler.
    const log = avancer(c, MINUTES_PER_DAY, seq([]), (spec) => kinds.push(spec.kind));
    expect(kinds.sort()).toEqual(['maladie-persistance', 'maladie-test-quotidien']); // Blessé → étape générique 'maladie-test-quotidien'
    expect(c.diseases![0].endTestPending).toBe(true); // la maladie attend la validation de son étape
    expect(faitsDe(log).filter((f) => f.genre === 'maladie' || f.genre === 'dureeDeMaladie'), 'RIEN pré-résolu').toEqual([]);
    // Résolution à la validation des étapes : le Test de cycle réussi serait un no-op (onFail non appliqué
    // par l'applier `maladie-test-quotidien` côté state) ; persistant réussi → guérison.
    applyDiseasePersist(c, 'infection-de-test', issueDeMarge(2), auxDes(seq([]), catalogue), catalogue);
    expect(c.diseases!.length).toBe(0);
  });

  /** Le Test différé NOMME le symptôme joué (#1117) : c'est lui qui fait descendre le renvoi de règle
   *  de l'étape à SA fiche (Codex « Symptômes ») au lieu de l'intro du chapitre des maladies. */
  it('tickDisease(defer) : chaque Test différé porte le SYMPTÔME joué dans son meta', () => {
    const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: 'instant', duration: enJours(1) })!] });
    const specs: Parameters<UpkeepDeferTest>[0][] = [];
    avancer(c, MINUTES_PER_DAY, seq([]), (spec) => specs.push(spec));
    const bySymptom = Object.fromEntries(specs.map((s) => [s.kind, s.meta?.symptom]));
    expect(bySymptom['maladie-test-quotidien'], 'le cycle quotidien nomme SON symptôme').toBe('blesse');
    expect(bySymptom['maladie-persistance'], 'la fin de Durée nomme le symptôme Persistant').toBe('persistant');
  });

  it('persistant échec stupéfiant (−6) → Infection du Sang', () => {
    // résistance haute pour réussir le blessé (pas de BP parasite), mais on force l'échec stupéfiant du persistant.
    const c = sick({ diseases: [contracter('purulence-de-test', seq([]), { incubation: 'instant', duration: enJours(1) })!] });
    // Blessé RÉUSSI (pas de BP parasite) ; persistant raté d'un échec STUPÉFIANT (DR −10 ≤ −6) →
    // Infection du Sang (sa durée = 1d10 → 5). Issues INJECTÉES.
    const { specs, defer } = porteEntretien();
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    consequence(c, specs.find((s) => s.kind === 'maladie-test-quotidien')!, { success: true }, desDuTest);
    const log = consequence(c, specs.find((s) => s.kind === 'maladie-persistance')!, { success: false, sl: -10 }, seq([5]));
    expect(c.diseases!.map((d) => d.id)).toContain('septicemie-de-test');
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'purulence-de-test', issue: 'aggravee', vers: 'septicemie-de-test', valeur: 1 },
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'septicemie-de-test', issue: 'contractee', valeur: 1 },
    ]);
  });

  it('intégration Psychologie du corpus — grantPsychTrait des symptômes actifs (Rage meurtrière) : Haine + Frénésie EFFECTIFS tant que la maladie est active, retirés à la guérison', () => {
    const stock = catalogueDu({});
    const lowRng: RNG = deFixe(1); // tout Test réussit (roll=1) → cycle/persistant réussis
    // Témoin : aucune maladie → aucun Trait psy dérivé.
    expect(effectivePsychTraits(sick())).toEqual([]);

    // Vérole cérébrale à taches vertes ACTIVE (symptôme « Rage meurtrière » manifesté).
    const dz = contractDisease('rage-de-test', { incubation: 'instant', duration: enJours(1) }, stock)!;
    expect(dz.phase).toBe('active');
    const c = sick({ diseases: [dz] });

    // La donnée du symptôme (passive grantPsychTrait) est CÂBLÉE : Haine dont la Cible est l'id de Groupe
    // `vivant` (Middenheim 131 « toutes les choses vivantes » ; `groupMatch`, `engine/groups.ts`) + Frénésie.
    // (diseasePsychTraits = le collecteur ; effectivePsychTraits = stockés ∪ dérivés.)
    expect(diseasePsychTraits(c, stock)).toEqual([
      { type: 'haine', cible: ciblePsy.groupe('vivant') },
      { type: 'frenesie' },
    ]);
    const active = effectivePsychTraits(c);
    expect(active).toContainEqual({ type: 'haine', cible: ciblePsy.groupe('vivant') });
    expect(active).toContainEqual({ type: 'frenesie' });
    // EFFET RÉEL (pas juste l'appartenance à la liste) : la Frénésie octroyée par la maladie rend
    // le combattant frénésie-CAPABLE — sinon le grant resterait inerte au combat.
    expect(isFrenzyCapable(sick())).toBe(false); // témoin : sans maladie ni trait/talent
    expect(isFrenzyCapable(c)).toBe(true);

    // Fin de durée → Test persistant (Accessible) RÉUSSI (issue injectée) → guérison → Traits retirés
    // d'office (dérivation, zéro bookkeeping : la maladie n'est plus active donc plus rien à dériver).
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(lowRng, stock), defer, undefined, stock);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, stock);
    expect(c.diseases).toHaveLength(0);
    expect(effectivePsychTraits(c)).toEqual([]);
  });

  it('corpus Psychologie — symptôme en INCUBATION : pas encore manifesté → aucun Trait psy dérivé', () => {
    const stock = catalogueDu({});
    const dz = contractDisease('rage-de-test', { incubation: enJours(2), duration: enJours(5) }, stock)!;
    expect(dz.phase).toBe('incubation');
    expect(diseasePsychTraits(sick({ diseases: [dz] }), stock)).toEqual([]); // dérivation gatée par phase==='active'
  });

  it('diseasePassiveOps : fièvre = −10 aux TESTS Physiques/Sociaux, rien au Mental (LDB 20 l.164)', () => {
    const c = sick({ diseases: [contracter('purulence-de-test', seq([]), { incubation: 'instant', duration: enJours(5) })!] });
    const ops = diseasePassiveOps(c, catalogue).map((m) => m.op).filter((o): o is Extract<OpPassive, { op: 'testMod' }> => o.op === 'testMod');
    const modOf = (char: string) => ops.filter((o) => o.characteristic === char).map((o) => o.amount);
    expect(modOf('force')).toEqual([-10]);
    expect(modOf('sociabilite')).toEqual([-10]);
    expect(modOf('intelligence')).toEqual([]); // Mental non touché
    expect(modOf('force-mentale')).toEqual([]);
  });

  describe('Toxine (LDB 20 l.205-209) — Test de Résistance quotidien indexé sur la sévérité, mort à l’échec', () => {
    it('difficulté par défaut Très Facile (+60), onFail = kill', () => {
      const tick = symptomOnTick({ symptom: 'toxine' }, catalogue)!;
      expect(tick.difficulty).toBe('tresFacile');
      expect(tick.onFail).toEqual([{ op: 'kill' }]);
    });

    it('« Toxine (Modéré) » → Facile (+40)', () => {
      const tick = symptomOnTick({ symptom: 'toxine', gravite: 'moderee' }, catalogue)!;
      expect(tick.difficulty).toBe('facile');
      expect(tick.onFail).toEqual([{ op: 'kill' }]);
    });

    it('« Toxine (Grave) » → Accessible (+20)', () => {
      const tick = symptomOnTick({ symptom: 'toxine', gravite: 'grave' }, catalogue)!;
      expect(tick.difficulty).toBe('accessible');
    });

    /** Le Test part à la porte ; on juge la branche sur une issue INJECTÉE, jamais sur un dé tiré ici. */
    const toxine = (over: Partial<Combatant>) => {
      const c = sick({ diseases: [contracter('septicemie-de-test', seq([]), { incubation: 'instant', duration: enJours(5) })!], ...over });
      const { specs, defer } = porteEntretien();
      avancer(c, MINUTES_PER_DAY, seq([]), defer);
      const tick = specs.find((s) => s.kind === 'maladie-test-quotidien' && s.meta?.symptom === 'toxine')!;
      expect(tick, 'la Toxine doit poser SON Test à la porte').toBeTruthy();
      return { c, tick };
    };

    it('le Test de la Toxine passe par la PORTE, en nommant ce qu’il teste (LDB 20 l.206 : Résistance)', () => {
      const { tick } = toxine({ fate: 0 });
      expect(tick.test).toEqual({ skill: { id: 'resistance' } });
      expect(tick.difficulty).toBe('tresFacile');
      expect(tick.base, 'aucune valeur maison : la porte la calcule').toBeUndefined();
    });

    it('Test RATÉ (issue injectée) → la cible MEURT (LDB 20 l.209 : « ou vous mourrez »)', () => {
      const { c, tick } = toxine({ fate: 0 });
      const log = consequence(c, tick, { success: false }, desDuTest);
      expect(c.dead).toBe(true);
      expect(log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'mort'), 'EXACTEMENT une mort, sourcée à la maladie').toEqual([{
        sorte: 'fait', nom: 'Malade', fait: { genre: 'mort', cible: c.id, camp: campOf(c), cause: 'maladie', valeur: -1 },
        source: { entite: { kind: 'maladie', id: 'septicemie-de-test' } },
      }]);
    });

    it('Test raté MAIS 1 Point de Destin (LDB 17 l.29-37) → sauvé in extremis, pas mort', () => {
      const { c, tick } = toxine({ fate: 1, wounds: blessuresDeBase(10, 0) });
      const log = consequence(c, tick, { success: false }, desDuTest);
      expect(faitsDe(log)).toEqual([
        { genre: 'reserve', cible: c.id, camp: campOf(c), champ: 'fate', valeur: -1, total: 0 },
        { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: 1 },
        { genre: 'etat', cible: c.id, camp: campOf(c), id: COND.inconscient, valeur: 1 },
      ]);
      expect(c.dead).toBeFalsy();
      expect(c.fate).toBe(0);
    });

    it('mort certaine du cycle, sans Test, et 1 Point de Destin (LDB 17 l.31) : la survie dite en faits', () => {
      const c = sick({ fate: 1, wounds: blessuresDeBase(10, 0), diseases: [contracter('mal-mortel', seq([]), { incubation: 'instant', duration: enJours(5) })!] });
      expect(faitsDe(avancer(c, MINUTES_PER_DAY, seq([]), ignore))).toEqual([
        { genre: 'reserve', cible: c.id, camp: campOf(c), champ: 'fate', valeur: -1, total: 0 },
        { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: 1 },
        { genre: 'etat', cible: c.id, camp: campOf(c), id: COND.inconscient, valeur: 1 },
      ]);
      expect(c.dead).toBeFalsy();
    });

    it('Test RÉUSSI → aucune conséquence, la maladie continue', () => {
      const { c, tick } = toxine({ fate: 0 });
      const log = consequence(c, tick, { success: true }, desDuTest);
      expect(c.dead).toBeFalsy();
      expect(log).toEqual([]);
    });
  });

  describe('applyContraction', () => {
    it('Test de Résistance réussi → aucune maladie', () => {
      const c = sick();
      const log = applyContraction(c, 'infection-de-test', true, auxDes(seq([]), catalogue), 0, undefined, catalogue);
      expect(c.diseases ?? []).toHaveLength(0);
      expect(log).toHaveLength(0);
    });

    it('Test raté → contracte la maladie (incubation/durée tirées ensuite)', () => {
      const c = sick();
      const log = applyContraction(c, 'infection-de-test', false, auxDes(seq([3, 5]), catalogue), 0, undefined, catalogue);
      expect(c.diseases).toMatchObject([{
        id: 'infection-de-test', phase: 'incubation',
        minutesLeft: 3 * MINUTES_PER_DAY, durationMinutes: 5 * MINUTES_PER_DAY,
      }]);
      expect(log).toEqual([expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'maladie', cible: c.id, id: 'infection-de-test', valeur: 1 }) })]);
    });

    it('déjà porteur de la maladie → une seule instance', () => {
      const c = sick({ diseases: [contracter('infection-de-test', seq([]), { incubation: 'instant', duration: enJours(5) })!] });
      const log = applyContraction(c, 'infection-de-test', false, auxDes(seq([]), catalogue), 0, undefined, catalogue);
      expect(c.diseases!).toHaveLength(1);
      expect(log).toHaveLength(0);
    });
  });
});

// ── Maladies transmises par l'eau (MSRC 53-56, Mort sur le Reik Compagnon) ──────────────────────────
import { testStatePenalty, combatTestPenalty } from './porteeDUnTest';
import { passiveMods } from './trauma';

const fullSick = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'p', label: 'Cobaye', camp: 'groupe',
  characteristics: { endurance: 40, agilite: 40, sociabilite: 35 },
  wounds: blessuresDeBase(12), items: [], diseases: [],
  ...over,
});

const activeDisease = (symptomId: string, extra: Partial<import('./disease').Disease> = {}) => ({
  id: `dz-${symptomId}`, phase: 'active' as const, symptoms: [{ symptom: symptomId }],
  minutesLeft: 40 * MINUTES_PER_DAY, durationMinutes: 40 * MINUTES_PER_DAY, ...extra,
});

describe('MSRC 53-56 — Crampes abdominales : pénalité GLOBALE de Test (testMod, pas charMod)', () => {
  it('−20 à TOUS les Tests via testMod global (sans fausser les stats dérivées)', () => {
    const c = fullSick({ diseases: [activeDisease('crampes-abdominales')] });
    // Le passif est un testMod global : consommé par testStatePenalty/combatTestPenalty, JAMAIS un charMod.
    expect(diseasePassiveOps(c, catalogue)).toEqual([{ op: { op: 'testMod', amount: -20 }, kind: 'maladie', src: { category: 'symptoms', id: 'crampes-abdominales' } }]);
    expect(testStatePenalty(c, undefined, undefined, catalogue)).toBe(-20);
    // La Caractéristique de BASE n'est PAS touchée (≠ charMod) → stats dérivées intactes.
    expect(c.characteristics.force).toBe(30);
    // Aucun charMod émis par la maladie (pool non-cumul de caractéristiques vide).
    expect(passiveMods(c, catalogue).filter((m) => m.op.op === 'charMod')).toEqual([]);
  });
});

describe('Corpus MSRC 53-56 — passage du symptôme vers les Tests de combat', () => {
  it('le modificateur global des Crampes abdominales atteint le combat', () => {
    const c = fullSick({ diseases: [activeDisease('crampes-abdominales')] });
    expect(combatTestPenalty(c)).toBe(-20);
  });
});

describe('MSRC 55 — Vers de carie : phase active PERSISTANTE (dégénérescence quotidienne jusqu’à la Mort, l.90-103)', () => {
  it('la durée d’une semaine finie, le cycle continue à dégénérer à partir de J+8', () => {
    const c = fullSick({ diseases: [contracter('vers-de-test', seq([]), { incubation: 'instant' })!] });
    expect(c.diseases![0].durationMinutes).toBe(8 * MINUTES_PER_DAY); // MSRC 55 l.25
    const steps: { kind: string }[] = [];
    const defer = (s: { kind: string }) => steps.push(s);
    for (let d = 0; d < 7; d++) avancer(c, MINUTES_PER_DAY, seq([]), defer);
    expect(steps.filter((s) => s.kind === 'maladie-test-quotidien')).toHaveLength(0);
    for (let d = 0; d < 5; d++) avancer(c, MINUTES_PER_DAY, seq([]), defer);
    expect(c.diseases?.length).toBe(1); // TOUJOURS active (persistentActive — pas de guérison à l'épuisement de la Durée)
    expect(steps.filter((s) => s.kind === 'maladie-test-quotidien')).toHaveLength(5);
  });

  it('rollTable du symptôme (échec + DR négatif) : Initiative rongée … jusqu’à la Mort', () => {
    const c = fullSick({ diseases: [contracter('vers-de-test', seq([]), { incubation: 'instant' })!] });
    const steps: Parameters<UpkeepDeferTest>[0][] = [];
    const defer: UpkeepDeferTest = (s) => steps.push(s);
    for (let d = 0; d < 8; d++) avancer(c, MINUTES_PER_DAY, seq([]), defer);
    const table = steps.map((s) => s.meta?.opsEchec).find((o) => o?.[0]?.op === 'rollTable')!;
    const dead = fullSick();
    opsAuxDes(dead, table, { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(-3), catalogue }, deFixe(10)); // d10=10 + |DR −3| = 13 → Mort
    expect(dead.dead).toBe(true);
    const dizzy = fullSick();
    opsAuxDes(dizzy, table, { auteurId: null, idNeuf: idsDeTest, issue: issueDeMarge(0), catalogue }, desEnSuite([1, 6])); // 1-2 → −1d10 Initiative
    expect(dizzy.characteristics.initiative).toBe(24);
  });
});

describe('MSRC 55 — Vers du Reik : −10 Soc GATÉ visibilité (l.140) + éclatement au 7ᵉ jour', () => {
  it('la Localisation de la cloque part à la porte au premier jour actif, sans un dé du moteur', () => {
    const { specs, defer } = porteEntretien();
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: enJours(1) })!] });
    avancer(c, MINUTES_PER_DAY, seq([]), defer);
    avancer(c, 2 * MINUTES_PER_DAY, seq([]), defer);
    expect(specs.filter((s) => s.kind === 'localisation-de-maladie').map(({ tirage, meta }) => ({ tirage, meta })))
      .toEqual([{ tirage: { forme: 'humanoide' }, meta: { diseaseName: 'ver-localise-de-test' } }]);
    expect(c.diseases![0].localisation).toBeUndefined();
  });

  it.each([
    ['tete', true],
    ['corps', false],
  ] as const)('−5 Agilité toujours ; −10 Sociabilité à la Localisation %s : %s (visible)', (loc, visible) => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: 'instant' })!] });
    localiserLaMaladie(c, 'ver-localise-de-test', loc, catalogue);
    const ops = diseasePassiveOps(c, catalogue).map((m) => m.op);
    expect(ops).toContainEqual({ op: 'testMod', amount: -5, characteristic: 'agilite' });
    expect(ops.some((o) => o.op === 'testMod' && o.characteristic === 'sociabilite')).toBe(visible);
  });

  it('éclatement au 7ᵉ jour actif (inconditionnel) : 1 Blessure + État Sonné', () => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: 'instant' })!] });
    for (let d = 0; d < 6; d++) avancer(c, MINUTES_PER_DAY, seq([]), ignore);
    expect(c.wounds.current).toBe(12);
    avancer(c, MINUTES_PER_DAY, seq([]), ignore); // 7ᵉ jour actif → cloque éclate
    expect(c.wounds.current).toBe(11);
    expect(c.conditions.find((x) => x.id === 'sonne')?.value).toBe(1);
  });

  it('éclatement à 1 PB : la perte réelle, puis l’État À Terre de 0 PB (MSRC 55 l.76 ; LDB 18 l.15)', () => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: 'instant' })!] });
    for (let d = 0; d < 6; d++) avancer(c, MINUTES_PER_DAY, seq([]), ignore);
    poserLesBlessures(c, { ...c.wounds, current: 1 });
    const faits = faitsDe(avancer(c, MINUTES_PER_DAY, seq([]), ignore)).filter((f) => f.genre === 'blessures' || f.genre === 'etat');
    expect(faits.slice(0, 2)).toEqual([
      { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -1, mitigation: 'sans' },
      { genre: 'etat', cible: c.id, camp: campOf(c), id: 'a-terre', valeur: 1 },
    ]);
    expect(c.wounds.current).toBe(0);
  });
});

// ── Corrections coordinateur : permanence des Traits de table (MSRC 55 l.40) + rampe d'incubation (MSRC 55 l.64) ──
import { dropExpiredGrantedTraits } from './grantedTraits';
import { deFixe, desDuTest, desEnSuite } from './dice.testkit';
import { opsAuxDes } from './opsAuxDes.testkit';
import { poserLesBlessures } from './characteristics';
import { COND } from './etatsNommes';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

describe('MSRC 55 — Vers de carie : Traits de table PERMANENTS (MSRC 55 l.40)', () => {
  it('grantTrait SANS durée = effet permanent → survit à la guérison + à un balayage d’effets expirés', () => {
    const c = fullSick();
    applyOps(c, [{ op: 'grantTrait', trait: { id: 'nerveux' } }], { auteurId: null, idNeuf: idsDeTest, catalogue }); // rangée 9 de la table
    expect((c.traits ?? []).some((t) => t.id === 'nerveux')).toBe(true);
    const eff = (c.activeEffects ?? []).find((e) => e.grantedTrait?.id === 'nerveux');
    expect(eff?.duration.scale).toBe('permanent'); // ni horloge ni Rounds → jamais purgé (MSRC 55 l.40)
    c.diseases = []; // la maladie se termine…
    dropExpiredGrantedTraits(c, []); // …aucun effet EXPIRÉ → le Trait demeure
    expect((c.traits ?? []).some((t) => t.id === 'nerveux')).toBe(true);
  });
});

describe('MSRC 55 — Vers du Reik : rampe −5/30j sur TOUTE l’infection + décroissance −1/j après la fin (MSRC 55 l.72)', () => {
  it('rampe pendant l’incubation (0 → −5 à 30 j → −10 à 60 j)', () => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: enJours(200), duration: enJours(7) })!] });
    expect(c.diseases![0].phase).toBe('incubation');
    expect(diseaseTestModLines(c, 'grande-peste-de-test', catalogue).mods.reduce((n, l) => n + l.value, 0)).toBe(0); // < 30 j : aucune tranche complète
    avancer(c, 30 * MINUTES_PER_DAY, seq([]), ignore);
    expect(diseaseTestModLines(c, 'grande-peste-de-test', catalogue).mods.reduce((n, l) => n + l.value, 0)).toBe(-5); // 1 période
    avancer(c, 30 * MINUTES_PER_DAY, seq([]), ignore);
    expect(diseaseTestModLines(c, 'grande-peste-de-test', catalogue).mods.reduce((n, l) => n + l.value, 0)).toBe(-10); // 2 périodes
  });

  it('la rampe NE tombe PAS à 0 en phase active (scope = infection, pas incubation seule)', () => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: 'instant', duration: enJours(7) })!] });
    c.diseases![0].infectedMinutes = 60 * MINUTES_PER_DAY; // 2 périodes accumulées, DÉJÀ en phase active
    expect(c.diseases![0].phase).toBe('active');
    expect(diseaseTestModLines(c, 'grande-peste-de-test', catalogue).mods.reduce((n, l) => n + l.value, 0)).toBe(-10);
  });

  it('décroissance résiduelle −1/jour jusqu’à 0 après la mort du ver', () => {
    const c = fullSick({ diseases: [contracter('ver-localise-de-test', seq([]), { incubation: 'instant', duration: enJours(7) })!] });
    c.diseases![0].infectedMinutes = 60 * MINUTES_PER_DAY; // 2 périodes déjà courues
    avancer(c, 7 * MINUTES_PER_DAY, seq([]), ignore); // épuise la durée active → guérison → résidu figé
    expect(c.diseases?.length ?? 0).toBe(0);
    expect(c.residualDiseaseTestMod).toBe(10); // 2 × 5, survit à la mort du ver
    const passer = (jours: number) => { for (let k = 0; k < jours; k++) vivreUnJour(c, auxDes(seq([]), catalogue), ignore, false, undefined, catalogue); };
    passer(3); // −1/jour × 3
    expect(c.residualDiseaseTestMod).toBe(7);
    passer(7); // −7 → 0 → nettoyé
    expect(c.residualDiseaseTestMod).toBeUndefined();
  });
});

describe('survivant et protection datée (CRB 039 l.29, l.201 ; LDB 09 l.265)', () => {
  const survivant = (over: Partial<Combatant> = {}) => sick({ maladiesSurvecues: ['peste-du-banc'], ...over });
  it('le survivant qui ne la porte pas jette sa Contraction avec l’Avantage de la maladie, sans immunité', () => {
    const avantage = { label: 'peste-du-banc', famille: 'jet', sens: 'avantage', cause: 'maladies/peste-du-banc', ref: { category: 'maladies', id: 'peste-du-banc' } };
    expect([
      diseaseTestModLines(survivant(), 'peste-du-banc', catalogue).sources,
      diseaseTestModLines(sick(), 'peste-du-banc', catalogue).sources,
      contractionSansObjet(survivant(), 'peste-du-banc', catalogue),
    ]).toEqual([[avantage], [], null]);
  });
  it('sa Contraction réussie le jour 3 le protège ce jour-là, et non le jour 4', () => {
    const c = survivant();
    applyContraction(c, 'peste-du-banc', true, auxDes(desDuTest, catalogue), 3, undefined, catalogue);
    expect([expositionSansObjet(c, 'peste-du-banc', 3, catalogue), expositionSansObjet(c, 'peste-du-banc', 4, catalogue)])
      .toEqual([{ op: 'contractDisease', maladie: 'peste-du-banc', cause: 'protege' }, null]);
  });
});

describe('fin d’un symptôme à Test de fin (LDB 20 l.157 ; CRB 039 l.197)', () => {
  it('la guérison naturelle diffère, le même jour, le Test de fin du seul symptôme qui le déclare', () => {
    const c = sick({ diseases: [contracter('pustules-du-banc', desDuTest, { incubation: 'instant', duration: enJours(1) })!] });
    const { specs, defer } = porteEntretien();
    vivreUnJour(c, auxDes(desDuTest, catalogue), defer, false, undefined, catalogue);
    expect([specs.map((r) => [r.kind, r.meta, r.test, r.difficulty]), c.finsDeSymptome]).toEqual([
      [['maladie-fin-de-symptome', { source: { kind: 'maladie', id: 'pustules-du-banc' }, symptom: 'cicatrisant' }, { skill: resistance }, 'accessible']],
      undefined,
    ]);
  });
});
