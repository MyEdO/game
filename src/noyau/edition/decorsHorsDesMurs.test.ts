import { describe, expect, it } from 'vitest';
import { cat, enCases, maison, rectangle, rep } from '../../bati.testkit';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { decorsHorsDesMurs } from './decorsHorsDesMurs';
import { poserLeMeuble } from './meublesDuTrace';

const pose = (id: string, x: number, z: number): DecorPose => poserLeMeuble([], id, 'fontaine', { x, z, lacet: 0, niveau: 0 }, rep, cat)[0];
const terrasses = [{ id: 't', altitudeM: 3, contour: enCases(rectangle(0, 0, 20, 20)) }];
const ville = (decors: DecorPose[], emprises = [maison('m', rectangle(40, 0, 50, 10), [])]) => ({ emprises, decors, terrasses });

describe('decorsHorsDesMurs', () => {
  it('écarte du bord d’une terrasse le décor qu’il traverse, du même côté, et laisse les autres', () => {
    const prise = pose('prise', 19.6, 10), libre = pose('libre', 8, 8), decors = [prise, libre], { ecartes, coinces } = decorsHorsDesMurs(decors, ville(decors), rep, cat);
    expect([...ecartes.keys()]).toEqual([prise]);
    expect(ecartes.get(prise)!.pos.x).toBeLessThan(prise.pos.x);
    expect(coinces).toEqual([]);
    const suite = [ecartes.get(prise)!, libre];
    expect(decorsHorsDesMurs(suite, ville(suite), rep, cat).ecartes.size).toBe(0);
  });
  it('sort d’une façade ce qu’elle traverse, et ne touche ni le dedans d’une maison ni un autre secteur', () => {
    const prise = pose('prise', 39.6, 5), dedans = pose('dedans', 45, 5), decors = [prise, dedans];
    expect([...decorsHorsDesMurs(decors, ville(decors), rep, cat).ecartes.keys()]).toEqual([prise]);
    expect(decorsHorsDesMurs([dedans], ville(decors), rep, cat).ecartes.size).toBe(0);
  });
});
