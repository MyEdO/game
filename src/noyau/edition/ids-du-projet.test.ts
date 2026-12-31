/**
 * UN PERSONNAGE, UN ID DANS LE PROJET (#5350) : les gestes de l'éditeur qui posent ou copient un personnage lui donnent
 * un id qu'aucune autre scène du projet ne porte (`idsDesAutresScenes`), et le projet qu'ils écrivent passe la porte
 * (`parseProject`, `projetSchema`) ; une scène dupliquée ré-identifie ses personnages, et chaque site qui les désigne les
 * suit (`sitesDeLaPortee`). Sur le paquet de test.
 */
import { emplacementsDuGroupe, personnagesDeScene } from '../monde/acteurDeScene';
import { describe, expect, it } from 'vitest';
import paquetDeTest from '../../scenes/fixtures/paquet-de-test.json';
import { parseProject } from '../documentDeProjet';
import { addEnemyMember } from '../sceneEdit/rencontres';
import { duplicateProjectScene } from '../sceneEdit/projet';
import { idsDesAutresScenes } from '../monde/idsDEntites';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import type { SpellData } from '../../data';
import type { EntreeVivante } from '../../data/schemas/datasets';
import type { Scene } from '../monde/scene';

type Paquet = { scenes: Scene[] };
const paquet = (): Paquet => structuredClone(paquetDeTest) as unknown as Paquet;
/** Le projet de scènes autour de la scène de rang `i`. */
const autour = (scenes: Scene[], i: number) => ({ avant: scenes.slice(0, i), scene: scenes[i], apres: scenes.slice(i + 1) });

/** Un sort de fixture, que lance l'effet `castSpell` de la scène dupliquée. */
const SORT: EntreeVivante<SpellData> = {
  id: 'sort-de-fixture', type: 'spells', label: 'Sort de fixture', ecole: 'Béni', subType: null, cn: null,
  range: { kind: 'touch' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' }, desc: '',
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } }] },
  source: { book: 'livre-de-base', page: 1 }, famille: 'beni',
};
poserLeDataset('spells', (livre) => [...livre, SORT]);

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

  it('dupliquer une scène ré-identifie ses personnages et chaque site qui les désigne ; le projet passe la porte', () => {
    const doc = paquet();
    const [declencheur] = doc.scenes[0].triggers;
    if (declencheur.flow.kind !== 'sequence') throw new Error('le déclencheur du paquet de test joue une séquence');
    declencheur.flow.etapes.push({ kind: 'effet', effet: { type: 'moveEntity', id: { id: 'adversaire-de-test' }, remove: true } });
    const p = duplicateProjectScene(autour(doc.scenes, 0), 'scene-copie', catalogueDuProcessus());
    doc.scenes = [...p.avant, p.scene, ...p.apres];
    const copie = p.scene;
    const personnages = copie.entities.filter((e) => e.kind === 'personnage').map((e) => e.id);
    expect(personnages).toEqual(['adversaire-de-test-0']);
    expect(copie.encounters.flatMap((r) => (r.members ?? []).map((m) => m.entityId.id))).toEqual(personnages);
    const [copieDuDeclencheur] = copie.triggers;
    expect(copieDuDeclencheur.flow).toMatchObject({ etapes: [{ kind: 'effet' }, { kind: 'effet', effet: { type: 'moveEntity', id: { id: 'adversaire-de-test-0' }, remove: true } }] });
    expect(() => parseProject(doc)).not.toThrow();
  });

  it('dupliquer une scène fait suivre les ids d’acteur qui visent un personnage ; celui d’un héros reste', () => {
    const doc = paquet();
    const rang = doc.scenes.findIndex((sc) => sc.id === 'scene-de-test-navale');
    const navale = doc.scenes[rang];
    navale.entities[0].equipage = [...personnagesDeScene('matelot-de-test-1'), ...emplacementsDuGroupe(1)];
    navale.triggers = [{ id: 'declencheur-naval', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'matelot-de-test-1' } }, spell: { id: SORT.id }, target: { kind: 'entite', entityId: { id: 'matelot-de-test-2' } } } },
    ] } }];
    const p = duplicateProjectScene(autour(doc.scenes, rang), 'scene-copie', catalogueDuProcessus());
    doc.scenes = [...p.avant, p.scene, ...p.apres];
    const copie = p.scene;
    expect(copie.entities.map((e) => e.id)).toEqual(['coque-de-test-0', 'matelot-de-test-1-0', 'matelot-de-test-2-0']);
    expect(copie.entities[0].equipage).toEqual([...personnagesDeScene('matelot-de-test-1-0'), ...emplacementsDuGroupe(1)]);
    expect(copie.triggers[0].flow).toMatchObject({ etapes: [{ effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'matelot-de-test-1-0' } }, target: { kind: 'entite', entityId: { id: 'matelot-de-test-2-0' } } } }] });
    expect(() => parseProject(doc)).not.toThrow();
  });
});
