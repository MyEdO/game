import { enJours, auxDes, avecSesTemps, maladieAuxDes, tickDisease, vivreUnJour } from './maladie.testkit';
import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant, UpkeepDeferTest } from './types';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import type { RNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import { contractDisease, contractDiseaseOnce, aggravateDiseaseSymptom, diseaseDefs } from './disease';
import { applyOps } from './ops';
import { syncDerivedConditions } from './conditions';
import { spellOps } from './flowCore';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { desDuTest, desEnSuite } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { REGLES_DES_FLUX, catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { faitsDe, type Applique } from './faits';
import { nomDe } from './nom';
import { campOf } from './relations';

const vide = catalogueDeTest({});
const symptome = (id: string) => idDeFixtureSousCatalogue('symptome', id, undefined, vide);
const pneumonie = idDeFixtureSousCatalogue('maladie', 'pneumonie-de-test', undefined, vide);
const resistance = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const extenue = idDeFixtureSousCatalogue('etat', 'extenue', undefined, vide);
const edoc = { book: 'ennemi-dans-l-ombre-compagnon', page: 33 };
const ldb = { book: 'livre-de-base', page: 189 };
const rhume: NonNullable<LivreDeTest['maladies.json']>[number] = {
  id: 'rhume-de-test', type: 'maladies', label: 'Rhume commun', source: edoc,
  contractDifficulty: 'intermediaire',
  incubation: { dice: { n: 4, sides: 10, plus: 20 }, unite: 'hours' },
  duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
  symptoms: [{ symptom: symptome('touxEternuements') }, { symptom: symptome('malaise') }],
  mutation: { afterDays: 14, into: pneumonie },
  reExposition: { prolonge: { dice: { n: 1, sides: 10 }, unite: 'days' } },
};
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'maladies.json': [
    rhume,
    {
      id: pneumonie, type: 'maladies', label: 'Pneumonie', source: edoc, contractDifficulty: 'intermediaire',
      incubation: { dice: { n: 0, sides: 0 }, unite: 'hours' },
      duration: { dice: { n: 3, sides: 10 }, unite: 'days' },
      symptoms: [...rhume.symptoms, { symptom: symptome('fievre') }],
      dailyTest: {
        symptom: symptome('fievre'),
        test: {
          kind: 'test', test: { skill: { id: resistance }, difficulty: 'intermediaire' },
          reussite: { kind: 'sequence', etapes: [] },
          echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{
            op: 'aggravateSymptom', disease: { id: pneumonie }, symptom: { id: symptome('fievre') }, gravite: 'grave',
            sinon: [{ op: 'grantSymptom', disease: { id: pneumonie }, symptom: { id: symptome('toxine') } }],
          }] } },
        },
      },
    },
  ],
  'symptoms.json': [
    { type: 'symptoms', id: 'fievre', label: 'Fièvre', source: ldb },
    { type: 'symptoms', id: 'malaise', label: 'Malaise', source: ldb, passive: [
      { op: 'condition', id: { id: extenue }, resolveWindow: 'none' },
    ] },
    { type: 'symptoms', id: 'touxEternuements', label: 'Toux et éternuements', source: ldb },
    { type: 'symptoms', id: 'toxine', label: 'Toxine', source: { ...ldb, page: 190 } },
  ],
  'etats.json': [
    { type: 'etats', id: extenue, label: 'Exténué', marqueCouleur: '#6a6a90', source: { ...ldb, page: 169 } },
  ],
});

/** La porte, quand le Test différé n'est pas le sujet du test. */const ignore: UpkeepDeferTest = () => {};

/** RNG scripté : renvoie les valeurs dans l'ordre. */
function seq(values: number[]): RNG {
  return desEnSuite(values);
}

const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Malade', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    diseases: [],
    ...p,
  }) as Combatant);

