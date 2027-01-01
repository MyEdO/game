/** Les plateaux de bataille du paquet se jouent vingt contre vingt, l'effectif de la plus grande bande (MyEdO/game#6463,
 *  MyEdO/game#5215) : aucun avertissement d'auteur, chaque bande debout à son bord, sa colonne pleine, aucune poche,
 *  trois passages séparés d'un bord à l'autre, trois à cinq lieux nommés à tenir, et des étages où l'on monte à pied, en
 *  grimpant et d'un saut (MyEdO/game#5217). */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../../../src/engine/grid';
import { CAMPS_ADVERSES } from '../../../src/engine/relations';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { paquetDuJeu } from '../../../src/noyau';
import { franchissementsDeLaScene } from '../../../src/noyau/aretes';
import { sansSesTenanciers } from '../../../src/noyau/bandeDeRencontre';
import { reachableCells } from '../../../src/noyau/mapQC';
import { sceneEnJeu } from '../../../src/noyau/lisiere';
import { capDeLaFormation, formationDeCombat, inRect } from '../../../src/noyau/monde/combatGeometry';
import { sautsDeLaScene } from '../../../src/noyau/monde/jumpMove';
import { pathTo, tileFromKey, type Pt } from '../../../src/noyau/monde/path';
import { METRES_PER_LEVEL } from '../../../src/noyau/monde/relief';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { dansLaZoneJouable, heightAt, isWalkable, rectJouable, type Scene } from '../../../src/noyau/monde/scene';
import { sceneZoneTiles } from '../../../src/noyau/monde/zones';
import { bordsDuDeploiement, departsDesCamps } from '../../../src/noyau/monde/bordsDuPlateau';
import { lieuxDuPlateau } from '../../../src/noyau/scenariosDeBataille';
import { validateScene } from '../../../src/noyau/validateScene';
import { malepierre, REGLAGES, RENCONTRE_DE_LA_BATAILLE } from '../contenu';
import { COMPOSITION, IDS_DES_BANDES } from '../livre';
import { JEU } from '../partie';

const EFFECTIF = JEU.tailleDuGroupe;
/** Une bande à plusieurs camps au quartier. Valeur d'adaptation MyEdO/game#5210 */
const BANDE_MOYENNE = 10;
/** Les cases d'une colonne, la hauteur de la zone jouable. */
const COLONNE = 15;
const PASSAGES = 3;
/** Les cases praticables d'un lieu, au moins : les deux camps s'y disputent. Valeur d'adaptation MyEdO/game#5215 */
const CASES_A_TENIR = 6;
/** Le Mouvement d’un Humain. LDB 06 l.53 */
const MOUVEMENT = 4;

/** Le plancher d'un étage, en mètres. */
const ETAGE_M = METRES_PER_LEVEL;

const { scenes, worldMap } = paquetDuJeu(malepierre);
const CATALOGUE = composerLeJeu(COMPOSITION);
/** Les avertissements du paquet entier, jugé sous la composition du jeu. */
const AVERTISSEMENTS = validateScene(scenes, worldMap, undefined, CATALOGUE);
/** Chaque plateau de bataille : les ruines de la page, puis celui de chaque lieu de la carte qui rapporte. */
const PLATEAUX = ['ruines', ...worldMap!.places.filter((p) => p.rapporte).map((p) => p.scene.id)];

const cle = (p: { x: number; y: number }) => `${p.x},${p.y}`;
const cleALEtage = (p: Pt) => `${cle(p)},${p.z ?? 0}`;

/** Les escalades de `scene` et les sauts d'un Humain. */
const gestesDe = (scene: Scene) => ({
  escalades: franchissementsDeLaScene(scene, CATALOGUE).filter(({ geste }) => geste === 'escalade'),
  sauts: sautsDeLaScene(scene, MOUVEMENT, { foot: 1 }, CATALOGUE),
});
/** Les cases de `scene` qu'on atteint de `depart` à pied, en grimpant ou en sautant. */
function atteintesParTousLesGestes(scene: Scene, depart: Pt): Set<string> {
  const { escalades, sauts } = gestesDe(scene);
  const atteintes = new Set(reachableCells(scene, depart));
  for (let gagne = true; gagne;) {
    gagne = false;
    for (const { de, arrivee } of [...escalades, ...sauts]) if (atteintes.has(cleALEtage(de)) && !atteintes.has(cleALEtage(arrivee))) {
      for (const c of reachableCells(scene, arrivee)) atteintes.add(c);
      gagne = true;
    }
  }
  return atteintes;
}

