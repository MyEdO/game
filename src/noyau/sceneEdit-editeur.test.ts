import { personnagesDeScene } from './monde/acteurDeScene';
import { HORS_PROJET } from './monde/idsDEntites';
import { describe, it, expect } from 'vitest';
import { emptyScene, isDescriptiveZone, Scene } from './monde/scene';
import { propFootTiles } from './monde/footprint';
import {
  apparencesCrenelables,
  entityAt,
  etageSuivant,
  hitAt,
  EFFECT_ZONE_SEEDS,
  effectZoneRect,
  flowEffectCount,
  poigneeDeLaSelection,
  selRect,
  sameSel,
  pickArchitectureEdge,
  type Layers,
  type Sel,
} from './sceneEditLecture';
import { eraseAt, moveSel, resizeSel, deleteSel, placeEntity } from './sceneEdit/selection';
import { pasteEntity } from './sceneEdit/copies';
import { addMember, addEnemyMember, removeMember } from './sceneEdit/rencontres';
import { changePropRef } from './sceneEdit/entites';
import { paintTiles, fillTerrainRect, addLayer, removeLayer } from './sceneEdit/terrain';
import { paintHeight, patchWall } from './sceneEdit/murs';
import { placeEntry, renameEntry, addTrigger } from './sceneEdit/entrees';
import { addRestZone, addEffectZone, paintEffectZone, clearEffectZoneCarve, patchZone } from './sceneEdit/zonesDEffet';
import { placeEmplacement, setPosteCrew, setPosteSide, setPosteEngine } from './sceneEdit/postes';
import { addArchitectureBody, addArchitectureStorey, addArchitecturePart, addFacadeSection, addBuildingMass } from './sceneEdit/architecture';
import { setSceneRest } from './sceneEdit/porteurs';
import { type Pt } from './sceneEdit/toitures';
import { TOUS_CALQUES } from './sceneEdit.testkit';
import { validateScene } from './validateScene';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import { sceneZoneTiles } from './monde/zones';
import { nomDEntite } from './monde/sceneNpc';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import {
  decorBoiteDeTest, LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE, TABLE_DU_BANC, terrainDeTest,
} from './monde/sceneCatalogue.testkit';
import { sourceDeLaGraine } from './rollSeam';

const [personnage] = LIVRE_DU_PERSONNAGE['creatures.json'];
const [apparenceDuPersonnage] = LIVRE_DU_PERSONNAGE['planDeBestiaire.json'];
const especeDuGuetteur = idDeFixtureSousCatalogue('planDeBestiaire', 'espece-du-guetteur', undefined, catalogueDeTest({}));
const GUETTEUR = 'guetteur-de-la-suite';
const PATROUILLEUR = 'patrouilleur-de-la-suite';
const BALISTE = 'baliste-de-la-suite';
const MORTIER = 'mortier-de-la-suite';
const DAGUE = 'dague-de-la-suite';
const parapet = {
  heightLevelFrac: 0.3, epaisseurM: 0.3, merlonM: 0.5, creneauM: 0.4,
  merlonHeightPx: 7, cordonM: 0.15, cordonSaillieM: 0.05, arasePx: 3,
};

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('eau', { walkable: false })],
  'props.json': [TABLE_DU_BANC, decorBoiteDeTest('tonneau'), decorBoiteDeTest('table-2x1', 3.6, 1)],
  'structureAppearance.json': [
    { id: 'mur-a-ossature-en-bois', type: 'structureAppearance', label: 'Façade du banc', kit: 'colombage', face: '#886644', post: '#442211' },
    { id: 'mur-en-pierre', type: 'structureAppearance', label: 'Courtine du banc', kit: 'moellons', face: '#887766', post: '#665544', parapet },
    { id: 'porte-de-ville', type: 'structureAppearance', label: 'Porterie du banc', kit: 'porterie', face: '#998877', post: '#776655', parapet },
  ],
  'creatures.json': [
    personnage,
    { ...personnage, id: GUETTEUR, label: 'Guetteur du banc', appearance: { species: especeDuGuetteur } },
    { ...personnage, id: PATROUILLEUR, label: 'Patrouilleur du banc' },
  ],
  'planDeBestiaire.json': [apparenceDuPersonnage, { ...apparenceDuPersonnage, id: especeDuGuetteur }],
  'species.json': [{
    id: especeDuGuetteur, type: 'species', label: 'Espèce du guetteur', refChar: { id: 'humain' }, refCareer: { id: 'humain' },
    movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: personnage.char,
    skills: [], talents: [], grantGroups: [], source: personnage.source,
  }],
  'races.json': [
    { ...documentDeRaceDeTest(personnage.appearance.species, personnage.source), maleFirstNames: ['Armand'], lastNames: ['du Rivage'] },
    { ...documentDeRaceDeTest('humain', personnage.source), maleFirstNames: ['Colin'], lastNames: ['des Haies'] },
  ],
  'weaponGroups.json': [{
    id: 'armes-de-siege', type: 'weaponGroups', label: 'Groupe de siège du banc',
    kind: 'weapon', siege: true, source: personnage.source,
  }],
  'siege-engines.json': [
    {
      id: BALISTE, type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Baliste du banc', categorie: 'distance', subType: { id: 'armes-de-siege' },
      siegeFootprint: 2, qualities: [], availability: 'rare', price: { gold: 3, silver: 0, brass: 0 }, source: personnage.source,
    },
    {
      id: MORTIER, type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Mortier du banc', categorie: 'distance', subType: { id: 'armes-de-siege' },
      siegeFootprint: 1, indirect: true, qualities: [], availability: 'limitee', price: { gold: 2, silver: 0, brass: 0 }, source: personnage.source,
    },
  ],
  'trappings.json': [{
    id: DAGUE, type: 'trappings', label: 'Dague du banc', accord: 'feminin', categorie: 'melee', subType: null,
    qualities: [], availability: null, price: null, source: personnage.source,
  }],
});
const viser = (scene: Scene, point: Pt, calques: Layers, z = 0, corps?: string) =>
  hitAt(scene, point, calques, z, corps, point, CAT);

function sceneWith(): Scene {
  const s = emptyScene('scene-test', 10, 10, CAT);
  s.entities = [
    { id: 'perso-0', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 2, y: 2 } },
    { id: 'enemy-0', kind: 'personnage', pos: { x: 1, y: 8 }, creature: { id: GUETTEUR }, combat: { hiddenUntilCombat: true } },
  ];
  s.triggers = [{ id: 'trig-0', rect: { x: 4, y: 4, w: 2, h: 2 }, once: true, flow: EMPTY_FLOW }];
  s.architecture = [{
    id: 'corps-0',
    style: { id: 'maison' },
    storeys: [{ id: 'z0', z: 0, parts: [], roomZoneIds: [] }],
    facades: [],
    masses: [{ id: 'roof-0', z: 0, footprint: [{ x: 6, y: 6, w: 3, h: 3 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: 'tuile' } }],
  }];
  s.encounters = [{ id: 'enc-0', members: [{ entityId: { id: 'enemy-0' } }] }];
  s.restZones = [{ rect: { x: 0, y: 5, w: 2, h: 2 }, places: { camp: true } }];
  s.entryPoints = { entree: { x: 9, y: 0 } };
  return s;
}

