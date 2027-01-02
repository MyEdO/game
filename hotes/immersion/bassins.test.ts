import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import type { LotDeBati } from '../../src/noyau/index';
import { creuserLesBassins, ranger } from './bassins';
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

function grandSol(indexe: boolean) {
  const paire = lot('street', 0).positions, paires = 2100;
  const positions = new Float32Array(paires * paire.length);
  for (let i = 0; i < paires; i++) positions.set(paire, i * paire.length);
  const geometrie = new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3));
  if (indexe) geometrie.setIndex(new BufferAttribute(Uint16Array.from({ length: 6 * paires }, (_, i) => 5 - i % 6), 1));
  return new Mesh(geometrie);
}

it.each([false, true])('range le grand sol par passes dans chaque boucle, indices explicites %s', async (indexe) => {
  const { rendu, dessiner } = renduDePapier(), sol = grandSol(indexe), cellules = tracerLesCellules();
  const indices = sol.geometry.index?.array, attendus = [[], []] as number[][];
  for (let t = 0; t < sol.geometry.getAttribute('position').count; t += 3) {
    for (let k = 0; k < 3; k++) attendus[t % 6 ? 1 : 0].push(indices ? indices[t + k] : t + k);
  }
  const respirer = vi.fn(async () => {});
  await ranger(rendu, cellules, sol, respirer);
  expect(respirer.mock.calls.length).toBeGreaterThanOrEqual(4);
  expect(sol.geometry.index?.array).toEqual(Uint32Array.from(attendus.flat()));
  expect(dessiner(sol, oeilAuDessusDe(0, 0, 30))).toBe(2100);
  expect(dessiner(sol, oeilAuDessusDe(0, 0, 500))).toBe(4200);
});

it('abandonne le rangement des indices avant de publier le grand sol', async () => {
  const { rendu } = renduDePapier(), sol = grandSol(false), cellules = tracerLesCellules();
  let passes = 0;
  await expect(ranger(rendu, cellules, sol, async () => {
    if (++passes === 4) throw new Error('visite terminée');
  })).rejects.toThrow('visite terminée');
  expect(cellules.toutes.size).toBe(0);
  expect(sol.geometry.index).toBeNull();
  expect(sol.geometry.drawRange.count).toBe(Infinity);
  expect(sol.matrixAutoUpdate).toBe(true);
});
