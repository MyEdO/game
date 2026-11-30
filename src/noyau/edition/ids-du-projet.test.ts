/**
 * UN PERSONNAGE, UN ID DANS LE PROJET (#5350) : les gestes de l'éditeur qui posent ou copient un personnage lui donnent
 * un id qu'aucune autre scène du projet ne porte (`idsDesAutresScenes`), et le projet qu'ils écrivent passe la porte
 * (`parseProject`, `projetSchema`). Sur le paquet de test.
 */
import { describe, expect, it } from 'vitest';
import paquetDeTest from '../../scenes/fixtures/paquet-de-test.json';
import { parseProject } from '../worldMap';
import { addEnemyMember, duplicateProjectScene } from '../sceneEdit';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import type { Scene } from '../monde/scene';

type Paquet = { scenes: Scene[] };
const paquet = (): Paquet => structuredClone(paquetDeTest) as unknown as Paquet;
/** Le projet de scènes autour de la scène de rang `i`. */
const autour = (scenes: Scene[], i: number) => ({ avant: scenes.slice(0, i), scene: scenes[i], apres: scenes.slice(i + 1) });

describe('les gestes de l’éditeur qui posent un personnage gardent son id unique dans le projet', () => {
  it('l’outil de rencontre posé dans chaque scène : des ids distincts, et le projet passe la porte', () => {
    const doc = paquet();
    const ids = doc.scenes.map((_, i) => {
      const p = autour(doc.scenes, i);
      const pose = addEnemyMember(p.scene, idsDesAutresScenes(p), 'enc-sonde', 'humain', { x: 1, y: 1 });
      doc.scenes[i] = pose.scene;
      return pose.entityId;
    });
    expect(new Set(ids).size).toBe(ids.length);
    expect(() => parseProject(doc)).not.toThrow();
  });

  it('dupliquer une scène ré-identifie ses personnages et leurs renvois ; le projet passe la porte', () => {
    const doc = paquet();
    const p = duplicateProjectScene(autour(doc.scenes, 0), 'scene-copie');
    doc.scenes = [...p.avant, p.scene, ...p.apres];
    const copie = p.scene;
    const personnages = copie.entities.filter((e) => e.kind === 'personnage').map((e) => e.id);
    expect(personnages).toEqual(['adversaire-de-test-0']);
    expect(copie.encounters.flatMap((r) => (r.members ?? []).map((m) => m.entityId))).toEqual(personnages);
    expect(() => parseProject(doc)).not.toThrow();
  });
});
