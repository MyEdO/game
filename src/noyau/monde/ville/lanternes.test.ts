/** Une rue de trois maisons et une place : qui allume, qui souffle. MyEdO/game#8168 */
import { describe, expect, it } from 'vitest';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import type { HabitantDeVille, MomentTenu } from './gens';
import { lanternesTenues } from './lanternes';

const JOUR = 3, H = (heure: number) => JOUR * MINUTES_PER_DAY + heure * 60;
const LOCAUX = new Map([['logis', { maison: 'chez-elle' }], ['vide', { maison: 'inhabitee' }]]);
const LANTERNES = [{ x: 0, z: 0, maison: 'chez-elle' }, { x: 9, z: 0, maison: 'inhabitee' }, { x: 101, z: 0, maison: 'porte-de-ville' }, { x: 198, z: 0 }];
const POINTS: Record<string, number> = { porte: 100, pont: 200 };
const habitant = (id: string, h: Partial<HabitantDeVille> = {}): HabitantDeVille => ({ id, quartier: 'q', vie: 'v', logis: { local: 'logis' }, menage: id, journees: ['jour'], equipe: 0, habitudes: {}, ...h });
const ALLUMEUR = habitant('tobias', { vie: 'allumeur-de-lanternes', emploi: { tournee: [{ place: 'porte' }, { adresse: 'pont' }] } });
/** Dehors tout le jour, chez elle du soir au matin. */
const ELLE: MomentTenu[] = [{ debut: H(5), fin: H(19), ou: { hors: true } }, { debut: H(19), fin: H(29), ou: { local: 'logis', usage: 'dormir', rang: 0 } }];
/** Au matin et au soir, la porte, puis le pont une heure après. */
const LUI: MomentTenu[] = [6, 18].flatMap((h): MomentTenu[] => [
  { debut: H(h), fin: H(h) + 30, ou: { place: 'porte' } }, { debut: H(h) + 30, fin: H(h + 1), ou: { de: { place: 'porte' }, vers: { adresse: 'pont' } } }, { debut: H(h + 1), fin: H(h + 2), ou: { devant: { adresse: 'pont' }, rang: 0 } },
]);
const brulent = (gens: HabitantDeVille[], heure: number) => lanternesTenues(LANTERNES, {
  locaux: LOCAUX, gens, point: (ref) => { const x = POINTS['place' in ref ? ref.place : 'adresse' in ref ? ref.adresse : '']; return x === undefined ? undefined : { x, z: 0 }; },
  journees: new Map(gens.map(({ id }) => [id, id === 'tobias' ? LUI : ELLE])),
})(H(heure));

describe('les lanternes d’une ville', () => {
  const ville = [habitant('elle'), ALLUMEUR];
  it('une maison allume la sienne quand quelqu’un y est, jamais une maison vide', () => {
    expect([18.9, 19, 28].map((h) => brulent(ville, h).slice(0, 2))).toEqual([[false, false], [true, false], [true, false]]);
  });
  it('l’allumeur allume les autres à son passage du soir, et les souffle au matin', () => {
    expect([5, 6, 7, 12, 17.9, 18, 19, 28.9].map((h) => brulent(ville, h).slice(2))).toEqual([
      [true, true], [false, true], [false, false], [false, false], [false, false], [true, false], [true, true], [true, true],
    ]);
  });
  it('sans allumeur, les rues restent noires', () => {
    expect(brulent([habitant('elle')], 23)).toEqual([true, false, false, false]);
  });
});
