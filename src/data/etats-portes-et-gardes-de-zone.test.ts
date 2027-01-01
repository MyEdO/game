/** Invariants de toutes les entrées : la garde d'une zone se pose sur le seul lanceur d'un Sort à Zone d'Effet, et l'État qu'un
 *  sursaut ôte est porté par l'effet qui le pose. LDB 47 l.28, l.275, l.354, l.408 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { catalogueDuJeu5e } from '../noyau/banc.testkit';

type Noeud = Record<string, unknown>;
/** Les nœuds de `x`, à toute profondeur. */
const noeuds = (x: unknown): Noeud[] => (!x || typeof x !== 'object' ? [] : [...(Array.isArray(x) ? [] : [x as Noeud]), ...Object.values(x).flatMap(noeuds)]);
const opsDe = (x: unknown): Noeud[] => noeuds(x).filter((n) => typeof n.op === 'string');

describe.each([['4e', catalogueDuProcessus()], ['5e', catalogueDuJeu5e()]] as const)('au cœur %s', (_coeur, cat) => {
  it('une garde de zone jouée par un Sort l’est `on: caster`, sous une Cible en Zone d’Effet', () => {
    const fautes = cat['spells.json'].flatMap((s) => noeuds(s.effects).flatMap((n) =>
      (Array.isArray(n.ops) && n.ops.some((o: Noeud) => o.op === 'domeWard' || o.op === 'arrowWard') && !(n.on === 'caster' && s.target?.kind === 'area') ? [s.id] : [])));
    expect(fautes).toEqual([]);
  });
  it('l’État qu’un sursaut ôte est `carried`', () => {
    const fautes = [...cat['spells.json'].map((s) => [s.id, s.effects] as const), ...cat['trappings.json'].map((o) => [o.id, o.consumable] as const)].flatMap(([id, flow]) => {
      const otes = noeuds(flow).filter((n) => n.trigger === 'onStartled').flatMap((n) => opsDe(n)).filter((o) => o.op === 'removeCondition').map((o) => (o.id as Noeud).id);
      return opsDe(flow).some((o) => o.op === 'condition' && otes.includes((o.id as Noeud).id) && !o.carried) ? [id] : [];
    });
    expect(fautes).toEqual([]);
  });
});
