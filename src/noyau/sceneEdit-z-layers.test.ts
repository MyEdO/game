import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { HORS_PROJET } from './monde/idsDEntites';
import { describe, it, expect } from 'vitest';
import { Scene } from './monde/scene';
import { hitAt, EFFECT_ZONE_SEEDS } from './sceneEditLecture';
import { resizeSel, eraseAt, placeEntity } from './sceneEdit/selection';
import { addTrigger } from './sceneEdit/entrees';
import { addRestZone, addEffectZone } from './sceneEdit/zonesDEffet';
import { addEnemyMember } from './sceneEdit/rencontres';
import { pasteEntity } from './sceneEdit/copies';
import { TOUS_CALQUES } from './sceneEdit.testkit';
import { emptyScene } from './monde/sceneNeuve';

const NOUVEAU_MEMBRE = 'autre-personnage-de-scene-test';
const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  ...LIVRE_DU_PERSONNAGE,
  'creatures.json': [
    ...LIVRE_DU_PERSONNAGE['creatures.json'],
    { ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id: NOUVEAU_MEMBRE, label: 'Recrue de la scène de test' },
  ],
  'props.json': [{ id: 'tonneau-du-banc', type: 'props', label: 'Tonneau de test', volume: { capIdentite: 'S', primitives: [] } }],
});

/**
 * #835 FU-3 (destructif) + FU-1 (surcouches d'annotation) — la racine mesurée : l'éditeur ne lisait/
 * écrivait le `z` que sur le terrain, jamais sur les entités/annotations. Preuve REJOUÉE : avant le
 * correctif, `hitAt(z=0)` attrapait une entité de z2 et `eraseAt(z=0)` la supprimait silencieusement.
 */
describe('#835 FU-3 — hitAt/eraseAt filtrent par couche (destructif avant correctif)', () => {
  function sceneAvecEntiteZ2(): Scene {
    const s = emptyScene('scene-test', 6, 6, CAT);
    s.entities = [{ id: 'perso-0', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 2, y: 2 }, z: 2 }];
    return s;
  }

  it('hitAt en z0 ne trouve PLUS une entité posée en z2', () => {
    const s = sceneAvecEntiteZ2();
    // Avant #835 : `hitAt` ignorait le z de l'entité — `scene.entities.find(pos.x===p.x && pos.y===p.y)`
    // l'aurait attrapée ici même en éditant la couche 0. Preuve que le filtre est RÉEL :
    expect(hitAt(s, { x: 2, y: 2 }, TOUS_CALQUES, 2, undefined, undefined, CAT)).toEqual({ type: 'entity', id: 'perso-0' });
    expect(hitAt(s, { x: 2, y: 2 }, TOUS_CALQUES, 0, undefined, undefined, CAT)).toBeNull();
  });

  it('eraseAt en z0 ne supprime PLUS une entité posée en z2 (perte de donnée silencieuse close)', () => {
    const s = sceneAvecEntiteZ2();
    const erased0 = eraseAt(s, { x: 2, y: 2 }, 0, undefined, CAT);
    expect(erased0.entities).toHaveLength(1); // toujours là : l'étage édité (0) n'est pas le sien (2)
    const erased2 = eraseAt(s, { x: 2, y: 2 }, 2, undefined, CAT);
    expect(erased2.entities).toHaveLength(0); // la bonne couche efface bien la bonne entité
  });

  it('addEnemyMember réutilise une entité déjà posée à (p,z) au lieu de la dupliquer', () => {
    const s = sceneAvecEntiteZ2();
    const r = addEnemyMember(s, HORS_PROJET, 'enc-0', NOUVEAU_MEMBRE, { x: 2, y: 2 }, 2, CAT);
    expect(r.scene.entities).toHaveLength(1); // pas de doublon
    expect(r.entityId).toBe('perso-0');
    const r2 = addEnemyMember(s, HORS_PROJET, 'enc-0', NOUVEAU_MEMBRE, { x: 2, y: 2 }, 0, CAT); // couche DIFFÉRENTE → pose neuve
    expect(r2.scene.entities).toHaveLength(2);
  });

  it('placeEntity + pasteEntity : coller reprend la couche ACTIVE, jamais le z SOURCE', () => {
    const s0 = emptyScene('scene-test', 6, 6, CAT);
    const placed = placeEntity(s0, HORS_PROJET, { mode: 'entite', kind: 'prop', ref: 'tonneau-du-banc' }, { x: 1, y: 1 }, 2, undefined, CAT); // posée en z2
    const source = placed.scene.entities[0];
    expect(source.z).toBe(2);
    const pastedSameLayer = pasteEntity(placed.scene, HORS_PROJET, source, { x: 3, y: 3 }, 2, CAT);
    expect(pastedSameLayer.scene.entities.find((e) => e.id === pastedSameLayer.id)?.z).toBe(2);
    const pastedGroundLayer = pasteEntity(placed.scene, HORS_PROJET, source, { x: 4, y: 4 }, 0, CAT); // couche active = 0
    expect(pastedGroundLayer.scene.entities.find((e) => e.id === pastedGroundLayer.id)?.z).toBeUndefined();
  });
});