function sceneWithArchitecture(): Scene {
  return {
    ...emptyScene('scene-test', 10, 10, CAT),
    architecture: [{
      id: 'corps',
      style: { id: 'maison' },
      storeys: [{ id: 'z0', z: 0, parts: [{ id: 'aile', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: [] }],
      facades: [{ id: 'facade-sud', z: 0, edges: [{ x: 1, y: 2, side: 'N' }], appearance: 'mur-a-ossature-en-bois' }],
      masses: [{ id: 'toit-nef', z: 0, footprint: [{ x: 1, y: 1, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: 'tuile' } }],
    }],
  };
}

function architecturePart(scene: Scene, sel: Extract<Sel, { type: 'architecturePart' }>) {
  return scene.architecture?.find((body) => body.id === sel.bodyId)?.storeys
    .find((storey) => storey.id === sel.storeyId)?.parts.find((part) => part.id === sel.id);
}

describe('édition de scène — architecture', () => {
  it('crée des volumes architecturaux avec ids stables', () => {
    const body = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 0, y: 0, w: 1, h: 1 });
    const part = addArchitecturePart(body.scene, body.id, 'z0', { x: 1, y: 1, w: 2, h: 2 });
    if (!part) throw new Error('part architecturale absente');
    const facade = addFacadeSection(part.scene, body.id, { x: 1, y: 2, side: 'N' }, 'mur-a-ossature-en-bois', CAT);
    if (!facade) throw new Error('façade absente');
    const roof = addBuildingMass(facade.scene, body.id, { x: 1, y: 1, w: 2, h: 2 }, 2, CAT);
    if (!roof) throw new Error('toiture absente');
    expect(body.id).toBe('architecture-0');
    expect(part.id).toBe('part-1'); // `part-0` est le volume de naissance du corps (borné dès la création)
    expect(facade.id).toBe('facade-0');
    expect(roof.id).toBe('masse-0');
    expect(roof.scene.architecture?.[0]?.masses[0]).toMatchObject({ z: 2, footprint: [{ x: 1, y: 1, w: 2, h: 2 }] });
  });

  it('retourne null pour un corps ou étage périmé', () => {
    const scene = emptyScene('scene-test', 10, 10, CAT);
    expect(addArchitecturePart(scene, 'absent', 'z0', { x: 0, y: 0, w: 1, h: 1 })).toBeNull();
    expect(addFacadeSection(scene, 'absent', { x: 0, y: 0, side: 'N' }, 'mur', CAT)).toBeNull();
    expect(addBuildingMass(scene, 'absent', { x: 0, y: 0, w: 1, h: 1 }, 1, CAT)).toBeNull();
    const body = addArchitectureBody(scene, { id: 'maison' }, { x: 0, y: 0, w: 1, h: 1 });
    expect(addArchitecturePart(body.scene, body.id, 'z-inexistant', { x: 0, y: 0, w: 1, h: 1 })).toBeNull();
  });

  it('déplace et redimensionne une part architecturale par ids stables', () => {
    const scene = sceneWithArchitecture();
    const selected: Sel = { type: 'architecturePart', bodyId: 'corps', storeyId: 'z0', id: 'aile' };
    const moved = moveSel(scene, selected, { x: 3, y: 4 }, CAT);
    const resized = resizeSel(moved, selected, { x: 8, y: 9 });
    expect(architecturePart(resized, selected)?.foot).toEqual({ x: 3, y: 4, w: 6, h: 6 });
  });

  it('sélectionne les volumes architecturaux de l’étage courant', () => {
    const scene = sceneWithArchitecture();
    expect(viser(scene, { x: 1, y: 1 }, TOUS_CALQUES)).toEqual({ type: 'architecturePart', bodyId: 'corps', storeyId: 'z0', id: 'aile' });
    expect(viser(scene, { x: 6, y: 6 }, TOUS_CALQUES)).toBeNull();
    scene.architecture!.push({
      id: 'etage', style: { id: 'maison' },
      storeys: [{ id: 'z1', z: 1, parts: [{ id: 'aile-haute', foot: { x: 1, y: 1, w: 2, h: 2 } }], roomZoneIds: [] }],
      facades: [],
      masses: [{ id: 'toit-haut', z: 1, footprint: [{ x: 6, y: 6, w: 1, h: 2 }, { x: 7, y: 7, w: 1, h: 1 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 42, material: { id: 'tuile' } }],
    });
    expect(viser(scene, { x: 1, y: 1 }, TOUS_CALQUES, 1)).toEqual({ type: 'architecturePart', bodyId: 'etage', storeyId: 'z1', id: 'aile-haute' });
    expect(viser(scene, { x: 6, y: 6 }, TOUS_CALQUES, 0)).toBeNull();
    expect(viser(scene, { x: 6, y: 6 }, TOUS_CALQUES, 1)).toEqual({ type: 'roofSection', bodyId: 'etage', id: 'toit-haut' });
    expect(viser(scene, { x: 7, y: 7 }, TOUS_CALQUES, 1)).toEqual({ type: 'roofSection', bodyId: 'etage', id: 'toit-haut' });
  });

  it('trouve une façade par son arête canonique et son étage', () => {
    const scene = sceneWithArchitecture();
    scene.architecture![0].facades = [
      { id: 'nord', z: 0, edges: [{ x: 1, y: 2, side: 'N' }], appearance: 'mur' },
      { id: 'est', z: 0, edges: [{ x: 1, y: 2, side: 'E' }], appearance: 'mur' },
      { id: 'haut', z: 1, edges: [{ x: 1, y: 2, side: 'N' }], appearance: 'mur' },
    ];
    expect(pickArchitectureEdge(scene, 1, 1.5, 0)).toEqual({ type: 'facadeSection', bodyId: 'corps', id: 'nord' });
    expect(pickArchitectureEdge(scene, 1.5, 2, 0)).toEqual({ type: 'facadeSection', bodyId: 'corps', id: 'est' });
    expect(pickArchitectureEdge(scene, 1, 1.5, 1)).toEqual({ type: 'facadeSection', bodyId: 'corps', id: 'haut' });
  });

  it('supprime une section de toit sans supprimer le corps', () => {
    const next = deleteSel(sceneWithArchitecture(), { type: 'roofSection', bodyId: 'corps', id: 'toit-nef' }, CAT);
    expect(next.architecture?.[0]?.masses).toEqual([]);
    expect(next.architecture?.[0]?.id).toBe('corps');
  });
});

describe('édition de scène — #841 FU-C : corps/étage sélectionnables et supprimables au clic', () => {
  it('addArchitectureStorey ajoute un étage frais sans toucher le premier (z0)', () => {
    const body = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 0, y: 0, w: 1, h: 1 });
    const out = addArchitectureStorey(body.scene, body.id, 1);
    if (!out) throw new Error('étage absent');
    const storeys = out.scene.architecture?.[0]?.storeys;
    expect(storeys).toHaveLength(2);
    expect(storeys?.[0]).toEqual({ id: 'z0', z: 0, parts: [{ id: 'part-0', foot: { x: 0, y: 0, w: 1, h: 1 } }], roomZoneIds: [] });
    expect(storeys?.[1]).toEqual({ id: out.id, z: 1, parts: [], roomZoneIds: [] });
    expect(out.id).not.toBe('z0');
  });

  it('addArchitectureStorey renvoie null pour un corps périmé', () => {
    expect(addArchitectureStorey(emptyScene('scene-test', 10, 10, CAT), 'absent', 1)).toBeNull();
  });

  it('hitAt sélectionne le CORPS actif quand aucune feuille n’est sous le clic (aucun mode architecture ⇒ inchangé)', () => {
    const scene = sceneWithArchitecture(); // corps « corps », étage z0, une partie en (1,1)-(2,2)
    // Sans activeBodyId (comportement historique) : clic dans le vide = rien.
    expect(viser(scene, { x: 5, y: 5 }, TOUS_CALQUES)).toBeNull();
    // Avec le corps ACTIF (mode Architecture) : le clic désigne l’étage courant du corps.
    expect(viser(scene, { x: 5, y: 5 }, TOUS_CALQUES, 0, 'corps')).toEqual({ type: 'architectureStorey', bodyId: 'corps', id: 'z0' });
    // Sur une couche SANS étage du corps actif : le corps lui-même.
    expect(viser(scene, { x: 5, y: 5 }, TOUS_CALQUES, 3, 'corps')).toEqual({ type: 'architectureBody', id: 'corps' });
    // Une FEUILLE sous le clic garde priorité sur le conteneur.
    expect(viser(scene, { x: 1, y: 1 }, TOUS_CALQUES, 0, 'corps')).toEqual({ type: 'architecturePart', bodyId: 'corps', storeyId: 'z0', id: 'aile' });
    // Corps actif introuvable (id périmé) : aucune sélection fantôme.
    expect(viser(scene, { x: 5, y: 5 }, TOUS_CALQUES, 0, 'absent')).toBeNull();
  });

  it('deleteSel(architectureBody) retire le corps entier (étages/parties/façades/masses)', () => {
    const next = deleteSel(sceneWithArchitecture(), { type: 'architectureBody', id: 'corps' }, CAT);
    expect(next.architecture).toEqual([]);
  });

  it('deleteSel(architectureStorey) retire l’étage, mais protège le DERNIER étage du corps', () => {
    const body = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 0, y: 0, w: 1, h: 1 });
    const withStorey = addArchitectureStorey(body.scene, body.id, 1);
    if (!withStorey) throw new Error('étage absent');
    const removed = deleteSel(withStorey.scene, { type: 'architectureStorey', bodyId: body.id, id: withStorey.id }, CAT);
    expect(removed.architecture?.[0]?.storeys.map((s) => s.id)).toEqual(['z0']);
    // Dernier étage restant : no-op (supprimer le CORPS est le geste attendu).
    const protectedScene = deleteSel(removed, { type: 'architectureStorey', bodyId: body.id, id: 'z0' }, CAT);
    expect(protectedScene.architecture?.[0]?.storeys).toHaveLength(1);
  });

  it('le scénario auparavant impossible : créer → sélectionner au clic → ajouter un étage → supprimer', () => {
    const created = addArchitectureBody(emptyScene('scene-test', 10, 10, CAT), { id: 'maison' }, { x: 0, y: 0, w: 1, h: 1 });
    // Sélection au CANEVAS (clic dans le vide, corps actif = celui créé — comme le fait EditorCanvas) :
    // à l'étage z0 du corps flambant neuf, le clic désigne son unique étage.
    const pickedStorey = viser(created.scene, { x: 4, y: 4 }, TOUS_CALQUES, 0, created.id);
    expect(pickedStorey).toEqual({ type: 'architectureStorey', bodyId: created.id, id: 'z0' });
    // Ajout d'un étage (le trou BLOQUANT de #841 FU-C).
    const withStorey = addArchitectureStorey(created.scene, created.id, 1);
    if (!withStorey) throw new Error('étage absent');
    expect(withStorey.scene.architecture?.[0]?.storeys).toHaveLength(2);
    // Sélection du CORPS lui-même au clic (couche sans étage du corps actif).
    const pickedBody = viser(withStorey.scene, { x: 4, y: 4 }, TOUS_CALQUES, 5, created.id);
    expect(pickedBody).toEqual({ type: 'architectureBody', id: created.id });
    // Suppression du corps entier (étages/parties/façades/masses disparaissent avec lui).
    const deleted = deleteSel(withStorey.scene, pickedBody, CAT);
    expect(deleted.architecture).toEqual([]);
  });

  it('WallSeg.window s’écrit via patchWall et survit à un aller-retour JSON (sauvegarde/chargement)', () => {
    const scene = emptyScene('scene-test', 6, 6, CAT);
    const withWall = { ...scene, walls: [{ x: 2, y: 2, side: 'N' as const }] };
    const patched = patchWall(withWall, 2, 2, 'N', 0, { window: true });
    expect(patched.walls).toEqual([{ x: 2, y: 2, side: 'N', window: true }]);
    const roundTripped = JSON.parse(JSON.stringify(patched)) as Scene;
    expect(roundTripped.walls).toEqual([{ x: 2, y: 2, side: 'N', window: true }]);
  });

  it.each(['mur-en-pierre', 'porte-de-ville'])('le crénelage offre l’apparence %s et la façade couronnée qui la porte survit au parse', (id) => {
    const choix = apparencesCrenelables(CAT).find((apparence) => apparence.id === id);
    expect(choix?.label).not.toBe(id);
    expect(choix).toBeDefined();
    const corps = addArchitectureBody(emptyScene('scene-test', 6, 6, CAT), undefined, { x: 2, y: 3, w: 1, h: 1 });
    const couronnee = addFacadeSection(corps.scene, corps.id, { x: 2, y: 3, side: 'N' }, choix!.id, CAT)!;
    const relue = jugerSousCatalogue(CAT, () => sceneSchema.parse(JSON.parse(JSON.stringify(couronnee.scene))));
    expect(relue.architecture?.[0].facades[0].appearance).toBe(id);
  });
});

