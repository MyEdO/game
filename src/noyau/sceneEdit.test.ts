import { describe, it, expect } from 'vitest';
import { tileAt, type Scene, type SceneEntity } from './monde/scene';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { HORS_PROJET } from './monde/idsDEntites';
import { addArchitectureBody } from './sceneEdit/architecture';
import { bodyFootCells } from './sceneEdit/toitures';
import { dupliquerLEntite, poserUneTroupe } from './sceneEdit/copies';
import { editEntity, TypeNonNomme, moveEntityTo, normaliseAssises, seatOccupant } from './sceneEdit/entites';
import { putLayer, resizeGrid } from './sceneEdit/terrain';
import { validateScene } from './validateScene';
import { estAbsent, terrainAbsent } from './monde/terrain';
import { PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { AUTRE_PERSONNAGE, CAT } from './corpsDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

/**
 * Un corps CRÉÉ à l'éditeur naît BORNÉ (#1172) : sans emprise, chaque nouvelle maison posée serait un
 * second résiduel qui se disputerait le plancher avec le premier.
 */
describe('addArchitectureBody — le corps naît BORNÉ à l’emprise du geste', () => {
  it('l’étage z0 porte d’emblée un volume à l’emprise demandée', () => {
    const { scene, id } = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 3, y: 4, w: 2, h: 2 });
    const body = scene.architecture!.find((candidate) => candidate.id === id)!;
    expect(body.storeys[0].parts).toEqual([{ id: 'part-0', foot: { x: 3, y: 4, w: 2, h: 2 } }]);
    expect([...bodyFootCells(body)].sort()).toEqual(['3,4', '3,5', '4,4', '4,5']);
  });

  it('l’emprise est bornée à la scène, et le corps n’est JAMAIS non borné', () => {
    const { scene, id } = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 9, y: 9, w: 4, h: 4 });
    const body = scene.architecture!.find((candidate) => candidate.id === id)!;
    expect(body.storeys[0].parts[0].foot).toEqual({ x: 6, y: 6, w: 4, h: 4 });
    expect(bodyFootCells(body).size).toBeGreaterThan(0);
  });
});

/**
 * ASSISE — SEAM UNIQUE. Les mutations d'authoring rendent toujours un document DÉJÀ valide : occupation
 * normalisée, places devenues inoccupables levées, corps attablés sur l'abord RE-RÉSOLU de leur place
 * (`seatAssignmentDefects`, le même validateur que `validateScene` et `buildScene`).
 */
