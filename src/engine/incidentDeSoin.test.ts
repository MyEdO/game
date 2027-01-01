import { auxDes } from './maladie.testkit';
import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest } from './combattantDeTest.testkit';
import { basculerHorsDeCombat } from './poseDesEtats';
import { loseWounds } from './conditions';
import { aucunDe } from './dice.testkit';
import { raisonDeModeDeSoin, resolveWoundsHeal } from './healing';
import { carryOverState, compteursDeRencontreRemis, entreeEnRencontre } from './persistence';
import { poserLesBlessures } from './characteristics';

const livre = { 'reglesOptionnelles.json': REGLES_DES_FLUX };
const cat = composer(livre, { coeur: '5e', regles: {} });
const patient = () => blesseDeTest(9, { camp: 'groupe', soinRencontreUtilise: true });

it('CRB 038 l.17 — une scène et un combat sans perte ne rendent pas le jet', () => {
  const h = compteursDeRencontreRemis(patient(), cat);
  const c = entreeEnRencontre(h, [], cat);
  loseWounds(c, 0, null, [], 'sans', cat);
  expect(raisonDeModeDeSoin(c, 'blessures', cat)).toEqual({ motif: 'soinIncidentUtilise' });
  expect(carryOverState(c, [], cat).soinRencontreUtilise).toBe(true);
});

it('un patient à ses Blessures pleines n’a rien à traiter par l’acte des Blessures', () => {
  const c = patient();
  poserLesBlessures(c, { ...c.wounds, current: c.wounds.max });
  expect(raisonDeModeDeSoin(c, 'blessures', cat)).toEqual({ motif: 'rienATraiter', acte: 'blessures' });
});

it('CRB 038 l.17 — un seul jet pour tous les coups, un nouveau après une chute hors combat', () => {
  const h = patient();
  const c = entreeEnRencontre(h, [], cat);
  loseWounds(c, 1, null, [], 'sans', cat);
  expect(raisonDeModeDeSoin(c, 'blessures', cat)).toBeNull();
  resolveWoundsHeal(c, 3, -1, false, auxDes(aucunDe, cat), 0, { test: 'guerison', bandages: false, roll: 61 }, cat);
  basculerHorsDeCombat(c, null, () => poserLesBlessures(c, { ...c.wounds, current: c.wounds.current - 1 }), cat);
  expect(c.soinRencontreUtilise).toBe(true);
  const sorti = { ...h, ...carryOverState(c, [], cat) };
  expect(sorti.perteDePBDansLaRencontre).toBeUndefined();
  expect(sorti.soinRencontreUtilise).toBe(true);
  loseWounds(sorti, 1, null, [], 'sans', cat);
  expect(raisonDeModeDeSoin(sorti, 'blessures', cat)).toBeNull();
});

it('LDB et Aux Armes réinitialisent le jet à la rencontre et au changement de scène', () => {
  for (const autre of [
    composer(livre, { coeur: '4e', regles: {} }),
    composer({ ...livre, ...AUX_ARMES_DE_TEST }, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }),
  ]) {
    expect(entreeEnRencontre(patient(), [], autre).soinRencontreUtilise).toBe(false);
    expect(compteursDeRencontreRemis(patient(), autre).soinRencontreUtilise).toBe(false);
  }
});
