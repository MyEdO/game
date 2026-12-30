import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import type { DecorPose } from '../../data/schemas/grammaire/entiteDeScene';
import { creerEmprise } from '../monde/bati/tracerEmprise';
import type { Emprise } from '../monde/scene';
import { empriseNeuve } from './formulaireDEmprise';
import { interieurDuTrace } from './interieurDuTrace';
import { contourDuMeuble, poseDuMeuble, poserLeMeuble } from './meublesDuTrace';
import { milieuDe, seGenent } from '../monde/batiment/mobilier';
import { rangerLesMeubles } from './rangementDuTrace';

const catalogue = catalogueDuProcessus();
const repere = { origineDuReleve: { x: 100, z: 200 }, metresPerTile: 2 };
/** Une maison de 8 m sur 6, d'un niveau, sa porte au milieu du côté bas ; et la même, de 2,6 m sur 6. */
const maison = (largeur: number) => {
  const l = largeur / 2, e = creerEmprise('maison', [{ x: 0, y: 0 }, { x: l, y: 0 }, { x: l, y: 3 }, { x: 0, y: 3 }], repere, empriseNeuve(catalogue));
  return { ...e, batisseur: { ...e.batisseur!, floors: 1, story: 3, h: 3.2, rise: 1.2, cheminee: false },
    ajouts: [{ type: 'porteDeFacade', modele: 'cintree', cote: 2, x: 0, largeurM: 1, hauteurM: 2.1, z: 0.1, couleur: '#999183', teinte: '#70472f' }] } as Emprise;
};
const batiment = (largeur: number): Batiment => ({ id: 'maison', emprises: ['maison'], pieces: [{ id: 'piece-1', label: 'Salle', niveau: 0, contour: [[100, 200], [100 + largeur, 200], [100 + largeur, 206], [100, 206]].map(([x, z]) => ({ x, z })) }] });
const poser = (...meubles: [string, number, number, number][]) => meubles.reduce<DecorPose[]>((d, [prop, x, z, lacet], i) => poserLeMeuble(d, `m-${i}`, prop as never, { x, z, lacet, niveau: 0 }, repere, catalogue), []);
const ranger = (largeur: number, decors: DecorPose[]) => { const e = maison(largeur); return rangerLesMeubles([e], batiment(largeur), { emprises: [e], decors }, repere, catalogue); };
const dedans = (largeur: number, decors: DecorPose[]) => { const e = maison(largeur); return interieurDuTrace([e], batiment(largeur), { emprises: [e], decors }, repere, catalogue); };
const contour = (d: DecorPose) => contourDuMeuble(d, repere, catalogue);

describe('rangerLesMeubles', () => {
  it('adosse à un autre mur le rayonnage qui barre la porte', () => {
    const avant = poser(['bibliotheque-a-fronton', 104, 205.6, 180]), [apres] = ranger(8, avant);
    expect(dedans(8, avant).meubles[0].signale || dedans(8, avant).signalements.length > 0).toBeTruthy();
    expect(dedans(8, [apres]).signalements).toEqual([]);
    const p = poseDuMeuble(apres, repere, catalogue);
    expect(Math.min(p.x - 100, 108 - p.x, p.z - 200, 206 - p.z)).toBeLessThan(0.7);
  });

  it('ne range pas l’un dans l’autre deux meubles qui barrent la même porte', () => {
    const avant = poser(['table-de-cuisine', 104, 205.3, 0], ['table-de-copiste', 104, 204.4, 0]), apres = ranger(8, avant);
    expect(avant.some((d) => d.sur)).toBe(false);
    expect(seGenent(contour(apres[0]), contour(apres[1]), 0)).toBe(false);
    expect(apres.every((d) => { const m = milieuDe(contour(d)); return m.x > 100 && m.x < 108 && m.y > 200 && m.y < 206; })).toBe(true);
  });

  it('ne garde qu’un exemplaire de meubles posés à la même place', () => {
    const avant = poser(['table-de-cuisine', 104, 202.5, 0], ['tabouret', 102, 202.5, 0]);
    expect(ranger(8, [...avant, { ...avant[0], id: 'm-2' }])).toEqual(avant);
  });

  it('laisse à sa place un meuble que rien ne gêne', () => {
    const avant = poser(['table-de-cuisine', 104, 202.5, 0]);
    expect(ranger(8, avant)).toEqual(avant);
  });
});