describe('normaliseAssises / seatOccupant — le seam unique d’assise', () => {
  const HORS_PARTIE = 0; // l'éditeur n'a pas de groupe : aucun emplacement n'est TENU

  /** Table ronde en (2,2) cap `N` → abords : nord (2,1), est (3,2), sud (2,3), ouest (1,2). */
  function attablee(seatAssignments?: Scene['seatAssignments']): Scene {
    const s = emptyScene('scene-test', 10, 10, CAT);
    s.layers = [{ z: 0, tiles: new Array(100).fill('plancher') }];
    s.entities = [
      { id: 'table-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N', usable: { assise: true } },
      { id: 'pnj-1', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 8, y: 8 } },
    ];
    if (seatAssignments) s.seatAssignments = seatAssignments;
    return s;
  }

  const NORD = { 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-1' } } } } as Scene['seatAssignments'];
  const erreurs = (s: Scene) => validateScene([s], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.message);

  /** Mure toute la carte SAUF les cases citées — de quoi cerner un siège. */
  function murerSauf(s: Scene, libres: [number, number][]): Scene {
    const tiles = new Array(100).fill('mur');
    for (const [x, y] of libres) tiles[y * 10 + x] = 'plancher';
    return { ...s, layers: [{ z: 0, tiles }] };
  }

  it('assoit un PNJ et pose sa `pos` sur l’abord, en une écriture', () => {
    const res = seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT);
    expect(res.ok).toBe(true);
    expect(res.scene.seatAssignments).toEqual(NORD);
    expect(res.scene.entities.find((e) => e.id === 'pnj-1')?.pos).toEqual({ x: 2, y: 1 });
    expect(erreurs(res.scene)).toEqual([]);
  });

  it('un assis posé à un autre étage que l’abord de sa place est une erreur', () => {
    const { scene } = seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT);
    const auDessus = { ...scene, layers: [...scene.layers, { z: 1, tiles: new Array(100).fill('plancher') }], entities: scene.entities.map((e) => (e.id === 'pnj-1' ? { ...e, z: 1 } : e)) };
    expect(erreurs(auDessus)).toContainEqual(expect.stringContaining('« table-1/place-1 »'));
  });

  it('refuse par une RAISON stable, sans rien écrire', () => {
    const res = seatOccupant(attablee(), 'table-1', 'plafond', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT);
    expect(res).toMatchObject({ ok: false, reason: 'slot-absent' });
    expect(res.scene.seatAssignments).toBeUndefined();
  });

  it('un EMPLACEMENT que le groupe courant n’atteint pas n’est pas assis', () => {
    expect(seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'groupe', rang: 2 }, 1, CAT)).toMatchObject({
      ok: false,
      reason: 'occupant-absent',
    });
  });

  it('un emplacement DANS le groupe s’assoit — le rang est ce qui est écrit, jamais un id', () => {
    const res = seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'groupe', rang: 2 }, 2, CAT);
    expect(res.ok).toBe(true);
    expect(res.scene.seatAssignments).toEqual({ 'table-1': { 'place-1': { kind: 'groupe', rang: 2 } } });
  });

  it('un rang qui n’est pas un entier d’au moins 1 est refusé quel que soit le groupe', () => {
    expect(seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'groupe', rang: 0 }, 99, CAT)).toMatchObject({
      ok: false,
      reason: 'occupant-absent',
    });
  });

  it('normaliseAssises retire la place dont le meuble n’offre plus le slot', () => {
    const s = attablee({ 'table-1': { plafond: { kind: 'entite', entityId: { id: 'pnj-1' } } } });
    expect(normaliseAssises(s, HORS_PARTIE, CAT).seatAssignments).toEqual({});
  });

  it('normaliseAssises garde l’emplacement que le groupe fourni atteint', () => {
    const s = attablee({ 'table-1': { 'place-1': { kind: 'groupe', rang: 1 } } });
    expect(normaliseAssises(s, 1, CAT).seatAssignments).toEqual({ 'table-1': { 'place-1': { kind: 'groupe', rang: 1 } } });
    expect(normaliseAssises(s, 0, CAT).seatAssignments).toEqual({});
  });

  it('normaliseAssises ne fabrique aucun champ sur une scène sans assise', () => {
    expect(normaliseAssises(attablee(), HORS_PARTIE, CAT).seatAssignments).toBeUndefined();
  });

  // ── C2 (sonde B du juge, promue) ────────────────────────────────────────────────────────────────
  it('un meuble poussé dans un recoin muré LÈVE la place — jamais un corps posé dans un mur', () => {
    const assis = seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT);
    const cerne = murerSauf(assis.scene, [[9, 9]]);
    const pousse = moveEntityTo(cerne, 'table-1', { x: 9, y: 9 }, CAT);
    expect(pousse.seatAssignments).toEqual({});
    expect(erreurs(pousse)).toEqual([]);
  });

  // ── M2 (sonde D du juge, promue) ────────────────────────────────────────────────────────────────
  it('deux corps attablés ne se retrouvent JAMAIS sur la même case', () => {
    let s = attablee();
    s.entities.push({ id: 'pnj-2', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 7, y: 7 } });
    s = seatOccupant(s, 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT).scene;
    s = seatOccupant(s, 'table-1', 'place-2', { kind: 'entite', entityId: { id: 'pnj-2' } }, HORS_PARTIE, CAT).scene;
    const deplacee = moveEntityTo(s, 'table-1', { x: 5, y: 5 }, CAT);
    const cases = deplacee.entities.filter((e) => e.kind === 'personnage').map((e) => `${e.pos.x},${e.pos.y}`);
    expect(new Set(cases).size).toBe(cases.length);
    expect(erreurs(deplacee)).toEqual([]);
  });

  // ── I1 (sonde S5 du juge, promue) ───────────────────────────────────────────────────────────────
  it('TOURNER un meuble attablé recale le corps dans la même mutation', () => {
    const assis = seatOccupant(attablee(), 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT).scene;
    const tournee = editEntity(assis, 'table-1', { facing: 'E' }, CAT);
    expect(erreurs(tournee)).toEqual([]);
    expect(tournee.entities.find((e) => e.id === 'pnj-1')?.pos).not.toEqual({ x: 2, y: 1 });
  });

  it('MONTER un meuble attablé sur un étage VIDE lève la place plutôt que d’inventer un abord', () => {
    const s = attablee();
    s.layers = [...s.layers, { z: 1, tiles: new Array(100).fill('vide') }];
    const assis = seatOccupant(s, 'table-1', 'place-1', { kind: 'entite', entityId: { id: 'pnj-1' } }, HORS_PARTIE, CAT).scene;
    const monte = editEntity(assis, 'table-1', { z: 1 }, CAT);
    expect(monte.seatAssignments).toEqual({});
    expect(erreurs(monte)).toEqual([]);
  });
});

