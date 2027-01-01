/**
 * ATTÉNUATION d'un symptôme — LDB 20 l.153, verbatim : « certaines herbes rares et autres mélanges
 * alchimiques permettent d'atténuer les symptômes pendant une journée, transformant Grave en Modéré
 * et Modéré en convulsions normales. »
 *
 * « pendant une journée » : l'atténuation est une DURÉE, pas une mutation. L'instance de symptôme garde
 * sa sévérité ; un `ActiveEffect` (`attenuatedSymptom`, miroir exact de `suppressedSymptom`) porte
 * l'échelon, et l'échelon REVIENT quand l'effet expire — l'horloge le purge comme toute fenêtre.
 *
 * Le chemin est le VRAI : `applyOps` sur un héros de l'état, puis `purgeClockEffects` de l'entretien.
 */
import { attenuationEchelons, diseasePassiveOps, severiteEffective } from '../engine/passifsDeMaladie';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { contractDisease, symptomOnTick } from '../engine/disease';
import { enJours, MALADIES_DE_TEST, idDeMaladie } from '../engine/maladie.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { passiveTestModParts } from '../engine/trauma';
import { applyOps } from '../engine/ops';
import { stacks } from '../engine/pionsDEtat';
import { syncDerivedConditions, projeterLesEtats } from '../engine/conditions';
import { purgeClockEffects } from './entretien/horloge';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Un fiévreux (Grave) : la Fièvre lui porte l'État Inconscient (LDB 20 l.164). */
const fievreux = (): Combatant => {
  const c = combattantDeTest({
    id: 'h', label: 'Fiévreux', camp: 'groupe', resolve: 2,
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    diseases: [contractDisease('pneumonie-de-test', { incubation: 'instant', duration: enJours(40) })!],
  });
  const dz = c.diseases![0];
  dz.symptoms = dz.symptoms.map((s) => (s.symptom === 'fievre' ? { ...s, gravite: 'grave' as const } : s));
  syncDerivedConditions(c);
  return c;
};

const fievre = (c: Combatant) => c.diseases![0].symptoms.find((s) => s.symptom === 'fievre')!;

