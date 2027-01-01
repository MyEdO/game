import { describe, it, expect } from 'vitest';
import { decorsEnCase, decorsEnCaseEtage, entitesEnCaseEtage } from './decorIndex';
import { type Scene, type SceneEntity } from './scene';
import { emptyScene } from './sceneNeuve';

/**
 * Index case → entités (`noyau/monde/decorIndex.ts`), vue de TOUTES les natures (`entitesEnCaseEtage`) : la lecture PAR
 * POSITION du picking, sur chaque case de l'empreinte, dans l'ordre du document — là où `decorsEnCase` et
 * `decorsEnCaseEtage` ne répondent que du DÉCOR.
 *
 * Scène FABRIQUÉE : aucune scène livrée n'est lue ici (les cases et les étages sont le contrat, pas le
 * contenu d'une carte de campagne).
 */

const ent = (id: string, kind: SceneEntity['kind'], x: number, y: number, z?: number): SceneEntity => ({
  id,
  kind,
  pos: { x, y },
  ...(z !== undefined ? { z } : {}),
  ...(kind === 'prop' ? { decor: { id: 'tonneau' } } : {}),
});

const sceneAvec = (entities: SceneEntity[]): Scene => ({ ...emptyScene('scene-test', 8, 8), entities });

describe('decorIndex — toutes les entités d’une case (entitesEnCaseEtage)', () => {
  it('une entité de plusieurs cases répond sur chacune ; un navire posé par ses ponts, à sa seule ancre (#4792)', () => {
    const vehicule = (id: string, scene: Scene): Scene => ({ ...scene, entities: [{ id: 'v', kind: 'personnage', vehicule: { id }, pos: { x: 12, y: 12 }, facing: 'E' }] as SceneEntity[] });
    const grande = emptyScene('scene-test', 30, 30);
    const couvertes = (scene: Scene) => Array.from({ length: 900 }, (_, i) => ({ x: i % 30, y: Math.floor(i / 30) })).filter(({ x, y }) => entitesEnCaseEtage(scene, x, y, 0).length).map(({ x, y }) => `${x},${y}`);
    expect(couvertes(vehicule('diligence', grande))).toEqual(['12,12', '13,12', '12,13', '13,13']);
    expect(couvertes(vehicule('barge-fluviale', grande))).toEqual(['12,12']);
  });

  it('rend les entités d’une même case dans l’ORDRE DU DOCUMENT', () => {
    const scene = sceneAvec([ent('a', 'prop', 3, 3), ent('b', 'personnage', 3, 3), ent('c', 'prop', 3, 3)]);

    expect(entitesEnCaseEtage(scene, 3, 3, 0).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });

  it('sépare les étages : même (x,y) à z=0 et z=1 → deux listes', () => {
    const scene = sceneAvec([ent('sol', 'personnage', 2, 5, 0), ent('haut', 'personnage', 2, 5, 1)]);

    expect(entitesEnCaseEtage(scene, 2, 5, 0).map((e) => e.id)).toEqual(['sol']);
    expect(entitesEnCaseEtage(scene, 2, 5, 1).map((e) => e.id)).toEqual(['haut']);
  });

  it('rend TOUTES les natures là où les vues du DÉCOR ne rendent que lui', () => {
    const scene = sceneAvec([ent('pnj', 'personnage', 4, 1), ent('coffre', 'prop', 4, 1)]);

    expect(entitesEnCaseEtage(scene, 4, 1, 0).map((e) => e.id)).toEqual(['pnj', 'coffre']);
    expect(decorsEnCaseEtage(scene, 4, 1, 0).map((e) => e.id)).toEqual(['coffre']);
    expect(decorsEnCase(scene, 4, 1).map((e) => e.id)).toEqual(['coffre']);
  });

  it('case vide → tableau vide, et la MÊME référence à chaque appel (aucune allocation)', () => {
    const scene = sceneAvec([ent('ailleurs', 'prop', 0, 0)]);

    const un = entitesEnCaseEtage(scene, 6, 6, 0);
    const deux = entitesEnCaseEtage(scene, 6, 6, 0);
    expect(un).toEqual([]);
    expect(deux).toBe(un);
  });

  it('mémoïse par IDENTITÉ de la liste d’entités : même scène → même tableau, liste neuve → recalcul', () => {
    const entities = [ent('a', 'personnage', 1, 1), ent('b', 'prop', 1, 1)];
    const scene = sceneAvec(entities);

    const premier = entitesEnCaseEtage(scene, 1, 1, 0);
    expect(entitesEnCaseEtage(scene, 1, 1, 0)).toBe(premier);

    const apresMutation = sceneAvec([...entities]);
    const recalcule = entitesEnCaseEtage(apresMutation, 1, 1, 0);
    expect(recalcule).not.toBe(premier);
    expect(recalcule.map((e) => e.id)).toEqual(['a', 'b']);
  });
});
