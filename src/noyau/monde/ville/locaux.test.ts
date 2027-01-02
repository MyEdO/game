import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, sceneDe } from '../../../bati.testkit';
import { dansLeContour } from '../../../geometry/contour';
import { releverLeBati } from '../bati/atelierDuMonde';
import type { Emprise } from '../scene';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { locauxDeLaVille, tenantDuNom } from './locaux';

const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
const batie = (id: string, x: number, label: string, change: Partial<Maison>): Emprise => {
  const e = maison(id, rectangle(x, 0, x + 9, 8), [porte] as Emprise['ajouts']);
  return { ...e, label, batisseur: { ...(e.batisseur as Maison), ...change } };
};
const lit = (x: number, z: number) => ({ id: `lit-${x}`, kind: 'prop' as const, pos: { x: x / 2, y: z / 2 }, facing: 'S' as const, decor: { id: 'lit' as const } });

describe('locauxDeLaVille', () => {
  const emprises = [
    batie('logis', 0, 'Logis de la tisserande Paula', { genre: 'taudis', metier: 'logis' }), batie('forge', 20, 'Atelier du forgeron Otto', { genre: 'taudis', metier: 'forgeron' }),
    batie('remise', 40, 'Remise', { genre: 'taudis', metier: 'remise' }), batie('auberge', 60, 'Le Cygne', { metier: 'logeur' }),
  ];
  const scene = sceneDe(80, emprises, [lit(62, 3), lit(66, 3), lit(75, 3)], [{ id: 'auberge', emprises: ['auberge'] }]);
  const locaux = locauxDeLaVille({
    scene, bati: releverLeBati(scene, decorsDuBati(scene, cat)), cat, quartierDe: (id) => (id === 'forge' ? 'haut' : 'bas'), adresses: [{ id: 'le-cygne', position: { x: 64, z: 4 } }], solSous: (_, niveau) => 0.2 + 3 * niveau,
  });
  const de = (maisonDe: string) => locaux.filter(({ local }) => local.maison === maisonDe);

  it('dit de chaque local son quartier, son métier, qui le nom de la maison y nomme, et l’adresse qu’il sert', () => {
    expect(de('forge').map(({ local: { quartier, metier, tenant } }) => [quartier, metier, tenant])).toEqual([['haut', 'forgeron', 'forgeron Otto']]);
    expect(new Set(de('logis').map(({ local }) => local.tenant))).toEqual(new Set(['tisserande Paula']));
    expect(de('auberge').map(({ local: { adresse, tenant } }) => [adresse, tenant])).toEqual([['le-cygne', undefined]]);
  });

  it('compte les places de ses meubles, d’office ou posés, et rien dans une remise', () => {
    for (const { local, places } of locaux) expect([local.assises, local.postes]).toEqual(['asseoir', 'travailler'].map((usage) => places.filter((p) => p.usage === usage).length));
    expect(de('forge')[0].local.postes).toBeGreaterThan(0);
    for (const { local, places } of locaux) expect(local.personnes).toBeLessThanOrEqual(places.filter((p) => p.usage === 'dormir').length);
    expect(de('logis')[0].local.personnes).toBeGreaterThan(0);
    expect(de('auberge')[0].local.personnes).toBe(2);
    expect(de('remise').map(({ local: { personnes } }) => personnes)).toEqual([0]);
  });

  it('offre de se tenir debout à l’écart les uns des autres, là où un corps tient', () => {
    for (const { places } of locaux) {
      const debout = places.filter((p) => p.usage === 'debout');
      expect(debout.length).toBeGreaterThan(0);
      for (const [i, p] of debout.entries()) expect([p.solM, debout.slice(0, i).every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 0.9 || q.niveau !== p.niveau)]).toEqual([0.2 + 3 * p.niveau, true]);
    }
  });

  it('tient chaque place dans sa maison, au pied du mur de son étage', () => {
    for (const { local, places } of locaux) {
      const x0 = { logis: 0, forge: 20, remise: 40, auberge: 60 }[local.maison]!;
      for (const p of places) expect(dansLeContour({ x: p.x, y: p.z }, [{ x: x0 - 1, y: -1 }, { x: x0 + 10, y: -1 }, { x: x0 + 10, y: 9 }, { x: x0 - 1, y: 9 }])).toBe(true);
    }
  });
});

it('tenantDuNom : l’artisan que dit le nom d’une maison', () => {
  expect(['Atelier de la tisserande Paula', 'Maison du tanneur Jörg', 'Échoppe de l’horloger Emil', 'Logis I', 'Maison du tanneur', 'Le Cygne'].map(tenantDuNom)).toEqual(['tisserande Paula', 'tanneur Jörg', 'horloger Emil', undefined, undefined, undefined]);
});