it('la duplication et la troupe jugent les terrains de la même scène sous le catalogue de l’éditeur', () => {
  const s = emptyScene('copies-privees', 3, 3, CAT);
  s.layers[0].tiles = new Array(9).fill('herbe');
  const garde: SceneEntity = { id: 'garde', kind: 'personnage', pos: { x: 1, y: 1 }, statblock: { type: 'statblock', label: 'Garde', char: {} } };
  s.entities.push(garde);
  const ferme = catalogueDeTest({
    ...livreDe(CAT),
    'terrains.json': collectionDuCatalogue('terrains', CAT).map((t) => t.id === 'herbe' ? { ...t, walkable: false } : t),
  });
  const contexte = (catalogue: Catalogue) => ({ catalogue, autres: HORS_PROJET, presetDe: () => undefined });
  const positions = (catalogue: Catalogue) => poserUneTroupe(s, garde, 2, contexte(catalogue)).scene.entities.slice(1).map((e) => e.pos);
  expect(positions(CAT)).toHaveLength(2);
  expect(positions(ferme)).toEqual([]);
  expect(positions(CAT)).toHaveLength(2);
  expect(dupliquerLEntite(s, garde, contexte(CAT)).scene.entities).toHaveLength(2);
  expect(dupliquerLEntite(s, garde, contexte(ferme))).toEqual({ scene: s, id: garde.id });
});

it('la copie dupliquée entre dans les rencontres du modèle à son camp, comme une troupe', () => {
  const s = emptyScene('copies-enrolees', 3, 3, CAT);
  s.layers[0].tiles = new Array(9).fill('herbe');
  const garde: SceneEntity = { id: 'garde', kind: 'personnage', pos: { x: 1, y: 1 }, statblock: { type: 'statblock', label: 'Garde', char: {} } };
  s.entities.push(garde);
  s.encounters = [{ id: 'escarmouche', members: [{ entityId: { id: 'garde' }, camp: 'groupe', ai: true }] }, { id: 'autre' }];
  const contexte = { catalogue: CAT, autres: HORS_PROJET, presetDe: () => undefined };
  const membres = (sc: Scene) => sc.encounters.map((e) => e.members ?? []);
  const copie = dupliquerLEntite(s, garde, contexte);
  const troupe = poserUneTroupe(s, garde, 1, contexte);
  expect(membres(copie.scene)).toEqual([[{ entityId: { id: 'garde' }, camp: 'groupe', ai: true }, { entityId: { id: copie.id }, camp: 'groupe', ai: true }], []]);
  expect(membres(troupe.scene)).toEqual([[{ entityId: { id: 'garde' }, camp: 'groupe', ai: true }, { entityId: { id: troupe.ids[0] }, camp: 'groupe', ai: true }], []]);
});

describe('écritures mécaniques d’entité — privées au module, le seam est la seule porte (#2724)', () => {
  it('`patchEntity` ne se nomme pas hors de `sceneEdit/entites.ts`', () => {
    // @ts-expect-error TS2339
    type Patch = (typeof import('./sceneEdit/entites'))['patchEntity'];
    const mecanique: Patch | undefined = undefined;
    expect(mecanique).toBeUndefined();
  });
});

/**
 * CARDINAL de la grille au RUNTIME (#1789) — le refine du schéma garde les DOCUMENTS, `putLayer`
 * garde les POSES : une couche plus courte que `w×h` rendrait des trous au même index aplati
 * `y·w+x`, et `tileAt` (`noyau/monde/scene.ts`) n'a AUCUN repli de tuile pour les masquer.
 */
