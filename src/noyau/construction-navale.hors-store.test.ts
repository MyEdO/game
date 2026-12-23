/**
 * UN BATEAU CONSTRUIT AU RABAIS DE BOIS (Boatbuilding, MyEdO/game#5480 lot E-b) : la composition choisit le bateau parmi
 * ceux de l'Effet, puis le Bois pris au lieu, de 0 au Bois du lieu et au plus que le prix du bateau n'en couvre ; le
 * héros paie le prix rabattu de 2 couronnes par point de Bois et le Bois est pris au fret du lieu ; le navire est au
 * héros, au lieu de la colonie. Lustria 88 l.29-35
 */
import { describe, expect, it } from 'vitest';
import { BARQUE, BOIS, CHANTIER, colonieDeBanc, COMPTOIR, CONSTRUCTION, ESQUIF } from './colonie-lustrienne.testkit';
import { pratiquer } from './interlude.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { fretDuLieu } from './etatsDesLieux';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import type { Banc } from './banc.testkit';

const bourse = (banc: Banc) => toBrass(bourseOf(banc.getState().party[0]));
const reglage = (banc: Banc, axe: 'possession' | 'montant') => reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, 'colon');

describe('Construction navale (Lustria 88 l.29-35)', () => {
  it('offre chaque bateau de l’Effet, puis borne le Bois au fret du lieu et au prix du bateau', () => {
    const banc = colonieDeBanc({ sortes: [CHANTIER], bois: 40, interlude: true });
    banc.actions.fenetreChoisir('interlude', 'activite', CONSTRUCTION, 'colon');
    const bateaux = (reglage(banc, 'possession').valeurs ?? []).map((v) => v.valeur);
    banc.actions.fenetreChoisir('interlude', 'possession', BARQUE, 'colon');
    const barque = reglage(banc, 'montant').bornes;
    banc.actions.fenetreChoisir('interlude', 'possession', ESQUIF, 'colon');
    expect([bateaux, barque, reglage(banc, 'montant').bornes]).toEqual([[BARQUE, ESQUIF], { min: 0, max: 3, pas: 1 }, { min: 0, max: 22, pas: 1 }]);
  });

  it('le héros paie le prix rabattu de 2 couronnes par point de Bois, le Bois est pris au lieu, le navire est à lui, au lieu', () => {
    const banc = colonieDeBanc({ sortes: [CHANTIER], bois: 40, interlude: true });
    const avant = bourse(banc);
    pratiquer(banc.getState, 'colon', CONSTRUCTION, { possession: ESQUIF, montant: 10 });
    const navire = banc.getState().possessions.find((p) => p.nature === 'navire');
    expect([avant - bourse(banc), fretDuLieu(banc.getState(), COMPTOIR, BOIS), navire && { ownerId: navire.ownerId, vehicleId: navire.vehicleId, location: navire.location }])
      .toEqual([25 * 240, 30, { ownerId: 'colon', vehicleId: ESQUIF, location: { kind: 'au-lieu', ref: { lieu: COMPTOIR } } }]);
  });

  it('un Bois au-delà de sa borne ne construit rien', () => {
    const banc = colonieDeBanc({ sortes: [CHANTIER], bois: 40, interlude: true });
    pratiquer(banc.getState, 'colon', CONSTRUCTION, { possession: BARQUE, montant: 4 });
    expect([banc.getState().possessions, fretDuLieu(banc.getState(), COMPTOIR, BOIS)]).toEqual([[], 40]);
  });
});
