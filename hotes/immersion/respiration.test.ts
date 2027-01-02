import { expect, it } from 'vitest';
import { preparerParTranches, respiration } from './respiration';

it('garde plusieurs préparations en vol, attend leur fin et partage le budget entre les départs', async () => {
  const elements = Array.from({ length: 60 }, (_, i) => i), finis: number[] = [];
  let actifs = 0, pic = 0, libre = false;
  await preparerParTranches(elements, async () => { libre = true; }, async (i) => {
    expect(libre).toBe(true);
    libre = false;
    pic = Math.max(pic, ++actifs);
    await new Promise((suite) => setTimeout(suite));
    finis.push(i);
    actifs--;
  });
  expect(pic).toBeGreaterThan(1);
  expect(pic).toBeLessThan(elements.length);
  expect(finis.sort((a, b) => a - b)).toEqual(elements);
});

it('cesse les départs dès le premier échec et recueille les refus des travaux en vol', async () => {
  const partis: number[] = [], finis: number[] = [];
  const travail = preparerParTranches(Array.from({ length: 60 }, (_, i) => i), async () => {}, async (i) => {
    partis.push(i);
    await new Promise((suite) => setTimeout(suite));
    finis.push(i);
    throw new Error(String(i));
  });
  await expect(travail).rejects.toThrow('0');
  expect(partis.length).toBeLessThan(60);
  expect(finis).toEqual(partis);
});

it('respecte un abandon même au milieu du budget d’une tranche', async () => {
  const vie = new AbortController(), partis: number[] = [];
  const travail = preparerParTranches([1, 2, 3], respiration(vie.signal), async (i) => {
    partis.push(i);
    vie.abort(new Error('visite terminée'));
  });
  await expect(travail).rejects.toThrow('visite terminée');
  expect(partis).toEqual([1]);
});