describe('putLayer — une couche posée porte EXACTEMENT `w×h` entrées', () => {
  const grille = () => emptyScene('scene-test', 4, 4, CAT);
  const pleines = (n: number, t: Terrain = 'sol'): Terrain[] => new Array(n).fill(t);

  it('une couche COURTE est refusée, en nommant l’étage, le tableau, la longueur et l’attendu', () => {
    expect(() => putLayer(grille(), 1, pleines(15))).toThrow(
      'putLayer : couche z=1, `tiles` porte 15 entrées pour une grille 4×4 — il en faut EXACTEMENT 16',
    );
  });

  it('un `height` COURT est refusé de la même façon, et c’est `height` qui est nommé', () => {
    expect(() => putLayer(grille(), 0, pleines(16), new Array(15).fill(0))).toThrow(
      'putLayer : couche z=0, `height` porte 15 entrées pour une grille 4×4 — il en faut EXACTEMENT 16',
    );
  });

  it('la couche EXACTE est posée, hauteurs comprises', () => {
    const pose = putLayer(grille(), 1, pleines(16, 'pierre'), new Array(16).fill(2));
    const couche = pose.layers.find((l) => l.z === 1);
    expect(couche?.tiles).toHaveLength(16);
    expect(couche?.height).toHaveLength(16);
    expect(tileAt(pose, 3, 3, 1, CAT)).toBe('pierre');
  });

  /**
   * REDIMENSIONNEMENT (#1789) — `resizeGrid` est la SEULE voie du redimensionnement de grille, et elle
   * POSE par `putLayer` : le cardinal runtime tient donc sur le produit. Le câblage se mesure sur ce
   * produit : autant d'entrées que de cases, pour CHAQUE couche, et la dernière case rendue par
   * `tileAt` — une couche courte ferait LEVER `putLayer` au lieu de rendre une grille trouée.
   */
  describe('resizeGrid — le redimensionnement POSE par `putLayer` (#1789)', () => {
    it('agrandit chaque couche au cardinal, garde la zone commune et sème le reste SELON LA COUCHE : sol de départ à la base, absence à l’étage', () => {
      const avant = putLayer(putLayer(grille(), 0, pleines(16, 'pierre')), 1, pleines(16, 'mur'), new Array(16).fill(4));
      const apres = resizeGrid(avant, 6, 5, undefined, CAT);
      expect(apres.dimensions).toEqual({ w: 6, h: 5 });
      expect(apres.layers.map((l) => l.z)).toEqual([0, 1]);
      for (const couche of apres.layers) {
        expect(couche.tiles, `couche z=${couche.z}`).toHaveLength(30);
        if (couche.height) expect(couche.height, `hauteurs z=${couche.z}`).toHaveLength(30);
      }
      expect(tileAt(apres, 3, 3, 0, CAT)).toBe('pierre'); // zone commune préservée
      expect(tileAt(apres, 5, 4, 0, CAT)).toBe(CAT['semences-de-scene.json'].terrain.id); // DERNIÈRE case de la grille agrandie
      expect(tileAt(apres, 5, 4, 1, CAT)).toBe(terrainAbsent(CAT)); // un ÉTAGE naît absent, jamais bâti
    });

    /**
     * SEMENCE des cases neuves (#1789) — agrandir une grille ne BÂTIT rien : un étage naît ABSENT,
     * comme à `addLayer`/`buildScene`. Sans cela, la colonne neuve d'un étage porte un plancher
     * au-dessus du sol nu et `validateScene` lève autant d'« Étage sans appui » qu'il y a de cases.
     */
    it('les cases NEUVES d’un étage sont ABSENTES, celles de la base reçoivent la semence de sol', () => {
      const avant = putLayer(putLayer(grille(), 0, pleines(16, 'pierre')), 1, pleines(16, 'plancher'));
      const apres = resizeGrid(avant, 6, 5, undefined, CAT);
      for (let y = 0; y < 5; y++)
        for (let x = 0; x < 6; x++) {
          const neuve = x >= 4 || y >= 4;
          if (!neuve) continue;
          expect(estAbsent(tileAt(apres, x, y, 1, CAT), CAT), `étage : case neuve (${x},${y})`).toBe(true);
          expect(tileAt(apres, x, y, 0, CAT), `base : case neuve (${x},${y})`).toBe(CAT['semences-de-scene.json'].terrain.id);
        }
      expect(tileAt(apres, 3, 3, 1, CAT), 'la zone COMMUNE de l’étage est intacte').toBe('plancher');
    });

    /**
     * La sonde de la RECETTE (#1789) : agrandir une scène à étages n'ouvre AUCUN « Étage sans
     * appui ». Les deux FORMES d'étage la discriminent — la semence des cases neuves ne dépend pas
     * de la couverture de l'étage, mais de la COUCHE : un plancher posé sur une colonne neuve
     * FLOTTE, que l'étage couvre un coin du plan ou le plan entier (mesuré : semer le sol de départ
     * à l'étage ouvre 14 avertissements sur le plan entier 4×4 → 6×5, 9 sur le coin 4×4 → 5×5).
     */
    it('agrandir une scène à étage PARTIEL n’ouvre aucun avertissement d’étage sans appui', () => {
      const etage = new Array(16).fill(terrainAbsent(CAT)) as Terrain[];
      for (const i of [0, 1, 4, 5]) etage[i] = 'plancher';
      const avant = putLayer(putLayer(grille(), 0, pleines(16, 'herbe')), 1, etage);
      const neufs = (s: Scene) => validateScene([s], undefined, undefined, CAT).filter((w) => w.message.includes('Étage sans appui')).length;
      expect(neufs(resizeGrid(avant, 5, 5, undefined, CAT)) - neufs(avant)).toBe(0);
    });

    it('agrandir une scène à étage PLEIN n’ouvre aucun avertissement d’étage sans appui', () => {
      const avant = putLayer(putLayer(grille(), 0, pleines(16, 'herbe')), 1, pleines(16, 'plancher'));
      const neufs = (s: Scene) => validateScene([s], undefined, undefined, CAT).filter((w) => w.message.includes('Étage sans appui')).length;
      expect(neufs(resizeGrid(avant, 6, 5, undefined, CAT)) - neufs(avant)).toBe(0);
    });

    it('rétrécit au cardinal de la NOUVELLE grille, sans une entrée de trop', () => {
      const apres = resizeGrid(putLayer(grille(), 0, pleines(16, 'pierre')), 2, 2, undefined, CAT);
      expect(apres.layers[0].tiles).toHaveLength(4);
      expect(tileAt(apres, 1, 1, 0, CAT)).toBe('pierre');
    });
  });
});

