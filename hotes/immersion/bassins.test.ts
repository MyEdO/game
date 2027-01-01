import { Group, type Mesh, MeshBasicMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import type { LotDeBati } from '../../src/noyau/index';
import { creuserLesBassins } from './bassins';
import { oeilAuDessusDe, renduDePapier } from './carte.testkit';
import { tracerLesCellules } from './cellules';

/** Un lot de deux triangles, en `x` et cent mètres plus loin. */
const lot = (mat: string, x: number): LotDeBati => ({
  tranche: 0, portee: 'loin', mat, positions: Float32Array.of(...[x, x + 100].flatMap((u) => [u, 0, 0, u + 2, 0, 0, u, 0, 2])), normales: new Int8Array(24), couleurs: new Uint16Array(18),
  uv: new Float32Array(12), usures: new Uint8Array(24), indices: Uint16Array.of(0, 1, 2, 3, 4, 5),
});
async function verser(...lots: LotDeBati[]) {
  const { rendu, dessiner } = renduDePapier(), ensemble = new Group(), cellules = tracerLesCellules(), matieres = new Map<string, MeshBasicMaterial>();
  const bassins = creuserLesBassins(rendu, cellules, ensemble, async (nom) => matieres.get(nom) ?? matieres.set(nom, new MeshBasicMaterial({ name: nom })).get(nom)!);
  const verses = [];
  for (const l of lots) verses.push(await bassins.verser(l));
  const tous = ensemble.children as Mesh[], peints = tous.filter((m) => !m.castShadow), ombres = tous.filter((m) => m.castShadow);
  const triangles = (de: Mesh[], x: number, rayonM: number) => de.map((m) => dessiner(m, oeilAuDessusDe(x, 0, rayonM)));
  return { verses, peints, triangles: (x: number, rayonM: number) => triangles(peints, x, rayonM), ombres: (x: number, rayonM: number) => triangles(ombres, x, rayonM) };
}

it('réunit les lots d’une matière en un dessin, et n’en dessine que ce qui est montré devant l’œil', async () => {
  const { verses, peints, triangles, ombres } = await verser(lot('oak', 0), lot('oak', 10), lot('roof', 0));
  expect(peints.map((m) => (m.material as MeshBasicMaterial).name)).toEqual(['oak', 'roof']);
  expect(triangles(0, 500)).toEqual([0, 0]);
  for (const { lot: l } of verses) l.montre = true;
  expect([triangles(0, 500), triangles(0, 30), triangles(100, 30), triangles(400, 30)]).toEqual([[4, 2], [2, 1], [2, 1], [0, 0]]);
  // Une seule ombre pour les deux matières pleines.
  expect([ombres(0, 500), ombres(0, 30), ombres(400, 30)]).toEqual([[6], [3], [0]]);
});

it('rend la place d’un lot oublié', async () => {
  const { verses: [a, b], triangles } = await verser(lot('oak', 0), lot('oak', 10));
  a.lot.montre = b.lot.montre = true;
  a.oublier();
  expect(triangles(0, 500)).toEqual([2]);
});

it('publie ensemble les écritures de deux quartiers avant de montrer le premier', async ({ onTestFinished }) => {
  const horloge = vi.spyOn(performance, 'now').mockReturnValue(0);
  onTestFinished(() => { horloge.mockRestore(); });
  const tailles: number[] = [];
  const { rendu } = renduDePapier({ bufferSubData(_: GLenum, __: number, v: ArrayBufferView) { tailles.push(v.byteLength); } });
  const bassins = creuserLesBassins(rendu, tracerLesCellules(), new Group(), async () => new MeshBasicMaterial());
  const [a, b] = await Promise.all([bassins.verser(lot('oak', 0)), bassins.verser(lot('roof', 5))]);
  expect(tailles).toEqual([]);
  a.lot.montre = true;
  expect(tailles).toEqual([144, 48, 96, 48, 48, 24]);
  b.oublier();
  expect(tailles).toHaveLength(6);
});

it('donne d’un lot la sphère du milieu de sa boîte', async () => {
  const { verses: [{ lot: { sphere } }] } = await verser(lot('oak', 0));
  expect([sphere.center.toArray(), Math.round(sphere.radius)]).toEqual([[51, 0, 1], 51]);
});
