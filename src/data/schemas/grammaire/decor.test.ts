import { describe, expect, it } from 'vitest';
import { decorSchema } from './decor';
import { mapPlaceSchema } from '../defs-scenes/worldmap';

const triangle = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 10 }];
const decor = (d: Partial<Record<'poses' | 'zones' | 'traces', unknown[]>>) => decorSchema.safeParse({ poses: [], zones: [], traces: [], ...d }).success;

describe('le décor d’une carte (`decorSchema`) : chaque élément n’admet que les motifs de sa nature (#5630)', () => {
  it('une pose : un motif semé ou un symbole', () => {
    expect(['vegetation/sapin', 'lieu/tour', 'eau/lac', 'eau/riviere'].map((motif) => decor({ poses: [{ id: 'p', motif, pos: { x: 1, y: 2 } }] }))).toEqual([true, true, false, false]);
  });

  it('une zone : un motif semé ou un aplat, dans un contour d’au moins trois sommets', () => {
    expect(['relief/montagne', 'eau/mer', 'lieu/ville', 'eau/riviere'].map((motif) => decor({ zones: [{ id: 'z', motif, contour: triangle, graine: 3 }] }))).toEqual([true, true, false, false]);
    expect(decor({ zones: [{ id: 'z', motif: 'eau/lac', contour: triangle.slice(0, 2), graine: 3 }] })).toBe(false);
  });

  it('un tracé : un motif tracé, le long d’au moins deux points', () => {
    expect(['eau/riviere', 'eau/lac', 'vegetation/feuillu'].map((motif) => decor({ traces: [{ id: 't', motif, points: triangle }] }))).toEqual([true, false, false]);
    expect(decor({ traces: [{ id: 't', motif: 'eau/riviere', points: triangle.slice(0, 1) }] })).toBe(false);
  });

  it('le motif d’un lieu de la carte : un motif semé ou un symbole', () => {
    const lieu = (motif: string) => mapPlaceSchema.safeParse({ id: 'l', label: 'L', pos: { x: 1, y: 1 }, scene: { id: 's' }, motif }).error?.issues.some((i) => i.path[0] === 'motif') ?? false;
    expect(['lieu/ville', 'vegetation/sapin', 'eau/lac', 'eau/riviere'].map(lieu)).toEqual([false, false, true, true]);
  });
});
