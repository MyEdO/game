import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, sceneDe } from '../../../bati.testkit';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { dansLeContour } from '../../../geometry/contour';
import { releverLeBati } from '../bati/atelierDuMonde';
import { boucheLaVitre } from '../bati/vitres';
import type { Emprise } from '../scene';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { seGenent } from './mobilier';
import { mobilierDOffice } from './mobilierDOffice';
import { METIERS } from './metiers';

const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
const fenetre = { type: 'fenetre' as const, cote: 0, x: 0, y: 2, z: 0, w: 1.2, h: 1.2, couleur: '#6e4a2f', graine: 1 };
const logis = (id: string, x: number, change: Partial<Maison> = {}, [large, profond] = [9, 8]): Emprise => {
  const e = maison(id, rectangle(x, 0, x + large, profond), [porte, fenetre] as Emprise['ajouts']);
  return { ...e, batisseur: { ...(e.batisseur as Maison), ...change } };
};
const meubler = (emprises: Emprise[], batiments?: Parameters<typeof sceneDe>[3]) => {
  const scene = sceneDe(40, emprises, [], batiments), bati = releverLeBati(scene, decorsDuBati(scene, cat));
  return { bati, maisons: mobilierDOffice(scene, bati, cat) };
};

describe('mobilierDOffice', () => {
  it('meuble chaque niveau d’une maison que personne n’a décrite, sans barrer porte, escalier ni fenêtre', () => {
    const { bati, maisons: [m] } = meubler([logis('a', 0)]), meubles = m.meubles(), { plan } = bati.batiments[0];
    expect(new Set(meubles.map(({ niveau }) => niveau))).toEqual(new Set(plan.planchers.map(({ niveau }) => niveau)));
    for (const { contour, sol, haut, niveau } of meubles) {
      const plancher = plan.planchers.find((c) => c.niveau === niveau)!;
      expect(contour.every((p) => dansLeContour(p, plancher.contour))).toBe(true);
      expect(plancher.trous.some((t) => seGenent(t, contour, 0))).toBe(false);
      expect(bati.portes.some(({ x, z, baseM = 0 }) => Math.abs(baseM - sol) < 1 && dansLeContour({ x, y: z }, contour))).toBe(false);
      expect(bati.vitres.get('a')!.some((v) => boucheLaVitre(v, { contour, bas: sol, haut: sol + haut }))).toBe(false);
    }
    for (const [i, a] of meubles.entries()) for (const b of meubles.slice(i + 1)) if (a.niveau === b.niveau) expect(seGenent(a.contour, b.contour, 0)).toBe(false);
  });
  it('rend les mêmes meubles à chaque lecture de la ville', () => {
    const lire = () => meubler([logis('a', 0)]).maisons[0].meubles();
    expect(lire()).toEqual(lire());
  });
  it('tient au rez-de-chaussée l’atelier du métier, et un lit dans le logis d’un seul niveau', () => {
    const { maisons } = meubler([logis('forge', 0, { metier: 'forgeron' }), logis('masure', 12, { genre: 'taudis', floors: 1, h: 3.4, rise: 1.4 })]);
    const [forge, masure] = maisons.map((m) => m.meubles());
    expect(forge.filter((m) => m.niveau === 0).map(({ prop }) => prop)).toContain(METIERS.forgeron.dedans[1]);
    expect(masure.some(({ prop }) => /paillasse|grabat|couchette|chiffons/.test(prop))).toBe(true);
  });
  it('n’y pose aucun décor à conduit, que sa cheminée ne sert pas, et n’y dresse la table qu’une fois par pièce, le milieu d’une grande garni aussi', () => {
    const { maisons: [forge, grande] } = meubler([logis('forge', 0, { metier: 'forgeron' }), logis('grande', 12, { genre: 'marchand' }, [22, 14])]);
    expect([...forge.meubles(), ...grande.meubles()].filter(({ prop }) => entreeDe('props', prop, cat)?.conduit)).toEqual([]);
    expect(grande.meubles().filter(({ prop, niveau }) => niveau === 0 && /^table-(dressee|a-balustres)$/.test(prop))).toHaveLength(1);
    expect(grande.meubles().filter(({ prop, niveau, x, z }) => niveau === 0 && !/^(table|chaise|tapis)/.test(prop) && Math.min(x - 12, 34 - x, z, 14 - z) > 1.5).length).toBeGreaterThan(1);
  });
  it('laisse à elle-même la maison qu’un bâtiment décrit', () => {
    const piece = { id: 'salle', label: 'Salle', niveau: 0, contour: [{ x: 0.3, z: 0.3 }, { x: 8.7, z: 0.3 }, { x: 8.7, z: 7.7 }, { x: 0.3, z: 7.7 }] };
    expect(meubler([logis('a', 0), logis('b', 12)], [{ id: 'a', emprises: ['a'], pieces: [piece] }]).maisons.map(({ emprise }) => emprise)).toEqual(['b']);
  });
});