describe.each(PLATEAUX)('le plateau « %s »', (id) => {
  const scene = scenes.find((s) => s.id === id)!;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos!;
  const adverse = scene.entryPoints!.adverse!;
  const ouest = formationDeCombat(scene, depart, EFFECTIF).filter((p) => p !== null);
  const est = formationDeCombat(scene, adverse, EFFECTIF, new Set(ouest.map(cle))).filter((p) => p !== null);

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

  it.each([[4, 4], [CAMPS_ADVERSES.length, 2]])('%i bandes de dix se déploient chacune à son départ, à %i cases l’une de l’autre au moins, chaque membre sur une case à lui (MyEdO/game#5210)', (nombre, ecart) => {
    const prises = new Set<string>();
    const bandes = departsDesCamps(scene, scene.encounters[0]!, depart, nombre).map((d) => {
      const cases = formationDeCombat(scene, d.depart, BANDE_MOYENNE, prises, capDeLaFormation(d.depart, d.cibles, 'S'), undefined, d.serre).filter((p) => p !== null);
      for (const c of cases) prises.add(cle(c));
      return cases;
    });
    expect([prises.size, bandes.flat().filter((c) => !isWalkable(scene, c.x, c.y))]).toEqual([nombre * BANDE_MOYENNE, []]);
    const ecarts = bandes.flatMap((a, i) => bandes.slice(i + 1).map((b) => Math.min(...a.flatMap((p) => b.map((q) => chebyshev(p, q))))));
    expect(Math.min(...ecarts), `${ecarts}`).toBeGreaterThanOrEqual(ecart);
    const atteintes = atteintesParTousLesGestes(scene, depart);
    expect(bandes.flat().filter((c) => !atteintes.has(cleALEtage(c)))).toEqual([]);
  });

  const { x, y, w, h } = rectJouable(scene);
  const marchables = scene.layers.flatMap(({ z }) => Array.from({ length: w * h }, (_, i): Pt => ({ x: x + (i % w), y: y + Math.floor(i / w), z })).filter((c) => isWalkable(scene, c.x, c.y, z)));

  it('chaque case marchable de la zone jouable, à chaque étage, s’atteint du départ du groupe', () => {
    const atteintes = atteintesParTousLesGestes(scene, depart);
    expect(marchables.length).toBeGreaterThan(0);
    expect(marchables.map(cleALEtage).filter((c) => !atteintes.has(c))).toEqual([]);
  });

  it('se joue en étages : un lieu s’y tient en hauteur, on y monte à pied et en grimpant, et l’on y saute d’un plancher à l’autre (MyEdO/game#5217)', () => {
    const { escalades, sauts } = gestesDe(scene);
    const enHaut = ({ x, y, z = 0 }: Pt) => heightAt(scene, x, y, z) >= ETAGE_M;
    const aPied = [...reachableCells(scene, depart)].map(tileFromKey);
    expect({
      lieux: lieuxDuPlateau(scene).filter((l) => sceneZoneTiles(l).every(enHaut)).length > 0,
      aPied: aPied.some(enHaut),
      enGrimpant: escalades.some(({ de, arrivee }) => !enHaut(de) && enHaut(arrivee)),
      enSautant: sauts.some(({ de, arrivee }) => enHaut(de) && enHaut(arrivee)),
    }).toEqual({ lieux: true, aPied: true, enGrimpant: true, enSautant: true });
  });

  it('nomme trois à cinq lieux à tenir, disjoints, praticables, dans la zone jouable, hors des bords, à portée des deux bandes', () => {
    const lieux = lieuxDuPlateau(scene);
    expect(lieux.length).toBeGreaterThanOrEqual(3);
    expect(lieux.length).toBeLessThanOrEqual(5);
    expect(new Set(lieux.map((z) => z.label)).size).toBe(lieux.length);
    const cases = lieux.map((z) => sceneZoneTiles(z));
    const toutes = cases.flat().map(cleALEtage);
    expect(new Set(toutes).size).toBe(toutes.length);
    const enJeu = sceneEnJeu(scene, CATALOGUE);
    const bords = bordsDuDeploiement(scene, scene.encounters[0]!, 2).map(({ bord }) => bord);
    const [parLOuest, parLEst] = [ouest, est].map((bande) => atteintesParTousLesGestes(scene, bande[0]!));
    for (const [i, zone] of cases.entries()) {
      const nom = lieux[i]!.label;
      expect(zone.filter((c) => !dansLaZoneJouable(scene, c.x, c.y) || bords.some((b) => inRect(c, b))), nom).toEqual([]);
      const tenables = zone.filter((c) => isWalkable(enJeu, c.x, c.y, c.z) && parLOuest!.has(cleALEtage(c)) && parLEst!.has(cleALEtage(c)));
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

const sceneDe = (id: string) => scenes.find((s) => s.id === id)!;
const gens = (s: Scene) => s.entities.filter((e) => e.kind === 'personnage');
/** Les seuils et les gens de la scène que nul ne joint à pied depuis son départ, une case libre à côté d'eux. */
function horsDAtteinte(scene: Scene): string[] {
  const occupees = new Set(scene.entities.filter((e) => e.kind !== 'heroStart').map((e) => cle(e.pos!)));
  const libres = [...reachableCells(scene, scene.entities.find((e) => e.kind === 'heroStart')!.pos!)].map((c) => c.split(',').map(Number)).filter(([x, y]) => !occupees.has(`${x},${y}`));
  return [...new Set([...gens(scene), ...scene.entities.filter((e) => e.etablissement)])].filter((e) => !libres.some(([x, y]) => chebyshev({ x: x!, y: y! }, e.pos!) === 1)).map((e) => e.id);
}

it('chaque scène du projet a l’échelle du bourg (MyEdO/game#7875)', () => {
  const bourg = scenes.find((s) => s.id === 'bourg')!.metresPerTile;
  expect(scenes.filter((s) => s.metresPerTile !== bourg).map((s) => [s.id, s.metresPerTile])).toEqual([]);
});

describe('les camps où la bande marche (MyEdO/game#7875)', () => {
  const CAMPS = worldMap!.places.filter((p) => !p.site);

  it('les camps sont les lieux où nul combat ne se livre', () => {
    expect(CAMPS.map((p) => p.id).sort()).toEqual(['bourg', 'brigandsburg', 'coupe-gorges', 'havre']);
  });

  it.each(CAMPS.map((p) => [p.id, p] as const))('« %s » : chaque service est tenu par quelqu’un, dans la rue ou derrière sa porte, et la bande y joint chacun à pied', (_id, lieu) => {
    const scene = sceneDe(lieu.scene.id);
    const seuils = scene.entities.filter((e) => e.etablissement);
    expect(seuils.map((e) => e.etablissement!.id).sort()).toEqual(lieu.services!.map((s) => s.id).sort());
    for (const s of lieu.services!) expect((s.scene ? gens(sceneDe(s.scene.id)) : seuils.filter((e) => e.etablissement!.id === s.id && e.kind === 'personnage')).length, `« ${s.label} » sans personne`).toBeGreaterThan(0);
    expect(gens(scene).filter((e) => !e.label).map((e) => e.id), 'sans nom').toEqual([]);
    expect(horsDAtteinte(scene), 'hors d’atteinte').toEqual([]);
    expect(gens(scene).filter((e) => !isWalkable(scene, e.pos!.x, e.pos!.y)).map((e) => e.id), 'sur une case fermée').toEqual([]);
  });
});

describe('qui la bande rencontre au quartier (MyEdO/game#5215)', () => {
  const OUVERTS = worldMap!.places.filter((p) => p.site && p.services?.length);
  /** Les établissements que tient quelqu'un dans la scène `s`. */
  const tenus = (s: Scene) => gens(s).flatMap((e) => (e.etablissement ? [e.etablissement.id] : []));

  it.each(OUVERTS.map((p) => [p.id, p] as const))('« %s » : chaque service est tenu par quelqu’un de nommé, que la bande joint à pied, qui la salue et à qui elle répond', (_id, lieu) => {
    const quartier = sceneDe(lieu.scene.id);
    const presents = new Set([quartier, ...lieu.services!.flatMap((s) => (s.scene ? [sceneDe(s.scene.id)] : []))].flatMap(tenus));
    // Un hospice n'a que sa porte dans la rue : c'est le soigneur de sa scène qui parle.
    const soignes = new Set(lieu.services!.filter((s) => s.kind.id === 'hospice' && gens(sceneDe(s.scene!.id)).some((e) => e.label)).map((s) => s.id));
    expect(lieu.services!.filter((s) => !presents.has(s.id) && !soignes.has(s.id)).map((s) => s.id), 'services que nul ne tient').toEqual([]);
    expect(lieu.services!.filter((s) => !soignes.has(s.id) && !(s.hostLine && s.offres?.length && s.offres.every((o) => o.label))).map((s) => s.id), 'sans un mot pour la bande').toEqual([]);
    expect(gens(quartier).filter((e) => !e.label).map((e) => e.id), 'sans nom').toEqual([]);
    expect(horsDAtteinte(quartier), 'hors d’atteinte').toEqual([]);
  });

  it('nul n’y reste quand la bande s’y bat', () => {
    expect(OUVERTS.flatMap((p) => gens(sansSesTenanciers(sceneDe(p.scene.id))).filter((e) => e.etablissement).map((e) => e.id))).toEqual([]);
  });
});

describe('le camp de chaque faction dans son quartier (MyEdO/game#7875)', () => {
  const DEPARTS = worldMap!.places.filter((p) => p.site).flatMap((p) => (p.compagnies ?? []).filter((c) => IDS_DES_BANDES.some((id) => id === c.faction?.id)).map((c) => [c.faction!.id, p] as const));

  it('sept factions partent d’un quartier', () => {
    expect(DEPARTS).toHaveLength(IDS_DES_BANDES.length - 1);
  });

  it.each(DEPARTS)('« %s » : la partie s’ouvre dans son camp, derrière une porte de son quartier, et chacun s’y joint à pied', (faction, lieu) => {
    const quartier = sceneDe(lieu.scene.id);
    const porte = lieu.services!.find((s) => s.id === 'campement')!;
    const camp = sceneDe(porte.scene!.id);
    expect(camp.id).toBe(`camp-${faction}`);
    expect([camp.zoneJouable!.w <= 24, camp.zoneJouable!.h <= 18]).toEqual([true, true]);
    expect(quartier.entities.filter((e) => e.etablissement?.id === porte.id && e.label).length, 'sa porte dans la rue').toBe(1);
    expect([horsDAtteinte(quartier), horsDAtteinte(camp)], 'hors d’atteinte').toEqual([[], []]);
    expect(gens(camp).filter((e) => !e.label || !isWalkable(camp, e.pos!.x, e.pos!.y)).map((e) => e.id), 'sans nom, ou sur une case fermée').toEqual([]);

    const tenus = new Set(gens(camp).flatMap((e) => (e.etablissement ? [e.etablissement.id] : [])));
    expect(lieu.services!.filter((s) => tenus.has(s.id)).map((s) => s.id), 'sa forge et ses provisions').toEqual(expect.arrayContaining(['forge', 'provisions']));
    expect(lieu.services!.filter((s) => tenus.has(s.id) && !(s.hostLine && s.offres?.length)).map((s) => s.id), 'sans un mot pour la bande').toEqual([]);
    expect(camp.dialogues.filter((d) => JSON.stringify(d).includes('"medicalAid"')).map((d) => gens(camp).some((e) => e.dialogueId?.id === d.id)), 'qui panse').toEqual([true]);

    const effets = (quartier.triggers.find((t) => t.id === 'fil')!.flow as { etapes: { effet: Effect }[] }).etapes.map((e) => e.effet);
    const objectif = effets.find((e) => e.type === 'setObjective')!;
    expect(objectif.vers?.lieu, 'le premier pas se fait au camp').toEqual({ id: lieu.id });
    const recruteur = gens(camp).find((e) => e.id === objectif.vers!.who)!;
    expect(recruteur.etablissement).toEqual({ id: porte.id });
    expect(effets[effets.length - 1]).toEqual({ type: 'transition', scene: { id: camp.id }, entry: 'arrivee' });
    const arrivee = camp.entryPoints!.arrivee!;
    expect(chebyshev(arrivee, recruteur.pos!), 'à quelques pas du recruteur').toBeLessThanOrEqual(4);
  });

  it('sans aucun avertissement d’auteur', () => {
    expect(AVERTISSEMENTS.filter((w) => w.sceneId?.startsWith('camp-') || DEPARTS.some(([, { id }]) => id === w.refId))).toEqual([]);
  });
});

describe('les scénarios de la cité (MyEdO/game#5215)', () => {
  it('tenir un éclat brut est une Exposition Modérée. LDB 19 l.51 ; CRB 043 l.35', () => {
    const bruts = REGLAGES.tour.scenarios!.flatMap(({ objets }) => (objets?.objet === 'malepierre-brute' ? [objets.exposition] : []));
    expect([bruts.length > 0, new Set(bruts)]).toEqual([true, new Set(['moderee'])]);
  });
});
