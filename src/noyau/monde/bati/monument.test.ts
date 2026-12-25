import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { jugerSousCatalogue } from '../../../data/schemas/catalogue/references';
import { empriseSchema } from '../../../data/schemas/grammaire/bati';
import { champsDesValeursDeMonument, type VolumeDeMonument } from '../../../data/schemas/grammaire/monument';
import { ecritureDEmprise } from '../../edition/formulaireDEmprise';
import { variantesAChoisir } from '../../valeursNeuves';
import type { Emprise } from '../scene';
import { atelierDeBati } from './atelier';
import { batirMonument } from './monument';
import { creerEmprise, enMonument, modifierContour, segmentsDeToit, toitAPenteEgale } from './tracerEmprise';

const cat = catalogueDuProcessus();
const rep = { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 };
type Monument = Extract<NonNullable<Emprise['batisseur']>, { type: 'monument' }>;
const enCases = (points: number[][]) => points.map(([x, y]) => ({ x: x / 2, y: y / 2 }));

function maison(points: number[][]): Emprise {
  return creerEmprise('m', enCases(points), rep, { style: { id: 'maison' }, batisseur: {
    type: 'maisonMarchande', genre: 'villas', floors: 2, story: 3.2, h: 6.72, rise: 3, couleurDuToit: '#41444b', enduit: '#afa08a', pierre: '#999183', style: 0, cheminee: false, sansFenetres: true,
  } });
}
const tour = (volumes: VolumeDeMonument[]): Emprise => {
  const e = enMonument(maison([[0, 0], [12, 0], [12, 20], [0, 20]]));
  return { ...e, batisseur: { ...e.batisseur as Monument, volumes } };
};
/** Les bornes de ce que bâtit un monument, en mètres. */
function bornes(e: Emprise) {
  const atelier = atelierDeBati();
  batirMonument(e, atelier);
  const p = atelier.pieces.flatMap((piece) => piece.faces.flatMap((f) => f.pts));
  const sur = (k: number) => [Math.min(...p.map((q) => q[k])), Math.max(...p.map((q) => q[k]))];
  return { x: sur(0), y: sur(1), z: sur(2) };
}
const refus = (e: Emprise) => jugerSousCatalogue(cat, () => empriseSchema.safeParse(e)).error?.issues.map((i) => i.message) ?? [];
const pose = { x: 0, z: 0, y: 0 };

describe('le monument', () => {
  it('naît d’une maison à ses mesures, et chaque variante de volume du formulaire se bâtit', () => {
    let e = enMonument(maison([[0, 0], [12, 0], [12, 20], [0, 20]]));
    expect(refus(e)).toEqual([]);
    const { y } = bornes(e);
    expect(y[0]).toBe(0);
    expect(y[1]).toBeGreaterThan(9.7);
    const neufs = variantesAChoisir(champsDesValeursDeMonument.volumes.element, undefined, cat)!;
    expect(neufs.length).toBe(10);
    for (const { valeur } of neufs) {
      const ecrite = ecritureDEmprise(e, ['batisseur', 'volumes', (e.batisseur as Monument).volumes.length], valeur, cat, 2);
      if (!('valeur' in ecrite)) throw new Error(JSON.stringify([valeur, ecrite]));
      e = ecrite.valeur;
    }
    expect(refus(e)).toEqual([]);
    expect(bornes(e).y[1]).toBeGreaterThan(y[1]);
  });

  it('pose un volume à son repère, tourné de son cap', () => {
    const corps = { type: 'corps', ...pose, x: 3, w: 10, d: 2, h: 5 } as const;
    const droit = bornes(tour([corps])), tourne = bornes(tour([{ ...corps, a: 90 }]));
    expect(droit.x[1] - droit.x[0]).toBeCloseTo(10.7, 5);
    expect(tourne.x[1] - tourne.x[0]).toBeCloseTo(2.7, 5);
    expect(Math.abs((droit.x[0] + droit.x[1]) / 2 - 6)).toBeCloseTo(3, 5);
  });

  it('refuse une poivrière sans flèche, un toit plus large au sommet et tout ajout de façade', () => {
    const fut = { type: 'tour', ...pose, rayonM: 2, h: 9, pans: 8 } as const;
    expect(refus(tour([{ ...fut, coiffe: 'poivriere' }]))).toEqual(['La hauteur de la flèche accompagne une poivrière.']);
    expect(refus(tour([{ ...fut, coiffe: 'poivriere', flecheM: 5 }]))).toEqual([]);
    expect(refus(tour([{ type: 'croupe', ...pose, w: 5, d: 5, h: 4, faiteW: 6, faiteD: 1 }]))).toHaveLength(1);
    expect(refus({ ...tour([fut]), ajouts: [{ type: 'lanterne', cote: 0, x: 0, y: 2, z: 0 }] })).toContain('Un monument se compose de ses volumes et ne reçoit pas d’ajouts de façade.');
  });

  it('montre ses volumes au plan, et les garde quand un coin bouge', () => {
    const e = tour([{ type: 'corps', ...pose, w: 6, d: 4, h: 5 }, { type: 'tour', ...pose, rayonM: 2, h: 9, pans: 8 }]);
    expect(segmentsDeToit(e, rep)).toHaveLength(12);
    const xs = segmentsDeToit(e, rep).slice(0, 4).flat().map((p) => p.x);
    expect([Math.min(...xs), Math.max(...xs)].map((x) => +x.toFixed(6))).toEqual([1.5, 4.5]);
    expect(modifierContour(e, enCases([[0, 0], [13, 0], [12, 20], [0, 20]]), rep).batisseur).toEqual(e.batisseur);
  });
});

describe('le toit à pente égale', () => {
  const pentes = (e: Emprise) => {
    if (e.batisseur?.type !== 'maisonMarchande') throw new Error('une maison');
    return e.batisseur.toit!.pans.map(({ sommets: [a, b, ...reste] }) => {
      const l = Math.hypot(b.u - a.u, b.v - a.v), haut = reste.find((p) => p.t > 0)!;
      return haut.t / (Math.abs((b.u - a.u) * (haut.v - a.v) - (b.v - a.v) * (haut.u - a.u)) / l);
    });
  };
  const EN_T = [[0, 0], [20, 0], [20, 10], [11, 10], [11, 16], [9, 16], [9, 10], [0, 10]];

  it.each(['pignon', 'croupes'] as const)('donne la même pente au corps et à son avancée étroite, en %s', (forme) => {
    const p = pentes(toitAPenteEgale(maison(EN_T), rep, forme));
    for (const pente of p) expect(pente).toBeCloseTo(0.2, 9);
    expect(p).toHaveLength(forme === 'croupes' ? 8 : 5);
  });

  it('couvre un carré, un contour en U et un contour biais', () => {
    for (const c of [[[0, 0], [8, 0], [8, 8], [0, 8]], [[0, 0], [20, 0], [20, 15], [14, 15], [14, 6], [6, 6], [6, 15], [0, 15]], [[0, 0], [14, 1], [17, 9], [8, 7], [5, 13], [-2, 9]]])
      expect(refus(toitAPenteEgale(maison(c), rep, 'croupes')), JSON.stringify(c)).toEqual([]);
  });
});
