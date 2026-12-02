/**
 * STRUCTURES DU DOMAINE (MyEdO/game#5630) : un nœud de la grammaire admis au nœud (`structureDuDomaine`), que la mesure
 * des structures locales classe `A` hors stock (`scripts/guards/lib/structuresLocales.mts`), est légitime : composé par
 * EXACTEMENT un schéma de def, avec sa raison et son ticket. Un nœud marqué que deux defs composent, ou qu'aucun ne
 * compose, est une marque fausse.
 */
import { describe, expect, it } from 'vitest';
import { SCHEMA_DEFS } from '../_registry.generated';
import { SCHEMA_DEFS_SCENES } from '../_registry-scenes.generated';
import { descendre } from './descente';
import { admissionAuDomaine } from './structuresDuDomaine';

/** Les exports de chaque module exécutable de la grammaire. */
const MODULES = import.meta.glob<Record<string, unknown>>(['./*.ts', '!./*.test.ts', '!./*.testkit.ts', '!./*.d.ts'], { eager: true });

/** Les nœuds atteints depuis `racines`, racines comprises. */
const atteints = (racines: readonly unknown[]): Set<object> => {
  const vus = new Set<object>();
  descendre(racines, ({ noeud }) => {
    vus.add(noeud as object);
  });
  return vus;
};

describe('structures du domaine (`structureDuDomaine`)', () => {
  const marques = [...atteints(Object.values(MODULES).flatMap((m) => Object.values(m)))].filter((n) => admissionAuDomaine(n) !== undefined);
  const schemas = [...new Set([...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES].map((d) => d.schema))];
  const composes = schemas.map((s) => atteints([s]));

  it('chaque nœud marqué est composé par exactement un schéma de def, et porte sa raison et son ticket', () => {
    for (const n of marques) {
      const { raison, ticket } = admissionAuDomaine(n)!;
      expect([composes.filter((c) => c.has(n)).length, raison.trim().length > 0, Number.isInteger(ticket) && ticket > 0], raison).toEqual([1, true, true]);
    }
  });
});
