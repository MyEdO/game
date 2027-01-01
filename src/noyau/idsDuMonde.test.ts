import { describe, expect, it } from 'vitest';
import { auxIds, sansLeCompteurDesIds } from './idsDuMonde';

describe('sansLeCompteurDesIds : deux états au compteur près (MyEdO/game#7989)', () => {
  const etat = (neuf: number) => ({ sac: ['it-95', `it-${neuf}`, `it-${neuf + 1}`], tenu: `it-${neuf + 1}`, engage: `hero-${neuf + 2}`, arme: `hero-${neuf + 2}-fiche-0` });

  it.each([[96, 99], [98, 495], [495, 626], [999, 1000]])('un compteur parti de %i ou de %i donne le même texte, et ses ids se reprennent', (a, b) => {
    const [ici, la] = [sansLeCompteurDesIds(JSON.stringify(etat(a))), sansLeCompteurDesIds(JSON.stringify(etat(b)))];
    expect(la.json).toBe(ici.json);
    expect(auxIds(etat(a), ici.ids, la.ids)).toEqual(etat(b));
  });
});