describe('édition de scène — hitAt (priorité entité > entrée > trigger > repos > toiture)', () => {
  const s = sceneWith();
  it('touche chaque type au bon endroit', () => {
    expect(viser(s, { x: 1, y: 8 }, TOUS_CALQUES)).toEqual({ type: 'entity', id: 'enemy-0' }); // un ennemi EST une entité
    expect(viser(s, { x: 2, y: 2 }, TOUS_CALQUES)).toEqual({ type: 'entity', id: 'perso-0' });
    expect(viser(s, { x: 9, y: 0 }, TOUS_CALQUES)).toEqual({ type: 'entry', id: 'entree' });
    expect(viser(s, { x: 5, y: 5 }, TOUS_CALQUES)).toEqual({ type: 'trigger', id: 'trig-0' });
    expect(viser(s, { x: 0, y: 5 }, TOUS_CALQUES)).toEqual({ type: 'restZone', idx: 0 });
    expect(viser(s, { x: 7, y: 7 }, TOUS_CALQUES)).toEqual({ type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' });
    expect(viser(s, { x: 3, y: 0 }, TOUS_CALQUES)).toBeNull();
  });
  it('un calque masqué laisse cliquer à travers (le calque Ennemis masque les embusqueurs)', () => {
    expect(viser(s, { x: 5, y: 5 }, { ...TOUS_CALQUES, triggers: false })).toBeNull();
    expect(viser(s, { x: 1, y: 8 }, { ...TOUS_CALQUES, spawns: false })).toBeNull(); // ennemi caché masqué
    expect(viser(s, { x: 7, y: 7 }, { ...TOUS_CALQUES, roofs: false })).toBeNull(); // toit masqué → clic à travers
  });
});

describe('édition de scène — moveSel (clampé)', () => {
  const s = sceneWith();
  it('déplace une entité et clampe dans la carte', () => {
    const out = moveSel(s, { type: 'entity', id: 'perso-0' }, { x: 99, y: -5 }, CAT);
    expect(out.entities[0].pos).toEqual({ x: 9, y: 0 });
  });
  it('déplace un trigger en gardant son rect dans la carte', () => {
    const out = moveSel(s, { type: 'trigger', id: 'trig-0' }, { x: 9, y: 9 }, CAT);
    expect(out.triggers[0].rect).toEqual({ x: 8, y: 8, w: 2, h: 2 });
  });
  it('déplace une section de toiture en gardant son empreinte dans la carte', () => {
    const out = moveSel(s, { type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' }, { x: 9, y: 9 }, CAT);
    expect(out.architecture?.[0]?.masses[0].footprint).toEqual([{ x: 7, y: 7, w: 3, h: 3 }]);
  });
  it('déplace un point d’entrée et un ennemi (entité)', () => {
    expect(moveSel(s, { type: 'entry', id: 'entree' }, { x: 3, y: 3 }, CAT).entryPoints!.entree).toEqual({ x: 3, y: 3 });
    expect(moveSel(s, { type: 'entity', id: 'enemy-0' }, { x: 4, y: 4 }, CAT).entities.find((e) => e.id === 'enemy-0')!.pos).toEqual({ x: 4, y: 4 });
  });
});

describe('édition de scène — patchZone et la poignée de la sélection', () => {
  const s = sceneWith();
  it('la poignée est au coin SE du rectangle, sur la couche de la zone seulement', () => {
    expect(poigneeDeLaSelection(s, { type: 'trigger', id: 'trig-0' }, 0)).toEqual({ x: 5, y: 5 });
    expect(poigneeDeLaSelection(s, { type: 'trigger', id: 'trig-0' }, 1)).toBeNull();
    expect(poigneeDeLaSelection(s, { type: 'entity', id: 'perso-0' }, 0)).toBeNull();
  });
  it('un toit d’un seul tenant a sa poignée, un toit de plusieurs parties aucune : `resizeSel` ne le redimensionne pas (#837)', () => {
    const toit = { type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' } as const;
    expect(poigneeDeLaSelection(s, toit, 0)).toEqual({ x: 8, y: 8 });
    const enL = { ...s, architecture: s.architecture!.map((c) => ({ ...c, masses: c.masses.map((m) => ({ ...m, footprint: [...m.footprint, { x: 6, y: 9, w: 1, h: 2 }] })) })) };
    expect(poigneeDeLaSelection(enL, toit, 0)).toBeNull();
    expect(resizeSel(enL, toit, { x: 9, y: 9 }).architecture).toEqual(enL.architecture);
  });
  it('un déclencheur rejoue, une zone de repos change de lieux et de qualité, chacune monte d’une couche', () => {
    const trig = patchZone(s, { type: 'trigger', id: 'trig-0' }, { once: false, z: 1 }).triggers[0];
    expect(trig).not.toHaveProperty('once');
    expect(trig.rect).toEqual({ x: 4, y: 4, w: 2, h: 2, z: 1 });
    const repos = patchZone(s, { type: 'restZone', idx: 0 }, { lieux: { auberge: true }, qualite: 'pietre' }).restZones![0];
    expect(repos).toMatchObject({ places: { ...s.restZones![0].places, auberge: true }, qualiteDuRepos: 'pietre' });
    expect((['normale', 'grande'] as const).map((qualite) => patchZone(s, { type: 'restZone', idx: 0 }, { qualite, z: 0 }).restZones![0].qualiteDuRepos)).toEqual([undefined, 'grande']);
    const retiree = patchZone(patchZone(s, { type: 'restZone', idx: 0 }, { qualite: 'pietre' }), { type: 'restZone', idx: 0 }, { qualite: 'normale' }).restZones![0];
    expect(retiree, '« normale » retire le champ, jamais ne l’écrit').not.toHaveProperty('qualiteDuRepos');
    expect(patchZone(s, { type: 'restZone', idx: 0 }, { qualite: 'normale' }).restZones, 'normale sur une zone sans qualité ne change rien').toEqual(s.restZones);
    expect(setSceneRest(setSceneRest(s, { qualiteDuRepos: 'grande' }), { qualiteDuRepos: 'normale' }).rest, 'même retrait pour la scène').not.toHaveProperty('qualiteDuRepos');
  });
  it('une zone d’effet découpée emporte son emprise à sa nouvelle couche ; sa nature, sa forme, son aire entière', () => {
    const { scene, id } = addEffectZone(emptyScene('z', 8, 8, CAT), { x: 1, y: 1, w: 2, h: 2 }, 0, EFFECT_ZONE_SEEDS.room);
    const decoupee = paintEffectZone(scene, id, { x: 1, y: 1 }, 'remove');
    const sel = { type: 'effectZone' as const, id };
    const montee = patchZone(decoupee, sel, { z: 1 }).effectZones![0];
    expect(montee.z).toBe(1);
    expect(montee.tiles).toEqual([{ x: 2, y: 1, z: 1 }, { x: 1, y: 2, z: 1 }, { x: 2, y: 2, z: 1 }]);
    expect(patchZone(decoupee, sel, { presentation: null }).effectZones![0]).not.toHaveProperty('presentation');
    expect(patchZone(decoupee, sel, { presentation: 'exterior' }).effectZones![0].presentation).toBe('exterior');
    expect(patchZone(decoupee, sel, { forme: 'disc' }).effectZones![0].area.kind).toBe('disc');
    expect(patchZone(decoupee, sel, { pleine: true }).effectZones![0]).not.toHaveProperty('tiles');
    expect(patchZone(decoupee, { type: 'entity', id: 'x' }, { z: 1 })).toBe(decoupee);
  });
  it('une zone d’effet coupe la vue et barre le passage, puis plus ; une zone couvre des entrées de fiche, `null` les retire', () => {
    const { scene, id } = addEffectZone(emptyScene('z', 8, 8, CAT), { x: 1, y: 1, w: 2, h: 2 }, 0, EFFECT_ZONE_SEEDS.room);
    const sel = { type: 'effectZone' as const, id };
    const barree = patchZone(scene, sel, { blocksLoS: true, barriere: true, couvre: ['EDO-01#imp1'] });
    expect(barree.effectZones![0]).toMatchObject({ blocksLoS: true, barriere: {}, couvre: ['EDO-01#imp1'] });
    const ouverte = patchZone(barree, sel, { blocksLoS: false, barriere: false, couvre: null }).effectZones![0];
    for (const champ of ['blocksLoS', 'barriere', 'couvre']) expect(ouverte).not.toHaveProperty(champ);
    const trig = { type: 'trigger' as const, id: 'trig-0' };
    expect(patchZone(patchZone(s, trig, { couvre: ['EDO-01#imp1'] }), trig, { couvre: null }).triggers[0]).not.toHaveProperty('couvre');
  });
});

describe('édition de scène — resizeSel (coin NW fixe)', () => {
  const s = sceneWith();
  it('redimensionne un trigger vers la case visée', () => {
    const out = resizeSel(s, { type: 'trigger', id: 'trig-0' }, { x: 7, y: 8 });
    expect(out.triggers[0].rect).toEqual({ x: 4, y: 4, w: 4, h: 5 });
  });
  it('ne descend jamais sous 1×1 ni hors carte', () => {
    const out = resizeSel(s, { type: 'trigger', id: 'trig-0' }, { x: 0, y: 99 });
    expect(out.triggers[0].rect).toEqual({ x: 4, y: 4, w: 1, h: 6 });
  });
  it('redimensionne une zone de repos, ignore une entité', () => {
    expect(resizeSel(s, { type: 'restZone', idx: 0 }, { x: 3, y: 6 }).restZones![0].rect).toEqual({ x: 0, y: 5, w: 4, h: 2 });
    expect(resizeSel(s, { type: 'entity', id: 'perso-0' }, { x: 3, y: 6 })).toBe(s);
  });
  it('redimensionne une section de toiture MONO-partie', () => {
    const out = resizeSel(s, { type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' }, { x: 9, y: 9 });
    expect(out.architecture?.[0]?.masses[0].footprint).toEqual([{ x: 6, y: 6, w: 4, h: 4 }]);
  });
  it('ne touche pas une section de toiture MULTI-parties (ambigu, no-op explicite)', () => {
    const multi: Scene = {
      ...s,
      architecture: [{
        ...s.architecture![0],
        masses: [{ ...s.architecture![0].masses[0], id: 'roof-multi', footprint: [{ x: 6, y: 6, w: 1, h: 1 }, { x: 8, y: 8, w: 1, h: 1 }] }],
      }],
    };
    const out = resizeSel(multi, { type: 'roofSection', bodyId: 'corps-0', id: 'roof-multi' }, { x: 9, y: 9 });
    expect(out).toBe(multi);
  });
});

describe('édition de scène — deleteSel', () => {
  const s = sceneWith();
  it('supprime chaque type', () => {
    expect(deleteSel(s, { type: 'entity', id: 'perso-0' }, CAT).entities.map((e) => e.id)).toEqual(['enemy-0']);
    expect(deleteSel(s, { type: 'trigger', id: 'trig-0' }, CAT).triggers).toHaveLength(0);
    expect(deleteSel(s, { type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' }, CAT).architecture?.[0]?.masses).toHaveLength(0);
    expect(deleteSel(s, { type: 'restZone', idx: 0 }, CAT).restZones).toHaveLength(0);
    expect(deleteSel(s, { type: 'entry', id: 'entree' }, CAT).entryPoints).toBeUndefined();
    expect(deleteSel(s, null, CAT)).toBe(s);
  });
});

describe('édition de scène — peinture', () => {
  it('paintTiles peint un carré 3×3 clampé', () => {
    const out = paintTiles(emptyScene('scene-test', 10, 10, CAT), { x: 0, y: 0 }, 'eau', 3);
    expect(out.layers[0].tiles.filter((t) => t === 'eau')).toHaveLength(4); // coin : 2×2 visibles
  });
  it('fillTerrainRect remplit le rectangle', () => {
    const out = fillTerrainRect(emptyScene('scene-test', 10, 10, CAT), { x: 2, y: 2, w: 3, h: 2 }, 'eau');
    expect(out.layers[0].tiles.filter((t) => t === 'eau')).toHaveLength(6);
  });
  it('peint sur la COUCHE demandée (z)', () => {
    const s = addLayer(emptyScene('scene-test', 4, 4, CAT), 1, CAT);
    const out = fillTerrainRect(s, { x: 1, y: 1, w: 2, h: 2 }, 'plancher', 1);
    expect(out.layers[1].tiles.filter((t) => t === 'plancher')).toHaveLength(4);
    expect(out.layers[0].tiles.every((t) => t === 'herbe')).toBe(true); // sol intact
  });
});

describe('édition de scène — couches (multi-niveaux)', () => {
  it('addLayer ajoute une couche « vide », triée par z ; idempotent', () => {
    const s1 = addLayer(emptyScene('scene-test', 4, 4, CAT), 1, CAT);
    expect(s1.layers.map((l) => l.z)).toEqual([0, 1]);
    expect(s1.layers[1].tiles.length).toBe(16);
    expect(s1.layers[1].tiles.every((t) => t === 'vide')).toBe(true); // grille transparente à construire
    expect(addLayer(s1, 1, CAT)).toBe(s1); // no-op si déjà présente
    // insérée dans l'ordre des z même posée à l'envers
    expect(addLayer(addLayer(emptyScene('scene-test', 4, 4, CAT), 2, CAT), 1, CAT).layers.map((l) => l.z)).toEqual([0, 1, 2]);
  });
  it('etageSuivant : un cran au-dessus de la plus haute couche, z non contigus compris ; le rez sur un plan sans couche', () => {
    const rez = emptyScene('scene-test', 4, 4, CAT);
    expect(etageSuivant(rez)).toBe(1);
    expect(etageSuivant(addLayer(rez, 1, CAT))).toBe(2);
    expect(etageSuivant(addLayer(addLayer(rez, 3, CAT), 1, CAT))).toBe(4);
    expect(etageSuivant({ layers: [] })).toBe(0);
  });
  it('removeLayer retire une couche mais protège le sol (z=0) et la dernière couche', () => {
    const s = addLayer(emptyScene('scene-test', 4, 4, CAT), 1, CAT);
    expect(removeLayer(s, 1).layers.map((l) => l.z)).toEqual([0]);
    expect(removeLayer(s, 0)).toBe(s); // sol protégé (jamais de scène sans couche de base)
    expect(removeLayer(emptyScene('scene-test', 4, 4, CAT), 0).layers.length).toBe(1); // dernière protégée
  });
});

describe('édition de scène — hauteur métrique (paintHeight)', () => {
  it('écrit layer.height en MÈTRES (crée le tableau, 0 ailleurs)', () => {
    const s = paintHeight(emptyScene('scene-test', 4, 4, CAT), { x: 1, y: 1 }, 4, 1, 0);
    expect(s.layers[0].height).toBeDefined();
    expect(s.layers[0].height![1 * 4 + 1]).toBe(4); // +4 m (toit) sur la case peinte
    expect(s.layers[0].height![0]).toBe(0); // 0 mètre ailleurs
  });
  it('peint la hauteur sur la COUCHE demandée (z), couche de base intacte', () => {
    const s = paintHeight(addLayer(emptyScene('scene-test', 4, 4, CAT), 1, CAT), { x: 2, y: 2 }, 3, 1, 1);
    expect(s.layers[1].height![2 * 4 + 2]).toBe(3);
    expect(s.layers[0].height).toBeUndefined(); // sol jamais touché
  });
});

describe('édition de scène — pose', () => {
  it('placeEntity : pose DIRECTE d’un décor précis avec ses défauts de catalogue', () => {
    const { scene, id } = placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'prop', ref: 'tonneau' }, { x: 1, y: 1 }, undefined, undefined, CAT);
    const ent = scene.entities.find((e) => e.id === id)!;
    expect(ent.decor?.id).toBe('tonneau');
    expect(ent.kind).toBe('prop');
  });
  it('placeEntity : le personnage posé NOMME la fiche élue — `ref`, aucun nom recopié (sa fiche le nomme), apparence dérivée (#1882)', () => {
    const { scene, id } = placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'personnage', ref: PERSONNAGE_DE_SCENE }, { x: 1, y: 1 }, undefined, undefined, CAT);
    const ent = scene.entities.find((e) => e.id === id)!;
    expect(ent).toMatchObject({ kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE } });
    expect(ent).not.toHaveProperty('label');
    expect(nomDEntite(ent, () => undefined, sourceDeLaGraine, CAT)).toBe('Armand du Rivage');
    expect(ent.appearance).toBeUndefined();
    expect(validateScene([scene], undefined, undefined, CAT).filter((w) => w.scope === 'entity' && w.level === 'error')).toEqual([]);
  });
  it('placeEntity : une fiche hors bestiaire est refusée en la nommant (un libellé n’est pas un id)', () => {
    expect(() => placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'personnage', ref: personnage.label }, { x: 1, y: 1 }, undefined, undefined, CAT))
      .toThrow(/« Personnage de la scène de test » n'est pas une fiche du bestiaire/);
  });
  it('placeEntity : pose sur l’étage courant (z), absent au sol', () => {
    const ground = placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'prop', ref: 'tonneau' }, { x: 1, y: 1 }, 0, undefined, CAT);
    expect(ground.scene.entities.find((e) => e.id === ground.id)!.z).toBeUndefined();
    const upper = placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'prop', ref: 'tonneau' }, { x: 1, y: 1 }, 2, undefined, CAT);
    expect(upper.scene.entities.find((e) => e.id === upper.id)!.z).toBe(2);
  });
  it('addTrigger / addRestZone créent au bon endroit', () => {
    const t = addTrigger(emptyScene('scene-test', 10, 10, CAT), { x: 1, y: 1, w: 2, h: 2 });
    expect(t.scene.triggers[0].id).toBe(t.id);
    const z = addRestZone(emptyScene('scene-test', 10, 10, CAT), { x: 0, y: 0, w: 2, h: 2 });
    expect(z.scene.restZones![z.idx].places.camp).toBe(true);
  });
  it('addEnemyMember : pose une entité-personnage CACHÉE + l’enrôle (rencontre créée si absente)', () => {
    const r = addEnemyMember(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, '', GUETTEUR, { x: 3, y: 3 }, undefined, CAT);
    const ent = r.scene.entities.find((e) => e.id === r.entityId)!;
    expect(ent).toMatchObject({ kind: 'personnage', creature: { id: GUETTEUR }, pos: { x: 3, y: 3 }, combat: { hiddenUntilCombat: true } });
    expect(r.scene.encounters[0].members).toEqual([{ entityId: { id: r.entityId } }]);
    // un 2ᵉ ennemi rejoint la MÊME rencontre
    const r2 = addEnemyMember(r.scene, HORS_PROJET, r.encId, PATROUILLEUR, { x: 4, y: 4 }, undefined, CAT);
    expect(r2.scene.encounters[0].members).toHaveLength(2);
    expect(r2.scene.entities.find((e) => e.id === r2.entityId)?.creature).toEqual({ id: PATROUILLEUR });
  });
  it('addEnemyMember : `ref` est un ID qui RÉSOUT, le libellé se DÉRIVE de la créature (jamais la clé)', () => {
    const r = addEnemyMember(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, '', GUETTEUR, { x: 1, y: 1 }, undefined, CAT);
    const ent = r.scene.entities.find((e) => e.id === r.entityId)!;
    expect(entreeDe('creatures', ent.creature?.id, CAT)).toBeDefined();
    expect(ent).not.toHaveProperty('label');
    expect(nomDEntite(ent, () => undefined, sourceDeLaGraine, CAT)).toBe('Colin des Haies');
    // Un LIBELLÉ passé à la place d'un id est refusé net — le résolveur valide, il ne normalise pas.
    expect(() => addEnemyMember(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, '', 'Guetteur du banc', { x: 2, y: 2 }, undefined, CAT)).toThrow(/id de créature/);
  });
  it('addMember / removeMember : enrôle puis retire une entité existante (sans la supprimer)', () => {
    let s = emptyScene('scene-test', 10, 10, CAT);
    s = { ...s, entities: [{ id: 'p1', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 0, y: 0 } }], encounters: [{ id: 'enc-0', members: [] }] };
    s = addMember(s, 'enc-0', 'p1').scene;
    expect(s.encounters[0].members).toEqual([{ entityId: { id: 'p1' } }]);
    expect(addMember(s, 'enc-0', 'p1').scene.encounters[0].members).toHaveLength(1); // idempotent
    const out = removeMember(s, 'enc-0', 'p1');
    expect(out.encounters[0].members).toHaveLength(0);
    expect(out.entities).toHaveLength(1); // l'entité demeure
  });
  it('deleteSel d’une entité retire aussi ses rattachements de rencontre', () => {
    const s = sceneWith();
    const out = deleteSel(s, { type: 'entity', id: 'enemy-0' }, CAT);
    expect(out.entities.find((e) => e.id === 'enemy-0')).toBeUndefined();
    expect(out.encounters[0].members).toHaveLength(0);
  });
});

