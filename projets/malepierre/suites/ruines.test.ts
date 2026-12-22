/** La carte des ruines se joue quinze contre quinze (MyEdO/game#6463) : chaque bande en colonne à son bord, aucune poche,
 *  trois passages séparés d'un bord à l'autre. */
import { describe, expect, it } from 'vitest';
import { reachableCells } from '../../../src/noyau/mapQC';
import { formationDeCombat } from '../../../src/noyau/monde/combatGeometry';
import { pathTo } from '../../../src/noyau/monde/path';
import { isWalkable, rectJouable } from '../../../src/noyau/monde/scene';
import { sceneDuPaquet } from '../contenu';

const EFFECTIF = 15;
const PASSAGES = 3;

describe('la carte des ruines', () => {
  const scene = sceneDuPaquet('ruines');
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos!;
  const adverse = scene.entryPoints!.adverse!;
  const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;
  const ouest = formationDeCombat(scene, depart, EFFECTIF);
  const est = formationDeCombat(scene, adverse, EFFECTIF, new Set(ouest.map(cle)));

  it('deux bandes de quinze se déploient chacune en une colonne pleine, à son bord', () => {
    const colonne = (x: number, y: number) => Array.from({ length: EFFECTIF }, (_, i) => ({ x: x - 1, y: y + i }));
    expect([ouest, est]).toEqual([colonne(depart.x, depart.y), colonne(adverse.x, adverse.y)]);
  });

  it('chaque case marchable de la zone jouable s’atteint du départ du groupe', () => {
    const { x, y, w, h } = rectJouable(scene);
    const atteintes = reachableCells(scene, depart);
    const cases = Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) })).filter((c) => isWalkable(scene, c.x, c.y));
    expect(cases.length).toBeGreaterThan(0);
    expect(cases.filter((c) => !atteintes.has(`${cle(c)},0`))).toEqual([]);
  });

  it('trois passages sans case commune relient les deux bandes déployées', () => {
    const prises = new Set([...ouest, ...est].map(cle));
    const passages = Array.from({ length: PASSAGES }, (_, i) => {
      const rang = Math.round((i * (EFFECTIF - 1)) / (PASSAGES - 1));
      const chemin = pathTo(scene, { x: ouest[rang]!.x + 1, y: ouest[rang]!.y }, { x: est[rang]!.x - 1, y: est[rang]!.y }, { blocked: prises });
      for (const p of chemin ?? []) prises.add(cle(p));
      return chemin;
    });
    expect(passages.map((p) => p !== null)).toEqual(Array.from({ length: PASSAGES }, () => true));
  });
});
