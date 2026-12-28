/**
 * Un seul prédicat refuse tout gain d'élan (`peutGagnerLElan`) : au porteur distrait (LDB 10 l.364 ; CRB 021 l.199), et
 * au porteur d'une Psychologie active dont l'entrée refuse le gain (`pasDeGainDElan`, CRB 041 l.25). Chaque chemin qui
 * écrit un gain le lit : `elanApresGain`, `gagnerLElan`, `completerLElan`, et le gain de combat (`campGain`), qui marque seul
 * l'Avantage gagné ce Round (LDB 14 l.219).
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { combattantDeTest, distraitDeTest } from '../../engine/combattantDeTest.testkit';
import { completerLElan, elanApresGain, elanDe, gagnerLElan, plafondDElan } from '../../engine/elan';
import { elanFixe } from '../../engine/elan.testkit';
import type { Combatant } from '../../engine/types';
import { campGain } from './advantagePool';

const SANS_ELAN = 'sans-elan-de-fixture';
const CAT = catalogueAvec({ 'psychology.json': [{
  id: SANS_ELAN, type: 'psychology', label: SANS_ELAN, desc: SANS_ELAN, marqueCouleur: '#606060', rendu: null, targets: ['groupe'],
  pasDeGainDElan: true, source: { book: 'core-rulebook-5e', page: 1 },
}] } as never, { regles: {}, coeur: '5e' });

/** Les porteurs qui ne gagnent rien, et le témoin qui gagne. */
const PORTEURS: [string, () => Combatant, number][] = [
  ['distrait', () => combattantDeTest({ advantage: elanFixe(0), activeEffects: [distraitDeTest()] }), 0],
  ['sous une Psychologie active sans gain', () => combattantDeTest({ advantage: elanFixe(0), psychState: [{ type: SANS_ELAN, active: true }] } as never), 0],
  ['la même Psychologie inactive (témoin)', () => combattantDeTest({ advantage: elanFixe(0), psychState: [{ type: SANS_ELAN, active: false }] } as never), 1],
  ['libre (témoin)', () => combattantDeTest({ advantage: elanFixe(0) }), 1],
];

describe('gain d’élan refusé', () => {
  it.each(PORTEURS)('%s : elanApresGain', (_nom, porteur, attendu) => {
    const c = porteur();
    expect(elanApresGain(0, 1, plafondDElan(c, CAT), 'contenu', c, CAT)).toBe(attendu);
  });

  it.each(PORTEURS)('%s : gagnerLElan', (_nom, porteur, attendu) => {
    const c = porteur();
    gagnerLElan(c, 1, 'contenu', CAT);
    expect(elanDe(c)).toBe(attendu);
  });

  it.each(PORTEURS)('%s : completerLElan', (_nom, porteur, attendu) => {
    const c = porteur();
    completerLElan(c, 1, CAT);
    expect(elanDe(c)).toBe(attendu);
  });

  it.each(PORTEURS)('%s : campGain, et l’Avantage gagné ce Round sur le seul gain', (_nom, porteur, attendu) => {
    const c = porteur();
    campGain((() => ({ battle: null, catalogue: CAT, pendingLogQueue: [] })) as never, c, 1, 'contenu');
    expect({ elan: elanDe(c), gagneCeRound: c.gainedAdvThisRound }).toEqual({ elan: attendu, gagneCeRound: attendu > 0 ? true : undefined });
  });
});
