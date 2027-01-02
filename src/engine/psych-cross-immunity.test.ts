import { describe, it, expect } from 'vitest';
import { clearPsychOf, endEncounterPsych, fearSourceFor, psychImmuneToFrom, psychologiesEclipsees, sourceCombattant, type PsychAffliction } from './psychology';
import { applyOps } from './ops';
import { opPsy } from './psych/opsPsy';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { faitsDe } from './faits';
import type { Combatant } from './types';
import { ciblePsy } from './psych/ciblage';

const C = (o: Partial<Combatant>): Combatant => ({ conditions: [], skills: [], id: 'c', label: 'C', camp: 'groupe', ...o }) as unknown as Combatant;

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

const CAT = catalogueDeTest(LIVRE_DE_LA_PSYCHOLOGIE);
const porteur = (psychState: PsychAffliction[], over: Partial<Combatant> = {}) => combattantDeTest({ id: 'c', camp: 'groupe', psychState, ...over });
const ANIMOSITE: PsychAffliction = { type: 'animosite', cible: ciblePsy.groupe('nain'), active: true };
const poser = (c: Combatant, op: Parameters<typeof applyOps>[1][number]) => faitsDe(applyOps(c, [op], { auteurId: null, idNeuf: idsDeTest, catalogue: CAT }));
const psy = (id: string, valeur: 1 | -1) => expect.objectContaining({ genre: 'psychologie', cible: 'c', id, valeur });

describe('l’éclipse se joue à la pose, dans l’op `beginPsych` (LDB 21 l.21)', () => {
  it('une Peur sourcée ou une Haine qui entre annule l’Animosité, une seule sortie dite', () => {
    for (const op of [opPsy.pose('peur', { indice: 2, sourceId: 'x', calmeDR: 0 }), opPsy.pose('haine', { cible: ciblePsy.groupe('elfe'), active: true })]) {
      const c = porteur([{ ...ANIMOSITE }]);
      expect(poser(c, op)).toEqual([psy(op.op === 'beginPsych' ? op.psychType.id : '', 1), psy('animosite', -1)]);
      expect(c.psychState![0].active).toBe(false);
      expect(poser(c, op), 'la pose redite ne redit rien').toEqual([]);
    }
  });

  it('une Peur posée surmontée n’annule rien', () => {
    const c = porteur([{ ...ANIMOSITE }]);
    expect(poser(c, opPsy.pose('peur', { indice: 2, sourceId: 'x', calmeDR: 2, surmontee: true }))).toEqual([]);
    expect(c.psychState![0].active).toBe(true);
  });

  it('l’Animosité qui entre sous une Peur portée cède aussitôt', () => {
    const c = porteur([{ type: 'peur', sourceId: 'x', indice: 2, calmeDR: 0 }]);
    expect(poser(c, opPsy.pose('animosite', { cible: ciblePsy.groupe('nain'), active: true }))).toEqual([psy('animosite', 1), psy('animosite', -1)]);
    expect(c.psychState![1].active).toBe(false);
  });
});

describe('une purge dit la sortie de chaque affliction ACTIVE qu’elle retire', () => {
  /** Une Peur active, une surmontée et un Trait éteint, de la source `x`, nés d’un Test. */
  const portees = (): PsychAffliction[] => [
    { type: 'peur', sourceId: 'x', indice: 2, calmeDR: 0, fromTest: true },
    { type: 'peur', sourceId: 'x', cause: 'intimider', indice: 1, calmeDR: 1, surmontee: true, fromTest: true },
    { type: 'camaraderie', sourceId: 'x', cible: ciblePsy.groupe('nain'), active: false, fromTest: true },
  ];

  it('`endEncounterPsych` (LDB 21 l.9)', () => {
    const c = porteur([...portees(), { type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }]);
    expect(faitsDe(endEncounterPsych(c, CAT))).toEqual([psy('peur', -1)]);
    expect(c.psychState!.map((p) => p.type), 'la pose sans Test demeure').toEqual(['haine']);
  });

  it('`clearPsychOf` (LDB 21 l.25)', () => {
    const c = porteur([...portees(), { type: 'peur', sourceId: 'autre', indice: 1, calmeDR: 0 }]);
    expect(faitsDe(clearPsychOf([c], 'x', CAT))).toEqual([psy('peur', -1)]);
    expect(c.psychState!.map((p) => p.sourceId)).toEqual(['autre']);
  });

  it('l’op `suppressPsych` (LDB 43 l.70)', () => {
    const c = porteur(portees(), { psychTraits: [{ type: 'camaraderie', cible: ciblePsy.groupe('nain') }] });
    expect(poser(c, { op: 'suppressPsych' }).filter((f) => f.genre === 'psychologie')).toEqual([psy('peur', -1)]);
    expect(c.psychState).toEqual([]);
  });
});
