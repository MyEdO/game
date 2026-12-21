import { describe, expect, it } from 'vitest';
import { composer, regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { issue } from '../engine/tests.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { jetsEnVue } from './jetsEnVue';
import { refusDeLActeALInfirmerie, type MedicNpc } from './acteDeSoin';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { ouvrirLeMedecin } from './medicFlow';

const tarif = 5;
const medecin: MedicNpc = {
  id: 'chirurgien-du-banc', label: nomDe({ id: 'chirurgien-du-banc', label: 'Chirurgien du banc' }),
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

// CRB 021 l.680 ; CRB 038 l.17+19+27+88
function operationDuCoeur({ talent = true, animal = false, aa = false, soinUtilise = true, deuxPlaies = false } = {}) {
  const cat = catalogueDuJeu5e();
  const catalogue = aa ? composer(livreDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }) : cat;
  const banc = ouvrirLeBanc({ catalogue, desFixes: true });
  const doc = combattantDeTest({
    id: 'doc', kind: 'heros', talents: talent ? [{ talentId: 'chirurgie', times: 1 }] : [],
    skills: [{ id: 'guerison', advances: 20, characteristic: 'intelligence' },
      { id: 'soin-aux-animaux', advances: 10, characteristic: 'intelligence' }],
  });
  const patient = combattantDeTest({
    id: 'patient', kind: 'heros', wounds: blessuresDeBase(12, 2), soinRencontreUtilise: soinUtilise,
    ...(animal ? { groups: ['bete'], traits: [{ id: 'bestial' }] } : {}),
    traumas: [{ uid: 'plaie-1', label: 'Lésion', location: 'brasG', needsSurgery: true },
      ...(deuxPlaies ? [{ uid: 'plaie-2', label: 'Autre lésion', location: 'brasG' as const, needsSurgery: true }] : [])],
  });
  banc.setState({ mode: 'exploration', battle: null, party: [doc, patient], medic: { patientId: patient.id } });
  if (talent) {
    banc.getState().jetRegler('soins', 'mode', 'chirurgie');
    banc.getState().jetLancer('soins');
    expect(banc.getState().pendingSurgery?.ligne.difficulty).toBe('intermediaire');
    expect(banc.getState().pendingSurgery?.drCible).toBeUndefined();
    expect(banc.getState().medic?.surgery?.stake).toMatchObject({ key: { kind: 'chirurgie-simple' } });
    expect(jetsEnVue(banc.getState())).toContainEqual(expect.objectContaining({ flux: 'chirurgie', sorte: 'simple' }));
  }
  function valider(roll: number, success: boolean) {
    const ps = banc.getState().pendingSurgery!;
    banc.setState({ pendingSurgery: { ...ps, roll, ...issue(success ? 0 : -3, success) } });
    banc.getState().jetValider('chirurgie');
    expect(banc.getState().pendingSurgery).toBeNull();
    if (roll === 88) {
      expect(banc.getState().party[1].wounds.current).toBe(2);
      expect(banc.getState().pendingHeal).toBeNull();
      banc.getState().jetLancer('soins');
      banc.getState().jetLancer('chirurgie');
      banc.getState().jetImposerLeResultat('chirurgie', 99);
      banc.getState().jetValider('chirurgie');
      expect(banc.getState().pendingSurgery).toBeNull();
      banc.setState({ pendingCascade: structuredClone(banc.getState().pendingCascade) });
      expect(draineEtapes(banc.getState, 10, poseSurDeNonTombe(4)).filter((e) => e.kind === 'maladresseDeSoin')).toHaveLength(1);
    }
    expect(banc.getState().medic?.surgery).toBeUndefined();
    expect(banc.getState().pendingCascade).toBeNull();
    return banc.getState().party[1];
  }
  return { banc, valider };
}

it('sans le Talent, la Guérison seule ne permet pas d’opérer', () => {
  const { banc } = operationDuCoeur({ talent: false });
  expect(refusDeLActeALInfirmerie(banc.getState(), 'chirurgie')).not.toBeNull();
});

it('une réussite à zéro DR répare sans passe supplémentaire ni infection, même avec Aux Armes', () => {
  for (const aa of [false, true]) {
    const { valider } = operationDuCoeur({ aa, soinUtilise: false });
    const patient = valider(49, true);
    expect(patient.traumas).toEqual([]);
    expect(patient.conditions).toEqual([]);
    expect(patient.wounds.current).toBe(2);
    expect(patient.soinRencontreUtilise).toBeFalsy();
  }
});

it('un échec laisse la plaie, seule la Maladresse coûte des PB sans rouvrir le soin de l’incident', () => {
  for (const roll of [83, 88]) {
    const { valider } = operationDuCoeur();
    const patient = valider(roll, false);
    expect(patient.traumas).toHaveLength(1);
    expect(patient.conditions).toEqual([]);
    expect(patient.wounds.current).toBe(roll === 88 ? 1 : 2);
    expect(patient.soinRencontreUtilise).toBe(true);
  }
});

it('le chirurgien emploie Soin aux animaux pour une bête', () => {
  const { banc, valider } = operationDuCoeur({ animal: true });
  expect(banc.getState().pendingSurgery?.test).toBe('soin-aux-animaux');
  expect(valider(38, true).traumas).toEqual([]);
});

it('la chirurgie ne répare que la plaie choisie sur un même membre', () => {
  const { banc, valider } = operationDuCoeur({ deuxPlaies: true });
  const choix = reglageDuChoixDeFenetre(banc.getState(), 'infirmerie', 'plaie');
  const seconde = choix.valeurs![1].valeur;
  banc.getState().fenetreChoisir('infirmerie', 'plaie', String(seconde));
  expect(banc.getState().medic!.surgery!.traumaUid).toBe(seconde);
  expect(valider(49, true).traumas).toMatchObject([{ label: 'Lésion' }]);
});

// CRB 038 l.17+19+142+192+224+230+240 ; CRB 086 l.234
describe.each(['guerison', 'soin-aux-animaux'] as const)('CRB 038 l.27 · %s', (test) => {
  it.each(['fracture', 'dechirure', 'munition-logee', 'reeducation'] as const)('le double raté blesse sans rouvrir le soin de l’incident en %s', (acte) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e(), desFixes: true });
    const doc = combattantDeTest({ id: 'doc', kind: 'heros', skills: [{ id: test, advances: 10, characteristic: 'intelligence' }] });
    const patient = combattantDeTest({
      ...(test === 'soin-aux-animaux' ? { groups: ['bete'], traits: [{ id: 'bestial' }] } : {}),
      id: 'patient', kind: 'heros', wounds: blessuresDeBase(12, 2), soinRencontreUtilise: true,
      conditions: acte === 'munition-logee' ? [{ id: 'munition-logee', value: 1 }] : [],
      traumas: acte === 'munition-logee' ? [] : [{
        uid: 'plaie-1', label: 'Lésion', location: 'brasG', crb: true,
        ...(acte === 'reeducation' ? { drCible: 6 } : { kind: acte, severity: 'mineur' as const, recoveryDays: 33, recoveryTotal: 33 }),
      }],
    });
    banc.setState({ mode: 'exploration', battle: null, party: [doc, patient] });
    banc.getState().ouvrirLeMedecin(patient.id);
    const mode = acte === 'fracture' || acte === 'dechirure' ? 'traumatisme' : acte;
    banc.getState().jetRegler('soins', 'mode', mode);
    expect(banc.getState().pendingHeal?.mode).toBe(mode);
    expect(banc.getState().pendingHeal?.test).toBe(test);
    const rate = { roll: 99, ...issue(-5, false) };
    if (mode === 'reeducation') {
      banc.getState().jetLancer('soins');
      expect(banc.getState().pendingSurgery?.drCible).toBe(6);
      expect(banc.getState().pendingSurgery?.test ?? 'guerison').toBe(test);
      banc.setState({ pendingSurgery: { ...banc.getState().pendingSurgery!, ...rate } });
      banc.getState().jetValider('chirurgie');
    } else {
      banc.setState({ pendingHeal: { ...banc.getState().pendingHeal!, ...rate } });
      banc.getState().jetValider('soins');
    }
    expect(banc.getState().party[1].wounds.current).toBe(2);
    expect(banc.getState().pendingHeal).toBeNull();
    banc.getState().jetLancer('soins');
    banc.getState().jetImposerLeResultat('soins', 99);
    banc.getState().jetValider('soins');
    expect(banc.getState().pendingSurgery).toBeNull();
    expect(draineEtapes(banc.getState, 10, poseSurDeNonTombe(3)).filter((e) => e.kind === 'maladresseDeSoin')).toMatchObject([
      { actorId: 'patient', de: { spec: { n: 1, sides: 10 } } },
    ]);
    expect(banc.getState().party[1]).toMatchObject({ wounds: { current: 1 }, soinRencontreUtilise: true });
  });
});