const symptomIds = (c: Combatant) => c.diseases![0].symptoms.map((s) => s.symptom).sort();
const fievre = (c: Combatant) => c.diseases!.find((d) => d.id === 'pneumonie-de-test')!.symptoms.find((s) => s.symptom === 'fievre')!;

describe('Rhume commun → Pneumonie : la mue à 14 jours (EDOC 052 l.73)', () => {
  it('14 jours de symptômes : le rhume tient encore ; le 15ᵉ : il se transforme en pneumonie', () => {
    const c = hero({ diseases: [contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(40) }, cat)!] });
    // Le rhume ne porte aucun Test de cycle (Toux et éternuements / Malaise n'ont pas d'`onTick`) : rien n'est tiré.
    tickDisease(c, 14 * MINUTES_PER_DAY, auxDes(seq([]), cat), ignore, undefined, cat);
    expect(c.diseases!.map((d) => d.id)).toEqual(['rhume-de-test']);
    expect(c.diseases![0].activeDaysElapsed).toBe(14);

    // 15ᵉ jour : la durée de la PNEUMONIE contractée est 3d10 → 4+4+4 = 12 jours.
    const log = tickDisease(c, MINUTES_PER_DAY, auxDes(seq([4, 4, 4]), cat), ignore, undefined, cat);
    expect(c.diseases!.map((d) => d.id)).toEqual(['pneumonie-de-test']);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie'), 'la mue, puis la contraction').toEqual([
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'rhume-de-test', issue: 'muee', vers: 'pneumonie-de-test', valeur: 1 },
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'pneumonie-de-test', issue: 'contractee', valeur: 1 },
    ]);
  });

  it('la pneumonie née de la mue démarre ACTIVE avec ses symptômes RAW (EDOC 052 l.51-53)', () => {
    const c = hero({ diseases: [contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(40) }, cat)!] });
    tickDisease(c, 15 * MINUTES_PER_DAY, auxDes(seq([4, 4, 4]), cat), ignore, undefined, cat);
    const pn = c.diseases![0];
    expect(pn.phase).toBe('active');
    expect(pn.minutesLeft, 'née à minuit, elle a vécu jusqu’à midi').toBe(12 * MINUTES_PER_DAY - MINUTES_PER_DAY / 2);
    expect(pn.symptoms.map((s) => s.symptom).sort()).toEqual(['fievre', 'malaise', 'touxEternuements']);
  });

  it('la mue est portée par la DONNÉE (aucun id de maladie codé dans le moteur)', () => {
    const sansMue = catalogueDeTest({
      ...bibliothequeDe(cat),
      'maladies.json': cat['maladies.json']!.map((m) => m.id === rhume.id ? { ...rhume, mutation: undefined } : m),
    });
    const c = hero({ diseases: [contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(40) }, sansMue)!] });
    tickDisease(c, 15 * MINUTES_PER_DAY, auxDes(seq([]), sansMue), ignore, undefined, sansMue);
    expect(c.diseases!.map((d) => d.id)).toEqual(['rhume-de-test']);
  });
});

