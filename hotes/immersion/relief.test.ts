import { BufferAttribute, BufferGeometry, DataUtils, PlaneGeometry } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { AltitudeDeLaScene } from '../../src/noyau/index';
import { respiration } from './respiration';
import { reliefDuSol } from './relief';

const ORIGINE = { x: 100, z: 200 };
const contour = [{ x: 104.5, y: 204.5 }, { x: 107.5, y: 204.5 }, { x: 107.5, y: 207.5 }, { x: 104.5, y: 207.5 }];
const dedans = (x: number, z: number) => x > 104.5 && x < 107.5 && z > 204.5 && z < 207.5;
/** Une pente d'un mètre pour dix vers l'est, et une maison à 3 m. */
const rue = (x: number) => (x - 100) / 10;
const altitude: AltitudeDeLaScene = {
  rue, nue: rue, solsBatis: [], soutenements: [], a: (x, z) => (dedans(x, z) ? 3 : rue(x)), deLEmprise: () => undefined,
  maisons: [{ id: 'm', contour, altitude: 3 }], etendue: { x0: 100, y0: 200, x1: 112, y1: 212 },
};
/** Un sol plat de `cote` m, de coin 0, 0. */
function sol(cote: number) {
  const g = new PlaneGeometry(cote, cote).rotateX(-Math.PI / 2).translate(cote / 2, 0, cote / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, 0);
  return g;
}
/** Les triangles de `g` : leurs sommets, leur aire en plan et leur centre. */
function triangles(g: BufferGeometry) {
  const p = g.getAttribute('position');
  return Array.from({ length: p.count / 3 }, (_, t) => {
    const s = [0, 1, 2].map((k) => ({ x: p.getX(3 * t + k), y: p.getY(3 * t + k), z: p.getZ(3 * t + k) })), [a, b, c] = s;
    return { s, aire: ((b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z)) / 2, x: (a.x + b.x + c.x) / 3, z: (a.z + b.z + c.z) / 3 };
  });
}

const continuer = async () => {};
let epouser: Awaited<ReturnType<typeof reliefDuSol>>['epouser'];
beforeAll(async () => { ({ epouser } = await reliefDuSol(altitude, ORIGINE, continuer)); });

