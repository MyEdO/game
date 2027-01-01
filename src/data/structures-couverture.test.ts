import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { structures } from './index';

/**
 * Garde #832 : toute structure, POSABLE sur une arête comme mur ou porte (`structureEdgeKind`), doit
 * avoir une apparence DÉDIÉE dans `structureAppearance.json`. Un id posable qui
 * n'a pas d'entrée du même id est un manque invisible à l'auteur
 * de carte (24 % des murs de `la-diligence-projet.json` avant #832) — cette garde échoue tant que le
 * manque n'est pas comblé, plutôt que de ré-auditer la carte dans six mois.
 */
describe('couverture d\'apparence des structures posables (#832)', () => {
  const apparences = new Set<string>(catalogueDuProcessus()['structureAppearance.json'].map((apparence) => apparence.id));

  it('la scène de test couvre bien des structures posables (garde non vide)', () => {
    expect(structures.length).toBeGreaterThan(0);
  });

  it.each(structures.map((s) => [s.id, s.label] as const))('%s (%s) a son apparence dédiée', (id) => {
    expect(apparences.has(id), `${id} : apparence manquante dans structureAppearance.json`).toBe(true);
  });
});