describe('édition de scène — emplacement de siège (postes authorés à l’éditeur)', () => {
  it('placeEmplacement : pose un personnage avec référence et poste à équipage vide', () => {
    const out = placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 3, y: 3 }, undefined, undefined, CAT)!;
    const ent = out.scene.entities.find((e) => e.id === out.id)!;
    expect(ent.kind).toBe('personnage'); // seul kind enrôlable → spawn en Combattant
    expect(ent.label).toBe('Baliste du banc');
    expect(ent.engin?.id).toBe(BALISTE); // SOURCE de l'engin → spawn construit l'affût inerte
    expect(ent.appearance).toBeUndefined();
    expect(ent.postes).toHaveLength(1);
    expect(ent.postes![0].engin.id).toBe(BALISTE); // #222 — réf catalogue authorée (base hydratée au spawn), plus d'`item` matérialisé
    expect(ent.postes![0].servants).toBeUndefined(); // pas d'équipage tant que non assigné
    expect(ent.postes![0].side).toBeUndefined(); // par défaut tir omni
    expect(ent.statblock).toBeUndefined(); // affût INERTE : pas de profil à PV (RAW-pur), spawn s'en charge
  });

  it('placeEmplacement : trapping hors du sous-type armes-de-siege → null', () => {
    expect(entreeDe('trappings', DAGUE, CAT)?.categorie).toBe('melee');
    expect(entreeDe('trappings', 'engin-inexistant', CAT)).toBeUndefined();
    expect(placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, DAGUE, { x: 1, y: 1 }, undefined, undefined, CAT)).toBeNull(); // arme normale, pas un engin
    expect(placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, 'engin-inexistant', { x: 1, y: 1 }, undefined, undefined, CAT)).toBeNull(); // id inconnu
  });

  it('placeEmplacement : pose sur l’étage courant (z), absent au sol', () => {
    expect(placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 1, y: 1 }, 0, undefined, CAT)!.scene.entities[0].z).toBeUndefined();
    const up = placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 1, y: 1 }, 2, undefined, CAT)!;
    expect(up.scene.entities.find((e) => e.id === up.id)!.z).toBe(2);
  });

  it('setPosteCrew : écrit les servants DANS L’ORDRE, le chef de pièce d’abord ; réordonner change le chef', () => {
    let s = placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 3, y: 3 }, undefined, undefined, CAT)!.scene;
    const id = s.entities[0].id;
    s = setPosteCrew(s, id, personnagesDeScene('g1', 'g2'), CAT);
    expect(s.entities[0].postes![0].servants).toEqual(personnagesDeScene('g1', 'g2'));
    s = setPosteCrew(s, id, personnagesDeScene('g2', 'g1'), CAT); // réordonner → chef devient g2
    expect(s.entities[0].postes![0].servants![0]).toEqual(personnagesDeScene('g2')[0]);
  });

  it('setPosteSide : pose puis RETIRE `side` (directionnel ↔ omni — clé absente, pas juste undefined)', () => {
    let s = placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 3, y: 3 }, undefined, undefined, CAT)!.scene;
    const id = s.entities[0].id;
    s = setPosteSide(s, id, 'tribord', CAT);
    expect(s.entities[0].postes![0].side).toBe('tribord');
    s = setPosteSide(s, id, undefined, CAT);
    expect(s.entities[0].postes![0].side).toBeUndefined();
    expect('side' in s.entities[0].postes![0]).toBe(false); // retirée
  });

  it('setPosteEngine : change l’engin (trappingId + libellé + ref), équipage conservé', () => {
    let s = placeEmplacement(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, BALISTE, { x: 3, y: 3 }, undefined, undefined, CAT)!.scene;
    const id = s.entities[0].id;
    s = setPosteCrew(s, id, personnagesDeScene('g1'), CAT);
    s = setPosteEngine(s, id, MORTIER, CAT);
    expect(s.entities[0].postes![0].engin.id).toBe(MORTIER); // #222 — la réf change, jamais une base copiée
    expect('item' in s.entities[0].postes![0]).toBe(false); // base HYDRATÉE au spawn, pas matérialisée à l'authoring
    expect(s.entities[0].label).toBe('Mortier du banc');
    expect(s.entities[0].engin?.id).toBe(MORTIER); // ref restampée → spawn construit le BON affût
    expect(s.entities[0].appearance).toBeUndefined();
    expect(s.entities[0].postes![0].servants).toEqual(personnagesDeScene('g1')); // équipage inchangé
    expect(setPosteEngine(s, id, DAGUE, CAT)).toBe(s); // sous-type hors armes-de-siege
    expect(setPosteEngine(s, id, 'engin-inexistant', CAT)).toBe(s); // engin inconnu → no-op
  });

  it('les mutations de poste sont des no-op sur une entité SANS poste', () => {
    const s = placeEntity(emptyScene('scene-test', 10, 10, CAT), HORS_PROJET, { mode: 'entite', kind: 'personnage', ref: PERSONNAGE_DE_SCENE }, { x: 1, y: 1 }, undefined, undefined, CAT).scene;
    const id = s.entities[0].id;
    expect(setPosteCrew(s, id, personnagesDeScene('x'), CAT).entities[0].postes).toBeUndefined();
    expect(setPosteSide(s, id, 'proue', CAT).entities[0].postes).toBeUndefined();
  });
});

