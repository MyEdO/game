// Où se range un objet d'une tenue (#3319, #3844, #4351), sur une base fabriquée : un cube de 20 cm autour de l'os
// `jambe`, à un mètre du sol, et une fiole tenue à une prise de l'os `pied`.
import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { EmplacementOffert } from '../attache.ts';
import type { BaseMontee, PointDAccroche, CorpsDeRangement, InstantDeRangement } from '../tenue.ts';
import { glb, type Piece, type Point } from './gardes/pieces.testkit.ts';
import { posesDeLaTenue } from './ranger.ts';

const EPSILON = 1e-5;
const CLIP = 'Torsion';
const REPOS: InstantDeRangement = { clip: '', t: 0 };
const NU: CorpsDeRangement = { morphes: {} };
/** L'avancée, en mètres, de la face avant du corps sous sa forme `gonfle`. */
const AVANCEE = 0.05;

/** Un pavé de demi-côtés `demi`, centré en `centre`. */
const pave = (demi: Point, centre: Point): Pick<Piece, 'sommets' | 'triangles'> => ({
  sommets: [0, 1, 2, 3, 4, 5, 6, 7].map((k): Point => [centre[0] + (k & 1 ? 1 : -1) * demi[0], centre[1] + (k & 2 ? 1 : -1) * demi[1], centre[2] + (k & 4 ? 1 : -1) * demi[2]]),
  triangles: [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
});
const corps: Piece = { nom: 'corps', zone: 'torse', ...pave([0.1, 0.1, 0.1], [0, 1, 0]), formes: { gonfle: ([, , z]) => [0, 0, z > 0 ? AVANCEE : 0] } };
const fiole: Piece = { nom: 'fiole', rigide: true, os: 'pied', ...pave([0.015, 0.035, 0.015], [0, 0, 0]) };
const base = glb([corps], CLIP, 'jambe');
const elements = new Map([['fiole', glb([fiole])], ['flacon', glb([{ ...fiole, nom: 'flacon' }])], ['sangle', glb([{ nom: 'sangle', ...pave([0.01, 0.01, 0.01], [0, 1, 0]) }])]]);

const attache = (os: string, z = 0) => ({ os, position: [0, 0, z] as const, rotation: [0, 0, 0] as const });
const PRISE: PointDAccroche = { id: 'main', genre: 'prise', attache: attache('pied'), elements: ['fiole', 'flacon'] };
const CEINTURE: PointDAccroche = { id: 'ceinture', genre: 'emplacement', attache: attache('jambe', 0.1), elements: ['fiole', 'flacon'] };
const OFFERTE: EmplacementOffert = { ...attache('jambe', 0.12), poids: { racine: 0.5, jambe: 0.5 } };
const CASE: PointDAccroche = { id: 'bandouliere', genre: 'emplacement', attache: OFFERTE, elements: ['fiole'], offertPar: { sangle: OFFERTE } };

const poser = (montes: Record<string, string>, { points = [CEINTURE, PRISE], prisesOccupees = {}, corps: sur = NU, instants = [REPOS] }: { points?: PointDAccroche[]; prisesOccupees?: BaseMontee['prisesOccupees']; corps?: CorpsDeRangement; instants?: InstantDeRangement[] } = {}) =>
  posesDeLaTenue({
    base, elements, appuis: { pieds: [], plusBas: [], vitesseAuSol: 0 },
    montee: { points, pieces: ['sangle'], secondesPrises: new Map(), clipsDeuxMains: {}, prisesOccupees },
    montes: Object.entries(montes).map(([ligne, element]) => ({ ligne, element, palette: {} })),
  }, sur, instants);

/** L'étendue, sur l'axe `axe`, des sommets de la fiole posée par `pose`. */
function etendue(pose: number[] | null, axe: 'x' | 'y' | 'z'): { min: number; max: number } {
  const cotes = fiole.sommets.map((p) => new Vector3(...p).applyMatrix4(new Matrix4().fromArray(pose!))[axe]);
  return { min: Math.min(...cotes), max: Math.max(...cotes) };
}

describe('posesDeLaTenue', () => {
  it('un objet porté à un emplacement a sa face arrière à 5 mm du corps, sous les formes que le corps pose', async () => {
    const { pieces, poses } = await poser({ ceinture: 'fiole' });
    expect(pieces).toEqual([{ ligne: 'ceinture', mesh: 'fiole', offrant: '', os: 'jambe' }]);
    expect(Math.abs(etendue(poses[0][0], 'z').min - 0.105)).toBeLessThan(EPSILON);
    const gonfle = await poser({ ceinture: 'fiole' }, { corps: { morphes: { gonfle: 1 } } });
    expect(Math.abs(etendue(gonfle.poses[0][0], 'z').min - 0.105 - AVANCEE)).toBeLessThan(EPSILON);
  });

  it('à la case qu’offre une pièce montée, il suit le mélange des os de ses poids ; sans cette pièce, il n’est pas rangé', async () => {
    const points = [CASE, PRISE];
    const { pieces, poses: [[auRepos], [aLInstant]] } = await poser({ bandouliere: 'fiole', 'piece/sangle': 'sangle' }, { points, instants: [REPOS, { clip: CLIP, t: 0.5 }] });
    expect(pieces).toEqual([{ ligne: 'bandouliere', mesh: 'fiole', offrant: 'sangle', os: 'jambe' }]);
    expect(Math.abs(etendue(auRepos, 'z').min - 0.125)).toBeLessThan(EPSILON);
    const autourDeLOs = new Matrix4().makeTranslation(0, 1, 0).multiply(new Matrix4().makeRotationZ(Math.PI / 8)).multiply(new Matrix4().makeTranslation(0, -1, 0));
    const attendue = autourDeLOs.multiply(new Matrix4().fromArray(auRepos!)).toArray();
    expect(aLInstant!.every((v, k) => Math.abs(v - attendue[k]) < EPSILON), `${aLInstant} attendu ${attendue}`).toBe(true);
    expect(await poser({ bandouliere: 'fiole' }, { points })).toEqual({ pieces: [], poses: [[]] });
  });

  it('un objet tenu ne se range que sous un clip qui occupe sa prise', async () => {
    const { pieces, poses } = await poser({ main: 'fiole' }, { prisesOccupees: { [CLIP]: ['main'] }, instants: [REPOS, { clip: CLIP, t: 0 }] });
    expect(pieces).toEqual([{ ligne: 'main', mesh: 'fiole', offrant: '', os: 'jambe' }]);
    expect(poses[0]).toEqual([null]);
    expect(Math.abs(etendue(poses[1][0], 'z').min - 0.105)).toBeLessThan(EPSILON);
  });

  it('deux objets d’un même point s’y posent côte à côte, le premier sur le point, sans se toucher', async () => {
    const { poses: [[premier, second]] } = await poser({ ceinture: 'fiole', 'ceinture#2': 'flacon' });
    const [a, b] = [etendue(premier, 'x'), etendue(second, 'x')];
    expect(Math.max(a.min - b.max, b.min - a.max)).toBeGreaterThan(0);
    expect(Math.abs((a.min + a.max) / 2)).toBeLessThan(EPSILON);
  });

  it('un clip que la base n’a pas est refusé', async () => {
    await expect(poser({ ceinture: 'fiole' }, { instants: [{ clip: 'Inconnu', t: 0 }] })).rejects.toThrow(/clip absent de la base : Inconnu/);
  });
});
