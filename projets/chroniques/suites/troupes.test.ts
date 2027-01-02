/** Les profils d'un monde ouvert, de ses troupes en donnée (`profilsDuMondeOuvert`). MyEdO/game#8129 */
import { describe, expect, it } from 'vitest';
import { profilsDuMondeOuvert } from '../../../src/hote/troupesDuJeu';
import { contenu } from '../contenu';
import troupes from '../troupes.json';

const UN_SOLDAT = { carriere: 'soldat' };
const profilDe = (profil: object) => profilsDuMondeOuvert({ ...troupes, profils: [{ id: 'un', recrues: [UN_SOLDAT], ...profil }] }, 'troupes.json', contenu.composition).un;

describe('les troupes d’un monde ouvert (`troupes.json`)', () => {
  it('un profil prend la marche commune, hors de ce que ses ordres y changent', () => {
    expect(profilDe({ ordres: { buts: { defendre: 1 } } }).ordres).toEqual({ buts: { defendre: 1 }, ...troupes.marche });
    expect(profilDe({ ordres: { buts: {}, portee: 45 } }).ordres?.portee).toBe(45);
  });

  it('un profil a sa période, ce qu’il prépare et ce qu’il garde en bourse, ses postes', () => {
    const propres = { preparation: ['vivres'], postes: [{ poste: 'trouver-un-abri', valeur: 45 }] };
    const { periode, ordres } = profilDe({ periode: { semaines: 4 }, ordres: { buts: {}, reserve: { gold: 1, silver: 0, brass: 2 }, ...propres } });
    expect([profilDe({}).periode, periode]).toEqual([24 * 60, 32 * 24 * 60]);
    expect(ordres).toMatchObject({ ...propres, reserve: 242 });
  });

  it('sans ordres, il garde son lieu ; sans repli, il n’a pas de seuil', () => {
    expect(profilDe({}).ordres).toBeUndefined();
    expect(profilDe({ ordres: { buts: {}, sansRepli: true } }).ordres).not.toHaveProperty('seuilDeRepli');
  });

  it('une rangée dit autant de recrues que son compte, chacune sans le sou, avec son argent, à son niveau, ou à son plan et ses PX', () => {
    const argent = { gold: 40, silver: 0, brass: 0 };
    const { effectif, recrues } = profilDe({ recrues: [{ count: 2, ...UN_SOLDAT }, { carriere: 'marchand', argent }, { carriere: 'soldat', niveau: 2 }, { carriere: 'soldat', plan: 'soldat', px: 50 }] });
    expect(effectif).toBe(5);
    expect(recrues.slice(1)).toEqual([
      { carriere: 'soldat', budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }, { carriere: 'marchand', budget: { px: 0, argent } }, { carriere: 'soldat', niveau: 2 },
      { carriere: 'soldat', plan: 'soldat', budget: { px: 50, argent: { gold: 0, silver: 0, brass: 0 } } },
    ]);
  });

  it.each([
    ['une créature que le bestiaire n’a pas', { recrues: [{ creature: 'nulle-part' }] }, /nulle-part/],
    ['un niveau et de l’argent à la fois', { recrues: [{ carriere: 'soldat', niveau: 2, argent: { gold: 1, silver: 0, brass: 0 } }] }, /à son niveau, ou avec ses PX et son argent/],
    ['un niveau et des PX à la fois', { recrues: [{ carriere: 'soldat', niveau: 2, px: 50 }] }, /à son niveau, ou avec ses PX et son argent/],
    ['un seuil de repli à qui ne se replie jamais', { ordres: { buts: {}, sansRepli: true, seuilDeRepli: 0.5 } }, /n’a pas de seuil/],
  ])('refuse %s', (_, profil, nomme) => {
    expect(() => profilDe(profil)).toThrow(nomme);
  });
});
