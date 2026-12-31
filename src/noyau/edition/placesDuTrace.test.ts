import { describe, expect, it } from 'vitest';
import { cat, enCases, type Maison, maison, rectangle, rep } from '../../bati.testkit';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../geometry/contour';
import type { Emprise, Scene } from '../monde/scene';
import { cotesDe } from '../monde/batiment/plan';
import { contourDuMeuble } from './meublesDuTrace';
import { garnirLesPlaces, type SolDeVille } from './placesDuTrace';

type Sol = NonNullable<Scene['sols']>[number];
const deGenre = (id: string, points: number[][], genre: Maison['genre']): Emprise => { const e = maison(id, points, []); return { ...e, batisseur: { ...(e.batisseur as Maison), genre } }; };
/** Une cour de quarante mètres entre deux rangs de maisons. */
const cour = (genre: Maison['genre']) => [deGenre('nord', rectangle(0, 0, 40, 8), genre), deGenre('sud', rectangle(0, 28, 40, 36), genre), deGenre('ouest', rectangle(-10, 8, -2, 28), genre), deGenre('est', rectangle(42, 8, 50, 28), genre)];
const herbe: Sol = { id: 'pre', terrain: { id: 'herbe' }, usure: 0, contour: enCases(rectangle(-60, -60, 100, 100)) };
const garnir = (emprises: Emprise[], ville: Partial<SolDeVille> = {}) => { let n = 0; return garnirLesPlaces(emprises, { emprises, decors: [], ...ville }, rep, cat, (m, p) => `${m}-${p}-${++n}`); };
const dansLaCour = (d: ReturnType<typeof garnir>[number]) => contourDuMeuble(d, rep, cat).every((p) => dansLeContour(p, rectangle(-2, 8, 42, 28).map(([x, y]) => ({ x, y }))));
const types = (decors: ReturnType<typeof garnir>) => new Set(decors.map((d) => d.decor!.id));

describe('garnirLesPlaces', () => {
  it('garnit une cour vide selon le genre de ses maisons, et laisse passer le long des murs', () => {
    const maisons = cour('bastion'), decors = garnir(maisons), ici = decors.filter(dansLaCour);
    expect(ici.length).toBeGreaterThan(3);
    expect([...types(decors)].some((t) => ['quintaine', 'mannequin', 'pile-de-boulets', 'brasero'].includes(t))).toBe(true);
    const murs = maisons.flatMap((e) => cotesDe(e.contour.map(({ x, y }) => ({ x: x * rep.metresPerTile, y: y * rep.metresPerTile }))));
    for (const p of decors.flatMap((d) => contourDuMeuble(d, rep, cat))) for (const { a, b } of murs) expect(carreDeLaDistanceAuSegment(p, a, b)).toBeGreaterThan(1.9 ** 2);
  });
  it('ne trouve plus de place vide là où il vient de passer', () => {
    const maisons = cour('artisan'), decors = garnir(maisons);
    expect(garnir(maisons, { decors })).toEqual([]);
  });
  it('plante un pré, sauf aux villas, qui ont leurs jardins', () => {
    expect([...types(garnir(cour('artisan'), { sols: [herbe] }))].some((t) => t === 'tilleul' || t === 'pommier')).toBe(true);
    expect([...types(garnir(cour('villas'), { sols: [herbe] }))].some((t) => t === 'if-taille' || t === 'haie-de-buis')).toBe(true);
  });
  it('laisse le fleuve, une rue étroite et une place déjà garnie', () => {
    const maisons = cour('quais'), fleuve = [{ x: -40, nord: 8, sud: 28 }, { x: 90, nord: 8, sud: 28 }];
    expect(garnir(maisons, { fleuve }).filter(dansLaCour)).toEqual([]);
    const ruelle = [deGenre('a', rectangle(0, 0, 40, 8), 'place'), deGenre('b', rectangle(0, 14, 40, 22), 'place')];
    expect(garnir(ruelle).filter((d) => contourDuMeuble(d, rep, cat).every((p) => p.x > 0 && p.x < 40 && p.y > 8 && p.y < 14))).toEqual([]);
  });
});