describe('édition de scène — points d’entrée (manque du POC comblé)', () => {
  it('placeEntry plafonne la pose sur une case de la carte, comme editEntry', () => {
    const { scene, id } = placeEntry(emptyScene('scene-test', 4, 4, CAT), { x: 7.5, y: -2 });
    expect(scene.entryPoints?.[id]).toEqual({ x: 3, y: 0 });
  });
  it('placeEntry pose entree-0 puis un nom libre suivant', () => {
    const a = placeEntry(emptyScene('scene-test', 10, 10, CAT), { x: 1, y: 1 });
    expect(a.id).toBe('entree-0');
    const b = placeEntry(a.scene, { x: 2, y: 2 });
    expect(b.id).toBe('entree-1');
    expect(Object.keys(b.scene.entryPoints!)).toHaveLength(2);
  });
  it('placeEntry pose l’étage z (défaut 0, omis si nul), survit à un aller-retour JSON (#835 FU-5)', () => {
    const a = placeEntry(emptyScene('scene-test', 10, 10, CAT), { x: 1, y: 1 });
    expect(a.scene.entryPoints!['entree-0'].z).toBeUndefined(); // z=0 : champ omis, pas z:0 explicite
    const b = placeEntry(a.scene, { x: 2, y: 2 }, 1);
    expect(b.scene.entryPoints!['entree-1']).toEqual({ x: 2, y: 2, z: 1 });
    const roundTripped = JSON.parse(JSON.stringify(b.scene)) as Scene;
    expect(roundTripped.entryPoints!['entree-1'].z).toBe(1);
  });
  it('hitAt/moveSel respectent l’étage d’un point d’entrée (#835 FU-5)', () => {
    const s = placeEntry(emptyScene('scene-test', 10, 10, CAT), { x: 3, y: 3 }, 1).scene;
    expect(viser(s, { x: 3, y: 3 }, TOUS_CALQUES, 0)).toBeNull(); // couche 0 : rien à cette case
    expect(viser(s, { x: 3, y: 3 }, TOUS_CALQUES, 1)).toEqual({ type: 'entry', id: 'entree-0' });
    const moved = moveSel(s, { type: 'entry', id: 'entree-0' }, { x: 5, y: 5 }, CAT);
    expect(moved.entryPoints!['entree-0']).toEqual({ x: 5, y: 5, z: 1 }); // z préservé au déplacement
  });
  it('renameEntry renomme sans écraser une clé existante', () => {
    const s = sceneWith();
    expect(renameEntry(s, 'entree', 'porche').entryPoints).toEqual({ porche: { x: 9, y: 0 } });
    const two = placeEntry(s, { x: 1, y: 1 }).scene;
    expect(renameEntry(two, 'entree-0', 'entree')).toBe(two); // conflit → inchangé
  });
});

