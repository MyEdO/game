import { describe, it, expect } from 'vitest';
import { difficulteDuSaut, drDuSaut, mouvementDeSaut, porteesDuSaut } from './movement';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';

const entree = (id: string) => ({ id, label: id, desc: '', source: sourceDuCoeur('4e') });
/** Un livre dont la fiche `saut` porte `champs`, avec un Trait qui bondit et un qui allonge la foulée. */
const livre = (champs: object) => composer({
  ...BIBLIOTHEQUE,
  ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [Object.assign(entree('saut'), { type: 'regles', allongeDuSaut: { aLaReussiteCm: 15, parDRCm: 30, auPlusM: 2 } }, champs)]),
  'traits.json': [{ ...entree('bond-de-fixture'), type: 'traits', capabilities: { leap: true } }, { ...entree('foulee-de-fixture'), type: 'traits', capabilities: { stride: true } }],
}, { regles: {} });
const AU_TIERS = livre({});
const AU_MOUVEMENT = livre({ sautAuMouvement: { parDR: { every: 1, amount: 1, apresLePremier: true }, plafond: 3, plusDurJusqua: 3, plusFacileDes: 5, rattrapage: { test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } } } });

describe('le saut au tiers du Mouvement (LDB 15 l.76)', () => {
  it.each([
    ['M 4 à 2 m par case : 1,33 m libres, 3,33 m tentés', 4, 2, 0, 0, 1],
    ['M 6 à 2 m par case : 2 m libres, 4 m tentés', 6, 2, 1, 1, 2],
    ['M 12 à 2 m par case : 4 m libres, 6 m tentés', 12, 2, 2, 2, 3],
    ['M 0 à 2 m par case', 0, 2, 0, 0, 1],
    ['M 4 à 1,4 m par case : la réussite couvre 1,48 m', 4, 1.4, 0, 1, 2],
    ['M 12 à 10 m par case : aucune case', 12, 10, 0, 0, 0],
  ])('%s', (_nom, m, mpt, libre, reussi, max) => {
    expect(porteesDuSaut(m, mpt, AU_TIERS)).toEqual({ libre, reussi, max });
  });

  it.each([[4, 1.48, 0], [6, 2.15, 0], [6, 2.16, 1], [6, 2.3, 1], [6, 2.6, 2], [6, 2.61, 3], [4, 2, 3], [6, 4, 7]])('M %i, %f m : 15 cm à DR 0, 30 cm par DR, DR %i exigé', (m, metres, dr) => {
    expect(drDuSaut(m, metres, AU_TIERS)).toBe(dr);
  });

  it('la Difficulté est celle de la fiche', () => {
    expect(difficulteDuSaut('intermediaire', 2, AU_TIERS)).toBe('intermediaire');
  });

  it('Bond et Foulée n’y changent rien (LDB 85 l.63, l.146)', () => {
    for (const id of ['bond-de-fixture', 'foulee-de-fixture'])
      expect(mouvementDeSaut(combattantDeTest({ id: 'c', movement: 4, traits: [{ id }] } as never), AU_TIERS), id).toBe(4);
  });
});

describe('le saut au Mouvement (CRB 032 l.21-23, l.39)', () => {
  it.each([[4, 2, 2, 6], [4, 1, 4, 12], [3, 2, 1, 4], [8, 2, 4, 12]])('M %i à %i m par case : aucun saut libre, %i cases à la réussite, %i au plus', (m, mpt, reussi, max) => {
    expect(porteesDuSaut(m, mpt, AU_MOUVEMENT)).toEqual({ libre: 0, reussi, max });
  });

  it.each([[4, 0], [5, 2], [6, 3], [8, 5], [12, 9]])('M 4, %i m : DR %i exigé', (metres, dr) => {
    expect(drDuSaut(4, metres, AU_MOUVEMENT)).toBe(dr);
  });

  it.each([[2, 'complexe'], [3, 'complexe'], [4, 'intermediaire'], [5, 'accessible'], [8, 'accessible']] as const)('M %i : Difficulté %s', (m, difficulte) => {
    expect(difficulteDuSaut('intermediaire', m, AU_MOUVEMENT)).toBe(difficulte);
  });

  it('Bond double le Mouvement du saut, Foulée non (CRB 115 l.37, l.284)', () => {
    const m = (id: string) => mouvementDeSaut(combattantDeTest({ id: 'c', movement: 4, traits: [{ id }] } as never), AU_MOUVEMENT);
    expect(m('bond-de-fixture')).toBe(8);
    expect(m('foulee-de-fixture')).toBe(4);
  });
});
