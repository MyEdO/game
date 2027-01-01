import { expect, it, vi } from 'vitest';
import { tableTotale } from '../../src/lib/tableTotale';
import { VUES_DU_BATI, type VueDuBati } from '../../src/noyau/index';
import { abordsM, type Dessin, dessinerAutour } from './autourDeLOeil';
import { PORTEES_M } from './portee';

/** Une rue de `n` morceaux de 10 m tous les 60 m vers l'est ; `vues` dit ce qui se montre de chacun, `faits` l'ordre des travaux, `tenus` ce qui
 *  occupe la carte. */
function rue(n: number, travaux = 1, dessiner?: (rang: number, vue: VueDuBati) => Promise<Dessin>) {
  const vues = Array.from({ length: n }, () => new Set<VueDuBati>()), faits: string[] = [], tenus = new Set<string>();
  const autour = dessinerAutour({ x: 5, y: 5 }, {
    boites: vues.map((_, i) => ({ x0: 60 * i, y0: 0, x1: 60 * i + 10, y1: 10 })), porteesM: PORTEES_M, travaux, changer() {},
    dessiner: dessiner ?? ((rang, vue) => {
      faits.push(vue + rang);
      tenus.add(vue + rang);
      return Promise.resolve({ montrer: (oui) => { vues[rang][oui ? 'add' : 'delete'](vue); }, oublier() { tenus.delete(vue + rang); vues[rang].delete(vue); } });
    }),
  });
  return { autour, faits, tenus, vues: () => vues.map((v) => [...v].join('+')), laisserFaire: () => new Promise((suite) => { setTimeout(suite); }) };
}

it('la ville s’ouvre dès que la rue de l’œil est dessinée et son horizon fermé, le reste suit', async () => {
  const { autour, vues, faits, laisserFaire } = rue(8), parts: number[] = [];
  await autour.ouvrir((part) => parts.push(part));
  expect(faits.slice(0, 4)).toEqual(VUES_DU_BATI.map((vue) => vue + 0));
  expect(vues()[0]).toBe('detail+dedans');
  expect(parts).toEqual([...parts].sort((a, b) => a - b));
  expect(parts[parts.length - 1]).toBe(1);
  await laisserFaire();
  expect(vues()).toEqual(['detail+dedans', 'detail', 'ebauche', 'ebauche', 'horizon', 'horizon', 'horizon', 'horizon']);
});

it('les vues suivent l’œil, et ce qu’il quitte rend sa place', async () => {
  const { autour, vues, tenus, laisserFaire } = rue(8);
  await autour.ouvrir(() => {});
  autour.suivre({ x: 425, y: 5 });
  await laisserFaire();
  expect(vues()).toEqual(['horizon', 'horizon', 'horizon', 'horizon', 'ebauche', 'ebauche', 'detail', 'detail+dedans']);
  const gardes = tableTotale(VUES_DU_BATI, (vue) => [...tenus].filter((t) => t.startsWith(vue)).length);
  expect(gardes).toEqual({ horizon: 8, ebauche: 4, detail: 2, dedans: 1 });
});

it('le dedans se lit de plus loin quand une coupe l’ouvre à un œil qui le survole', async () => {
  const { autour, vues, laisserFaire } = rue(3);
  await autour.ouvrir(() => {});
  autour.suivre({ x: 5, y: 5 }, 300);
  await laisserFaire();
  expect(vues()).toEqual(['detail+dedans', 'detail+dedans', 'ebauche']);
  autour.suivre({ x: 5, y: 5 });
  expect(vues()).toEqual(['detail+dedans', 'detail', 'ebauche']);
});

it('une vue finie après le départ de l’œil ne se garde pas', async () => {
  const { autour, vues, faits, tenus, laisserFaire } = rue(8), ouverte = autour.ouvrir(() => {});
  while (!faits.includes('detail0')) await Promise.resolve();
  autour.suivre({ x: 5 + abordsM(PORTEES_M).ebauche.a + 200, y: 5 });
  await Promise.all([ouverte, laisserFaire()]);
  expect([tenus.has('detail0'), vues()[0]]).toEqual([false, 'horizon']);
});

it('un morceau sans aucune vue à l’ouverture se dit ; une vue en panne laisse la précédente', async () => {
  const panne = () => Promise.reject(new Error('fil perdu'));
  await expect(rue(1, 1, panne).autour.ouvrir(() => {})).rejects.toThrow('fil perdu');
  const avertir = vi.spyOn(console, 'warn').mockImplementation(() => {}), montres: boolean[] = [];
  await rue(1, 1, (_, vue) => (vue === 'horizon' ? Promise.resolve({ montrer: (oui) => montres.push(oui), oublier() {} }) : panne())).autour.ouvrir(() => {});
  expect(montres).toEqual([true]);
  expect(avertir).toHaveBeenCalledTimes(3);
});
