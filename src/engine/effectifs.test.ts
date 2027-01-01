/** Les effectifs (MyEdO/game#7672) : les hommes en nombre d'un lieu, comptés, réunis, mobilisés, perdus. */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { creatures } from '../data';
import { apresLesPertes, avecLesHommes, effectifEnArmes, nombreDHommes, presenceDuGuet, reunis } from './effectifs';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';

const [X, Y] = creatures.map((c) => c.id) as NonNullable<EffectifDuLieu['garnison']>[number]['id'][];
const VILLE: EffectifDuLieu = { garnison: [{ id: X, count: 7 }, { id: Y, count: 2 }], milice: [{ id: X, count: 91 }] };

describe('les effectifs (MyEdO/game#7672)', () => {
  it('la milice ne prend les armes que hors des semailles et des moissons (MSRC 40 l.269), la garnison toute l’année', () => {
    expect((['printemps', 'ete', 'automne', 'hiver'] as const).map((s) => nombreDHommes(effectifEnArmes(VILLE, s, catalogueDuProcessus())))).toEqual([9, 100, 9, 100]);
  });

  it('des morts, jamais plus que les hommes, chaque troupe perd sa part et leur somme est exacte', () => {
    for (let morts = 0; morts <= 120; morts++) {
      const apres = apresLesPertes(VILLE, morts);
      expect(nombreDHommes(apres), `${morts} morts`).toBe(100 - Math.min(morts, 100));
      for (const poste of ['garnison', 'milice'] as const) {
        expect(Math.abs(nombreDHommes(apres, poste) - nombreDHommes(VILLE, poste) * (1 - Math.min(morts, 100) / 100)), `${poste}, ${morts} morts`).toBeLessThan(2);
      }
    }
  });

  it('ajouter puis retirer les mêmes hommes rend l’effectif ; une troupe neuve s’ajoute, une troupe vidée sort', () => {
    const homme = { poste: 'garnison', id: Y } as const;
    expect(avecLesHommes(avecLesHommes(VILLE, homme, 3), homme, -3)).toEqual(VILLE);
    expect(avecLesHommes(VILLE, homme, -2).garnison).toEqual([{ id: X, count: 7 }]);
    expect(avecLesHommes({}, homme, 4)).toEqual({ garnison: [{ id: Y, count: 4 }] });
    expect(nombreDHommes(reunis(VILLE, VILLE))).toBe(200);
  });

  it('le Guet compté veille selon ses hommes : trait seul à son complet, moins en sous-nombre, rien sans personne', () => {
    const avec = (nombre: number) => presenceDuGuet({ presenceDuGuet: 2, guet: { complet: 10 }, effectif: { guet: [{ id: X, count: nombre }] } }, catalogueDuProcessus());
    expect([20, 15, 14, 10, 9, 5, 4, 1].map(avec)).toEqual([3, 3, 2, 2, 1, 1, 0, 0]);
    expect(presenceDuGuet({ presenceDuGuet: 2, guet: { complet: 10 }, effectif: { guet: [] } }, catalogueDuProcessus())).toBeUndefined();
    expect(presenceDuGuet({ presenceDuGuet: 2 }, catalogueDuProcessus())).toBe(2);
    expect(presenceDuGuet({ effectif: VILLE }, catalogueDuProcessus())).toBeUndefined();
  });
});