describe('reliefDuSol', () => {
  it('rend les octets de la carte après son envoi sans perdre le relief géométrique', async () => {
    const relief = await reliefDuSol(altitude, ORIGINE, continuer);
    expect(relief.carte.image.data).toBeInstanceOf(Uint16Array);
    relief.carte.onUpdate!(relief.carte);
    expect(relief.carte.image.data).toBeNull();
    expect(triangles(await relief.epouser(sol(12)))).toEqual(triangles(await epouser(sol(12))));
  });

  it('lève le sol à l’altitude de la rue, et celui d’une maison à son niveau', async () => {
    const leves = triangles(await epouser(sol(12)));
    for (const { s, aire, x, z } of leves) if (aire > 1e-6) for (const p of s) expect(p.y).toBeCloseTo(dedans(x + 100, z + 200) ? 3 : p.x / 10, 4);
  });

  it('couvre la même étendue une seule fois, face au ciel, hors du relief comprise', async () => {
    const leves = triangles(await epouser(sol(20)));
    expect(leves.reduce((somme, { aire }) => somme + aire, 0)).toBeCloseTo(400, 2);
    expect(Math.min(...leves.map((t) => t.aire))).toBeGreaterThan(-1e-6);
    for (const { s, x, z } of leves) if (x > 12.01 || z > 12.01) for (const p of s) expect(p.y).toBeCloseTo(0, 5);
  });

  it('laisse d’un seul tenant, colonne par colonne, ce qui reste au plan zéro', async () => {
    const butte = (x: number) => Math.max(0, x - 106), plate: AltitudeDeLaScene = { ...altitude, rue: butte, nue: butte, a: butte, maisons: [{ id: 'm', contour, altitude: 0 }] };
    const relief = await reliefDuSol(plate, ORIGINE, continuer);
    const leves = triangles(await relief.epouser(sol(12)));
    expect(leves.reduce((somme, { aire }) => somme + aire, 0)).toBeCloseTo(144, 2);
    expect(leves.filter((t) => t.x < 5).length).toBeLessThan(5 * 5);
    for (const { s } of leves) for (const p of s) if (p.x > 7.5) expect(p.y).toBeCloseTo(p.x - 6, 4);
  });

  it('garde les groupes et les attributs, posés au même point du plan', async () => {
    const source = sol(12).toNonIndexed();
    source.addGroup(0, 3, 4);
    source.addGroup(3, 3, 7);
    const leve = await epouser(source), uv = leve.getAttribute('uv'), p = leve.getAttribute('position');
    expect(leve.groups.map((g) => g.materialIndex)).toEqual([4, 7]);
    expect(leve.groups.reduce((n, g) => n + g.count, 0)).toBe(p.count);
    for (let i = 0; i < p.count; i++) expect([uv.getX(i), uv.getY(i)]).toEqual([expect.closeTo(p.getX(i) / 12, 4), expect.closeTo(1 - p.getZ(i) / 12, 4)]);
  });

  it('suspend le découpage d’un seul triangle sans modifier les attributs ni les groupes', async () => {
    const source = sol(12);
    source.addGroup(0, 3, 7);
    const continu = await epouser(source);
    let pauses = 0;
    const leve = await epouser(source, async () => { pauses++; });
    expect(pauses).toBeGreaterThan(1);
    expect(leve.groups).toEqual(continu.groups);
    expect(Object.keys(leve.attributes)).toEqual(Object.keys(continu.attributes));
    for (const nom of Object.keys(leve.attributes)) {
      expect(leve.getAttribute(nom).itemSize).toBe(continu.getAttribute(nom).itemSize);
      expect(leve.getAttribute(nom).array).toEqual(continu.getAttribute(nom).array);
    }
  });

  it('abandonne entre les triangles même hors de la zone à découper', async () => {
    const source = new PlaneGeometry(12, 12, 20, 20).translate(100, 0, 100);
    const visite = new AbortController(), respirer = respiration(visite.signal);
    let pauses = 0;
    await expect(epouser(source, async () => {
      if (++pauses === 2) visite.abort(new Error('visite terminée'));
      await respirer();
    })).rejects.toThrow('visite terminée');
    expect(pauses).toBe(2);
  });

  it('lève une face debout par ses sommets', async () => {
    const quai = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([2, 0, 1, 9, 0, 1, 9, -2, 1]), 3)).setAttribute('normal', new BufferAttribute(new Float32Array(9), 3));
    expect(triangles(await epouser(quai))[0].s.map((p) => p.y)).toEqual([0.2, 0.9, -1.1].map((y) => expect.closeTo(y, 5)));
  });

  it('pose le sol à plat sur une terrasse, en pente sur une rampe, et n’en pose aucun sous un escalier', async () => {
    const rectangle = (x0: number, y0: number, x1: number, y1: number) => [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
    const relief = await reliefDuSol({ ...altitude, solsBatis: [
      { contour: rectangle(101, 201, 103, 203), altitude: (x) => x - 100 }, { contour: rectangle(109, 201, 111, 202), altitude: () => 2, marches: true }, { contour: rectangle(101, 201, 111, 204), altitude: () => 4 },
    ] }, ORIGINE, continuer);
    const bas = triangles(await relief.epouser(sol(12))).filter((t) => t.aire > 1e-6);
    const sur = (x0: number, z0: number, x1: number, z1: number) => bas.filter((t) => t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1);
    for (const { s } of sur(1, 1, 3, 3)) for (const p of s) expect(p.y).toBeCloseTo(p.x, 4);
    for (const { s } of [...sur(3, 1, 9, 4), ...sur(9, 2, 11, 4)]) for (const p of s) expect(p.y).toBeCloseTo(4, 4);
    expect(sur(9, 1, 11, 2)).toEqual([]);
    expect(bas.reduce((somme, { aire }) => somme + aire, 0)).toBeCloseTo(144 - 2, 2);
  });

  it.each(['nue', 'rue'] as const)('interrompt le relevé %s après deux lignes', async (releve) => {
    let lectures = 0;
    const lire = (x: number) => { lectures++; return rue(x); };
    const colonnes = 15;
    await expect(reliefDuSol({ ...altitude, [releve]: lire }, ORIGINE, async () => {
      if (lectures >= 2 * colonnes) throw new Error('visite terminée');
    })).rejects.toThrow('visite terminée');
    expect(lectures).toBe(2 * colonnes);
  });

  it('donne aux matières l’altitude de chaque mètre du relevé', async () => {
    const rueDuReleve = (x: number, z: number) => rue(x) + (z - 200) / 100;
    const { carte, cadre } = await reliefDuSol({ ...altitude, rue: rueDuReleve }, ORIGINE, continuer);
    const { data, width } = carte.image as { data: Uint16Array; width: number };
    const lue = (x: number, z: number) => DataUtils.fromHalfFloat(data[Math.floor(z - cadre.y) * width + Math.floor(x - cadre.x)]);
    expect([[100, 200], [104, 209], [112, 212]].map(([x, z]) => lue(x, z))).toEqual([0, 0.49, 1.32].map((h) => expect.closeTo(h, 2)));
    expect([cadre.z, cadre.w]).toEqual([width, data.length / width]);
    expect(data).toEqual(Uint16Array.from({ length: data.length }, (_, k) => DataUtils.toHalfFloat(Math.fround(rueDuReleve(99 + k % width, 199 + Math.floor(k / width))))));
  });
});
