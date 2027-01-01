/**
 * Les deux soins d'une maladie au cœur 5e, à l'infirmerie : le Test de Guérison qui guérit une maladie sans Durée, et
 * l'incision d'un symptôme par un chirurgien, son échec et le Test quotidien qui le ramène. CRB 039 l.67, l.153 ;
 * CRB 020 l.141 ; CRB 038 l.31
 */
import { actesDeSoin, raisonDeModeDeSoin } from '../engine/healing';
import { imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, avanceJusquAuGenre } from './cascade.testkit';
import { ABCES_DE_TEST, avecLesMaladiesASoigner, maladieDeclareeDeTest, PESTE_DE_TEST, PLAIE_DE_TEST } from '../engine/maladieASoigner.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { diseasePassiveOps } from '../engine/passifsDeMaladie';
import { MINUTES_PER_DAY } from '../engine/clock';
import { refusDeLActeALInfirmerie } from './acteDeSoin';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: avecLesMaladiesASoigner(catalogueDuJeu5e()), desFixes: true }); });
const g = () => banc.getState();
const patient = (): Combatant => garanti(g().party.find((h) => h.id === 'p'), 'p', 'patient');

/** L'infirmerie ouverte sur un patient qui porte `maladie`, un soigneur auprès de lui, chirurgien s'il est demandé. */
function infirmerie(maladie: string, chirurgien: boolean): void {
  const doc = combattantDeTest({ id: 'doc', label: 'Doc', camp: 'groupe', characteristics: { intelligence: 40 }, skills: [{ id: 'guerison', advances: 20, characteristic: 'intelligence' }], talents: chirurgien ? [{ talentId: 'chirurgie', times: 1 }] : [] });
  const p = combattantDeTest({ id: 'p', label: 'Patient', camp: 'groupe', diseases: [maladieDeclareeDeTest(maladie, g().catalogue)] });
  banc.setState({ mode: 'exploration', battle: null, party: [doc, p], medic: { patientId: 'p' }, journal: [], refus: null });
}
function soigner(mode: 'maladie' | 'incision', d100: number): void {
  reglerLeSoin(banc, 'acte', mode);
  expect(soinTenu(g())?.mode).toBe(mode);
  lancerLeSoin(banc);
  imposerAuSoin(banc, d100);
  validerLeSoin(banc);
}
const maladies = () => (patient().diseases ?? []).map((d) => d.id);
const malus = () => diseasePassiveOps(patient(), g().catalogue).map(({ op }) => op);

describe('une maladie qui dure jusqu’à sa guérison (CRB 039 l.67)', () => {
  it('se guérit par un Test de Guérison Complexe réussi', () => {
    infirmerie(PLAIE_DE_TEST, false);
    reglerLeSoin(banc, 'acte', 'maladie');
    expect(soinTenu(g())?.difficulty).toBe('complexe');
    soigner('maladie', 2);
    expect(maladies()).toEqual([]);
  });
  it('demeure sur un échec', () => {
    infirmerie(PLAIE_DE_TEST, false);
    soigner('maladie', 98);
    expect(maladies()).toEqual([PLAIE_DE_TEST]);
  });
  it('seule la maladie qui déclare son traitement s’offre à ce soin', () => {
    infirmerie(PESTE_DE_TEST, true);
    expect(actesDeSoin(g().catalogue).filter((m) => raisonDeModeDeSoin(patient(), m, g().catalogue) === null)).toEqual(['incision']);
  });
});

describe('l’incision d’un symptôme (CRB 039 l.153)', () => {
  it('attend un chirurgien', () => {
    infirmerie(PESTE_DE_TEST, false);
    expect(refusDeLActeALInfirmerie(g(), 'incision')).toEqual({ motif: 'aucunChirurgien' });
  });
  it('ratée, le patient contracte la plaie et garde le symptôme', () => {
    infirmerie(PESTE_DE_TEST, true);
    soigner('incision', 98);
    expect([maladies(), malus()]).toEqual([[PESTE_DE_TEST, PLAIE_DE_TEST], [{ op: 'charDRBonus', characteristic: 'force', bonus: -1 }]]);
  });
  it.each([[2, 0], [98, 1]])('réussie, la pénalité cesse ; au Test du lendemain, un jet de %i rend %i symptôme', (d100, revenus) => {
    infirmerie(PESTE_DE_TEST, true);
    soigner('incision', 2);
    expect([maladies(), malus()]).toEqual([[PESTE_DE_TEST], []]);
    banc.setState({ medic: null });
    g().avancerLeTemps(MINUTES_PER_DAY);
    const etape = avanceJusquAuGenre(g, 'maladie-test-quotidien', () => 50);
    expect([etape.meta?.symptom, etape.participants?.[0]?.difficulty ?? etape.difficulty]).toEqual([ABCES_DE_TEST, 'complexe']);
    avanceEtapeCascade(g, () => d100);
    expect(malus()).toHaveLength(revenus);
  });
});
