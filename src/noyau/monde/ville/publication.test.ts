/** Une rue de quatre maisons, publiée puis ouverte comme l'hôte la lit. MyEdO/game#8166 #8168 */
import { describe, expect, it } from 'vitest';
import { cat, maison, type Maison, rectangle, sceneDe } from '../../../bati.testkit';
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import { releverLeBati } from '../bati/atelierDuMonde';
import type { Emprise } from '../scene';
import { decorsDuBati } from '../volume/passagesDuCorps';
import { journeeDeLaVille, tenuA } from './presences';
import { type GensServis, publierLesGens } from './publication';
import { aLaPart } from './rues';
import { ouvrirLaVille } from './villeServie';

const porte = { type: 'porteDeFacade' as const, modele: 'cintree' as const, cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' };
const batie = (id: string, x: number, change: Partial<Maison>): Emprise => {
  const e = maison(id, rectangle(x, 4, x + 9, 12), [porte] as Emprise['ajouts']);
  return { ...e, batisseur: { ...(e.batisseur as Maison), genre: 'taudis', ...change } };
};
const emprises = [batie('un', 4, { metier: 'logis' }), batie('deux', 18, { metier: 'logis' }), batie('forge', 32, { metier: 'forgeron' })];
const scene = sceneDe(60, emprises), sorties = { taverne: ['puits'], temple: ['puits'], marche: ['puits'], promenade: ['puits'], jeu: ['puits'] };
const vie = (id: string, count: number, reste: object) => ({ id, label: id, habitants: [{ quartier: 'bas', count }], journees: ['jour'], ...reste });
const peuplement = {
  quartiers: [{ id: 'bas', secteurs: ['essai'], sorties }],
  metiers: [vie('forgeron', 1, { ou: [{ ateliers: ['forgeron'] }] }), vie('porteur', 2, { ou: [{ adresses: ['puits'] }] })], situations: [vie('conjoint', 2, { menage: 'conjoint' })],
} as unknown as Peuplement;
const adresses = [{ id: 'puits', position: { x: 30, z: 30 } }];
const { sansToit, sansAtelier, ...publie } = publierLesGens({ scene, bati: releverLeBati(scene, decorsDuBati(scene, cat)), cat, secteurs: [{ id: 'essai', emprises }], peuplement, fiches: [], adresses, effectifs: [] });
const servis = JSON.parse(JSON.stringify(publie)) as GensServis;
const ouverte = ouvrirLaVille(servis, { adresses: new Map([['puits', { arrivee: { x: 30, z: 30 } }]]), places: new Map(), evenements: [], cat });
const jour = journeeDeLaVille(ouverte.ville, 3), a = (id: string, heure: number) => tenuA(jour.get(id)!, (3 + (heure < 5 ? 1 : 0)) * MINUTES_PER_DAY + heure * 60)!.ou;

describe('Les gens publiés d’une ville', () => {
  it('logent et travaillent tous', () => {
    expect([servis.gens.length, sansToit, sansAtelier]).toEqual([5, [], []]);
  });

  it('dorment chacun dans son lit, et le forgeron tient son ouvrage dans sa forge', () => {
    const lits = servis.gens.map(({ id }) => ouverte.placeDe(a(id, 3))!);
    for (const lit of lits) expect([lit.couche !== undefined, lit.solM !== undefined, lit.local !== undefined]).toEqual([true, true, true]);
    expect(new Set(lits.map(({ x, z, solM, couche }) => [x, z, solM, couche].join())).size).toBe(5);
    expect(ouverte.placeDe(a('bas/forgeron/0', 10))).toMatchObject({ local: 'forge', solM: expect.any(Number) });
  });

  it('se tiennent à leur rang devant une adresse', () => {
    expect([0, 1].map((rang) => ouverte.placeDe(a(`bas/porteur/${rang}`, 10))?.devant)).toEqual([{ ref: { adresse: 'puits' }, rang: 0 }, { ref: { adresse: 'puits' }, rang: 1 }]);
  });

  it('vont de leur porte à l’adresse par la rue, sans traverser de maison', () => {
    const chemin = ouverte.rues.chemin(servis.locaux.find((l) => l.maison === 'un')!.acces, { x: 30, z: 30 })!;
    expect(chemin.length).toBeGreaterThan(1);
    for (let part = 0.05; part < 1; part += 0.05) {
      const { x, z } = aLaPart(chemin, part).point;
      expect([4, 18, 32].some((x0) => x > x0 + 0.3 && x < x0 + 8.7 && z > 4.3 && z < 11.7), `${x} ${z}`).toBe(false);
    }
  });
});
