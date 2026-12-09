/**
 * Une règle réglée dans la partie branchée recompose son catalogue sur les documents qu'il porte déjà : une fixture posée
 * avant (`allumerLesEtapes`) le reste. #6498
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { allumerLesEtapes, reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { profilDeVoyageDeLaRoute } from './worldMap';
import { regle } from '../data/schemas/catalogue/catalogue';
import { EMPIRE } from '../engine/profilsDeVoyageDeTest.testkit';

describe('les règles de la partie branchée', () => {
  it('régler puis rétablir une règle garde les profils de voyage de la fixture', () => {
    const banc = ouvrirLeBanc();
    const profilParDefaut = () => profilDeVoyageDeLaRoute(null, 'r1', banc.getState().catalogue).id;
    allumerLesEtapes();
    expect(profilParDefaut()).toBe(EMPIRE);

    reglerLaPartie('voyage-attraper-froid', true);
    expect(regle('voyage-attraper-froid', banc.getState().catalogue)).toBe(true);
    expect(profilParDefaut()).toBe(EMPIRE);

    retablirLaPartie('voyage-attraper-froid');
    expect(regle('voyage-attraper-froid', banc.getState().catalogue)).toBe(false);
    expect(profilParDefaut()).toBe(EMPIRE);
  });
});
