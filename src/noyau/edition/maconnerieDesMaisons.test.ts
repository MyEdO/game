import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, rep } from '../../bati.testkit';
import { encombrementDHabillage, estHabillageDeMur } from '../../data/schemas/grammaire/encombrementDesAjouts';
import type { Emprise } from '../monde/scene';
import { maconnerLesMaisons } from './maconnerieDesMaisons';

const porte = (cote: number) => ({ type: 'porteDeFacade' as const, modele: 'cintree' as const, cote, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' });
const dePierre = (id: string, x: number, change: Partial<Maison>, ajouts: NonNullable<Emprise['ajouts']> = [porte(2)]): Emprise => {
  const e = maison(id, rectangle(x, 0, x + 14, 8), ajouts), { ossatureBois: _, ...murs } = e.batisseur as Maison;
  return { ...e, batisseur: { ...murs, genre: 'roc', ...change } };
};
const poses = (e: Emprise, modele: string, cote?: number) => (e.ajouts ?? []).filter((a) => a.type === 'applique' && a.modele === modele && (cote === undefined || a.cote === cote));

describe('maconnerLesMaisons', () => {
  it('dresse des contreforts sur les longs murs d’appareil, hors de la porte, un pas entre eux', () => {
    const [e] = maconnerLesMaisons([dePierre('a', 0, {})], [], rep, cat), rue = poses(e, 'contrefort', 2).map((a) => a.x!);
    expect(rue.length).toBeGreaterThanOrEqual(2);
    expect(rue.every((x) => Math.abs(x) > 0.8)).toBe(true);
    expect(rue.slice(1).every((x, i) => x - rue[i] >= 3.2)).toBe(true);
    expect(maconnerLesMaisons([e], [], rep, cat)[0]).toBe(e);
  });
  it('donne au mur lisse son pied, coupé par la porte, et ses angles, sans qu’ils se recouvrent', () => {
    const [e] = maconnerLesMaisons([dePierre('a', 0, { parement: 'lisse', fenetresManuelles: true })], [], rep, cat), batisseur = e.batisseur as Maison;
    expect([poses(e, 'chaine', 2).length, poses(e, 'soubassement', 2).length, poses(e, 'soubassement', 0).length]).toEqual([2, 2, 1]);
    const surLaRue = e.ajouts!.filter(estHabillageDeMur).filter((a) => a.cote === 2).map((a) => ({ x: a.x, ...encombrementDHabillage(a, batisseur) }));
    for (const [i, a] of surLaRue.entries()) for (const b of surLaRue.slice(i + 1)) expect(Math.abs(a.x - b.x) >= a.demi + b.demi - 1e-6 || a.bas >= b.haut - 1e-6 || b.bas >= a.haut - 1e-6).toBe(true);
  });
  it('couronne la porte d’une villa d’un fronton au blason, sous la fenêtre de l’étage, une seule fois', () => {
    const [e] = maconnerLesMaisons([dePierre('v', 0, { genre: 'villas', story: 4, h: 8.4, fenetresManuelles: true })], [], rep, cat), [fronton, ...autres] = poses(e, 'frontonAuBlason', 2);
    expect(autres).toEqual([]);
    expect(encombrementDHabillage(fronton as never, e.batisseur as Maison).bas).toBeGreaterThan(2.1);
    expect(maconnerLesMaisons([e], [], rep, cat)[0]).toBe(e);
  });
  it('laisse tels quels les pans de bois et le mur contre lequel un voisin se tient', () => {
    const bois = maison('b', rectangle(40, 0, 54, 8), []), [e, laissee] = maconnerLesMaisons([dePierre('a', 0, {}), bois], [maison('c', rectangle(0, 8.4, 14, 16), [])], rep, cat);
    expect(laissee).toBe(bois);
    expect([poses(e, 'contrefort', 2).length, poses(e, 'contrefort', 0).length > 0]).toEqual([0, true]);
  });
});
