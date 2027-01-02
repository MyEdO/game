/** Les hommes et les scènes qu'un lieu de la carte écrit, vus de `validateScene` : son tenant, sa scène peuplée et sa scène déserte. */
import { describe, expect, it } from 'vitest';
import { validateScene } from './validateScene';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import type { MapPlace } from './worldMap';
import { emptyScene } from './monde/sceneNeuve';

const CAT = catalogueDeTest(LIVRE_DE_SCENE);

describe('validateScene — les hommes et les scènes d’un lieu', () => {
  const erreurs = (lieu: Partial<MapPlace>) => validateScene([emptyScene('A', 8, 6, CAT)], { id: 'w', label: 'Carte', routes: [], places: [{ id: lieuDeTest('lieu'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 'A' }, ...lieu }] }, undefined, CAT)
    .filter((x) => x.level === 'error').map((x) => x.message);

  it('des hommes en armes sans tenant → erreur ; avec leur tenant, aucune (#7672)', () => {
    const effectif = { milice: [{ id: 'fixture' as never, count: 2 }] }, sansTenant = expect.stringMatching(/hommes en armes servent le tenant/);
    expect(erreurs({ effectif })).toContainEqual(sansTenant);
    expect(erreurs({ effectif, tenant: { faction: { id: 'fixture' as never } } })).not.toContainEqual(sansTenant);
  });

  it('la scène du lieu est celle du lieu peuplé ou du lieu désert, et toutes deux existent (#7026)', () => {
    expect(erreurs({ scenesSelonSesHabitants: { peuple: { id: 'A' }, desert: { id: 'A' } } })).toEqual([]);
    expect(erreurs({ scenesSelonSesHabitants: { peuple: { id: 'B' }, desert: { id: 'C' } } })).toEqual([
      expect.stringMatching(/« A » n’est ni celle du lieu peuplé/), expect.stringMatching(/inexistante « B »/), expect.stringMatching(/inexistante « C »/)]);
  });
});
