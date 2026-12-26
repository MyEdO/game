/**
 * La ligne d'une Zone d'Effet (`dansLaLigne`, `casesDeLaZdE`) : sa largeur suit la règle de pose du disque, sa longueur
 * celle de la portée (`formeDeLigne`). Sur 90 directions, trois échelles et quatre largeurs, la bande n'a aucun trou et
 * toute visée à portée est dans la ligne. LRCC 23 l.191, l.381
 */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../engine/grid';
import { formeDeLigne, type FormeDeZdE } from '../../engine/magic';
import { casesDeLaZdE, dansLaLigne } from './zones';
import type { Pt } from './path';

const ORIGINE = { x: 0, y: 0 };
const ECHELLES = [1, 2, 10];
const LARGEURS = [1, 2, 4, 6];
/** Les visées d'un octant, de (1,0) à (12,12) : 90 directions. */
const VISEES = Array.from({ length: 12 }, (_, i) => i + 1).flatMap((vx) => Array.from({ length: vx + 1 }, (_, vy) => ({ x: vx, y: vy })));

const ligne = (largeurM: number, mpt: number) => formeDeLigne(largeurM, 12 * mpt, mpt) as Extract<FormeDeZdE, { kind: 'ligne' }>;

/** La bande avance colonne par colonne sans trou ni rupture de la connexité à 8 depuis l'origine. */
function sansTrou(cases: Pt[]): boolean {
  const colonnes = new Map<number, number[]>();
  for (const c of cases) colonnes.set(c.x, [...(colonnes.get(c.x) ?? []), c.y]);
  const xmax = Math.max(...colonnes.keys());
  for (let x = 1; x <= xmax; x++) {
    const avant = colonnes.get(x - 1) ?? (x === 1 ? [ORIGINE.y] : []);
    const ici = colonnes.get(x) ?? [];
    if (!ici.length || !avant.some((ya) => ici.some((yb) => Math.abs(ya - yb) <= 1))) return false;
  }
  return true;
}

describe('ligne de ZdE : une bande sans trou qui contient toute visée à portée', () => {
  const cas = ECHELLES.flatMap((mpt) => LARGEURS.flatMap((largeurM) => VISEES.map((visee) => ({ mpt, largeurM, visee }))));

  it('1080 cas : aucun trou, aucune visée à portée hors de la ligne', () => {
    const trous: string[] = [];
    const viseesHors: string[] = [];
    for (const { mpt, largeurM, visee } of cas) {
      const forme = ligne(largeurM, mpt);
      const cases = casesDeLaZdE(forme, ORIGINE, visee);
      const nom = `mpt ${mpt}, largeur ${largeurM} m, visée (${visee.x},${visee.y})`;
      if (!sansTrou(cases)) trous.push(nom);
      if (chebyshev(ORIGINE, visee) <= forme.longueur && !dansLaLigne(visee, ORIGINE, visee, forme)) viseesHors.push(nom);
    }
    expect({ cas: cas.length, trous, viseesHors }).toEqual({ cas: 1080, trous: [], viseesHors: [] });
  });

  it('la largeur se pose comme le disque : 1 et 2 m font une case à 2 m par case, 4 et 6 m en font trois', () => {
    const largeurAxiale = (largeurM: number) => casesDeLaZdE(ligne(largeurM, 2), ORIGINE, { x: 6, y: 0 }).filter((c) => c.x === 3).length;
    expect(LARGEURS.map(largeurAxiale)).toEqual([1, 1, 3, 3]);
  });

  it('la ligne part devant le lanceur, jusqu’à sa longueur en Chebyshev, quelle que soit la visée', () => {
    const forme = formeDeLigne(2, 6, 2);
    expect(casesDeLaZdE(forme, { x: 5, y: 5 }, { x: 6, y: 5 })).toEqual([{ x: 6, y: 5 }, { x: 7, y: 5 }, { x: 8, y: 5 }]);
    expect(casesDeLaZdE(forme, { x: 5, y: 5 }, { x: 5, y: 5 })).toEqual([]);
  });
});

it('une Zone plus grande que la carte n’a que les cases de la carte, disque et ligne', () => {
  const scene = { dimensions: { w: 12, h: 10 } };
  expect(casesDeLaZdE({ kind: 'disque', rayon: 50 }, ORIGINE, { x: 6, y: 5 }, undefined, scene)).toHaveLength(120);
  expect(casesDeLaZdE({ kind: 'ligne', longueur: 50, largeur: 1 }, { x: 5, y: 5 }, { x: 6, y: 5 }, undefined, scene).map((c) => c.x)).toEqual([6, 7, 8, 9, 10, 11]);
});
