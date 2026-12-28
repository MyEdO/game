/**
 * La forme d'une Zone d'Effet (`formeDeLaZdE`) : l'axe Zone de Surincantation multiplie la valeur que nomme la Cible,
 * quelle que soit son envergure (LDB 47 l.15) ; la longueur d'une `ligne-largeur` suit la portée effective, Surincantation
 * de Portée comprise (LRCC 23 l.381). Une ligne n'a pas de diamètre, sa visée se borne à sa longueur.
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { formeDeLaZdE, porteeDeLaVisee, zdeDiameterMeters } from './magic';
import type { SpellRange, SpellTarget } from './spellRange';

const LANCEUR = combattantDeTest({ characteristics: { 'force-mentale': 40 } });
const MPT = 2;
const PORTEE_12M: SpellRange = { kind: 'distance', value: 12, unite: 'm' };

const forme = (target: SpellTarget, paliers: { zone: number; range: number }, range: SpellRange = PORTEE_12M) =>
  formeDeLaZdE({ target, range, famille: 'arcane' }, LANCEUR, paliers, MPT);

describe('formeDeLaZdE : l’axe Zone multiplie la dimension que nomme la Cible', () => {
  it.each<[string, SpellTarget, unknown, unknown]>([
    ['rayon', { kind: 'area', span: 'radius', metres: 4 }, { kind: 'disque', rayon: 2 }, { kind: 'disque', rayon: 4 }],
    ['diamètre', { kind: 'area', span: 'diameter', metres: { bonusOf: 'force-mentale' } }, { kind: 'disque', rayon: 1 }, { kind: 'disque', rayon: 2 }],
    ['largeur d’une ligne', { kind: 'area', span: 'ligne-largeur', metres: 6 }, { kind: 'ligne', largeurM: 3, longueur: 6 }, { kind: 'ligne', largeurM: 7, longueur: 6 }],
    ['longueur d’une ligne', { kind: 'area', span: 'ligne-longueur', metres: 8, largeurM: 1 }, { kind: 'ligne', largeurM: 1, longueur: 4 }, { kind: 'ligne', largeurM: 1, longueur: 8 }],
  ])('%s : un pas de Zone double la valeur', (_nom, target, sans, avecUnPas) => {
    expect([forme(target, { zone: 0, range: 0 }), forme(target, { zone: 1, range: 0 })]).toEqual([sans, avecUnPas]);
  });

  it('la longueur d’une ligne-largeur est la portée effective : un pas de Portée l’allonge', () => {
    const target: SpellTarget = { kind: 'area', span: 'ligne-largeur', metres: 2 };
    expect(forme(target, { zone: 0, range: 1 })).toEqual({ kind: 'ligne', largeur: 1, longueur: 12 });
  });

  it('le diamètre suit les pas de Zone', () => {
    const target: SpellTarget = { kind: 'area', span: 'radius', metres: 4 };
    expect([0, 1].map((pas) => zdeDiameterMeters({ target }, LANCEUR, pas))).toEqual([8, 16]);
  });

  it('une ligne n’a pas de diamètre ; sa visée se borne à sa longueur, même sous Portée « Vous »', () => {
    const target: SpellTarget = { kind: 'area', span: 'ligne-longueur', metres: { charOf: 'force-mentale' }, largeurM: 1 };
    const ligne = forme(target, { zone: 0, range: 0 }, { kind: 'self' });
    expect([zdeDiameterMeters({ target }, LANCEUR, 0), ligne, porteeDeLaVisee(ligne, { range: { kind: 'self' } }, LANCEUR, 0, MPT)])
      .toEqual([null, { kind: 'ligne', largeur: 1, longueur: 20 }, 20]);
  });
});
