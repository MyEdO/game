/** CRB 038 l.31 ; CRB 039 l.175+207+213 ; CRB 097 l.37 */
import { describe, expect, it } from 'vitest';
import { BLESSURES_DU_BANC } from '../engine/tailles.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import {
  AUX_ARMES_DE_TEST,
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  MAINS_NUES_DE_TEST,
  REGLES_DE_GUERISON,
  REGLES_DES_FLUX,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { infectionsActives, issueDeLInfection } from '../engine/cycleDesMaladies';
import { auxDes } from '../engine/maladie.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { issue } from '../engine/tests.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { purgerLHorlogeAuRound } from './entretien/horloge';
import { testAvec, testOuvert } from './testDeScene.testkit';

const source = { book: 'livre-des-temoins', page: 1 };
const neutre = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };
const vide = catalogueDeTest({});
const symptome = idDeFixtureSousCatalogue('symptome', 'infection-du-temoin', undefined, vide);
const maladie = idDeFixtureSousCatalogue('maladie', 'maladie-du-temoin', undefined, vide);
const produit = 'herbe-du-temoin';
const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': REGLES_DE_GUERISON,
  'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du témoin',
    blessures: BLESSURES_DU_BANC, cranCRB: neutre, compteAuSurnombre: neutre, shipboardEnc: neutre, vehicleEnc: neutre, footprintSide: neutre },
  'skills.json': [{ id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
  'symptoms.json': [{ id: symptome, type: 'symptoms', label: 'Symptôme du témoin', source, capabilities: { infectionDePlaie: { id: maladie } } }],
  'maladies.json': [{ type: 'maladies', id: maladie, label: 'Maladie du témoin', source, contractDifficulty: 'intermediaire',
    incubation: { dice: { n: 1, sides: 10 }, unite: 'hours' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [{ symptom: symptome }] }],
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: produit, type: 'trappings', label: 'Remède du témoin', accord: 'masculin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, source,
    variants: [{ when: { coeur: '5e' }, dose: 'jour', consumableDuration: { heures: 24 }, consumable: {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible', label: 'Efficacité' },
      reussite: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'suppressSymptom', symptom: { id: symptome } }] } },
      echec: { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -6 }, alors: {
        kind: 'effet', effet: { type: 'ops', ops: [{ op: 'contractDisease', disease: { id: maladie } }] } } },
    } }],
  }],
} satisfies LivreDeTest;

function partie(plaies: number, malade = false, aa = false, coeur: '4e' | '5e' = '5e') {
  const cat = composer(aa ? { ...livre, ...AUX_ARMES_DE_TEST } : livre, {
    coeur, regles: aa ? { 'combat-aa-blessures': 'aa' } : {},
  });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', infectionsDePlaie: plaies,
    items: ['a', 'b'].map((uid) => ({ ...itemFromTrappingById(produit, idsDeTest, undefined, undefined, cat)!, uid })),
    diseases: malade ? [{ id: maladie, phase: 'active', symptoms: [{ symptom: symptome }], minutesLeft: 5000, durationMinutes: 5000 }] : [],
  });
  return ouvrirLeBanc({ catalogue: cat, etat: { party: [h], battle: null, gameTime: 300 } });
}
const porteur = (b: Banc) => b.getState().party[0]!;
const offre = (b: Banc, uid: string) => gestesDeLObjet(b.getState(), 'h', uid)?.utiliser;
function boire(b: Banc, dr: number) {
  b.actions.utiliserLObjet('a');
  const test = testOuvert(b.getState())!;
  expect(test).toMatchObject({ actorId: 'h', sujet: { skill: { id: 'resistance' } }, difficulty: 'accessible' });
  b.setState({ pendingCascade: testAvec(b.getState(), { roll: dr >= 0 ? 21 : 98, ...issue(dr, dr >= 0) }) });
  b.actions.jetValider('cascade');
}

describe('Remède préparé contre une Infection', () => {
  it.each([false, true])('guérit une seule plaie, même avec un symptôme de maladie, AA = %s', (aa) => {
    const b = partie(2, true, aa);
    boire(b, 1);
    expect(porteur(b).infectionsDePlaie).toBe(1);
    expect(infectionsActives(porteur(b), b.getState().catalogue)).toBe(2);
    expect(offre(b, 'b')?.refus).toBeTruthy();
    b.actions.utiliserLObjet('b');
    expect(porteur(b).items?.map((i) => i.uid)).toEqual(['b']);
    b.setState({ gameTime: 300 + MINUTES_PER_DAY });
    expect(offre(b, 'b')?.refus).toBeNull();
  });
  it('ne suspend le symptôme d’une maladie que pendant 24 heures', () => {
    const b = partie(0, true);
    boire(b, 2);
    const cat = b.getState().catalogue;
    const c = porteur(b);
    expect(infectionsActives(c, cat)).toBe(0);
    purgerLHorlogeAuRound(b.getState, b.setState, c, 300 + MINUTES_PER_DAY - 1);
    expect(infectionsActives(c, cat)).toBe(0);
    purgerLHorlogeAuRound(b.getState, b.setState, c, 300 + MINUTES_PER_DAY);
    expect(infectionsActives(c, cat)).toBe(1);
  });
  it.each([-5, -6])('consomme la dose mais ne guérit pas à %i DR, maladie à partir de −6 DR', (dr) => {
    const b = partie(1);
    boire(b, dr);
    expect(porteur(b).infectionsDePlaie).toBe(1);
    expect(offre(b, 'b')?.refus).toBeTruthy();
    expect(porteur(b).diseases?.map((d) => d.phase)).toEqual(dr === -6 ? ['incubation'] : []);
  });
  it('refuse la prise sans infection avant de perdre la dose', () => {
    const b = partie(0);
    expect(offre(b, 'a')?.refus).toBeTruthy();
    b.actions.utiliserLObjet('a');
    expect(porteur(b).items).toHaveLength(2);
    expect(testOuvert(b.getState())).toBeNull();
  });
  it('non soignée, la plaie forme la maladie que nomme le symptôme de l’Infection, et se résorbe (CRB 039 l.173-175)', () => {
    const b = partie(1);
    const { catalogue } = b.getState();
    const c = porteur(b);
    issueDeLInfection(c, auxDes(desDuTest, catalogue), catalogue);
    expect(c.diseases?.map((d) => [d.id, d.phase])).toEqual([[maladie, 'active']]);
    expect(c.infectionsDePlaie).toBe(0);
  });
  it('ne donne aucun usage de 5e au même objet en 4e', () => {
    expect(offre(partie(1, false, false, '4e'), 'a')).toBeNull();
  });
});
