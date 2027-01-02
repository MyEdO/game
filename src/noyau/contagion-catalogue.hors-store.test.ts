import { expect, it } from 'vitest';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease } from '../engine/disease';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { deFixe } from '../engine/dice.testkit';
import { nomDe } from '../engine/nom';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { entreeDeMaladie } from '../engine/journal.testkit';
import { applierDe } from './cascade';
import { rollBatchParticipant } from './jetDeLEtape';
import { etapesDeContagion } from './contagion';
import { calculerLePasDExposition } from './expositionAMaladie';
import { dayIndex } from '../engine/clock';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const maladie = 'verole-de-test';
const symptome = 'demangeaisons';
const heures = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'hours' } as const);

// LDB 20 l.12-13, l.25, l.117-121, l.200
it.each([
  { label: 'Vérole du banc A', characteristic: 'endurance', difficulty: 'intermediaire', cible: 40, incubation: 2, duree: 7 },
  { label: 'Vérole du banc B', characteristic: 'intelligence', difficulty: 'complexe', cible: 43, incubation: 5, duree: 11 },
] as const)('joue le contact puis la contraction sous le catalogue de $label', (cas) => {
  const bibliotheque = catalogueDuBanc();
  const fiche = entreeDe('maladies', maladie, bibliotheque)!;
  const signe = entreeDe('symptoms', symptome, bibliotheque)!;
  const catalogue = catalogueDeTest({
    ...livreDe(bibliotheque),
    'maladies.json': [{
      ...fiche,
      label: cas.label,
      contractDifficulty: cas.difficulty,
      testDeContraction: { characteristic: cas.characteristic },
      incubation: heures(cas.incubation),
      duration: heures(cas.duree),
      symptoms: [{ symptom: symptome }],
    }],
    'symptoms.json': [{ ...signe, capabilities: { ...signe.capabilities, contagious: true } }],
  });
  const banc = ouvrirLeBanc();
  const { setState: set } = banc;
  const get: typeof banc.getState = () => ({ ...banc.getState(), catalogue });
  const dz = contractDisease(maladie, { incubation: 'instant', duration: enJours(1) }, catalogue)!;
  const source = combattantDeTest({ id: 'source', camp: 'groupe', diseases: [dz] });
  const temoin = combattantDeTest({ id: 'temoin', camp: 'groupe', characteristics: { endurance: 40, intelligence: 53 } });
  set({ party: [source, temoin], mode: 'exploration' });
  const processus = catalogueDu({});
  expect(entreeDe('maladies', maladie, processus)?.label).toBe(fiche.label);
  expect(entreeDe('symptoms', symptome, processus)?.capabilities?.contagious).not.toBe(true);

  const pas = calculerLePasDExposition(get, set, 90, [[
    { id: source.id, porteur: source }, { id: temoin.id, porteur: temoin },
  ]]);
  expect(pas).toEqual({ minutes: 60, tests: [
    { porteurId: temoin.id, diseaseName: maladie, difficulty: cas.difficulty, nombre: 1, jour: dayIndex(get().gameTime) },
  ] });

  const bandes = etapesDeContagion(get, set, pas.tests);
  expect(bandes).toHaveLength(1);
  const [bande] = bandes;
  expect(bande.label).toContain(cas.label);
  expect(bande.participants).toHaveLength(1);
  const rangee = bande.participants![0];
  expect(rangee).toMatchObject({ id: temoin.id, target: cas.cible });
  rangee.result = rollBatchParticipant(rangee, deFixe(99));
  expect(rangee.result).toMatchObject({ roll: 99, target: cas.cible, success: false });

  applierDe(bande.kind)!(get, set, bande, undefined, { steps: bandes, index: 0 });

  expect(get().party.find((h) => h.id === temoin.id)?.diseases).toEqual([expect.objectContaining({
    id: maladie, phase: 'incubation', minutesLeft: cas.incubation * 60, durationMinutes: cas.duree * 60,
  })]);
  expect(get().journal).toContainEqual(entreeDeMaladie(temoin.id, maladie, nomDe(temoin)));
});
