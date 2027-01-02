import { describe, expect, it } from 'vitest';
import { aLaPart, ouvrirLesRues, releverLesRues } from './rues';

/** Deux rues que sépare un pâté de maisons percé d'une ruelle de 1,2 m, et une cour close. */
const PLEINS = [{ x0: 10, z0: 10, x1: 40, z1: 29 }, { x0: 10, z0: 30.2, x1: 40, z1: 50 }, { x0: 60, z0: 20, x1: 80, z1: 21 }, { x0: 60, z0: 39, x1: 80, z1: 40 }, { x0: 60, z0: 20, x1: 61, z1: 40 }, { x0: 79, z0: 20, x1: 80, z1: 40 }];
const tient = ({ x, z }: { x: number; z: number }) => x > 0 && z > 0 && x < 90 && z < 60 && PLEINS.every((p) => x < p.x0 - 0.3 || x > p.x1 + 0.3 || z < p.z0 - 0.3 || z > p.z1 + 0.3);
const passe = (a: { x: number; z: number }, b: { x: number; z: number }) => Array.from({ length: 21 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / 20, z: a.z + (b.z - a.z) * i / 20 })).every(tient);
const rues = ouvrirLesRues(JSON.parse(JSON.stringify(releverLesRues({ x0: 0, z0: 0, x1: 90, z1: 60 }, tient, passe))));
const longueur = (c: readonly { x: number; z: number }[]) => c.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - c[i].x, p.z - c[i].z), 0);

describe('les rues d’une ville', () => {
  it('mènent par la ruelle, sans traverser un mur', () => {
    const chemin = rues.chemin({ x: 5, z: 30 }, { x: 45, z: 30 })!;
    expect(longueur(chemin)).toBeLessThan(46);
    expect(chemin.slice(1, -1).every(tient)).toBe(true);
  });
  it('contournent le pâté quand la ruelle est loin, et partent d’un seuil pris dans le mur', () => {
    const chemin = rues.chemin({ x: 25, z: 10 }, { x: 25, z: 50 })!;
    expect(longueur(chemin)).toBeGreaterThan(55);
    expect(chemin[0]).toEqual({ x: 25, z: 10 });
  });
  it('ne mènent pas dans une cour close', () => expect(rues.chemin({ x: 5, z: 5 }, { x: 70, z: 30 })).toBeUndefined());
  it('se lisent à toute part du trajet', () => {
    const coude = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 30 }];
    expect(aLaPart(coude, 0)).toEqual({ point: { x: 0, z: 0 }, suivant: 1 });
    expect(aLaPart(coude, 0.5)).toEqual({ point: { x: 10, z: 10 }, suivant: 2 });
    expect(aLaPart(coude, 1)).toEqual({ point: { x: 10, z: 30 }, suivant: 2 });
  });
});
