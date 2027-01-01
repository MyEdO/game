/**
 * Les EMPRISES d'une scène (`empriseSchema`, `Scene.emprises`) à la porte de tout document de scène : `buildScene`
 * (`noyau/mapSpec.ts`), qui pose les emprises par `setSceneEmprises` puis valide la scène compilée par `sceneSchema`.
 * Un contour qui se croise est refusé (`contourSimpleSchema`) ; une scène sans emprise n'en porte aucune clé.
 */
import { describe, it, expect } from 'vitest';
import { buildScene, type MapSpec } from '../../../noyau/mapSpec';
import type { Emprise } from '../../../noyau/monde/scene';
import { PENTE_TOIT_DEG } from '../grammaire/bati';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import type { Id } from '../grammaire/ref';

/** Le catalogue du banc : la base vivante, le type de bâtiment que portent les emprises de la suite et le lieu qu'elles
 *  figurent. */
const CAT = catalogueAvec({
  'buildings.json': [{ id: 'maison-de-test', type: 'buildings', label: 'Maison de test', maison: 'type de bâtiment du banc des emprises.' }],
  'locations.json': [{ id: 'lieu-de-test', type: 'locations', label: 'Lieu de test', parent: null, prefix: null, suffix: null, source: { book: 'livre-de-base', page: 118 } }],
});

type Contour = Emprise['contour'];

const pts = (...xy: [number, number][]): Contour => xy.map(([x, y]) => ({ x, y }));

const emprise = (patch: Partial<Emprise> = {}): Emprise => ({
  id: 'maison', style: { id: 'maison-de-test' }, contour: pts([1, 1], [5, 1], [5, 4], [1, 4]), graine: 7, ...patch,
});

const spec = (extra: Partial<MapSpec> = {}): MapSpec => ({ size: [8, 8], id: 'rue', label: 'Rue', ...extra });

const construire = (s: MapSpec) => buildScene(s, CAT);
const compile = (e: Emprise) => () => construire(spec({ emprises: [e] }));

describe('les emprises d’une scène à la porte du document de scène', () => {
  it('une emprise au contour simple, fractionnaire et concave, est posée telle quelle', () => {
    const contour = pts([0.5, 0.5], [6.25, 0.5], [6.25, 2], [3, 2], [3, 5.75], [0.5, 5.75]);
    const scene = construire(spec({ emprises: [emprise({ contour, niveaux: 3, pitchDeg: 50, ridgeDeg: 37.5, hauteurDEtageM: 3.1 })] }));
    expect(scene.emprises).toEqual([emprise({ contour, niveaux: 3, pitchDeg: 50, ridgeDeg: 37.5, hauteurDEtageM: 3.1 })]);
  });

  it('un contour dont deux côtés non adjacents se coupent est refusé', () => {
    expect(compile(emprise({ contour: pts([1, 1], [5, 4], [5, 1], [1, 4]) }))).toThrow(/se croise/);
  });

  it('le côté qui ferme le contour, du dernier sommet au premier, est jugé comme les autres', () => {
    expect(compile(emprise({ contour: pts([1, 1], [5, 1], [1, 5], [5, 5]) }))).toThrow(/se croise/);
  });

  it('un sommet posé sur un côté non adjacent est un croisement', () => {
    expect(compile(emprise({ contour: pts([1, 1], [5, 1], [5, 5], [3, 1]) }))).toThrow(/se croise/);
  });

  it('un contour de moins de trois sommets, une pente hors `PENTE_TOIT_DEG`, une graine négative et un style hors catalogue sont refusés', () => {
    expect(compile(emprise({ contour: pts([1, 1], [5, 1]) }))).toThrow(/contour/);
    expect(compile(emprise({ pitchDeg: PENTE_TOIT_DEG.max + 1 }))).toThrow(/pente/);
    expect(compile(emprise({ pitchDeg: PENTE_TOIT_DEG.min - 1 }))).toThrow(/pente/);
    expect(compile(emprise({ graine: -1 }))).toThrow(/graine/);
    expect(compile(emprise({ style: { id: 'pas-un-batiment' } }))).toThrow(/pas-un-batiment/);
  });

  it('un libellé, un lieu du Codex et des pans ouverts distincts, rangs de côtés du contour, sont posés tels quels', () => {
    const posee = emprise({ label: 'Maison du drapier', lieu: { id: 'lieu-de-test' as Id<'location'> }, pansOuverts: [3, 0] });
    expect(construire(spec({ emprises: [posee] })).emprises).toEqual([posee]);
  });

  it('un pan ouvert nommé deux fois, hors des côtés du contour, négatif ou fractionnaire, et un lieu hors du Codex sont refusés', () => {
    expect(compile(emprise({ pansOuverts: [1, 1] }))).toThrow(/pans ouverts: côté nommé deux fois/);
    expect(compile(emprise({ pansOuverts: [0, 4] }))).toThrow(/pan ouvert 4 hors du contour, qui a 4 côtés/);
    expect(compile(emprise({ pansOuverts: [-1] }))).toThrow(/pans ouverts/);
    expect(compile(emprise({ pansOuverts: [0.5] }))).toThrow(/pans ouverts/);
    expect(compile(emprise({ lieu: { id: 'pas-un-lieu' as Id<'location'> } }))).toThrow(/pas-un-lieu/);
  });

  it('deux emprises d’un même identifiant sont refusées', () => {
    expect(() => construire(spec({ emprises: [emprise(), emprise()] }))).toThrow(/maison/);
  });

  it('le nord de la spec est posé par `setNorthDeg`, ramené dans [0, 360[', () => {
    expect(construire(spec({ northDeg: 634.1 })).northDeg).toBeCloseTo(274.1, 9);
  });

  it('une scène sans emprise ni nord n’en porte aucune clé, et une liste vide non plus', () => {
    for (const scene of [construire(spec()), construire(spec({ emprises: [] }))]) {
      expect(Object.keys(scene)).not.toContain('emprises');
      expect(Object.keys(scene)).not.toContain('northDeg');
    }
  });
});
