/**
 * Remèdes du commerce : UNE entité Remède (Symptôme) dont la spécialisation choisit le symptôme soigné, son groupe fixant le
 * prix et la Difficulté du Test qui le fait agir ; une Dose par symptôme et par jour ; trois remèdes au choix en dotation.
 * Catalogue de fixture au cœur 5e. CRB 039 l.205-215 ; CRB 097 l.15-17, l.37 ; CRB 018 l.1385
 */
import { describe, expect, it } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { adresseDeCreation } from './adresseDeCreation';
import { cleDeDose, consommableDe, doseDejaPrise, prendreLaDose, usageDe } from './consumables';
import { desDuTest } from './dice.testkit';
import { avecLArgument } from './marcheDuFlux';
import { type Flow } from './flowCore';
import { inventaireTire } from './inventaire.testkit';
import { prixListeDeLObjet } from './items/inventaire';
import { trappingDuCatalogue } from './items/naissance';
import { sujetDeLObjet } from './remedesDuCommerce';
import { emplacementsDeDotation, resolveTrappingChoices, valeursDeLEmplacement } from './trappingChoices';

const CRB = { book: 'livre-coeur-5e-de-test', page: 182 } as const;
const vide = catalogueDeTest({});
const REMEDE = idDeFixtureSousCatalogue('trapping', 'remede-de-test', undefined, vide);
const HERBORISTE = idDeFixtureSousCatalogue('career', 'herboriste-de-test', undefined, vide);
const HORS_GROUPE = idDeFixtureSousCatalogue('trapping', 'objet-hors-groupe', undefined, vide);
const LEGER = 'groupe-leger';
const LOURD = 'groupe-lourd';
const FIEVRE = idDeFixtureSousCatalogue('symptome', 'fievre-de-test', undefined, vide);
const MALAISE = idDeFixtureSousCatalogue('symptome', 'malaise-de-test', undefined, vide);
const sansGroupe = { type: 'symptoms', id: 'quinte-de-test', label: 'Quinte de test', source: CRB } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const remede: Objet = {
  id: REMEDE, type: 'trappings', label: 'Remède de test', accord: 'masculin', categorie: 'trapping', subType: null,
  qualities: [], availability: 'commune', price: null, source: CRB, specsSource: 'remedes', dose: 'jour',
  consumable: {
    kind: 'test', test: { skill: { id: 'resistance' }, argDifficulty: true },
    reussite: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'suppressSymptom', symptom: { id: '$arg' } }] } },
    echec: { kind: 'sequence', etapes: [] },
  },
};

const livre = (coeur: '4e' | '5e'): Catalogue => catalogueDeTest({
  coeur,
  'books.json': [
    { id: 'livre-coeur-4e-de-test', type: 'books', label: 'Cœur 4e de test', abbr: 'C4T', langue: 'VF', folder: null, coeur: '4e' },
    { id: 'livre-coeur-5e-de-test', type: 'books', label: 'Cœur 5e de test', abbr: 'C5T', langue: 'VO', folder: null, coeur: '5e' },
  ],
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', specs: [], source: CRB }],
  'regles.json': [{
    id: 'remedes-du-commerce', type: 'regles', label: 'Remèdes de test', desc: 'Remèdes de fixture.', source: CRB,
    groupesDeSymptomes: [
      { id: LEGER, symptomes: [MALAISE], objets: [{ id: REMEDE, price: { gold: 0, silver: 2, brass: 0 }, difficulty: 'accessible' }] },
      { id: LOURD, symptomes: [FIEVRE], objets: [{ id: REMEDE, price: { gold: 0, silver: 3, brass: 0 }, difficulty: 'complexe' }] },
    ],
  }],
  'symptoms.json': [
    { type: 'symptoms', id: MALAISE, label: 'Malaise de test', source: CRB },
    { type: 'symptoms', id: FIEVRE, label: 'Fièvre de test', source: CRB },
    sansGroupe,
  ],
  'trappings.json': [remede],
  'careers.json': [{ id: HERBORISTE, type: 'careers', label: 'Herboriste de test', class: { id: idDeFixtureSousCatalogue('classe', 'classe-de-test', undefined, vide) }, source: CRB }],
  'careerLevels.json': [{
    id: 'herboriste-de-test-1', type: 'careerLevels', label: 'Cueilleur de test', carriere: { id: HERBORISTE }, niveau: 1,
    skills: [], talents: [], characteristics: [], statut: { tier: 'bronze', standing: 2 }, source: CRB,
    trappings: [{ id: REMEDE, choix: true }, { id: REMEDE, choix: true }],
  }],
});
const cat5e = livre('5e');
const cat4e = livre('4e');
const fiche = (cat: Catalogue) => (id: string) => entreeDe('trappings', id, cat);
const testDe = (flow: Flow | undefined) => (flow?.kind === 'test' ? flow : undefined);
const opsDeLaReussite = (flow: Flow | undefined) => {
  const r = testDe(flow)?.reussite;
  return r?.kind === 'effet' && r.effet.type === 'ops' ? r.effet.ops : undefined;
};