describe('Pneumonie : le Test de Résistance quotidien (EDOC 052 l.55-59)', () => {
  it('échec → le symptôme Fièvre devient Grave ; nouvel échec (Fièvre Grave en vigueur) → symptôme Toxine', () => {
    // incubation « Instantanée » (EDOC 052 l.51) → phase active d'emblée ; durée 3d10 → 5+5+5 = 15 jours.
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    expect(c.diseases![0].phase).toBe('active');

    // Le Test part à la porte ; l'issue est INJECTÉE (échec), la conséquence passe par l'applier.
    const jour = (success: boolean) => {
      const { specs, defer } = porteEntretien();
      tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), cat), defer, undefined, cat);
      for (const s of specs) applique(c, s, { success }, desDuTest, cat);
    };
    jour(false);
    expect(fievre(c).gravite).toBe('grave');
    expect(symptomIds(c)).toEqual(['fievre', 'malaise', 'touxEternuements']); // pas encore de Toxine

    jour(false);
    expect(symptomIds(c)).toEqual(['fievre', 'malaise', 'touxEternuements', 'toxine']);
  });

  it('réussite → rien ne s’aggrave (la Fièvre reste au palier de base)', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), cat), defer, undefined, cat);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, cat); // issue INJECTÉE : réussite
    expect(fievre(c).gravite).toBeUndefined();
    expect(symptomIds(c)).toEqual(['fievre', 'malaise', 'touxEternuements']);
  });

  it('l’aggravation ne touche QUE l’instance portée (le catalogue partagé reste intact)', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), cat), defer, undefined, cat);
    for (const s of specs) applique(c, s, { success: false }, desDuTest, cat);
    expect(fievre(c).gravite).toBe('grave');
    expect(diseaseDefs(cat)['pneumonie-de-test'].symptoms.find((s) => s.symptom === 'fievre')!.gravite).toBeUndefined();
  });
});

