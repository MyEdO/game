import { auxDes, enJours, maladieAuxDes } from './maladie.testkit';
/**
 * Une maladie dont la Durée court jusqu'au traitement (#6280) : son incubation se tire, sa Durée ne s'écoule jamais,
 * ni au soin quotidien ; une Bénédiction de raccourcissement l'ignore ; seul un soin qui la vise la retire.
 * MSR 08 l.68-76 ; LDB 20 l.13 ; LDB 41 l.84 ; LDB 09 l.265
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DU_TRAITEMENT, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyOps, opSansObjet, type GameOp } from './ops';
import { avancerLesMaladies, type Disease } from './disease';
import { dailyDiseaseUpkeep, maladieABenir } from './rest';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { deFixe, desDuTest } from './dice.testkit';
import { porteEntretien } from './upkeepPorte.testkit';
import type { Combatant } from './types';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const vide = catalogueDeTest({});
const poux = idDeFixtureSousCatalogue('maladie', 'poux-fixture', undefined, vide);
const actif = idDeFixtureSousCatalogue('symptome', 'actif-fixture', undefined, vide);
const TIREE: MaladieDuBanc['duration'] = { dice: { n: 1, sides: 10 }, unit: 'days' };
const SUIVIES = {
  'un Test de fin': { endTestDifficulty: 'facile' },
  'une phase suivante': { suite: [{ duree: TIREE, symptoms: [] }] },
  'un symptôme toujours actif': { symptoms: [{ symptomId: actif }] },
  'des vivres frais': { dureeAuFrais: true },
} satisfies Record<string, Partial<MaladieDuBanc>>;
const suivies = Object.entries(SUIVIES).map(([nom, champs], i) => ({ nom, champs, id: idDeFixtureSousCatalogue('maladie', `suivie-fixture-${i}`, undefined, vide) }));
const autre = idDeFixtureSousCatalogue('maladie', 'autre-fixture', undefined, vide);
const maladie = (id: string, duration: MaladieDuBanc['duration']): MaladieDuBanc => ({
  id, type: 'maladies', label: id, source, contractDifficulty: 'accessible',
  incubation: { dice: { n: 1, sides: 10, plus: 5 }, unit: 'hours' }, duration, symptoms: [],
});
const livre = {
  'maladies.json': [
    maladie(poux, 'jusquAuTraitement'),
    maladie(autre, TIREE),
    ...suivies.map(({ id, champs }) => ({ ...maladie(id, TIREE), ...champs })),
  ],
  'symptoms.json': [{ id: actif, type: 'symptoms', label: 'Actif', source, desc: 'Fixture.', capabilities: { persistentActive: true } }],
  'regles.json': REGLES_DU_TRAITEMENT,
} satisfies LivreDeTest;
const catalogue = catalogueDeTest(livre);
const contexte = { idNeuf: idsDeTest, rng: desDuTest, auteurId: null, catalogue };
const heros = (): Combatant => combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros' });
const declaree = (id: string): Disease => {
  const dz = maladieAuxDes(id, desDuTest, { incubation: 'instant' }, catalogue)!;
  expect(dz.phase).toBe('active');
  return dz;
};
const ids = (c: Combatant) => (c.diseases ?? []).map((d) => d.id);

describe('Durée « jusqu’au traitement » (MSR 08 l.74)', () => {
  it('incube 1d10+5 heures, puis 365 jours soignés ne la font pas finir', () => {
    const c = heros();
    c.diseases = [maladieAuxDes(poux, deFixe(4), undefined, catalogue)!];
    expect(c.diseases[0]).toMatchObject({ phase: 'incubation', minutesLeft: 9 * 60 });
    avancerLesMaladies(c, 9 * 60 - 1, auxDes(desDuTest, catalogue), undefined, catalogue);
    expect(c.diseases[0].phase).toBe('incubation');
    avancerLesMaladies(c, 1, auxDes(desDuTest, catalogue), undefined, catalogue);
    expect(c.diseases[0].phase).toBe('active');

    const { defer, specs } = porteEntretien();
    const journal = Array.from({ length: 365 }, () => dailyDiseaseUpkeep(c, auxDes(desDuTest, catalogue), defer, true, undefined, catalogue)).flat();
    expect(ids(c)).toEqual([poux]);
    expect(journal, 'aucune guérison ni aucune ligne').toEqual([]);
    expect(specs).toEqual([]);
  });

  it('se sauvegarde en nombres finis, intacte à l’aller-retour JSON', () => {
    const c = heros();
    c.diseases = [declaree(poux)];
    avancerLesMaladies(c, 30 * MINUTES_PER_DAY, auxDes(desDuTest, catalogue), undefined, catalogue);
    const relue = JSON.parse(JSON.stringify(c.diseases)) as Disease[];
    expect(relue).toEqual(c.diseases);
    expect(relue.every((d) => Number.isFinite(d.minutesLeft) && Number.isFinite(d.durationMinutes))).toBe(true);
  });

  it('une Bénédiction de raccourcissement passe à la maladie suivante (LDB 41 l.84)', () => {
    const c = heros();
    c.diseases = [declaree(poux)];
    expect(maladieABenir(c)).toBeUndefined();
    c.diseases = [declaree(poux), declaree(autre)];
    expect(maladieABenir(c)?.id).toBe(autre);
  });
});

describe('contractée avec une Durée propre, elle finit à son terme (VDM 12 l.918)', () => {
  it('se bénit, puis guérit au bout de son jour', () => {
    const c = heros();
    applyOps(c, [{ op: 'contractDisease', disease: { id: poux }, incubation: 'instant', duration: enJours(1) }], { ...contexte, onTempsDeMaladie: auxDes(desDuTest, catalogue) });
    expect(maladieABenir(c)?.id).toBe(poux);
    avancerLesMaladies(c, MINUTES_PER_DAY - 1, auxDes(desDuTest, catalogue), undefined, catalogue);
    expect(ids(c)).toEqual([poux]);
    avancerLesMaladies(c, 1, auxDes(desDuTest, catalogue), undefined, catalogue);
    expect(ids(c)).toEqual([]);
  });

  it.each(suivies)('n’attend pas ce que sa fiche déclare : $nom', ({ id }) => {
    const c = heros();
    applyOps(c, [{ op: 'contractDisease', disease: { id }, incubation: 'instant', duration: enJours(1) }], { ...contexte, onTempsDeMaladie: auxDes(desDuTest, catalogue) });
    const { defer, specs } = porteEntretien();
    dailyDiseaseUpkeep(c, auxDes(desDuTest, catalogue), defer, false, undefined, catalogue);
    expect([ids(c), specs]).toEqual([[], []]);
  });
});

describe('cureDisease visant une maladie (MSR 08 l.70)', () => {
  const soin: GameOp = { op: 'cureDisease', disease: { id: poux } };

  it('ne retire que la maladie visée', () => {
    const c = heros();
    c.diseases = [declaree(autre), declaree(poux)];
    applyOps(c, [soin], contexte);
    expect(ids(c)).toEqual([autre]);
  });

  it('sans la maladie visée, l’op est sans objet et ne retire rien', () => {
    const c = heros();
    c.diseases = [declaree(autre)];
    expect(opSansObjet(c, soin, { catalogue })).not.toBeNull();
    applyOps(c, [soin], contexte);
    expect(ids(c)).toEqual([autre]);
  });
});