describe('editEntity — un patch ne retire jamais le dernier porteur du type (#877, #1882)', () => {
  const sb = { type: 'statblock' as const, label: 'Brigand', char: { B: 10 } };
  const avec = (...entities: Scene['entities']): Scene => ({ ...emptyScene('scene-test', 4, 4, CAT), entities });

  it('retirer la SEULE fiche d’un personnage est refusé, en nommant l’entité', () => {
    const s = avec({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: PERSONNAGE_DE_SCENE } });
    expect(() => editEntity(s, 'pnj', { creature: undefined }, CAT)).toThrow(TypeNonNomme);
    expect(() => editEntity(s, 'pnj', { creature: undefined }, CAT)).toThrow(/personnage « pnj » : « creature », « vehicule », « engin », « statblock », « presetId », « heros » absents/);
  });

  it('retirer un porteur quand un autre DEMEURE passe', () => {
    const s = avec({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: PERSONNAGE_DE_SCENE }, statblock: sb });
    const out = editEntity(s, 'pnj', { statblock: undefined }, CAT);
    expect(out.entities[0]).toMatchObject({ creature: { id: PERSONNAGE_DE_SCENE } });
    expect(out.entities[0].statblock).toBeUndefined();
  });

  it('remplacer la fiche dans le MÊME patch passe', () => {
    const s = avec({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, statblock: sb });
    expect(editEntity(s, 'pnj', { statblock: undefined, creature: { id: AUTRE_PERSONNAGE } }, CAT).entities[0]).toMatchObject({ creature: { id: AUTRE_PERSONNAGE } });
  });

  it('la même porte vaut pour le décor : retirer son type est refusé', () => {
    const s = avec({ id: 'tonneau-1', kind: 'prop', pos: { x: 0, y: 0 }, decor: { id: 'tonneau' } });
    expect(() => editEntity(s, 'tonneau-1', { decor: undefined }, CAT)).toThrow(/décor « tonneau-1 » : « decor » absent/);
  });

  it('un patch sans rapport avec la fiche passe', () => {
    const s = avec({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id: PERSONNAGE_DE_SCENE } });
    expect(editEntity(s, 'pnj', { label: 'Aubergiste' }, CAT).entities[0]).toMatchObject({ creature: { id: PERSONNAGE_DE_SCENE }, label: 'Aubergiste' });
  });
});

describe('editEntity — la TRANSITION est jugée, pas l’état (#1882)', () => {
  it('un patch sans rapport sur une entité DÉJÀ sans type passe ; `validateScene` la nomme', () => {
    const s: Scene = { ...emptyScene('scene-test', 4, 4, CAT), entities: [{ id: 'badaud', kind: 'personnage', pos: { x: 0, y: 0 } }] };
    const out = editEntity(s, 'badaud', { facing: 'E', label: 'Badaud' }, CAT);
    expect(out.entities[0]).toMatchObject({ facing: 'E', label: 'Badaud' });
    expect(validateScene([out], undefined, undefined, CAT).filter((w) => w.level === 'error').map((w) => w.refId)).toContain('badaud');
  });
});
