import { describe, it, expect } from 'vitest';
import { fearSourceFor, psychImmuneToFrom, psychologiesEclipsees, sourceCombattant } from './psychology';
import { faitsDe } from './faits';
import type { Combatant } from './types';
import { ciblePsy } from './psych/ciblage';
import { combattantDeTest } from './combattantDeTest.testkit';

const C = (o: Partial<Combatant>): Combatant => combattantDeTest({ id: 'c', label: 'C', camp: 'groupe', ...o });

/** Les ids des afflictions de `c` qu'éclipse un effet dominant (`psychologiesEclipsees`). */
const eclipsees = (c: Combatant): string[] => faitsDe(psychologiesEclipsees(c)).flatMap((f) => (f.genre === 'psychologie' && 'id' in f ? [f.id] : []));

/** Immunités psychologiques croisées (LDB 21), pilotées par psychology.json (`immuneToFromTarget`,
 *  `endedByOtherPsych`) — aucune entité nommée dans le moteur. */
describe('Immunités psychologiques croisées (LDB 21) — data-driven', () => {
  it('Haine immunise à la PEUR du groupe haï (mais PAS la Terreur)', () => {
    const hater = C({ psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }] });
    expect(psychImmuneToFrom(hater, sourceCombattant(C({ groups: ['elfe'] })), 'peur')).toBe(true);
    expect(fearSourceFor(hater, sourceCombattant(C({ groups: ['elfe'], causesPeur: 2 })))).toBeNull(); // Peur annulée
    expect(fearSourceFor(hater, sourceCombattant(C({ groups: ['elfe'], causesTerreur: 2 })))).toEqual({ kind: 'terreur', indice: 2 }); // Terreur passe
  });

  it('Haine n’immunise PAS contre un autre groupe', () => {
    const hater = C({ psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }] });
    expect(psychImmuneToFrom(hater, sourceCombattant(C({ groups: ['orque'] })), 'peur')).toBe(false);
    expect(fearSourceFor(hater, sourceCombattant(C({ groups: ['orque'], causesPeur: 2 })))).toEqual({ kind: 'peur', indice: 2 });
  });

  it('Haine INACTIVE (Test réussi) n’immunise pas', () => {
    const hater = C({ psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: false }] });
    expect(psychImmuneToFrom(hater, sourceCombattant(C({ groups: ['elfe'] })), 'peur')).toBe(false);
  });

  it('Animosité est annulée par un effet psy DOMINANT actif (Peur)', () => {
    const c = C({ psychState: [
      { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true },
      { type: 'peur', sourceId: 'x', indice: 2, calmeDR: 0 } as never, // active : DR cumulé < Indice
    ] });
    expect(eclipsees(c)).toEqual(['animosite']);
    expect(c.psychState!.find((p) => p.type === 'animosite')!.active).toBe(false);
  });

  it('l’Animosité éclipsée par la Peur sort par son fait, à la source de la Peur dominante (LDB 21 l.21)', () => {
    const c = C({ psychState: [
      { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true },
      { type: 'peur', sourceId: 'x', indice: 2, calmeDR: 0 } as never,
    ] });
    expect(psychologiesEclipsees(c)).toMatchObject([
      { sorte: 'fait', fait: { genre: 'psychologie', cible: 'c', id: 'animosite', valeur: -1 }, source: { entite: { kind: 'psychologie', id: 'peur' } } },
    ]);
  });

  it('Animosité SEULE (aucun effet dominant) n’est pas annulée', () => {
    const c = C({ psychState: [{ type: 'animosite', cible: ciblePsy.groupe('nain'), active: true }] });
    expect(eclipsees(c)).toEqual([]);
    expect(c.psychState![0].active).toBe(true);
  });

  it('deux Traits ciblés annulables ne se neutralisent PAS entre eux (aucun n’est dominant)', () => {
    const c = C({ psychState: [
      { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true },
      { type: 'prejuge', cible: ciblePsy.groupe('elfe'), active: true },
    ] });
    expect(eclipsees(c)).toEqual([]);
  });

  it('une Peur SURMONTÉE n’annule pas l’Animosité, quel que soit son cumul (LDB 21 l.25)', () => {
    const c = C({ psychState: [
      { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true },
      { type: 'peur', sourceId: 'x', indice: 2, calmeDR: 0, surmontee: true } as never,
    ] });
    expect(eclipsees(c)).toEqual([]);
  });

  it('une Peur 0 non encore testée est un effet dominant : on y est sujet jusqu’au Test (LDB 21 l.25)', () => {
    const c = C({ psychState: [
      { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true },
      { type: 'peur', sourceId: 'x', indice: 0, calmeDR: 0 } as never,
    ] });
    expect(eclipsees(c)).toEqual(['animosite']);
  });
});