describe('Pneumonie : le Test quotidien passe par le canal INFLUENÇABLE de l’entretien', () => {
  it('tickDisease(defer) : le Test est DIFFÉRÉ en étape `maladie-test-quotidien` et n’est PAS roulé', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const { specs, defer } = porteEntretien();
    // seq([]) : un seul jet tiré renverrait `undefined` — le moteur ne DOIT rien rouler.
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), cat), defer, undefined, cat);
    expect(specs.map((s) => s.kind)).toEqual(['maladie-test-quotidien']);
    expect(specs[0].difficulty).toBe('intermediaire');
    expect(specs[0].test, 'EDOC 052 l.55 — « Test de Résistance Intermédiaire (+0) »').toEqual({ skill: { id: 'resistance' } });
    expect(specs[0].base, 'aucune valeur maison : la porte la calcule').toBeUndefined();
    expect(specs[0].meta?.source).toEqual({ kind: 'maladie', id: 'pneumonie-de-test' });
    expect(specs[0].meta?.symptom, 'l’étape NOMME le symptôme mis en jeu').toBe('fievre');
    expect(fievre(c).gravite, 'rien n’est pré-résolu').toBeUndefined();
  });

  it('vivreUnJour(defer) : la même étape remonte depuis l’entretien quotidien', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const { specs, defer } = porteEntretien();
    vivreUnJour(c, auxDes(seq([]), cat), defer, undefined, undefined, cat);
    expect(specs.map((s) => s.kind)).toEqual(['maladie-test-quotidien']);
  });

  it('l’applicateur de l’étape (applyOps sur `onFail`) produit la MÊME échelle d’aggravation', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const onFail = spellOps(diseaseDefs(cat)['pneumonie-de-test'].dailyTest!.test.echec, 'target');
    applyOps(c, onFail, { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect(fievre(c).gravite).toBe('grave');
    applyOps(c, onFail, { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect(symptomIds(c)).toContain('toxine');
  });
});

describe('`aggravateSymptom` : TROIS issues distinctes, jamais un booléen (EDOC 052 l.55-59)', () => {
  const onFail = () => spellOps(diseaseDefs(cat)['pneumonie-de-test'].dailyTest!.test.echec, 'target');
  const fievreGrave = { op: 'aggravateSymptom', disease: { id: pneumonie }, symptom: { id: symptome('fievre') }, gravite: 'grave' } as const;
  /** L'issue de l'aggravation de la Fièvre en Grave sur `c`, et ce qu'elle a dit. */
  const aggraver = (c: Combatant): [string, Applique] => {
    const a: Applique = [];
    return [aggravateDiseaseSymptom(c, fievreGrave, undefined, a), a];
  };

  it('symptôme présent, PAS encore à cette sévérité → `bouge`, dit par l’op appliquée (et rien de l’échelon suivant)', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    expect(aggraver(c)).toEqual(['bouge', [{ sorte: 'fait', nom: nomDe(c), fait: { genre: 'effet', cible: c.id, camp: campOf(c), op: fievreGrave, valeur: 1 } }]]);
    expect(symptomIds(c)).not.toContain('toxine');
  });

  it('symptôme DÉJÀ à cette sévérité → `deja` : c’est CE cas, et lui seul, qui ouvre l’échelon suivant', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    applyOps(c, onFail(), { auteurId: null, idNeuf: idsDeTest, catalogue: cat }); // Fièvre → Grave
    expect(aggraver(c), 'rien ne bouge, rien ne se dit').toEqual(['deja', []]);
    applyOps(c, onFail(), { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect(symptomIds(c)).toContain('toxine');
  });

  it('symptôme ABSENT → `absent` : l’échelon `otherwise` ne s’ouvre PAS (le Toxine ne tombe pas)', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', seq([5, 5, 5]), undefined, cat)!] });
    const dz = c.diseases![0];
    dz.symptoms = dz.symptoms.filter((s) => s.symptom !== 'fievre'); // aucune Fièvre portée
    expect(aggraver(c)).toEqual(['absent', []]);
    // L'État *Exténué* que le Malaise PORTE (LDB 20 l.182) est posé d'avance : il n'appartient pas à
    // la chaîne d'aggravation, et ce test-ci ne juge QU'elle.
    syncDerivedConditions(c, cat);
    const log = applyOps(c, onFail(), { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect(symptomIds(c), 'sans Fièvre, la chaîne ne descend pas jusqu’à Toxine').not.toContain('toxine');
    expect(log, 'rien à journaliser non plus').toEqual([]);
  });

  it('maladie non portée → `absent` (même verdict, même silence)', () => {
    const c = hero({ diseases: [] });
    expect(aggraver(c)).toEqual(['absent', []]);
  });
});

describe('FK des ops de symptôme : une coquille est REFUSÉE AU PARSE (#674 M1)', () => {
  const op = (patch: Record<string, unknown>) =>
    parserSousCatalogue(gameOpSchema, { op: 'aggravateSymptom', disease: { id: 'pneumonie-de-test' }, symptom: { id: 'fievre' }, gravite: 'grave', ...patch }, cat);

  it('la forme JUSTE passe', () => {
    expect(op({}).success).toBe(true);
  });

  it('`symptom.id` coquillé → refusé (la chaîne ne peut plus tomber en silence sur l’échelon suivant)', () => {
    expect(op({ symptom: { id: 'fievr' } }).success).toBe(false);
  });

  it('`disease.id` coquillé → refusé', () => {
    expect(op({ disease: { id: 'pneumoni' } }).success).toBe(false);
  });

  it('`grantSymptom` porte les MÊMES deux clés étrangères', () => {
    expect(parserSousCatalogue(gameOpSchema, { op: 'grantSymptom', disease: { id: 'pneumonie-de-test' }, symptom: { id: 'toxine' } }, cat).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'grantSymptom', disease: { id: 'pneumonie-de-test' }, symptom: { id: 'toxin' } }, cat).success).toBe(false);
    expect(parserSousCatalogue(gameOpSchema, { op: 'grantSymptom', disease: { id: 'pneumoni' }, symptom: { id: 'toxine' } }, cat).success).toBe(false);
  });
});

describe('MUE vers une maladie DÉJÀ portée : le journal ne ment pas (#674 R2)', () => {
  it('pneumonie déjà contractée → la mue seule, sans seconde contraction, et le rhume cède la place', () => {
    const c = hero({
      diseases: [
        contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(40) }, cat)!,
        maladieAuxDes('pneumonie-de-test', seq([]), { duration: enJours(60) }, cat)!,
      ],
    });
    // Aucun jet n'est roulé par le moteur (ils partent à la porte) : seule la MUE du 15ᵉ jour bouge la liste.
    const log = tickDisease(c, 15 * MINUTES_PER_DAY, auxDes(seq([]), cat), ignore, undefined, cat);
    expect(c.diseases!.map((d) => d.id), 'le rhume disparaît (la mue a bien eu lieu)').toEqual(['pneumonie-de-test']);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie'), 'la mue, aucune 2ᵉ pneumonie').toEqual([
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'rhume-de-test', issue: 'muee', vers: 'pneumonie-de-test', valeur: 1 },
    ]);
  });
});

