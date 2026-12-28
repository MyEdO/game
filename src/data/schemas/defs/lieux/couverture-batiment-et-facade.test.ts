/**
 * #2968 L12 — la matière de couverture, le type de bâtiment et la structure de façade par défaut se désignent par
 * `ref(type)` (`{ id }` refiné au parse contre l'index des ids). Fixtures : référence connue, inconnue, écrite en
 * id nu, hors de sa sous-liste, et liste.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { schema as schemaBuildings } from './buildings';
import { schema as schemaSemences } from '../scene/semences-de-scene';
import { sceneSchema } from '../../defs-scenes/scene';
import buildingsJson from '../../../buildings.json';
import semencesJson from '../../../semences-de-scene.json';
import paquetDeTest from '../../../../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

type Entree = Record<string, unknown>;

const messages = (schema: z.ZodType, doc: unknown): string => {
  const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

/** Une masse de toiture sur la bande `x`..`x+1` de la scène. */
const masse = (id: string, x: number): Entree => ({ id, z: 0, footprint: [{ x, y: 0, w: 2, h: 2 }], niveaux: 1, profilDuToit: 'gable', pitchDeg: 30, material: { id: 'tuile' } });

/** La première scène du paquet de test, dotée d'un corps architectural à deux masses passé par `corps`. */
const sceneAuCorps = (corps: (c: Entree) => Entree): Entree => ({
  ...structuredClone(paquetDeTest.scenes[0]),
  architecture: [corps({ id: 'corps-de-test', label: 'Corps de test', storeys: [], facades: [], masses: [masse('masse-a', 0), masse('masse-b', 2)] })],
});

/** Les masses de `c`, chacune passée par `masse`. */
const masses = (c: Entree, masse: (m: Entree, i: number) => Entree): Entree => ({ ...c, masses: (c.masses as Entree[]).map(masse) });

const COUVERTURE = 'est hors de la sous-liste « roof » du catalogue des matières';

const PORTEURS = [
  { porteur: 'buildings.json › roofMaterial', schema: schemaBuildings, doc: (v: unknown) => buildingsJson.map((b) => (b.id === 'forge' ? { ...structuredClone(b), roofMaterial: v } : b)), connue: 'chaume', refus: COUVERTURE },
  { porteur: 'semences-de-scene.json › roofDefaults.material', schema: schemaSemences, doc: (v: unknown) => ({ ...semencesJson, roofDefaults: { ...semencesJson.roofDefaults, material: v } }), connue: 'tuile', refus: COUVERTURE },
  { porteur: 'semences-de-scene.json › facade', schema: schemaSemences, doc: (v: unknown) => ({ ...semencesJson, facade: v }), connue: 'mur-en-pierre', refus: 'est absent du catalogue des structures' },
  { porteur: 'scenes[].roofDefaults.material', schema: sceneSchema, doc: (v: unknown) => ({ ...paquetDeTest.scenes[0], roofDefaults: { ...paquetDeTest.scenes[0].roofDefaults, material: v } }), connue: 'chaume', refus: COUVERTURE },
  { porteur: 'scenes[].architecture[].roofDefaults.material', schema: sceneSchema, doc: (v: unknown) => sceneAuCorps((c) => ({ ...c, roofDefaults: { material: v } })), connue: 'chaume', refus: COUVERTURE },
  { porteur: 'scenes[].architecture[].masses[].material', schema: sceneSchema, doc: (v: unknown) => sceneAuCorps((c) => masses(c, (m, i) => (i === 0 ? { ...m, material: v } : m))), connue: 'chaume', refus: COUVERTURE },
  { porteur: 'scenes[].architecture[].style', schema: sceneSchema, doc: (v: unknown) => sceneAuCorps((c) => ({ ...c, style: v })), connue: 'taverne', refus: 'est absent du catalogue des bâtiments' },
];

describe('#2968 L12 — couverture, type de bâtiment et façade désignés par `ref(type)`', () => {
  it('le paquet de test parse', () => {
    expect(parserSousCatalogue(schemaBuildings, buildingsJson, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schemaSemences, semencesJson, catalogueDuProcessus()).success).toBe(true);
    for (const scene of paquetDeTest.scenes) expect(parserSousCatalogue(sceneSchema, scene, catalogueDuProcessus()).success, scene.id).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence connue parse', ({ schema, doc, connue }) => {
    expect(parserSousCatalogue(schema, doc({ id: connue }), catalogueDuProcessus()).success).toBe(true);
  });

  it.each(PORTEURS)('$porteur : une référence inconnue est refusée, son catalogue nommé', ({ schema, doc, refus }) => {
    expect(messages(schema, doc({ id: 'cible-inexistante' }))).toContain(`« cible-inexistante » ${refus}`);
  });

  it.each(PORTEURS)('$porteur : une référence écrite en id nu est refusée', ({ schema, doc, connue }) => {
    expect(parserSousCatalogue(schema, doc(connue), catalogueDuProcessus()).success).toBe(false);
  });

  it.each(PORTEURS.filter((p) => p.refus === COUVERTURE))('$porteur : une matière hors de la toiture est refusée, sa sous-liste nommée', ({ schema, doc }) => {
    expect(messages(schema, doc({ id: 'terre' }))).toContain(`« terre » ${COUVERTURE}`);
  });

  it('liste des masses d’un corps : chaque masse est jugée, une seule couverture inconnue refuse le corps', () => {
    const scene = sceneAuCorps((c) => masses(c, (m, i) => ({ ...m, material: { id: i === 1 ? 'cible-inexistante' : 'tuile' } })));
    expect(((scene.architecture as Entree[])[0].masses as Entree[]).length, 'un corps à une seule masse ne fait pas une liste').toBeGreaterThan(1);
    expect(messages(sceneSchema, scene)).toContain(`« cible-inexistante » ${COUVERTURE}`);
    expect(parserSousCatalogue(sceneSchema, sceneAuCorps((c) => masses(c, (m) => ({ ...m, material: { id: 'tuile' } }))), catalogueDuProcessus()).success).toBe(true);
  });
});
