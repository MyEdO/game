import { describe, expect, it } from 'vitest';
import { auxObjets, sansLeCompteurDesObjets } from './idsDuMonde';

describe('sansLeCompteurDesObjets : deux états au compteur près (MyEdO/game#7989)', () => {
  const etat = (neuf: number) => ({ sac: ['it-95', `it-${neuf}`, `it-${neuf + 1}`], tenu: `it-${neuf + 1}` });

  it.each([[96, 99], [98, 495], [495, 626], [999, 1000]])('un compteur parti de %i ou de %i donne le même texte, et ses objets se reprennent', (a, b) => {
    const [ici, la] = [sansLeCompteurDesObjets(JSON.stringify(etat(a))), sansLeCompteurDesObjets(JSON.stringify(etat(b)))];
    expect(la.json).toBe(ici.json);
    expect(auxObjets(etat(a), ici.objets, la.objets)).toEqual(etat(b));
  });
});
