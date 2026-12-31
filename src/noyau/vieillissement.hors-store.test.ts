/** L'âge des personnages avance d'un an à chaque Nouvel An, et une Condition `compare` le lit. LDB 06 l.395 */
import { beforeEach, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { conditionLockCtx } from '../engine/actorView';
import { daysPerYear, fromDate, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';

const AGE_DE_120: Condition = { kind: 'compare', subject: { who: 'target', field: 'age' }, op: '>=', value: 120 };
const personnage = (id: string, age: number | undefined, plus: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', details: { age }, ...plus });
const AN = daysPerYear() * MINUTES_PER_DAY;
/** La dernière minute de l'an 2512. */
const VEILLE = fromDate({ annee: 2513, intercalaire: 'hexenstag', heure: 0, minute: 0 }) - 1;

let banc: Banc;
const ages = () => banc.getState().party.map((h) => h.details?.age);
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.setState({ gameTime: VEILLE, party: [personnage('nain', 119), personnage('mort', 60, { dead: true }), personnage('inconnu', undefined)] });
});

it('un an de plus au premier jour de l’an, ni avant ni une seconde fois ; un mort garde son âge, une fiche sans âge reste sans âge', () => {
  const a120 = () => evalCondition(AGE_DE_120, conditionLockCtx(banc.getState().party[0]));
  expect(a120()).toBe(false);
  banc.getState().avancerLHorloge(1);
  expect(ages()).toEqual([120, 60, undefined]);
  expect(a120()).toBe(true);
  expect(evalCondition(AGE_DE_120, conditionLockCtx(banc.getState().party[2]))).toBe(false);
  banc.getState().avancerLHorloge(AN - 1);
  expect(ages()[0]).toBe(120);
});

it('deux ans en une fois ou en trois pas : deux ans de plus', () => {
  banc.getState().avancerLHorloge(2 * AN);
  expect(ages()[0]).toBe(121);
  banc.setState({ gameTime: VEILLE, party: [personnage('nain', 119)] });
  for (const pas of [1, AN, 5]) banc.getState().avancerLHorloge(pas);
  expect(ages()[0]).toBe(121);
});

it('le réserviste, le détenu et le combattant d’une bataille vieillissent aussi, chacun une fois', () => {
  const { compagnieDuGroupe } = banc.getState();
  banc.setState((s) => ({
    compagnies: s.compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, reserve: [{ heros: personnage('reserviste', 30), lieu: null }] } : c)),
    detenus: [{ heros: personnage('detenu', 40), compagnie: compagnieDuGroupe, lieu: { lieu: 'geole' }, geole: 'poste', gravite: 'majeure', depuis: VEILLE }] as never,
  }));
  banc.getState().avancerLHorloge(1);
  const s = banc.getState();
  expect([s.compagnies.find((c) => c.id === compagnieDuGroupe)!.reserve[0].heros.details?.age, s.detenus[0].heros.details?.age]).toEqual([31, 41]);

  banc.setState({ party: [personnage('nain', 119)] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  const enBataille = () => banc.getState().battle!.combatants.find((c) => c.id === 'nain')!;
  banc.setState({ gameTime: VEILLE });
  expect(enBataille().details?.age).toBe(119);
  banc.getState().avancerLHorloge(1);
  expect(enBataille().details?.age).toBe(120);
});

it('une bande qui a passé le Nouvel An chez son joueur ne vieillit pas une seconde fois au monde, et vieillit au suivant', () => {
  const { compagnieDuGroupe } = banc.getState();
  banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, vecu: { minute: VEILLE + 2, jour: 0, aube: 0 } } : c)) }));
  banc.getState().avancerLHorloge(3);
  expect(ages()[0]).toBe(119);
  banc.getState().avancerLHorloge(AN);
  expect(ages()[0]).toBe(120);
});

it('la règle désactivée, chacun garde l’âge de sa création', () => {
  const cat = catalogueDuBanc();
  banc.recomposer(catalogueDeTest({ ...livreDe(cat), regles: { ...cat.composition.regles, 'vieillissement-au-nouvel-an': false } }));
  banc.getState().avancerLHorloge(1);
  expect(ages()[0]).toBe(119);
});
