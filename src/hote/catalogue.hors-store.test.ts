/**
 * LE CATALOGUE QUE L'HÔTE COMPOSE sous la composition d'un jeu (#5232) : mémoïsé par l'identité de ses modifications et
 * l'empreinte de ses règles, et une composition refusée lève en nommant ses refus.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { composerLeJeu } from './catalogue';
import { GROUPE_A_MODIFIER, poserLeGroupeAModifier, remettreLaBibliotheque, renommerLeGroupe } from './catalogue.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

afterEach(remettreLaBibliotheque);

describe('composerLeJeu — la composition d’un jeu sur la bibliothèque de l’hôte', () => {
  it('la même composition rend le même catalogue, même étalée ; d’autres modifications, un autre catalogue', () => {
    poserLeGroupeAModifier();
    const modifications = renommerLeGroupe('Groupe renommé');
    const composition = { regles: {}, modifications };
    const cat = composerLeJeu(composition);
    expect(entreeDe('weaponGroups', GROUPE_A_MODIFIER, cat)?.label).toBe('Groupe renommé');
    expect(composerLeJeu(composition)).toBe(cat);
    expect(composerLeJeu({ ...composition, regles: {} })).toBe(cat);

    const autre = composerLeJeu({ regles: {}, modifications: renommerLeGroupe('Groupe autrement renommé') });
    expect(autre).not.toBe(cat);
    expect(entreeDe('weaponGroups', GROUPE_A_MODIFIER, autre)?.label).toBe('Groupe autrement renommé');
  });

  it('une composition refusée lève en nommant son refus', () => {
    expect(() => composerLeJeu({ regles: {}, modifications: renommerLeGroupe('Groupe absent') }))
      .toThrow(`modification orpheline : aucune entrée « ${GROUPE_A_MODIFIER} » dans weaponGroups`);
  });
});