describe('édition de scène — selRect / sameSel', () => {
  const s = sceneWith();
  it('selRect couvre trigger/restZone/toiture, null pour le ponctuel', () => {
    expect(selRect(s, { type: 'trigger', id: 'trig-0' })).toEqual({ x: 4, y: 4, w: 2, h: 2 });
    expect(selRect(s, { type: 'restZone', idx: 0 })).toEqual({ x: 0, y: 5, w: 2, h: 2 });
    expect(selRect(s, { type: 'roofSection', bodyId: 'corps-0', id: 'roof-0' })).toEqual({ x: 6, y: 6, w: 3, h: 3 });
    expect(selRect(s, { type: 'entity', id: 'perso-0' })).toBeNull();
  });
  it('sameSel compare par identité de cible', () => {
    expect(sameSel({ type: 'restZone', idx: 0 }, { type: 'restZone', idx: 0 })).toBe(true);
    expect(sameSel({ type: 'entity', id: 'a' }, { type: 'entity', id: 'a' })).toBe(true);
    expect(sameSel({ type: 'trigger', id: 'a' }, { type: 'trigger', id: 'b' })).toBe(false);
    expect(sameSel(null, null)).toBe(true);
    expect(sameSel(null, { type: 'entity', id: 'x' })).toBe(false);
    expect(sameSel({ type: 'effectZone', id: 'b' }, { type: 'effectZone', id: 'b' })).toBe(true);
    expect(sameSel({ type: 'effectZone', id: 'a' }, { type: 'effectZone', id: 'b' })).toBe(false);
  });
});

