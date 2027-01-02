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
import { atteindre } from './verifications';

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
    expect(forge.filter((m) => m.niveau === 0).map(({ prop }) => prop)).toContain(METIERS.forgeron.dedans![1]);
    expect(masure.some(({ prop }) => /paillasse|grabat|couchette|chiffons/.test(prop))).toBe(true);
  });
  it.each([
    ['dispensaire', 'lit-de-dispensaire'], ['tribunal', 'bureau-aux-registres'], ['bains', 'baignoire-au-drap'], ['chenil', 'chien'], ['musee', 'heaumes-empanaches|vitrine-d-histoire-naturelle'], ['grenier', 'bac-a-grain'],
  ] as const)('tient au rez-de-chaussée ce qu’on attend du métier « %s »', (metier, attendu) => {
    const [m] = meubler([logis('a', 0, { metier }, [16, 11])]).maisons;
    expect(m.meubles().filter(({ niveau }) => niveau === 0).map(({ prop }) => prop).filter((prop) => attendu.split('|').includes(prop))).not.toEqual([]);
  });
  it('n’y pose aucun décor à conduit, que sa cheminée ne sert pas, et n’y dresse la table qu’une fois par pièce, le milieu d’une grande garni aussi', () => {
    const { bati, maisons: [forge, grande] } = meubler([logis('forge', 0, { metier: 'forgeron' }), logis('grande', 12, { genre: 'marchand' }, [22, 14])]);
    expect([...forge.meubles(), ...grande.meubles()].filter(({ prop }) => entreeDe('props', prop, cat)?.conduit)).toEqual([]);
    const pieces = bati.batiments[1].plan.planchers[0].pieces, tables = grande.meubles().filter(({ prop, niveau }) => niveau === 0 && prop === 'table-dressee');
    expect(tables.length).toBeGreaterThan(0);
    expect(pieces.filter(({ contour }) => tables.filter(({ x, z }) => dansLeContour({ x, y: z }, contour)).length > 1)).toEqual([]);
    const enclumes = forge.meubles().filter(({ prop }) => prop === 'enclume').length;
    expect([enclumes > 0, enclumes <= 3]).toEqual([true, true]);
    expect(grande.meubles().filter(({ prop, niveau, x, z }) => niveau === 0 && !/^(table|chaise|tapis)/.test(prop) && Math.min(x - 12, 34 - x, z, 14 - z) > 1.5).length).toBeGreaterThan(1);
  });
  it('coupe les grands niveaux d’une maison en pièces où l’on entre de la rue, la boutique devant et le logis derrière, et dalle le sol de qui travaille au feu', () => {
    const { bati, maisons: [forge] } = meubler([logis('forge', 0, { metier: 'forgeron' }, [16, 11]), logis('petite', 30, {}, [6, 5])]);
    const [{ plan }, petite] = bati.batiments, rez = plan.planchers.find((c) => c.niveau === 0)!;
    expect(rez.pieces.length).toBeGreaterThan(2);
    expect([plan.dallage, petite.plan.dallage, petite.plan.planchers[0].pieces.length]).toEqual([true, false, 0]);
    const cherchees = plan.planchers.flatMap(({ pieces }) => pieces.map(({ id }) => id));
    expect(cherchees.filter((id) => !atteindre(plan, {}).pieces.has(id))).toEqual([]);
    const { x, z, nx, nz } = bati.portes.find(({ emprise, baseM = 0 }) => emprise === 'forge' && baseM < 1)!, dedans = { x: x - 0.6 * nx, y: z - 0.6 * nz };
    const boutique = rez.pieces.find(({ contour }) => dansLeContour(dedans, contour))!.contour, sienne = (m: { x: number; z: number }) => dansLeContour({ x: m.x, y: m.z }, boutique);
    const auRez = forge.meubles().filter(({ niveau }) => niveau === 0);
    expect(auRez.filter(({ prop }) => prop === 'enclume').every(sienne)).toBe(true);
    expect(auRez.some((m) => !sienne(m))).toBe(true);
  });
  it('couche, attable et fait travailler chaque logement, et laisse vide la cage qu’ils partagent', () => {
    const { bati, maisons } = meubler([
      logis('immeuble', 0, { genre: 'taudis', floors: 3, h: 9.6 }, [12, 9]), logis('modeste', 14, { genre: 'artisan' }), logis('boutique', 25, { metier: 'negociant' }), logis('soupe', 36, { genre: 'quais', metier: 'traiteur', floors: 1, h: 3.4 }, [10, 9]),
    ]);
    const usages = (prop: string) => entreeDe('props', prop, cat)!.places?.map(({ usage }) => usage) ?? [], [{ pieces }] = bati.batiments;
    expect(maisons.map((m) => [m.emprise, m.manques()])).toEqual([['immeuble', []], ['modeste', []], ['boutique', []], ['soupe', []]]);
    const dans = (p: NonNullable<typeof pieces>[number]) => maisons[0].meubles().filter((m) => m.niveau === p.niveau && dansLeContour({ x: m.x, y: m.z }, p.contour.map(({ x, z }) => ({ x, y: z }))));
    expect(pieces!.filter((p) => p.commune).flatMap(dans)).toEqual([]);
    for (const local of new Set(pieces!.flatMap((p) => p.local?.id ?? []))) {
      expect(pieces!.filter((p) => p.local?.id === local).flatMap(dans).filter(({ prop }) => usages(prop).includes('asseoir')).length).toBeGreaterThan(1);
    }
    expect(pieces!.some((p) => p.commune)).toBe(true);
  });
  it('dit le lit qui manque à un logis, ou qu’on y mure, et le poste qui manque à un atelier, dont l’artisan peut loger ailleurs', () => {
    const { maisons: [m, forge] } = meubler([logis('logis', 0), logis('forge', 12, { metier: 'forgeron' })]), dit = (prop: string, usage: string) => entreeDe('props', prop, cat)!.places?.some((p) => p.usage === usage);
    expect(m.manques(m.meubles().filter(({ prop }) => !dit(prop, 'dormir')))).toEqual(['lit']);
    expect(forge.manques(forge.meubles().filter(({ prop }) => !dit(prop, 'travailler')))).toEqual(['poste']);
    expect(forge.manques(forge.meubles().filter(({ prop }) => !dit(prop, 'dormir')))).toEqual([]);
    const lit = m.meubles().find(({ prop }) => dit(prop, 'dormir'))!, autour = [-1.9, -0.95, 0, 0.95, 1.9].flatMap((u) => [-1.9, -0.95, 0.95, 1.9].flatMap((v) => [[u, v], [v, u]]));
    expect(m.manques([lit])).toEqual([]);
    expect(m.manques([lit, ...autour.map(([u, v]) => ({ ...lit, prop: 'caisse', x: lit.x + u, z: lit.z + v }))])).toEqual(['lit']);
  });
  it('couche sur une paillasse celui dont le logis ne tient aucun lit', () => {
    const { maisons: [m] } = meubler([logis('masure', 0, { genre: 'artisan', floors: 1, h: 3.4 }, [4, 2.3])]);
    expect([m.manques(), m.meubles().some(({ prop }) => prop === 'paillasse')]).toEqual([[], true]);
  });
  it('laisse à elle-même la maison qu’un bâtiment décrit', () => {
    const piece = { id: 'salle', label: 'Salle', niveau: 0, contour: [{ x: 0.3, z: 0.3 }, { x: 8.7, z: 0.3 }, { x: 8.7, z: 7.7 }, { x: 0.3, z: 7.7 }] };
    expect(meubler([logis('a', 0), logis('b', 12)], [{ id: 'a', emprises: ['a'], pieces: [piece] }]).maisons.map(({ emprise }) => emprise)).toEqual(['b']);
  });
});
