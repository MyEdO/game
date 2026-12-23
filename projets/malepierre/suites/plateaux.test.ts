/** Les plateaux de bataille du paquet se jouent vingt contre vingt, l'effectif de la plus grande bande (MyEdO/game#6463,
 *  MyEdO/game#5215) : aucun avertissement d'auteur, chaque bande debout à son bord, sa colonne pleine, aucune poche, trois passages séparés d'un bord à l'autre. */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { paquetDuJeu } from '../../../src/noyau';
import { reachableCells } from '../../../src/noyau/mapQC';
import { formationDeCombat } from '../../../src/noyau/monde/combatGeometry';
import { pathTo } from '../../../src/noyau/monde/path';
import { isWalkable, rectJouable } from '../../../src/noyau/monde/scene';
import { validateScene } from '../../../src/noyau/validateScene';
import { malepierre, RENCONTRE_DE_LA_BATAILLE } from '../contenu';
import { COMPOSITION } from '../livre';
import { JEU } from '../partie';

const EFFECTIF = JEU.tailleDuGroupe;
/** Les cases d'une colonne, la hauteur de la zone jouable. */
const COLONNE = 15;
const PASSAGES = 3;

const { scenes, worldMap } = paquetDuJeu(malepierre);
/** Les avertissements du paquet entier, jugé sous la composition du jeu. */
const AVERTISSEMENTS = validateScene(scenes, worldMap, undefined, composerLeJeu(COMPOSITION));
/** Chaque plateau de bataille : les ruines de la page, puis celui de chaque lieu de la carte qui rapporte. */
const PLATEAUX = ['ruines', ...worldMap!.places.filter((p) => p.rapporte).map((p) => p.scene.id)];

describe.each(PLATEAUX)('le plateau « %s »', (id) => {
  const scene = scenes.find((s) => s.id === id)!;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos!;
  const adverse = scene.entryPoints!.adverse!;
  const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;
  const ouest = formationDeCombat(scene, depart, EFFECTIF);
  const est = formationDeCombat(scene, adverse, EFFECTIF, new Set(ouest.map(cle)));

  it('porte sa rencontre, la bande adverse à son point d’entrée, sans aucun avertissement, et le butin des vaincus au vainqueur', () => {
    expect(scene.encounters.map((e) => [e.id, e.adversaire, e.butinDesVaincus])).toEqual([[RENCONTRE_DE_LA_BATAILLE, { id: 'adverse' }, true]]);
    expect(AVERTISSEMENTS.filter((w) => w.sceneId === id)).toEqual([]);
  });

  it('deux bandes de vingt se déploient chacune à son bord, sa colonne pleine, chaque membre debout sur une case à lui', () => {
    const colonne = (x: number, y: number) => Array.from({ length: COLONNE }, (_, i) => ({ x: x - 1, y: y + i }));
    expect([ouest, est].map((b) => b.slice(0, COLONNE))).toEqual([colonne(depart.x, depart.y), colonne(adverse.x, adverse.y)]);
    expect(new Set([...ouest, ...est].map(cle)).size).toBe(2 * EFFECTIF);
    expect([...ouest, ...est].filter((c) => !isWalkable(scene, c.x, c.y))).toEqual([]);
    expect(Math.min(...est.map((c) => c.x)) - Math.max(...ouest.map((c) => c.x)), 'le terrain entre les deux bandes').toBeGreaterThan(10);
  });

  it('chaque case marchable de la zone jouable s’atteint du départ du groupe', () => {
    const { x, y, w, h } = rectJouable(scene);
    const atteintes = reachableCells(scene, depart);
    const cases = Array.from({ length: w * h }, (_, i) => ({ x: x + (i % w), y: y + Math.floor(i / w) })).filter((c) => isWalkable(scene, c.x, c.y));
    expect(cases.length).toBeGreaterThan(0);
    expect(cases.filter((c) => !atteintes.has(`${cle(c)},0`))).toEqual([]);
  });

  it('trois passages sans case commune relient les deux colonnes', () => {
    const prises = new Set([ouest, est].flatMap((b) => b.slice(0, COLONNE)).map(cle));
    const passages = Array.from({ length: PASSAGES }, (_, i) => {
      const rang = Math.round((i * (COLONNE - 1)) / (PASSAGES - 1));
      const chemin = pathTo(scene, { x: ouest[rang]!.x + 1, y: ouest[rang]!.y }, { x: est[rang]!.x - 1, y: est[rang]!.y }, { blocked: prises });
      for (const p of chemin ?? []) prises.add(cle(p));
      return chemin;
    });
    expect(passages.map((p) => p !== null)).toEqual(Array.from({ length: PASSAGES }, () => true));
  });
});
