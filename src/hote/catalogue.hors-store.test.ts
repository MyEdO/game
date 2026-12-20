/**
 * LE CATALOGUE QUE L'HÔTE COMPOSE sous la composition d'un jeu (#5232, #5218) : mémoïsé par l'identité de ses
 * modifications, celle de son livre, l'empreinte de ses règles, un mémo par cœur, et une composition refusée lève en nommant ses
 * refus.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { composerLeJeu } from './catalogue';
import { GROUPE_A_MODIFIER, GROUPE_DU_LIVRE, LIVRE_A_UN_GROUPE, poserLeGroupeAModifier, remettreLaBibliotheque, renommerLeGroupe } from './catalogue.testkit';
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

  it('le même livre rend le même catalogue ; sans livre, son entrée est absente', () => {
    const cat = composerLeJeu({ regles: {}, livre: LIVRE_A_UN_GROUPE });
    expect(entreeDe('weaponGroups', GROUPE_DU_LIVRE, cat)?.label).toBe('Groupe du livre');
    expect(composerLeJeu({ regles: {}, livre: LIVRE_A_UN_GROUPE })).toBe(cat);
    expect(entreeDe('weaponGroups', GROUPE_DU_LIVRE, composerLeJeu({ regles: {} }))).toBeUndefined();
  });

  it('le cœur par défaut et le cœur qui le nomme rendent le même catalogue ; un autre cœur, un autre, chacun retenu (#6167, #7000)', () => {
    const cat = composerLeJeu({ regles: {} });
    expect(composerLeJeu({ regles: {}, coeur: '4e' })).toBe(cat);
    expect(composerLeJeu({ regles: {} })).toBe(cat);
    const cat5e = composerLeJeu({ regles: {}, coeur: '5e' });
    expect(cat5e).not.toBe(cat);
    expect(composerLeJeu({ regles: {} })).toBe(cat);
    expect(composerLeJeu({ regles: {}, coeur: '5e' })).toBe(cat5e);
  });

  it('une composition refusée lève en nommant son refus', () => {
    expect(() => composerLeJeu({ regles: {}, modifications: renommerLeGroupe('Groupe absent') }))
      .toThrow(`modification orpheline : aucune entrée « ${GROUPE_A_MODIFIER} » dans weaponGroups`);
  });
});
