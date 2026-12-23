/** Les plateaux de bataille du paquet se jouent quinze contre quinze (MyEdO/game#6463, MyEdO/game#5215) : aucun
 *  avertissement d'auteur, chaque bande en colonne à son bord, aucune poche, trois passages séparés d'un bord à l'autre. */
import { describe, expect, it } from 'vitest';
import { paquetDuJeu } from '../../../src/noyau';
import { reachableCells } from '../../../src/noyau/mapQC';
import { formationDeCombat } from '../../../src/noyau/monde/combatGeometry';
import { pathTo } from '../../../src/noyau/monde/path';
import { isWalkable, rectJouable } from '../../../src/noyau/monde/scene';
import { validateScene } from '../../../src/noyau/validateScene';
import { malepierre } from '../contenu';

const EFFECTIF = 15;
const PASSAGES = 3;

/** Chaque plateau de bataille et la rencontre qui s'y joue. */
const PLATEAUX = [
  ['ruines', 'bataille'],
  ['quartier-fosse', 'rencontre'],
  ['quartier-riche', 'rencontre'],
  ['quartier-pauvre', 'rencontre'],
  ['quartier-manoir-des-sorciers', 'rencontre'],
  ['quartier-baraquements', 'rencontre'],
  ['quartier-cimetiere', 'rencontre'],
  ['quartier-quais', 'rencontre'],
  ['quartier-marchands', 'rencontre'],
  ['quartier-porte-sud', 'rencontre'],
  ['quartier-roc', 'rencontre'],
  ['quartier-porte-ouest', 'rencontre'],
  ['quartier-statue', 'rencontre'],
  ['quartier-palais', 'rencontre'],
  ['quartier-jardins', 'rencontre'],
  ['quartier-nain', 'rencontre'],
  ['quartier-artisans', 'rencontre'],
  ['quartier-geoles', 'rencontre'],
  ['quartier-executions', 'rencontre'],
  ['quartier-temple-de-morr', 'rencontre'],
  ['quartier-porte-riviere', 'rencontre'],
  ['quartier-pont', 'rencontre'],
  ['quartier-amphitheatre', 'rencontre'],
  ['quartier-horloge', 'rencontre'],
  ['quartier-bibliotheque', 'rencontre'],
  ['quartier-petit-moot', 'rencontre'],
  ['quartier-receleurs', 'rencontre'],
  ['quartier-temple-de-sigmar', 'rencontre'],
  ['quartier-marche', 'rencontre'],
  ['quartier-hotel-de-ville', 'rencontre'],
  ['quartier-porte-est', 'rencontre'],
] as const;

const scenes = paquetDuJeu(malepierre).scenes;

describe.each(PLATEAUX)('le plateau « %s »', (id, rencontre) => {
  const scene = scenes.find((s) => s.id === id)!;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos!;
  const adverse = scene.entryPoints!.adverse!;
  const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;
  const ouest = formationDeCombat(scene, depart, EFFECTIF);
  const est = formationDeCombat(scene, adverse, EFFECTIF, new Set(ouest.map(cle)));

  it('porte sa rencontre, la bande adverse à son point d’entrée, sans aucun avertissement', () => {
    expect(scene.encounters.map((e) => [e.id, e.adversaire])).toEqual([[rencontre, { id: 'adverse' }]]);
    expect(validateScene([scene])).toEqual([]);
  });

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
