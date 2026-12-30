import { expect, it, vi } from 'vitest';
import { ABORDS_M, dessinerAutour } from './autourDeLOeil';

/** Une rue de `n` morceaux de 10 m tous les 60 m vers l'est ; `vue` dit le dessin montré de chacun, `faits` l'ordre des travaux. */
function rue(n: number, travaux = 1) {
  const vue: (string | undefined)[] = Array.from({ length: n }), faits: string[] = [], oublies: string[] = [];
  const dessin = (rang: number, genre: string) => {
    faits.push(genre + rang);
    return Promise.resolve({ montrer(oui: boolean) { if (oui) vue[rang] = genre; }, oublier() { oublies.push(genre + rang); } });
  };
  const autour = dessinerAutour({ x: 5, y: 5 }, {
    boites: vue.map((_, i) => ({ x0: 60 * i, y0: 0, x1: 60 * i + 10, y1: 10 })), travaux, changer() {},
    ebaucher: (i) => dessin(i, 'ébauche'), detailler: (i) => dessin(i, 'détail'),
  });
  return { autour, vue, faits, oublies, laisserFaire: () => new Promise((suite) => { setTimeout(suite); }) };
}

it('la ville s’ouvre dès que la rue de l’œil est détaillée et l’horizon ébauché, le reste suit', async () => {
  const { autour, vue, faits, laisserFaire } = rue(7), parts: number[] = [];
  await autour.ouvrir((part) => parts.push(part));
  expect(faits.slice(0, 2)).toEqual(['ébauche0', 'détail0']);
  expect(vue.slice(0, 5)).toEqual(['détail', expect.anything(), 'ébauche', 'ébauche', 'ébauche']);
  expect(parts).toEqual([...parts].sort((a, b) => a - b));
  expect(parts[parts.length - 1]).toBe(1);
  await laisserFaire();
  expect(vue).toEqual(['détail', 'détail', 'ébauche', 'ébauche', 'ébauche', 'ébauche', 'ébauche']);
});

it('le détail suit l’œil : il paraît à son approche, et le quartier quitté retourne à son ébauche', async () => {
  const { autour, vue, oublies, laisserFaire } = rue(7);
  await autour.ouvrir(() => {});
  await laisserFaire();
  autour.suivre({ x: 5 + ABORDS_M.oubli, y: 5 });
  await laisserFaire();
  expect(vue).toEqual(['détail', 'détail', 'détail', 'détail', 'ébauche', 'ébauche', 'ébauche']);
  autour.suivre({ x: 365, y: 5 });
  await laisserFaire();
  expect(vue).toEqual(['ébauche', 'ébauche', 'ébauche', 'ébauche', 'ébauche', 'détail', 'détail']);
  expect([...oublies].sort()).toEqual(['détail0', 'détail1', 'détail2', 'détail3']);
});

it('un détail fini après le départ de l’œil ne se montre pas', async () => {
  const { autour, vue, faits, oublies, laisserFaire } = rue(5), ouverte = autour.ouvrir(() => {}).catch(() => {});
  while (!faits.includes('détail0')) await Promise.resolve();
  autour.suivre({ x: 245, y: 5 });
  await Promise.all([ouverte, laisserFaire()]);
  expect(oublies).toContain('détail0');
  expect([vue[0], vue[4]]).toEqual(['ébauche', 'détail']);
});

it('une ébauche en panne à l’ouverture se dit ; un détail en panne laisse la sienne au quartier', async () => {
  const panne = () => Promise.reject(new Error('fil perdu')), seul = [{ x0: 0, y0: 0, x1: 1, y1: 1 }];
  const autour = dessinerAutour({ x: 0, y: 0 }, { boites: seul, travaux: 1, changer() {}, ebaucher: panne, detailler: panne });
  await expect(autour.ouvrir(() => {})).rejects.toThrow('fil perdu');
  const avertir = vi.spyOn(console, 'warn').mockImplementation(() => {}), montres: boolean[] = [];
  const rue = dessinerAutour({ x: 0, y: 0 }, { boites: seul, travaux: 1, changer() {}, ebaucher: () => Promise.resolve({ montrer: (oui) => montres.push(oui), oublier() {} }), detailler: panne });
  await rue.ouvrir(() => {});
  expect(montres).toEqual([true]);
  expect(avertir).toHaveBeenCalledOnce();
});
