/**
 * #5473 — le lieu d'un Effet `openPort` se désigne par `ref(LIEUX_DU_PROJET)` : `{ id }` jugé au parse contre les
 * `worldMap.places` du MÊME projet, que la racine du projet ouvre (`ouvrirPortees`), qu'il soit porté par une scène ou
 * par une péripétie de route. Fixtures : lieu connu, inconnu, et lieu retiré de la carte.
 */
import { describe, expect, it } from 'vitest';
import { projetSchema } from './projet';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

type Projet = typeof paquetDeTest;

const messages = (projet: unknown): string[] => {
  const r = parserSousCatalogue(projetSchema, projet, catalogueDuProcessus());
  expect(r.success, 'le projet a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

const ouvrirLePort = (lieu: unknown) => ({ type: 'openPort', lieu });

/** Le paquet de test, `retouche` appliquée sur une copie. */
const projet = (retouche: (copie: Projet) => void): Projet => {
  const copie: Projet = structuredClone(paquetDeTest);
  retouche(copie);
  return copie;
};

const PORTEURS = [
  {
    porteur: 'scenes[].triggers[].flow › openPort.lieu', chemin: 'scenes.0.triggers.0.flow.effet.lieu',
    avec: (lieu: unknown) => projet((c) => {
      c.scenes[0].triggers = [{ id: 'port-de-test', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: ouvrirLePort(lieu) } }] as never[];
    }),
  },
  {
    porteur: 'worldMap.routes[].perils[].effects › openPort.lieu', chemin: 'worldMap.routes.0.perils.0.effects.0.lieu',
    avec: (lieu: unknown) => projet((c) => Object.assign(c.worldMap.routes[0], { perils: [{ label: 'Dérive', chancePct: 10, effects: [ouvrirLePort(lieu)] }] })),
  },
];

describe('#5473 — le lieu d’un Effet `openPort` résout dans la carte du projet', () => {
  it.each(PORTEURS)('$porteur : un lieu de la carte parse', ({ avec }) => {
    const r = parserSousCatalogue(projetSchema, avec({ id: 'lieu-b' }), catalogueDuProcessus());
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues.slice(0, 3))).toBe(true);
  });

  it.each(PORTEURS)('$porteur : un lieu inconnu est refusé à son path, sa collection et son id nommés', ({ avec, chemin }) => {
    expect(messages(avec({ id: 'lieu-inexistant' }))).toContain(
      `${chemin}.id « lieu-inexistant » est absent du catalogue des lieux de la carte (collection « worldMap.places » du document).`,
    );
  });

  it('un lieu retiré de la carte n’est plus désignable', () => {
    const sansLieuB = projet((c) => {
      c.worldMap.places = c.worldMap.places.filter((p) => p.id !== 'lieu-b');
      c.worldMap.routes = c.worldMap.routes.filter((r) => r.a.id !== 'lieu-b' && r.b.id !== 'lieu-b');
      c.scenes[0].triggers = [{ id: 'port-de-test', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: ouvrirLePort({ id: 'lieu-b' }) } }] as never[];
    });
    expect(messages(sansLieuB).join(' ')).toContain('« lieu-b » est absent du catalogue des lieux de la carte');
  });
});
