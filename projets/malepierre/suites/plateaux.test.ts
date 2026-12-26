/** Les plateaux de bataille du paquet se jouent vingt contre vingt, l'effectif de la plus grande bande (MyEdO/game#6463,
 *  MyEdO/game#5215) : aucun avertissement d'auteur, chaque bande debout à son bord, sa colonne pleine, aucune poche,
 *  trois passages séparés d'un bord à l'autre, trois à cinq lieux nommés à tenir. */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { paquetDuJeu } from '../../../src/noyau';
import { reachableCells } from '../../../src/noyau/mapQC';
import { sceneEnJeu } from '../../../src/noyau/lisiere';
import { formationDeCombat, inRect } from '../../../src/noyau/monde/combatGeometry';
import { pathTo } from '../../../src/noyau/monde/path';
import { dansLaZoneJouable, isWalkable, rectJouable } from '../../../src/noyau/monde/scene';
import { sceneZoneTiles } from '../../../src/noyau/monde/zones';
import { bordsDuDeploiement, lieuxDuPlateau } from '../../../src/noyau/scenariosDeBataille';
import { validateScene } from '../../../src/noyau/validateScene';
import { malepierre, REGLAGE_DU_TOUR, RENCONTRE_DE_LA_BATAILLE } from '../contenu';
import { COMPOSITION } from '../livre';
import { JEU } from '../partie';

const EFFECTIF = JEU.tailleDuGroupe;
/** Les cases d'une colonne, la hauteur de la zone jouable. */
const COLONNE = 15;
const PASSAGES = 3;
/** Les cases praticables d'un lieu, au moins : les deux camps s'y disputent. Valeur d'adaptation MyEdO/game#5215 */
const CASES_A_TENIR = 6;

const { scenes, worldMap } = paquetDuJeu(malepierre);
const CATALOGUE = composerLeJeu(COMPOSITION);
/** Les avertissements du paquet entier, jugé sous la composition du jeu. */
const AVERTISSEMENTS = validateScene(scenes, worldMap, undefined, CATALOGUE);
/** Chaque plateau de bataille : les ruines de la page, puis celui de chaque lieu de la carte qui rapporte. */
const PLATEAUX = ['ruines', ...worldMap!.places.filter((p) => p.rapporte).map((p) => p.scene.id)];

const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;

describe.each(PLATEAUX)('le plateau « %s »', (id) => {
  const scene = scenes.find((s) => s.id === id)!;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos!;
  const adverse = scene.entryPoints!.adverse!;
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

  it('nomme trois à cinq lieux à tenir, disjoints, praticables, dans la zone jouable, hors des bords, à portée des deux bandes', () => {
    const lieux = lieuxDuPlateau(scene);
    expect(lieux.length).toBeGreaterThanOrEqual(3);
    expect(lieux.length).toBeLessThanOrEqual(5);
    expect(new Set(lieux.map((z) => z.label)).size).toBe(lieux.length);
    const cases = lieux.map((z) => sceneZoneTiles(z));
    const toutes = cases.flat().map(cle);
    expect(new Set(toutes).size).toBe(toutes.length);
    const enJeu = sceneEnJeu(scene, CATALOGUE);
    const bords = bordsDuDeploiement(scene, scene.encounters[0]!);
    const [parLOuest, parLEst] = [ouest, est].map((bande) => reachableCells(scene, bande[0]!));
    for (const [i, zone] of cases.entries()) {
      const nom = lieux[i]!.label;
      expect(zone.filter((c) => !dansLaZoneJouable(scene, c.x, c.y) || bords.some((b) => inRect(c, b))), nom).toEqual([]);
      const tenables = zone.filter((c) => isWalkable(enJeu, c.x, c.y) && parLOuest!.has(`${cle(c)},0`) && parLEst!.has(`${cle(c)},0`));
      expect(tenables.length, `${nom} : les cases qui se tiennent`).toBeGreaterThanOrEqual(CASES_A_TENIR);
    }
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

describe('les camps où la bande marche (MyEdO/game#7875)', () => {
  const CAMPS = worldMap!.places.filter((p) => !p.site);

  it('les camps sont les lieux où nul combat ne se livre', () => {
    expect(CAMPS.map((p) => p.id).sort()).toEqual(['bourg', 'brigandsburg', 'coupe-gorges', 'havre']);
  });

  it.each(CAMPS.map((p) => [p.id, p] as const))('« %s » : chaque service est tenu par quelqu’un, dans la rue ou derrière sa porte, et la bande y joint chacun à pied', (_id, lieu) => {
    const sceneDe = (id: string) => scenes.find((s) => s.id === id)!;
    const scene = sceneDe(lieu.scene.id);
    const gens = (s: typeof scene) => s.entities.filter((e) => e.kind === 'personnage');
    const seuils = scene.entities.filter((e) => e.etablissement);
    expect(seuils.map((e) => e.etablissement!.id).sort()).toEqual(lieu.services!.map((s) => s.id).sort());
    for (const s of lieu.services!) expect((s.scene ? gens(sceneDe(s.scene.id)) : seuils.filter((e) => e.etablissement!.id === s.id && e.kind === 'personnage')).length, `« ${s.label} » sans personne`).toBeGreaterThan(0);
    expect(gens(scene).filter((e) => !e.label).map((e) => e.id), 'sans nom').toEqual([]);
    const occupees = new Set(scene.entities.filter((e) => e.kind !== 'heroStart').map((e) => cle(e.pos!)));
    const libres = [...reachableCells(scene, scene.entities.find((e) => e.kind === 'heroStart')!.pos!)].map((c) => c.split(',').map(Number)).filter(([x, y]) => !occupees.has(`${x},${y}`));
    expect([...new Set([...gens(scene), ...seuils])].filter((e) => !libres.some(([x, y]) => chebyshev({ x: x!, y: y! }, e.pos!) === 1)).map((e) => e.id), 'hors d’atteinte').toEqual([]);
    expect(gens(scene).filter((e) => !isWalkable(scene, e.pos!.x, e.pos!.y)).map((e) => e.id), 'sur une case fermée').toEqual([]);
  });
});

describe('les scénarios de la cité (MyEdO/game#5215)', () => {
  it('tenir un éclat brut est une Exposition Modérée. LDB 19 l.51 ; CRB 043 l.35', () => {
    const bruts = REGLAGE_DU_TOUR.scenarios!.flatMap(({ objets }) => (objets?.objet === 'malepierre-brute' ? [objets.exposition] : []));
    expect(bruts).toEqual(['moderee', 'moderee']);
  });
});