describe('avecLArgument : l’argument d’une instance dans ses gabarits', () => {
  it('pose le symptôme de l’argument et la Difficulté résolue ; sans argument, l’op au gabarit s’omet', () => {
    const flow = usageDe(entreeDe('trappings', REMEDE, cat5e), trappingDuCatalogue(cat5e))!.consumable;
    const pose = avecLArgument(flow, { arg: FIEVRE, difficulty: 'complexe' });
    expect(testDe(pose)?.test).toMatchObject({ skill: { id: 'resistance' }, difficulty: 'complexe' });
    expect(opsDeLaReussite(pose)).toEqual([{ op: 'suppressSymptom', symptom: { id: FIEVRE } }]);
    expect(opsDeLaReussite(avecLArgument(flow, {}))).toEqual([]);
  });
});

describe('le remède au symptôme de sa spécialisation (CRB 097 l.37 ; CRB 039 l.207-215)', () => {
  it('chaque spécialisation joue son Test à la Difficulté de son groupe et suspend son symptôme', () => {
    const lourd = consommableDe({ trappingId: REMEDE, spec: FIEVRE }, fiche(cat5e), cat5e);
    const leger = consommableDe({ trappingId: REMEDE, spec: MALAISE }, fiche(cat5e), cat5e);
    expect([testDe(lourd)?.test.difficulty, testDe(leger)?.test.difficulty]).toEqual(['complexe', 'accessible']);
    expect(opsDeLaReussite(lourd)).toEqual([{ op: 'suppressSymptom', symptom: { id: FIEVRE } }]);
    expect(opsDeLaReussite(leger)).toEqual([{ op: 'suppressSymptom', symptom: { id: MALAISE } }]);
  });

  it('le sujet n’est fixé que par un symptôme groupé sous une règle offerte', () => {
    const t = entreeDe('trappings', REMEDE, cat5e);
    expect(sujetDeLObjet(t, FIEVRE, cat5e)?.difficulty).toBe('complexe');
    expect(sujetDeLObjet({ id: HORS_GROUPE }, FIEVRE, cat5e)).toBeUndefined();
    expect(sujetDeLObjet(t, sansGroupe.id, cat5e)).toBeUndefined();
    expect(sujetDeLObjet(t, undefined, cat5e)).toBeUndefined();
    expect(sujetDeLObjet(entreeDe('trappings', REMEDE, cat4e), FIEVRE, cat4e)).toBeUndefined();
  });
});

describe('le prix du remède suit le groupe de son symptôme (CRB 097 l.15-17)', () => {
  it('deux spécialisations, deux prix ; sans spécialisation, le prix de fiche', () => {
    const t = entreeDe('trappings', REMEDE, cat5e);
    const prix = (spec?: string) => prixListeDeLObjet({ trappingId: REMEDE, qualities: [], ...(spec ? { spec } : {}) }, t, cat5e);
    expect([prix(MALAISE), prix(FIEVRE), prix()]).toEqual([24, 36, 0]);
  });
});

describe('une Dose par remède de symptôme et par jour (CRB 097 l.37 ; LDB 72 l.22-30)', () => {
  it('le remède A puis le remède B le même jour passent ; A deux fois est refusé', () => {
    const porteur: Parameters<typeof prendreLaDose>[0] = {};
    const a = cleDeDose({ trappingId: REMEDE, spec: FIEVRE });
    const b = cleDeDose({ trappingId: REMEDE, spec: MALAISE });
    prendreLaDose(porteur, a, 'jour', 3);
    expect([doseDejaPrise(porteur, a, 'jour', 3), doseDejaPrise(porteur, b, 'jour', 3), doseDejaPrise(porteur, a, 'jour', 4)]).toEqual([true, false, false]);
  });
});

describe('trois remèdes au choix en dotation (CRB 018 l.1385)', () => {
  const dotations = entreeDe('careerLevels', 'herboriste-de-test-1', cat5e)!.trappings as TrappingRef[];
  const inventaire = (refs: TrappingRef[]) => inventaireTire(refs, desDuTest, () => 'remede-dote', cat5e);

  it('chaque remède au choix est un emplacement de spécialisation, valué des symptômes groupés', () => {
    const emplacements = emplacementsDeDotation(dotations, cat5e);
    expect(emplacements.map((e) => e.sorte)).toEqual(['specialisation', 'specialisation']);
    expect(valeursDeLEmplacement(emplacements[0], { size: 'moyenne' }, cat5e)).toEqual([MALAISE, FIEVRE]);
  });

  it('le remède choisi naît à sa spécialisation ; le remède sans choix ne naît pas', () => {
    const resolues = resolveTrappingChoices(dotations, { [adresseDeCreation.dotation([0])]: FIEVRE }, cat5e).map(({ ref }) => ref);
    expect(inventaire(resolues).map((i) => [i.trappingId, i.spec])).toEqual([[REMEDE, FIEVRE]]);
  });
});
