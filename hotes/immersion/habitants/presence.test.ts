/** La promenade suit la journée de la ville sans s'arrêter : elle se recalcule d'une image à l'autre. MyEdO/game#8169 */
import { expect, it, vi } from 'vitest';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import type { EcartsDHabitants, HabitantDeVille, VilleOuverte } from '../../../src/noyau/index';
import { suivreLesPresences } from './presence';

const JOUR = 10, H = (heure: number) => JOUR * MINUTES_PER_DAY + heure * 60;
const local = (id: string, x: number, postes: number) => ({ id, maison: id, quartier: 'q', metier: 'logis', train: 'modeste', personnes: 4, assises: 4, postes, acces: { x, z: 0 }, niveau: 0 });
const LOCAUX = new Map([local('logis', 0, 0), local('forge', 40, 2), local('four', 80, 2)].map((l) => [l.id, l]));
const forgeron = (id: string): HabitantDeVille => ({ id, quartier: 'q', vie: 'forgeron', logis: { local: 'logis' }, menage: id, journees: ['jour'], equipe: 0, habitudes: {}, emploi: { ou: [{ local: 'forge' }] } });
const point = (ref: object) => ('local' in ref ? LOCAUX.get(ref.local as string)?.acces : undefined);
const ouverte = {
  point, placeDe: (ou: object) => ({ ...point(ou)!, solM: 0, lacet: 0 }), rues: { *chercher(a: unknown, b: unknown): Generator<void, unknown[]> { yield; return [a, b]; } },
  ville: { gens: [forgeron('ada'), forgeron('odo')], locaux: LOCAUX, point, etals: () => [], evenements: [], cat: catalogueDuProcessus(), peuplement: { metiers: [{ id: 'forgeron', journees: ['jour'] }, { id: 'boulanger', journees: ['jour'] }], situations: [] } },
} as unknown as VilleOuverte;

it('un mort quitte la rue aussitôt ; les autres gardent leur journée tant que la nouvelle se calcule', () => {
  const heure = vi.spyOn(performance, 'now').mockReturnValue(0);
  let ecarts: EcartsDHabitants = {};
  const suivi = suivreLesPresences(ouverte, { absent: () => false, ecarts: () => ecarts, minute: H(10) });
  const la = () => suivi.aLHeure(H(10), { x: 40, z: 0 }, 300, 1)!.map(({ liens, moment }) => [liens.id, moment!.ou]);
  expect(la()).toEqual([['ada', expect.objectContaining({ local: 'forge' })], ['odo', expect.objectContaining({ local: 'forge' })]]);

  ecarts = { ada: { fin: { depuis: H(9), mort: true } }, odo: { ouvrage: { depuis: H(9), vie: 'boulanger', emploi: { ou: [{ local: 'four' }] } } } };
  expect(la()).toEqual([['odo', expect.objectContaining({ local: 'forge' })]]);
  expect(la()).toEqual([['odo', expect.objectContaining({ local: 'four' })]]);
  expect(suivi.passants.has('ada')).toBe(false);
  heure.mockRestore();
});

it('la journée du lendemain se prépare avant la bascule de 5 h', () => {
  const ecarts = {}, suivi = suivreLesPresences(ouverte, { absent: () => false, ecarts: () => ecarts, minute: H(28) }), la = (minute: number) => suivi.aLHeure(minute, { x: 0, z: 0 }, 300, 1)!.length;
  const veille = suivi.journees();
  la(H(28.5));
  expect(suivi.journees()).toBe(veille);
  la(H(29));
  expect(suivi.journees()).not.toBe(veille);
  expect(la(H(29.1))).toBe(2);
});

it('un tour partagé entre plusieurs images rend les mêmes gens qu’un tour d’une traite', () => {
  const ecarts = {}, suivi = suivreLesPresences(ouverte, { absent: () => false, ecarts: () => ecarts, minute: H(10) }), la = (part: number) => suivi.aLHeure(H(10), { x: 40, z: 0 }, 300, part)?.map(({ liens }) => liens.id);
  expect([la(0.3), la(0.3)]).toEqual([undefined, ['ada', 'odo']]);
});