describe('MUE vers une maladie dont le porteur est immunisé (LDB 20 l.123)', () => {
  it('le rhume part sans se dire changé en pneumonie', () => {
    const immunisant = catalogueDeTest({ 'reglesOptionnelles.json': REGLES_DES_FLUX, 'maladies.json': cat['maladies.json'].map((m) => (m.id === pneumonie ? { ...m, apresGuerison: 'immunite' as const } : m)) });
    const c = hero({ maladiesSurvecues: ['pneumonie-de-test'], diseases: [contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(40) }, immunisant)!] });
    const log = tickDisease(c, 15 * MINUTES_PER_DAY, auxDes(seq([]), immunisant), ignore, undefined, immunisant);
    expect(c.diseases).toEqual([]);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([{ genre: 'maladie', cible: c.id, camp: campOf(c), id: 'rhume-de-test', issue: 'guerie', valeur: -1 }]);
  });
});

describe('RÉ-EXPOSITION : la prolongation est portée par la DONNÉE (`reExposition`, EDOC 052 l.73)', () => {
  it('porteur d’une maladie qui porte `reExposition` → durée prolongée du temps authoré, dite par sa Durée allongée', () => {
    const dz = contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(5) }, cat)!;
    dz.phase = 'active';
    dz.minutesLeft = dz.durationMinutes;
    const c = hero({ diseases: [dz] });
    const log = avecSesTemps(seq([7]), cat, (ouvrir) => contractDiseaseOnce(c, 'rhume-de-test', ouvrir, undefined, cat)); // 1d10 → 7 jours
    expect(c.diseases!.length, 'aucune 2ᵉ instance contractée').toBe(1);
    expect(dz.durationMinutes).toBe((5 + 7) * MINUTES_PER_DAY);
    expect(dz.minutesLeft).toBe((5 + 7) * MINUTES_PER_DAY);
    expect(log).toEqual([expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'dureeDeMaladie', cible: c.id, id: 'rhume-de-test', valeur: 7 }) })]);
  });

  it('porteur d’une maladie SANS `reExposition` → rien (aucune prolongation inventée)', () => {
    expect(diseaseDefs(cat)['pneumonie-de-test'].reExposition, 'la pneumonie n’en porte pas').toBeUndefined();
    const dz = contractDisease('pneumonie-de-test', { incubation: 'instant', duration: enJours(5) }, cat)!;
    const c = hero({ diseases: [dz] });
    expect(contractDiseaseOnce(c, 'pneumonie-de-test', auxDes(seq([7]), cat), undefined, cat)).toEqual([]);
    expect(dz.durationMinutes).toBe(5 * MINUTES_PER_DAY);
  });

  it('`contraction: false` : un héros SAIN ne contracte rien, la ré-exposition d’un porteur agit quand même', () => {
    const sain = hero({ diseases: [] });
    expect(contractDiseaseOnce(sain, 'rhume-de-test', auxDes(seq([7]), cat), { contraction: false }, cat)).toEqual([]);
    expect(sain.diseases!.length).toBe(0);
    const dz = contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(5) }, cat)!;
    const porteur = hero({ diseases: [dz] });
    expect(avecSesTemps(seq([3]), cat, (ouvrir) => contractDiseaseOnce(porteur, 'rhume-de-test', ouvrir, { contraction: false }, cat)).length).toBe(1);
    expect(dz.durationMinutes).toBe((5 + 3) * MINUTES_PER_DAY);
  });
});
