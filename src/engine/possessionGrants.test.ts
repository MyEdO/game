import { describe, it, expect } from 'vitest';
import { possessionGrantsFromRefs } from './possessionGrants';
import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { makeRNG } from './dice';
import { auxDes } from './dice.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const CAT = catalogueDuBanc();

describe('possessionGrantsFromRefs (#617/#618 SOCLE POSSESSIONS Lot 1)', () => {
  it('{id, type: vehicle} → grant vehicule avec-son-proprietaire, owner = ownerId ; un véhicule à coque est un navire', () => {
    const refs: TrappingRef[] = [{ id: 'chariot-leger', type: 'vehicle' }, { id: 'barque-fluviale', type: 'vehicle' }];
    const commun = { ownerId: 'hero-1', location: { kind: 'avec-son-proprietaire' }, items: [] };
    expect(possessionGrantsFromRefs(refs, 'hero-1', auxDes(makeRNG(1)), 0, CAT)).toMatchObject([
      { nature: 'vehicule', vehicleId: 'chariot-leger', ...commun }, { nature: 'navire', vehicleId: 'barque-fluviale', ...commun },
    ]);
  });

  it('{id, type: creature} → grant bete (ref.id), avec-son-proprietaire, owner = ownerId', () => {
    const refs: TrappingRef[] = [{ id: 'mule', type: 'creature' }];
    const grants = possessionGrantsFromRefs(refs, 'hero-2', auxDes(makeRNG(1)), 0, CAT);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ nature: 'bete', ref: { id: 'mule' }, ownerId: 'hero-2', location: { kind: 'avec-son-proprietaire' }, items: [] });
  });

  it('{id, type: engin} → grant engin (trappingId), avec-son-proprietaire, owner = ownerId (#4143)', () => {
    const refs: TrappingRef[] = [{ id: 'canon-petit', type: 'engin' }];
    const grants = possessionGrantsFromRefs(refs, 'hero-4', auxDes(makeRNG(1)), 0, CAT);
    expect(grants).toEqual([{ nature: 'engin', trappingId: 'canon-petit', ownerId: 'hero-4', location: { kind: 'avec-son-proprietaire' }, items: [] }]);
  });

  it('count.fixed > 1 → autant de grants DISTINCTS (aucun aliasing d\'objet/items/location)', () => {
    const refs: TrappingRef[] = [{ id: 'mule', type: 'creature', count: { fixed: 3 } }];
    const grants = possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT);
    expect(grants).toHaveLength(3);
    expect(grants[0]).not.toBe(grants[1]);
    expect(grants[1]).not.toBe(grants[2]);
    expect(grants[0].items).not.toBe(grants[1].items);
    expect(grants[0].location).not.toBe(grants[1].location);
  });

  it('{id} (objet de sac) et mention ignorés — pas des possessions', () => {
    const refs: TrappingRef[] = [{ id: 'baril' }, { nature: 'personne', label: 'Réseau d\'informateurs' }];
    expect(possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT)).toHaveLength(0);
  });

  it('mix de refs — seules les dotations de possession produisent, dans l\'ordre', () => {
    const refs: TrappingRef[] = [{ id: 'baril' }, { id: 'chariot-leger', type: 'vehicle' }, { id: 'mule', type: 'creature' }, { nature: 'personne', label: 'Serviteur' }];
    const grants = possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT);
    expect(grants.map((g) => g.nature)).toEqual(['vehicule', 'bete']);
  });

  it('{id, type: creature, label} → le label propre de la dotation est transporté sur la PossessionInput', () => {
    const refs: TrappingRef[] = [{ id: 'blaireau', type: 'creature', label: 'Gros blaireau apprivoisé' }];
    const grants = possessionGrantsFromRefs(refs, 'hero-3', auxDes(makeRNG(1)), 0, CAT);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ nature: 'bete', ref: { id: 'blaireau' }, label: 'Gros blaireau apprivoisé' });
  });

  it('{id, type: creature} SANS label → aucun `label` posé (repli sur le libellé de créature via possessionLabel)', () => {
    const refs: TrappingRef[] = [{ id: 'mule', type: 'creature' }];
    const grants = possessionGrantsFromRefs(refs, 'hero-4', auxDes(makeRNG(1)), 0, CAT);
    expect(grants[0]).not.toHaveProperty('label');
  });

  it('{id, type: vehicle, label} → le label propre de la dotation est transporté sur la PossessionInput', () => {
    const refs: TrappingRef[] = [{ id: 'barque-fluviale', type: 'vehicle', label: 'La Perle Grise' }];
    const grants = possessionGrantsFromRefs(refs, 'hero-5', auxDes(makeRNG(1)), 0, CAT);
    expect(grants[0]).toMatchObject({ nature: 'navire', vehicleId: 'barque-fluviale', label: 'La Perle Grise' });
  });

  it('count.roll (1d10) → N tiré via le rouleur canonique, déterministe par seed', () => {
    const refs: TrappingRef[] = [{ id: 'bateau-de-patrouille', type: 'vehicle', count: { roll: { n: 1, sides: 10 } } }];
    const grantsA = possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT);
    const grantsB = possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT);
    const grantsC = possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(2)), 0, CAT);
    expect(grantsA).toHaveLength(grantsB.length);
    expect(grantsA.length).toBeGreaterThanOrEqual(1);
    expect(grantsA.length).toBeLessThanOrEqual(10);
    expect(grantsA.length).not.toBe(grantsC.length);
    expect(grantsA.every((g) => g.nature === 'navire' && g.vehicleId === 'bateau-de-patrouille')).toBe(true);
  });

  it('sans count → 1 grant', () => {
    const refs: TrappingRef[] = [{ id: 'barque-fluviale', type: 'vehicle' }];
    expect(possessionGrantsFromRefs(refs, 'h', auxDes(makeRNG(1)), 0, CAT)).toHaveLength(1);
  });
});
