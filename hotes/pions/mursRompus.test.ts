import type { CaseEnVue, TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { describe, expect, it } from 'vitest';
import { mursRompus } from './mursRompus';

type Arete = TerrainEnVue['aretes'][number];
/** Un mur dessiné de 40 px de haut au bord de son dessin. */
const HAUTEUR = 40, MUR = `<path d="M-23,-11.5L-23,${-11.5 - HAUTEUR}L23,${11.5 - HAUTEUR}L23,11.5Z"/>`;
/** Le mur au nord de la case (x, 1), `piece` à cette arête. */
const auNord = (x: number, piece: string, change: Partial<Arete> = {}): Arete => ({
  cle: `${x},1,N,0`, cases: [{ x, y: 1, z: 0 }, { x, y: 0, z: 0 }], milieu: { x, y: 0.5 }, sens: { x: 1, y: 0 }, pied: 0, piece, famille: 'mur', palette: { corps: '#808080' }, escaladee: false, dessin: { piece: MUR, mur: MUR }, etages: 1, ...change,
}) as unknown as Arete;
const caseA = (hauteurM: number, sous: CaseEnVue | null = null): CaseEnVue => ({ z: sous ? 1 : 0, terrain: 'sol', teintes: ['#808080', '#606060'], bati: false, priorite: 1, hauteurM, piedM: 0, vue: 2, appareil: null, pente: null, sous });
const W = 6;
const rompus = (aretes: Arete[], { cases = Array<CaseEnVue | null>(W * 2).fill(caseA(0)), batis = [] as TerrainEnVue['batis'], decors = [] as TerrainEnVue['decors'] } = {}) => mursRompus({ aretes, batis, cases, decors, w: W });
const maison = (x: number, ruine: boolean) => ({ contour: [{ x, y: 0 }, { x: x + 2, y: 0 }, { x: x + 2, y: -2 }, { x, y: -2 }], emprise: { batisseur: ruine ? { ruine: { lacet: 0, part: 1, resteM: 1 } } : {} } }) as unknown as TerrainEnVue['batis'][number];
/** La part du mur que garde la crête de `trace`, de son début à sa fin. */
const reste = (trace: string) => trace.match(/<clipPath[^>]*><path d="M([^Z]+)Z/)![1].split('L').slice(1, -1).map((p) => p.split(',').map(Number)).map(([x, y]) => (x / 2 - y) / HAUTEUR);
const point = (x: number, y: number): [number, number] => [(x - y) * 23, (x + y) * 11.5];
const nombre = (trace: string, classe: string) => trace.split(`class="${classe}"`).length - 1;

describe('les murs rompus du plateau (`mursRompus`) (MyEdO/game#5217)', () => {
  const [avant, breche, apres, loin] = [auNord(1, 'mur'), auNord(2, 'breche'), auNord(3, 'mur'), auNord(5, 'mur')];

  it('entame une brèche et les murs debout qui la touchent, jamais une porte, une paroi où l’on grimpe ni un mur de deux étages', () => {
    const { entame } = rompus([avant, breche, apres, loin]);
    expect([avant, breche, apres, loin].map(entame)).toEqual([true, true, true, false]);
    for (const autre of [auNord(3, 'porte-fermee'), auNord(3, 'mur', { escaladee: true } as Partial<Arete>), auNord(3, 'mur', { etages: 2 })]) expect(rompus([breche, autre]).entame(autre)).toBe(false);
  });

  it('laisse une brèche basse en son milieu et haute contre un mur debout, sans jamais dépasser le mur', () => {
    const parts = reste(rompus([avant, breche, apres]).dresser(breche, MUR)), milieu = parts.slice(4, -4);
    expect(Math.max(...milieu)).toBeLessThan(0.5);
    expect(Math.max(parts[0], parts[parts.length - 1])).toBeGreaterThan(0.4);
    for (const part of parts) expect(part).toSatisfy((v: number) => v > 0 && v <= 1.01);
  });

  it('écrête aussi un mur debout sans brèche là où des maisons tombent en ruine, sauf celui qui porte un étage', () => {
    const sous = caseA(0), etage = Array<CaseEnVue | null>(W * 2).fill(caseA(0)).fill(caseA(3, sous), W + 5, W + 6);
    expect(rompus([loin], { batis: [maison(0, true)] }).entame(loin)).toBe(true);
    expect(rompus([loin], { batis: [maison(0, false)] }).entame(loin)).toBe(false);
    expect(rompus([loin], { batis: [maison(0, true)], cases: etage }).entame(loin)).toBe(false);
  });

  it('jonche les cases qui bordent une brèche, et sème plus près des maisons en ruine que loin d’elles', () => {
    const seul = rompus([breche]);
    expect(nombre(seul.surLaCase(caseA(0), 2, 1, point), 'debris')).toBeGreaterThan(0);
    expect(seul.surLaCase(caseA(0), 5, 1, point)).toBe('');
    const ruines = rompus([], { batis: [maison(0, true)] });
    const pierres = (xs: number[], y: number) => xs.reduce((n, x) => n + (ruines.surLaCase(caseA(0), x, y, point).match(/Z/g)?.length ?? 0), 0);
    expect(pierres([0, 1, 2, 3, 4, 5], 1)).toBeGreaterThan(1.5 * pierres([0, 1, 2, 3, 4, 5], 12));
  });

  it('ne sème rien des maisons sur l’eau ni sur un plancher haut', () => {
    const { surLaCase } = rompus([], { batis: [maison(0, true)] });
    expect(surLaCase({ ...caseA(0), priorite: 0 }, 1, 1, point)).toBe('');
    expect(surLaCase(caseA(3, caseA(0)), 1, 1, point)).toBe('');
  });

  it('laisse entier le mur debout où repose un pignon', () => {
    const pignon = (x: number, bas: number) => [{ piedM: 0, faces: [{ sommets: [[x - 0.5, 0.5, bas], [x + 0.5, 0.5, bas], [x, 0.5, bas + 2]] }] }] as unknown as TerrainEnVue['decors'];
    const entame = (decors: TerrainEnVue['decors']) => rompus([loin], { batis: [maison(0, true)], decors }).entame(loin);
    expect([pignon(5, 2), pignon(1, 2), pignon(5, 0)].map(entame)).toEqual([false, true, true]);
  });

  it('ôte sa vitre à une fenêtre des ruines, et à elle seule', () => {
    const fenetre = auNord(5, 'fenetre', { palette: { corps: '#808080', vitre: '#99ccff' } } as Partial<Arete>), ruines = rompus([fenetre], { batis: [maison(0, true)] });
    expect(ruines.palette(fenetre).vitre).not.toBe('#99ccff');
    expect(ruines.palette(loin)).toBe(loin.palette);
    expect(rompus([fenetre]).palette(fenetre)).toBe(fenetre.palette);
  });

  it('casse chaque mur selon sa matière : la pierre par assises de niveau, les autres en biais', () => {
    const pentes = (famille: string) => {
      const a = { ...breche, famille } as Arete, r = reste(rompus([avant, a, apres]).dresser(a, MUR));
      return r.filter((_, i) => i % 2 === 1 && Math.abs(r[i]! - r[i - 1]!) > 0.02).length;
    };
    expect(pentes('moellons')).toBe(0);
    expect(pentes('cloture')).toBeGreaterThan(0);
  });

  it('ferme de sa tranche le bout d’un mur monté sur plusieurs étages, sauf où un autre le prolonge', () => {
    const [a, b] = [auNord(1, 'mur', { etages: 2 }), auNord(2, 'mur', { etages: 2 })], tranche = (x: Arete) => rompus([a, b, loin]).tranche(x, [0, 0], [46, 23], 80);
    expect(tranche(a)).toBe('');
    expect(tranche(b)).toContain('M46,23l4.7,-2.4v-80');
    expect(tranche(loin)).toBe('');
  });
});