describe('Zones d\'effet (pièges) — authoring éditeur', () => {
  it('addEffectZone : rect + graine de l\'outil (piège), id frais, sélectionnable', () => {
    const s0 = sceneWith();
    const { scene, id } = addEffectZone(s0, { x: 3, y: 3, w: 2, h: 1 }, 0, EFFECT_ZONE_SEEDS.effect);
    const z = scene.effectZones![0];
    expect(z.area).toEqual({ kind: 'rect', x: 3, y: 3, w: 2, h: 1 });
    expect(z.onCross?.some((o) => o.op === 'wounds')).toBe(true);
    expect(z.id).toBeTruthy();
    // hitAt trouve la zone sous une de ses cases, aux calques de défaut : un piège fraîchement posé
    // est cliquable sans avoir à allumer quoi que ce soit.
    expect(viser(scene, { x: 4, y: 3 }, TOUS_CALQUES)).toEqual({ type: 'effectZone', id });
  });

  it('sans graine, la zone naît DESCRIPTIVE et libellée par son id — le créateur partagé n\'arme rien', () => {
    const { scene, id } = addEffectZone(sceneWith(), { x: 3, y: 3, w: 2, h: 1 });
    const z = scene.effectZones![0];
    expect(isDescriptiveZone(z)).toBe(true);
    expect(z.label).toBe(z.id);
    // Descriptive ou mécanique, une zone se pique au MÊME calque : c'est son encre qui diffère.
    expect(viser(scene, { x: 4, y: 3 }, TOUS_CALQUES)).toEqual({ type: 'effectZone', id });
  });

  it('selRect/moveSel/resizeSel/deleteSel sur une zone d\'effet', () => {
    let scene = addEffectZone(sceneWith(), { x: 3, y: 3, w: 2, h: 2 }).scene;
    const sel = { type: 'effectZone' as const, id: scene.effectZones![0].id };
    expect(selRect(scene, sel)).toEqual({ x: 3, y: 3, w: 2, h: 2 });
    scene = moveSel(scene, sel, { x: 5, y: 5 }, CAT);
    expect(scene.effectZones![0].area).toMatchObject({ kind: 'rect', x: 5, y: 5, w: 2, h: 2 });
    scene = resizeSel(scene, sel, { x: 7, y: 6 });
    expect(scene.effectZones![0].area).toMatchObject({ w: 3, h: 2 });
    scene = deleteSel(scene, sel, CAT);
    expect(scene.effectZones).toHaveLength(0);
  });

  it('effectZoneRect : disque → boîte englobante', () => {
    expect(effectZoneRect({ kind: 'disc', cx: 5, cy: 5, radius: 1 })).toEqual({ x: 4, y: 4, w: 3, h: 3 });
  });
});

/** PINCEAU d'emprise (outil `zoneTiles`) : l'emprise d'une zone se peint case par case sur la carte.
 *  Le contrat qui le distingue d'un bouton à cocher est l'IDEMPOTENCE — un glissé repasse sur les
 *  mêmes cases, et une bascule les éteindrait aussitôt allumées. */
describe('paintEffectZone — pinceau d\'emprise de zone', () => {
  /** Deux zones DISJOINTES : la peinture de l'une ne doit jamais déborder sur l'autre. */
  function sceneDeuxZones(): Scene {
    return {
      ...emptyScene('scene-test', 12, 12, CAT),
      effectZones: [
        { id: 'galerie', label: 'Galerie', area: { kind: 'rect', x: 1, y: 1, w: 3, h: 3 } },
        { id: 'cave', label: 'Cave', area: { kind: 'rect', x: 6, y: 6, w: 2, h: 2 } },
      ],
    };
  }
  const tilesOf = (scene: Scene, id: string) =>
    sceneZoneTiles(scene.effectZones!.find((z) => z.id === id)!).map((t) => `${t.x},${t.y}`).sort();

  it('`remove` sort la case de la zone, `add` l\'y remet', () => {
    const base = sceneDeuxZones();
    expect(tilesOf(base, 'galerie')).toHaveLength(9);

    const creuse = paintEffectZone(base, 'galerie', { x: 1, y: 1 }, 'remove');
    expect(tilesOf(creuse, 'galerie')).not.toContain('1,1');
    expect(creuse.effectZones![0].tiles).toHaveLength(8);

    const rendue = paintEffectZone(creuse, 'galerie', { x: 1, y: 1 }, 'add');
    expect(tilesOf(rendue, 'galerie')).toHaveLength(9);
    expect(rendue.effectZones![0].tiles).toBeUndefined(); // emprise redevenue PLEINE : plus de découpe
  });

  it('idempotence du glissé : repasser en `add` garde la case dedans, en `remove` la garde dehors', () => {
    let scene = sceneDeuxZones();
    scene = paintEffectZone(scene, 'galerie', { x: 2, y: 2 }, 'add'); // déjà dedans
    scene = paintEffectZone(scene, 'galerie', { x: 2, y: 2 }, 'add');
    expect(tilesOf(scene, 'galerie')).toContain('2,2');
    expect(tilesOf(scene, 'galerie')).toHaveLength(9);

    scene = paintEffectZone(scene, 'galerie', { x: 2, y: 2 }, 'remove');
    scene = paintEffectZone(scene, 'galerie', { x: 2, y: 2 }, 'remove');
    expect(tilesOf(scene, 'galerie')).not.toContain('2,2');
    expect(tilesOf(scene, 'galerie')).toHaveLength(8);
  });

  it('peindre HORS de la boîte étend l\'aire : la case peinte est bien dans l\'emprise', () => {
    const scene = paintEffectZone(sceneDeuxZones(), 'galerie', { x: 4, y: 1 }, 'add');
    expect(tilesOf(scene, 'galerie')).toContain('4,1');
    expect(tilesOf(scene, 'galerie')).toHaveLength(10);
    expect(effectZoneRect(scene.effectZones![0].area)).toEqual({ x: 1, y: 1, w: 4, h: 3 });
  });

  it('la peinture n\'atteint QUE la zone visée', () => {
    const base = sceneDeuxZones();
    const scene = paintEffectZone(base, 'galerie', { x: 1, y: 1 }, 'remove');
    expect(scene.effectZones![1]).toBe(base.effectZones![1]);
    expect(tilesOf(scene, 'cave')).toEqual(['6,6', '6,7', '7,6', '7,7']);
  });

  it('« Rétablir l\'emprise pleine » efface la découpe (l\'emprise redérive de l\'aire)', () => {
    const creuse = paintEffectZone(sceneDeuxZones(), 'galerie', { x: 1, y: 1 }, 'remove');
    const pleine = clearEffectZoneCarve(creuse.effectZones![0]);
    expect(pleine.tiles).toBeUndefined();
    expect(sceneZoneTiles(pleine)).toHaveLength(9);
  });
});