describe('#835 FU-1 — trigger/repos/zone d\'effet portent leur z (écrits, filtrés, redimensionnables)', () => {
  it('addTrigger : z posé en z1 est écrit sur rect.z, invisible/non-sélectionnable en z0', () => {
    const s = addTrigger(emptyScene('scene-test', 6, 6, CAT), { x: 1, y: 1, w: 2, h: 2 }, 1).scene;
    expect(s.triggers[0].rect.z).toBe(1);
    expect(hitAt(s, { x: 1, y: 1 }, TOUS_CALQUES, 0, undefined, undefined, CAT)).toBeNull();
    expect(hitAt(s, { x: 1, y: 1 }, TOUS_CALQUES, 1, undefined, undefined, CAT)).toEqual({ type: 'trigger', id: s.triggers[0].id });
  });

  it('addTrigger : z=0 (défaut) omet le champ (convention canonique, comme WallSeg)', () => {
    const s = addTrigger(emptyScene('scene-test', 6, 6, CAT), { x: 1, y: 1, w: 1, h: 1 }).scene;
    expect(s.triggers[0].rect.z).toBeUndefined();
  });

  it('addTrigger : survit à un redimensionnement (resizeSel n\'écrase plus rect.z)', () => {
    const s0 = addTrigger(emptyScene('scene-test', 6, 6, CAT), { x: 1, y: 1, w: 2, h: 2 }, 1).scene;
    const sel = { type: 'trigger' as const, id: s0.triggers[0].id };
    const resized = resizeSel(s0, sel, { x: 4, y: 4 });
    expect(resized.triggers[0].rect).toMatchObject({ w: 4, h: 4, z: 1 });
  });

  it('addRestZone : z posé en z1 est écrit, invisible/non-sélectionnable en z0, survit au resize', () => {
    const s0 = addRestZone(emptyScene('scene-test', 6, 6, CAT), { x: 1, y: 1, w: 2, h: 2 }, 1).scene;
    expect(s0.restZones![0].rect.z).toBe(1);
    expect(hitAt(s0, { x: 1, y: 1 }, TOUS_CALQUES, 0, undefined, undefined, CAT)).toBeNull();
    expect(hitAt(s0, { x: 1, y: 1 }, { ...TOUS_CALQUES }, 1, undefined, undefined, CAT)).toEqual({ type: 'restZone', idx: 0 });
    const resized = resizeSel(s0, { type: 'restZone', idx: 0 }, { x: 4, y: 4 });
    expect(resized.restZones![0].rect).toMatchObject({ w: 4, h: 4, z: 1 });
  });

  it('addEffectZone : z posé en z1 est écrit (champ top-level, pas dans `area`), invisible en z0', () => {
    const s0 = addEffectZone(emptyScene('scene-test', 6, 6, CAT), { x: 1, y: 1, w: 2, h: 2 }, 1, EFFECT_ZONE_SEEDS.effect).scene;
    expect(s0.effectZones![0].z).toBe(1);
    expect(s0.effectZones![0].area).toEqual({ kind: 'rect', x: 1, y: 1, w: 2, h: 2 }); // z hors de `area`
    expect(hitAt(s0, { x: 1, y: 1 }, TOUS_CALQUES, 0, undefined, undefined, CAT)).toBeNull();
    expect(hitAt(s0, { x: 1, y: 1 }, TOUS_CALQUES, 1, undefined, undefined, CAT)).toEqual({ type: 'effectZone', id: s0.effectZones![0].id });
  });
});
