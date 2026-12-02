import { expect, it } from 'vitest';
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { fixtureText } from '../i18n/fixtureText';
import type { MedicNpc } from './acteDeSoin';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { ouvrirLeMedecin } from './medicFlow';

const tarif = 5;
const medecin: MedicNpc = {
  id: 'chirurgien-du-banc', label: fixtureText('Chirurgien du banc'),
  skill: { id: 'guerison', value: 50 }, intBonus: 4, acts: [{ act: 'chirurgie', montant: fromBrass(tarif) }],
};

// LDB 10 l.184 ; LDB 12 l.172
it('arme et paie la Chirurgie selon le catalogue de sa partie', () => {
  const bibliotheque = catalogueDuBanc({ 'chirurgie-dr-cible': 7 });
  const stakes = bibliotheque['stakes.json'];
  const estEnjeuDeChirurgie = (enjeu: (typeof stakes)[number]) =>
    enjeu.cascade === 'flux' && enjeu.id === 'chirurgie-test';
  expect(stakes.filter(estEnjeuDeChirurgie)).toHaveLength(1);
  const a = catalogueDeTest({ ...livreDe(bibliotheque), 'stakes.json': stakes });
  const b = catalogueDeTest({ ...livreDe(bibliotheque), 'stakes.json': stakes.filter((enjeu) => !estEnjeuDeChirurgie(enjeu)) });

  const ouvrirInfirmerie = () => {
    const banc = ouvrirLeBanc({ catalogue: a });
    const patient = combattantDeTest({
      id: 'patient', kind: 'heros',
      conditions: [{ id: 'hemorragique', value: 1, unlockBy: 'surgery' }],
    });
    banc.setState({ mode: 'exploration', party: [patient] });
    creditBourse(banc.getState, banc.setState, patient.id, fromBrass(100));
    ouvrirLeMedecin(banc.getState, banc.setState, patient.id, medecin);
    banc.getState().jetRegler('soins', 'mode', 'chirurgie');
    expect(banc.getState().medic?.patientId).toBe(patient.id);
    expect(banc.getState().pendingHeal?.mode).toBe('chirurgie');
    return banc;
  };

  const bancA = ouvrirInfirmerie();
  const ambiantA = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'chirurgie-dr-cible': 5 }) });
  expect(catalogueDu({})).toBe(ambiantA.getState().catalogue);
  expect(regle('chirurgie-dr-cible', catalogueDu({}))).toBe(5);
  const soldeA = toBrass(partyMoneyTotal(bancA.getState));
  bancA.getState().jetLancer('soins');
  expect(bancA.getState().medic?.surgery).toMatchObject({
    kind: 'chirurgie', healerId: medecin.id, drCible: 7, stake: { values: { drCible: 7 } },
  });
  expect(bancA.getState().pendingSurgery?.drCible).toBe(7);
  expect(toBrass(partyMoneyTotal(bancA.getState))).toBe(soldeA - tarif);

  const bancCible = ouvrirInfirmerie();
  const bancAmbiant = ouvrirLeBanc();
  bancCible.recomposer(b);
  expect(bancCible.getState().catalogue).toBe(b);
  expect(catalogueDu({})).toBe(bancAmbiant.getState().catalogue);
  expect(catalogueDu({})).not.toBe(bancCible.getState().catalogue);
  const soldeB = toBrass(partyMoneyTotal(bancCible.getState));
  expect(() => bancCible.getState().jetLancer('soins')).toThrow(/flux\/chirurgie-test/);
  expect(toBrass(partyMoneyTotal(bancCible.getState))).toBe(soldeB);
  expect(bancCible.getState().pendingSurgery).toBeNull();
  expect(bancCible.getState().medic?.surgery).toBeUndefined();
});