describe('flowEffectCount — l’atelier annonce les effets de TOUTE profondeur', () => {
  const journal = (desc: string): Effect => ({ type: 'journal', desc });

  it('compte les effets de premier niveau', () => {
    expect(flowEffectCount({ kind: 'sequence', etapes: [{ kind: 'effet', effet: journal('a') }, { kind: 'effet', effet: journal('b') }] })).toBe(2);
  });

  it('compte l’effet niché sous un « si » — les deux branches', () => {
    const flow: Flow = {
      kind: 'si',
      condition: { kind: 'flag', expr: 'porte_ouverte' },
      alors: { kind: 'effet', effet: journal('entrée') },
      sinon: { kind: 'effet', effet: journal('refoulé') },
    };
    expect(flowEffectCount(flow)).toBe(2);
  });

  it('compte les effets des branches d’un « test » (réussite ET échec)', () => {
    const flow: Flow = {
      kind: 'test',
      test: { skill: { id: 'escalade' } },
      reussite: { kind: 'effet', effet: journal('gravi') },
      echec: { kind: 'sequence', etapes: [{ kind: 'effet', effet: journal('chute') }, { kind: 'effet', effet: journal('bruit') }] },
    };
    expect(flowEffectCount(flow)).toBe(3);
  });

  it('un Flow VIDE annonce zéro', () => {
    expect(flowEffectCount(EMPTY_FLOW)).toBe(0);
  });
});

/**
 * ASSISE AUTHORÉE — un geste d'éditeur qui invalide une place la RETIRE dans la MÊME mutation. Rien
 * n'est laissé à une renormalisation au prochain chargement : la scène rendue par le geste est déjà
 * un document valide (`validateScene`).
 */
describe('éditeur — les places assises suivent le geste, atomiquement', () => {
  /** Table ronde en (2,2) cap `N` → abords : nord (2,1), est (3,2), sud (2,3), ouest (1,2). */
  function attablee(): Scene {
    const s = emptyScene('scene-test', 10, 10, CAT);
    s.entities = [
      { id: 'table-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N' },
      { id: 'pnj-aubergiste', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 2, y: 1 }, label: 'Aubergiste' },
    ];
    s.seatAssignments = { 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-aubergiste' } } } };
    return s;
  }

  it('changer la ref ou supprimer le prop élague dans la même mutation', () => {
    expect(changePropRef(attablee(), 'table-1', 'tonneau', CAT).seatAssignments).toEqual({});
    expect(deleteSel(attablee(), { type: 'entity', id: 'table-1' }, CAT).seatAssignments).toEqual({});
  });

  it('la gomme passe par le même seam que la suppression par sélection', () => {
    expect(eraseAt(attablee(), { x: 2, y: 2 }, undefined, undefined, CAT).seatAssignments).toEqual({});
  });

  it('supprimer le PNJ assis emporte sa place', () => {
    expect(deleteSel(attablee(), { type: 'entity', id: 'pnj-aubergiste' }, CAT).seatAssignments).toEqual({});
  });

  it('déplacer un PNJ authoré assis libère son siège dans la même mutation', () => {
    const moved = moveSel(attablee(), { type: 'entity', id: 'pnj-aubergiste' }, { x: 7, y: 9 }, CAT);
    expect(moved.entities.find((e) => e.id === 'pnj-aubergiste')?.pos).toEqual({ x: 7, y: 9 });
    expect(moved.seatAssignments).toEqual({});
  });

  it('reposer le PNJ sur l’abord de SA place le laisse assis', () => {
    const moved = moveSel(attablee(), { type: 'entity', id: 'pnj-aubergiste' }, { x: 2, y: 1 }, CAT);
    expect(moved.seatAssignments).toEqual({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-aubergiste' } } } });
  });

  it('déplacer le MEUBLE emporte les corps attablés sur les nouveaux abords', () => {
    const moved = moveSel(attablee(), { type: 'entity', id: 'table-1' }, { x: 5, y: 5 }, CAT);
    expect(moved.seatAssignments).toEqual({ 'table-1': { 'place-1': { kind: 'entite', entityId: { id: 'pnj-aubergiste' } } } });
    expect(moved.entities.find((e) => e.id === 'pnj-aubergiste')?.pos).toEqual({ x: 5, y: 4 });
    expect(validateScene([moved], undefined, undefined, CAT).filter((w) => w.level === 'error')).toEqual([]);
  });

  it('un geste sur une scène SANS assise ne fabrique aucun champ', () => {
    const s = emptyScene('scene-test', 10, 10, CAT);
    s.entities = [{ id: 'table-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'table-ronde-4-tabourets' } }];
    expect(deleteSel(s, { type: 'entity', id: 'table-1' }, CAT).seatAssignments).toBeUndefined();
  });
});

/**
 * SÉLECTION D'UN DÉCOR MULTI-CASE AU CANEVAS (#1509 L6′) — même règle qu'au picking du jeu
 * (`gameIso/stage/pickResolve.ts`) : un décor répond sur TOUTE son empreinte, lue à l'index unique
 * `noyau/monde/decorIndex.ts`, et c'est SON entité (donc sa case d'ancrage) qui est désignée. Sans elle, la
 * seconde case d'une table 2×1 restait un trou d'authoring : rien à sélectionner, rien à effacer, et
 * un clic d'outil y posait une entité DANS le meuble.
 */
describe('canevas — un décor de deux cases se désigne par chacune d’elles', () => {
  const REF = 'table-2x1';
  /** `table-2x1` occupe 2 cases en N/S et 1×2 en E/O — à l'échelle par DÉFAUT de la scène. */
  const salle = (facing: 'S' | 'E'): Scene => {
    const s = emptyScene('scene-test', 10, 10, CAT);
    s.entities = [{ id: 'table', kind: 'prop', pos: { x: 3, y: 3 }, decor: { id: REF }, facing }];
    return s;
  };

  it('la fixture EXERCE le cas : l’empreinte couvre bien deux cases, et elle tourne', () => {
    expect(propFootTiles(REF, { x: 3, y: 3 }, { facing: 'S' }, 2, CAT)).toEqual([{ x: 3, y: 3 }, { x: 4, y: 3 }]);
    expect(propFootTiles(REF, { x: 3, y: 3 }, { facing: 'E' }, 2, CAT)).toEqual([{ x: 3, y: 3 }, { x: 3, y: 4 }]);
  });

  it.each([['S', { x: 4, y: 3 }], ['E', { x: 3, y: 4 }]] as const)(
    'cap %s : la SECONDE case sélectionne le meuble et rend son ancre', (facing, seconde) => {
      const scene = salle(facing);
      expect(viser(scene, seconde, TOUS_CALQUES)).toEqual({ type: 'entity', id: 'table' });
      expect(entityAt(scene, seconde, undefined, undefined, CAT)?.pos).toEqual({ x: 3, y: 3 });
      expect(eraseAt(scene, seconde, undefined, undefined, CAT).entities).toEqual([]);
    });

  it('un CORPS posé sur une case d’empreinte se désigne lui-même : la pose exacte prime', () => {
    const scene = salle('S');
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 4, y: 3 } });
    expect(viser(scene, { x: 4, y: 3 }, TOUS_CALQUES)).toEqual({ type: 'entity', id: 'pnj' });
  });

  it('une case HORS empreinte ne désigne rien : la règle ne répond pas partout', () => {
    expect(viser(salle('S'), { x: 5, y: 3 }, TOUS_CALQUES)).toBeNull();
  });
});

describe('pasteEntity — coller plafonne à la carte comme moveSel (#3059)', () => {
  it('une case visée hors carte se pose au bord, à la case même où moveSel la déplacerait', () => {
    const s = sceneWith();
    const source = s.entities.find((e) => e.id === 'perso-0')!;
    const { scene, id } = pasteEntity(s, HORS_PROJET, source, { x: 15, y: -3 }, undefined, CAT);
    expect(scene.entities.find((e) => e.id === id)?.pos).toEqual({ x: 9, y: 0 });
    expect(moveSel(s, { type: 'entity', id: 'perso-0' }, { x: 15, y: -3 }, CAT).entities.find((e) => e.id === 'perso-0')?.pos).toEqual({ x: 9, y: 0 });
  });
});