describe('l’atténuation dure une JOURNÉE, puis l’échelon revient (LDB 20 l.153)', () => {
  beforeEach(() => {
    banc.setState({ mode: 'menu', gameTime: 0 } as never);
  });

  it('elle ne MUTE pas l’instance : seule la sévérité EFFECTIVE redescend', () => {
    const h = fievreux();
    expect(severiteEffective(h, 'pneumonie-de-test', fievre(h))).toBe('grave');
    applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' } }], { auteurId: null, idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique' });
    expect(fievre(h).gravite, 'l’instance a été mutée').toBe('grave');
    expect(severiteEffective(h, 'pneumonie-de-test', fievre(h))).toBe('moderee');
    expect(stacks(h, 'inconscient'), 'l’Inconscient du palier Grave tient encore').toBe(0);
  });

  it('à l’échéance de la journée, l’échelon Grave est de retour (l’Inconscient aussi)', () => {
    const h = fievreux();
    banc.setState({ mode: 'exploration', party: [h], gameTime: 0 } as never);
    applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' } }], { auteurId: null, idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique' });
    expect(stacks(h, 'inconscient')).toBe(0);

    // Une minute AVANT l'échéance : la journée n'est pas finie, l'atténuation tient.
    banc.setState({ gameTime: MINUTES_PER_DAY - 1 } as never);
    purgeClockEffects(banc.getState, banc.setState);
    expect(stacks(banc.getState().party[0], 'inconscient')).toBe(0);

    // 30 jours plus tard : plus aucune atténuation, la Fièvre est de nouveau (Grave).
    banc.setState({ gameTime: 30 * MINUTES_PER_DAY } as never);
    purgeClockEffects(banc.getState, banc.setState);
    const c0 = banc.getState().party[0];
    expect(severiteEffective(c0, 'pneumonie-de-test', fievre(c0)), 'l’échelon n’est jamais revenu').toBe('grave');
    expect(stacks(c0, 'inconscient'), 'l’Inconscient du palier Grave n’est pas revenu').toBe(1);
  });

  it('une 2ᵉ dose REMPLACE la première — jamais deux échelons empilés (l.159 ne cadre qu’UNE dose)', () => {
    const h = fievreux();
    const dose = () => applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' } }], { auteurId: null, idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique' });
    dose();
    dose();
    expect(attenuationEchelons(h, 'pneumonie-de-test', 'fievre'), 'deux doses ont empilé deux échelons').toBe(1);
    expect(severiteEffective(h, 'pneumonie-de-test', fievre(h)), 'la 2ᵉ dose a fait sauter un palier de plus').toBe('moderee');
  });

  it('le CYCLE QUOTIDIEN lit la sévérité EFFECTIVE, pas celle que l’instance porte', () => {
    // Toxine (Grave) : cycle Accessible (LDB 20 l.209). Atténuée → le cycle du palier Modéré (Facile).
    const h = fievreux();
    const dz = h.diseases![0];
    dz.symptoms = [...dz.symptoms, { symptom: 'toxine', gravite: 'grave' as const }];
    const toxine = () => dz.symptoms.find((x) => x.symptom === 'toxine')!;
    const graveDiff = symptomOnTick({ ...toxine(), gravite: severiteEffective(h, 'pneumonie-de-test', toxine()) })!.difficulty;
    applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'toxine' } }], { auteurId: null, idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique' });
    const attenueDiff = symptomOnTick({ ...toxine(), gravite: severiteEffective(h, 'pneumonie-de-test', toxine()) })!.difficulty;
    const parPalier = entreeDe('symptoms', 'toxine', catalogueDuProcessus())!.onTick!.difficultyBySeverity!;
    expect(graveDiff, 'le palier Grave n’est pas celui de la donnée').toBe(parPalier.grave);
    expect(attenueDiff, 'le cycle est resté au palier Grave malgré l’atténuation').toBe(parPalier.moderee);
    expect(attenueDiff).not.toBe(graveDiff);
  });

  it('des convulsions Modérées reviennent au palier normal pendant une journée (LDB 20 l.151-153)', () => {
    const catalogue = catalogueDeTest({ 'symptoms.json': [entreeDe('symptoms', 'convulsions', catalogueDuProcessus())!] });
    const h = fievreux();
    projeterLesEtats(h, []);
    h.diseases![0].symptoms = [{ symptom: 'convulsions', gravite: 'moderee' }];
    banc.setState({ mode: 'exploration', party: [h], gameTime: 0, catalogue } as never);
    const penalites = (c: Combatant) => passiveTestModParts(c, 'endurance', {}, catalogue)
      .flatMap((m) => m.op.op === 'testMod' ? [m.op.amount] : []);

    expect(penalites(h)).toEqual([-20]);
    applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'convulsions' } }], { auteurId: null,
      idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique', catalogue,
    });
    expect(penalites(h)).toEqual([-10]);

    banc.setState({ gameTime: MINUTES_PER_DAY } as never);
    purgeClockEffects(banc.getState, banc.setState);
    expect(penalites(banc.getState().party[0])).toEqual([-20]);
  });

  it('les pénalités de BASE tiennent sous l’atténuation (l.170 : le palier s’AJOUTE, il ne remplace pas)', () => {
    const h = fievreux();
    const base = diseasePassiveOps(h).filter((m) => m.src?.id === 'fievre' && m.op.op === 'testMod').length;
    applyOps(h, [{ op: 'attenuateSymptom', disease: { id: idDeMaladie('pneumonie-de-test') }, symptom: { id: 'fievre' } }], { auteurId: null, idNeuf: idsDeTest, defaultUntilTime: MINUTES_PER_DAY, label: 'Mélange alchimique' });
    const apres = diseasePassiveOps(h).filter((m) => m.src?.id === 'fievre' && m.op.op === 'testMod').length;
    expect(apres, 'les −10 de la Fièvre ont sauté avec le palier').toBe(base);
    expect(base).toBeGreaterThan(0);
  });
});
